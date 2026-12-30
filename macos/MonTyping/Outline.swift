import SwiftUI

enum Outline {
    private static let sizes: [Character: Int] = ["M": 2, "L": 2, "H": 1, "V": 1, "Q": 4, "C": 6]

    static func path(_ description: String) -> Path {
        var path = Path()
        let scanner = Scanner(string: description)
        scanner.charactersToBeSkipped = CharacterSet(charactersIn: " ,")
        var command: Character = "M"
        while !scanner.isAtEnd {
            if let letters = scanner.scanCharacters(from: .uppercaseLetters) {
                for letter in letters {
                    command = letter
                    if letter == "Z" { path.closeSubpath() }
                }
                continue
            }
            guard let size = sizes[command] else { return path }
            let values = (0..<size).compactMap { _ in scanner.scanDouble().map { CGFloat($0) } }
            guard values.count == size else { return path }
            add(command, values, to: &path)
        }
        return path
    }

    private static func add(_ command: Character, _ values: [CGFloat], to path: inout Path) {
        let points = stride(from: 0, to: values.count - 1, by: 2).map {
            CGPoint(x: values[$0], y: values[$0 + 1])
        }
        let here = path.currentPoint ?? .zero
        switch command {
        case "M": path.move(to: points[0])
        case "L": path.addLine(to: points[0])
        case "H": path.addLine(to: CGPoint(x: values[0], y: here.y))
        case "V": path.addLine(to: CGPoint(x: here.x, y: values[0]))
        case "Q": path.addQuadCurve(to: points[1], control: points[0])
        case "C": path.addCurve(to: points[2], control1: points[0], control2: points[1])
        default: break
        }
    }
}

struct Drawing: Shape {
    let outline: Path
    var x = 0.0
    var y = 0.0
    var scale = 1.0
    let canvas: CGSize

    var animatableData: AnimatablePair<AnimatablePair<Double, Double>, Double> {
        get { AnimatablePair(AnimatablePair(x, y), scale) }
        set {
            x = newValue.first.first
            y = newValue.first.second
            scale = newValue.second
        }
    }

    func path(in rect: CGRect) -> Path {
        let fit = min(rect.width / canvas.width, rect.height / canvas.height)
        let left = rect.midX - fit * canvas.width / 2
        let top = rect.midY - fit * canvas.height / 2
        return outline.applying(
            CGAffineTransform(translationX: left, y: top)
                .scaledBy(x: fit, y: fit)
                .translatedBy(x: x, y: y)
                .scaledBy(x: scale, y: scale))
    }
}
