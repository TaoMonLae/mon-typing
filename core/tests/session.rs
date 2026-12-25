use mon_core::{Options, Session, Snapshot};

fn session(lines: &[&str], wrong_key: &str, saved: Option<Snapshot>) -> Session {
    let layout = [
        ("C", ["ခ", "ဃ"]),
        ("U", ["က", "ဥ"]),
        ("A", ["ေ", "ဗ"]),
        ("D", ["ိ", "ီ"]),
        ("F", ["်", "္"]),
        ("K", ["ု", "ဒ"]),
        ("8", ["၈", "ဂ"]),
        ("2", ["၂", "ဏ္ဍ"]),
        ("Space", [" ", " "]),
    ]
    .into_iter()
    .map(|(key, pair)| (key.to_owned(), pair.map(str::to_owned)))
    .collect();
    let options = Options {
        lines: lines.iter().map(|text| text.to_string()).collect(),
        layout,
        wrong_key: wrong_key.to_owned(),
    };
    Session::new(options, saved)
}

#[test]
fn consonant_first_and_missed_shift() {
    let mut engine = session(&["ကေ ဒ္ဂက ခ"], "wait", None);
    assert_eq!(engine.press("A", false, 0.), Some(false));
    assert_eq!(engine.state().wanted, "က");
    assert_eq!(engine.state().cluster, "ကေ");
    assert_eq!(engine.snapshot().position, 0);
    assert_eq!(engine.press("U", false, 50.), Some(true));
    assert_eq!(engine.state().wanted, "ေ");
    assert_eq!(engine.state().cluster, "ကေ");
    engine.press("A", false, 100.);
    engine.press("Space", false, 150.);
    engine.press("K", true, 200.);
    assert_eq!(engine.press("F", false, 250.), Some(false));
    let miss = engine.state();
    assert_eq!((miss.from, miss.snapshot.position, miss.to), (3, 4, 6));
    assert_eq!(miss.cluster, "ဒ္ဂ");
    assert_eq!(miss.error, Some("F"));
    assert_eq!(miss.typed, Some("်"));
    assert_eq!(miss.wanted, "္");
    assert_eq!(miss.snapshot.missed["ဒ္ဂ"].word, "ဒ္ဂက");
    assert_eq!(miss.snapshot.missed["ဒ္ဂ"].count, 1);
    assert_eq!(miss.accuracy, 66);
    assert_eq!(engine.press("F", true, 300.), Some(true));
    assert_eq!(engine.state().error, None);
}

#[test]
fn shortcut_advances_by_all_scalars_and_waits_for_backspace() {
    let mut engine = session(&["ဏ္ဍ က"], "backspace", None);
    assert_eq!(engine.press("Space", false, 0.), Some(false));
    assert_eq!(engine.press("2", true, 100.), None);
    engine.erase();
    assert_eq!(engine.press("2", true, 200.), Some(true));
    assert_eq!(engine.snapshot().position, 3);
    assert_eq!(engine.snapshot().keys, 3);
    assert_eq!(engine.press("A", false, 300.), Some(false));
    assert_eq!(engine.snapshot().missed.len(), 1);
    engine.erase();
    engine.press("Space", false, 400.);
    engine.erase();
    engine.press("Space", false, 500.);
    engine.press("U", false, 600.);
    assert!(engine.done());
    assert_eq!(engine.snapshot().keys, 5);
    assert_eq!(engine.snapshot().line_stats[0].as_ref().unwrap().keys, 5);
    assert_eq!(engine.state().accuracy, 71);
    assert_eq!(engine.press("U", false, 700.), None);
    engine.erase();
    assert!(engine.done());
}

#[test]
fn clock_ignores_idle_time_and_pauses() {
    let mut engine = session(&["ကခကခက"], "wait", None);
    assert_eq!(engine.press("Command", false, 0.), None);
    assert_eq!(engine.elapsed(12345.), 0.);
    engine.press("U", false, 15000.);
    engine.press("C", false, 25000.);
    assert_eq!(engine.elapsed(25200.), 200.);
    engine.pause(25300.);
    assert_eq!(engine.elapsed(50000.), 300.);
    engine.press("U", false, 60000.);
    engine.press("C", false, 61200.);
    engine.press("U", false, 61700.);
    assert_eq!(engine.snapshot().time, 2000.);
    assert_eq!(engine.state().wpm, 30);
    assert_eq!(engine.state().accuracy, 100);
    assert_eq!(engine.elapsed(62000.), 2000.);
}

#[test]
fn jump_restart_resume_and_wrap() {
    let lines = ["က", "ခ", "ကခ"];
    let mut engine = session(&lines, "wait", None);
    engine.go_to(1, 100.);
    engine.press("C", false, 200.);
    engine.press("U", false, 300.);
    engine.restart_line(400.);
    assert_eq!(engine.snapshot().position, 0);
    assert!(engine.snapshot().line_stats[2].is_none());
    let json = serde_json::to_string(engine.snapshot()).unwrap();
    let mut resumed = session(&lines, "wait", serde_json::from_str(&json).unwrap());
    assert_eq!(
        (resumed.snapshot().line, resumed.snapshot().position),
        (2, 0)
    );
    assert_eq!(resumed.snapshot().keys, 1);
    assert_eq!(resumed.snapshot().time, 200.);
    resumed.press("U", false, 800.);
    resumed.press("C", false, 900.);
    assert_eq!(resumed.snapshot().line, 0);
    resumed.press("U", false, 1000.);
    assert_eq!(resumed.snapshot().finished, [1, 2, 0]);
    assert!(resumed.done());
}

#[test]
fn invalid_saves_and_empty_lessons_are_safe() {
    let invalid = Snapshot {
        line: 5,
        finished: vec![10],
        ..Snapshot::default()
    };
    let mut engine = session(&["", "က", ""], "wait", Some(invalid));
    assert_eq!(engine.snapshot().line, 1);
    engine.press("U", false, 100.);
    assert!(engine.done());
    let empty = session(&[], "wait", None);
    assert!(empty.done());
    assert_eq!(empty.state().wanted, "");
}

#[test]
fn paused_snapshot_restores_an_incomplete_syllable_exactly_once() {
    let lines = ["ခ", "ဒ္ဂက"];
    let mut engine = session(&lines, "wait", None);
    engine.press("C", false, 0.);
    engine.press("K", true, 100.);
    engine.press("F", true, 200.);
    engine.pause(300.);
    let json = serde_json::to_string(engine.snapshot()).unwrap();
    let mut resumed = session(&lines, "wait", serde_json::from_str(&json).unwrap());
    assert_eq!(resumed.snapshot().line, 1);
    assert_eq!(resumed.snapshot().position, 2);
    assert_eq!(resumed.state().wanted, "ဂ");
    assert_eq!(resumed.state().cluster, "ဒ္ဂ");
    resumed.erase();
    resumed.press("F", true, 3000.);
    resumed.press("8", true, 3100.);
    resumed.press("U", false, 3200.);
    assert!(resumed.done());
    assert_eq!(resumed.snapshot().keys, 5);
    assert_eq!(resumed.snapshot().line_stats[1].as_ref().unwrap().keys, 4);
    assert_eq!(resumed.snapshot().time, 500.);
}

#[test]
fn abandoning_lines_discards_only_partial_credit() {
    let mut engine = session(&["က", "ခက", "ကေ"], "wait", None);
    engine.press("U", false, 0.);
    engine.press("A", false, 200.);
    engine.press("C", false, 300.);
    engine.go_to(0, 400.);
    assert_eq!(engine.snapshot().position, 1);
    assert_eq!(engine.snapshot().line, 1);
    engine.go_to(2, 500.);
    assert_eq!(engine.snapshot().keys, 1);
    assert_eq!(engine.snapshot().misses, 1);
    assert_eq!(engine.snapshot().time, 500.);
    assert!(engine.snapshot().line_stats[1].is_none());
    engine.press("U", false, 600.);
    engine.restart_line(700.);
    assert_eq!(engine.snapshot().keys, 1);
    assert_eq!(engine.snapshot().position, 0);
    engine.press("U", false, 800.);
    engine.press("A", false, 900.);
    engine.press("C", false, 1000.);
    engine.press("U", false, 1100.);
    assert_eq!(engine.snapshot().keys, 5);
    assert_eq!(engine.snapshot().finished, [0, 2, 1]);
    assert_eq!(engine.snapshot().line_stats[0].as_ref().unwrap().keys, 1);
    assert_eq!(engine.state().accuracy, 83);
}

#[test]
fn legacy_progress_restarts_unfinished_line_without_double_counting() {
    let json = r#"{"line":1,"finished":[0],"keys":2,"time":550,"order":[0,1],
        "lineStats":[{"keys":1,"time":200},{"keys":1,"time":350}]}"#;
    let mut resumed = session(&["က", "ခက"], "wait", serde_json::from_str(json).unwrap());
    assert_eq!(resumed.snapshot().finished, [0]);
    assert_eq!(resumed.snapshot().keys, 1);
    assert_eq!(resumed.snapshot().position, 0);
    assert_eq!(resumed.snapshot().time, 550.);
    resumed.press("C", false, 600.);
    resumed.press("U", false, 700.);
    assert_eq!(resumed.snapshot().keys, 3);
    assert_eq!(resumed.snapshot().line_stats[1].as_ref().unwrap().keys, 2);
}

#[test]
fn invalid_cursor_does_not_skip_keys_or_discard_finished_lines() {
    for (position, keys, credited) in [(2, 3, 2), (1, 2, 0), (1, 1, 1), (999, 2, 1)] {
        let saved = serde_json::json!({
            "line":1, "position":position, "finished":[0], "keys":keys,
            "lineStats":[{"keys":1,"time":50},{"keys":credited,"time":50}]
        });
        let mut session = session(&["က", "ခက"], "wait", serde_json::from_value(saved).unwrap());
        assert_eq!(session.snapshot().position, 0);
        assert_eq!(session.snapshot().keys, 1);
        session.erase();
        assert_eq!(session.state().wanted, "ခ");
    }
}
