import AppKit
import CoreText
import SwiftUI

typealias KeyLayout = [String: [String]]

struct Course: Decodable {
    struct Stage: Decodable, Identifiable {
        struct Group: Decodable {
            let name: String
            let lessons: [String]
        }
        let id: String
        let name: String
        let mon: String
        let level: String
        let groups: [Group]
        var ids: [String] { groups.flatMap(\.lessons) }
        var symbol: String {
            switch id {
            case "alphabet": return "textformat.abc"
            case "vowels": return "character"
            case "words": return "textformat"
            case "proverbs": return "quote.bubble"
            case "sentences": return "text.alignleft"
            case "paragraphs": return "paragraphsign"
            default: return "doc.text"
            }
        }
    }

    struct Lesson: Decodable {
        let stage: String
        let title: String
        let lines: [String]
        let credit: String?
        let pages: [Int]?
        var continuous: Bool { stage == "paragraphs" || stage == "articles" }

        func matches(_ query: String) -> Bool {
            let text = query.trimmingCharacters(in: .whitespacesAndNewlines)
                .replacingOccurrences(of: "\u{1004}", with: "\u{105A}", options: .literal)
            guard !text.isEmpty else { return true }
            let numbered = "၀၁၂၃၄၅၆၇၈၉".enumerated().reduce(text) { result, digit in
                result.replacingOccurrences(of: String(digit.element), with: String(digit.offset))
            }
            return title.range(of: numbered, options: .literal) != nil
                || title.range(of: text, options: .literal) != nil
                || lines.contains { $0.range(of: text, options: .literal) != nil }
        }
    }
    struct Goal: Decodable {
        let wpm: Int
        let accuracy: Int
    }

    let stages: [Stage]
    let lessons: [String: Lesson]
    let goals: [String: Goal]
    let layouts: [String: KeyLayout]
    let rows: [[String]]
    let fingers: [String: String]
    let labels: [String: [String: String]]
    let minutes: [Int]
    let sources: [String]
    let minimumKeys: Int
    let games: GameData

    var ids: [String] { stages.flatMap(\.ids) }
    func next(after id: String) -> String {
        let all = ids
        guard let i = all.firstIndex(of: id) else { return all[0] }
        return all[(i + 1) % all.count]
    }

    static func load() throws -> Course {
        guard let url = Bundle.main.url(forResource: "Course", withExtension: "json") else {
            throw CocoaError(.fileNoSuchFile)
        }
        let course = try JSONDecoder().decode(Course.self, from: Data(contentsOf: url))
        guard !course.ids.isEmpty,
            course.ids.allSatisfy({ course.lessons[$0]?.lines.isEmpty == false }),
            course.layouts["anonta"] != nil, course.layouts["a1"] != nil,
            GameKind.allCases.allSatisfy({ !course.games.levels($0).isEmpty })
        else {
            throw CocoaError(.fileReadCorruptFile)
        }
        return course
    }
}

struct KeyHint {
    let code: String
    let shifted: Bool
    let finger: String
    let name: String

    init(glyph: String, map: KeyLayout, course: Course) {
        let found = course.rows.joined().first { map[$0]?.contains(glyph) == true } ?? ""
        code = found
        shifted = map[found]?.first != glyph
        finger = course.fingers[found] ?? "TH"
        name = Self.name(for: found)
    }

    static func name(for code: String) -> String {
        let punctuation = [
            "Backquote": "`", "Minus": "-", "Equal": "=", "BracketLeft": "[", "BracketRight": "]",
            "Backslash": "\\", "Semicolon": ";", "Quote": "'", "Comma": ",", "Period": ".", "Slash": "/",
        ]
        return punctuation[code]
            ?? code.replacingOccurrences(of: "Digit", with: "").replacingOccurrences(of: "Key", with: "")
    }
}

enum MonFont {
    static func label(_ text: String, size: CGFloat) -> Font {
        text.unicodeScalars.contains { (0x1000...0x109F).contains($0.value) } ? .mon(size) : .system(size: size)
    }

    static func register() {
        for name in ["MyanSans-Regular", "NotoSansMyanmar"] {
            guard let file = Bundle.main.url(forResource: name, withExtension: "woff2") else { continue }
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
    }
    static func native(_ size: CGFloat) -> NSFont {
        let fallback = NSFontDescriptor(name: "NotoSansMyanmar-Regular", size: size)
        let descriptor = NSFontDescriptor(name: "Z11MyanSans", size: size).addingAttributes([
            .cascadeList: [fallback]
        ])
        return NSFont(descriptor: descriptor, size: size) ?? NSFont.systemFont(ofSize: size)
    }
}

extension Font {
    static func mon(_ size: CGFloat) -> Font {
        Font(MonFont.native(size))
    }
}
