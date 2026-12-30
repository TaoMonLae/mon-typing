import SwiftUI

struct GamesView: View {
    @ObservedObject var tutor: Tutor

    var body: some View {
        GeometryReader { box in
            ScrollView {
                VStack(spacing: 0) {
                    ForEach(GameKind.allCases) { kind in
                        GameBand(tutor: tutor, kind: kind)
                            .frame(height: max(236, box.size.height / CGFloat(GameKind.allCases.count)))
                    }
                }
            }
        }
    }
}

struct GameBand: View {
    @ObservedObject var tutor: Tutor
    let kind: GameKind
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let look = StageLook(kind, dark: scheme == .dark)
        let best = tutor.progress.games.best(kind)
        let name = "game." + kind.rawValue
        GeometryReader { box in
            ZStack(alignment: .leading) {
                StageBackdrop(
                    look: look, anchor: kind == .balloons ? UnitPoint(x: 1, y: 0.6) : .bottom,
                    zoom: kind == .balloons ? 1.34 : 1)
                art(box.size).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 8) {
                    Text(tutor.control(name)).font(.mon(tutor.bilingual ? 28 : 34)).lineLimit(1)
                        .minimumScaleFactor(0.7).accessibilityAddTraits(.isHeader)
                    Text(whole: tutor.both(name + "Note")).font(.mon(tutor.bilingual ? 15 : 17))
                        .fixedSize(horizontal: false, vertical: true)
                    HStack(spacing: 16) {
                        Button(tutor.control("game.play")) { tutor.openGame(kind) }
                            .buttonStyle(StageButtonStyle(look: look, primary: true))
                            .fixedSize()
                            .accessibilityLabel(tutor.control("game.play") + ", " + tutor.control(name))
                        Text(best > 0 ? tutor.t("game.best", best) : tutor.t("game.notPlayed"))
                            .font(.mon(15)).foregroundColor(look.soft)
                    }
                    .padding(.top, 4)
                }
                .foregroundColor(look.ink)
                .frame(width: min(400, box.size.width * 0.42), alignment: .leading)
                .padding(.leading, 34)
            }
            .frame(width: box.size.width, height: box.size.height).clipped()
        }
    }

    @ViewBuilder private func art(_ size: CGSize) -> some View {
        switch kind {
        case .balloons: sky(size)
        case .stack: pile(size)
        case .build:
            StoneView(
                data: tutor.course.games, text: "ကေုာံ", order: [3, 0, 4, 1, 2], position: 2, isCalm: true
            )
            .frame(width: size.width * 0.46, height: size.height - 24)
            .position(x: size.width * 0.74, y: size.height / 2)
        }
    }

    private func sky(_ size: CGSize) -> some View {
        let balloons: [(String, Double, Double, Double)] = [
            ("က", 0.7, 0.4, 0.4), ("တ", 0.84, 0.62, 0.37), ("န", 0.59, 0.27, 0.28), ("စ", 0.93, 0.28, 0.32),
        ]
        let bird = min(230, size.width * 0.18)
        return ZStack {
            Image(nsImage: Artwork.image("hongsa-flying")).resizable()
                .frame(width: bird, height: bird * 333 / 560)
                .position(x: size.width * 0.53, y: size.height * 0.72)
            ForEach(balloons.indices, id: \.self) { index in
                let (text, x, y, share) = balloons[index]
                BalloonView(
                    art: BalloonArt(text, tutor: tutor), text: text, size: size.height * share, hasString: false
                )
                .position(x: size.width * x, y: size.height * y)
            }
        }
    }

    private func pile(_ size: CGSize) -> some View {
        let colors = KeyPalette(dark: scheme == .dark)
        let words = [("ရုန်", "RI"), ("လကံ", "LI"), ("ဒေအ်", "LM"), ("ဆေၚ်", "LP")]
        let slab = min(40, size.height * 0.135)
        let main = min(80, size.height * 0.27)
        return ZStack(alignment: .bottom) {
            Cloth(width: 236)
            Birds(height: size.height * 0.92, gap: 150)
            VStack(spacing: 4) {
                ForEach(words.indices, id: \.self) { index in
                    Slab(text: words[index].0, height: slab, width: 124, color: colors.face(words[index].1))
                        .offset(x: index % 2 == 0 ? -7 : 7)
                }
                Text("တန်").font(.mon(main * 0.45)).foregroundColor(.primary)
                    .frame(width: 184, height: main)
                    .background(Color.paper, in: TopRounded(radius: 14))
            }
        }
        .frame(width: size.width * 0.5, height: size.height)
        .position(x: size.width * 0.74, y: size.height / 2)
    }
}
