use mon_core::{Layout, Options, Session};
use serde::Deserialize;
use std::collections::BTreeMap;
use std::process::Command;

#[derive(Deserialize)]
struct Course {
    layouts: BTreeMap<String, Layout>,
    lessons: BTreeMap<String, Vec<Vec<String>>>,
}

fn course() -> Course {
    let source = r#"
        const fs = require('node:fs');
        const vm = require('node:vm');
        const read = file => fs.readFileSync('../' + file + '.js', 'utf8');
        const {layouts, lessons, clusters} = vm.runInNewContext(
            read('keymaps') + '\n' + read('lessons') + '\n({layouts,lessons,clusters})', {window:{}}
        );
        const grouped = Object.entries(lessons).map(([id, lesson]) => [id, lesson.lines.map(clusters)]);
        process.stdout.write(JSON.stringify({layouts, lessons:Object.fromEntries(grouped)}));
    "#;
    let output = Command::new("node").args(["-e", source]).output().unwrap();
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    serde_json::from_slice(&output.stdout).unwrap()
}

#[test]
fn every_lesson_and_cluster_matches_the_shared_course() {
    let Course { layouts, lessons } = course();
    assert!(layouts.contains_key("anonta") && layouts.contains_key("a1"));
    assert!(!lessons.is_empty());
    for (name, layout) in layouts {
        let mut keys = BTreeMap::new();
        for (code, pair) in &layout {
            keys.insert(&pair[1], (code, true));
            keys.insert(&pair[0], (code, false));
        }
        for (id, lines) in &lessons {
            let mut session = Session::new(
                Options {
                    lines: lines.iter().map(|line| line.concat()).collect(),
                    layout: layout.clone(),
                    wrong_key: "wait".into(),
                },
                None,
            );
            let mut now = 0.;
            for (i, line) in lines.iter().enumerate() {
                for cluster in line {
                    for ch in cluster.chars() {
                        let state = session.state();
                        assert_eq!(state.snapshot.line, i, "{name} {id}");
                        assert_eq!(state.cluster, cluster, "{name} {id}");
                        let glyph = ch.to_string();
                        assert_eq!(state.wanted, glyph, "{name} {id}");
                        let (code, shifted) = keys[&glyph];
                        assert_eq!(session.press(code, shifted, now), Some(true), "{name} {id}");
                        now += 70.;
                    }
                }
            }
            assert!(session.done(), "{name} {id}");
            assert_eq!(session.state().accuracy, 100);
        }
    }
}
