import SwiftUI

struct KeysView: View {
    @ObservedObject var tutor: Tutor
    @Environment(\.colorScheme) private var scheme
    @State private var showOlder = false

    private var colors: KeyPalette { KeyPalette(dark: scheme == .dark) }
    private var stats: [String: Progress.KeyStat] { tutor.progress.keys[tutor.settings.layout] ?? [:] }

    var body: some View {
        let report = KeyReport(stats: stats, layout: tutor.layout, course: tutor.course)
        GeometryReader { bounds in
            let compact = bounds.size.width < 960 || bounds.size.height < 680
            let inset: CGFloat = compact ? 22 : 34
            let width = min(1140, bounds.size.width - inset * 2)
            let gap: CGFloat = compact ? 28 : 48
            let column = (width - gap) / 2
            let hasHistory = !tutor.progress.history.isEmpty
            ScrollView {
                VStack(alignment: .leading, spacing: compact ? 16 : 22) {
                    summary(report, compact: compact)
                    KeyHeatmap(tutor: tutor, report: report, width: width, colors: colors)
                    if !hasHistory && report.weak.isEmpty {
                        letters(report, columns: 12)
                    } else {
                        HStack(alignment: .top, spacing: gap) {
                            if !report.weak.isEmpty {
                                mistakes(report, width: column)
                                    .frame(width: column)
                            }
                            if report.weak.isEmpty || !hasHistory {
                                letters(report, columns: 7)
                                    .frame(width: column)
                            }
                            if hasHistory {
                                recent(width: column)
                                    .frame(width: column)
                            }
                        }
                    }
                    if !report.weak.isEmpty && hasHistory {
                        Divider()
                        DisclosureGroup {
                            letters(report, columns: 12, showTitle: false)
                                .padding(.top, 8)
                        } label: {
                            Text(mastery(report)).font(tutor.uiFont(15, weight: .medium))
                        }
                        .accentColor(.accentInk)
                    }
                }
                .frame(width: width)
                .padding(.vertical, inset)
                .frame(maxWidth: .infinity)
            }
        }
    }

    private func summary(_ report: KeyReport, compact: Bool) -> some View {
        let drill = !report.weak.isEmpty
        return HStack(spacing: 20) {
            VStack(alignment: .leading, spacing: 4) {
                Text(tutor.control(report.heading, stacked: true))
                    .font(tutor.uiFont(compact || tutor.bilingual ? 21 : 26, weight: .semibold))
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.isHeader)
                Text(tutor.t(report.hasData ? "heatNote" : "noKeyData"))
                    .font(tutor.uiFont(tutor.isMon ? 16 : 14))
                    .foregroundColor(colors.secondaryInk)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            Button(tutor.control(drill ? "practiseThese" : "practice", stacked: true)) {
                if drill {
                    tutor.practice(report.drill(in: tutor.course))
                } else {
                    tutor.navigate(.practice)
                }
            }
            .buttonStyle(ActionStyle())
            .fixedSize()
            .keyboardShortcut(.defaultAction)
        }
    }

    private func header(_ key: String) -> some View {
        Text(tutor.control(key, stacked: true))
            .font(tutor.uiFont(tutor.isMon ? 15 : 13, weight: .medium))
            .foregroundColor(colors.secondaryInk)
            .fixedSize(horizontal: false, vertical: true)
    }

    private func physicalKey(_ glyph: String) -> String {
        let hint = KeyHint(glyph: glyph, map: tutor.layout, course: tutor.course)
        guard !hint.code.isEmpty else { return "" }
        return (hint.shifted ? "Shift " : "") + hint.name
    }

    private func mistakes(_ report: KeyReport, width: CGFloat) -> some View {
        let letterWidth = width * 0.17
        let keyWidth = width * 0.23
        let rateWidth = width * 0.2
        return VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 0) {
                header("letter").frame(width: letterWidth, alignment: .leading)
                header("key").frame(width: keyWidth, alignment: .leading)
                header("wrong").frame(width: rateWidth, alignment: .leading)
                header("usuallyTyped")
            }
            .padding(.bottom, 10)
            ForEach(report.weak, id: \.glyph) { item in
                Divider()
                HStack(spacing: 0) {
                    Text(item.glyph).font(.mon(21)).frame(width: letterWidth, alignment: .leading)
                    Text(physicalKey(item.glyph)).font(.system(size: 14, weight: .medium))
                        .frame(width: keyWidth, alignment: .leading)
                    Text(tutor.digits("\(item.percent)%"))
                        .font(tutor.numberFont(tutor.isMon ? 16 : 14, weight: .medium))
                        .frame(width: rateWidth, alignment: .leading)
                    if let typed = item.typed {
                        if typed == " " {
                            Text(tutor.control("space")).font(tutor.uiFont(14))
                        } else {
                            Text(typed).font(.mon(21)).fixedSize()
                            Text(physicalKey(typed)).font(.system(size: 13))
                                .foregroundColor(colors.secondaryInk).padding(.leading, 12)
                        }
                    } else {
                        Text("—").foregroundColor(colors.secondaryInk)
                    }
                }
                .frame(minHeight: rowHeight(width))
                .accessibilityElement(children: .combine)
            }
        }
    }

    private func rowHeight(_ width: CGFloat) -> CGFloat {
        width < 460 ? 42 : 48
    }

    private func recent(width: CGFloat) -> some View {
        let results = tutor.progress.history.suffix(25).reversed()
        let count = showOlder ? results.count : min(results.count, 5)
        let speedWidth: CGFloat = width < 460 ? 48 : 60
        let accuracyWidth: CGFloat = width < 460 ? 72 : 86
        return VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 0) {
                header("recentLessons")
                Spacer(minLength: 0)
                Text("WPM").font(.system(size: 13, weight: .medium)).foregroundColor(colors.secondaryInk)
                    .frame(width: speedWidth, alignment: .trailing)
                header("accuracy").multilineTextAlignment(.trailing).frame(
                    width: accuracyWidth, alignment: .trailing)
            }
            .padding(.bottom, 10)
            ForEach(Array(results.prefix(count).enumerated()), id: \.offset) { _, result in
                Divider()
                HStack(spacing: 0) {
                    let title = tutor.lessonName(result.lesson)
                    Text(title).font(.mon(16)).lineLimit(2)
                        .help(title)
                        .padding(.trailing, 10)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    if let date = result.date {
                        Text(shortDate(date)).foregroundColor(colors.secondaryInk)
                            .fixedSize().help(tutor.digits(date.formatted(date: .numeric, time: .shortened)))
                    } else {
                        Text("—").foregroundColor(colors.secondaryInk)
                    }
                    Text(tutor.digits(String(result.wpm))).frame(width: speedWidth, alignment: .trailing)
                    Text(tutor.digits("\(result.accuracy)%")).frame(width: accuracyWidth, alignment: .trailing)
                }
                .font(tutor.numberFont(tutor.isMon ? 16 : 14))
                .frame(minHeight: rowHeight(width))
                .accessibilityElement(children: .combine)
            }
            if results.count > 5 {
                Button {
                    showOlder.toggle()
                } label: {
                    HStack {
                        Text(tutor.control("recentLessons"))
                        Text(tutor.digits("\(count) / \(results.count)"))
                        Image(systemName: showOlder ? "chevron.up" : "chevron.down")
                    }
                    .font(tutor.uiFont(13, weight: .medium))
                    .foregroundColor(.accentInk)
                    .padding(.vertical, 8)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func shortDate(_ date: Date) -> String {
        if tutor.isMon {
            let calendar = Calendar.current
            return tutor.digits(
                "\(calendar.component(.day, from: date)) · \(calendar.component(.month, from: date))")
        }
        return date.formatted(.dateTime.day().month(.abbreviated).locale(Locale(identifier: "en_GB")))
    }

    private func mastery(_ report: KeyReport) -> String {
        tutor.t("knownLetters", report.known, KeyReport.letters.count)
    }

    private func letters(_ report: KeyReport, columns: Int, showTitle: Bool = true) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            if showTitle {
                Text(mastery(report)).font(tutor.uiFont(16, weight: .medium))
            }
            Text(tutor.t("knownRule")).foregroundColor(colors.secondaryInk)
                .fixedSize(horizontal: false, vertical: true)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: columns), spacing: 6)
            {
                ForEach(KeyReport.letters, id: \.self) { glyph in
                    let item = stats[glyph]
                    let known = item?.isKnown == true
                    VStack(spacing: 0) {
                        Text(physicalKey(glyph)).font(.system(size: 11, weight: .medium)).lineLimit(1)
                        Text(glyph).font(.mon(19))
                    }
                    .frame(maxWidth: .infinity, minHeight: 52)
                    .foregroundColor(known ? Color.ink : .primary)
                    .background(known ? Color.amber : Color.wash, in: RoundedRectangle(cornerRadius: 8))
                    .help(tutor.t("right") + "  " + tutor.digits(String(item?.hits ?? 0)))
                    .accessibilityElement(children: .combine)
                    .accessibilityAddTraits(known ? .isSelected : [])
                }
            }
        }
    }
}
