import Foundation

typealias Glyph = Unicode.Scalar

enum GameKind: String, CaseIterable, Identifiable {
    case balloons, stack, build
    var id: String { rawValue }
}

struct GameData: Decodable {
    struct Part: Decodable {
        let shape: Int
        let keys: Int
        let x: Double
        let y: Double
    }

    struct Word: Decodable {
        let parts: [Part]
        let box: [Double]
        var middle: Double { (box[0] + box[2]) / 2 }

        func part(at position: Int) -> Int? {
            var end = 0
            return parts.firstIndex { part in
                end += part.keys
                return end > position
            }
        }
    }

    struct Shape: Decodable {
        let outline: String
        let box: [Double]

        init(from decoder: Decoder) throws {
            var values = try decoder.unkeyedContainer()
            outline = try values.decode(String.self)
            box = try (0..<4).map { _ in try values.decode(Double.self) }
        }
    }

    let levels: [String: [String]]
    let items: [String: [String: [String]]]
    let rounds: [String: [String]]
    let words: [String: Word]
    let shapes: [Shape]

    func levels(_ kind: GameKind) -> [String] { levels[kind.rawValue] ?? [] }

    func items(_ kind: GameKind, level: String) -> [String] {
        items[kind.rawValue]?[level] ?? []
    }
}

enum MonText {
    static let stacker: Glyph = "\u{1039}"
    static let joiner: Glyph = "\u{2060}"
    static let divider: Glyph = "\u{200B}"
    private static let killer: Glyph = "\u{103A}"
    private static let wideSigns: Set<Glyph> = ["ါ", "ာ", "ေ", "း"]
    private static let marks: Set<Unicode.GeneralCategory> = [.nonspacingMark, .spacingMark, .enclosingMark]

    static func clusters(_ glyphs: [Glyph]) -> [Range<Int>] {
        func isMark(_ index: Int) -> Bool { marks.contains(glyphs[index].properties.generalCategory) }
        var found = [Range<Int>]()
        var start = 0
        while start < glyphs.count {
            var end = start + 1
            while !isMark(start), end < glyphs.count, isMark(end) {
                let stacks = glyphs[end] == stacker && end + 1 < glyphs.count && !isMark(end + 1)
                end += stacks ? 2 : 1
            }
            found.append(start..<end)
            start = end
        }
        return found
    }

    static func cluster(in glyphs: [Glyph], at position: Int) -> Range<Int> {
        let all = clusters(glyphs)
        return all.first { $0.contains(position) } ?? all.last ?? 0..<0
    }

    static func string<Glyphs: Sequence>(_ glyphs: Glyphs) -> String where Glyphs.Element == Glyph {
        var text = String.UnicodeScalarView()
        text.append(contentsOf: glyphs)
        return String(text)
    }

    static func whole(_ text: String, isNarrow: Bool = false) -> String {
        let glyphs = Array(text.unicodeScalars)
        let spots = clusters(glyphs)
        var joined = String.UnicodeScalarView()
        for (index, spot) in spots.enumerated() {
            joined.append(contentsOf: glyphs[spot])
            guard index + 1 < spots.count, isLetter(glyphs[spot.lowerBound]),
                isMon(glyphs[spots[index + 1].lowerBound])
            else { continue }
            let next = glyphs[spots[index + 1]]
            let endsSyllable = next.dropFirst().first == killer || !isLetter(next[next.startIndex])
            joined.append(isNarrow && !endsSyllable ? divider : joiner)
        }
        return String(joined)
    }

    private static func isMon(_ glyph: Glyph) -> Bool { ("\u{1000}"..."\u{109F}").contains(glyph) }
    private static func isLetter(_ glyph: Glyph) -> Bool {
        isMon(glyph) && glyph != "\u{104A}" && glyph != "\u{104B}"
    }

    static func width(of text: String) -> Int {
        let glyphs = Array(text.unicodeScalars)
        let wide = glyphs.filter(wideSigns.contains).count > 1
        return clusters(glyphs).count + (wide ? 1 : 0)
    }

    static func isConsonant(_ glyph: Glyph) -> Bool {
        ("\u{1000}"..."\u{1021}").contains(glyph) || ("\u{1050}"..."\u{105D}").contains(glyph)
    }
}

final class Dealer {
    private static let weakShare = 1.0 / 3
    private let items: [String]
    private let weak: Set<Glyph>
    private let random: () -> Double

    init(
        _ items: [String], weak: [String] = [],
        random: @escaping () -> Double = { Double.random(in: 0..<1) }
    ) {
        self.items = items
        self.weak = Set(weak.flatMap(\.unicodeScalars))
        self.random = random
    }

    func deal(_ isTaken: (String) -> Bool) -> String? {
        let free = items.filter { !isTaken($0) }
        let useful =
            random() < Self.weakShare
            ? free.filter { $0.unicodeScalars.contains(where: weak.contains) } : []
        let choices = useful.isEmpty ? free : useful
        guard !choices.isEmpty else { return nil }
        return choices[min(choices.count - 1, Int(random() * Double(choices.count)))]
    }
}

final class Game {
    enum Phase { case ready, playing, over }

    struct Balloon: Identifiable, Equatable {
        let id: Int
        let text: String
        let x: Double
        var height: Double
        var missed = false
        var gone = false
        var glyphs: [Glyph] { Array(text.unicodeScalars) }
    }

    struct Typed: Equatable {
        let text: String
        var slips: [Int] = []
        var missed = false
    }

    struct Press: Equatable {
        var correct = false
        var wanted: Glyph?
        var finished: String?
        var popped: Balloon?
    }

    static let mostAway = 5
    static let mostWaiting = 9
    static let warnRoom = 2
    static let wordsInRound = 10
    static let roundTime = 30_000.0
    static let rest = 1_300.0
    static let mostScore: [GameKind: Int] = [.balloons: 9_999, .stack: 9_999, .build: wordsInRound]

    private static let faster = 0.93
    private static let scorePerStep = 10
    private static let wordsAtStart = 4
    private static let recentWords = 20
    private static let firstKeyTime = 1_400.0
    private static let shortestKeyTime = 400.0
    private static let headStart = 1.2
    private static let flight = ["alphabet": 11_000.0, "vowels": 13_000, "words": 16_000]
    private static let launchGap = ["alphabet": 1_900.0, "vowels": 2_700, "words": 4_200]
    private static let mostFlying = 10
    private static let fewestFlying = 3
    private static let inView = 0.17
    private static let entrance = 4.0
    private static let outOfSight = 1.35
    private static let lanes = [19.0, 29, 39, 49, 59, 69, 78]
    private static let firstSeats = [(55.0, 0.4), (76, 0.3), (21, 0.24)]

    let kind: GameKind
    let level: String
    let limit: Double
    let keyTime: Double
    private(set) var phase = Phase.ready
    var paused = false
    private(set) var score = 0
    private(set) var position = 0
    private(set) var attempts = 0
    private(set) var mistakes = 0
    private(set) var keys = 0
    private(set) var time = 0.0
    private(set) var typed = [Typed]()
    private(set) var wrong: Glyph?
    private(set) var full = false
    private(set) var words = [String]()
    private(set) var flying = [Balloon]()
    private(set) var away = [String]()
    private(set) var locked: Int?
    private(set) var at = 0
    private(set) var order = [Int]()
    private(set) var slipped = false
    private(set) var shown = false
    private(set) var resting = false
    private let dealer: Dealer
    private let wordParts: [String: GameData.Word]
    private var wait = 0.0
    private var slips = [Int]()
    private var next: String?
    private var launched = 0

    init(
        _ kind: GameKind, level: String, dealer: Dealer, wordParts: [String: GameData.Word] = [:],
        speed: Double = 0, limit: Double = 0
    ) {
        self.kind = kind
        self.level = level
        self.dealer = dealer
        self.wordParts = wordParts
        self.limit = limit
        keyTime =
            speed > 0
            ? min(Self.firstKeyTime, max(Self.shortestKeyTime, 12_000 / speed * Self.headStart))
            : Self.firstKeyTime
        switch kind {
        case .balloons:
            for (x, height) in Self.firstSeats { launch(at: (x, height)) }
        case .stack:
            for _ in 0..<Self.wordsAtStart { addWord() }
        case .build:
            for _ in 0..<Self.wordsInRound {
                if let word = dealer.deal(words.contains) { words.append(word) }
            }
            layWord()
        }
    }

    var isRound: Bool { limit > 0 }
    var isPlaying: Bool { phase == .playing }
    var isKeyShown: Bool { kind != .build || (!resting && (shown || wrong != nil)) }
    var roomLeft: Int { Self.mostWaiting - (words.count - 1) }
    var secondsLeft: Int { max(0, Int(((limit - time) / 1_000).rounded(.up))) }
    var speed: Int { Int((Double(keys) * 12_000 / max(1_000, time)).rounded()) }
    var accuracy: Int {
        let share = 1 - Double(mistakes) / Double(max(1, attempts))
        return min(mistakes > 0 ? 99 : 100, Int((100 * share).rounded()))
    }

    private var reachable: [Balloon] { flying.filter { !$0.gone } }

    private var inPlay: [Balloon] {
        let highest = reachable.sorted { $0.height > $1.height }
        let seen = highest.filter { $0.height >= Self.inView }
        return seen.isEmpty ? highest : seen
    }

    var target: Balloon? { reachable.first { $0.id == locked } ?? inPlay.first }

    var text: String {
        switch kind {
        case .balloons: return target?.text ?? ""
        case .stack: return words.first ?? ""
        case .build: return words.indices.contains(at) ? words[at] : ""
        }
    }

    var glyphs: [Glyph] { Array(text.unicodeScalars) }
    var wanted: Glyph? { glyphs.indices.contains(position) ? glyphs[position] : nil }
    var word: GameData.Word? { wordParts[text] }
    var isUnderNext: Bool { position > 0 && glyphs[position - 1] == MonText.stacker }
    var nextPart: Int? { isKeyShown ? word?.part(at: position) : nil }

    var slipPart: Int? {
        guard let wrong, position < glyphs.count,
            let spot = glyphs[(position + 1)...].firstIndex(of: wrong)
        else { return nil }
        return word?.part(at: spot)
    }

    var isWrongAboutEveryBalloon: Bool {
        guard kind == .balloons, locked == nil, let wrong else { return false }
        return !reachable.contains { $0.glyphs.first == wrong }
    }

    var itemsToPractise: [String] {
        let missed =
            away + typed.filter(\.missed).map(\.text) + flying.filter(\.missed).map(\.text)
        var used = Set<String>()
        return missed.filter { used.insert($0).inserted }
    }

    private var pace: Double { pow(Self.faster, Double(score / Self.scorePerStep)) }

    private func addWord() {
        let recent = Set(typed.suffix(Self.recentWords).map(\.text))
        func isTaken(_ item: String) -> Bool { words.contains(item) || recent.contains(item) }
        if let word = next ?? dealer.deal(isTaken) { words.append(word) }
        next = dealer.deal(isTaken)
    }

    private func layWord() {
        order = Self.scatter(word?.parts.count ?? 0)
        position = 0
        wait = 0
        wrong = nil
        slipped = false
        shown = false
        resting = false
    }

    private static func scatter(_ count: Int) -> [Int] {
        let sorted = Array(0..<count)
        var mixed = sorted
        while count > 1 && mixed == sorted { mixed.shuffle() }
        return mixed
    }

    private func nextWord() {
        guard at + 1 < words.count else {
            end(full: true)
            return
        }
        at += 1
        layWord()
    }

    func showPart() {
        guard phase != .over, !resting else { return }
        shown = true
        slipped = true
        wrong = nil
    }

    private func freeLane() -> Double {
        func room(_ x: Double) -> Double {
            min(9, flying.map { abs($0.x - x) / 12 + $0.height * 3 }.min() ?? 9)
        }
        let roomiest = Self.lanes.enumerated().sorted {
            let (first, second) = (room($0.element), room($1.element))
            return first == second ? $0.offset < $1.offset : first > second
        }
        return roomiest[launched % 2].element
    }

    private func launch(at seat: (x: Double, height: Double)? = nil) {
        let carried = reachable.map(\.text)
        let initials = Set(carried.compactMap(\.unicodeScalars.first))
        let item = dealer.deal { item in
            isRound ? carried.contains(item) : item.unicodeScalars.first.map(initials.contains) == true
        }
        guard let item else { return }
        let (x, height) = seat ?? (freeLane(), 0)
        launched += 1
        flying.append(Balloon(id: launched, text: item, x: x, height: height))
    }

    private func liftBalloons(_ elapsed: Double) -> Bool {
        let flight = Self.flight[level, default: 16_000] * pace
        wait += elapsed
        var escaped = false
        for index in flying.indices {
            let speed = flying[index].height < Self.inView ? Self.entrance : 1
            flying[index].height += elapsed * speed / flight
            guard flying[index].height >= 1, !flying[index].gone else { continue }
            flying[index].gone = true
            escaped = true
            if !isRound { away.append(flying[index].text) }
            if flying[index].id == locked { letGo() }
        }
        let before = flying.count
        flying.removeAll { $0.height >= Self.outOfSight }
        if away.count >= Self.mostAway {
            end(full: true)
            return true
        }
        let due = wait > Self.launchGap[level, default: 4_200] * pace
        let launching = flying.count < Self.mostFlying && (due || reachable.count < Self.fewestFlying)
        if launching {
            wait = 0
            launch()
        }
        return launching || escaped || flying.count != before
    }

    private func growStack(_ elapsed: Double) -> Bool {
        wait += elapsed
        let due = Double(next?.unicodeScalars.count ?? 1) * keyTime * pace
        guard wait >= due else { return false }
        wait = 0
        if roomLeft == 0 { end(full: true) } else { addWord() }
        return true
    }

    private func restAfterWord(_ elapsed: Double) -> Bool {
        guard resting else { return false }
        wait += elapsed
        guard wait >= Self.rest else { return false }
        nextWord()
        return true
    }

    @discardableResult
    func pass(_ milliseconds: Double) -> Bool {
        guard phase != .over else { return false }
        let elapsed = max(0, milliseconds)
        time += elapsed
        if isRound && time >= limit {
            end(full: true)
            return true
        }
        switch kind {
        case .balloons: return liftBalloons(elapsed)
        case .stack: return growStack(elapsed)
        case .build: return restAfterWord(elapsed)
        }
    }

    private func letGo() {
        locked = nil
        position = 0
        wrong = nil
    }

    private func finish(_ item: Typed) {
        typed.append(item)
        score += 1
        position = 0
        slips = []
    }

    private func markMistake(_ glyph: Glyph) {
        wrong = glyph
        mistakes += 1
        slips.append(position)
        if kind == .build { slipped = true }
        if let target, let index = flying.firstIndex(where: { $0.id == target.id }) {
            flying[index].missed = true
        }
    }

    private func typeInStack(_ glyph: Glyph) -> Press {
        guard wanted == glyph, let word = words.first else { return Press() }
        position += 1
        guard position == glyphs.count else { return Press(correct: true) }
        finish(Typed(text: word, slips: slips, missed: !slips.isEmpty))
        words.removeFirst()
        if words.count < 2 {
            wait = 0
            addWord()
        }
        return Press(correct: true, finished: word)
    }

    private func balloon(for glyph: Glyph) -> Balloon? {
        guard locked != nil, let target else {
            return inPlay.first { $0.glyphs.first == glyph }
        }
        let start = target.glyphs.prefix(position) + [glyph]
        return ([target] + inPlay).first { $0.glyphs.starts(with: start) }
    }

    private func typeInBalloons(_ glyph: Glyph) -> Press {
        guard let balloon = balloon(for: glyph) else { return Press() }
        position += 1
        if position < balloon.glyphs.count {
            locked = balloon.id
            return Press(correct: true)
        }
        flying.removeAll { $0.id == balloon.id }
        locked = nil
        finish(Typed(text: balloon.text, missed: balloon.missed))
        if reachable.isEmpty { launch() }
        return Press(correct: true, finished: balloon.text, popped: balloon)
    }

    private func typeInBuild(_ glyph: Glyph) -> Press {
        guard wanted == glyph else { return Press() }
        position += 1
        shown = false
        guard position == glyphs.count else { return Press(correct: true) }
        typed.append(Typed(text: text, missed: slipped))
        if !slipped { score += 1 }
        resting = true
        return Press(correct: true, finished: text)
    }

    @discardableResult
    func type(_ glyph: Glyph) -> Press {
        guard phase != .over else { return Press() }
        paused = false
        if resting {
            nextWord()
            return Press(correct: true)
        }
        phase = .playing
        attempts += 1
        let expected = wanted
        var press: Press
        switch kind {
        case .balloons: press = typeInBalloons(glyph)
        case .stack: press = typeInStack(glyph)
        case .build: press = typeInBuild(glyph)
        }
        if press.correct {
            keys += 1
            wrong = nil
        } else {
            markMistake(glyph)
        }
        press.wanted = press.correct ? glyph : expected
        return press
    }

    func erase() {
        guard phase != .over else { return }
        if wrong != nil {
            wrong = nil
        } else if kind == .balloons {
            letGo()
        } else if kind == .stack && position > 0 {
            position -= 1
            keys -= 1
        }
    }

    func end(full: Bool = false) {
        if kind == .stack && !slips.isEmpty, let word = words.first {
            typed.append(Typed(text: word, slips: slips, missed: true))
        }
        phase = .over
        self.full = full
        wrong = nil
    }
}

struct GameScores: Codable, Equatable {
    private(set) var best: [String: [String: Int]] = [:]

    init() {}

    init(from decoder: Decoder) throws {
        best = try decoder.singleValueContainer().decode([String: [String: Int]].self)
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        try container.encode(best)
    }

    func best(_ kind: GameKind, _ level: String) -> Int { best[kind.rawValue]?[level] ?? 0 }
    func best(_ kind: GameKind) -> Int { best[kind.rawValue]?.values.max() ?? 0 }

    mutating func record(_ score: Int, _ kind: GameKind, _ level: String) {
        guard (1...Game.mostScore[kind, default: 0]).contains(score) else { return }
        best[kind.rawValue, default: [:]][level] = max(score, best(kind, level))
    }
}

struct Star: Equatable {
    enum Kind { case finished, accuracy, speed }
    let kind: Kind
    let earned: Bool

    static func all(for goal: Course.Goal, wpm: Int, accuracy: Int) -> [Star] {
        [
            Star(kind: .finished, earned: true),
            Star(kind: .accuracy, earned: accuracy >= goal.accuracy),
            Star(kind: .speed, earned: wpm >= goal.wpm),
        ]
    }
}
