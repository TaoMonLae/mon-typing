import SwiftUI

struct BalloonArt {
    static let ink = Color(red: 0.18, green: 0.07, blue: 0.118)
    static let slip = Color(red: 0.655, green: 0.2, blue: 0.212)
    private static let pieces: [String: Int] = [
        "little": 0xf78ca0, "ring": 0xffbe45, "middle": 0x86d197,
        "left-index": 0x6fb1f2, "right-index": 0xb3a0f5,
    ]
    let name: String

    init(_ text: String, tutor: Tutor) {
        let first = text.unicodeScalars.first.map { String($0) } ?? ""
        let finger = KeyHint(glyph: first, map: tutor.layout, course: tutor.course).finger
        switch finger.last {
        case "P": name = "little"
        case "R": name = "ring"
        case "M": name = "middle"
        default: name = finger == "LI" ? "left-index" : "right-index"
        }
    }

    var image: NSImage { Artwork.image("balloon-" + name) }
    var piece: Color {
        let color = Self.pieces[name] ?? 0
        return KeyPalette(dark: false).tint(color, color)
    }

    static func letterSize(_ text: String) -> CGFloat {
        switch MonText.width(of: text) {
        case ...1: return text.unicodeScalars.count > 1 ? 0.42 : 0.48
        case 2: return 0.33
        default: return 0.25
        }
    }
}

struct BalloonView: View {
    private static let string = Outline.path("M30 0C22 12 38 20 30 32 26 38 32 43 30 48")
    let art: BalloonArt
    let text: String
    let size: CGFloat
    var marked: Int?
    var isWrong = false
    var hasString = true

    var body: some View {
        let glyphs = Array(text.unicodeScalars)
        let letter = size * BalloonArt.letterSize(text)
        ZStack(alignment: .top) {
            if hasString {
                Drawing(outline: Self.string, canvas: CGSize(width: 60, height: 50))
                    .stroke(BalloonArt.ink, style: StrokeStyle(lineWidth: size * 0.017, lineCap: .round))
                    .frame(width: size, height: size * 0.532)
                    .offset(y: size * 1.368)
            }
            Image(nsImage: art.image).resizable().frame(width: size, height: size * 360 / 260)
            Group {
                if let marked {
                    MarkedWord(
                        glyphs: glyphs, position: marked, size: letter,
                        typed: Color(red: 0.33, green: 0.15, blue: 0), ink: .ink,
                        mark: isWrong ? BalloonArt.slip : .ink,
                        onMark: isWrong ? .white : .gold)
                } else {
                    Text(text).font(.mon(letter)).foregroundColor(.ink).fixedSize()
                }
            }
            .frame(width: size, height: size * 1.2)
        }
        .frame(width: size, height: size * (hasString ? 1.9 : 1.385), alignment: .top)
    }
}

struct BalloonField: View {
    @ObservedObject var tutor: Tutor
    @ObservedObject var play: GamePlay
    let isCalm: Bool
    private static let calmStep = 0.07
    private static let swayTime = 3_400.0
    private static let bobTime = 1_500.0
    private static let shard = Outline.path("M-9 -3C-5 -10 5 -11 9 -5C6 -4 4 0 6 5C0 3 -6 4 -9 -3Z")
    private static let shards: [(turn: Double, reach: Double, size: Double)] = [
        (4, 50, 1.5), (38, 34, 1), (71, 56, 1.25), (108, 38, 1.6), (140, 54, 0.9), (172, 44, 1.35),
        (209, 58, 1.1), (243, 36, 1.45), (276, 52, 1), (309, 42, 1.6), (338, 60, 0.85),
    ]

    var body: some View {
        GeometryReader { box in
            let size = balloonSize(box.size)
            let target = play.game.target
            ZStack(alignment: .topLeading) {
                flyer(box.size, size)
                ForEach(play.game.flying) { balloon in
                    let isTarget = balloon.id == target?.id
                    let position = balloon.id == play.game.locked ? play.game.position : 0
                    BalloonView(
                        art: BalloonArt(balloon.text, tutor: tutor), text: balloon.text, size: size,
                        marked: isTarget ? position : nil, isWrong: play.game.wrong != nil
                    )
                    .rotationEffect(.degrees(sway(balloon)), anchor: .top)
                    .position(
                        x: box.size.width * balloon.x / 100,
                        y: top(balloon.height, box.size, size) + size * 0.95)
                }
                ForEach(play.bursts) { burst in
                    if !isCalm {
                        shards(burst, size).position(
                            x: box.size.width * burst.balloon.x / 100,
                            y: top(burst.balloon.height, box.size, size) + size * 0.6)
                    }
                }
            }
            .frame(width: box.size.width, height: box.size.height).clipped()
        }
        .accessibilityHidden(true)
    }

    private func balloonSize(_ stage: CGSize) -> CGFloat {
        let (least, share, most): (CGFloat, CGFloat, CGFloat)
        switch play.game.level {
        case "alphabet": (least, share, most) = (60, 0.19, 128)
        case "vowels": (least, share, most) = (64, 0.2, 134)
        default: (least, share, most) = (78, 0.23, 150)
        }
        return min(most, max(least, stage.height * share))
    }

    private func top(_ height: Double, _ stage: CGSize, _ size: CGFloat) -> CGFloat {
        let steps = (height / Self.calmStep).rounded(.down)
        let risen = isCalm ? steps * Self.calmStep : height
        return stage.height - risen * (stage.height + size * 0.7)
    }

    private func sway(_ balloon: Game.Balloon) -> Double {
        guard !isCalm else { return 0 }
        let phase = (balloon.x * 37).truncatingRemainder(dividingBy: 34) * 100
        return 2.6 * sin(.pi * (play.clock + phase) / Self.swayTime)
    }

    private func flyer(_ stage: CGSize, _ size: CGFloat) -> some View {
        let width = min(200, max(110, stage.height * 0.34))
        let height = width * 333 / 560
        let flight = play.flight
        let beside = (width / 2 + size * 0.3) * (flight.facesRight ? -1 : 1)
        let bob = isCalm ? 0 : 4.5 * sin(.pi * play.clock / Self.bobTime)
        return Image(nsImage: Artwork.image("hongsa-flying")).resizable()
            .frame(width: width, height: height)
            .scaleEffect(x: flight.facesRight ? 1 : -1)
            .animation(nil, value: flight)
            .offset(y: bob)
            .position(
                x: stage.width * flight.x / 100 + beside,
                y: top(flight.height, stage, size) + size * 0.6 - height * 0.16)
            .animation(isCalm ? nil : .settle(0.34), value: flight)
    }

    private func shards(_ burst: GamePlay.Burst, _ size: CGFloat) -> some View {
        let progress = min(1, max(0, (play.clock - burst.start) / GamePlay.Burst.length))
        let flown = 1 - pow(1 - progress, 4)
        let color = BalloonArt(burst.balloon.text, tutor: tutor).piece
        return Canvas { context, box in
            context.translateBy(x: box.width / 2, y: box.height / 2)
            context.scaleBy(x: size / 100, y: size / 100)
            context.opacity = progress < 0.55 ? 1 : (1 - progress) / 0.45
            for shard in Self.shards {
                var piece = context
                let scale = shard.size * (1 - 0.2 * flown)
                piece.rotate(by: .degrees(shard.turn))
                piece.translateBy(x: 0, y: -14 - (shard.reach * 1.2 - 14) * flown)
                piece.rotate(by: .degrees(70 * flown))
                piece.scaleBy(x: scale, y: scale)
                piece.fill(Self.shard, with: .color(color))
                piece.stroke(Self.shard, with: .color(BalloonArt.ink), lineWidth: 1.5)
            }
        }
        .frame(width: size * 2, height: size * 2)
    }
}
