// iconița IDSR.app: desenată, nu descărcată (rulată la construcție): cinci linii de portativ, o notă și bifa măsurii dovedite
import AppKit
let dir = CommandLine.arguments[1]
for (name, px) in [("16x16", 16), ("16x16@2x", 32), ("32x32", 32), ("32x32@2x", 64), ("128x128", 128), ("128x128@2x", 256), ("256x256", 256), ("256x256@2x", 512), ("512x512", 512), ("512x512@2x", 1024)] {
	let c = CGContext(data: nil, width: px, height: px, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
	c.scaleBy(x: CGFloat(px) / 1024, y: CGFloat(px) / 1024)
	let color = { (h: Int) in CGColor(srgbRed: CGFloat(h >> 16 & 255) / 255, green: CGFloat(h >> 8 & 255) / 255, blue: CGFloat(h & 255) / 255, alpha: 1) }
	c.addPath(CGPath(roundedRect: CGRect(x: 100, y: 100, width: 824, height: 824), cornerWidth: 186, cornerHeight: 186, transform: nil)); c.clip()
	c.setFillColor(color(0xF7F6F2)); c.fill(CGRect(x: 0, y: 0, width: 1024, height: 1024))
	c.setFillColor(color(0xBFE5CB)); c.fill(CGRect(x: 512, y: 300, width: 412, height: 424))
	c.setStrokeColor(color(0x55524A)); c.setLineWidth(px < 64 ? 26 : 14)
	for i in 0..<5 { let y = 340 + CGFloat(i) * 86; c.move(to: CGPoint(x: 100, y: y)); c.addLine(to: CGPoint(x: 924, y: y)) }
	c.strokePath()
	c.setFillColor(color(0x111111)); c.saveGState(); c.translateBy(x: 340, y: 426); c.rotate(by: 0.38); c.fillEllipse(in: CGRect(x: -96, y: -68, width: 192, height: 136)); c.restoreGState()
	c.fill(CGRect(x: 404, y: 440, width: 28, height: 380))
	c.setStrokeColor(color(0x16A34A)); c.setLineWidth(72); c.setLineCap(.round); c.setLineJoin(.round)
	c.move(to: CGPoint(x: 590, y: 500)); c.addLine(to: CGPoint(x: 684, y: 410)); c.addLine(to: CGPoint(x: 850, y: 630)); c.strokePath()
	try NSBitmapImageRep(cgImage: c.makeImage()!).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: dir + "/icon_\(name).png"))
}
