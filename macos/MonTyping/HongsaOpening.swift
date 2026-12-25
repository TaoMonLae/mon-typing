import AppKit
import SwiftUI

struct HongsaOpening: View {
    let dismiss: () -> Void
    @State private var start: TimeInterval?

    var body: some View {
        TimelineView(.animation) { _ in
            HongsaFrame(elapsed: start.map { ProcessInfo.processInfo.systemUptime - $0 } ?? 0)
        }
        .contentShape(Rectangle())
        .onTapGesture(perform: dismiss)
        .accessibilityHidden(true)
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.willResignActiveNotification)) {
            _ in dismiss()
        }
        .task {
            start = ProcessInfo.processInfo.systemUptime
            try? await Task.sleep(nanoseconds: UInt64(HongsaMotion.duration * 1_000_000_000))
            if !Task.isCancelled { dismiss() }
        }
    }
}

struct HongsaMotion {
    static let duration: TimeInterval = 0.760
    let elapsed: TimeInterval

    var press: Double { smooth(0.040, 0.145) - easeOut(0.145, 0.345) }
    var reveal: Double { easeOut(0.125, 0.450) }
    var caret: Double { smooth(0.060, 0.126) * (1 - smooth(0.445, 0.510)) }
    var opacity: Double { 1 - smooth(0.540, Self.duration) }

    private func fraction(_ start: Double, _ end: Double) -> Double {
        min(1, max(0, (elapsed - start) / (end - start)))
    }

    private func smooth(_ start: Double, _ end: Double) -> Double {
        let t = fraction(start, end)
        return t * t * (3 - 2 * t)
    }

    private func easeOut(_ start: Double, _ end: Double) -> Double {
        let t = 1 - fraction(start, end)
        return 1 - t * t * t
    }
}

struct HongsaFrame: View {
    @Environment(\.colorScheme) private var scheme
    private static let artwork =
        Bundle.main.url(forResource: "hongsa-rail", withExtension: "webp")
        .flatMap { NSImage(contentsOf: $0) } ?? NSApp.applicationIconImage ?? NSImage()
    let elapsed: TimeInterval

    var body: some View {
        let motion = HongsaMotion(elapsed: elapsed)
        let palette = KeyPalette(dark: scheme == .dark)
        GeometryReader { geometry in
            let width = min(geometry.size.width, 1500)
            let side = width * 0.09
            let shape = RoundedRectangle(cornerRadius: width * 0.021)
            VStack(spacing: width * 0.0235) {
                shape.fill(Color(red: 0.694, green: 0.427, blue: 0.016))
                    .frame(width: side, height: side)
                    .shadow(color: .ink.opacity(0.16), radius: side * 0.055, y: side * 0.045)
                    .overlay {
                        Image(nsImage: Self.artwork)
                            .resizable().interpolation(.high)
                            .clipShape(shape)
                            .offset(y: side * (-0.065 + 0.06 * motion.press))
                    }
                Text("Mon Typing")
                    .font(.mon(width * 0.0332))
                    .tracking(-width * 0.001)
                    .foregroundColor(palette.tint(0x201e1a, 0xf5f0e8))
                    .fixedSize()
                    .mask(alignment: .leading) {
                        Rectangle().scaleEffect(x: motion.reveal, y: 1, anchor: .leading)
                    }
                    .frame(height: width * 0.0332)
                    .overlay {
                        GeometryReader { label in
                            Capsule().fill(Color.amber)
                                .frame(width: width * 0.0021, height: width * 0.0295)
                                .offset(x: label.size.width * motion.reveal + width * 0.0018)
                                .opacity(motion.caret)
                        }
                    }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .background(palette.tint(0xfcfaf6, 0x1e1c1a))
        .compositingGroup()
        .opacity(motion.opacity)
    }
}
