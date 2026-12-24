import CoreImage
import Foundation
import ImageIO
import Vision

// This worker only accepts raster bytes over stdin and emits PNG bytes over
// stdout. It has no user-supplied path, URL, file access or network interface.
let maxInput = 16 * 1024 * 1024
let maxPixels = 16_000_000
let maxDimension = 8192

func fail(_ code: String) -> Never {
    FileHandle.standardError.write(Data((code + "\n").utf8))
    exit(1)
}

guard #available(macOS 14.0, *) else { fail("unsupported") }
let input = FileHandle.standardInput.readDataToEndOfFile()
guard !input.isEmpty, input.count <= maxInput else { fail("input_limit") }
guard let source = CGImageSourceCreateWithData(input as CFData, nil),
      CGImageSourceGetCount(source) == 1,
      let type = CGImageSourceGetType(source) as String?,
      ["public.png", "public.jpeg", "org.webmproject.webp", "public.avif", "com.compuserve.gif", "com.microsoft.bmp"].contains(type),
      let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
      let width = props[kCGImagePropertyPixelWidth] as? Int,
      let height = props[kCGImagePropertyPixelHeight] as? Int else { fail("invalid_image") }
guard width > 0, height > 0, width <= maxDimension, height <= maxDimension,
      width <= maxPixels / height else { fail("pixel_limit") }

// Normalize EXIF orientation to the same displayed pixel orientation as the
// browser, without downsampling or cropping the original image.
let options: [CFString: Any] = [
    kCGImageSourceCreateThumbnailFromImageAlways: true,
    kCGImageSourceCreateThumbnailWithTransform: true,
    kCGImageSourceThumbnailMaxPixelSize: max(width, height),
    kCGImageSourceShouldCacheImmediately: true,
]
guard let original = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
      original.width * original.height == width * height else { fail("invalid_image") }

do {
    let handler = VNImageRequestHandler(cgImage: original, options: [:])
    let request = VNGenerateForegroundInstanceMaskRequest()
    try handler.perform([request])
    guard let mask = request.results?.first, !mask.allInstances.isEmpty else { fail("no_foreground") }
    let cutout = try mask.generateMaskedImage(ofInstances: mask.allInstances, from: handler, croppedToInstancesExtent: false)
    let image = CIImage(cvPixelBuffer: cutout)
    let extent = image.extent
    guard Int(extent.width) == original.width, Int(extent.height) == original.height,
          let colorSpace = CGColorSpace(name: CGColorSpace.sRGB) else { fail("invalid_result") }
    let context = CIContext()
    var raster = [UInt8](repeating: 0, count: original.width * original.height * 4)
    raster.withUnsafeMutableBytes { bytes in
        context.render(image, toBitmap: bytes.baseAddress!, rowBytes: original.width * 4,
                       bounds: extent, format: .RGBA8, colorSpace: colorSpace)
    }
    var transparent = false
    var foreground = false
    for i in stride(from: 3, to: raster.count, by: 4) {
        transparent = transparent || raster[i] == 0
        foreground = foreground || raster[i] > 0
        if transparent && foreground { break }
    }
    guard transparent && foreground else { fail("no_cutout") }
    guard let png = context.pngRepresentation(of: image, format: .RGBA8, colorSpace: colorSpace) else { fail("invalid_result") }
    FileHandle.standardOutput.write(png)
} catch {
    fail("processing_failed")
}
