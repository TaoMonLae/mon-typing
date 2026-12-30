import AppKit
import SwiftUI
import XCTest

@testable import MonTyping

final class WindowTests: XCTestCase {
    private final class ExerciseWindow: NSWindow {
        override var isKeyWindow: Bool { true }

        func press(_ key: UInt16, _ value: String, flags: NSEvent.ModifierFlags = []) throws {
            let event = try XCTUnwrap(
                NSEvent.keyEvent(
                    with: .keyDown, location: .zero, modifierFlags: flags, timestamp: 0,
                    windowNumber: windowNumber, context: nil, characters: value,
                    charactersIgnoringModifiers: value, isARepeat: false, keyCode: key))
            NSApp.sendEvent(event)
        }
    }

    func testHongsaKeyTiming() throws {
        let art = try XCTUnwrap(Bundle.main.url(forResource: "hongsa-rail", withExtension: "webp"))
        XCTAssertNotNil(NSImage(contentsOf: art))
        let start = HongsaMotion(elapsed: 0)
        XCTAssertEqual(start.press, 0)
        XCTAssertEqual(start.reveal, 0)
        XCTAssertEqual(start.caret, 0)
        XCTAssertEqual(start.opacity, 1)
        XCTAssertEqual(HongsaMotion(elapsed: 0.145).press, 1)
        XCTAssertEqual(HongsaMotion(elapsed: 0.345).press, 0)
        let wordmark = HongsaMotion(elapsed: 0.540)
        XCTAssertEqual(wordmark.reveal, 1)
        XCTAssertEqual(wordmark.caret, 0)
        XCTAssertEqual(wordmark.opacity, 1)
        XCTAssertEqual(HongsaMotion(elapsed: 0.650).opacity, 0.5, accuracy: 0.001)
        XCTAssertEqual(HongsaMotion(elapsed: 0.760).opacity, 0)
    }

    @MainActor
    func testOpeningIsConsumedOnceAndKeepsTheFirstKey() throws {
        let tutor = Tutor(course: try Course.load(), progress: Progress(), persistent: false)
        tutor.progress.settings.sounds = false
        let size = NSSize(width: 1180, height: 720)
        var pending = true
        let launch = Binding(get: { pending }, set: { pending = $0 })
        func openWindow() -> ExerciseWindow {
            let window = ExerciseWindow(
                contentRect: NSRect(origin: .zero, size: size), styleMask: [.titled, .resizable],
                backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = NSHostingView(rootView: TutorWindow(tutor: tutor, launchPending: launch))
            window.setContentSize(size)
            RunLoop.main.run(until: Date().addingTimeInterval(0.1))
            XCTAssertFalse(pending)
            return window
        }

        let first = openWindow()
        try first.press(53, "\u{1b}")
        if NSWorkspace.shared.accessibilityDisplayShouldReduceMotion {
            XCTAssertNotEqual(tutor.screen, .practice)
            tutor.navigate(.practice)
        } else {
            XCTAssertEqual(tutor.screen, .practice)
        }
        first.close()
        let reopened = openWindow()
        try reopened.press(53, "\u{1b}")
        XCTAssertNotEqual(tutor.screen, .practice)
        reopened.close()

        tutor.navigate(.practice)
        pending = true
        let relaunched = openWindow()
        defer { relaunched.close() }
        XCTAssertFalse(tutor.active)
        try relaunched.press(32, "u")
        XCTAssertEqual(tutor.state.position, 1)
        XCTAssertEqual(tutor.state.keys, 1)
        try relaunched.press(49, " ")
        XCTAssertEqual(tutor.state.position, 2)
        try relaunched.press(53, "\u{1b}")
        XCTAssertTrue(tutor.paused)
    }

    @MainActor
    private func open(_ tutor: Tutor) -> ExerciseWindow {
        let size = NSSize(width: 1180, height: 720)
        let window = ExerciseWindow(
            contentRect: NSRect(origin: .zero, size: size), styleMask: [.titled, .resizable],
            backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = NSHostingView(
            rootView: TutorWindow(tutor: tutor, launchPending: .constant(false)))
        window.setContentSize(size)
        settle()
        return window
    }

    @MainActor
    private func settle() {
        RunLoop.main.run(until: Date().addingTimeInterval(0.1))
    }

    @MainActor
    func testCountdownRunsDuringFastTyping() throws {
        var time = 100.0
        let tutor = Tutor(course: try Course.load(), progress: Progress(), persistent: false, uptime: { time })
        tutor.progress.settings.sounds = false
        tutor.navigate(.timed)
        let window = open(tutor)
        defer { window.close() }
        for _ in 0..<20 {
            let hint = KeyHint(glyph: tutor.state.wanted, map: tutor.layout, course: tutor.course)
            tutor.press(hint.code, hint.shifted)
            time += 1
            settle()
        }
        XCTAssertLessThan(tutor.secondsLeft, 50)
    }

    @MainActor
    func testEscapeLeavesScreensWithoutTyping() throws {
        let tutor = Tutor(course: try Course.load(), progress: Progress(), persistent: false)
        tutor.progress.settings.sounds = false
        tutor.navigate(.lessons("words"))
        let window = open(tutor)
        defer { window.close() }
        try window.press(53, "\u{1b}")
        XCTAssertEqual(tutor.screen, .course)
    }

    @MainActor
    func testAppearanceReturnsToSystem() throws {
        let tutor = Tutor(course: try Course.load(), progress: Progress(), persistent: false)
        tutor.navigate(.settings)
        let window = open(tutor)
        defer {
            window.close()
            NSApp.appearance = nil
        }
        for (choice, name) in [("dark", NSAppearance.Name.darkAqua), ("light", .aqua)] {
            tutor.progress.settings.appearance = choice
            settle()
            XCTAssertEqual(window.contentView?.effectiveAppearance.name, name)
        }
        tutor.progress.settings.appearance = "system"
        settle()
        XCTAssertNil(NSApp.appearance)
        XCTAssertNil(window.appearance)
    }

    private func keyHistory() -> MonTyping.Progress {
        var progress = Progress()
        progress.settings.sounds = false
        func record(_ layout: String, _ samples: [(String, Int, Int, String)]) {
            for (glyph, attempts, errors, typed) in samples {
                for index in 0..<attempts {
                    progress.recordKey(layout: layout, wanted: glyph, typed: index < errors ? typed : glyph)
                }
            }
        }
        record(
            "anonta",
            [
                ("ဨ", 12, 8, "ဟ"), ("ဝ", 13, 7, "တ"), ("ၞ", 15, 6, "ယ"),
                ("ဇ", 17, 6, "ၞ"), ("ံ", 12, 3, "ဴ"), ("ဂ", 11, 2, "၈"),
                ("ဏ", 13, 2, "စ"), ("ရ", 13, 2, "၇"), ("ဍ", 11, 2, "၁"),
                ("က", 34, 1, "ခ"), ("ခ", 25, 0, ""), ("မ", 21, 0, ""),
                ("န", 10, 1, "မ"), ("အ", 12, 1, "ပ"), ("ပ", 15, 2, "အ"),
                ("ၚ", 14, 1, "က"), ("သ", 19, 1, "စ"), ("စ", 18, 0, ""),
                ("ေ", 15, 2, " "), ("ျ", 14, 0, ""), ("ိ", 14, 1, "ီ"),
                ("်", 12, 0, ""), ("ါ", 11, 1, "ာ"), ("ြ", 10, 2, "ဲ"),
                ("ု", 12, 1, "ူ"), ("ာ", 26, 1, "ါ"), ("။", 13, 1, "၊"),
            ])
        record(
            "a1",
            [
                ("က", 25, 0, ""), ("ဟ", 16, 4, "ဂ"), ("မ", 12, 2, "န"),
                ("သ", 25, 1, "ဝ"), ("တ", 11, 1, "ရ"), ("ိ", 12, 4, "ု"),
                ("လ", 15, 3, " "), ("ခ", 15, 2, "က"), ("ယ", 13, 0, ""),
            ])
        let lessons = [
            ("alphabet-1", 17, 89), ("alphabet-2", 18, 91), ("words-1", 22, 96),
            ("proverbs-1", 21, 94), ("vowels-1", 24, 87),
        ]
        progress.history = lessons.enumerated().map { index, result in
            Progress.Result(
                lesson: result.0, wpm: result.1, accuracy: result.2, at: "2026-12-\(21 + index)T08:00:00Z")
        }
        return progress
    }
    @MainActor
    func testMonLabelsUseBundledGlyphs() throws {
        let course = try Course.load()
        let mon = try XCTUnwrap(course.labels["mnw"])
        let english = try XCTUnwrap(course.labels["en"])
        XCTAssertEqual(Set(mon.keys), Set(english.keys))
        let font = MonFont.native(15)
        XCTAssertEqual(font.fontName, "Z11MyanSans")
        let labels = Array(mon.values) + course.stages.map(\.mon) + ["၀၁၂၃၄၅၆၇၈၉"]
        for label in labels {
            XCTAssertFalse(label.contains("\u{1004}"), label)
            for scalar in label.unicodeScalars where (0x1000...0x109f).contains(scalar.value) {
                XCTAssertTrue(font.coveredCharacterSet.contains(scalar), label)
            }
        }
        XCTAssertEqual(mon["course"], "ခန်လ္ၚတ်")
        XCTAssertEqual(mon["advanced"], "ကဆံၚ်သၠုၚ်")
        XCTAssertTrue(mon["anontaNote"]?.contains("◌ေ") == true)
        XCTAssertNotEqual(mon["creditWiki"], mon["creditDictionary"])
        let tutor = Tutor(course: course, progress: Progress(), persistent: false)
        tutor.progress.settings.language = "mnw"
        XCTAssertEqual(tutor.digits("21 WPM 82% 0:23"), "၂၁ WPM ၈၂% ၀:၂၃")
        XCTAssertEqual(tutor.digits("0 / 513"), "၀ / ၅၁၃")
        let choices = tutor.stageItems()
        XCTAssertEqual(choices.map(\.title), course.stages.map(\.mon) + ["ခန်လ္ၚတ်"])
        choices[6].action()
        XCTAssertEqual(tutor.screen, .lessons("articles"))
    }
    @MainActor
    func testStackRedrawsTheWordAfterEveryKey() throws {
        let tutor = Tutor(course: try Course.load(), progress: Progress(), persistent: false)
        tutor.progress.settings.sounds = false
        tutor.openGame(.stack)
        let window = open(tutor)
        defer { window.close() }
        let view = try XCTUnwrap(window.contentView)
        func drawnWord() throws -> Data {
            settle()
            let area = NSRect(x: 628, y: 335, width: 120, height: 45)
            let bitmap = try XCTUnwrap(view.bitmapImageRepForCachingDisplay(in: area))
            view.cacheDisplay(in: area, to: bitmap)
            return try XCTUnwrap(bitmap.tiffRepresentation)
        }
        let wrong: Glyph = tutor.game?.wanted == "၊" ? "။" : "၊"
        let hint = tutor.hint(for: wrong)
        tutor.press(hint.code, hint.shifted)
        XCTAssertNotNil(tutor.game?.wrong)
        let slip = try drawnWord()
        XCTAssertEqual(try drawnWord(), slip)
        tutor.press("Backspace", false)
        XCTAssertNil(tutor.game?.wrong)
        XCTAssertNotEqual(try drawnWord(), slip)
    }

    @MainActor
    func testGameScreensTakeKeysAndDraw() throws {
        let tutor = Tutor(course: try Course.load(), progress: Progress(), persistent: false)
        tutor.progress.settings.sounds = false
        let window = open(tutor)
        defer { window.close() }
        func capture(_ name: String) throws {
            settle()
            let view = try XCTUnwrap(window.contentView)
            view.layoutSubtreeIfNeeded()
            let bitmap = try XCTUnwrap(view.bitmapImageRepForCachingDisplay(in: view.bounds))
            view.cacheDisplay(in: view.bounds, to: bitmap)
            let file = XCTAttachment(
                data: try XCTUnwrap(bitmap.representation(using: .png, properties: [:])),
                uniformTypeIdentifier: "public.png")
            file.name = name
            file.lifetime = .keepAlways
            add(file)
        }
        for (language, look) in [("both", NSAppearance.Name.aqua), ("mnw", .darkAqua), ("en", .aqua)] {
            tutor.progress.settings.language = language
            window.appearance = NSAppearance(named: look)
            window.setContentSize(
                language == "en" ? NSSize(width: 1030, height: 655) : NSSize(width: 1280, height: 780))
            tutor.navigate(.games)
            try capture("Games-" + language)
            for kind in GameKind.allCases {
                tutor.openGame(kind)
                try capture("\(kind)-ready-" + language)
                let wanted = try XCTUnwrap(tutor.game?.wanted)
                let hint = tutor.hint(for: wanted)
                let code = try XCTUnwrap((UInt16(0)...0x33).first { MacKey.code($0) == hint.code })
                try window.press(code, String(wanted), flags: hint.shifted ? .shift : [])
                XCTAssertEqual(tutor.game?.phase, .playing)
                XCTAssertEqual(tutor.game?.attempts, 1)
                try capture("\(kind)-play-" + language)
                XCTAssertGreaterThan(try XCTUnwrap(tutor.game?.time), 0)
                try window.press(53, "\u{1b}")
                XCTAssertEqual(tutor.game?.paused, true)
                tutor.finishGame()
                try capture("\(kind)-over-" + language)
                try window.press(32, "u")
                XCTAssertEqual(tutor.screen, .gameOver)
            }
            tutor.openLesson("alphabet-1", fresh: true)
            while tutor.screen == .practice {
                let hint = KeyHint(glyph: tutor.state.wanted, map: tutor.layout, course: tutor.course)
                tutor.press(hint.code, hint.shifted)
            }
            try capture("Finished-" + language)
            tutor.openRound()
            try capture("Round-" + language)
        }
    }

    @MainActor
    func testPracticeEventsAndNavigation() throws {
        let tutor = Tutor(course: try Course.load(), progress: Progress(), persistent: false)
        tutor.progress.settings.sounds = false
        let size = NSSize(width: 1180, height: 720)
        let window = ExerciseWindow(
            contentRect: NSRect(origin: .zero, size: size), styleMask: [.titled, .resizable],
            backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        defer { window.close() }
        let view = NSHostingView(rootView: TutorWindow(tutor: tutor, launchPending: .constant(false)))
        window.contentView = view
        window.setContentSize(size)
        window.appearance = NSAppearance(named: .aqua)
        func settle() {
            RunLoop.main.run(until: Date().addingTimeInterval(0.1))
            view.layoutSubtreeIfNeeded()
        }
        func capture(_ name: String, target: NSView? = nil) throws {
            settle()
            let content = target ?? view
            let bitmap = try XCTUnwrap(content.bitmapImageRepForCachingDisplay(in: content.bounds))
            content.cacheDisplay(in: content.bounds, to: bitmap)
            let image = try XCTUnwrap(bitmap.representation(using: .png, properties: [:]))
            XCTAssertGreaterThan(image.count, 5000)
            let file = XCTAttachment(data: image, uniformTypeIdentifier: "public.png")
            file.name = name
            file.lifetime = .keepAlways
            add(file)
        }
        try capture("Practice")
        try window.press(32, "u")
        try window.press(49, " ")
        XCTAssertEqual(tutor.state.position, 2)
        try window.press(8, "c", flags: .shift)
        XCTAssertEqual(tutor.state.misses, 1)
        try window.press(8, "c")
        XCTAssertEqual(tutor.state.position, 3)
        try window.press(51, "\u{7f}")
        XCTAssertEqual(tutor.state.position, 2)
        try window.press(53, "\u{1b}")
        XCTAssertTrue(tutor.paused)
        tutor.navigate(.course)
        try capture("Course")
        try window.press(8, "c")
        XCTAssertEqual(tutor.state.position, 2)
        tutor.navigate(.lessons("proverbs"))
        try capture("Lessons")
        tutor.navigate(.settings)
        try capture("Settings")
        tutor.navigate(.keys)
        try capture("Keys")
        let originalProgress = tutor.progress
        tutor.progress = keyHistory()
        tutor.progress.settings.language = "en"
        window.setContentSize(.init(width: 1440, height: 836))
        try capture("KeysEnglish")
        tutor.progress.settings.language = "mnw"
        window.appearance = NSAppearance(named: .darkAqua)
        window.setContentSize(.init(width: 1470, height: 836))
        try capture("KeysMon")
        tutor.progress.settings.language = "both"
        tutor.progress.settings.layout = "a1"
        window.setContentSize(size)
        try capture("KeysA1")
        tutor.progress.settings.layout = "anonta"
        window.appearance = NSAppearance(named: .aqua)
        window.setContentSize(.init(width: 1030, height: 655))
        try capture("KeysBilingual")
        tutor.progress.settings.language = "mnw"
        tutor.progress.keys["anonta"]?["ဝ"] = .init(misses: 6, typed: ["တ": 6])
        tutor.progress.history = []
        try capture("KeysNoHistory")
        tutor.progress = originalProgress
        tutor.navigate(.timed)
        try capture("Timed")
        tutor.progress.settings.language = "mnw"
        try capture("MonTimed")
        tutor.navigate(.settings)
        try capture("MonSettings")
        window.appearance = NSAppearance(named: .darkAqua)
        func scrollView(in root: NSView) -> NSScrollView? {
            if let scroll = root as? NSScrollView { return scroll }
            return root.subviews.compactMap { scrollView(in: $0) }.first
        }
        let scroll = try XCTUnwrap(scrollView(in: view))
        let document = try XCTUnwrap(scroll.documentView)
        let bottom = max(0, document.bounds.height - scroll.contentView.bounds.height)
        scroll.contentView.scroll(to: NSPoint(x: 0, y: document.isFlipped ? bottom : 0))
        scroll.reflectScrolledClipView(scroll.contentView)
        try capture("MonCredits")
        tutor.navigate(.course)
        try capture("MonCourse")
        tutor.openLesson("sentences-1")
        tutor.press("KeyU", false)
        try capture("Mon")
        tutor.openLesson("articles-9")
        try capture("Article")
        tutor.practice(["က"])
        for glyph in tutor.state.text.unicodeScalars {
            let hint = KeyHint(glyph: String(glyph), map: tutor.layout, course: tutor.course)
            tutor.press(hint.code, hint.shifted)
        }
        try capture("Results")
        XCTAssertEqual(tutor.screen, .result)
        let list = NSHostingView(
            rootView: TutorMenuList(items: tutor.stageItems(), selected: 6, close: {})
                .frame(width: 290).background(Color.paper))
        let menuSize = NSSize(width: 290, height: 343)
        let menuWindow = ExerciseWindow(
            contentRect: NSRect(origin: .zero, size: menuSize),
            styleMask: [.titled], backing: .buffered, defer: false)
        menuWindow.isReleasedWhenClosed = false
        defer { menuWindow.close() }
        menuWindow.appearance = window.appearance
        menuWindow.contentView = list
        menuWindow.setContentSize(menuSize)
        try capture("MonMenu", target: list)
    }
}
