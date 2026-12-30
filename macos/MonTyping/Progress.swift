import Foundation

struct Progress: Codable {
    struct Settings: Codable, Equatable {
        var language = "both"
        var layout = "anonta"
        var welcomed = false
        var wrongKey = "wait"
        var hands = true
        var shiftLetters = true
        var sounds = true
        var shuffle = false
        var textSize = "medium"
        var appearance = "system"
        var gameLevels = [String: String]()
        var gameKeyboard = true

        init() {}

        init(from decoder: Decoder) throws {
            let values = try decoder.container(keyedBy: CodingKeys.self)
            func choice(_ key: CodingKeys, _ options: [String], _ fallback: String) -> String {
                guard let value = try? values.decode(String.self, forKey: key), options.contains(value) else {
                    return fallback
                }
                return value
            }
            language = choice(.language, ["both", "en", "mnw"], language)
            layout = choice(.layout, ["anonta", "a1"], layout)
            wrongKey = choice(.wrongKey, ["wait", "backspace"], wrongKey)
            appearance = choice(.appearance, ["system", "light", "dark"], appearance)
            textSize = choice(.textSize, ["small", "medium", "large"], textSize)
            welcomed = (try? values.decode(Bool.self, forKey: .welcomed)) ?? welcomed
            hands = (try? values.decode(Bool.self, forKey: .hands)) ?? hands
            shiftLetters = (try? values.decode(Bool.self, forKey: .shiftLetters)) ?? shiftLetters
            sounds = (try? values.decode(Bool.self, forKey: .sounds)) ?? sounds
            shuffle = (try? values.decode(Bool.self, forKey: .shuffle)) ?? shuffle
            gameLevels = (try? values.decode([String: String].self, forKey: .gameLevels)) ?? gameLevels
            gameKeyboard = (try? values.decode(Bool.self, forKey: .gameKeyboard)) ?? gameKeyboard
        }
    }

    struct Score: Codable, Equatable {
        let wpm: Int
        let accuracy: Int
        var met: Bool = false

        func merging(_ other: Score) -> Score {
            Score(wpm: max(wpm, other.wpm), accuracy: max(accuracy, other.accuracy), met: met || other.met)
        }
    }

    struct Result: Codable, Equatable {
        let lesson: String
        let wpm: Int
        let accuracy: Int
        let at: String

        var date: Date? {
            Progress.timestamp.date(from: at) ?? Progress.wholeSeconds.date(from: at)
        }
    }

    struct KeyStat: Codable, Equatable {
        var hits = 0
        var misses = 0
        var recent = ""
        var typed: [String: Int] = [:]

        var attempts: Int { hits + misses }
        var isKnown: Bool { recent.count == 20 && recent.filter { $0 == "0" }.count <= 1 }
        var missRate: Int? {
            guard attempts >= 5 else { return nil }
            return Int((100 * Double(misses) / Double(attempts)).rounded())
        }
    }

    private struct Session: Codable {
        var order: [Int]?
        let line: Int
        let position: Int?
        let finished: [Int]
        let keys: Int
        let misses: Int
        let time: Double
        let missed: [String: EngineMiss]
        let lineStats: [EngineLineStats?]

        func advances(_ local: Session?) -> Bool {
            guard let local else { return true }
            if finished.count != local.finished.count { return finished.count > local.finished.count }
            guard order == local.order, line == local.line, Set(finished) == Set(local.finished),
                let position, lineStats.indices.contains(line), lineStats[line]?.keys == position
            else { return false }
            return position > (local.position ?? 0)
        }

        func fits(_ size: Int) -> Bool {
            guard let order, order.count == size, Set(order) == Set(0..<size),
                order.indices.contains(line), finished.count < size,
                Set(finished).count == finished.count, finished.allSatisfy(order.indices.contains),
                saneCount(keys), saneCount(misses), time >= 0, time < 1e15, lineStats.count <= size
            else { return false }
            return missed.values.allSatisfy { (0...misses).contains($0.count) }
                && lineStats.compactMap { $0 }.allSatisfy {
                    (0...keys).contains($0.keys) && $0.time >= 0 && $0.time < 1e15
                }
        }
    }

    var settings = Settings()
    var lastLesson: String?
    var best: [String: Score] = [:]
    var history: [Result] = []
    var keys: [String: [String: KeyStat]] = [:]
    var tests: [String: Score] = [:]
    var games = GameScores()
    private var sessions: [String: Session] = [:]
    private static let historyLimit = 200

    init() {}

    init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        guard !values.allKeys.isEmpty else { throw CocoaError(.fileReadCorruptFile) }
        settings = try values.decodeIfPresent(Settings.self, forKey: .settings) ?? Settings()
        lastLesson = try values.decodeIfPresent(String.self, forKey: .lastLesson)
        best = try values.decodeIfPresent([String: Score].self, forKey: .best) ?? [:]
        history = try values.decodeIfPresent([Result].self, forKey: .history) ?? []
        keys = try values.decodeIfPresent([String: [String: KeyStat]].self, forKey: .keys) ?? [:]
        tests = try values.decodeIfPresent([String: Score].self, forKey: .tests) ?? [:]
        games = (try? values.decode(GameScores.self, forKey: .games)) ?? games
        sessions = try values.decodeIfPresent([String: Session].self, forKey: .sessions) ?? [:]
        for session in sessions.values where !session.fits(session.order?.count ?? 0) {
            throw CocoaError(.fileReadCorruptFile)
        }
    }

    func session(_ id: String) -> Data? {
        guard let session = sessions[id] else { return nil }
        return try? JSONEncoder().encode(session)
    }

    func order(_ id: String) -> [Int]? { sessions[id]?.order }

    mutating func setSession(_ id: String, snapshot: Data?, order: [Int] = []) {
        guard let snapshot else {
            sessions[id] = nil
            return
        }
        guard var session = try? JSONDecoder().decode(Session.self, from: snapshot) else { return }
        if !order.isEmpty { session.order = order }
        guard session.fits(session.order?.count ?? 0) else { return }
        sessions[id] = session
    }

    mutating func recordKey(layout: String, wanted: String, typed: String) {
        var stat = keys[layout]?[wanted] ?? KeyStat()
        if wanted == typed {
            stat.hits += 1
        } else {
            stat.misses += 1
            if !typed.isEmpty { stat.typed[typed, default: 0] += 1 }
        }
        stat.recent = String((stat.recent + (wanted == typed ? "1" : "0")).suffix(20))
        keys[layout, default: [:]][wanted] = stat
    }

    mutating func recordResult(lesson: String, wpm: Int, accuracy: Int, met: Bool) {
        let score = Score(wpm: wpm, accuracy: accuracy, met: met)
        best[lesson] = best[lesson]?.merging(score) ?? score
        history.append(
            Result(lesson: lesson, wpm: wpm, accuracy: accuracy, at: Self.timestamp.string(from: Date())))
        history = Array(history.suffix(Self.historyLimit))
    }

    private static let wholeSeconds = ISO8601DateFormatter()
    private static let timestamp: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()

    static var fileURL: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("com.taomonlae.montyping.native", isDirectory: true)
            .appendingPathComponent("progress.json")
    }

    static func load(from url: URL = fileURL, onDamage: () -> Void = {}) throws -> Progress {
        let contents: Data
        do {
            contents = try Data(contentsOf: url)
        } catch CocoaError.fileReadNoSuchFile {
            return Progress()
        }
        do {
            return try JSONDecoder().decode(Progress.self, from: contents)
        } catch {
            let copy = url.deletingLastPathComponent().appendingPathComponent(
                "progress-damaged-\(UUID().uuidString).json")
            try FileManager.default.moveItem(at: url, to: copy)
            onDamage()
            return Progress()
        }
    }

    func save(to url: URL = Self.fileURL) throws {
        try FileManager.default.createDirectory(
            at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder().encode(self).write(to: url, options: .atomic)
    }

    fileprivate static func saneCount(_ count: Int) -> Bool {
        (0...Int(Int32.max)).contains(count)
    }
}

extension Progress.Score {
    init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        wpm = try values.decode(Int.self, forKey: .wpm)
        accuracy = try values.decode(Int.self, forKey: .accuracy)
        met = try values.decodeIfPresent(Bool.self, forKey: .met) ?? false
    }
}

extension Progress.KeyStat {
    init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        hits = try values.decode(Int.self, forKey: .hits)
        misses = try values.decode(Int.self, forKey: .misses)
        guard Progress.saneCount(hits), Progress.saneCount(misses) else {
            throw CocoaError(.fileReadCorruptFile)
        }
        if let bits = try? values.decode(String.self, forKey: .recent),
            bits.count <= 20, bits.allSatisfy({ $0 == "0" || $0 == "1" })
        {
            recent = bits
        }
        typed =
            (try? values.decode([String: Int].self, forKey: .typed))?.filter { Progress.saneCount($0.value) }
            ?? [:]
    }
}

extension Progress {
    private static let appID = "mon-typing-progress"

    private struct Export: Encodable {
        let app = Progress.appID
        let version = 1
        let saved = Progress.timestamp.string(from: Date())
        let lesson: String?
        let settings: Preferences
        let finished: [String: Score]
        let results: [Result]
        let appSessions: [String: Session]
        let keys: [String: [String: KeyStat]]
        let tests: [String: Score]
        let games: GameScores

        struct Preferences: Encodable {
            let layout: String
            let language: String
            let bilingual: Bool
            let shuffle: Bool
            let sounds: Bool
            let hands: Bool
            let shiftLetters: Bool
        }
    }

    func exportData() throws -> Data {
        let shared = Export.Preferences(
            layout: settings.layout, language: settings.language == "mnw" ? "mnw" : "en",
            bilingual: settings.language == "both", shuffle: settings.shuffle,
            sounds: settings.sounds, hands: settings.hands, shiftLetters: settings.shiftLetters)
        return try JSONEncoder().encode(
            Export(
                lesson: lastLesson, settings: shared, finished: best, results: history,
                appSessions: sessions, keys: keys, tests: tests, games: games))
    }

    private struct Backup: Decodable {
        struct Entry<Value: Decodable>: Decodable {
            let value: Value?
            init(from decoder: Decoder) throws { value = try? Value(from: decoder) }
        }

        let app: String
        let version: Int
        let lesson: Entry<String>?
        let settings: Entry<Preferences>?
        let finished: [String: Entry<Score>]?
        let results: [Entry<Result>]?
        let appSessions: [String: Entry<Session>]?
        let keys: [String: Entry<[String: Entry<KeyStat>]>]?
        let tests: [String: Entry<Score>]?
        let games: Entry<[String: Entry<[String: Entry<Int>]>]>?

        struct Preferences: Decodable {
            var layout: Entry<String>?
            var language: Entry<String>?
            var bilingual: Entry<Bool>?
            var shuffle: Entry<Bool>?
            var sounds: Entry<Bool>?
            var hands: Entry<Bool>?
            var shiftLetters: Entry<Bool>?
        }
    }

    mutating func importData(
        _ data: Data, lessonSizes: [String: Int], layouts: [String: [String: [String]]] = [:],
        gameLevels: [String: [String]] = [:]
    ) throws {
        let file = try JSONDecoder().decode(Backup.self, from: data)
        guard file.app == Self.appID, file.version == 1 else { throw CocoaError(.fileReadCorruptFile) }
        let validLayouts = ["anonta", "a1"]
        if best.isEmpty, history.isEmpty {
            if let id = file.lesson?.value, lessonSizes[id] != nil { lastLesson = id }
            if let prefs = file.settings?.value {
                if let layout = prefs.layout?.value, validLayouts.contains(layout) { settings.layout = layout }
                if let language = prefs.language?.value, ["en", "mnw"].contains(language) {
                    settings.language = prefs.bilingual?.value == true ? "both" : language
                }
                settings.shuffle = prefs.shuffle?.value ?? settings.shuffle
                settings.sounds = prefs.sounds?.value ?? settings.sounds
                settings.hands = prefs.hands?.value ?? settings.hands
                settings.shiftLetters = prefs.shiftLetters?.value ?? settings.shiftLetters
            }
        }
        for (id, item) in file.finished ?? [:] {
            guard let score = item.value, lessonSizes[id] != nil else { continue }
            let incoming = Score(
                wpm: min(max(score.wpm, 0), 999), accuracy: min(max(score.accuracy, 0), 100), met: score.met)
            best[id] = best[id]?.merging(incoming) ?? incoming
        }

        var rows: [String: Result] = [:]
        for row in history { rows[row.at + " " + row.lesson] = row }
        for row in (file.results ?? []).compactMap(\.value) {
            guard lessonSizes[row.lesson] != nil || row.lesson == "practice",
                let date = row.date
            else { continue }
            let at = Self.timestamp.string(from: date)
            rows[at + " " + row.lesson] = Result(
                lesson: row.lesson, wpm: min(max(row.wpm, 0), 999),
                accuracy: min(max(row.accuracy, 0), 100), at: at)
        }
        history = Array(
            rows.values.sorted { ($0.at, $0.lesson) < ($1.at, $1.lesson) }.suffix(Self.historyLimit))

        for (id, entry) in file.appSessions ?? [:] {
            guard let session = entry.value, let size = lessonSizes[id], session.fits(size),
                session.advances(sessions[id])
            else { continue }
            sessions[id] = session
        }

        for layout in validLayouts {
            guard let map = file.keys?[layout]?.value else { continue }
            let allowed = layouts[layout].map {
                Set($0.values.flatMap { $0 }.joined().unicodeScalars.map(String.init))
            }
            for (glyph, item) in map {
                guard glyph.unicodeScalars.count == 1, allowed?.contains(glyph) ?? true,
                    let stat = item.value, stat.attempts > (keys[layout]?[glyph]?.attempts ?? 0)
                else { continue }
                keys[layout, default: [:]][glyph] = stat
            }
        }
        for minutes in ["1", "3", "5"] {
            guard let score = file.tests?[minutes]?.value, score.wpm > (tests[minutes]?.wpm ?? 0),
                (0...100).contains(score.accuracy), Self.saneCount(score.wpm)
            else { continue }
            tests[minutes] = score
        }
        for kind in GameKind.allCases {
            for (level, score) in file.games?.value?[kind.rawValue]?.value ?? [:]
            where gameLevels[kind.rawValue]?.contains(level) == true {
                if let score = score.value { games.record(score, kind, level) }
            }
        }
    }
}
