import XCTest

@testable import MonTyping

final class GameTests: XCTestCase {
    private var course: Course!

    override func setUpWithError() throws { course = try Course.load() }

    private func inOrder(_ items: [String]) -> Dealer { Dealer(items, random: { 0 }) }

    private func start(_ kind: GameKind, _ level: String, speed: Double = 0) -> Game {
        Game(
            kind, level: level, dealer: Dealer(course.games.items(kind, level: level)),
            wordParts: course.games.words, speed: speed)
    }

    private func round(_ id: String) throws -> Game {
        let items = try XCTUnwrap(course.games.rounds[id])
        let stage = try XCTUnwrap(course.lessons[id]?.stage)
        return Game(.balloons, level: stage, dealer: Dealer(items), limit: Game.roundTime)
    }

    @discardableResult
    private func type(_ text: String, in game: Game) -> Game.Press {
        text.unicodeScalars.reduce(Game.Press()) { game.type($1) }
    }

    private func wait(_ game: Game, _ milliseconds: Double) {
        var passed = 0.0
        while passed < milliseconds && game.phase != .over {
            game.pass(50)
            passed += 50
        }
    }

    func testEveryItemCanBeTypedOnBothKeyboards() {
        for kind in GameKind.allCases {
            for level in course.games.levels(kind) {
                let items = course.games.items(kind, level: level)
                XCTAssertGreaterThanOrEqual(items.count, 30, "\(kind) \(level)")
                for (name, layout) in course.layouts {
                    let keys = Set(layout.values.joined())
                    for item in items {
                        let isTypable = item.unicodeScalars.allSatisfy { keys.contains(String($0)) }
                        XCTAssertTrue(isTypable, "\(item) \(name)")
                    }
                }
            }
        }
        XCTAssertEqual(course.games.items(.balloons, level: "alphabet").count, 35)
    }

    func testClustersKeepStackedLettersTogether() {
        func split(_ text: String) -> [String] {
            let glyphs = Array(text.unicodeScalars)
            return MonText.clusters(glyphs).map { MonText.string(glyphs[$0]) }
        }
        XCTAssertEqual(split("ပ္ဍဲ"), ["ပ္ဍဲ"])
        XCTAssertEqual(split("ကောန်"), ["ကော", "န်"])
        XCTAssertEqual(split("ာက"), ["ာ", "က"])
        XCTAssertEqual(split(""), [])
    }

    func testMonWordsAreJoinedSoLinesBreakOnlyAtSpaces() {
        let joiner = String(MonText.joiner)
        XCTAssertEqual(MonText.whole("ကောန် က"), "ကော" + joiner + "န် က")
        XCTAssertEqual(MonText.whole("ရ။ Play it"), "ရ" + joiner + "။ Play it")
        XCTAssertEqual(
            MonText.whole("ကောန်မန်", isNarrow: true), ["ကော", "န်\u{200B}မ", "န်"].joined(separator: joiner))
        for lesson in course.lessons.values {
            for line in lesson.lines {
                let glyphs = MonText.whole(line).unicodeScalars.filter { $0 != MonText.joiner }
                XCTAssertEqual(MonText.string(glyphs), line)
            }
        }
    }

    func testBalloonsNeverShareAFirstLetter() {
        for level in course.games.levels(.balloons) {
            let game = start(.balloons, level)
            for _ in 0..<400 where game.phase != .over {
                game.pass(100)
                let first = game.flying.filter { !$0.gone }.compactMap(\.glyphs.first)
                XCTAssertEqual(Set(first).count, first.count)
            }
        }
    }

    func testAnyBalloonInViewCanBePopped() {
        let game = Game(.balloons, level: "alphabet", dealer: inOrder(["က", "တ", "မ", "န"]))
        XCTAssertEqual(game.target?.text, "က")
        XCTAssertEqual(type("မ", in: game).popped?.text, "မ")
        XCTAssertEqual(game.target?.text, "က")
        XCTAssertEqual(game.score, 1)
        game.pass(50)
        XCTAssertTrue(game.flying.contains { $0.text == "မ" })
        XCTAssertFalse(type("မ", in: game).correct)
    }

    func testHintedBalloonCanAlwaysBeTyped() {
        for level in course.games.levels(.balloons) {
            for gap in [0.0, 100, 300] {
                let game = start(.balloons, level)
                for _ in 0..<40 {
                    let text = game.text
                    XCTAssertEqual(type(text, in: game).popped?.text, text)
                    if gap > 0 { game.pass(gap) }
                }
                XCTAssertEqual(game.mistakes, 0)
                XCTAssertEqual(game.score, 40)
                XCTAssertEqual(game.itemsToPractise, [])
            }
        }
    }

    func testSlipsInBalloons() {
        let game = Game(.balloons, level: "alphabet", dealer: inOrder(["က", "တ", "မ"]))
        let press = type("ဖ", in: game)
        XCTAssertFalse(press.correct)
        XCTAssertEqual(press.wanted, "က")
        XCTAssertTrue(game.isWrongAboutEveryBalloon)
        XCTAssertEqual(game.itemsToPractise, ["က"])
        type("က", in: game)
        XCTAssertEqual(game.typed.first?.missed, true)
        XCTAssertEqual(game.accuracy, 50)
    }

    func testDeleteClearsASlipBeforeLettingGo() {
        let game = Game(.balloons, level: "words", dealer: inOrder(["ကာလ", "ဒေသ", "မန်"]))
        type("ဒ", in: game)
        XCTAssertEqual(game.target?.text, "ဒေသ")
        XCTAssertFalse(type("က", in: game).correct)
        game.erase()
        XCTAssertNil(game.wrong)
        XCTAssertEqual(game.target?.text, "ဒေသ")
        XCTAssertEqual(game.position, 1)
        game.erase()
        XCTAssertEqual(type("ကာလ", in: game).popped?.text, "ကာလ")
    }

    func testFiveBalloonsGettingAwayEndsTheGame() {
        let game = start(.balloons, "alphabet")
        wait(game, 60_000)
        XCTAssertEqual(game.phase, .over)
        XCTAssertEqual(game.away.count, 5)
        XCTAssertTrue(game.full)
    }

    func testPileHoldsNineWaitingWords() {
        let game = start(.stack, "short")
        XCTAssertEqual(game.words.count, 4)
        var fullest = 0
        while game.phase != .over {
            game.pass(100)
            fullest = max(fullest, game.words.count)
            XCTAssertEqual(Set(game.words).count, game.words.count)
        }
        XCTAssertEqual(fullest, 10)
        XCTAssertEqual(game.roomLeft, 0)
    }

    func testAFastTypistAlwaysHasAWordWaiting() {
        let game = start(.stack, "short")
        for _ in 0..<30 {
            XCTAssertTrue(type(game.words[0], in: game).correct)
            XCTAssertGreaterThanOrEqual(game.words.count, 2)
        }
        XCTAssertEqual(game.score, 30)
    }

    func testSpeedIgnoresDeletedKeysAndTimeNeverRunsBack() {
        let game = Game(.stack, level: "short", dealer: inOrder(["ကာလ", "ဒေသ", "မန်", "နာဲ", "တၞံ", "ဍာ်"]))
        game.pass(-5)
        XCTAssertEqual(game.time, 0)
        game.pass(3_000)
        type("က", in: game)
        let speed = game.speed
        for _ in 0..<10 {
            game.erase()
            type("က", in: game)
        }
        XCTAssertEqual(game.speed, speed)
    }

    func testPaceFollowsTheLearnerWithinLimits() {
        XCTAssertEqual(start(.stack, "short").keyTime, 1_400)
        XCTAssertEqual(start(.stack, "short", speed: 5).keyTime, 1_400)
        XCTAssertEqual(start(.stack, "short", speed: 24).keyTime, 600)
        XCTAssertEqual(start(.stack, "short", speed: 200).keyTime, 400)
    }

    func testFinishedGamesTakeNoMoreKeysOrTime() {
        for kind in GameKind.allCases {
            let game = start(kind, course.games.levels(kind)[0])
            game.type(game.glyphs[0])
            game.end()
            let before = (game.attempts, game.time, game.score, game.position)
            type("က", in: game)
            game.erase()
            game.pass(100)
            XCTAssertTrue(before == (game.attempts, game.time, game.score, game.position))
        }
    }

    func testBuildUsesTenWordsWithMixedParts() throws {
        let game = start(.build, "words")
        XCTAssertEqual(Set(game.words).count, 10)
        for index in 0..<10 {
            XCTAssertEqual(game.at, index)
            XCTAssertEqual(game.order.count, game.word?.parts.count)
            XCTAssertNotEqual(game.order, game.order.sorted())
            type(game.text, in: game)
            XCTAssertTrue(game.resting)
            game.pass(1_300)
        }
        XCTAssertEqual(game.phase, .over)
        XCTAssertTrue(game.full)
        XCTAssertEqual(game.score, 10)
        for (text, word) in course.games.words {
            XCTAssertEqual(word.parts.reduce(0) { $0 + $1.keys }, text.unicodeScalars.count, text)
            for part in word.parts {
                XCTAssertFalse(Outline.path(course.games.shapes[part.shape].outline).isEmpty, text)
            }
        }
    }

    func testBuildCountsOnlyWordsRightTheFirstTime() {
        let game = start(.build, "vowels")
        let (slipped, shown) = (game.words[0], game.words[1])
        XCTAssertFalse(type("၊", in: game).correct)
        XCTAssertTrue(game.isKeyShown)
        type(game.text, in: game)
        game.pass(1_300)
        XCTAssertFalse(game.isKeyShown)
        game.showPart()
        XCTAssertEqual(game.nextPart, 0)
        type(game.text, in: game)
        let attempts = game.attempts
        type("၊", in: game)
        XCTAssertEqual(game.at, 2)
        XCTAssertEqual(game.attempts, attempts)
        type(game.text, in: game)
        XCTAssertEqual(game.score, 1)
        XCTAssertEqual(game.itemsToPractise, [slipped, shown])
    }

    func testStackedLetterIsOnePart() throws {
        let word = try XCTUnwrap(course.games.words["ပ္ဍဲ"])
        XCTAssertEqual(word.part(at: 0), 0)
        XCTAssertEqual(word.part(at: 1), 1)
        XCTAssertEqual(word.part(at: 2), 1)
        XCTAssertEqual(word.part(at: 3), 2)
    }

    func testRoundsUseTheLessonAndEndAfterThirtySeconds() throws {
        XCTAssertEqual(course.games.rounds["alphabet-1"], ["က", "ခ", "ဂ", "ဃ", "ၚ"])
        for stage in ["alphabet", "vowels"] {
            let ids = try XCTUnwrap(course.stages.first { $0.id == stage }).ids
            XCTAssertTrue(ids.allSatisfy { course.games.rounds[$0] != nil })
        }
        for id in course.games.rounds.keys {
            let game = try round(id)
            for _ in 0..<25 {
                XCTAssertNotNil(type(game.text, in: game).popped, id)
                game.pass(100)
            }
            XCTAssertEqual(game.mistakes, 0, id)
        }
        let game = try round("alphabet-1")
        wait(game, 29_900)
        XCTAssertEqual(game.secondsLeft, 1)
        wait(game, 200)
        XCTAssertEqual(game.phase, .over)
        XCTAssertTrue(game.away.isEmpty)
    }

    func testWeakLettersComeUpMoreOften() {
        let items = course.games.items(.balloons, level: "alphabet")
        func count(_ weak: [String]) -> Int {
            let dealer = Dealer(items, weak: weak)
            return (0..<3_000).filter { _ in dealer.deal { _ in false } == "ဋ" }.count
        }
        XCTAssertGreaterThan(count(["ဋ"]), 5 * count([]))
    }

    func testStarsAreEarnedOnTheirOwn() throws {
        let goal = try XCTUnwrap(course.goals["alphabet"])
        XCTAssertEqual(Star.all(for: goal, wpm: 3, accuracy: 95).map(\.earned), [true, true, false])
        XCTAssertEqual(Star.all(for: goal, wpm: 40, accuracy: 50).map(\.earned), [true, false, true])
    }

    func testPartyLandsAndStarsAppearInTurn() {
        XCTAssertEqual(PartyMotion(elapsed: 0).party.y, -1.3, accuracy: 0.001)
        XCTAssertEqual(PartyMotion(elapsed: 2).party, PartyMotion.Pose())
        XCTAssertEqual(PartyMotion(elapsed: 1.4).star(0), 0)
        XCTAssertEqual(PartyMotion(elapsed: 10).star(2), 1)
        XCTAssertLessThan(PartyMotion(elapsed: 10, hopped: 0.31).dancer.y, 0)
    }
}
