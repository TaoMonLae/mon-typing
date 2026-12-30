import AppKit

final class GamePlay: ObservableObject {
    struct Flight: Equatable {
        var x = 44.0
        var height = 0.44
        var facesRight = true
    }

    struct Burst: Identifiable {
        static let length = 500.0
        let id: Int
        let balloon: Game.Balloon
        let start: Double
    }

    let game: Game
    let previousBest: Int
    @Published private(set) var clock = 0.0
    private(set) var flight = Flight()
    private(set) var bursts = [Burst]()
    private(set) var shakes = 0
    private var timer: Timer?
    private var lastFrame = 0.0

    init(game: Game, previousBest: Int) {
        self.game = game
        self.previousBest = previousBest
    }

    deinit { timer?.invalidate() }

    var isRunning: Bool { timer != nil }

    func run(from now: Double, frame: @escaping () -> Void) {
        guard timer == nil else { return }
        lastFrame = now
        let timer = Timer(timeInterval: 1.0 / 60, repeats: true) { _ in frame() }
        RunLoop.main.add(timer, forMode: .common)
        self.timer = timer
    }

    func stop() {
        timer?.invalidate()
        timer = nil
    }

    func advance(to now: Double) -> Bool {
        let elapsed = min(100, max(0, (now - lastFrame) * 1_000))
        lastFrame = now
        let changed = game.pass(elapsed)
        clock += elapsed
        bursts.removeAll { clock - $0.start >= Burst.length }
        return changed
    }

    func pop(_ balloon: Game.Balloon) {
        flight = Flight(x: balloon.x, height: balloon.height, facesRight: balloon.x >= flight.x)
        bursts.append(Burst(id: balloon.id, balloon: balloon, start: clock))
    }

    func shake() { shakes += 1 }
}

extension Tutor {
    private static let recentResults = 5
    var game: Game? { play?.game }

    var isInRound: Bool { screen == .game && game?.isRound == true }
    var hasKeyboard: Bool { screen == .game ? settings.gameKeyboard : keyboardShown }
    var hasBackButton: Bool {
        if case .lessons = screen { return true }
        return screen == .game || screen == .gameOver
    }

    func toggleKeyboard() {
        guard screen == .game else {
            keyboardShown.toggle()
            return
        }
        progress.settings.gameKeyboard.toggle()
        saveSoon()
    }

    func gameStats(_ game: Game) -> String {
        let speed = game.kind == .stack ? digits("\(game.speed) WPM  ·  ") : ""
        return speed + digits("\(game.accuracy)% ") + t("game.right")
    }

    func bestScore(_ kind: GameKind, _ level: String) -> Int { progress.games.best(kind, level) }

    func gameLevel(_ kind: GameKind) -> String {
        let levels = course.games.levels(kind)
        guard let saved = settings.gameLevels[kind.rawValue], levels.contains(saved) else {
            return levels.first ?? ""
        }
        return saved
    }

    func levelName(_ kind: GameKind, _ level: String) -> String {
        kind == .stack || level == "stacked" ? control("game." + level) : stageName(level)
    }

    private var recentSpeed: Double {
        let speeds = progress.history.suffix(Self.recentResults).map { Double($0.wpm) }
        return speeds.isEmpty ? 0 : speeds.reduce(0, +) / Double(speeds.count)
    }

    func openGame(_ kind: GameKind) {
        let level = gameLevel(kind)
        startGame(kind, level: level, items: course.games.items(kind, level: level))
    }

    func chooseLevel(_ level: String, for kind: GameKind) {
        progress.settings.gameLevels[kind.rawValue] = level
        openGame(kind)
        saveSoon()
    }

    func openRound() {
        guard screen == .result, let lesson, let items = course.games.rounds[lessonID] else { return }
        startGame(.balloons, level: lesson.stage, items: items, limit: Game.roundTime)
    }

    private func startGame(_ kind: GameKind, level: String, items: [String], limit: Double = 0) {
        guard !items.isEmpty else { return }
        if screen == .practice { pause() }
        closeGame()
        releaseShift()
        let stats = progress.keys[settings.layout] ?? [:]
        let weak = KeyReport(stats: stats, layout: layout, course: course).weak.map(\.glyph)
        let game = Game(
            kind, level: level, dealer: Dealer(items, weak: weak), wordParts: course.games.words,
            speed: recentSpeed, limit: limit)
        play = GamePlay(game: game, previousBest: bestScore(kind, level))
        screen = .game
    }

    func pressInGame(_ code: String, _ shifted: Bool) {
        guard let play else { return }
        let game = play.game
        if code == "Backspace" || code == "Delete" {
            game.erase()
            return
        }
        guard let pair = layout[code], pair.count == 2,
            let glyph = pair[shifted ? 1 : 0].unicodeScalars.first
        else { return }
        let press = game.type(glyph)
        if game.phase == .over {
            finishGame(full: true)
            return
        }
        if let wanted = press.wanted, game.kind != .build {
            progress.recordKey(
                layout: settings.layout, wanted: String(wanted), typed: String(press.correct ? wanted : glyph))
        }
        if let balloon = press.popped {
            play.pop(balloon)
            sound(.pop)
        } else {
            sound(press.correct ? .right : .wrong)
        }
        if !press.correct { play.shake() }
        play.run(from: now) { [weak self] in self?.playFrame() }
    }

    func playFrame() {
        guard let play, screen == .game, play.game.isPlaying, !play.game.paused else {
            play?.stop()
            return
        }
        let target = play.game.text
        let changed = play.advance(to: now)
        if play.game.phase == .over {
            finishGame(full: true)
        } else if changed || target != play.game.text {
            objectWillChange.send()
        }
    }

    func pauseGame() {
        guard let play, play.game.isPlaying, !play.game.paused else { return }
        objectWillChange.send()
        play.game.paused = true
        play.stop()
        releaseShift()
        saveSoon()
    }

    func resumeGame() {
        guard let play, play.game.isPlaying else { return }
        objectWillChange.send()
        play.game.paused = false
        play.run(from: now) { [weak self] in self?.playFrame() }
    }

    func showNextPart() {
        guard let game else { return }
        objectWillChange.send()
        game.showPart()
        if game.paused { resumeGame() }
    }

    func finishGame(full: Bool = false) {
        guard let play else { return }
        play.stop()
        releaseShift()
        if play.game.phase != .over { play.game.end(full: full) }
        if play.game.isRound {
            finishRound(popping: play.game.score)
        } else {
            recordGame()
            screen = .gameOver
        }
        save()
    }

    func closeGame() {
        guard let play else { return }
        play.stop()
        guard play.game.isPlaying else { return }
        play.game.end()
        recordGame()
        save()
    }

    func leaveGame() {
        pauseGame()
        recordGame()
    }
    private func recordGame() {
        guard let game, !game.isRound else { return }
        progress.games.record(game.score, game.kind, game.level)
    }
}
