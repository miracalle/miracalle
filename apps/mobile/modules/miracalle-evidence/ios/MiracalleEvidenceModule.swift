import ARKit
import AVFoundation
import ExpoModulesCore

public final class MiracalleEvidenceModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MiracalleEvidence")

    AsyncFunction("hasCamera") {
      #if targetEnvironment(simulator)
      false
      #else
      UIImagePickerController.isSourceTypeAvailable(.camera)
      #endif
    }.runOnQueue(.main)

    AsyncFunction("canClassify") { LocalVision.available }

    AsyncFunction("classify") { (jpeg: String, prompt: String) async throws -> String in
      try await LocalVision.classify(jpeg: jpeg, prompt: prompt)
    }

    AsyncFunction("hasDepth") {
      DepthCamera.supported
    }.runOnQueue(.main)

    AsyncFunction("captureDepth") { (promise: Promise) in
      guard DepthCamera.supported, AVCaptureDevice.authorizationStatus(for: .video) == .authorized,
            let presenter = self.appContext?.utilities?.currentViewController(),
            presenter.presentedViewController == nil, !(presenter is DepthCamera) else {
        promise.reject("ERR_NO_DEPTH", "La cámara de profundidad no está disponible.")
        return
      }
      let camera = DepthCamera()
      camera.modalPresentationStyle = .fullScreen
      camera.finish = { result in
        guard let result else {
          promise.resolve(nil)
          return
        }
        var response: [String: Any] = ["jpeg": result.jpeg]
        if let estimate = result.estimate {
          response["widthCm"] = estimate.widthCm
          response["depthCm"] = estimate.depthCm
        }
        promise.resolve(response)
      }
      presenter.present(camera, animated: true)
    }.runOnQueue(.main)
  }
}
