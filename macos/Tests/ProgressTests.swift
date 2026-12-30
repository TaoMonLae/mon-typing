import Foundation
import XCTest

@testable import MonTyping

final class ProgressTests: XCTestCase {
    private let sizes = ["alphabet-1": 2, "words-1": 3]
    private let sample = Data(
        """
        {
          "app":"mon-typing-progress", "version":1, "lesson":"words-1",
          "settings":{"language":"mnw","layout":"a1","sounds":false},
          "finished":{"alphabet-1":{"wpm":14,"accuracy":95,"met":true}},
          "results":[{"lesson":"alphabet-1","at":"2026-12-23T09:15:00.000Z","wpm":14,"accuracy":95}],
          "appSessions":{"words-1":{"order":[1,0,2],"line":1,"finished":[0],"keys":3,"misses":1,"time":910.5,
            "missed":{"က":{"word":"ကာ","count":1}},"lineStats":[{"keys":3,"time":910.5},null]}},
          "tests":{"1":{"wpm":10,"accuracy":92}},
          "keys":{"a1":{"က":{"hits":2,"misses":1,"recent":"101","typed":{"ခ":1}}}}
        }
        """.utf8)

    func testSharedFileRoundTripAndMerge() throws {
        var saved = Progress()
        try saved.importData(sample, lessonSizes: sizes)
        XCTAssertEqual(saved.settings.language, "mnw")
        XCTAssertEqual(saved.settings.layout, "a1")
        XCTAssertFalse(saved.settings.sounds)
        XCTAssertEqual(saved.lastLesson, "words-1")
        XCTAssertEqual(saved.order("words-1"), [1, 0, 2])
        XCTAssertEqual(saved.keys["a1"]?["က"]?.typed["ခ"], 1)
        XCTAssertEqual(saved.tests["1"]?.wpm, 10)
        let file = try saved.exportData()
        var merged = Progress()
        merged.recordResult(lesson: "alphabet-1", wpm: 22, accuracy: 90, met: false)
        merged.tests["1"] = Progress.Score(wpm: 32, accuracy: 94)
        for _ in 1...2 { try merged.importData(file, lessonSizes: sizes) }
        XCTAssertEqual(merged.history.count, 2)
        XCTAssertEqual(merged.settings.layout, "anonta")
        XCTAssertEqual(merged.tests["1"]?.wpm, 32)
        XCTAssertEqual(merged.best["alphabet-1"], Progress.Score(wpm: 22, accuracy: 95, met: true))
        let snapshot = try XCTUnwrap(merged.session("words-1"))
        let object = try XCTUnwrap(JSONSerialization.jsonObject(with: snapshot) as? [String: Any])
        XCTAssertEqual(object["time"] as? Double, 910.5)
        merged.setSession("words-1", snapshot: nil)
        XCTAssertNil(merged.session("words-1"))
    }

    func testEngineSnapshotCarriesShuffledOrder() throws {
        let layout = ["KeyU": ["က", "ဥ"]]
        let engine = TypingEngine(lines: ["က", "ကက"], layout: layout)
        engine.press("KeyU")
        var progress = Progress()
        progress.setSession("alphabet-1", snapshot: engine.snapshot(), order: [1, 0])
        let copy = try JSONDecoder().decode(Progress.self, from: JSONEncoder().encode(progress))
        let resumed = TypingEngine(lines: ["က", "ကက"], layout: layout, saved: copy.session("alphabet-1"))
        XCTAssertEqual(copy.order("alphabet-1"), [1, 0])
        XCTAssertEqual(resumed.state.line, 1)
        XCTAssertEqual(resumed.state.keys, 1)
    }

    func testImportKeepsFurthestPositionOnTheSameLine() throws {
        let layout = ["KeyU": ["က", "ဥ"]]
        let lines = ["ကကက", "ကကက"]
        let engine = TypingEngine(lines: lines, layout: layout)
        let id = "alphabet-1"
        var local = Progress()
        engine.press("KeyU")
        local.setSession(id, snapshot: engine.snapshot(), order: [0, 1])
        let earlier = try local.exportData()
        engine.press("KeyU")
        var backup = Progress()
        backup.setSession(id, snapshot: engine.snapshot(), order: [1, 0])
        try local.importData(backup.exportData(), lessonSizes: sizes)
        XCTAssertEqual(local.order(id), [0, 1])
        backup.setSession(id, snapshot: engine.snapshot(), order: [0, 1])
        try local.importData(backup.exportData(), lessonSizes: sizes)
        try local.importData(earlier, lessonSizes: sizes)
        let resumed = TypingEngine(lines: lines, layout: layout, saved: local.session(id))
        XCTAssertEqual(resumed.state.position, 2)
        XCTAssertEqual(resumed.state.keys, 2)
        XCTAssertEqual(local.settings.language, "both")
    }

    func testWebsiteImportSkipsInvalidEntries() throws {
        var progress = Progress()
        let backup = Data(
            """
            {
              "app":"mon-typing-progress","version":1,"lesson":"alphabet-1",
              "settings":{"layout":"old","language":5,"hands":false},
              "finished":{"words-1":{"wpm":9999,"accuracy":-1},"gone":{"wpm":20,"accuracy":90}},
              "results":[{},null,{"lesson":"words-1","at":"invalid","wpm":1,"accuracy":0}],
              "keys":{"a1":{"က":{"hits":-1,"misses":5},"x":{"hits":1,"misses":0}}},
              "appSessions":{"alphabet-1":{"order":[1,1],"line":0,"finished":[],"time":3,"keys":3,"misses":1,"missed":{},"lineStats":[]}},
              "websiteSessions":{"words-1":{"order":[0],"index":0}},
              "tests":{"1":{"wpm":"fast","accuracy":20},"9":{"wpm":10,"accuracy":95}}
            }
            """.utf8)
        try progress.importData(backup, lessonSizes: sizes, layouts: ["a1": ["KeyK": ["က", "ခ"]]])
        XCTAssertEqual(progress.settings.language, "both")
        XCTAssertEqual(progress.settings.layout, "anonta")
        XCTAssertFalse(progress.settings.hands)
        XCTAssertEqual(progress.best, ["words-1": Progress.Score(wpm: 999, accuracy: 0)])
        XCTAssertTrue(progress.history.isEmpty)
        XCTAssertTrue(progress.keys.isEmpty)
        XCTAssertTrue(progress.tests.isEmpty)
        XCTAssertNil(progress.session("alphabet-1"))
        XCTAssertNil(progress.session("words-1"))
        for bad in ["{}", "no", #"{"app":"mon-typing-progress","version":2}"#] {
            XCTAssertThrowsError(try progress.importData(Data(bad.utf8), lessonSizes: sizes))
        }
        XCTAssertEqual(progress.lastLesson, "alphabet-1")
    }

    func testRecentKeysAndHistoryLimits() {
        var progress = Progress()
        progress.recordKey(layout: "a1", wanted: "က", typed: "ခ")
        XCTAssertNil(progress.keys["a1"]?["က"]?.missRate)
        for _ in 1...19 { progress.recordKey(layout: "a1", wanted: "က", typed: "က") }
        XCTAssertEqual(progress.keys["a1"]?["က"]?.isKnown, true)
        XCTAssertEqual(progress.keys["a1"]?["က"]?.missRate, 5)
        for i in 0...200 { progress.recordResult(lesson: "words-1", wpm: i, accuracy: 96, met: i == 0) }
        XCTAssertEqual(progress.history.count, 200)
        XCTAssertEqual(progress.history.first?.wpm, 1)
        XCTAssertEqual(progress.best["words-1"]?.met, true)
    }

    func testLocalSaveRestoreMigrationAndDamageRecovery() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let url = folder.appendingPathComponent("progress.json")
        var initial = try Progress.load(from: url)
        initial.settings.appearance = "dark"
        try initial.save(to: url)
        XCTAssertEqual(try Progress.load(from: url).settings.appearance, "dark")
        try Data(#"{"settings":{"layout":"a1"}}"#.utf8).write(to: url)
        let legacy = try Progress.load(from: url)
        XCTAssertEqual(legacy.settings.layout, "a1")
        XCTAssertTrue(legacy.settings.hands)
        let damaged = Data("truncated".utf8)
        try damaged.write(to: url)
        var reported = false
        XCTAssertEqual(try Progress.load(from: url) { reported = true }.settings.layout, "anonta")
        XCTAssertTrue(reported)
        let preserved = try XCTUnwrap(
            FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil).first)
        XCTAssertTrue(preserved.lastPathComponent.hasPrefix("progress-damaged-"))
        XCTAssertEqual(try Data(contentsOf: preserved), damaged)
    }

    func testGameScoresTravelInTheFileAndOnlyRealOnesAreKept() throws {
        let levels = ["balloons": ["alphabet"], "stack": ["short", "long"], "build": ["vowels", "words"]]
        var saved = Progress()
        saved.games.record(20, .stack, "short")
        saved.games.record(3, .balloons, "alphabet")
        let added = Data(
            """
            {"app":"mon-typing-progress","version":1,"games":{
              "stack":{"short":12,"long":9,"huge":4},"balloons":{"alphabet":"9"},
              "build":{"words":11,"vowels":10},"other":{"short":1}}}
            """.utf8)
        try saved.importData(added, lessonSizes: sizes, gameLevels: levels)
        XCTAssertEqual(
            saved.games.best,
            ["stack": ["short": 20, "long": 9], "balloons": ["alphabet": 3], "build": ["vowels": 10]])
        var other = Progress()
        try other.importData(saved.exportData(), lessonSizes: sizes, gameLevels: levels)
        XCTAssertEqual(other.games, saved.games)
        let copy = try JSONDecoder().decode(Progress.self, from: JSONEncoder().encode(saved))
        XCTAssertEqual(copy.games, saved.games)
    }

    func testProgressFromTheFirstReleaseStillOpens() throws {
        let old = Data(#"{"settings":{"layout":"a1","sounds":false},"best":{"words-1":{"wpm":9,"accuracy":90}}}"#.utf8)
        let progress = try JSONDecoder().decode(Progress.self, from: old)
        XCTAssertEqual(progress.settings.layout, "a1")
        XCTAssertTrue(progress.settings.gameKeyboard)
        XCTAssertEqual(progress.best["words-1"]?.wpm, 9)
        XCTAssertEqual(progress.games, GameScores())
    }
}
