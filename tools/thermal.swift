// 사진을 열화상(깊이 지도)처럼 칠한 그림을 만든다. 가까운 곳은 붉게, 먼 곳은 푸르게.
// 실제 거리를 잰 것이 아니라, 인물·사물의 윤곽과 밝기로 그럴듯하게 만든 값이다.
// 사용법: swift tools/thermal.swift 원본.jpg 결과.jpg [풍경]
// 끝에 "풍경"을 붙이면 배경의 구름, 수평선, 물결까지 살린다.
import CoreImage
import CoreImage.CIFilterBuiltins
import Foundation
import Vision

let arguments = CommandLine.arguments
guard arguments.count >= 3,
      let source = CIImage(contentsOf: URL(fileURLWithPath: arguments[1])) else {
  fatalError("사용법: swift tools/thermal.swift 원본 결과")
}
let scenery = arguments.count > 3
let extent = source.extent
let width = Int(extent.width)
let height = Int(extent.height)
let context = CIContext(options: [.workingColorSpace: NSNull()])

// 흑백 한 채널로 읽는다. 첫 줄이 그림의 맨 윗줄이다.
func values(_ image: CIImage) -> [Float] {
  var bytes = [UInt8](repeating: 0, count: width * height * 4)
  context.render(image, toBitmap: &bytes, rowBytes: width * 4, bounds: extent, format: .RGBA8, colorSpace: nil)
  return (0..<width * height).map { Float(bytes[$0 * 4]) / 255 }
}

func blur(_ image: CIImage, _ ratio: CGFloat) -> CIImage {
  image.clampedToExtent().applyingGaussianBlur(sigma: Double(extent.width * ratio)).cropped(to: extent)
}

// 주인공(인물·사물)의 윤곽
let request = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: source)
try handler.perform([request])
var mask = CIImage(color: .black).cropped(to: extent)
if let result = request.results?.first {
  let buffer = try result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler)
  mask = CIImage(cvPixelBuffer: buffer, options: [.colorSpace: NSNull()])
}

let gray = source.applyingFilter("CIPhotoEffectMono")
let shape = values(blur(mask, 0.002))     // 또렷한 윤곽
let near = values(blur(mask, 0.035))      // 윤곽에서 안쪽으로 갈수록 커진다
let round = values(blur(mask, 0.11))      // 덩어리의 가운데가 가장 크다
let detail = values(blur(gray, 0.008))
let broad = values(blur(gray, 0.07))
let fine = values(blur(gray, 0.003))     // 이목구비, 바큇살 같은 잔무늬
let around = values(blur(gray, 0.03))

// Spectral 색 띠: 0(멀다, 보라) → 1(가깝다, 빨강)
let stops: [(Float, Float, Float)] = [
  (94, 79, 162), (50, 136, 189), (102, 194, 165), (171, 221, 164), (230, 245, 152), (255, 255, 191),
  (254, 224, 139), (253, 174, 97), (244, 109, 67), (213, 62, 79), (158, 1, 66),
]

var pixels = [UInt8](repeating: 255, count: width * height * 4)
for y in 0..<height {
  let down = Float(y) / Float(height - 1)
  let ground = pow(max(0, (down - 0.72) / 0.28), 1.6) // 아래쪽 바닥은 가까워진다
  for x in 0..<width {
    let i = y * width + x
    var back = 0.04 + broad[i] * 0.3 + ground * 0.6
    if scenery {
      // 구름 덩어리와 물결을 주변과의 밝기 차이로 도드라지게 한다. 바다는 아래로 올수록 가깝다.
      let sea = max(0, (down - 0.62) / 0.38)
      back = 0.15 + (detail[i] - broad[i]) * 1.15 + (fine[i] - around[i]) * 0.9
        + (broad[i] - 0.45) * 0.3 + sea * 0.12 + ground * 0.3
    }
    let relief = min(0.16, max(-0.2, (fine[i] - around[i]) * 0.75)) // 주변보다 밝은 곳은 가깝게
    let front = 0.34 + near[i] * 0.14 + round[i] * 0.3 + detail[i] * 0.08 + relief
      + (scenery ? 0.12 : 0) // 풍경에 묻히지 않게 주인공은 더 뜨겁게
    let depth = min(0.93, max(0, back + (front - back) * shape[i]))

    let position = depth * Float(stops.count - 1)
    let index = min(Int(position), stops.count - 2)
    let t = position - Float(index)
    let (a, b) = (stops[index], stops[index + 1])
    pixels[i * 4] = UInt8(a.0 + (b.0 - a.0) * t)
    pixels[i * 4 + 1] = UInt8(a.1 + (b.1 - a.1) * t)
    pixels[i * 4 + 2] = UInt8(a.2 + (b.2 - a.2) * t)
  }
}

let output = CIImage(
  bitmapData: Data(pixels), bytesPerRow: width * 4, size: extent.size,
  format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB))
try CIContext().writeJPEGRepresentation(
  of: output, to: URL(fileURLWithPath: arguments[2]),
  colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!,
  options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.86])
