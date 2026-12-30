import SwiftUI

struct GameView: View {
    @ObservedObject var tutor: Tutor
    @ObservedObject var play: GamePlay
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var isCalm
    private var game: Game { play.game }

    var body: some View {
        let look = StageLook(game.kind, dark: scheme == .dark)
        GeometryReader { box in
            VStack(spacing: 0) {
                stage(look)
                VStack(spacing: 0) {
                    GameTools(tutor: tutor, game: game)
                    if tutor.settings.gameKeyboard {
                        keyboard.frame(
                            height: min(340, box.size.height * 0.4, box.size.width * 0.31))
                    }
                }
                .padding(.horizontal, 16).padding(.bottom, tutor.settings.gameKeyboard ? 6 : 8)
                .background(KeyPalette(dark: scheme == .dark).tray)
            }
        }
    }

    private func stage(_ look: StageLook) -> some View {
        GeometryReader { box in
            ZStack(alignment: .topLeading) {
                StageBackdrop(look: look)
                switch game.kind {
                case .balloons: BalloonField(tutor: tutor, play: play, isCalm: isCalm)
                case .stack: StackField(tutor: tutor, game: game, isCalm: isCalm)
                case .build: buildField(box.size)
                }
                if game.phase == .ready { intro(look, box.size) } else { score(look, box.size) }
                if game.kind == .balloons && game.phase != .ready {
                    Group {
                        if game.isRound {
                            RoundClock(tutor: tutor, play: play)
                        } else {
                            AwayCount(tutor: tutor, count: game.away.count)
                        }
                    }
                    .foregroundColor(look.ink)
                    .background(look.panel, in: RoundedRectangle(cornerRadius: 14))
                    .padding(18)
                    .frame(maxWidth: .infinity, alignment: .trailing)
                }
            }
        }
    }

    private func panelWidth(_ stage: CGSize) -> CGFloat { stage.width < 1_000 ? 224 : 272 }

    private func buildField(_ stage: CGSize) -> some View {
        StoneView(
            data: tutor.course.games, text: game.text, order: game.order, position: game.position,
            next: game.nextPart, slip: game.slipPart, shakes: play.shakes, isCalm: isCalm
        )
        .id(game.at)
        .padding(.vertical, 14)
        .padding(.leading, panelWidth(stage) + 40).padding(.trailing, stage.width < 1_000 ? 20 : 70)
    }

    @ViewBuilder private func intro(_ look: StageLook, _ stage: CGSize) -> some View {
        switch game.kind {
        case .balloons:
            GameIntro(tutor: tutor, game: game, look: look, size: game.isRound ? 24 : 20)
                .frame(maxWidth: 560).padding(.top, 18).frame(maxWidth: .infinity)
        case .stack:
            let plan = StackPlan(stage: stage)
            GameIntro(
                tutor: tutor, game: game, look: look, isTight: true, showsBest: plan.introHeight > 150,
                size: plan.introHeight > 150 ? 17 : 16
            )
            .frame(width: min(380, plan.cloth - 12), height: plan.introHeight)
            .padding(.bottom, plan.introBottom)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
        case .build:
            GameIntro(tutor: tutor, game: game, look: look, stacked: true, size: 17)
                .padding(16).frame(width: panelWidth(stage), alignment: .leading)
                .background(look.panel, in: RoundedRectangle(cornerRadius: 16))
                .padding(18)
        }
    }

    private func score(_ look: StageLook, _ stage: CGSize) -> some View {
        let best = play.previousBest
        return VStack(alignment: .leading, spacing: 2) {
            Text(tutor.digits("\(game.score)"))
                .font(.system(size: min(84, max(44, stage.height * 0.15)), weight: .regular))
                .monospacedDigit().lineLimit(1)
            Text(tutor.control(tutor.unit(of: game), stacked: true)).font(.mon(15))
            if best > 0 && !game.isRound {
                Text(game.score > best ? tutor.t("game.newBestScore") : tutor.t("game.best", best))
                    .font(.mon(14)).foregroundColor(look.soft)
            }
            if game.kind == .build { BuildProgress(tutor: tutor, game: game) }
        }
        .foregroundColor(look.ink)
        .padding(.horizontal, 18).padding(.vertical, 10)
        .frame(width: game.kind == .build ? panelWidth(stage) : nil, alignment: .leading)
        .background(look.panel, in: RoundedRectangle(cornerRadius: 14))
        .padding(18)
        .accessibilityElement(children: .combine)
    }

    private var keyboard: some View {
        let wanted = game.isKeyShown ? game.wanted.map { String($0) } ?? "" : ""
        let wrong = game.wrong.map { tutor.hint(for: $0).code }
        let choices = game.glyphs.dropFirst(game.position).map(tutor.hint)
        return KeyboardView(
            rows: tutor.course.rows, fingers: tutor.course.fingers, layout: tutor.layout,
            wanted: wanted, errorCode: wrong, shiftDown: tutor.shift, latched: $tutor.shiftLatched,
            showShift: tutor.settings.shiftLetters, hands: tutor.settings.hands,
            spaceLabel: tutor.control("space"), choices: game.kind == .build ? choices : nil,
            onPress: tutor.press)
    }
}

extension Tutor {
    func hint(for glyph: Glyph) -> KeyHint {
        KeyHint(glyph: String(glyph), map: layout, course: course)
    }

    func unit(of game: Game) -> String {
        switch game.kind {
        case .balloons: return "game.popped"
        case .stack: return game.score == 1 ? "game.word" : "game.words"
        case .build: return "game.rightFirstTime"
        }
    }

    func guidance(for game: Game) -> String {
        if game.paused { return control("resume", stacked: true) }
        if let wrong = game.wrong, let wanted = game.wanted {
            let key = hint(for: wanted)
            let isOrder = game.kind == .build && game.slipPart != nil
            let name = isOrder ? "wrongOrder" : game.isWrongAboutEveryBalloon ? "noBalloon" : "wrong"
            return both(
                "game." + name + (key.shifted ? "1" : "0"), String(wrong), String(wanted), key.name)
        }
        if game.kind == .build && !game.shown {
            if game.resting { return "" }
            let question = game.isUnderNext ? "goesUnder" : game.position > 0 ? "whatNext" : "whichFirst"
            return control("game." + question, stacked: true)
        }
        return game.wanted.map { fingerHint(hint(for: $0)) } ?? ""
    }
}

struct GameTools: View {
    @ObservedObject var tutor: Tutor
    let game: Game

    var body: some View {
        HStack(spacing: 14) {
            Spacer(minLength: 0)
            keys
            Text(whole: tutor.guidance(for: game))
                .font(tutor.isMon || tutor.bilingual ? .mon(15) : .system(size: 15, weight: .medium))
                .foregroundColor(game.wrong != nil && !game.paused ? .slipText : .primary)
                .lineLimit(tutor.bilingual ? 4 : 2).minimumScaleFactor(0.75)
            Spacer(minLength: 0)
            HStack(spacing: 8) {
                if game.kind == .build {
                    tool("game.showMe", action: tutor.showNextPart).disabled(game.resting)
                }
                if game.phase != .ready {
                    tool(game.isRound ? "game.stopRound" : "game.endGame") { tutor.finishGame() }
                    if game.kind != .build && !game.isRound {
                        tool(game.paused ? "game.resumeGame" : "pause") {
                            if game.paused { tutor.resumeGame() } else { tutor.pauseGame() }
                        }
                    }
                }
            }
        }
        .frame(minHeight: 58)
        .accessibilityElement(children: .contain)
    }

    @ViewBuilder private var keys: some View {
        let glyphs = game.glyphs
        if game.kind != .build {
            let cluster = MonText.cluster(in: glyphs, at: game.position)
            KeySequence(
                tutor: tutor, glyphs: Array(glyphs[cluster]), current: game.position - cluster.lowerBound)
        } else if game.resting {
            KeySequence(tutor: tutor, glyphs: glyphs, current: nil)
        } else if game.isKeyShown, let wanted = game.wanted {
            KeySequence(tutor: tutor, glyphs: [wanted], current: 0)
        }
    }

    private func tool(_ key: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(tutor.control(key, stacked: true)).font(.mon(tutor.bilingual ? 13 : 15))
                .multilineTextAlignment(.center).lineLimit(2)
                .padding(.horizontal, 12).frame(minHeight: 40)
                .background(Color.primary.opacity(0.07), in: RoundedRectangle(cornerRadius: 10))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

struct AwayCount: View {
    private static let outline = Outline.path(
        "M12 2C6 2 2.5 6.6 2.5 11.4 2.5 17 7.6 21.4 12 23 16.4 21.4 21.5 17 21.5 11.4 21.5 6.6 18 2 12 2Z"
            + "M12 23L9.8 26.4H14.2Z")
    @ObservedObject var tutor: Tutor
    let count: Int

    var body: some View {
        VStack(spacing: 4) {
            HStack(spacing: 4) {
                ForEach(0..<Game.mostAway, id: \.self) { index in
                    let mark = Drawing(outline: Self.outline, canvas: CGSize(width: 24, height: 28))
                    mark.stroke(style: StrokeStyle(lineWidth: 1.7, lineJoin: .round))
                        .background(mark.fill().opacity(index < count ? 1 : 0))
                        .frame(width: 22, height: 26)
                }
            }
            Text(tutor.both("game.gotAway", count, Game.mostAway)).font(.mon(14))
                .multilineTextAlignment(.center)
        }
        .padding(.horizontal, 14).padding(.vertical, 9)
        .accessibilityElement(children: .combine)
    }
}

struct RoundClock: View {
    @ObservedObject var tutor: Tutor
    @ObservedObject var play: GamePlay

    var body: some View {
        let seconds = play.game.secondsLeft
        HStack(spacing: 10) {
            ZStack {
                Circle().stroke(lineWidth: 6).opacity(0.22)
                Circle().trim(from: 0, to: CGFloat(seconds) * 1_000 / play.game.limit)
                    .stroke(style: StrokeStyle(lineWidth: 6)).rotationEffect(.degrees(-90))
            }
            .frame(width: 30, height: 30)
            Text(tutor.digits("\(seconds)")).font(tutor.numberFont(22)).frame(minWidth: 30)
        }
        .padding(.horizontal, 14).padding(.vertical, 10)
        .accessibilityElement(children: .combine)
    }
}

struct BuildProgress: View {
    @ObservedObject var tutor: Tutor
    let game: Game

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 4) {
                ForEach(0..<Game.wordsInRound, id: \.self) { index in
                    let done = game.typed.indices.contains(index)
                    let right = done && !game.typed[index].missed
                    Capsule().fill(right ? Color.gold : .clear)
                        .overlay(
                            Capsule().strokeBorder(
                                right ? .clear : Color.parchment.opacity(done ? 1 : 0.34), lineWidth: 1.5)
                        )
                        .frame(height: 8)
                }
            }
            Text(tutor.t("game.wordPosition", game.at + 1, Game.wordsInRound)).font(.mon(14))
            LazyVGrid(
                columns: [GridItem(.adaptive(minimum: 58), alignment: .leading)],
                alignment: .leading, spacing: 0
            ) {
                ForEach(game.typed.indices, id: \.self) { index in
                    Text(game.typed[index].text).font(.mon(17)).lineLimit(1).fixedSize()
                        .foregroundColor(game.typed[index].missed ? Color.parchment : Color.gold)
                }
            }
        }
        .padding(.top, 8)
    }
}
