// IDSR.app · partitura omului → o imagine: pagina k a unui PDF (PDFKit) ori o poză pe care pagina web n-o deschide (HEIC, TIFF)
import AppKit
import ImageIO
import PDFKit
import UniformTypeIdentifiers

struct UserError: Error { let text: String }

enum Render {
	static let longSide = 4000.0 // latura lungă a paginii desenate (~340 dpi la A4), ca în app/server/import.js

	static func png(_ image: CGImage) throws -> Data {
		let out = NSMutableData()
		guard let d = CGImageDestinationCreateWithData(out, UTType.png.identifier as CFString, 1, nil) else { throw UserError(text: "imaginea nu poate fi scrisă") }
		CGImageDestinationAddImage(d, image, nil)
		guard CGImageDestinationFinalize(d) else { throw UserError(text: "imaginea nu poate fi scrisă") }
		return out as Data
	}
	static func pdf(_ data: Data, page k: Int) throws -> (pages: Int, image: CGImage) {
		guard let doc = PDFDocument(data: data) else { throw UserError(text: "PDF-ul nu poate fi citit") }
		if doc.isLocked { throw UserError(text: "PDF-ul nu poate fi citit (e protejat cu parolă)") }
		let n = doc.pageCount
		guard n > 0, k >= 1, k <= n, let page = doc.page(at: k - 1) else { throw UserError(text: "PDF-ul are \(n) pagini") }
		let box = page.bounds(for: .cropBox), side = page.rotation % 180 != 0
		let w = side ? box.height : box.width, h = side ? box.width : box.height
		guard w > 0, h > 0 else { throw UserError(text: "pagina PDF nu poate fi desenată") }
		let s = longSide / max(w, h), W = Int((w * s).rounded(.up)), H = Int((h * s).rounded(.up))
		guard let c = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { throw UserError(text: "pagina PDF nu poate fi desenată") }
		c.setFillColor(gray: 1, alpha: 1); c.fill(CGRect(x: 0, y: 0, width: W, height: H))
		c.interpolationQuality = .high; c.setShouldSmoothFonts(false)
		c.scaleBy(x: s, y: s)
		page.draw(with: .cropBox, to: c)
		guard let image = c.makeImage() else { throw UserError(text: "pagina PDF nu poate fi desenată") }
		return (n, image)
	}
	// (întoarsă după eticheta aparatului foto, ca în orice program de poze)
	static func image(_ data: Data) throws -> Data {
		let opt: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 12000]
		guard let src = CGImageSourceCreateWithData(data as CFData, nil), let i = CGImageSourceCreateThumbnailAtIndex(src, 0, opt as CFDictionary) else { throw UserError(text: "fișierul nu e o imagine sau un PDF pe care să-l pot deschide") }
		return try png(i)
	}
}
