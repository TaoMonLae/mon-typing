mod ffi;

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::ops::Range;
use unicode_general_category::{get_general_category, GeneralCategory};

pub const IDLE_MS: f64 = 10_000.;
pub type Layout = BTreeMap<String, [String; 2]>;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Options {
    pub lines: Vec<String>,
    pub layout: Layout,
    #[serde(default)]
    pub wrong_key: String,
}

#[derive(Serialize, Deserialize, Default)]
pub struct LineStats {
    pub keys: usize,
    pub time: f64,
}

#[derive(Serialize, Deserialize, Default)]
pub struct Miss {
    pub count: usize,
    pub word: String,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Snapshot {
    pub line: usize,
    pub position: usize,
    pub finished: Vec<usize>,
    pub keys: usize,
    pub misses: usize,
    pub time: f64,
    pub missed: BTreeMap<String, Miss>,
    pub line_stats: Vec<Option<LineStats>>,
}

impl Snapshot {
    fn valid(&self, size: usize) -> bool {
        let mut seen = vec![false; size];
        self.line < size
            && self
                .finished
                .iter()
                .all(|&i| i < size && !std::mem::replace(&mut seen[i], true))
            && self.line_stats.len() <= size
            && (0.0..=1e15).contains(&self.time)
            && self.keys <= u32::MAX as usize
            && self.misses <= u32::MAX as usize
            && self.missed.values().all(|m| m.count <= self.misses)
            && self
                .line_stats
                .iter()
                .flatten()
                .all(|s| s.keys <= self.keys && (0.0..=1e15).contains(&s.time))
    }

    fn restore(mut self, lines: &[String]) -> Self {
        if !self.valid(lines.len()) {
            return Self::default();
        }
        let completed_keys: usize = self
            .finished
            .iter()
            .map(|&i| lines[i].chars().count())
            .sum();
        if self.finished.contains(&self.line) {
            self.position = 0;
            if let Some(next) = (0..lines.len()).find(|i| !self.finished.contains(i)) {
                self.line = next;
            }
        }
        if self.position >= lines[self.line].chars().count()
            || self.position > self.keys.saturating_sub(completed_keys)
            || self
                .line_stats
                .get(self.line)
                .and_then(Option::as_ref)
                .map_or(0, |s| s.keys)
                != self.position
        {
            self.position = 0;
        }
        for (i, stats) in self.line_stats.iter_mut().enumerate() {
            if !self.finished.contains(&i)
                && (i != self.line || stats.as_ref().is_some_and(|s| s.keys != self.position))
            {
                *stats = None;
            }
        }
        self.keys = completed_keys + self.position;
        self
    }

    pub fn wpm(&self) -> usize {
        (self.keys as f64 * 12_000. / self.time.max(1000.)).round() as usize
    }

    pub fn accuracy(&self) -> usize {
        let attempts = self.keys + self.misses;
        (100 * self.keys).checked_div(attempts).unwrap_or(100)
    }
}

#[derive(Serialize)]
pub struct State<'a> {
    #[serde(flatten)]
    pub snapshot: &'a Snapshot,
    pub text: &'a str,
    pub done: bool,
    pub from: usize,
    pub to: usize,
    pub cluster: &'a str,
    pub wanted: &'a str,
    pub error: Option<&'a str>,
    pub typed: Option<&'a str>,
    pub wpm: usize,
    pub accuracy: usize,
}

fn is_mark(ch: char) -> bool {
    use GeneralCategory::{EnclosingMark, NonspacingMark, SpacingMark};
    matches!(
        get_general_category(ch),
        EnclosingMark | NonspacingMark | SpacingMark
    )
}

#[derive(Default)]
struct LineIndex {
    byte_offsets: Vec<usize>,
    clusters: Vec<Range<usize>>,
}

impl LineIndex {
    fn new(text: &str) -> Self {
        let mut result = Self::default();
        let mut base = false;
        let mut stack = false;
        for (byte, ch) in text.char_indices() {
            let i = result.byte_offsets.len();
            result.byte_offsets.push(byte);
            let mark = is_mark(ch);
            if base && (stack || mark) {
                result.clusters.last_mut().unwrap().end = i + 1;
            } else {
                result.clusters.push(i..i + 1);
                base = !mark;
            }
            stack = ch == '\u{1039}';
        }
        result.byte_offsets.push(text.len());
        result
    }

    fn current(&self, position: usize) -> Range<usize> {
        let i = self
            .clusters
            .partition_point(|cluster| cluster.end <= position);
        self.clusters.get(i).cloned().unwrap_or(position..position)
    }
}

pub struct Session {
    options: Options,
    progress: Snapshot,
    index: LineIndex,
    error: Option<(String, String)>,
    last_key: Option<f64>,
}

impl Session {
    pub fn new(options: Options, saved: Option<Snapshot>) -> Self {
        let progress = saved.map(|s| s.restore(&options.lines)).unwrap_or_default();
        let mut session = Self {
            options,
            progress,
            index: LineIndex::default(),
            error: None,
            last_key: None,
        };
        session.load_line();
        session
    }

    pub fn done(&self) -> bool {
        self.progress.finished.len() == self.options.lines.len()
    }

    pub fn snapshot(&self) -> &Snapshot {
        &self.progress
    }

    fn text(&self) -> &str {
        self.options
            .lines
            .get(self.progress.line)
            .map(String::as_str)
            .unwrap_or_default()
    }

    pub fn state(&self) -> State<'_> {
        let text = self.text();
        let range = self.index.current(self.progress.position);
        let bytes = &self.index.byte_offsets;
        let end = (self.progress.position + 1).min(bytes.len() - 1);
        State {
            snapshot: &self.progress,
            text,
            done: self.done(),
            from: range.start,
            to: range.end,
            cluster: &text[bytes[range.start]..bytes[range.end]],
            wanted: &text[bytes[self.progress.position]..bytes[end]],
            error: self.error.as_ref().map(|(code, _)| code.as_str()),
            typed: self.error.as_ref().map(|(_, glyph)| glyph.as_str()),
            wpm: self.progress.wpm(),
            accuracy: self.progress.accuracy(),
        }
    }

    fn load_line(&mut self) {
        while !self.done() && self.text().is_empty() {
            self.finish_line();
        }
        self.index = LineIndex::new(self.text());
        if self.done() {
            self.progress.position = self.index.byte_offsets.len() - 1;
        }
        self.error = None;
    }

    fn finish_line(&mut self) {
        if !self.progress.finished.contains(&self.progress.line) {
            self.progress.finished.push(self.progress.line);
        }
        if !self.done() {
            self.progress.position = 0;
            loop {
                self.progress.line = (self.progress.line + 1) % self.options.lines.len();
                if !self.progress.finished.contains(&self.progress.line) {
                    break;
                }
            }
        }
    }

    fn stats(&mut self) -> &mut LineStats {
        let i = self.progress.line;
        if self.progress.line_stats.len() <= i {
            self.progress.line_stats.resize_with(i + 1, || None);
        }
        self.progress.line_stats[i].get_or_insert_with(LineStats::default)
    }

    pub fn elapsed(&self, now: f64) -> f64 {
        let gap = now - self.last_key.unwrap_or(now);
        self.progress.time
            + if (0.0..IDLE_MS).contains(&gap) {
                gap
            } else {
                0.
            }
    }

    pub fn pause(&mut self, now: f64) {
        self.progress.time = self.elapsed(now);
        self.last_key = None;
    }

    fn leave_line(&mut self, now: f64) {
        self.pause(now);
        self.progress.keys -= self.progress.position;
        self.progress.position = 0;
        if let Some(stats) = self.progress.line_stats.get_mut(self.progress.line) {
            *stats = None;
        }
    }

    pub fn go_to(&mut self, line: usize, now: f64) {
        if line >= self.options.lines.len()
            || line == self.progress.line
            || self.progress.finished.contains(&line)
        {
            return;
        }
        self.leave_line(now);
        self.progress.line = line;
        self.load_line();
    }

    pub fn restart_line(&mut self, now: f64) {
        if self.done() {
            return;
        }
        self.leave_line(now);
        self.load_line();
    }

    pub fn erase(&mut self) {
        if self.done() || self.error.take().is_some() || self.progress.position == 0 {
            return;
        }
        self.progress.position -= 1;
        self.progress.keys -= 1;
        self.stats().keys -= 1;
    }

    fn miss(&mut self, code: &str, typed: &str) {
        self.progress.misses += 1;
        let state = self.state();
        if state.wanted != " " {
            let start = self.index.byte_offsets[state.from];
            let left = state.text[..start].rfind(' ').map_or(0, |i| i + 1);
            let right = state.text[start..]
                .find(' ')
                .map_or(state.text.len(), |i| start + i);
            let word = state.text[left..right].to_owned();
            let miss = self
                .progress
                .missed
                .entry(state.cluster.to_owned())
                .or_default();
            miss.count += 1;
            miss.word = word;
        }
        self.error = Some((code.to_owned(), typed.to_owned()));
    }

    pub fn press(&mut self, code: &str, shifted: bool, now: f64) -> Option<bool> {
        if self.done() || (self.options.wrong_key == "backspace" && self.error.is_some()) {
            return None;
        }
        let typed = &self.options.layout.get(code)?[usize::from(shifted)];
        if typed.is_empty() {
            return None;
        }
        let size = typed.chars().count();
        let start = self.index.byte_offsets[self.progress.position];
        let incorrect = (!self.text()[start..].starts_with(typed)).then(|| typed.clone());
        let before = self.progress.time;
        self.progress.time = self.elapsed(now);
        self.last_key = Some(now);
        self.stats().time += self.progress.time - before;
        if let Some(glyph) = incorrect {
            self.miss(code, &glyph);
            return Some(false);
        }
        self.error = None;
        self.progress.position += size;
        self.progress.keys += size;
        self.stats().keys += size;
        if self.progress.position + 1 == self.index.byte_offsets.len() {
            self.finish_line();
            if self.done() {
                self.last_key = None;
            } else {
                self.load_line();
            }
        }
        Some(true)
    }
}
