import ARKit
import CoreImage
import UIKit

final class DepthCamera: UIViewController, ARSessionDelegate {
  struct Capture {
    let jpeg: String
    let estimate: PitEstimate?
  }

  private static let formats: ARConfiguration.FrameSemantics = [.sceneDepth, .smoothedSceneDepth]
  static var supported: Bool {
    #if targetEnvironment(simulator)
    return false
    #else
    return ARWorldTrackingConfiguration.isSupported &&
      ARWorldTrackingConfiguration.supportsFrameSemantics(formats)
    #endif
  }

  var finish: ((Capture?) -> Void)?
  private let camera = ARSCNView()
  private let target = UIView()
  private let instructions = UILabel()
  private let shutter = UIButton(configuration: .filled())
  private let cancel = UIButton(configuration: .filled())
  private var closed = false

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .black
    camera.session.delegate = self
    camera.frame = view.bounds
    camera.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(camera)
    target.layer.borderWidth = 2
    target.layer.borderColor = UIColor.white.cgColor
    target.layer.cornerRadius = 16
    let center = UIImageView(image: UIImage(systemName: "plus"))
    center.tintColor = .white
    instructions.font = .preferredFont(forTextStyle: .callout)
    instructions.adjustsFontForContentSizeCategory = true
    instructions.textColor = .white
    instructions.backgroundColor = UIColor.black.withAlphaComponent(0.65)
    instructions.textAlignment = .center
    instructions.numberOfLines = 0
    instructions.text = "Centra el bache y deja pavimento alrededor. No entres a la calle para medir."
    shutter.configuration?.title = "Medir y tomar foto"
    shutter.configuration?.cornerStyle = .capsule
    shutter.addTarget(self, action: #selector(capture), for: .touchUpInside)
    cancel.configuration?.title = "Cancelar"
    cancel.configuration?.baseBackgroundColor = .darkGray
    cancel.configuration?.cornerStyle = .capsule
    cancel.addTarget(self, action: #selector(stop), for: .touchUpInside)
    for item in [target, center, instructions, shutter, cancel] {
      item.translatesAutoresizingMaskIntoConstraints = false
      view.addSubview(item)
    }
    let safe = view.safeAreaLayoutGuide
    let ideal = target.widthAnchor.constraint(equalTo: safe.widthAnchor, multiplier: 0.78)
    ideal.priority = .defaultHigh
    NSLayoutConstraint.activate([
      target.centerXAnchor.constraint(equalTo: safe.centerXAnchor),
      target.centerYAnchor.constraint(equalTo: view.centerYAnchor),
      target.widthAnchor.constraint(equalTo: target.heightAnchor), ideal,
      center.centerXAnchor.constraint(equalTo: target.centerXAnchor),
      center.centerYAnchor.constraint(equalTo: target.centerYAnchor),
      cancel.topAnchor.constraint(equalTo: safe.topAnchor, constant: 8),
      cancel.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 16),
      cancel.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
      target.topAnchor.constraint(greaterThanOrEqualTo: cancel.bottomAnchor, constant: 10),
      shutter.centerXAnchor.constraint(equalTo: safe.centerXAnchor),
      shutter.bottomAnchor.constraint(equalTo: safe.bottomAnchor, constant: -16),
      shutter.heightAnchor.constraint(greaterThanOrEqualToConstant: 52),
      shutter.widthAnchor.constraint(equalTo: safe.widthAnchor, multiplier: 0.85),
      instructions.leadingAnchor.constraint(equalTo: shutter.leadingAnchor),
      instructions.trailingAnchor.constraint(equalTo: shutter.trailingAnchor),
      instructions.bottomAnchor.constraint(equalTo: shutter.topAnchor, constant: -16),
      instructions.topAnchor.constraint(greaterThanOrEqualTo: target.bottomAnchor, constant: 12),
    ])
  }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    let config = ARWorldTrackingConfiguration()
    config.frameSemantics = Self.formats
    camera.session.run(config)
  }

  override func viewWillDisappear(_ animated: Bool) {
    super.viewWillDisappear(animated)
    camera.session.pause()
  }

  func session(_ session: ARSession, didFailWithError error: Error) {
    DispatchQueue.main.async { [weak self] in
      self?.instructions.text = "La cámara no está disponible. Cancela para elegir una foto."
      self?.shutter.isEnabled = false
    }
  }

  @objc private func stop() { close(nil) }

  private func close(_ capture: Capture?) {
    guard !closed else { return }
    closed = true
    camera.session.pause()
    let done = finish
    finish = nil
    dismiss(animated: true) { done?(capture) }
  }

  @objc private func capture() {
    guard let frame = camera.session.currentFrame, case .normal = frame.camera.trackingState,
          !target.bounds.isEmpty, !camera.bounds.isEmpty else {
      instructions.text = "Espera a que la cámara se estabilice. Mantente en un lugar seguro."
      return
    }
    shutter.isEnabled = false
    let size = camera.bounds.size
    let unit = target.frame.applying(CGAffineTransform(scaleX: 1 / size.width, y: 1 / size.height))
    let crop = unit.applying(frame.displayTransform(for: .portrait, viewportSize: size).inverted()).standardized
    camera.session.pause()
    DispatchQueue.global(qos: .userInitiated).async { [weak self] in
      let result = Self.process(frame, crop: crop)
      DispatchQueue.main.async { self?.close(result) }
    }
  }

  private nonisolated static func process(_ frame: ARFrame, crop: CGRect) -> Capture? {
    let source = CIImage(cvPixelBuffer: frame.capturedImage).oriented(.right)
    let scale = min(1, 1280 / max(source.extent.width, source.extent.height))
    let resized = source.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    guard let image = CIContext().createCGImage(resized, from: resized.extent),
          let bytes = UIImage(cgImage: image).jpegData(compressionQuality: 0.78), bytes.count <= 1_125_000
    else { return nil }
    let raw = measure(frame.sceneDepth, frame.camera, crop)
    let smooth = measure(frame.smoothedSceneDepth, frame.camera, crop)
    return Capture(jpeg: bytes.base64EncodedString(), estimate: PitEstimate.consistent(raw, smooth))
  }

  private nonisolated static func measure(_ data: ARDepthData?, _ camera: ARCamera, _ crop: CGRect) -> PitEstimate? {
    guard let depth = data?.depthMap, let confidence = data?.confidenceMap,
          CVPixelBufferGetPixelFormatType(depth) == kCVPixelFormatType_DepthFloat32,
          CVPixelBufferGetPixelFormatType(confidence) == kCVPixelFormatType_OneComponent8 else { return nil }
    let width = CVPixelBufferGetWidth(depth), height = CVPixelBufferGetHeight(depth)
    let side = Int(min(crop.width * CGFloat(width), crop.height * CGFloat(height)))
    let left = Int(crop.midX * CGFloat(width)) - side / 2
    let top = Int(crop.midY * CGFloat(height)) - side / 2
    guard (32...512).contains(side), left >= 0, top >= 0, top + side <= height, left + side <= width,
          CVPixelBufferGetWidth(confidence) == width, CVPixelBufferGetHeight(confidence) == height,
          CVPixelBufferLockBaseAddress(depth, .readOnly) == kCVReturnSuccess else { return nil }
    defer { CVPixelBufferUnlockBaseAddress(depth, .readOnly) }
    guard CVPixelBufferLockBaseAddress(confidence, .readOnly) == kCVReturnSuccess else { return nil }
    defer { CVPixelBufferUnlockBaseAddress(confidence, .readOnly) }
    guard let z = CVPixelBufferGetBaseAddress(depth), let scores = CVPixelBufferGetBaseAddress(confidence) else { return nil }
    var samples = [Double](repeating: .nan, count: side * side)
    for y in 0..<side {
      let meters = z.advanced(by: (top + y) * CVPixelBufferGetBytesPerRow(depth)).assumingMemoryBound(to: Float32.self)
      let confidenceRow = scores.advanced(by: (top + y) * CVPixelBufferGetBytesPerRow(confidence)).assumingMemoryBound(to: UInt8.self)
      for x in 0..<side where confidenceRow[left + x] == UInt8(ARConfidenceLevel.high.rawValue) {
        samples[y * side + x] = Double(meters[left + x])
      }
    }
    let k = camera.intrinsics
    let fx = Double(width) / Double(camera.imageResolution.width)
    let fy = Double(height) / Double(camera.imageResolution.height)
    // Camera coordinates use up and backward, the depth image uses down and forward.
    let axis = camera.transform.columns
    let down = SIMD3(-Double(axis.0.y), Double(axis.1.y), Double(axis.2.y))
    return DepthGrid(side: side, samples: samples, focalX: Double(k[0][0]) * fx, focalY: Double(k[1][1]) * fy,
                     centerX: Double(k[2][0]) * fx - Double(left), centerY: Double(k[2][1]) * fy - Double(top),
                     down: down).measure()
  }
}
