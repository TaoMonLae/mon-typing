import SwiftUI

extension Artwork {
    private static var images = [String: NSImage]()

    static func image(_ name: String) -> NSImage {
        if let image = images[name] { return image }
        let file = Bundle.main.url(forResource: name, withExtension: "webp")
        let image = file.flatMap { NSImage(contentsOf: $0) } ?? NSImage()
        images[name] = image
        return image
    }
}

extension Text {
    init(whole text: String, isNarrow: Bool = false) {
        self.init(verbatim: MonText.whole(text, isNarrow: isNarrow))
    }
}

extension Animation {
    static func settle(_ duration: Double) -> Animation {
        .timingCurve(0.22, 1, 0.36, 1, duration: duration)
    }
}

struct StageLook {
    let ink: Color
    let soft: Color
    let base: Color
    let panel: Color
    let well: Color
    let chosen: Color
    let onChosen: Color
    let button: Color
    let backdrop: String?

    init(_ kind: GameKind, dark: Bool) {
        let colors = KeyPalette(dark: dark)
        let ink = Color.ink
        switch kind {
        case .balloons:
            self.ink = colors.tint(0x1e1a16, 0xfdf3de)
            soft = colors.tint(0x37312a, 0xd9d4e4)
            base = colors.tint(0xa9ccd9, 0x142441)
            panel = colors.tint(0xffffff, 0x101a34).opacity(0.86)
            well = colors.tint(0xffffff, 0x101a34).opacity(dark ? 0.7 : 0.55)
            chosen = colors.tint(0xffffff, 0xfdf3de)
            onChosen = ink
            button = colors.tint(0xffffff, 0x2c3c5e)
            backdrop = dark ? "game-sky-dark" : "game-sky"
        case .stack:
            self.ink = colors.tint(0xfff3dc, 0xfff3dc)
            soft = colors.tint(0xf6cdb0, 0xf6cdb0)
            base = colors.tint(0x9c1d33, 0x4b111f)
            panel = .clear
            well = dark ? .white.opacity(0.1) : .black.opacity(0.3)
            chosen = colors.tint(0xfff3dc, 0xfff3dc)
            onChosen = ink
            button = colors.tint(0xfff3dc, 0xfff3dc).opacity(0.16)
            backdrop = nil
        case .build:
            self.ink = colors.tint(0xf7f0df, 0xf7f0df)
            soft = colors.tint(0xc9d3bf, 0xc9d3bf)
            base = colors.tint(0x14392b, 0x091a17)
            panel = colors.tint(0x091b14, 0x091b14).opacity(0.84)
            well = colors.tint(0xf7f0df, 0xf7f0df).opacity(0.12)
            chosen = colors.tint(0xf7f0df, 0xf7f0df)
            onChosen = ink
            button = colors.tint(0xf7f0df, 0xf7f0df).opacity(0.16)
            backdrop = dark ? "game-garden-dark" : "game-garden"
        }
    }
}

struct StageBackdrop: View {
    let look: StageLook
    var anchor = UnitPoint.bottom
    var zoom: CGFloat = 1

    var body: some View {
        GeometryReader { box in
            ZStack(alignment: .topLeading) {
                look.base
                if let backdrop = look.backdrop {
                    let image = Artwork.image(backdrop)
                    let scale = max(
                        box.size.width * zoom / image.size.width, box.size.height / image.size.height)
                    let (width, height) = (image.size.width * scale, image.size.height * scale)
                    Image(nsImage: image).resizable().frame(width: width, height: height)
                        .offset(
                            x: (box.size.width - width) * anchor.x, y: (box.size.height - height) * anchor.y)
                }
            }
            .frame(width: box.size.width, height: box.size.height, alignment: .topLeading).clipped()
        }
        .accessibilityHidden(true)
    }
}

struct Cloth: View {
    let width: CGFloat
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let tile = max(380, width)
        Color.clear.overlay(alignment: .top) {
            Image(nsImage: Artwork.image(scheme == .dark ? "game-cloth-dark" : "game-cloth"))
                .resizable().frame(width: tile, height: tile * 1_003 / 760)
        }
        .frame(width: width).clipped()
        .accessibilityHidden(true)
    }
}

struct StageButtonStyle: ButtonStyle {
    let look: StageLook
    var primary = false

    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.mon(16))
            .foregroundColor(primary ? .ink : look.ink)
            .multilineTextAlignment(.center)
            .padding(.vertical, 6).padding(.horizontal, 18)
            .frame(maxWidth: .infinity, minHeight: 46)
            .background(primary ? Color.amber : look.button, in: RoundedRectangle(cornerRadius: 12))
            .contentShape(RoundedRectangle(cornerRadius: 12))
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

struct LevelPicker: View {
    @ObservedObject var tutor: Tutor
    let game: Game
    let look: StageLook
    var stacked = false
    var isTight = false

    var body: some View {
        let levels = tutor.course.games.levels(game.kind)
        Group {
            if stacked {
                VStack(spacing: 2) { choices(levels) }
            } else {
                HStack(spacing: 2) { choices(levels) }
            }
        }
        .padding(3)
        .background(look.well, in: RoundedRectangle(cornerRadius: 11))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(tutor.control("game.level"))
    }

    private func choices(_ levels: [String]) -> some View {
        ForEach(levels, id: \.self) { level in
            let chosen = level == game.level
            Button {
                tutor.chooseLevel(level, for: game.kind)
            } label: {
                Text(tutor.levelName(game.kind, level)).font(.mon(isTight ? 13 : 15)).lineLimit(1)
                    .minimumScaleFactor(0.75)
                    .padding(.horizontal, isTight ? 7 : 12)
                    .frame(
                        maxWidth: stacked ? .infinity : nil, minHeight: isTight ? 30 : 34, alignment: .leading
                    )
                    .foregroundColor(chosen ? look.onChosen : look.ink)
                    .background(chosen ? look.chosen : .clear, in: RoundedRectangle(cornerRadius: 9))
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(chosen ? .isSelected : [])
        }
    }
}

struct GameIntro: View {
    @ObservedObject var tutor: Tutor
    let game: Game
    let look: StageLook
    var stacked = false
    var isTight = false
    var showsBest = true
    var size: CGFloat = 19

    var body: some View {
        let best = tutor.bestScore(game.kind, game.level)
        VStack(alignment: stacked ? .leading : .center, spacing: isTight ? 6 : 10) {
            Text(
                whole: game.isRound
                    ? tutor.both("game.roundHow", game.secondsLeft)
                    : tutor.both("game." + game.kind.rawValue + "How"),
                isNarrow: stacked
            )
            .font(.mon(tutor.bilingual ? size - 3 : size))
            .multilineTextAlignment(stacked ? .leading : .center)
            .minimumScaleFactor(0.7)
            if game.isRound {
                Text(whole: tutor.both("game.roundNote")).font(.mon(15)).foregroundColor(look.soft)
                    .multilineTextAlignment(.center)
            } else {
                LevelPicker(tutor: tutor, game: game, look: look, stacked: stacked, isTight: isTight)
                    .layoutPriority(1)
                if showsBest {
                    Text(best > 0 ? tutor.t("game.levelBest", best) : tutor.t("game.notPlayed"))
                        .font(.mon(14)).foregroundColor(look.soft).lineLimit(1)
                }
            }
        }
        .foregroundColor(look.ink)
    }
}

struct MarkedWord: View {
    let glyphs: [Glyph]
    let position: Int
    let size: CGFloat
    let typed: Color
    let ink: Color
    let mark: Color
    let onMark: Color

    var body: some View {
        let cluster = MonText.cluster(in: glyphs, at: position)
        HStack(spacing: 0) {
            if cluster.lowerBound > 0 {
                Text(MonText.string(glyphs[..<cluster.lowerBound])).foregroundColor(typed)
            }
            Text(MonText.string(glyphs[cluster])).foregroundColor(onMark)
                .padding(.horizontal, size * 0.16)
                .background(mark, in: RoundedRectangle(cornerRadius: size * 0.28))
            if cluster.upperBound < glyphs.count {
                Text(MonText.string(glyphs[cluster.upperBound...])).foregroundColor(ink)
            }
        }
        .font(.mon(size)).fixedSize()
    }
}
