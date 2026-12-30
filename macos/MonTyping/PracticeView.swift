import SwiftUI

func clockText(_ seconds: Int) -> String {
    String(format: "%d:%02d", seconds / 60, seconds % 60)
}

struct PracticeView: View {
    @ObservedObject var tutor: Tutor
    var timed: Bool { tutor.screen == .timed }
    var state: EngineState { tutor.state }
    var needsDelete: Bool { state.error != nil && tutor.settings.wrongKey == "backspace" }

    var body: some View {
        GeometryReader { box in
            let boardHeight = min(352, box.size.height * 0.46, box.size.width * 0.34)
            VStack(spacing: 12) {
                if !timed { lineBar }
                VStack(spacing: 14) {
                    if !timed && !tutor.keyboardShown && state.line > 0 {
                        passage(tutor.lines[state.line - 1])
                    }
                    Spacer(minLength: 0)
                    prompt(width: box.size.width, compact: box.size.height < 560)
                    if !timed && !tutor.keyboardShown {
                        ForEach(1...2, id: \.self) { delta in
                            if tutor.lines.indices.contains(state.line + delta) {
                                passage(tutor.lines[state.line + delta])
                            }
                        }
                    } else if tutor.lines.indices.contains(state.line + 1) && box.size.height > 530 {
                        Text(tutor.lines[state.line + 1])
                            .font(.mon(box.size.height < 620 ? 18 : 22))
                            .foregroundColor(.secondary)
                            .lineLimit(1)
                            .truncationMode(.tail)
                            .padding(.horizontal, 28)
                    }
                    Spacer(minLength: 0)
                    guidance
                    Spacer(minLength: 0)
                }.frame(maxWidth: .infinity, maxHeight: .infinity)
                if tutor.keyboardShown {
                    KeyboardView(
                        rows: tutor.course.rows, fingers: tutor.course.fingers, layout: tutor.layout,
                        wanted: needsDelete ? "Backspace" : state.wanted, errorCode: state.error,
                        shiftDown: tutor.shift, latched: $tutor.shiftLatched,
                        showShift: tutor.settings.shiftLetters,
                        hands: tutor.settings.hands,
                        spaceLabel: tutor.control("space"), onPress: tutor.press
                    )
                    .frame(height: boardHeight)
                }
                if !timed, let lesson = tutor.lesson, let source = lesson.credit {
                    credit(lesson, source)
                }
            }
            .padding(.horizontal, 22).padding(.top, timed ? 0 : 17).padding(.bottom, 18)
            .frame(width: box.size.width, height: box.size.height)
        }
    }

    var lineBar: some View {
        HStack(spacing: 16) {
            TutorMenu(
                title: tutor.t("linePosition", state.line + 1, tutor.lines.count),
                selected: state.line, width: 480
            ) {
                tutor.lines.indices.map { index in
                    TutorMenu.Item(
                        title: tutor.digits("\(index+1)") + "   " + tutor.lines[index],
                        completed: state.finished.contains(index)
                    ) {
                        tutor.jump(to: index)
                    }
                }
            }
            HStack(spacing: 4) {
                if tutor.lines.count <= 18 {
                    ForEach(tutor.lines.indices, id: \.self) { index in
                        Button {
                            tutor.jump(to: index)
                        } label: {
                            Capsule().fill(
                                state.line == index
                                    ? Color.amber
                                    : state.finished.contains(index)
                                        ? Color.accentInk : Color.primary.opacity(0.12)
                            ).frame(height: 6)
                                .frame(height: 22).contentShape(Rectangle())
                        }.buttonStyle(.plain)
                            .disabled(state.finished.contains(index))
                            .accessibilityLabel(tutor.t("linePosition", index + 1, tutor.lines.count))
                    }
                } else {
                    ProgressTrack(value: state.finished.count, total: tutor.lines.count)
                }
            }.frame(maxWidth: 240)
            Spacer()
            Label(tutor.digits("\(state.wpm) WPM"), systemImage: "speedometer").help(tutor.t("speed"))
            Label(tutor.digits("\(state.accuracy)%"), systemImage: "target").help(tutor.t("accuracy"))
            TimelineView(.periodic(from: .now, by: 1)) { _ in
                Label(tutor.digits(clockText(Int(tutor.engine.elapsed() / 1000))), systemImage: "stopwatch")
            }.frame(minWidth: 72, alignment: .trailing)
        }.font(tutor.numberFont(tutor.isMon ? 16 : 14, weight: .medium)).padding(.horizontal, 6)
    }

    private func passage(_ text: String) -> some View {
        Text(whole: text).font(.mon(22)).foregroundColor(.secondary).lineLimit(2)
            .multilineTextAlignment(.center).padding(.horizontal, 24)
    }

    private func joiner(beside neighbour: Glyph?) -> String {
        state.cluster == " " || neighbour == nil || neighbour == " " ? "" : String(MonText.joiner)
    }

    @ViewBuilder private func prompt(width: CGFloat, compact: Bool) -> some View {
        let long = state.text.unicodeScalars.count > 38
        let scale: CGFloat =
            tutor.settings.textSize == "large" ? 1.2 : tutor.settings.textSize == "small" ? 0.82 : 1
        let size = (long ? min(32, width / 30) : min(51, width / 19)) * scale
        let fontSize = compact ? min(size, long ? 22 : 32) : size
        let scalars = state.text.unicodeScalars
        let typed = scalars.prefix(state.from)
        let rest = scalars.dropFirst(state.to)
        let before = MonText.whole(String(typed)) + joiner(beside: typed.last)
        let after = joiner(beside: rest.first) + MonText.whole(String(rest))
        let active: AttributedString = {
            var active = AttributedString(state.cluster == " " ? "␣" : state.cluster)
            active.foregroundColor = state.error == nil ? Color.ink : Color.white
            active.backgroundColor =
                state.error == nil
                ? Color(red: 1, green: 0.85, blue: 0.52) : Color(red: 0.7, green: 0.16, blue: 0.13)
            return active
        }()
        if scalars.count <= 11
            && scalars.enumerated().allSatisfy({
                $0.offset % 2 == 1 ? $0.element == " " : CharacterSet.letters.contains($0.element)
            })
        {
            HStack(spacing: 1) {
                ForEach(Array(scalars.enumerated()), id: \.offset) { i, glyph in
                    let selected = state.position == i
                    Text(glyph == " " && selected ? "␣" : String(glyph))
                        .font(.mon(fontSize))
                        .frame(width: glyph == " " ? fontSize * 0.73 : fontSize * 1.25, height: fontSize * 1.65)
                        .foregroundColor(
                            selected
                                ? (state.error == nil ? Color.ink : Color.white)
                                : i < state.position ? .accentInk : .primary
                        )
                        .background(
                            selected ? (state.error == nil ? Color.amber.opacity(0.78) : Color.red) : .clear,
                            in: RoundedRectangle(cornerRadius: 11))
                }
            }.accessibilityElement(children: .ignore).accessibilityLabel(state.text)
        } else {
            (Text(before).foregroundColor(.accentInk) + Text(active) + Text(after))
                .font(.mon(fontSize)).multilineTextAlignment(.center)
                .lineLimit(long ? 4 : 3).minimumScaleFactor(0.55)
                .padding(.horizontal, 20).accessibilityLabel(state.text)
        }
    }

    private var guidance: some View {
        let wanted = KeyHint(glyph: state.wanted, map: tutor.layout, course: tutor.course)
        let finger = tutor.fingerHint(wanted)
        let hint =
            tutor.paused
            ? tutor.control("resume", stacked: true) : needsDelete ? tutor.control("backspace") : finger
        return HStack(spacing: 12) {
            KeySequence(
                tutor: tutor, glyphs: Array(state.cluster.unicodeScalars), current: state.position - state.from)
            if let typed = state.typed, state.error != nil {
                Text(tutor.t("wrong") + "  " + typed).foregroundColor(.red).font(.mon(15))
            }
            Text(whole: hint)
                .font(tutor.isMon || tutor.bilingual ? .mon(15) : .system(size: 15, weight: .medium))
                .lineLimit(tutor.bilingual ? 3 : 2).fixedSize(horizontal: false, vertical: true)
        }.accessibilityElement(children: .combine)
    }

    @ViewBuilder private func credit(_ lesson: Course.Lesson, _ source: String) -> some View {
        let page = lesson.pages.flatMap { ids in
            let index = tutor.order.indices.contains(state.line) ? tutor.order[state.line] : 0
            return ids.indices.contains(index) ? ids[index] : ids.first
        }
        let title = tutor.t("credit" + source.capitalized)
        HStack {
            if source == "wiki", let page, let url = URL(string: "https://mnw.wikipedia.org/?curid=\(page)") {
                Link(title + " ↗", destination: url).foregroundColor(.accentInk)
            } else {
                Text(title)
            }
            Spacer()
        }.font(.mon(12)).lineLimit(1).foregroundColor(.secondary)
    }
}

struct KeySequence: View {
    @ObservedObject var tutor: Tutor
    let glyphs: [Glyph]
    let current: Int?

    var body: some View {
        HStack(spacing: 5) {
            ForEach(glyphs.indices, id: \.self) { index in
                let glyph = String(glyphs[index])
                let key = KeyHint(glyph: glyph, map: tutor.layout, course: tutor.course)
                let isNext = index == current
                let label = key.name == "Space" ? tutor.t("space") : key.name
                HStack(spacing: 6) {
                    Text((key.shifted ? "⇧ " : "") + label).font(MonFont.label(label, size: 15))
                    if glyph != " " { Text(glyph).font(.mon(17)) }
                }
                .padding(.horizontal, 10).frame(height: 37)
                .foregroundColor(isNext ? .amber : .secondary)
                .background(isNext ? Color.ink : Color.wash, in: RoundedRectangle(cornerRadius: 9))
                .overlay(RoundedRectangle(cornerRadius: 9).stroke(Color.amber.opacity(isNext ? 0.6 : 0)))
            }
        }
    }
}

struct TimedView: View {
    @ObservedObject var tutor: Tutor
    var body: some View {
        VStack(spacing: 14) {
            HStack(spacing: 16) {
                Image(systemName: "timer").foregroundColor(.accentInk)
                Text(tutor.digits(clockText(tutor.secondsLeft))).font(tutor.numberFont(23, weight: .bold))
                Spacer()
                TutorMenu(
                    title: tutor.stageName(tutor.testSource),
                    selected: tutor.course.sources.firstIndex(of: tutor.testSource) ?? 0, width: 260
                ) {
                    tutor.course.sources.map { key in
                        TutorMenu.Item(title: tutor.stageName(key)) { tutor.testSource = key }
                    }
                }.onChange(of: tutor.testSource) { _ in
                    tutor.newTest()
                }
                OptionStrip(
                    title: tutor.t("timedTest"), values: tutor.course.minutes, selection: $tutor.testMinutes
                ) {
                    tutor.t("minutes", $0)
                }.frame(width: 260).onChange(of: tutor.testMinutes) { _ in
                    tutor.newTest()
                }
            }.labelsHidden().disabled(tutor.active).padding(.horizontal, 25).padding(.top, 17)
            if let result = tutor.testScore {
                Spacer()
                Image(systemName: "stopwatch").font(.system(size: 45)).foregroundColor(.accentInk)
                Text(
                    tutor.state.keys >= tutor.course.minimumKeys
                        ? tutor.t("testResult", result.wpm, result.accuracy) : tutor.t("testTooShort")
                ).font(tutor.uiFont(24))
                Button(tutor.control("newTest"), action: tutor.newTest).buttonStyle(ActionStyle())
                Spacer()
            } else {
                Text(tutor.t(tutor.active ? "clockRuns" : "clockStarts")).foregroundColor(.secondary)
                PracticeView(tutor: tutor)
            }
            HStack(spacing: 24) {
                Text(tutor.t("yourBest")).font(tutor.uiFont(15, weight: .semibold))
                ForEach(tutor.course.minutes, id: \.self) { minute in
                    let best = tutor.progress.tests[String(minute)]
                    Text(
                        tutor.t("minutes", minute) + "   "
                            + (best.map { tutor.digits("\($0.wpm) WPM · \($0.accuracy)%") } ?? "—"))
                }
            }.font(tutor.numberFont(tutor.isMon ? 15 : 13)).padding(.bottom, 16)
        }
    }
}
