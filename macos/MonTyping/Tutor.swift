import AppKit
import SwiftUI
import UniformTypeIdentifiers

enum Screen: Equatable {
    case practice, course
    case lessons(String)
    case keys, timed, result, settings
    case games, game, gameOver
}

final class Tutor: ObservableObject {
    let course: Course
    @Published var progress: Progress
    @Published var screen: Screen = .practice
    @Published var keyboardShown = true
    @Published var paused = false
    @Published var shift = false
    @Published var shiftLatched = false
    @Published var message: String?
    @Published var testSource = "proverbs"
    @Published var testMinutes = 1
    @Published var secondsLeft = 0
    @Published var testScore: Progress.Score?
    @Published var active = false
    @Published var play: GamePlay?
    @Published var popped: Int?

    private(set) var lessonID = ""
    private(set) var lines = [String]()
    private(set) var order = [Int]()
    private(set) var engine: TypingEngine!
    private(set) var goalReached = false
    private var cheer: Cheer?
    private var testStart: TimeInterval?
    private var lastAction: TimeInterval?
    private var saveRequest: DispatchWorkItem?
    private let persistent: Bool
    private var practiceLines: [String] = []
    private var settingsOrigin = Screen.course
    private var drillOrigin = Screen.keys
    private let uptime: () -> TimeInterval
    var now: TimeInterval { uptime() }
    var state: EngineState { engine.state }
    var lesson: Course.Lesson? { course.lessons[lessonID] }
    var settings: Progress.Settings { progress.settings }
    var layout: KeyLayout { course.layouts[settings.layout]! }
    var isMon: Bool { settings.language == "mnw" }
    var bilingual: Bool { settings.language == "both" }
    var canType: Bool {
        screen == .practice || screen == .game || (screen == .timed && testScore == nil)
    }
    var current: String {
        if let saved = progress.lastLesson, course.lessons[saved] != nil { return saved }
        return course.ids.first(where: { progress.best[$0] == nil }) ?? course.ids[0]
    }
    var appearance: NSAppearance? {
        switch settings.appearance {
        case "light": return NSAppearance(named: .aqua)
        case "dark": return NSAppearance(named: .darkAqua)
        default: return nil
        }
    }
    init(
        course: Course, progress: Progress, persistent: Bool = true,
        uptime: @escaping () -> TimeInterval = { ProcessInfo.processInfo.systemUptime }
    ) {
        self.uptime = uptime
        self.course = course
        self.progress = progress
        self.persistent = persistent
        openLesson(current)
    }

    func digits(_ value: String) -> String {
        guard isMon else { return value }
        return String(
            value.map { c in
                guard c.isASCII, let n = c.wholeNumberValue, n < 10 else { return c }
                return Array("၀၁၂၃၄၅၆၇၈၉")[n]
            })
    }

    func t(_ name: String, _ values: Any...) -> String {
        fill(course.labels[settings.language]?[name], name, values)
    }

    private func fill(_ label: String?, _ name: String, _ values: [Any]) -> String {
        var label = label ?? course.labels["en"]?[name] ?? name
        for (index, value) in values.enumerated() {
            let text = value is Int ? digits("\(value)") : "\(value)"
            label = label.replacingOccurrences(of: "{\(index)}", with: text)
        }
        return label
    }

    func both(_ name: String, _ values: Any...) -> String {
        let label = fill(course.labels[bilingual ? "en" : settings.language]?[name], name, values)
        guard bilingual, let mon = course.labels["mnw"]?[name] else { return label }
        return fill(mon, name, values) + "\n" + label
    }

    func control(_ key: String, stacked: Bool = false) -> String {
        let label = t(key)
        guard bilingual, let mon = course.labels["mnw"]?[key], mon != label else { return label }
        return mon + (stacked ? "\n" : "  ·  ") + label
    }
    func fingerHint(_ hint: KeyHint) -> String {
        let id = "finger" + hint.finger + (hint.shifted ? "1" : "0")
        let primary = t(id, hint.name == "Space" ? t("space") : hint.name)
        guard bilingual, let mon = course.labels["mnw"]?[id] else { return primary }
        let key = hint.name == "Space" ? course.labels["mnw"]?["space"] ?? hint.name : hint.name
        return mon.replacingOccurrences(of: "{0}", with: key) + "\n" + primary
    }
    func stageName(_ id: String) -> String {
        guard let stage = course.stages.first(where: { $0.id == id }) else { return t("practice") }
        if bilingual { return stage.mon + "  ·  " + stage.name }
        return isMon ? stage.mon : stage.name
    }
    func lessonName(_ id: String) -> String {
        guard let item = course.lessons[id] else { return t("practice") }
        return stageName(item.stage) + "  ·  " + digits(item.title)
    }

    func sound(_ tone: Tone) {
        if settings.sounds { tone.play() }
    }

    private var origin: Screen {
        switch screen {
        case .game: return game?.isRound == true ? .result : .games
        case .gameOver: return .games
        default: return screen
        }
    }

    func takeCheer() -> Cheer? {
        defer { cheer = nil }
        return cheer
    }

    func finishRound(popping count: Int) {
        popped = max(count, popped ?? 0)
        cheer = .dance
        screen = .result
    }

    func navigate(_ target: Screen) {
        if target == screen && (target == .practice || testStart != nil) { return }
        if target == .settings && screen != .settings { settingsOrigin = origin }
        if screen == .game { closeGame() }
        if screen == .practice { pause() }
        if screen == .timed {
            testStart = nil
            active = false
            save()
        }
        releaseShift()
        if target == .practice {
            openLesson(current)
        } else if target == .timed {
            newTest()
        } else {
            screen = target
        }
    }

    func openLesson(_ id: String, fresh: Bool = false) {
        let item = course.lessons[id]
        let original = item?.lines ?? practiceLines
        guard !original.isEmpty else { return }
        if screen == .practice, engine != nil { pause() }
        let resume = fresh || item == nil ? nil : progress.order(id)
        let valid = resume?.count == original.count && Set(resume ?? []) == Set(original.indices)
        var sequence = Array(original.indices)
        if valid, let resume {
            sequence = resume
        } else if settings.shuffle && item?.continuous == false {
            sequence.shuffle()
        }
        if fresh { progress.setSession(id, snapshot: nil) }
        order = sequence
        lines = sequence.map { original[$0] }
        lessonID = id
        engine = TypingEngine(
            lines: lines, layout: layout, wrongKey: settings.wrongKey, saved: valid ? progress.session(id) : nil
        )
        if item != nil { progress.lastLesson = id }
        screen = .practice
        keyboardShown = item?.continuous != true
        paused = false
        active = false
        releaseShift()
        lastAction = nil
        saveSoon()
    }

    func practice(_ words: [String], from origin: Screen = .keys) {
        drillOrigin = origin
        var used = Set<String>()
        let available = Set(layout.values.flatMap { $0 })
        let unique = words.filter { word in
            !word.isEmpty && word.unicodeScalars.allSatisfy { available.contains(String($0)) }
                && used.insert(word).inserted
        }
        practiceLines = unique.prefix(8).map { word in
            Array(repeating: word, count: min(5, max(1, 95 / (word.unicodeScalars.count + 1)))).joined(
                separator: " ")
        }
        openLesson("practice", fresh: true)
    }

    func newTest() {
        guard let stage = course.stages.first(where: { $0.id == testSource }) else { return }
        let ids = stage.ids
        let start = Int.random(in: ids.indices)
        var pool = (ids[start...] + ids[..<start]).flatMap { course.lessons[$0]?.lines ?? [] }
        if testSource != "articles" { pool.shuffle() }
        guard !pool.isEmpty else { return }
        lines = Array(pool.prefix(testMinutes * 40))
        engine = TypingEngine(lines: lines, layout: layout, wrongKey: settings.wrongKey)
        testStart = nil
        secondsLeft = testMinutes * 60
        screen = .timed
        testScore = nil
        active = false
        paused = false
        keyboardShown = true
        releaseShift()
    }

    func releaseShift() {
        shift = false
        shiftLatched = false
    }

    func press(_ code: String, _ shifted: Bool) {
        guard canType, message == nil else { return }
        if screen == .timed, let started = testStart, now - started >= Double(testMinutes * 60) {
            endTest()
            return
        }
        objectWillChange.send()
        if shiftLatched { shiftLatched = false }
        if screen == .game {
            pressInGame(code, shifted)
            return
        }
        if code == "Backspace" || code == "Delete" {
            engine.erase()
            if !active { checkpoint() } else { saveSoon() }
            return
        }
        let wanted = state.wanted
        let previous = state.line
        guard let correct = engine.press(code, shifted: shifted) else { return }
        lastAction = now
        if screen == .timed && testStart == nil { testStart = now }
        if !active { active = true }
        if paused { paused = false }
        sound(correct ? .right : .wrong)
        progress.recordKey(
            layout: settings.layout, wanted: wanted,
            typed: correct ? wanted : (layout[code]?[shifted ? 1 : 0] ?? ""))
        if state.done {
            if screen == .timed { endTest() } else { finishLesson() }
        } else if state.line != previous {
            checkpoint()
        } else {
            saveSoon()
        }
    }

    func tick() {
        guard active else { return }
        if let started = testStart {
            let seconds = max(0, Int(ceil(Double(testMinutes * 60) - (now - started))))
            if secondsLeft != seconds { secondsLeft = seconds }
            if seconds == 0 { endTest() }
        } else if let lastAction, now - lastAction >= 10 {
            pause()
        }
    }

    func pause() {
        releaseShift()
        guard screen == .practice, !state.done else { return }
        if active {
            engine.pause()
            paused = true
        }
        active = false
        checkpoint()
    }

    func escape() {
        if screen == .timed {
            if testStart != nil { endTest() } else if testScore != nil { newTest() } else { navigate(.course) }
        } else if screen == .practice {
            if active { pause() } else if paused { paused = false } else { back() }
        } else if screen == .game, let game, game.isPlaying {
            if game.paused { resumeGame() } else { pauseGame() }
        } else if screen != .course {
            back()
        }
    }

    func back() {
        if screen == .practice || screen == .result {
            if let lesson { navigate(.lessons(lesson.stage)) } else { navigate(drillOrigin) }
        } else if screen == .game || screen == .gameOver {
            navigate(origin)
        } else if screen == .settings {
            if settingsOrigin == .practice && lesson == nil {
                openLesson(lessonID)
            } else {
                navigate(settingsOrigin)
            }
        } else {
            navigate(.course)
        }
    }

    func jump(to line: Int) {
        guard lines.indices.contains(line), state.line != line, !state.finished.contains(line) else { return }
        engine.goTo(line)
        paused = false
        active = false
        checkpoint()
    }

    func restartLine() {
        engine.restartLine()
        paused = false
        active = false
        checkpoint()
    }

    func resign() {
        if screen == .timed && testStart != nil { endTest() } else if screen == .practice { pause() }
        if screen == .game { leaveGame() }
        releaseShift()
        save()
    }

    private func endTest() {
        guard let started = testStart else { return }
        let duration = Double(testMinutes * 60)
        let spent = min(duration, now - started)
        testStart = nil
        engine.pause()
        active = false
        secondsLeft = Int(ceil(duration - spent))
        let wpm = Int((Double(state.keys) * 12 / max(1, spent)).rounded())
        let score = Progress.Score(wpm: wpm, accuracy: state.accuracy)
        testScore = score
        let key = String(testMinutes)
        if spent >= duration && state.keys >= course.minimumKeys && score.wpm > (progress.tests[key]?.wpm ?? 0)
        {
            progress.tests[key] = score
        }
        save()
    }

    private func finishLesson() {
        engine.pause()
        active = false
        goalReached = false
        popped = nil
        cheer = .arrive
        if let item = lesson, let goal = course.goals[item.stage] {
            goalReached = state.wpm >= goal.wpm && state.accuracy >= goal.accuracy
            progress.setSession(lessonID, snapshot: nil)
            progress.recordResult(lesson: lessonID, wpm: state.wpm, accuracy: state.accuracy, met: goalReached)
            progress.lastLesson = goalReached ? course.next(after: lessonID) : lessonID
        }
        screen = .result
        save()
    }

    private func checkpoint() {
        updateSession()
        saveSoon()
    }

    private func updateSession() {
        if screen == .practice && lesson != nil && !state.done
            && (state.keys > 0 || !state.finished.isEmpty || state.misses > 0 || state.line > 0)
        {
            progress.setSession(lessonID, snapshot: engine.snapshot(), order: order)
        } else if screen == .practice && lesson != nil {
            progress.setSession(lessonID, snapshot: nil)
        }
    }

    func saveSoon() {
        guard persistent, saveRequest == nil else { return }
        let work = DispatchWorkItem { [weak self] in self?.save() }
        saveRequest = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8, execute: work)
    }

    func save() {
        saveRequest?.cancel()
        saveRequest = nil
        guard persistent else { return }
        if active { updateSession() }
        do { try progress.save() } catch { message = t("saveFailed") }
    }

    func exportFile() {
        let panel = NSSavePanel()
        panel.allowedContentTypes = [.json]
        panel.nameFieldStringValue = "Mon Typing.json"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        do { try progress.exportData().write(to: url, options: .atomic) } catch { message = t("fileNotSaved") }
    }

    func importFile() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json]
        guard panel.runModal() == .OK, let url = panel.url else { return }
        do {
            let data = try Data(contentsOf: url)
            let comparison = JSONEncoder()
            comparison.outputFormatting = [.sortedKeys]
            let previous = try comparison.encode(progress)
            try progress.importData(
                data, lessonSizes: course.lessons.mapValues(\.lines.count), layouts: course.layouts,
                gameLevels: course.games.levels)
            message = try previous == comparison.encode(progress) ? t("fileNothingNew") : t("game.fileScores")
            save()
        } catch { message = t("fileWrong") }
    }
}
