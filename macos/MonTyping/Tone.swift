import AppKit

struct Tone {
    static let right = Tone(named: "Tink")
    static let wrong = Tone(named: "Funk")
    static let pop = Tone(from: 760, to: 130)
    static let stars = [523.0, 659, 784].map { Tone(from: $0) }

    private static let rate = 44_100
    private static let length = 0.12
    private static let glide = 0.09
    private static let loudness = 0.16
    private let sound: NSSound?

    init(from start: Double, to end: Double? = nil) {
        sound = NSSound(data: Self.wave(from: start, to: end ?? start))
    }

    init(named name: String) {
        sound = NSSound(named: name)
    }

    func play() {
        sound?.stop()
        sound?.play()
    }

    static func wave(from start: Double, to end: Double) -> Data {
        var phase = 0.0
        let samples = (0..<Int(Double(rate) * length)).map { index -> Int16 in
            let time = Double(index) / Double(rate)
            let pitch = start * pow(end / start, min(1, time / glide))
            phase += 2 * .pi * pitch / Double(rate)
            let fade = pow(0.002, time / length) * min(1, time / 0.002)
            return Int16(sin(phase) * fade * loudness * Double(Int16.max))
        }
        let size = samples.count * 2
        var data = Data()
        func add<Value: FixedWidthInteger>(_ value: Value) {
            withUnsafeBytes(of: value.littleEndian) { data.append(contentsOf: $0) }
        }
        data.append(contentsOf: "RIFF".utf8)
        add(UInt32(36 + size))
        data.append(contentsOf: "WAVEfmt ".utf8)
        add(UInt32(16))
        add(UInt16(1))
        add(UInt16(1))
        add(UInt32(rate))
        add(UInt32(rate * 2))
        add(UInt16(2))
        add(UInt16(16))
        data.append(contentsOf: "data".utf8)
        add(UInt32(size))
        samples.forEach { add($0) }
        return data
    }
}
