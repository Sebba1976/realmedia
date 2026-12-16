import Foundation
import CoreGraphics
import ImageIO

// Render the existing blue remote graphic for Apple's required icon sizes using native Core Graphics.

let directory = CommandLine.arguments[1]
for size in [20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 192, 1024] {
    let context = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    context.scaleBy(x: CGFloat(size) / 192, y: CGFloat(size) / 192)
    func color(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat) { context.setFillColor(CGColor(red: r/255, green: g/255, blue: b/255, alpha: 1)) }
    color(17,24,39); context.fill(CGRect(x:0,y:0,width:192,height:192))
    color(57,91,187); context.addPath(CGPath(roundedRect: CGRect(x:57,y:25,width:78,height:142), cornerWidth:22, cornerHeight:22, transform:nil)); context.fillPath()
    color(230,237,249); context.fillEllipse(in:CGRect(x:69,y:80,width:54,height:54)); context.fillEllipse(in:CGRect(x:72,y:51,width:16,height:16)); context.fillEllipse(in:CGRect(x:104,y:51,width:16,height:16))
    color(57,91,187); context.move(to:CGPoint(x:89,y:122)); context.addLine(to:CGPoint(x:110,y:107)); context.addLine(to:CGPoint(x:89,y:92)); context.closePath(); context.fillPath()
    let url = URL(fileURLWithPath:directory).appendingPathComponent("icon-\(size).png")
    let destination = CGImageDestinationCreateWithURL(url as CFURL, "public.png" as CFString, 1, nil)!
    CGImageDestinationAddImage(destination, context.makeImage()!, nil); precondition(CGImageDestinationFinalize(destination))
}
