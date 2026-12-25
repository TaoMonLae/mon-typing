enum HeatLevel: CaseIterable {
    case none, low, some, more, most

    init(percent: Int?) {
        guard let percent else {
            self = .none
            return
        }
        switch percent {
        case ..<2: self = .low
        case ..<5: self = .some
        case ..<10: self = .more
        default: self = .most
        }
    }

    var label: String {
        switch self {
        case .none: return "heatNone"
        case .low: return "heatLow"
        case .some: return "heatSome"
        case .more: return "heatMore"
        case .most: return "heatMost"
        }
    }
}

struct KeyReport {
    struct Mistake {
        let glyph: String
        let percent: Int
        let typed: String?
    }

    static let letters = "ကခဂဃၚစဆဇၛညဋဌဍဎဏတထဒဓနပဖဗဘမယရလဝသဟဠၜအၝ".unicodeScalars.map(String.init)

    let weak: [Mistake]
    let heading: String
    let known: Int
    private let rates: [String: Int]
    private let available: Set<String>
    var hasData: Bool { !rates.isEmpty }

    init(stats: [String: Progress.KeyStat], layout: KeyLayout, course: Course) {
        let pairs = course.rows.joined().compactMap { layout[$0] }
        let outputs = Set(pairs.joined()).subtracting([""])
        available = outputs
        let valid = stats.filter { outputs.contains($0.key) && $0.key.unicodeScalars.count == 1 }
        known = Self.letters.filter { valid[$0]?.isKnown == true }.count
        rates = valid.filter { $0.key != " " }.compactMapValues(\.missRate)

        let ranked = rates.compactMap { glyph, percent -> Mistake? in
            guard HeatLevel(percent: percent) != .low, let stat = valid[glyph] else { return nil }
            let usual = stat.typed.filter {
                $0.value > 0 && $0.key != glyph && outputs.contains($0.key)
            }.max {
                $0.value == $1.value ? $0.key > $1.key : $0.value < $1.value
            }
            return Mistake(glyph: glyph, percent: percent, typed: usual?.key)
        }.sorted {
            $0.percent == $1.percent ? $0.glyph < $1.glyph : $0.percent > $1.percent
        }
        weak = Array(ranked.prefix(5))

        let misses = valid.values.reduce(0) { $0 + $1.misses }
        let missedShift = pairs.reduce(0) { total, pair in
            guard let plain = pair.first, let shifted = pair.last, plain != shifted,
                let stat = valid[shifted]
            else { return total }
            return total + min(stat.misses, stat.typed[plain] ?? 0)
        }
        heading = weak.isEmpty ? "strongKeys" : missedShift > misses / 2 ? "shiftMistakes" : "weakKeys"
    }

    func peak(for pair: [String]) -> (glyph: String, shifted: Bool, percent: Int?) {
        let plain = pair.first ?? ""
        let shifted = pair.last ?? ""
        if let upper = rates[shifted], upper > (rates[plain] ?? -1) {
            return (shifted, true, upper)
        }
        return (plain, false, rates[plain])
    }

    func drill(in course: Course) -> [String] {
        guard !weak.isEmpty else { return [] }
        let lines = course.lessons.values.filter { $0.stage == "words" }.flatMap(\.lines)
        let words = Set(lines.flatMap { $0.split(separator: " ").map(String.init) })
            .filter { word in word.unicodeScalars.allSatisfy { available.contains(String($0)) } }
            .sorted { ($0.unicodeScalars.count, $0) < ($1.unicodeScalars.count, $1) }
        let limit = 8
        let groups = weak.map { mistake -> [String] in
            let matches = words.lazy.filter { word in
                word.unicodeScalars.contains { String($0) == mistake.glyph }
            }.prefix(limit)
            return matches.isEmpty ? [mistake.glyph] : Array(matches)
        }
        var result: [String] = []
        for index in 0..<limit {
            for group in groups where group.indices.contains(index) && !result.contains(group[index]) {
                result.append(group[index])
                if result.count == limit { return result }
            }
        }
        return result
    }
}
