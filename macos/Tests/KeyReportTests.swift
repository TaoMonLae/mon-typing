import XCTest

@testable import MonTyping

final class KeyReportTests: XCTestCase {
    private typealias Stat = MonTyping.Progress.KeyStat

    private func report(_ stats: [String: Stat], layout: String = "anonta") throws -> KeyReport {
        let course = try Course.load()
        return KeyReport(stats: stats, layout: try XCTUnwrap(course.layouts[layout]), course: course)
    }

    func testRecentLessonDatesSupportBothTimestampFormats() throws {
        func result(_ at: String) -> MonTyping.Progress.Result {
            MonTyping.Progress.Result(lesson: "words-1", wpm: 18, accuracy: 96, at: at)
        }
        let date = try XCTUnwrap(result("2026-12-24T16:00:00.500Z").date)
        XCTAssertEqual(date.addingTimeInterval(-0.5), result("2026-12-25T00:00:00+08:00").date)
        XCTAssertNil(result("bad date").date)
    }

    func testHeatThresholdsAndWorseOfTwoMeasuredGlyphs() throws {
        let levels: [HeatLevel] = [.none, .low, .low, .some, .some, .more, .more, .most, .most]
        XCTAssertEqual([nil, 0, 1, 2, 4, 5, 9, 10, 100].map(HeatLevel.init(percent:)), levels)
        let initial = try report(["က": Stat(misses: 4), " ": Stat(misses: 10)])
        XCTAssertFalse(initial.hasData)
        XCTAssertTrue(initial.weak.isEmpty)
        XCTAssertEqual(initial.heading, "strongKeys")
        XCTAssertNil(initial.peak(for: ["က", "ဥ"]).percent)

        let measured = try report([
            "ဂ": Stat(hits: 8, misses: 2), "၈": Stat(hits: 100), "က": Stat(hits: 5), "ဥ": Stat(misses: 4),
        ])
        XCTAssertTrue(measured.hasData)
        let higher = measured.peak(for: ["၈", "ဂ"])
        XCTAssertEqual(higher.percent, 20)
        XCTAssertEqual(higher.glyph, "ဂ")
        XCTAssertTrue(higher.shifted)
        XCTAssertEqual(measured.peak(for: ["က", "ဥ"]).percent, 0)
        XCTAssertFalse(measured.peak(for: ["က", "ဥ"]).shifted)
        XCTAssertEqual(measured.weak.map(\.glyph), ["ဂ"])
    }

    func testFiveHighestRatesAndUsualMistakesAreStable() throws {
        let equal = Stat(hits: 9, misses: 1)
        let result = try report([
            "က": equal, "ခ": equal, "ဂ": equal, "ဃ": equal, "မ": equal,
            "ယ": Stat(hits: 6, misses: 4, typed: ["ခ": 2, "က": 2]),
            "လ": Stat(hits: 5, misses: 5, typed: [" ": 4, "က": 1]),
            " ": Stat(misses: 10), "": Stat(misses: 10), "A": Stat(misses: 10),
        ])
        XCTAssertEqual(result.weak.map(\.glyph), ["လ", "ယ", "က", "ခ", "ဂ"])
        XCTAssertEqual(result.weak.map(\.percent), [50, 40, 10, 10, 10])
        XCTAssertEqual(result.weak.map(\.typed), [" ", "က", nil, nil, nil])
        XCTAssertEqual(result.heading, "weakKeys")
    }

    func testShiftDiagnosisCountsOnlyOmissionsOnTheSelectedLayout() throws {
        let omitted = Stat(hits: 6, misses: 4, typed: ["၈": 4])
        XCTAssertEqual(try report(["ဂ": omitted]).heading, "shiftMistakes")
        XCTAssertEqual(try report(["ဂ": omitted], layout: "a1").heading, "weakKeys")
        XCTAssertEqual(try report(["၈": Stat(hits: 6, misses: 4, typed: ["ဂ": 4])]).heading, "weakKeys")
        XCTAssertEqual(try report(["ဂ": omitted, "ခ": Stat(hits: 10, misses: 4)]).heading, "weakKeys")
        XCTAssertEqual(try report(["ဂ": omitted, "ခ": Stat(hits: 10, misses: 3)]).heading, "shiftMistakes")
    }

    func testMasteryUsesRecentConsonantsOnly() throws {
        let known = Stat(hits: 19, misses: 1, recent: "01111111111111111111")
        let result = try report([
            "က": known, "ခ": Stat(hits: 18, misses: 2, recent: "00111111111111111111"),
            "ဂ": Stat(hits: 19, recent: "1111111111111111111"), "ေ": known,
        ])
        XCTAssertEqual(KeyReport.letters.count, 35)
        XCTAssertEqual(result.known, 1)
    }

    func testDrillPreservesCombiningMarksAndFallsBackToSingleGlyphs() throws {
        let course = try Course.load()
        for layout in ["anonta", "a1"] {
            var progress = MonTyping.Progress()
            progress.settings.layout = layout
            let tutor = Tutor(course: course, progress: progress, persistent: false)
            let targets = ["ေ", "ၟ", "က", "ဂ", "%"]
            let stats = Dictionary(uniqueKeysWithValues: targets.map { ($0, Stat(hits: 4, misses: 1)) })
            let result = KeyReport(stats: stats, layout: tutor.layout, course: course)
            let words = result.drill(in: course)
            XCTAssertEqual(words.count, 8)
            XCTAssertEqual(Set(words).count, words.count)
            XCTAssertTrue(words.contains("%"))
            XCTAssertFalse(words.contains("ေ"))
            tutor.practice(words)
            XCTAssertEqual(tutor.lessonID, "practice")
            XCTAssertEqual(tutor.lines.count, words.count)
            let scalars = Set(tutor.lines.joined().unicodeScalars.map(String.init))
            XCTAssertTrue(scalars.isSuperset(of: targets))
        }
    }
}
