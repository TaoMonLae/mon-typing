import { clusters, findKey, fingers, keySteps, layouts } from "./data/keymaps.js";
import { isMac } from "./platform.js";

export { layouts };
export const IDLE = 10000;
const NAMES = {
  Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
  Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Space: "Space",
};

export const keyName = (code) => NAMES[code] || code.replace(/Key|Digit/, "");
export const physicalCode = (code) => (isMac && code === "IntlBackslash" ? "Backquote" : code);

export function keyFor(layout, glyph) {
  const { code, shifted } = findKey(layout, glyph);
  return { code, shifted, finger: fingers[code], name: keyName(code), glyph };
}

export const keysFor = (layout, text) => keySteps(text).map(({ glyph }) => keyFor(layout, glyph));

export function wordsPerMinute(keys, milliseconds) {
  return keys ? Math.round((keys * 12000) / Math.max(1000, milliseconds)) : 0;
}

export function accuracyOf(keys, misses) {
  if (!keys && !misses) return 100;
  return Math.floor((100 * keys) / (keys + misses));
}

export class Typist {
  constructor({ lines, layout, wrongKey = "wait", saved = {} }) {
    this.lines = lines;
    this.layout = layout;
    this.wrongKey = wrongKey;
    this.line = saved.line ?? 0;
    this.finished = saved.finished ?? [];
    this.keys = saved.keys ?? 0;
    this.misses = saved.misses ?? 0;
    this.time = saved.time ?? 0;
    this.missed = saved.missed ?? {};
    this.lineStats = saved.lineStats ?? [];
    this.lastKey = null;
    this.loadLine();
  }

  loadLine() {
    this.text = this.lines[this.line];
    this.steps = keySteps(this.text);
    this.position = 0;
    this.error = null;
  }

  get done() {
    return this.finished.length === this.lines.length;
  }

  get wanted() {
    return keyFor(this.layout, this.steps[this.position].glyph);
  }

  get syllable() {
    let from = 0;
    let offset = 0;
    for (const cluster of clusters(this.text)) {
      const size = [...cluster].length;
      if (this.position < from + size) return { cluster, from, to: from + size, offset };
      from += size;
      offset += cluster.length;
    }
    return { cluster: "", from, to: from, offset };
  }

  get word() {
    const { offset } = this.syllable;
    return this.text.slice(0, offset).split(" ").pop() + this.text.slice(offset).split(" ")[0];
  }

  get wpm() {
    return wordsPerMinute(this.keys, this.time);
  }

  get accuracy() {
    return accuracyOf(this.keys, this.misses);
  }

  elapsed(now) {
    const gap = this.lastKey === null ? 0 : now - this.lastKey;
    return gap < IDLE ? this.time + gap : this.time;
  }

  pause(now) {
    this.time = this.elapsed(now);
    this.lastKey = null;
  }

  addTime(now) {
    const before = this.time;
    this.time = this.elapsed(now);
    this.lastKey = now;
    this.stats().time += this.time - before;
  }

  stats() {
    return (this.lineStats[this.line] ??= { keys: 0, time: 0 });
  }

  goTo(line, now) {
    this.pause(now);
    this.line = line;
    this.loadLine();
  }

  restartLine(now) {
    this.pause(now);
    this.lineStats[this.line] = undefined;
    this.loadLine();
  }

  erase() {
    if (this.error) {
      this.error = null;
      return;
    }
    if (!this.position) return;
    this.position -= 1;
    this.keys -= 1;
    this.stats().keys -= 1;
  }

  press(code, shifted, now) {
    const typed = layouts[this.layout][code]?.[shifted ? 1 : 0];
    if (!typed) return null;
    if (this.error && this.wrongKey === "backspace") return null;
    this.addTime(now);
    const size = [...typed].length;
    const expected = this.steps.slice(this.position, this.position + size).map((step) => step.glyph).join("");
    const wanted = this.steps[this.position].glyph;
    if (typed !== expected) {
      this.misses += 1;
      if (wanted !== " ") {
        const { cluster } = this.syllable;
        this.missed[cluster] = { count: (this.missed[cluster]?.count || 0) + 1, word: this.word };
      }
      this.error = { code, typed };
      return { right: false, wanted, typed };
    }
    this.error = null;
    this.keys += size;
    this.stats().keys += size;
    this.position += size;
    const lineDone = this.position === this.steps.length;
    if (lineDone) this.finishLine();
    return { right: true, wanted, typed: wanted, lineDone, done: this.done };
  }

  finishLine() {
    if (!this.finished.includes(this.line)) this.finished.push(this.line);
    if (this.done) return;
    do this.line = (this.line + 1) % this.lines.length;
    while (this.finished.includes(this.line));
    this.loadLine();
  }

  snapshot() {
    const { line, finished, keys, misses, time, missed, lineStats } = this;
    return { line, finished, keys, misses, time, missed, lineStats };
  }
}
