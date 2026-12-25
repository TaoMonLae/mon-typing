import Foundation

struct EngineMiss: Codable, Equatable {
    let count: Int
    let word: String
}

struct EngineLineStats: Codable, Equatable {
    let keys: Int
    let time: Double
}

struct EngineState: Codable, Equatable {
    let text: String
    let line: Int
    let finished: [Int]
    let position: Int
    let from: Int
    let to: Int
    let cluster: String
    let wanted: String
    let done: Bool
    let keys: Int
    let misses: Int
    let time: Double
    let wpm: Int
    let accuracy: Int
    let missed: [String: EngineMiss]
    let error: String?
    let typed: String?
    let lineStats: [EngineLineStats?]

    var mostMissed: [(key: String, value: EngineMiss)] {
        missed.sorted {
            $0.value.count == $1.value.count ? $0.key < $1.key : $0.value.count > $1.value.count
        }
    }
}

final class TypingEngine {
    private struct Options: Encodable {
        let lines: [String]
        let layout: [String: [String]]
        let wrongKey: String
    }

    private let session: OpaquePointer
    private(set) var state: EngineState

    static var now: Double { ProcessInfo.processInfo.systemUptime * 1_000 }

    init(lines: [String], layout: [String: [String]], wrongKey: String = "wait", saved: Data? = nil) {
        let options = Options(lines: lines, layout: layout.filter { $0.value.count == 2 }, wrongKey: wrongKey)
        let snapshot = saved.flatMap { String(data: $0, encoding: .utf8) } ?? ""
        guard let json = try? JSONEncoder().encode(options),
            let handle = mon_session_create(String(decoding: json, as: UTF8.self), snapshot)
        else {
            preconditionFailure("Invalid Mon Core session configuration")
        }
        session = handle
        state = Self.readState(handle)
    }

    deinit {
        mon_session_free(session)
    }

    private static func data(_ pointer: UnsafeMutablePointer<CChar>?) -> Data {
        guard let pointer else { preconditionFailure("Mon Core could not encode the session") }
        defer { mon_string_free(pointer) }
        return Data(bytes: pointer, count: strlen(pointer))
    }

    private static func readState(_ handle: OpaquePointer) -> EngineState {
        do {
            return try JSONDecoder().decode(EngineState.self, from: data(mon_state_json(handle)))
        } catch {
            preconditionFailure("Mon Core state contract mismatch: \(error)")
        }
    }

    @discardableResult
    func press(_ code: String, shifted: Bool = false, now: Double = TypingEngine.now) -> Bool? {
        let result = mon_press(session, code, shifted, now)
        guard result >= 0 else { return nil }
        state = Self.readState(session)
        return result == 1
    }

    func erase() {
        mon_erase(session)
        state = Self.readState(session)
    }

    func pause(now: Double = TypingEngine.now) {
        mon_pause(session, now)
        state = Self.readState(session)
    }

    func goTo(_ line: Int, now: Double = TypingEngine.now) {
        guard line >= 0 else { return }
        mon_go_to(session, UInt(line), now)
        state = Self.readState(session)
    }

    func restartLine(now: Double = TypingEngine.now) {
        mon_restart_line(session, now)
        state = Self.readState(session)
    }

    func snapshot() -> Data {
        Self.data(mon_snapshot_json(session))
    }

    func elapsed(now: Double = TypingEngine.now) -> Double {
        mon_elapsed(session, now)
    }
}
