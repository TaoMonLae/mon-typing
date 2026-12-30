import SwiftUI

struct GameOverView: View {
    @ObservedObject var tutor: Tutor
    let play: GamePlay
    @Environment(\.colorScheme) private var scheme
    private var game: Game { play.game }

    var body: some View {
        let look = StageLook(game.kind, dark: scheme == .dark)
        GeometryReader { box in
            ScrollView {
                HStack(alignment: .center, spacing: 40) {
                    summary(look).frame(maxWidth: box.size.width * 0.38, alignment: .leading)
                    VStack(spacing: -10) {
                        Image(nsImage: Artwork.image("hongsa-pair")).resizable().scaledToFit()
                            .frame(height: min(240, box.size.height * (game.kind == .build ? 0.2 : 0.3)))
                            .accessibilityHidden(true)
                        if game.kind == .build && !game.typed.isEmpty { stone.padding(.bottom, 24) }
                        if game.kind != .build || !game.typed.isEmpty { sheet }
                    }
                    .frame(maxWidth: 700)
                }
                .padding(.horizontal, 40).padding(.vertical, 28)
                .frame(maxWidth: .infinity, minHeight: box.size.height)
            }
            .background(StageBackdrop(look: look))
        }
    }

    private func summary(_ look: StageLook) -> some View {
        let title = game.full ? game.kind.rawValue + "Full" : "gameEnded"
        let time = tutor.digits(clockText(Int(game.time / 1_000)))
        let speed = game.kind == .stack ? "\(game.speed) WPM  ·  " : ""
        let words = game.itemsToPractise
        return VStack(alignment: .leading, spacing: 6) {
            Text(whole: tutor.control("game." + title, stacked: true)).font(.mon(tutor.bilingual ? 28 : 36))
                .fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
            Text(tutor.t("game.gameLasted", tutor.levelName(game.kind, game.level), time)).font(.mon(16))
                .foregroundColor(look.soft)
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(tutor.digits("\(game.score)")).font(.system(size: 104)).monospacedDigit()
                Text(tutor.control(tutor.unit(of: game), stacked: true)).font(.mon(18))
            }
            if game.score > 0 || play.previousBest > 0 {
                Text(whole: record).font(.mon(17)).fixedSize(horizontal: false, vertical: true)
            }
            Text(tutor.digits("\(speed)\(game.accuracy)% ") + tutor.t("game.right")).font(.mon(16))
                .foregroundColor(look.soft)
            VStack(spacing: 10) {
                Button(tutor.control("game.playAgain", stacked: true)) { tutor.openGame(game.kind) }
                    .buttonStyle(StageButtonStyle(look: look, primary: true))
                    .keyboardShortcut(.defaultAction)
                if !words.isEmpty {
                    Button(tutor.control("game.practiseMistakes", stacked: true)) {
                        tutor.practice(words, from: .games)
                    }
                    .buttonStyle(StageButtonStyle(look: look))
                }
            }
            .frame(maxWidth: 340).padding(.top, 14)
        }
        .foregroundColor(look.ink)
    }

    private var record: String {
        let previous = play.previousBest
        if previous == 0 { return tutor.both("game.firstScore") }
        return tutor.both(game.score > previous ? "game.beatScore" : "game.bestScore", previous)
    }

    private var stone: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 5), spacing: 8) {
            ForEach(game.typed.indices, id: \.self) { index in
                Text(game.typed[index].text).font(.mon(24)).lineLimit(1).minimumScaleFactor(0.5)
                    .foregroundColor(
                        game.typed[index].missed ? .parchment : .gold)
            }
        }
        .padding(.horizontal, 44)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .aspectRatio(1_500 / 646, contentMode: .fit)
        .background(Image(nsImage: Artwork.image("game-stone")).resizable().accessibilityHidden(true))
    }

    private var sheet: some View {
        let slips = game.typed.contains(where: \.missed)
        return VStack(alignment: .leading, spacing: 12) {
            if game.kind == .balloons {
                heading(game.away.isEmpty ? "noneAway" : "awayKeys")
                if !game.away.isEmpty { awayList }
            }
            heading(slips ? slipHeading : game.kind == .balloons ? "poppedClean" : "noSlips")
            if game.kind == .build { orders } else { typedWords }
        }
        .padding(22).frame(maxWidth: .infinity, alignment: .leading)
        .foregroundColor(.primary)
        .background(Color.paper, in: RoundedRectangle(cornerRadius: 18))
    }

    private var slipHeading: String {
        switch game.kind {
        case .balloons: return "poppedMissed"
        case .stack: return "missed"
        case .build: return "orderMissed"
        }
    }

    private func heading(_ key: String) -> some View {
        Text(whole: tutor.control("game." + key, stacked: true)).font(.mon(16)).foregroundColor(.secondary)
            .fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
    }

    private var awayList: some View {
        HStack(alignment: .top, spacing: 14) {
            ForEach(game.away.indices, id: \.self) { index in
                let text = game.away[index]
                let keys = text.unicodeScalars.map { glyph -> String in
                    let hint = tutor.hint(for: glyph)
                    return (hint.shifted ? "⇧ " : "") + hint.name
                }
                VStack(spacing: 4) {
                    BalloonView(
                        art: BalloonArt(text, tutor: tutor), text: text, size: 62, hasString: false)
                    Text(keys.joined(separator: ", ")).font(.system(size: 13)).foregroundColor(.secondary)
                        .multilineTextAlignment(.center)
                }
                .frame(minWidth: 62)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(text + ", " + keys.joined(separator: ", "))
            }
        }
    }

    private var typedWords: some View {
        let widest = game.typed.map { MonText.width(of: $0.text) }.max() ?? 1
        let columns = [GridItem(.adaptive(minimum: CGFloat(28 + widest * 22)), alignment: .leading)]
        return LazyVGrid(columns: columns, alignment: .leading, spacing: 2) {
            ForEach(game.typed.indices, id: \.self) { index in
                Text(marked(game.typed[index])).font(.mon(20)).lineLimit(1).fixedSize()
            }
        }
    }

    private func marked(_ item: Game.Typed) -> AttributedString {
        let glyphs = Array(item.text.unicodeScalars)
        var line = AttributedString()
        for cluster in MonText.clusters(glyphs) {
            var part = AttributedString(MonText.string(glyphs[cluster]))
            let slipped = game.kind == .stack ? item.slips.contains(where: cluster.contains) : item.missed
            if slipped {
                part.foregroundColor = Color.slipText
                part.backgroundColor = Color.slipText.opacity(0.16)
            }
            line.append(part)
        }
        return line
    }

    private var orders: some View {
        VStack(alignment: .leading, spacing: 4) {
            ForEach(game.typed.indices, id: \.self) { index in
                if game.typed[index].missed {
                    let glyphs = Array(game.typed[index].text.unicodeScalars)
                    HStack(spacing: 6) {
                        Text(game.typed[index].text).font(.mon(23)).fixedSize()
                            .frame(minWidth: 108, alignment: .leading)
                        ForEach(glyphs.indices, id: \.self) { spot in
                            Text(String(glyphs[spot])).font(.mon(18))
                                .frame(minWidth: 32, minHeight: 38)
                                .background(Color.wash, in: RoundedRectangle(cornerRadius: 7))
                        }
                    }
                }
            }
        }
    }
}
