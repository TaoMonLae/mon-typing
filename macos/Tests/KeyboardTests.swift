import AppKit
import XCTest

@testable import MonTyping

final class KeyboardTests: XCTestCase {
    private final class PracticeWindow: NSWindow {
        var focused = true
        override var isKeyWindow: Bool { focused }
        override func sendEvent(_ event: NSEvent) {}
    }

    @MainActor
    func testOnlyActiveExerciseReceivesTypingEvents() async throws {
        let window = PracticeWindow(
            contentRect: NSRect(x: 0, y: 0, width: 100, height: 100),
            styleMask: [.titled], backing: .buffered, defer: false)
        let listener = KeyCapture.Listener()
        defer { listener.stop() }
        var presses: [String] = []
        listener.capture = KeyCapture(
            enabled: true,
            onPress: { code, shift in
                presses.append((shift ? "Shift+" : "") + code)
            }, onShift: { _ in }, onEscape: { presses.append("Escape") })
        window.contentView = listener

        func key(_ code: UInt16, _ flags: NSEvent.ModifierFlags = [], repeated: Bool = false) throws {
            let event = try XCTUnwrap(
                NSEvent.keyEvent(
                    with: .keyDown, location: .zero, modifierFlags: flags, timestamp: 0,
                    windowNumber: window.windowNumber, context: nil, characters: "u",
                    charactersIgnoringModifiers: "u",
                    isARepeat: repeated, keyCode: code
                ))
            NSApp.sendEvent(event)
        }
        try key(32)
        try key(3, .shift)
        try key(3, .option)
        try key(32, repeated: true)
        try key(51, repeated: true)
        try key(53)
        window.focused = false
        try key(32)
        window.focused = true
        listener.capture = nil
        try key(32)
        XCTAssertEqual(presses, ["KeyU", "Shift+KeyF", "Backspace", "Escape"])
    }

    func testPhysicalLetterPositions() {
        let keys: [UInt16] = [
            12, 13, 14, 15, 17, 16, 32, 34, 31, 35, 0, 1, 2, 3, 5, 4, 38, 40, 37, 6, 7, 8, 9, 11, 45, 46,
        ]
        XCTAssertEqual(keys.compactMap(MacKey.code), "QWERTYUIOPASDFGHJKLZXCVBNM".map { "Key\($0)" })
    }

    func testPhysicalNumberAndSymbolPositions() {
        let digits: [UInt16] = [18, 19, 20, 21, 23, 22, 26, 28, 25, 29]
        XCTAssertEqual(digits.compactMap(MacKey.code), "1234567890".map { "Digit\($0)" })
        let symbols: [UInt16] = [50, 10, 27, 24, 33, 30, 42, 41, 39, 43, 47, 44]
        XCTAssertEqual(
            symbols.compactMap(MacKey.code),
            [
                "Backquote", "Backquote", "Minus", "Equal", "BracketLeft", "BracketRight",
                "Backslash", "Semicolon", "Quote", "Comma", "Period", "Slash",
            ])
    }

    func testPracticeControls() {
        XCTAssertEqual(MacKey.code(49), "Space")
        XCTAssertEqual(MacKey.code(51), "Backspace")
        XCTAssertEqual(MacKey.code(53), "Escape")
        for key: UInt16 in [36, 48, 55, 56, 59, 60, 123, 124, 125, 126, 255] {
            XCTAssertNil(MacKey.code(key))
        }
    }
}
