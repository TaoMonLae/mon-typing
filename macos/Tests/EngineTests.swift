import XCTest

@testable import MonTyping

final class EngineTests: XCTestCase {
    func testBundledLayoutsTypeInUnicodeOrder() throws {
        let course = try Course.load()
        for name in ["anonta", "a1"] {
            let layout = try XCTUnwrap(course.layouts[name])
            let engine = TypingEngine(lines: ["တၟေၚ်"], layout: layout)
            let vowel = KeyHint(glyph: "ေ", map: layout, course: course)
            XCTAssertEqual(engine.press(vowel.code, shifted: vowel.shifted, now: 0), false)
            XCTAssertEqual(engine.state.typed, "ေ")
            XCTAssertEqual(engine.state.cluster, "တၟေ")
            XCTAssertEqual(engine.state.missed["တၟေ"]?.word, "တၟေၚ်")
            for (index, glyph) in ["တ", "ၟ", "ေ", "ၚ", "်"].enumerated() {
                let key = KeyHint(glyph: glyph, map: layout, course: course)
                XCTAssertEqual(engine.state.wanted, glyph)
                XCTAssertEqual(engine.press(key.code, shifted: key.shifted, now: Double(index + 1) * 400), true)
            }
            XCTAssertTrue(engine.state.done)
            XCTAssertEqual(engine.state.accuracy, 83)
            XCTAssertEqual(engine.state.wpm, 30)
        }
    }

    func testShortcutResumeAndBackspace() throws {
        let course = try Course.load()
        let layout = try XCTUnwrap(course.layouts["anonta"])
        let lines = ["ဏ္ဍ", "ကေ"]
        let engine = TypingEngine(lines: lines, layout: layout)
        XCTAssertEqual(engine.press("Digit2", shifted: true, now: 0), true)
        XCTAssertEqual(engine.state.keys, 3)
        XCTAssertEqual(engine.state.finished, [0])
        let resumed = TypingEngine(
            lines: lines, layout: layout, wrongKey: "backspace", saved: engine.snapshot())
        XCTAssertEqual(resumed.state, engine.state)
        XCTAssertEqual(resumed.press("KeyA", now: 100), false)
        XCTAssertNil(resumed.press("KeyU", now: 150))
        resumed.erase()
        XCTAssertEqual(resumed.press("KeyU", now: 200), true)
        XCTAssertEqual(resumed.elapsed(now: 350), 250)
        resumed.pause(now: 400)
        XCTAssertEqual(resumed.elapsed(now: 60_000), 300)
        XCTAssertEqual(resumed.press("KeyA", now: 60_100), true)
        XCTAssertTrue(resumed.state.done)
        XCTAssertEqual(resumed.state.lineStats.compactMap { $0?.keys }.last, 2)
    }

    func testResumeInsideSyllableAndRestartWithoutInflatingScore() throws {
        let layout = try XCTUnwrap(Course.load().layouts["anonta"])
        let lines = ["ခ", "ကေ"]
        let engine = TypingEngine(lines: lines, layout: layout)
        engine.press("KeyC", now: 0)
        engine.press("KeyU", now: 100)
        engine.pause(now: 200)
        var progress = Progress()
        progress.setSession("sample", snapshot: engine.snapshot(), order: [0, 1])
        let data = try JSONEncoder().encode(progress)
        let restored = try JSONDecoder().decode(Progress.self, from: data)
        let resumed = TypingEngine(lines: lines, layout: layout, saved: restored.session("sample"))
        XCTAssertEqual(resumed.state, engine.state)
        XCTAssertEqual(resumed.state.wanted, "ေ")
        resumed.goTo(0, now: 300)
        XCTAssertEqual(resumed.state.line, 1)
        resumed.restartLine(now: 400)
        XCTAssertEqual(resumed.state.position, 0)
        XCTAssertEqual(resumed.state.keys, 1)
        resumed.press("KeyU", now: 500)
        resumed.press("KeyA", now: 600)
        XCTAssertTrue(resumed.state.done)
        XCTAssertEqual(resumed.state.keys, 3)
    }
}
