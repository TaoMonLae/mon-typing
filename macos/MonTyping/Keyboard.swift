import AppKit
import SwiftUI

enum MacKey {
    private static let codes: [UInt16: String] = [
        0x00: "KeyA", 0x01: "KeyS", 0x02: "KeyD", 0x03: "KeyF",
        0x04: "KeyH", 0x05: "KeyG", 0x06: "KeyZ", 0x07: "KeyX",
        0x08: "KeyC", 0x09: "KeyV", 0x0A: "Backquote", 0x0B: "KeyB",
        0x0C: "KeyQ", 0x0D: "KeyW", 0x0E: "KeyE", 0x0F: "KeyR",
        0x10: "KeyY", 0x11: "KeyT", 0x12: "Digit1", 0x13: "Digit2",
        0x14: "Digit3", 0x15: "Digit4", 0x16: "Digit6", 0x17: "Digit5",
        0x18: "Equal", 0x19: "Digit9", 0x1A: "Digit7", 0x1B: "Minus",
        0x1C: "Digit8", 0x1D: "Digit0", 0x1E: "BracketRight", 0x1F: "KeyO",
        0x20: "KeyU", 0x21: "BracketLeft", 0x22: "KeyI", 0x23: "KeyP",
        0x25: "KeyL", 0x26: "KeyJ", 0x27: "Quote", 0x28: "KeyK",
        0x29: "Semicolon", 0x2A: "Backslash", 0x2B: "Comma", 0x2C: "Slash",
        0x2D: "KeyN", 0x2E: "KeyM", 0x2F: "Period", 0x31: "Space",
        0x32: "Backquote", 0x33: "Backspace", 0x35: "Escape",
    ]

    static func code(_ keyCode: UInt16) -> String? {
        codes[keyCode]
    }
}

struct KeyCapture: NSViewRepresentable {
    let enabled: Bool
    var typing = true
    var quiet = false
    let onPress: (String, Bool) -> Void
    let onShift: (Bool) -> Void
    let onEscape: () -> Void
    var interceptKeyDown: (UInt16) -> Bool = { _ in false }

    func makeNSView(context: Context) -> Listener {
        Listener()
    }

    func updateNSView(_ view: Listener, context: Context) {
        view.capture = enabled ? self : nil
    }

    static func dismantleNSView(_ view: Listener, coordinator: ()) {
        view.stop()
    }

    final class Listener: NSView {
        var capture: KeyCapture?
        private var monitor: Any?

        override func hitTest(_ point: NSPoint) -> NSView? { nil }

        override func viewDidMoveToWindow() {
            super.viewDidMoveToWindow()
            stop()
            guard let window else { return }
            NotificationCenter.default.addObserver(
                self, selector: #selector(releaseShift),
                name: NSWindow.didResignKeyNotification, object: window)
            monitor = NSEvent.addLocalMonitorForEvents(matching: [.keyDown, .flagsChanged]) {
                [weak self] event in
                guard let self, self.handle(event) else { return event }
                return nil
            }
        }

        @objc private func releaseShift() {
            capture?.onShift(false)
        }

        func stop() {
            NotificationCenter.default.removeObserver(
                self, name: NSWindow.didResignKeyNotification, object: nil)
            if let monitor { NSEvent.removeMonitor(monitor) }
            monitor = nil
        }

        private func handle(_ event: NSEvent) -> Bool {
            guard let capture, let window, window.isKeyWindow, event.window === window,
                window.attachedSheet == nil, !isHiddenOrHasHiddenAncestor,
                !(window.firstResponder is NSText), !(window.firstResponder is NSTextField)
            else { return false }
            let flags = event.modifierFlags
            let shifted = flags.contains(.shift)
            if event.type == .flagsChanged {
                guard capture.typing else { return false }
                capture.onShift(shifted)
                return false
            }
            if capture.interceptKeyDown(event.keyCode) { return true }
            guard flags.isDisjoint(with: [.command, .control, .option, .function]),
                let key = MacKey.code(event.keyCode)
            else { return false }
            guard capture.typing || key == "Escape" else { return capture.quiet && key != "Space" }
            if event.isARepeat && key != "Backspace" { return true }
            if key == "Escape" {
                capture.onEscape()
            } else {
                capture.onPress(key, shifted)
            }
            return true
        }
    }
}

struct KeyPalette {
    let dark: Bool

    func tint(_ light: Int, _ night: Int) -> Color {
        let rgb = dark ? night : light
        return Color(
            red: Double(rgb >> 16) / 255, green: Double((rgb >> 8) & 255) / 255,
            blue: Double(rgb & 255) / 255)
    }

    var ink: Color { tint(0x1e1a16, 0xfaf5ea) }
    var tray: Color { tint(0xf1ebde, 0x28221c) }
    var outline: Color { tint(0xa39784, 0x93846f) }
    var muted: Color { tint(0x5b5145, 0xbdb09d) }
    var quiet: Color { tint(0xfaf7f0, 0x443a32) }
    var blank: Color { tint(0xffffff, 0x40372e) }
    var cue: Color { tint(0x1e1a16, 0xf5a81c) }
    var onCue: Color { tint(0xffc24a, 0x1e1a16) }
    var wrong: Color { tint(0xb3302f, 0xff8a80) }
    var onWrong: Color { tint(0xffffff, 0x2b0705) }

    func face(_ finger: String) -> Color {
        switch finger {
        case "LP", "RP": return tint(0xffcad1, 0x7e3d4a)
        case "LR", "RR": return tint(0xffdf9e, 0x6b5324)
        case "LM", "RM": return tint(0xbfe9c9, 0x2f6742)
        case "LI": return tint(0xb9dcff, 0x2f5a87)
        case "RI": return tint(0xd5cbff, 0x54488f)
        case "TH": return blank
        default: return quiet
        }
    }
}

private struct HandGuide: View {
    let side: String
    let active: Set<String>
    let colors: KeyPalette

    var body: some View {
        Canvas { context, size in
            let scale = min(size.width / 178, size.height / 206)
            context.translateBy(x: size.width / 2, y: size.height / 2)
            context.scaleBy(x: side == "L" ? scale : -scale, y: scale)
            context.translateBy(x: -89, y: -103)
            let fingers = [
                ("P", CGPoint(x: 46, y: 118), CGPoint(x: 28, y: 74)),
                ("R", CGPoint(x: 68, y: 106), CGPoint(x: 60, y: 38)),
                ("M", CGPoint(x: 91, y: 104), CGPoint(x: 92, y: 24)),
                ("I", CGPoint(x: 113, y: 110), CGPoint(x: 124, y: 42)),
                ("TH", CGPoint(x: 112, y: 166), CGPoint(x: 158, y: 116)),
            ]
            var palm = Path()
            palm.move(to: CGPoint(x: 54, y: 126))
            palm.addQuadCurve(to: CGPoint(x: 108, y: 126), control: CGPoint(x: 82, y: 112))
            palm.addLine(to: CGPoint(x: 110, y: 164))
            palm.addQuadCurve(to: CGPoint(x: 84, y: 184), control: CGPoint(x: 104, y: 184))
            palm.addQuadCurve(to: CGPoint(x: 56, y: 164), control: CGPoint(x: 62, y: 184))
            palm.closeSubpath()
            for border in [true, false] {
                let style = StrokeStyle(lineWidth: border ? 27 : 24, lineCap: .round, lineJoin: .round)
                for (name, start, end) in fingers {
                    let finger = name == "TH" ? name : side + name
                    let color = active.contains(finger) ? colors.cue : colors.face(finger)
                    var path = Path()
                    path.move(to: start)
                    path.addLine(to: end)
                    context.stroke(path, with: .color(border ? colors.outline : color), style: style)
                }
                context.fill(palm, with: .color(colors.blank))
                context.stroke(palm, with: .color(border ? colors.outline : colors.blank), style: style)
            }
        }
        .accessibilityHidden(true)
    }
}

private struct KeyCap: View {
    let code: String
    let pair: [String]
    let finger: String
    let active: Bool
    let wrong: Bool
    let upper: Bool
    let dimmed: Bool
    let showShift: Bool
    let spaceLabel: String
    let colors: KeyPalette
    let size: CGSize

    private static let names = [
        "ShiftLeft": "⇧ Shift", "ShiftRight": "⇧ Shift", "Tab": "⇥", "Caps": "⇪",
        "Return": "↩", "Backspace": "⌫",
    ]

    private var name: String {
        if code == "Space" { return spaceLabel }
        if let label = Self.names[code] { return label }
        return KeyHint.name(for: code)
    }

    var body: some View {
        let rested = dimmed ? colors.quiet : colors.face(finger)
        let surface = wrong ? colors.wrong : active ? colors.cue : rested
        let foreground = wrong ? colors.onWrong : active ? colors.onCue : dimmed ? colors.muted : colors.ink
        let glyph = (upper ? pair.last : pair.first) ?? ""
        let radius = min(size.height * 0.21, 10)
        let keyShape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        let rise: CGFloat = active || wrong ? 1 : 3
        let isLetter = code != "Space" && !pair.isEmpty
        let large = min(size.width * 0.5, size.height * 0.46, 27)
        ZStack {
            keyShape.fill(surface)
            keyShape.fill(Color.black.opacity(0.17))
            keyShape.fill(surface).padding(.bottom, rise)
            if isLetter {
                Text(name)
                    .font(.system(size: min(13, max(10, size.height * 0.24)), weight: .medium))
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .padding(.leading, 5)
                    .padding(.top, 3)
                if showShift && !upper && !active && !wrong, let shifted = pair.last, !shifted.isEmpty {
                    Text(shifted)
                        .font(.mon(min(14, max(10, size.height * 0.23))))
                        .fixedSize()
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                        .padding(.trailing, 4)
                        .padding(.top, 2)
                }
                Text(glyph)
                    .font(.mon(large))
                    .fixedSize()
                    .offset(y: size.height * 0.10)
                if code == "KeyF" || code == "KeyJ" {
                    Capsule().fill(foreground.opacity(0.6))
                        .frame(width: size.width * 0.28, height: 1.5)
                        .offset(y: size.height * 0.5 - rise - 3)
                }
            } else {
                Text(name)
                    .font(
                        code == "Space"
                            ? .mon(min(16, size.height * 0.37))
                            : .system(size: code.hasPrefix("Shift") ? 13 : 17, weight: .medium)
                    )
                    .offset(y: -rise / 2)
            }
        }
        .foregroundColor(foreground)
        .frame(width: size.width, height: size.height)
        .contentShape(keyShape)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel((isLetter ? name + " " + glyph : code == "Space" ? name : code))
        .accessibilityAddTraits(active ? .isSelected : [])
    }
}

enum KeyboardPlan {
    static let weights: [String: CGFloat] = [
        "Backspace": 2, "Tab": 1.5, "Backslash": 1.5, "Caps": 1.75,
        "Return": 2.25, "ShiftLeft": 2.25, "ShiftRight": 2.75, "Space": 6.25,
    ]

    static func rows(_ rows: [[String]]) -> [[String]] {
        guard rows.count >= 4 else { return rows }
        return [
            rows[0] + ["Backspace"],
            ["Tab"] + rows[1],
            ["Caps"] + rows[2] + ["Return"],
            ["ShiftLeft"] + rows[3] + ["ShiftRight"],
        ]
    }
}

struct KeyboardView: View {
    let rows: [[String]]
    let fingers: [String: String]
    let layout: [String: [String]]
    let wanted: String
    let errorCode: String?
    let shiftDown: Bool
    @Binding var latched: Bool
    let showShift: Bool
    let hands: Bool
    let spaceLabel: String
    var choices: [KeyHint]?
    let onPress: (String, Bool) -> Void

    @Environment(\.colorScheme) private var colorScheme

    private var target: String? {
        guard !wanted.isEmpty else { return nil }
        if wanted == "Backspace" { return wanted }
        return rows.joined().first { layout[$0]?.contains(wanted) == true }
    }

    var body: some View {
        let colors = KeyPalette(dark: colorScheme == .dark)
        let current = target
        let finger = current.flatMap { fingers[$0] } ?? ""
        let needsShift = current.flatMap { layout[$0]?.first }.map { $0 != wanted } ?? false
        let shiftKey = finger.hasPrefix("L") ? "ShiftRight" : "ShiftLeft"
        let activeFingers: Set<String> = needsShift ? [finger, finger.hasPrefix("L") ? "RP" : "LP"] : [finger]
        GeometryReader { box in
            let guide = hands ? min(box.size.width * 0.105, box.size.height * 0.5) : 0
            let margin = hands ? min(20, box.size.width * 0.016) : 0
            let width = max(1, box.size.width - 2 * (guide + margin))
            let gap: CGFloat = width < 720 ? 4 : 6
            let unit = (width + gap) / 15
            let height = max(1, (box.size.height - gap * 4) / 5)
            HStack(spacing: margin) {
                if hands {
                    HandGuide(side: "L", active: activeFingers, colors: colors).frame(width: guide)
                }
                VStack(spacing: gap) {
                    ForEach(KeyboardPlan.rows(rows) + [["Space"]], id: \.self) { row in
                        HStack(spacing: gap) {
                            ForEach(row, id: \.self) { code in
                                let isShift = code.hasPrefix("Shift")
                                let currentKey = code == current
                                let active =
                                    currentKey
                                    || (isShift && (needsShift ? code == shiftKey : (shiftDown || latched)))
                                let dimmed =
                                    code != "Backspace"
                                    && choices?.contains {
                                        $0.code == code || (isShift && $0.shifted)
                                    } == false
                                let usesShift = isShift && choices?.contains(where: \.shifted) == true
                                let upper = shiftDown || latched || (currentKey && needsShift)
                                let face = KeyCap(
                                    code: code, pair: layout[code] ?? [],
                                    finger: usesShift ? "LP" : fingers[code] ?? "",
                                    active: active, wrong: errorCode == code, upper: upper, dimmed: dimmed,
                                    showShift: showShift, spaceLabel: spaceLabel, colors: colors,
                                    size: CGSize(
                                        width: max(1, unit * (KeyboardPlan.weights[code] ?? 1) - gap),
                                        height: height))
                                if layout[code] != nil || isShift || code == "Backspace" {
                                    Button {
                                        if isShift {
                                            latched.toggle()
                                        } else {
                                            onPress(code, latched || shiftDown)
                                        }
                                    } label: {
                                        face
                                    }
                                    .buttonStyle(.plain)
                                    .focusable(false)
                                } else {
                                    face.accessibilityHidden(true)
                                }
                            }
                        }
                    }
                }
                .frame(width: width)
                if hands {
                    HandGuide(side: "R", active: activeFingers, colors: colors).frame(width: guide)
                }
            }
            .frame(width: box.size.width, height: box.size.height)
        }
        .padding(12)
        .background(colors.tray, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .transaction { $0.animation = nil }
    }
}
