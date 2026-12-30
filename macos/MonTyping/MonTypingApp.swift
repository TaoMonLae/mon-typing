import AppKit
import Combine
import SwiftUI

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

enum Website {
    static let help = URL(string: "https://montypingtutor.com/tutorials.html")!
    static let privacy = URL(string: "https://montypingtutor.com/privacy.html#privacy-mac")!
    static let contact = URL(string: "https://montypingtutor.com/about.html#about-6")!
    static let anonta = URL(string: "https://keyman.com/en/keyboards/mon_anonta")!
    static let licence = URL(string: "https://creativecommons.org/licenses/by-sa/4.0/")!
}

@main
struct MonTypingApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var tutor: Tutor
    @State private var launchPending = true

    init() {
        MonFont.register()
        NSWindow.allowsAutomaticWindowTabbing = false
        do {
            let course = try Course.load()
            let testing = ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil
            var damaged = false
            let progress = testing ? Progress() : try Progress.load { damaged = true }
            let tutor = Tutor(course: course, progress: progress, persistent: !testing)
            if damaged { tutor.message = tutor.t("progressDamaged") }
            _tutor = StateObject(wrappedValue: tutor)
        } catch {
            let alert = NSAlert(error: error)
            alert.runModal()
            exit(1)
        }
    }

    var body: some Scene {
        WindowGroup("Mon Typing") {
            TutorWindow(tutor: tutor, launchPending: $launchPending)
                .onReceive(NotificationCenter.default.publisher(for: NSApplication.willTerminateNotification)) {
                    _ in tutor.resign()
                }
                .onReceive(
                    NotificationCenter.default.publisher(for: NSApplication.willResignActiveNotification)
                ) { _ in tutor.resign() }
                .onDisappear { tutor.resign() }
        }
        .commands {
            CommandGroup(replacing: .newItem) {}
            CommandGroup(replacing: .appSettings) {
                Button(tutor.control("settings") + "…") { tutor.navigate(.settings) }.keyboardShortcut(",")
            }
            CommandGroup(replacing: .help) {
                Link("Mon Typing Help", destination: Website.help)
                Link("Report a Mistake", destination: Website.contact)
                Divider()
                Link("Privacy Policy", destination: Website.privacy)
            }
            CommandMenu(tutor.control("go")) {
                ForEach(Array(sections.enumerated()), id: \.offset) { index, section in
                    Button(tutor.control(section.key)) { tutor.navigate(section.screen) }
                        .keyboardShortcut(KeyEquivalent(Character(String(index + 1))))
                }
                Divider()
                Button(tutor.control("back")) { tutor.back() }.keyboardShortcut("[").disabled(
                    tutor.screen == .course)
                Button(tutor.control("restartLine")) { tutor.restartLine() }.keyboardShortcut("r").disabled(
                    tutor.screen != .practice)
            }
        }
    }
}

enum Artwork {
    static let hongsa = Bundle.main.url(forResource: "hongsa", withExtension: "webp")
        .flatMap { NSImage(contentsOf: $0) }
}

struct SectionLink {
    let key: String
    let symbol: String
    let screen: Screen
}

let sections = [
    SectionLink(key: "practice", symbol: "keyboard", screen: .practice),
    SectionLink(key: "course", symbol: "books.vertical", screen: .course),
    SectionLink(key: "timedTest", symbol: "timer", screen: .timed),
    SectionLink(key: "myKeys", symbol: "chart.bar", screen: .keys),
    SectionLink(key: "game.games", symbol: "gamecontroller", screen: .games),
]

extension Color {
    static let amber = Color(red: 0.96, green: 0.66, blue: 0.11)
    static let gold = Color(red: 1, green: 0.76, blue: 0.29)
    static let parchment = Color(red: 0.89, green: 0.855, blue: 0.784)
    static let ink = Color(red: 0.118, green: 0.102, blue: 0.086)
    static let accentInk = Color(
        NSColor(name: nil) { appearance in
            appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
                ? NSColor(red: 1, green: 0.76, blue: 0.29, alpha: 1)
                : NSColor(red: 0.49, green: 0.29, blue: 0, alpha: 1)
        })
    static let slipText = Color(
        NSColor(name: nil) { appearance in
            appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
                ? NSColor(red: 1, green: 0.61, blue: 0.56, alpha: 1)
                : NSColor(red: 0.655, green: 0.2, blue: 0.212, alpha: 1)
        })
    static let paper = Color(
        NSColor(name: nil) { appearance in
            appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
                ? NSColor(red: 0.12, green: 0.11, blue: 0.1, alpha: 1) : .white
        })
    static let wash = Color(
        NSColor(name: nil) { appearance in
            appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
                ? NSColor(red: 0.17, green: 0.15, blue: 0.13, alpha: 1)
                : NSColor(red: 0.98, green: 0.966, blue: 0.935, alpha: 1)
        })
}

struct ActionStyle: ButtonStyle {
    var primary = true
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.mon(15))
            .foregroundColor(primary ? .ink : .primary)
            .multilineTextAlignment(.center).padding(.vertical, 4)
            .padding(.horizontal, 17).frame(minHeight: 39)
            .background(
                primary ? Color.amber : Color.primary.opacity(0.07), in: RoundedRectangle(cornerRadius: 10)
            )
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

struct TutorWindow: View {
    @ObservedObject var tutor: Tutor
    @Binding var launchPending: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var showingOpening = false
    @State private var collapsed = false
    @State private var menuPresented = false
    @State private var clock = Timer.publish(every: 0.25, on: .main, in: .common).autoconnect()
    var body: some View {
        HStack(spacing: 0) {
            if !collapsed {
                Sidebar(tutor: tutor)
                Divider()
            }
            VStack(spacing: 0) {
                HStack(spacing: 15) {
                    Button {
                        collapsed.toggle()
                    } label: {
                        Image(systemName: "sidebar.left")
                    }
                    .accessibilityLabel("Sidebar").keyboardShortcut("s", modifiers: [.command, .control])
                    Divider().frame(height: 18)
                    if tutor.hasBackButton {
                        Button(action: tutor.back) { Image(systemName: "chevron.left") }.help(
                            tutor.control("back"))
                    }
                    if tutor.screen == .practice,
                        let stage = tutor.course.stages.first(where: { $0.id == tutor.lesson?.stage })
                    {
                        TutorMenu(
                            title: tutor.control(stage.level),
                            selected: tutor.course.stages.firstIndex { $0.id == stage.id } ?? 0,
                            width: tutor.bilingual ? 360 : 290, items: tutor.stageItems
                        )
                        .help(tutor.control("course"))
                        Divider().frame(height: 18)
                        Button(action: tutor.back) {
                            Text(title).font(.mon(17)).lineLimit(1).truncationMode(.tail)
                        }.help(tutor.control("lesson"))
                    } else {
                        Text(title).font(MonFont.label(title, size: 17)).lineLimit(1)
                    }
                    Spacer()
                    if tutor.screen == .game, let game = tutor.game, game.phase != .ready {
                        Text(tutor.gameStats(game))
                            .font(tutor.numberFont(tutor.isMon ? 16 : 14, weight: .medium))
                            .foregroundColor(.secondary)
                    }
                    if tutor.canType {
                        Button {
                            tutor.progress.settings.sounds.toggle()
                            tutor.saveSoon()
                        } label: {
                            Image(systemName: tutor.settings.sounds ? "speaker.wave.2" : "speaker.slash")
                        }.help(tutor.control("sounds")).accessibilityLabel(tutor.control("sounds"))
                        Button {
                            tutor.progress.settings.hands.toggle()
                            tutor.saveSoon()
                        } label: {
                            Image(systemName: tutor.settings.hands ? "hand.raised.fill" : "hand.raised")
                        }.help(tutor.control("toggleHands")).accessibilityLabel(tutor.control("toggleHands"))
                        let label = tutor.control(tutor.hasKeyboard ? "hideKeyboard" : "showKeyboard")
                        Button(action: tutor.toggleKeyboard) {
                            Image(systemName: tutor.hasKeyboard ? "keyboard.chevron.compact.down" : "keyboard")
                        }.help(label).accessibilityLabel(label)
                        if tutor.screen == .practice {
                            Button {
                                if tutor.paused { tutor.paused = false } else { tutor.pause() }
                            } label: {
                                Image(systemName: tutor.paused ? "play.fill" : "pause.fill")
                            }.disabled(!tutor.active && !tutor.paused).help(
                                tutor.control(tutor.paused ? "resume" : "pause")
                            )
                            .accessibilityLabel(tutor.control(tutor.paused ? "resume" : "pause"))
                            Button(action: tutor.restartLine) { Image(systemName: "arrow.counterclockwise") }
                                .help(tutor.control("restartLine")).accessibilityLabel(
                                    tutor.control("restartLine"))
                        }
                    }
                }
                .buttonStyle(.plain).font(.system(size: 16, weight: .medium))
                .padding(.horizontal, 25).frame(height: 52)
                Divider()
                content.frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .foregroundColor(.primary)
        .font(tutor.uiFont(tutor.isMon ? 16 : tutor.bilingual ? 15 : 13))
        .onPreferenceChange(MenuPresented.self) { menuPresented = $0 }
        .background(Color.paper)
        .frame(minWidth: 1030, idealWidth: 1280, minHeight: 655, idealHeight: 780)
        .background(
            KeyCapture(
                enabled: tutor.screen != .course && tutor.message == nil && !menuPresented,
                typing: tutor.canType, quiet: tutor.screen == .result || tutor.screen == .gameOver,
                onPress: tutor.press,
                onShift: { tutor.shift = $0 }, onEscape: tutor.escape,
                interceptKeyDown: { code in
                    guard showingOpening else { return false }
                    showingOpening = false
                    return MacKey.code(code) == "Escape"
                })
        )
        .overlay {
            if showingOpening && !reduceMotion {
                HongsaOpening { showingOpening = false }
            }
        }
        .onAppear {
            NSApplication.shared.appearance = tutor.appearance
            guard launchPending else { return }
            launchPending = false
            showingOpening = !reduceMotion && tutor.screen == .practice
        }
        .onDisappear { showingOpening = false }
        .onChange(of: tutor.settings.appearance) { _ in
            NSApplication.shared.appearance = tutor.appearance
        }
        .onChange(of: reduceMotion) { _ in showingOpening = false }
        .onChange(of: tutor.screen) { _ in showingOpening = false }
        .onReceive(clock) { _ in tutor.tick() }
        .alert(
            "Mon Typing",
            isPresented: Binding(get: { tutor.message != nil }, set: { if !$0 { tutor.message = nil } })
        ) {
            Button("OK") { tutor.message = nil }
        } message: {
            Text(tutor.message ?? "")
        }
    }

    private var title: String {
        switch tutor.screen {
        case .practice, .result: return tutor.lessonName(tutor.lessonID)
        case .course: return tutor.control("course")
        case .keys: return tutor.control("myKeys")
        case .timed: return tutor.control("timedTest")
        case .lessons(let id): return tutor.stageName(id)
        case .settings: return tutor.control("settings")
        case .games: return tutor.control("game.games")
        case .game, .gameOver:
            guard let game = tutor.game, !game.isRound else { return tutor.lessonName(tutor.lessonID) }
            return tutor.control("game." + game.kind.rawValue)
        }
    }
    @ViewBuilder private var content: some View {
        switch tutor.screen {
        case .practice: PracticeView(tutor: tutor)
        case .timed: TimedView(tutor: tutor)
        case .course: CourseView(tutor: tutor)
        case .lessons(let id): LessonsView(tutor: tutor, stageID: id)
        case .keys: KeysView(tutor: tutor)
        case .settings: SettingsView(tutor: tutor)
        case .result: ResultView(tutor: tutor)
        case .games: GamesView(tutor: tutor)
        case .game: if let play = tutor.play { GameView(tutor: tutor, play: play).id(ObjectIdentifier(play)) }
        case .gameOver: if let play = tutor.play { GameOverView(tutor: tutor, play: play) }
        }
    }
}

struct Sidebar: View {
    @ObservedObject var tutor: Tutor
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 9) {
                if let image = Artwork.hongsa {
                    Image(nsImage: image).resizable().frame(width: 36, height: 36)
                        .clipShape(RoundedRectangle(cornerRadius: 9)).accessibilityHidden(true)
                }
                Text("Mon Typing").font(.system(size: 18, weight: .bold))
            }.padding(.vertical, 16)
            ForEach(sections, id: \.key) { item in
                row(item)
            }
            Spacer()
            let count = tutor.progress.best.keys.filter { tutor.course.lessons[$0] != nil }.count
            let total = tutor.course.lessons.count
            VStack(alignment: .leading, spacing: 9) {
                HStack {
                    Text(tutor.t("course"))
                    Spacer()
                    Text(tutor.digits("\(count) / \(total)")).font(tutor.numberFont(14))
                }
                ProgressTrack(value: count, total: total)
            }.foregroundColor(.secondary).padding(10)
            Divider().padding(.vertical, 7)
            Button {
                tutor.navigate(.settings)
            } label: {
                HStack {
                    Image(systemName: "keyboard")
                    Text(tutor.settings.layout == "anonta" ? "Mon Anonta" : "Mon A1")
                    Spacer()
                    Image(systemName: "chevron.right").font(.caption)
                }.padding(.horizontal, 11).padding(.bottom, 6).foregroundColor(.secondary)
            }.buttonStyle(.plain).help(tutor.control("whichKeyboard"))
            row(SectionLink(key: "settings", symbol: "gearshape", screen: .settings))
        }.padding(13).frame(width: 195).background(Color.wash)
    }
    private func row(_ item: SectionLink) -> some View {
        let selected =
            tutor.screen == item.screen
            || (item.screen == .course && tutor.course.stages.contains { tutor.screen == .lessons($0.id) })
            || (item.screen == .practice && (tutor.screen == .result || tutor.isInRound))
            || (item.screen == .games && [.game, .gameOver].contains(tutor.screen) && !tutor.isInRound)
        return Button {
            if !selected || tutor.screen != item.screen { tutor.navigate(item.screen) }
        } label: {
            HStack(spacing: 12) {
                Image(systemName: item.symbol).font(.system(size: 16)).frame(width: 20)
                VStack(alignment: .leading, spacing: 0) {
                    if tutor.bilingual, let mon = tutor.course.labels["mnw"]?[item.key] {
                        Text(mon).font(.mon(15)).lineLimit(1)
                    }
                    Text(tutor.t(item.key)).font(
                        tutor.isMon
                            ? .mon(14)
                            : .system(size: tutor.bilingual ? 12 : 14, weight: selected ? .semibold : .regular)
                    )
                    .opacity(tutor.bilingual && !selected ? 0.73 : 1)
                }
                Spacer(minLength: 0)
            }.padding(.horizontal, 11).frame(height: tutor.bilingual ? 54 : 39)
                .foregroundColor(selected ? .ink : .primary)
                .background(selected ? Color.amber : .clear, in: RoundedRectangle(cornerRadius: 9))
                .contentShape(Rectangle())
        }.buttonStyle(.plain).accessibilityAddTraits(selected ? .isSelected : [])
    }
}
