// unealtă de test (nu intră în pachet): render-cli in.pdf <prefix> → <prefix>-<k>.pgm, paginile desenate exact ca în IDSR.app
import CoreGraphics
import Foundation
@main struct CLI { static func main() throws {
	let a = CommandLine.arguments, d = try Data(contentsOf: URL(fileURLWithPath: a[1]))
	var k = 1, n = 1
	while k <= n {
		let r = try Render.pdf(d, page: k); n = r.pages
		let i = r.image, b = i.dataProvider!.data! as Data; var out = Data("P5\n\(i.width) \(i.height)\n255\n".utf8)
		for y in 0..<i.height { out.append(b[y * i.bytesPerRow..<y * i.bytesPerRow + i.width]) }
		try out.write(to: URL(fileURLWithPath: "\(a[2])-\(k).pgm")); k += 1
	}
} }
