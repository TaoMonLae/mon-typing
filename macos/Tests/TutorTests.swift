import XCTest

@testable import MonTyping

final class TutorTests: XCTestCase {
    private func makeTutor(_ progress: MonTyping.Progress = MonTyping.Progress()) throws -> Tutor {
        var local = progress
        local.settings.sounds = false
        return Tutor(course: try Course.load(), progress: local, persistent: false)
    }

    private func type(_ text: String, in tutor: Tutor) {
        for scalar in text.unicodeScalars {
            let glyph = String(scalar)
            let hint = KeyHint(glyph: glyph, map: tutor.layout, course: tutor.course)
            guard !hint.code.isEmpty, tutor.state.wanted == glyph else {
                return XCTFail("Expected \(glyph) on \(hint.code), tutor wants \(tutor.state.wanted)")
            }
            tutor.press(hint.code, hint.shifted)
        }
    }

    func testBundledCourseAndLocalization() throws {
        let tutor = try makeTutor()
        let course = tutor.course
        XCTAssertEqual(
            course.stages.map(\.id),
            ["alphabet", "vowels", "words", "proverbs", "sentences", "paragraphs", "articles"])
        XCTAssertEqual(Set(course.ids), Set(course.lessons.keys))
        XCTAssertEqual(course.ids.count, course.lessons.count)
        XCTAssertEqual(course.next(after: try XCTUnwrap(course.ids.last)), course.ids.first)
        XCTAssertEqual(tutor.screen, .practice)
        XCTAssertEqual(tutor.lessonID, course.ids.first)
        XCTAssertEqual(tutor.settings.layout, "anonta")
        XCTAssertEqual(tutor.state.wanted, "က")
        XCTAssertEqual(tutor.t("linePosition", 1, 3), "Line 1 of 3")
        tutor.progress.settings.language = "mnw"
        XCTAssertEqual(tutor.stageName("alphabet"), course.stages.first?.mon)
        XCTAssertEqual(tutor.t("linePosition", 1, 3), "၁ / ၃")
    }

    func testPairedControlsAndPortableLanguageSetting() throws {
        let tutor = try makeTutor()
        let key = KeyHint(glyph: "က", map: tutor.layout, course: tutor.course)
        XCTAssertTrue(tutor.bilingual)
        XCTAssertEqual(tutor.control("course"), "ခန်လ္ၚတ်  ·  Course")
        XCTAssertTrue(tutor.fingerHint(key).contains("Right index finger on U"))
        XCTAssertTrue(tutor.fingerHint(key).contains("တဲစၞောန် U"))
        let file = try tutor.progress.exportData()
        let json = try XCTUnwrap(JSONSerialization.jsonObject(with: file) as? [String: Any])
        XCTAssertEqual((json["settings"] as? [String: Any])?["language"] as? String, "en")
        tutor.progress.settings.language = "en"
        XCTAssertEqual(tutor.control("course"), "Course")
        XCTAssertEqual(tutor.fingerHint(key), "Right index finger on U")
        try tutor.progress.importData(file, lessonSizes: tutor.course.lessons.mapValues { $0.lines.count })
        XCTAssertTrue(tutor.bilingual)
    }

    func testCourseNavigationAndContinuousText() throws {
        let tutor = try makeTutor()
        tutor.back()
        XCTAssertEqual(tutor.screen, .lessons("alphabet"))
        tutor.press("KeyU", false)
        XCTAssertEqual(tutor.state.keys, 0)
        tutor.back()
        XCTAssertEqual(tutor.screen, .course)
        tutor.progress.settings.shuffle = true
        for stage in tutor.course.stages where stage.id == "paragraphs" || stage.id == "articles" {
            let id = try XCTUnwrap(stage.ids.first)
            tutor.openLesson(id)
            XCTAssertEqual(tutor.lines, tutor.course.lessons[id]?.lines)
            XCTAssertEqual(tutor.order, Array(tutor.lines.indices))
            XCTAssertFalse(tutor.keyboardShown)
            tutor.escape()
            XCTAssertEqual(tutor.screen, .lessons(stage.id))
        }
        tutor.navigate(.settings)
        tutor.progress.settings.layout = "a1"
        tutor.progress.settings.shuffle = false
        tutor.openLesson("alphabet-1", fresh: true)
        XCTAssertTrue(tutor.keyboardShown)
        XCTAssertEqual(tutor.layout["KeyK"]?.first, "က")
        type(tutor.state.text, in: tutor)
        XCTAssertEqual(tutor.progress.keys["a1"]?["က"]?.hits, 1)
    }

    func testScoreAdvancesOnceAndRetryStartsClean() throws {
        let tutor = try makeTutor()
        let id = tutor.lessonID
        let text = tutor.lines.joined()
        type(text, in: tutor)
        XCTAssertTrue(tutor.state.done)
        XCTAssertEqual(tutor.screen, .result)
        XCTAssertTrue(tutor.goalReached)
        XCTAssertEqual(tutor.progress.best[id]?.accuracy, 100)
        XCTAssertEqual(tutor.progress.history.first?.wpm, tutor.state.wpm)
        XCTAssertNil(tutor.progress.session(id))
        XCTAssertEqual(tutor.current, tutor.course.next(after: id))
        tutor.press("KeyU", false)
        XCTAssertEqual(tutor.progress.history.count, 1)
        tutor.openLesson(id, fresh: true)
        XCTAssertEqual(tutor.state.position, 0)
        XCTAssertEqual(tutor.state.keys, 0)
        XCTAssertTrue(tutor.state.finished.isEmpty)
        XCTAssertEqual(tutor.progress.history.count, 1)
    }

    func testCheckpointResumeAndNavigationWithShuffle() throws {
        let tutor = try makeTutor()
        tutor.progress.settings.shuffle = true
        tutor.openLesson("words-1", fresh: true)
        let first = tutor.state.text
        type(first, in: tutor)
        tutor.escape()
        XCTAssertTrue(tutor.paused)
        XCTAssertFalse(tutor.active)
        let saved = try JSONEncoder().encode(tutor.progress)
        let resumed = try makeTutor(JSONDecoder().decode(MonTyping.Progress.self, from: saved))
        XCTAssertEqual(resumed.lessonID, "words-1")
        XCTAssertEqual(resumed.order, tutor.order)
        XCTAssertEqual(resumed.state.line, 1)
        XCTAssertEqual(resumed.state.finished, [0])
        XCTAssertEqual(resumed.state.keys, first.unicodeScalars.count)
        resumed.jump(to: 2)
        XCTAssertEqual(resumed.state.text, tutor.lines[2])
        type(resumed.state.wanted, in: resumed)
        resumed.restartLine()
        XCTAssertFalse(resumed.active)
        XCTAssertEqual(resumed.state.position, 0)
        resumed.openLesson("words-1", fresh: true)
        XCTAssertNil(resumed.progress.session("words-1"))
        XCTAssertEqual(resumed.state.line, 0)
    }

    func testMissedShiftBackspaceAndMistakePractice() throws {
        let tutor = try makeTutor()
        let lesson = tutor.lessonID
        tutor.press("KeyC", false)
        XCTAssertEqual(tutor.state.misses, 1)
        XCTAssertEqual(tutor.progress.keys["anonta"]?["က"]?.typed["ခ"], 1)
        type(tutor.lines.joined(), in: tutor)
        XCTAssertLessThan(tutor.state.accuracy, 100)
        let destination = tutor.current
        let word = try XCTUnwrap(tutor.state.missed["က"]?.word)
        tutor.practice([word, word, ""])
        XCTAssertEqual(tutor.lines, ["က က က က က"])
        type(tutor.lines.joined(), in: tutor)
        XCTAssertEqual(tutor.screen, .result)
        XCTAssertEqual(tutor.progress.history.map(\.lesson), [lesson])
        XCTAssertEqual(tutor.current, destination)
        tutor.progress.settings.wrongKey = "backspace"
        tutor.practice(["ဒ္ဂ"])
        tutor.press("KeyK", true)
        tutor.press("KeyF", false)
        XCTAssertEqual(tutor.state.missed["ဒ္ဂ"]?.count, 1)
        tutor.press("KeyF", true)
        XCTAssertEqual(tutor.state.position, 1)
        tutor.press("Backspace", false)
        XCTAssertNil(tutor.state.error)
        tutor.press("KeyF", true)
        XCTAssertEqual(tutor.state.position, 2)
        tutor.press("Delete", false)
        XCTAssertEqual(tutor.state.position, 1)
        tutor.back()
        XCTAssertEqual(tutor.screen, .keys)
    }

    func testTimedTestStartsOnInputAndEarlyExitDoesNotSetBest() throws {
        let tutor = try makeTutor()
        tutor.navigate(.timed)
        XCTAssertEqual(tutor.screen, .timed)
        XCTAssertEqual(tutor.secondsLeft, 60)
        XCTAssertFalse(tutor.active)
        type(tutor.state.wanted, in: tutor)
        XCTAssertTrue(tutor.active)
        tutor.tick()
        tutor.escape()
        XCTAssertFalse(tutor.active)
        XCTAssertFalse(tutor.canType)
        XCTAssertEqual(tutor.testScore?.accuracy, 100)
        XCTAssertTrue(tutor.progress.tests.isEmpty)
        tutor.escape()
        XCTAssertNil(tutor.testScore)
        XCTAssertTrue(tutor.canType)
        tutor.testMinutes = 3
        tutor.testSource = "articles"
        tutor.newTest()
        XCTAssertEqual(tutor.secondsLeft, 180)
        type(tutor.state.wanted, in: tutor)
        tutor.resign()
        XCTAssertNotNil(tutor.testScore)
        XCTAssertTrue(tutor.progress.tests.isEmpty)
        XCTAssertTrue(tutor.progress.history.isEmpty)
    }

    func testTimedExamUsesRealDurationAndClosesAtLimit() throws {
        var time = 100.0
        let tutor = Tutor(course: try Course.load(), progress: Progress(), persistent: false, uptime: { time })
        tutor.progress.settings.sounds = false
        tutor.navigate(.timed)
        time += 30
        tutor.tick()
        XCTAssertEqual(tutor.secondsLeft, 60)
        for _ in 0..<20 { type(tutor.state.wanted, in: tutor) }
        time += 59.1
        tutor.tick()
        XCTAssertEqual(tutor.secondsLeft, 1)
        time += 1
        tutor.press("KeyU", false)
        XCTAssertEqual(tutor.state.keys, 20)
        XCTAssertEqual(tutor.testScore, Progress.Score(wpm: 4, accuracy: 100))
        XCTAssertEqual(tutor.progress.tests["1"], tutor.testScore)
        XCTAssertFalse(tutor.canType)
    }

    func testSettingsRoundTripKeepsCursor() throws {
        let tutor = try makeTutor()
        type("က ခ", in: tutor)
        tutor.navigate(.settings)
        tutor.progress.settings.layout = "a1"
        tutor.navigate(.practice)
        XCTAssertEqual(tutor.state.position, 3)
        XCTAssertEqual(tutor.state.wanted, " ")
        tutor.restartLine()
        XCTAssertNil(tutor.progress.session(tutor.lessonID))
        XCTAssertEqual(tutor.state.keys, 0)
    }

    func testRepeatedNavigationKeepsTheCurrentExercise() throws {
        let tutor = try makeTutor()
        tutor.practice(["ကာ"])
        tutor.press("KeyU", false)
        tutor.navigate(.practice)
        XCTAssertEqual(tutor.lessonID, "practice")
        XCTAssertEqual(tutor.state.position, 1)
        tutor.navigate(.timed)
        type(tutor.state.wanted, in: tutor)
        tutor.navigate(.timed)
        XCTAssertTrue(tutor.active)
        XCTAssertGreaterThan(tutor.state.keys, 0)
    }

    func testSettingsReturnsToTheScreenItOpenedFrom() throws {
        let tutor = try makeTutor()
        for origin in [Screen.keys, .lessons("words"), .course] {
            tutor.navigate(origin)
            tutor.navigate(.settings)
            tutor.escape()
            XCTAssertEqual(tutor.screen, origin)
        }
        tutor.practice(["ကာ"])
        tutor.navigate(.settings)
        tutor.back()
        XCTAssertEqual(tutor.screen, .practice)
        XCTAssertEqual(tutor.lessonID, "practice")
    }

    func testLatchedShiftLastsForOneKey() throws {
        let tutor = try makeTutor()
        tutor.shiftLatched = true
        tutor.press("KeyU", false)
        XCTAssertFalse(tutor.shiftLatched)
        tutor.shiftLatched = true
        tutor.navigate(.course)
        XCTAssertFalse(tutor.shiftLatched)
    }

    func testSearchFindsPartialSyllablesAndMonDigits() throws {
        let course = try Course.load()
        let lesson = Course.Lesson(
            stage: "words", title: "က 12", lines: ["ကောန်ၚာ်"], credit: nil, pages: nil)
        for query in ["", "  ", "က", "ကေ", "ကောန်", "12", "၁၂", " ကောန် ", "ၚာ", "\u{1004}ာ"] {
            XCTAssertTrue(lesson.matches(query), query)
        }
        XCTAssertFalse(lesson.matches("ခ"))
        XCTAssertFalse(lesson.matches("၃"))
        for id in course.ids {
            let item = try XCTUnwrap(course.lessons[id])
            XCTAssertTrue(item.matches(item.title), id)
            XCTAssertTrue(item.matches(String(item.lines[0].unicodeScalars.prefix(1))), id)
        }
    }

    func testMostMissedOrderIsStable() throws {
        let tutor = try makeTutor()
        tutor.practice(["က", "ခ", "မ"])
        while !tutor.state.done {
            if tutor.state.position == 0 { tutor.press("KeyQ", false) }
            type(tutor.state.wanted, in: tutor)
        }
        XCTAssertEqual(tutor.state.mostMissed.map(\.key), ["က", "ခ", "မ"])
    }
}
