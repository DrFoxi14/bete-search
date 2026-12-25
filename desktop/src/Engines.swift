// IDSR.app · binarele C++ din pachet (engine2, idsr-app), pornite câte unul pe cerere: corpul pe stdin, răspunsul pe stdout.
// La ieșirea din aplicație nu rămâne niciunul: stop() le închide pe toate și nu mai pornește altele
import Foundation

final class Engines {
	private let lock = NSLock()
	private var running = Set<Process>(), closed = false
	private let limit: TimeInterval = 90

	func run(_ name: String, _ args: [String], input: Data) throws -> Data {
		let p = Process(), i = Pipe(), o = Pipe(), e = Pipe()
		p.executableURL = Bundle.main.bundleURL.appendingPathComponent("Contents/Helpers/" + name)
		p.arguments = args; p.standardInput = i; p.standardOutput = o; p.standardError = e
		try lock.withLock { if closed { throw UserError(text: "aplicația se închide") }; try p.run(); running.insert(p) }
		defer { lock.withLock { _ = running.remove(p) } }
		let stop = DispatchWorkItem { kill(p.processIdentifier, SIGKILL) }
		DispatchQueue.global().asyncAfter(deadline: .now() + limit, execute: stop)
		var err = Data()
		let g = DispatchGroup()
		DispatchQueue.global().async(group: g) { try? i.fileHandleForWriting.write(contentsOf: input); try? i.fileHandleForWriting.close() }
		DispatchQueue.global().async(group: g) { err = e.fileHandleForReading.readDataToEndOfFile() }
		let out = o.fileHandleForReading.readDataToEndOfFile()
		g.wait(); p.waitUntilExit(); stop.cancel()
		if p.terminationStatus != 0 && out.isEmpty { throw UserError(text: String(decoding: err.prefix(300), as: UTF8.self).isEmpty ? "\(name) s-a oprit (cod \(p.terminationStatus))" : String(decoding: err.prefix(300), as: UTF8.self)) }
		return out
	}
	func stop() {
		let l: [Process] = lock.withLock { closed = true; return Array(running) }
		for p in l where p.isRunning { kill(p.processIdentifier, SIGKILL) }
		for p in l { p.waitUntilExit() }
	}
}
