import SwiftUI

struct ResultView: View {
    @ObservedObject var tutor: Tutor
    private var state: EngineState { tutor.state }

    var body: some View {
        GeometryReader { box in
            ScrollView {
                VStack(spacing: 0) {
                    if tutor.lesson != nil {
                        Celebration(tutor: tutor).frame(height: max(500, box.size.height - 64))
                    }
                    VStack(spacing: 24) {
                        if tutor.lesson == nil { drillHeader } else { report }
                        metrics
                        mistakes
                        lineSpeeds
                    }
                    .frame(maxWidth: 780).padding(tutor.lesson == nil ? 40 : 28)
                    .frame(maxWidth: .infinity)
                }
            }
        }
    }

    private var report: some View {
        VStack(spacing: 6) {
            Text(tutor.control("game.howItWent")).font(tutor.uiFont(20, weight: .semibold))
                .accessibilityAddTraits(.isHeader)
            if let item = tutor.lesson, let goal = tutor.course.goals[item.stage] {
                Text(tutor.t("goal", goal.wpm, goal.accuracy)).foregroundColor(.secondary)
            }
        }
    }

    private var drillHeader: some View {
        VStack(spacing: 24) {
            Image(systemName: "checkmark.circle.fill")
                .font(.system(size: 54)).foregroundColor(.amber).accessibilityHidden(true)
            Text(tutor.t("practiceFinished")).font(.mon(20)).multilineTextAlignment(.center)
            HStack {
                Button(tutor.control("tryAgain", stacked: true)) {
                    tutor.openLesson(tutor.lessonID, fresh: true)
                }.buttonStyle(ActionStyle(primary: false))
                Button(tutor.control("course", stacked: true)) { tutor.navigate(.course) }
                    .buttonStyle(ActionStyle()).keyboardShortcut(.defaultAction)
            }
        }
    }

    private var metrics: some View {
        HStack(spacing: 0) {
            metric("\(state.wpm)", "WPM")
            metric("\(state.accuracy)%", tutor.t("accuracy"))
            metric("\(state.misses)", tutor.t("errors"))
            metric(clockText(Int(state.time / 1000)), tutor.isMon ? "အခိၚ်" : "Time")
        }.padding(.vertical, 20).background(Color.wash, in: RoundedRectangle(cornerRadius: 14))
    }

    @ViewBuilder private var mistakes: some View {
        let errors = state.mostMissed
        if errors.isEmpty {
            Text(tutor.t("noMistakes")).foregroundColor(.secondary)
        } else {
            Text(tutor.t("missedMost")).font(tutor.uiFont(15, weight: .semibold))
            HStack(spacing: 16) {
                ForEach(errors.prefix(6), id: \.key) { item in
                    Text(item.key + " × " + tutor.digits(String(item.value.count))).font(.mon(18))
                }
            }
            Button(tutor.control("practiseMistakes", stacked: true)) {
                tutor.practice(errors.map(\.value.word))
            }.buttonStyle(ActionStyle(primary: false))
        }
    }

    @ViewBuilder private var lineSpeeds: some View {
        Text(tutor.t("lineSpeeds")).font(tutor.uiFont(15, weight: .semibold))
        let speeds = state.lineStats.compactMap { $0 }.map {
            Int((Double($0.keys) * 12000 / max(1000, $0.time)).rounded())
        }
        HStack(alignment: .bottom, spacing: 5) {
            ForEach(speeds.indices, id: \.self) { i in
                let speed = speeds[i]
                RoundedRectangle(cornerRadius: 4).fill(Color.amber)
                    .frame(height: max(3, CGFloat(speed) * 70 / CGFloat(max(1, speeds.max() ?? 1))))
                    .help(tutor.digits("\(speed) WPM"))
                    .accessibilityLabel(tutor.digits("\(i+1) · \(speed) WPM"))
            }
        }.frame(maxWidth: min(540, CGFloat(speeds.count * 42)))
    }

    private func metric(_ value: String, _ label: String) -> some View {
        VStack(spacing: 8) {
            Text(tutor.digits(value)).font(tutor.numberFont(28, weight: .semibold))
            Text(label).foregroundColor(.secondary)
        }.frame(maxWidth: .infinity)
    }
}
