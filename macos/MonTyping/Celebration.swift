import SwiftUI

enum Cheer { case arrive, dance }

struct PartyMotion {
    struct Pose: Equatable {
        var x = 0.0
        var y = 0.0
        var turn = 0.0
        var width = 1.0
        var height = 1.0
    }

    static let arrival = 1.6
    static let firstStar = 1.5
    static let starGap = 0.3
    private static let hopTime = 0.62
    private static let hops = 2.0
    private static let flight: [(at: Double, pose: Pose)] = [
        (0, Pose(x: 0.18, y: -1.3, turn: 7)), (0.45, Pose(x: -0.05, y: -0.46, turn: -5)),
        (0.75, Pose(x: 0.02, y: -0.12, turn: 3)), (1, Pose()),
    ]
    let elapsed: Double
    var hopped: Double?

    var party: Pose {
        let progress = min(1, max(0, elapsed / Self.arrival))
        guard let end = Self.flight.firstIndex(where: { $0.at > progress }), end > 0 else { return Pose() }
        let (from, to) = (Self.flight[end - 1], Self.flight[end])
        let share = Self.easeOut((progress - from.at) / (to.at - from.at))
        func between(_ path: KeyPath<Pose, Double>) -> Double {
            from.pose[keyPath: path] + (to.pose[keyPath: path] - from.pose[keyPath: path]) * share
        }
        return Pose(x: between(\.x), y: between(\.y), turn: between(\.turn))
    }

    var dancer: Pose {
        if let hopped, hopped < Self.hopTime * Self.hops {
            let share = (hopped / Self.hopTime).truncatingRemainder(dividingBy: 1)
            let lift = sin(.pi * share)
            return Pose(
                y: -0.13 * lift, turn: -4 * lift, width: 1.05 - 0.05 * lift, height: 0.93 + 0.07 * lift)
        }
        return Pose(turn: -2.4 * cos(.pi * elapsed / 1.15))
    }

    func sway(_ index: Int) -> Double { 2.6 * sin(.pi * (elapsed + Double(index) * 0.7) / 3) }

    func star(_ index: Int) -> Double {
        let share = (elapsed - Self.firstStar - Double(index) * Self.starGap) / 0.55
        guard share > 0 else { return 0 }
        guard share < 1 else { return 1 }
        let back = share - 1
        return 1 + 2.2 * back * back * back + 1.2 * back * back
    }

    private static func easeOut(_ value: Double) -> Double { 1 - pow(1 - value, 3) }
}

extension Tutor {
    static let seats = 5

    var heldLetters: [String] {
        guard let lesson else { return [] }
        let words = lesson.lines.flatMap { $0.split(separator: " ") }
        let initials = words.compactMap(\.unicodeScalars.first).filter(MonText.isConsonant).map { String($0) }
        var used = Set<String>()
        let letters = ((course.games.rounds[lessonID] ?? []) + initials).filter { used.insert($0).inserted }
        return Array(letters.prefix(Self.seats))
    }

    var stars: [Star] {
        guard let lesson, let goal = course.goals[lesson.stage] else { return [] }
        return Star.all(for: goal, wpm: state.wpm, accuracy: state.accuracy)
    }

    func label(for star: Star) -> String {
        guard let lesson, let goal = course.goals[lesson.stage] else { return "" }
        switch star.kind {
        case .finished: return control("done", stacked: true)
        case .accuracy:
            return star.earned
                ? digits("\(state.accuracy)% ") + t("game.right") : both("game.getAccuracy", goal.accuracy)
        case .speed:
            return star.earned ? digits("\(state.wpm) WPM") : both("game.reachSpeed", goal.wpm)
        }
    }

    func playStars() {
        for (index, star) in stars.enumerated() where star.earned {
            let delay = PartyMotion.firstStar + Double(index) * PartyMotion.starGap
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
                if self?.screen == .result { self?.sound(Tone.stars[index]) }
            }
        }
    }

    func playDance() {
        for (index, tone) in Tone.stars.enumerated() {
            DispatchQueue.main.asyncAfter(deadline: .now() + Double(index) * 0.13) { [weak self] in
                self?.sound(tone)
            }
        }
    }
}

struct StarView: View {
    private static let canvas = CGSize(width: 100, height: 100)
    private static let shape = Outline.path(
        "M50 6L62 36L94 38.5L69.5 59L77.5 91L50 73.5L22.5 91L30.5 59L6 38.5L38 36Z")
    private static let shade = Outline.path(
        "M50 52L50 6L62 36ZM50 52L94 38.5L69.5 59ZM50 52L77.5 91L50 73.5Z"
            + "M50 52L22.5 91L30.5 59ZM50 52L6 38.5L38 36Z")
    let earned: Bool
    let look: StageLook

    var body: some View {
        let outline = Drawing(outline: Self.shape, canvas: Self.canvas)
        ZStack {
            outline.fill(earned ? Color(red: 1, green: 0.835, blue: 0.494) : look.button)
            if earned {
                Drawing(outline: Self.shade, canvas: Self.canvas)
                    .fill(Color(red: 0.95, green: 0.64, blue: 0.15))
            }
            outline.stroke(
                earned ? BalloonArt.ink : look.soft, style: StrokeStyle(lineWidth: 4, lineJoin: .round))
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityHidden(true)
    }
}

struct PartyView: View {
    private static let seats: [CGPoint] = [
        CGPoint(x: 41, y: 6), CGPoint(x: 61, y: 0), CGPoint(x: 81, y: 6), CGPoint(x: 92, y: 27),
        CGPoint(x: 70, y: 24),
    ]
    private static let wing = CGPoint(x: 64, y: 77)
    @ObservedObject var tutor: Tutor
    let motion: PartyMotion
    let width: CGFloat
    let onHop: () -> Void
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let party = motion.party
        let dancer = motion.dancer
        let letters = tutor.heldLetters
        let size = width * 0.19
        let bird = width * 0.78
        let tall = bird * 719 / 672
        Button(action: onHop) {
            ZStack(alignment: .topLeading) {
                strings(letters.count)
                ForEach(letters.indices, id: \.self) { index in
                    BalloonView(
                        art: BalloonArt(letters[index], tutor: tutor), text: letters[index], size: size,
                        hasString: false
                    )
                    .rotationEffect(.degrees(motion.sway(index)), anchor: UnitPoint(x: 0.5, y: 2.5))
                    .position(
                        x: width * Self.seats[index].x / 100,
                        y: width * Self.seats[index].y / 100 + size * 0.69)
                }
                Image(nsImage: Artwork.image("hongsa-young")).resizable().frame(width: bird, height: tall)
                    .scaleEffect(x: dancer.width, y: dancer.height, anchor: .bottom)
                    .rotationEffect(.degrees(dancer.turn), anchor: UnitPoint(x: 0.47, y: 0.98))
                    .offset(y: tall * dancer.y)
                    .position(x: bird / 2, y: width * 1.2 - tall / 2)
            }
            .frame(width: width, height: width * 1.2)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .rotationEffect(.degrees(party.turn))
        .offset(x: width * party.x, y: width * 1.2 * party.y)
        .accessibilityLabel(tutor.t("game.danceAgain"))
    }

    private func strings(_ count: Int) -> some View {
        let ink = KeyPalette(dark: scheme == .dark).tint(0x2e121e, 0xf3ddbb)
        return Canvas { context, box in
            context.scaleBy(x: box.width / 100, y: box.width / 100)
            for seat in Self.seats.prefix(count) {
                var string = Path()
                let bend = seat.x + (Self.wing.x - seat.x) * 0.2
                string.move(to: CGPoint(x: seat.x, y: seat.y + 25.5))
                string.addQuadCurve(to: Self.wing, control: CGPoint(x: bend, y: seat.y + 42))
                context.stroke(string, with: .color(ink), style: StrokeStyle(lineWidth: 0.5, lineCap: .round))
            }
        }
        .frame(width: width, height: width * 1.2)
    }
}

struct Celebration: View {
    @ObservedObject var tutor: Tutor
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var isCalm
    @Environment(\.controlActiveState) private var activity
    @State private var start: TimeInterval = 0
    @State private var hop: TimeInterval?
    private static let settled = 10.0

    var body: some View {
        let look = StageLook(.balloons, dark: scheme == .dark)
        let isStill = isCalm || activity == .inactive
        GeometryReader { box in
            TimelineView(.animation(minimumInterval: 1.0 / 60, paused: isStill)) { _ in
                let now = ProcessInfo.processInfo.systemUptime
                let motion = PartyMotion(
                    elapsed: isStill ? Self.settled : now - start, hopped: isStill ? nil : hop.map { now - $0 })
                HStack(spacing: 24) {
                    VStack(alignment: .leading, spacing: 18) {
                        title
                        starRow(motion, look)
                        buttons(look)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    PartyView(
                        tutor: tutor, motion: motion,
                        width: min(box.size.width * 0.4, (box.size.height - 44) / 1.2), onHop: dance
                    )
                    .frame(maxHeight: .infinity, alignment: .bottom)
                }
                .padding(.horizontal, 40).padding(.vertical, 22)
                .frame(width: box.size.width, height: box.size.height)
            }
        }
        .foregroundColor(look.ink)
        .background(StageBackdrop(look: look, anchor: UnitPoint(x: 0.8, y: 1)))
        .clipped()
        .onAppear {
            let cheer = tutor.takeCheer()
            start = ProcessInfo.processInfo.systemUptime - (cheer == .arrive ? 0 : Self.settled)
            if cheer == .arrive { tutor.playStars() }
            if cheer == .dance { dance() }
        }
    }

    private var title: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(whole: tutor.popped.map { tutor.both("game.youPopped", $0) } ?? tutor.both("game.youFinished"))
                .font(.mon(tutor.bilingual ? 28 : 38)).fixedSize(horizontal: false, vertical: true)
            Text(tutor.lessonName(tutor.lessonID)).font(.mon(tutor.bilingual ? 20 : 26)).lineLimit(2)
        }
        .accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
    }

    private func starRow(_ motion: PartyMotion, _ look: StageLook) -> some View {
        let stars = tutor.stars
        let earned = stars.filter(\.earned).count
        return HStack(alignment: .top, spacing: 14) {
            ForEach(stars.indices, id: \.self) { index in
                VStack(spacing: 6) {
                    StarView(earned: stars[index].earned, look: look).frame(width: 82, height: 82)
                        .scaleEffect(stars[index].earned ? motion.star(index) : 1)
                    Text(whole: tutor.label(for: stars[index])).font(.mon(15)).multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(width: 116)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(tutor.t("game.starCount", earned, stars.count))
    }

    private func buttons(_ look: StageLook) -> some View {
        VStack(spacing: 10) {
            Button(tutor.control("nextLesson", stacked: true)) {
                tutor.openLesson(tutor.course.next(after: tutor.lessonID))
            }
            .buttonStyle(StageButtonStyle(look: look, primary: true)).keyboardShortcut(.defaultAction)
            HStack(spacing: 10) {
                if tutor.course.games.rounds[tutor.lessonID] != nil {
                    Button(
                        tutor.control(tutor.popped == nil ? "game.popLetters" : "game.popAgain", stacked: true),
                        action: tutor.openRound
                    ).buttonStyle(StageButtonStyle(look: look))
                }
                Button(tutor.control("tryAgain", stacked: true)) {
                    tutor.openLesson(tutor.lessonID, fresh: true)
                }
                .buttonStyle(StageButtonStyle(look: look))
            }
        }
        .frame(maxWidth: 400)
    }

    private func dance() {
        hop = ProcessInfo.processInfo.systemUptime
        start = min(start, ProcessInfo.processInfo.systemUptime - Self.settled)
        tutor.playDance()
    }
}
