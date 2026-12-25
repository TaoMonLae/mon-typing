import SwiftUI

extension KeyPalette {
    var secondaryInk: Color { tint(0x655b4e, 0xd4c8b8) }

    func heat(_ level: HeatLevel) -> (face: Color, edge: Color, text: Color) {
        switch level {
        case .none: return (.clear, tint(0x8a7e6d, 0x978978), secondaryInk)
        case .low: return (blank, tint(0xd8cebb, 0x181510), ink)
        case .some: return (tint(0xffe6cc, 0x644824), tint(0xe8be92, 0x392917), ink)
        case .more: return (tint(0xffc285, 0x99591f), tint(0xdd9446, 0x573213), tint(0x1e1a16, 0xffffff))
        case .most: return (tint(0xf3954a, 0xf3954a), tint(0xbf6419, 0xbf6419), .ink)
        }
    }
}

struct KeyHeatmap: View {
    let tutor: Tutor
    let report: KeyReport
    let width: CGFloat
    let colors: KeyPalette

    private static let modifiers = [
        "Backspace": "Delete", "Tab": "Tab", "Caps": "Caps", "Return": "Return",
        "ShiftLeft": "Shift", "ShiftRight": "Shift",
    ]

    var body: some View {
        let gap: CGFloat = width < 920 ? 4 : 6
        let inset: CGFloat = width < 920 ? 14 : 20
        let unit = min(70, (width - 2 * inset + gap) / 15)
        let height = max(48, unit - gap)
        VStack(spacing: inset * 0.7) {
            VStack(spacing: gap) {
                ForEach(KeyboardPlan.rows(tutor.course.rows), id: \.self) { row in
                    HStack(spacing: gap) {
                        ForEach(row, id: \.self) { code in
                            key(code, height: height)
                                .frame(width: unit * (KeyboardPlan.weights[code] ?? 1) - gap, height: height)
                        }
                    }
                }
            }
            HStack(spacing: width < 920 ? 14 : 20) {
                ForEach(HeatLevel.allCases, id: \.self) { level in
                    HStack(spacing: 7) {
                        surface(level, radius: 4, swatch: true)
                            .frame(width: 15, height: 15)
                        Text(tutor.control(level.label, stacked: true))
                            .font(tutor.uiFont(tutor.isMon ? 15 : 13))
                            .foregroundColor(colors.secondaryInk)
                    }
                }
            }
        }
        .frame(maxWidth: .infinity)
        .padding(inset)
        .background(colors.tray, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(tutor.control("keyboard"))
    }

    @ViewBuilder private func surface(_ level: HeatLevel, radius: CGFloat, swatch: Bool = false) -> some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        let paint = colors.heat(level)
        if level == .none {
            shape.strokeBorder(paint.edge, style: StrokeStyle(lineWidth: 1.3, dash: [4, 4]))
        } else if swatch {
            shape.fill(paint.face).overlay(
                shape.strokeBorder(colors.outline.opacity(level == .low ? 0.8 : 0), lineWidth: 1))
        } else {
            ZStack {
                shape.fill(paint.edge)
                shape.fill(paint.face).padding(.bottom, 3)
            }
        }
    }

    @ViewBuilder private func key(_ code: String, height: CGFloat) -> some View {
        let radius = min(10, height * 0.17)
        let size = min(12, height * 0.21)
        if let modifier = Self.modifiers[code] {
            let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
            ZStack(alignment: .topLeading) {
                shape.fill(colors.heat(.low).edge)
                shape.fill(colors.quiet).padding(.bottom, 3)
                Text(modifier).font(.system(size: size)).foregroundColor(colors.secondaryInk)
                    .padding(.leading, 8).padding(.top, 5)
            }
            .accessibilityHidden(true)
        } else if let pair = tutor.layout[code] {
            let peak = report.peak(for: pair)
            let level = HeatLevel(percent: peak.percent)
            let flagged = level != .none && level != .low
            let name = KeyHint.name(for: code)
            let detail = keyDetail(pair: pair, name: name)
            ZStack {
                surface(level, radius: radius)
                HStack(alignment: .top, spacing: 1) {
                    Text(name).font(.system(size: size, weight: .medium))
                    Spacer(minLength: 0)
                    if flagged, let percent = peak.percent {
                        Text(tutor.digits("\(percent)%"))
                            .font(tutor.numberFont(size, weight: .semibold))
                            .lineLimit(1).minimumScaleFactor(0.8)
                            .offset(y: tutor.isMon ? -1 : 0)
                    } else if tutor.settings.shiftLetters, let shifted = pair.last, !shifted.isEmpty {
                        Text(shifted).font(.mon(size + 1)).fixedSize()
                    }
                }
                .padding(.horizontal, height < 52 ? 4 : 7)
                .padding(.top, 4)
                .frame(maxHeight: .infinity, alignment: .top)
                HStack(spacing: 3) {
                    if flagged && peak.shifted {
                        Image(systemName: "shift").font(.system(size: size, weight: .semibold))
                    }
                    Text(flagged ? peak.glyph : (pair.first ?? "")).font(.mon(min(27, height * 0.42)))
                }
                .fixedSize().offset(y: height * 0.12)
                if code == "KeyF" || code == "KeyJ" {
                    Capsule().frame(width: 14, height: 1.5).offset(y: height / 2 - 6)
                }
            }
            .foregroundColor(colors.heat(level).text)
            .contentShape(Rectangle())
            .help(detail)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(detail)
        }
    }

    private func keyDetail(pair: [String], name: String) -> String {
        let stats = tutor.progress.keys[tutor.settings.layout]
        return pair.enumerated().compactMap { index, glyph in
            guard !glyph.isEmpty else { return nil }
            let physical = index == 0 ? name : "Shift " + name
            let rate = stats?[glyph]?.missRate.map { tutor.digits("\($0)%") + " " + tutor.t("wrong") }
            return physical + "   " + glyph + "   ·   " + (rate ?? tutor.t("heatNone"))
        }.joined(separator: "\n")
    }
}
