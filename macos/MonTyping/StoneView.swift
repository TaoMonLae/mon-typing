import SwiftUI

struct Shake: GeometryEffect {
    var amount: CGFloat
    let strength: CGFloat

    var animatableData: CGFloat {
        get { amount }
        set { amount = newValue }
    }

    func effectValue(size: CGSize) -> ProjectionTransform {
        let turn = amount - amount.rounded(.down)
        return ProjectionTransform(
            CGAffineTransform(translationX: -strength * sin(turn * 3 * .pi) * (1 - turn / 2), y: 0))
    }
}

struct StoneView: View {
    private static let slab = CGSize(width: 760, height: 327)
    private static let chip = CGSize(width: 84, height: 94)
    private static let baseline = 205.0
    private static let row = 389.0
    private static let pitch = 92.0
    private static let looseScale = 0.6
    private static let cream = Color(red: 0.949, green: 0.906, blue: 0.812)
    private static let blush = Color(red: 1, green: 0.612, blue: 0.561)
    private static let stone = Color(red: 0.173, green: 0.161, blue: 0.153)
    private static let rim = Color(red: 0.482, green: 0.439, blue: 0.384)
    private static let carving = Color(red: 0.592, green: 0.549, blue: 0.482)
    private static var outlines = [Int: Path]()

    private struct Laid: Identifiable {
        let id: Int
        let part: GameData.Part
        let shape: GameData.Shape
        let start: Int
        let middle: Double
    }

    let data: GameData
    let text: String
    let order: [Int]
    let position: Int
    var next: Int?
    var slip: Int?
    var shakes = 0
    var isCalm = false

    var body: some View {
        let canvas = CGSize(width: Self.slab.width, height: 436)
        GeometryReader { box in
            let fit = min(box.size.width / canvas.width, box.size.height / canvas.height)
            let word = data.words[text]
            let laid = word.map(lay) ?? []
            let left = Self.slab.width / 2 - (word?.middle ?? 0)
            ZStack(alignment: .topLeading) {
                Image(nsImage: Artwork.image("game-stone")).resizable()
                    .frame(width: Self.slab.width * fit, height: Self.slab.height * fit)
                ForEach(laid) { item in
                    Drawing(
                        outline: outline(item.part.shape), x: left + item.part.x,
                        y: Self.baseline + item.part.y, canvas: canvas
                    ).fill(Self.carving)
                }
                ForEach(laid) { item in part(item, left: left, fit: fit, canvas: canvas) }
            }
            .frame(width: canvas.width * fit, height: canvas.height * fit)
            .frame(width: box.size.width, height: box.size.height)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(text)
    }

    private func outline(_ shape: Int) -> Path {
        if let path = Self.outlines[shape] { return path }
        let path = Outline.path(data.shapes[shape].outline)
        Self.outlines[shape] = path
        return path
    }

    private func lay(_ word: GameData.Word) -> [Laid] {
        var start = 0
        let centre = Double(word.parts.count - 1) / 2
        return word.parts.enumerated().map { index, part in
            defer { start += part.keys }
            let spot = order.indices.contains(index) ? Double(order[index]) : Double(index)
            return Laid(
                id: index, part: part, shape: data.shapes[part.shape], start: start,
                middle: Self.slab.width / 2 + (spot - centre) * Self.pitch)
        }
    }

    private func part(_ item: Laid, left: Double, fit: CGFloat, canvas: CGSize) -> some View {
        let box = item.shape.box
        let placed = position >= item.start + item.part.keys
        let lifted = !placed && (position > item.start || item.id == next)
        let slipped = item.id == slip
        let edge = slipped ? Self.blush : lifted ? Color.gold : Self.rim
        let chip = RoundedRectangle(cornerRadius: 14 * fit)
        let raise = lifted ? -8 * fit : 0
        return ZStack {
            chip.fill(placed ? Color.black.opacity(0.3) : Self.stone)
                .overlay(
                    chip.strokeBorder(
                        placed ? Self.cream.opacity(0.12) : edge,
                        lineWidth: (slipped || lifted ? 3.5 : 2) * fit)
                )
                .frame(width: Self.chip.width * fit, height: Self.chip.height * fit)
                .position(x: item.middle * fit, y: Self.row * fit + raise)
            Drawing(
                outline: outline(item.part.shape),
                x: placed ? left + item.part.x : item.middle - Self.looseScale * (box[0] + box[2]) / 2,
                y: placed
                    ? Self.baseline + item.part.y : Self.row - Self.looseScale * (box[1] + box[3]) / 2,
                scale: placed ? 1 : Self.looseScale, canvas: canvas
            )
            .fill(placed || lifted ? Color.gold : Self.cream)
            .offset(y: raise)
        }
        .modifier(Shake(amount: CGFloat(shakes), strength: slipped ? 7 : 0))
        .animation(isCalm ? nil : .linear(duration: 0.32), value: shakes)
        .animation(isCalm ? nil : .settle(0.4), value: placed)
        .animation(isCalm ? nil : .settle(0.2), value: lifted)
    }
}
