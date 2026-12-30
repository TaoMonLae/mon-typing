import SwiftUI

struct StackPlan {
    let stage: CGSize
    static let gap: CGFloat = 3

    private func share(_ part: CGFloat, _ least: CGFloat, _ most: CGFloat) -> CGFloat {
        min(most, max(least, stage.height * part))
    }

    var limit: CGFloat { share(0.06, 24, 34) }
    var main: CGFloat { share(0.206, 58, 150) }
    var slab: CGFloat { share(0.067, 18, 56) }
    var pile: CGFloat { limit + CGFloat(Game.mostWaiting) * (slab + Self.gap) + main + 4 }
    var cloth: CGFloat { min(share(0.56, 380, 460), max(300, stage.width * 0.38)) }
    var bird: CGFloat {
        let side = max(130, (stage.width - cloth) / 2 - 76)
        return min(pile - 30, stage.height * 0.94, 600, side * 1.54)
    }
    var introBottom: CGFloat { main + 3 * (slab + Self.gap) + 8 }
    var introHeight: CGFloat { pile - limit - introBottom - 6 }
}

struct Slab: View {
    let text: String
    let height: CGFloat
    let width: CGFloat
    let color: Color

    static func shift(_ text: String) -> CGFloat {
        CGFloat(Int(text.unicodeScalars.reduce(0) { $0 + $1.value } % 5) - 2)
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 8)
        Text(text).font(.mon(height * 0.58)).foregroundColor(.primary).fixedSize()
            .padding(.horizontal, 20)
            .frame(minWidth: width).frame(height: height)
            .background {
                ZStack {
                    shape.fill(color)
                    shape.fill(.black.opacity(0.17))
                    shape.fill(color).padding(.bottom, min(4, height * 0.14))
                }
            }
    }
}

struct PileWord: View {
    let glyphs: [Glyph]
    let position: Int
    let isWrong: Bool
    let height: CGFloat
    let width: CGFloat

    var body: some View {
        let isLong = glyphs.count > 6
        let slip = BalloonArt.slip
        MarkedWord(
            glyphs: glyphs, position: position, size: height * (isLong ? 0.37 : 0.45),
            typed: .accentInk, ink: .primary,
            mark: isWrong ? slip : Color(red: 1, green: 0.85, blue: 0.52),
            onMark: isWrong ? .white : .ink
        )
        .frame(minWidth: width).frame(height: height)
        .background(Color.paper, in: TopRounded(radius: 14))
        .overlay(TopRounded(radius: 14).stroke(slip, lineWidth: isWrong ? 3 : 0))
    }
}

struct TopRounded: Shape {
    let radius: CGFloat

    func path(in rect: CGRect) -> Path {
        Path { path in
            path.move(to: CGPoint(x: rect.minX, y: rect.maxY))
            path.addArc(
                tangent1End: CGPoint(x: rect.minX, y: rect.minY),
                tangent2End: CGPoint(x: rect.maxX, y: rect.minY), radius: radius)
            path.addArc(
                tangent1End: CGPoint(x: rect.maxX, y: rect.minY),
                tangent2End: CGPoint(x: rect.maxX, y: rect.maxY), radius: radius)
            path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
            path.closeSubpath()
        }
    }
}

struct Birds: View {
    let height: CGFloat
    let gap: CGFloat

    var body: some View {
        HStack(alignment: .bottom, spacing: gap) {
            bird("hongsa-left")
            bird("hongsa-right")
        }
        .offset(y: 6).accessibilityHidden(true)
    }

    private func bird(_ name: String) -> some View {
        Image(nsImage: Artwork.image(name)).resizable()
            .frame(width: height * 531 / 820, height: height)
    }
}

struct StackField: View {
    @ObservedObject var tutor: Tutor
    let game: Game
    let isCalm: Bool
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let colors = KeyPalette(dark: scheme == .dark)
        GeometryReader { box in
            let plan = StackPlan(stage: box.size)
            ZStack(alignment: .bottom) {
                Cloth(width: plan.cloth)
                Birds(height: plan.bird, gap: plan.cloth - (game.phase == .ready ? 14 : 68))
                    .animation(isCalm ? nil : .settle(0.5), value: game.phase)
                VStack(spacing: StackPlan.gap) {
                    ForEach(game.words.dropFirst().reversed(), id: \.self) { word in
                        Slab(
                            text: word, height: plan.slab,
                            width: 74 + CGFloat(word.unicodeScalars.count) * plan.slab * 0.39,
                            color: color(of: word, colors)
                        )
                        .offset(x: Slab.shift(word) * 6)
                        .transition(
                            .asymmetric(
                                insertion: .offset(y: -90).combined(with: .opacity), removal: .identity))
                    }
                    PileWord(
                        glyphs: game.glyphs, position: game.position, isWrong: game.wrong != nil,
                        height: plan.main, width: plan.cloth - 40)
                }
                .animation(isCalm ? nil : .settle(0.3), value: game.words)
                limitLine(plan, colors)
            }
            .frame(width: box.size.width, height: box.size.height).clipped()
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(game.words.joined(separator: ", "))
    }

    private func color(of word: String, _ colors: KeyPalette) -> Color {
        let first = word.unicodeScalars.first.map { String($0) } ?? ""
        return colors.face(KeyHint(glyph: first, map: tutor.layout, course: tutor.course).finger)
    }

    private func limitLine(_ plan: StackPlan, _ colors: KeyPalette) -> some View {
        let room = game.roomLeft
        let warns = game.isPlaying && room <= Game.warnRoom
        let cream = colors.tint(0xfff3dc, 0xfff3dc)
        let label =
            !game.isPlaying
            ? tutor.control("game.pileLimit")
            : room == 0 ? tutor.control("game.pileNoRoom") : tutor.both("game.pileRoom", room)
        return Text(label.replacingOccurrences(of: "\n", with: "  ·  "))
            .font(.mon(14)).lineLimit(1).minimumScaleFactor(0.7)
            .padding(.horizontal, 8)
            .foregroundColor(warns ? BalloonArt.slip : cream)
            .frame(width: plan.cloth, height: plan.limit)
            .background(warns ? cream : .clear)
            .overlay(alignment: .bottom) {
                Rectangle().fill(warns ? cream : colors.tint(0xf5a81c, 0xc98a1b)).frame(height: 3)
            }
            .offset(y: plan.limit - plan.pile)
    }
}
