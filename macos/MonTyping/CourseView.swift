import SwiftUI

struct CourseView: View {
    @ObservedObject var tutor: Tutor
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                if let lesson = tutor.course.lessons[tutor.current] {
                    HStack(spacing: 0) {
                        VStack(alignment: .leading, spacing: 10) {
                            Text(tutor.stageName(lesson.stage)).font(tutor.uiFont(15, weight: .semibold))
                            Text(tutor.digits(lesson.title)).font(.mon(32)).lineLimit(1)
                            Button {
                                tutor.openLesson(tutor.current)
                            } label: {
                                Label(
                                    tutor.control(
                                        tutor.progress.order(tutor.current) == nil ? "start" : "continue"),
                                    systemImage: "play.fill"
                                )
                                .padding(.horizontal, 17).frame(height: 36)
                                .foregroundColor(.white).background(
                                    Color.ink, in: RoundedRectangle(cornerRadius: 9))
                            }.buttonStyle(.plain)
                        }.padding(.leading, 26)
                        Spacer()
                        if let art = Artwork.hongsa {
                            Image(nsImage: art).resizable().scaledToFit().accessibilityHidden(true)
                        }
                    }.foregroundColor(.ink).frame(height: 170).background(Color.amber)
                        .clipShape(RoundedRectangle(cornerRadius: 18))
                }
                Text(tutor.control("sevenStages")).font(tutor.uiFont(20, weight: .bold))
                VStack(spacing: 0) {
                    ForEach(tutor.course.stages) { stage in
                        let done = stage.ids.filter { tutor.progress.best[$0] != nil }.count
                        Button {
                            tutor.navigate(.lessons(stage.id))
                        } label: {
                            HStack(spacing: 16) {
                                Image(systemName: stage.symbol).font(.system(size: 19)).frame(width: 32)
                                    .foregroundColor(.accentInk)
                                Text(tutor.stageName(stage.id)).font(tutor.uiFont(16, weight: .semibold))
                                    .frame(width: tutor.bilingual ? 190 : 134, alignment: .leading)
                                Text(tutor.control(stage.level, stacked: true)).foregroundColor(.secondary)
                                    .frame(
                                        width: 120, alignment: .leading)
                                ProgressTrack(value: done, total: stage.ids.count)
                                Text(tutor.t("outOf", done, stage.ids.count)).font(tutor.numberFont(14))
                                    .frame(width: 106, alignment: .trailing)
                                Image(systemName: "chevron.right").foregroundColor(.secondary)
                            }.padding(.horizontal, 12).frame(minHeight: 56).contentShape(Rectangle())
                        }.buttonStyle(.plain)
                        Divider()
                    }
                }
            }.padding(28).frame(maxWidth: 1050)
        }
    }
}

struct LessonsView: View {
    @ObservedObject var tutor: Tutor
    let stageID: String
    @State private var query = ""
    var body: some View {
        if let stage = tutor.course.stages.first(where: { $0.id == stageID }),
            let goal = tutor.course.goals[stageID]
        {
            VStack(spacing: 0) {
                HStack {
                    Text(tutor.t("goal", goal.wpm, goal.accuracy)).foregroundColor(.secondary)
                    Spacer()
                    TextField(
                        tutor.bilingual ? "ဂၠါဲ  ·  Search lessons" : tutor.isMon ? "ဂၠါဲ" : "Search lessons",
                        text: $query
                    )
                    .font(.mon(15)).textFieldStyle(.roundedBorder).frame(width: 220)
                }.padding(23)
                Divider()
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 0, pinnedViews: [.sectionHeaders]) {
                        ForEach(stage.groups.indices, id: \.self) { index in
                            let group = stage.groups[index]
                            let matches = group.lessons.filter { matchesQuery($0) }
                            if !matches.isEmpty {
                                Section {
                                    ForEach(matches, id: \.self) { id in
                                        lessonRow(id)
                                        Divider()
                                    }
                                } header: {
                                    if !group.name.isEmpty {
                                        let parts = group.name.components(separatedBy: " · ")
                                        Text(
                                            tutor.bilingual ? group.name : tutor.isMon ? parts.last! : parts[0]
                                        ).font(.mon(17))
                                            .padding(.horizontal, 14).frame(
                                                maxWidth: .infinity, minHeight: 37, alignment: .leading
                                            ).background(Color.wash)
                                    }
                                }
                            }
                        }
                        if !stage.ids.contains(where: matchesQuery) {
                            HStack {
                                Text(query).font(.mon(18))
                                Button(tutor.control("back")) { query = "" }.buttonStyle(.plain)
                                    .foregroundColor(.accentInk)
                            }.padding()
                        }
                    }.padding(.horizontal, 20)
                }
            }
        }
    }

    func matchesQuery(_ id: String) -> Bool {
        tutor.course.lessons[id]?.matches(query) == true
    }

    @ViewBuilder func lessonRow(_ id: String) -> some View {
        if let item = tutor.course.lessons[id] {
            let best = tutor.progress.best[id]
            let saved = tutor.progress.order(id) != nil
            Button {
                tutor.openLesson(id)
            } label: {
                HStack(spacing: 16) {
                    Text(tutor.digits(item.title)).font(.mon(18)).frame(width: 170, alignment: .leading)
                    Text(item.lines[0]).font(.mon(16)).foregroundColor(.secondary).frame(
                        maxWidth: .infinity, alignment: .leading)
                    if let best {
                        Text(tutor.digits("\(best.wpm) WPM  ·  \(best.accuracy)%")).font(tutor.numberFont(14))
                    }
                    Text(tutor.control(saved ? "continue" : best == nil ? "start" : "done")).foregroundColor(
                        .accentInk)
                    Image(systemName: best?.met == true ? "checkmark.circle.fill" : "chevron.right")
                        .foregroundColor(.accentInk)
                }.lineLimit(1).padding(.horizontal, 14).frame(height: 53).contentShape(Rectangle())
            }.buttonStyle(.plain)
        }
    }
}
