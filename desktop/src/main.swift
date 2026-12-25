// IDSR.app · fereastra nativă a aplicației: aceeași pagină ca în browser (app/web, din pachet), fără server, fără port și fără
// rețea. Pagina cere totul pe schema internă idsr:// (fișierele ei, /v2/motor, /v2/strat4, /v2/pdf, /v2/imagine, /disc/…), iar
// dialogurile, meniurile, discul și închiderea sunt ale sistemului
import AppKit
import UniformTypeIdentifiers
import WebKit

let IDSR_TYPE = UTType("app.idsr.partitura") ?? UTType(filenameExtension: "idsr")!

// --- schema idsr:// ---
final class Scheme: NSObject, WKURLSchemeHandler {
	let web = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL
	let engines = Engines()
	var allowed = Set<String>() // (căile alese de om: în dialog, din Finder, trase pe fereastră)
	private var live = Set<ObjectIdentifier>()
	private let work = DispatchQueue(label: "idsr.cereri", attributes: .concurrent)
	private static let MIME = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "svg": "image/svg+xml", "png": "image/png"]

	func webView(_ v: WKWebView, start task: WKURLSchemeTask) {
		let id = ObjectIdentifier(task), url = task.request.url!, post = task.request.httpMethod == "POST"
		live.insert(id)
		let q = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
		let arg: (String) -> String? = { n in q.first { $0.name == n }?.value }
		let path = url.path, may = arg("cale").map { allowed.contains($0) } ?? false, request = task.request
		work.async {
			var status = 200, type = "application/json; charset=utf-8", more: [String: String] = [:], body = Data()
			do {
				if post {
					let data = Scheme.body(request)
					switch path {
					case "/v2/motor": body = try self.engines.run("engine2", [], input: data)
					case "/v2/strat4": body = try self.engines.run("idsr-app", ["--brain"], input: data)
					case "/v2/pdf": let r = try Render.pdf(data, page: Int(arg("pagina") ?? "") ?? 0); body = try Render.png(r.image); type = "image/png"; more["X-Pagini"] = String(r.pages)
					case "/v2/imagine": body = try Render.image(data); type = "image/png"
					case "/disc/scrie":
						guard may, let p = arg("cale") else { throw UserError(text: "locul nu a fost ales de tine") }
						// (crc: suma de control a fișierului scris data trecută; alta pe disc = l-a schimbat altcineva)
						if let want = arg("crc"), let now = Scheme.crc(p), String(now) != want { body = Data(#"{"conflict":true}"#.utf8); break }
						do { try data.write(to: URL(fileURLWithPath: p), options: .atomic) } catch { throw UserError(text: error.localizedDescription) }
						body = Data(#"{"ok":true}"#.utf8)
					default: status = 404
					}
				} else if path == "/disc/citeste" {
					guard may, let p = arg("cale") else { throw UserError(text: "fișierul nu a fost ales de tine") }
					body = try Data(contentsOf: URL(fileURLWithPath: p)); type = "application/octet-stream"
				} else {
					let f = self.web.appendingPathComponent(path == "/partitura" || path == "/" ? "v2.html" : path).standardizedFileURL
					if f.path.hasPrefix(self.web.path + "/"), let t = Scheme.MIME[f.pathExtension.lowercased()], let d = try? Data(contentsOf: f) { body = d; type = t } else { status = 404 }
				}
			} catch {
				status = 422
				body = (try? JSONSerialization.data(withJSONObject: ["ok": false, "error": (error as? UserError)?.text ?? error.localizedDescription])) ?? Data()
			}
			more["Content-Type"] = type; more["Content-Length"] = String(body.count); more["Cache-Control"] = "no-store"
			let r = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: more)!
			DispatchQueue.main.async {
				guard self.live.remove(id) != nil else { return } // (pagina a renunțat la cerere)
				task.didReceive(r); task.didReceive(body); task.didFinish()
			}
		}
	}
	func webView(_ v: WKWebView, stop task: WKURLSchemeTask) { live.remove(ObjectIdentifier(task)) }
	private static func body(_ r: URLRequest) -> Data {
		if let b = r.httpBody { return b }
		guard let s = r.httpBodyStream else { return Data() }
		s.open(); defer { s.close() }
		var out = Data(), buf = [UInt8](repeating: 0, count: 1 << 16)
		while true { let n = s.read(&buf, maxLength: buf.count); if n <= 0 { break }; out.append(buf, count: n) }
		return out
	}
	private static func crc(_ path: String) -> UInt32? {
		guard let h = FileHandle(forReadingAtPath: path) else { return nil }
		defer { try? h.close() }
		guard let d = try? h.read(upToCount: 28), d.count == 28 else { return 0 }
		return d.suffix(4).reversed().reduce(0) { $0 << 8 | UInt32($1) }
	}
}

// --- fișierele trase pe fereastră: cu calea lor, ca să poată fi salvate la loc ---
final class Page: WKWebView {
	var dropped: (([URL]) -> Void)?
	private func files(_ s: NSDraggingInfo) -> [URL] { (s.draggingPasteboard.readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL]) ?? [] }
	override func draggingEntered(_ s: NSDraggingInfo) -> NSDragOperation { files(s).isEmpty ? super.draggingEntered(s) : .copy }
	override func draggingUpdated(_ s: NSDraggingInfo) -> NSDragOperation { files(s).isEmpty ? super.draggingUpdated(s) : .copy }
	override func performDragOperation(_ s: NSDraggingInfo) -> Bool { let l = files(s); if l.isEmpty { return super.performDragOperation(s) }; dropped?(l); return true }
}

final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandlerWithReply, WKUIDelegate, WKNavigationDelegate, NSMenuItemValidation {
	let scheme = Scheme()
	var window: NSWindow!, page: Page!
	var waiting: [URL] = [], ready = false, open = false, dirty = false, title = "", leaving = false

	func applicationWillFinishLaunching(_ n: Notification) { signal(SIGPIPE, SIG_IGN); NSWindow.allowsAutomaticWindowTabbing = false; NSApp.mainMenu = menu() }
	func applicationDidFinishLaunching(_ n: Notification) {
		let c = WKWebViewConfiguration()
		c.setURLSchemeHandler(scheme, forURLScheme: "idsr")
		c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "idsr")
		c.userContentController.addUserScript(WKUserScript(source: "window.IDSR_NATIVE = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
		c.mediaTypesRequiringUserActionForPlayback = []
		if #available(macOS 14.0, *) { c.preferences.inactiveSchedulingPolicy = .none } // (citirea merge înainte și cu fereastra acoperită)
		page = Page(frame: .zero, configuration: c)
		page.uiDelegate = self; page.navigationDelegate = self
		page.dropped = { [weak self] l in self?.openURLs(l) }
		window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 860), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
		window.title = "IDSR"; window.minSize = NSSize(width: 760, height: 520); window.isReleasedWhenClosed = false
		window.contentView = page; window.delegate = self; window.center(); window.setFrameAutosaveName("IDSR")
		window.makeKeyAndOrderFront(nil); window.makeFirstResponder(page)
		NSApp.activate(ignoringOtherApps: true)
		page.load(URLRequest(url: URL(string: "idsr://app/partitura")!))
	}
	func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { true }
	func applicationWillTerminate(_ n: Notification) { scheme.engines.stop() }

	// --- deschiderea: din Finder (dublu-click), din meniu, din pagină, trase pe fereastră ---
	func application(_ a: NSApplication, open urls: [URL]) { openURLs(urls) }
	private func listed(_ l: [URL]) -> [[String: String]] {
		l.filter { $0.isFileURL }.map { u in
			let p = u.standardizedFileURL.path
			scheme.allowed.insert(p); NSDocumentController.shared.noteNewRecentDocumentURL(u)
			return ["path": p, "name": (p as NSString).lastPathComponent]
		}
	}
	func openURLs(_ l: [URL]) {
		guard ready else { waiting += l; return }
		window.makeKeyAndOrderFront(nil)
		js("await IDSRapp.open(files)", ["files": listed(l)])
	}
	@discardableResult private func js(_ code: String, _ args: [String: Any] = [:], done: ((Any?) -> Void)? = nil) -> Bool {
		page.callAsyncJavaScript(code, arguments: args, in: nil, in: .page) { r in done?(try? r.get()) }
		return true
	}

	// --- proba automată a pachetului (desktop/probe.sh): IDSR_PROBE = un fișier JS rulat în pagină, IDSR_PROBE_DIR = dosarul în care
	// „salvezi” fără dialog și în care ajunge rezultatul. Fără aceste variabile de mediu nu există ---
	private let probe = ProcessInfo.processInfo.environment["IDSR_PROBE"], probeDir = ProcessInfo.processInfo.environment["IDSR_PROBE_DIR"] ?? ""
	private func runProbe() {
		guard let p = probe, let code = try? String(contentsOfFile: p, encoding: .utf8) else { return }
		page.callAsyncJavaScript(code, arguments: [:], in: nil, in: .page) { r in
			var text = ""
			switch r { case .success(let v): text = v as? String ?? "null"; case .failure(let e): text = "{\"eroare\":\"\((e as NSError).userInfo["WKJavaScriptExceptionMessage"] as? String ?? e.localizedDescription)\"}" }
			if self.dirty { self.leaving = true } // (nimeni nu e aici să răspundă la întrebarea de salvare)
			let done = { try? text.write(toFile: self.probeDir + "/rezultat.json", atomically: true, encoding: .utf8); NSApp.terminate(nil) }
			self.page.takeSnapshot(with: nil) { i, _ in
				if let t = i?.tiffRepresentation, let b = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) { try? b.write(to: URL(fileURLWithPath: self.probeDir + "/ecran.png")) }
				_ = done()
			}
		}
	}

	// --- ce cere pagina ---
	func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
		guard let b = m.body as? [String: Any], let action = b["action"] as? String else { return reply(nil, "cerere necunoscută") }
		switch action {
		case "ready": ready = true; let l = waiting; waiting = []; reply(listed(l), nil); runProbe()
		case "state":
			title = b["title"] as? String ?? ""; dirty = b["dirty"] as? Bool ?? false; open = b["open"] as? Bool ?? false
			let path = b["path"] as? String
			window.representedURL = path.map { URL(fileURLWithPath: $0) }
			window.title = path.map { ($0 as NSString).lastPathComponent } ?? (title.isEmpty ? "IDSR" : title)
			window.isDocumentEdited = dirty
			reply(nil, nil)
		case "open":
			let p = NSOpenPanel()
			p.allowsMultipleSelection = true; let scribe = b["kind"] as? String == "scrib"
			p.allowedContentTypes = scribe ? [UTType(filenameExtension: "scrib") ?? .data] : [IDSR_TYPE, .pdf, .image]; p.message = scribe ? "Alege un profil de scrib (.scrib)" : "Alege un PDF, imagini sau o partitură salvată (.idsr)"
			p.beginSheetModal(for: window) { r in reply(r == .OK ? self.listed(p.urls) : [], nil) }
		case "where":
			if probe != nil { return reply(listed([URL(fileURLWithPath: probeDir + "/" + (b["name"] as? String ?? "partitura"))])[0], nil) }
			let kind = b["kind"] as? String ?? "idsr", p = NSSavePanel()
			p.nameFieldStringValue = b["name"] as? String ?? "partitura"
			p.allowedContentTypes = [kind == "idsr" ? IDSR_TYPE : UTType(filenameExtension: kind) ?? .data]
			p.canCreateDirectories = true; p.isExtensionHidden = false
			p.beginSheetModal(for: window) { r in
				guard r == .OK, let u = p.url else { return reply(nil, nil) }
				reply(self.listed([u])[0], nil)
			}
		default: reply(nil, "cerere necunoscută: " + action)
		}
	}
	func webView(_ v: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping (Bool) -> Void) {
		let a = NSAlert(); a.messageText = m; a.addButton(withTitle: "Da"); a.addButton(withTitle: "Nu")
		a.beginSheetModal(for: window) { done($0 == .alertFirstButtonReturn) }
	}
	// (nimic din afara pachetului nu se încarcă în fereastră)
	func webView(_ v: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) { decisionHandler(["idsr", "blob"].contains(a.request.url?.scheme ?? "") ? .allow : .cancel) }
	func webViewWebContentProcessDidTerminate(_ v: WKWebView) { ready = false; v.reload() } // (partitura e în salvarea automată)

	// --- închiderea: întreabă dacă fișierul are modificări nesalvate; oricum, copia automată rămâne ---
	func windowShouldClose(_ w: NSWindow) -> Bool { NSApp.terminate(nil); return false }
	func applicationShouldTerminate(_ a: NSApplication) -> NSApplication.TerminateReply {
		if leaving { return .terminateNow }
		guard ready else { return .terminateNow }
		func finish() { // (ultima scriere automată, cel mult 3 secunde)
			var sent = false
			let go = { if !sent { sent = true; self.leaving = true; NSApp.reply(toApplicationShouldTerminate: true) } }
			js("await IDSRapp.idle()") { _ in go() }
			DispatchQueue.main.asyncAfter(deadline: .now() + 3) { go() }
		}
		guard open && dirty else { finish(); return .terminateLater }
		let q = NSAlert()
		q.messageText = "Salvezi partitura „\(title)” într-un fișier .idsr?"
		q.informativeText = "Dacă nu, corecturile rămân doar în „Partiturile mele”, pe acest calculator."
		q.addButton(withTitle: "Salvează"); q.addButton(withTitle: "Anulează"); q.addButton(withTitle: "Nu salva")
		q.beginSheetModal(for: window) { r in
			if r == .alertSecondButtonReturn { return NSApp.reply(toApplicationShouldTerminate: false) }
			if r == .alertThirdButtonReturn { return finish() }
			q.window.orderOut(nil)
			self.js("return await IDSRapp.save()") { ok in if ok as? Bool == true { finish() } else { NSApp.reply(toApplicationShouldTerminate: false) } }
		}
		return .terminateLater
	}

	// --- meniurile ---
	@objc func pickFiles(_ s: Any?) { js("await IDSRapp.pick()") }
	@objc func saveFile(_ s: Any?) { js("await IDSRapp.save()") }
	@objc func saveFileAs(_ s: Any?) { js("await IDSRapp.saveAs()") }
	@objc func exportXml(_ s: Any?) { js("await IDSRapp.xml()") }
	@objc func exportMidi(_ s: Any?) { js("await IDSRapp.midi()") }
	@objc func undoEdit(_ s: Any?) { js("IDSRapp.undo()") }
	@objc func redoEdit(_ s: Any?) { js("IDSRapp.redo()") }
	func validateMenuItem(_ i: NSMenuItem) -> Bool {
		guard let a = i.action else { return true }
		if a == #selector(saveFile) { return ready && open && dirty }
		if [#selector(saveFileAs), #selector(exportXml), #selector(exportMidi), #selector(undoEdit), #selector(redoEdit)].contains(a) { return ready && open }
		return a == #selector(pickFiles) ? ready : true
	}
	private func menu() -> NSMenu {
		let bar = NSMenu()
		func sub(_ t: String, _ items: [NSMenuItem]) { let m = NSMenu(title: t), i = NSMenuItem(); items.forEach(m.addItem); i.submenu = m; bar.addItem(i) }
		func item(_ t: String, _ a: Selector, _ k: String = "", shift: Bool = false, mine: Bool = false) -> NSMenuItem { let i = NSMenuItem(title: t, action: a, keyEquivalent: k); if shift { i.keyEquivalentModifierMask = [.command, .shift] }; if mine { i.target = self }; return i }
		let line = { NSMenuItem.separator() }
		sub("IDSR", [item("Despre IDSR", #selector(NSApplication.orderFrontStandardAboutPanel(_:))), line(), item("Ascunde IDSR", #selector(NSApplication.hide(_:)), "h"), item("Arată tot", #selector(NSApplication.unhideAllApplications(_:))), line(), item("Închide IDSR", #selector(NSApplication.terminate(_:)), "q")])
		sub("Fișier", [item("Deschide…", #selector(pickFiles), "o", mine: true), line(), item("Salvează", #selector(saveFile), "s", mine: true), item("Salvează ca…", #selector(saveFileAs), "s", shift: true, mine: true), line(), item("Exportă MusicXML…", #selector(exportXml), "e", mine: true), item("Exportă MIDI…", #selector(exportMidi), "e", shift: true, mine: true), line(), item("Închide fereastra", #selector(NSWindow.performClose(_:)), "w")])
		sub("Editare", [item("Înapoi", #selector(undoEdit), "z", mine: true), item("Înainte", #selector(redoEdit), "z", shift: true, mine: true), line(), item("Copiază", #selector(NSText.copy(_:)), "c"), item("Lipește", #selector(NSText.paste(_:)), "v")])
		sub("Fereastră", [item("Minimizează", #selector(NSWindow.performMiniaturize(_:)), "m"), item("Tot ecranul", #selector(NSWindow.toggleFullScreen(_:)), "f", shift: true)])
		return bar
	}
}

let app = NSApplication.shared, delegate = App()
app.setActivationPolicy(.regular)
app.delegate = delegate
app.run()
