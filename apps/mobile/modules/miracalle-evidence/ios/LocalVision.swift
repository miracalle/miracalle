import Foundation
import ImageIO
#if compiler(>=6.3) && canImport(FoundationModels)
import FoundationModels
#endif

enum LocalVision {
  private enum Failure: Error { case unavailable }

  static var available: Bool {
    #if compiler(>=6.3) && canImport(FoundationModels) && !targetEnvironment(simulator)
    if #available(iOS 27.0, *) { return SystemLanguageModel.default.isAvailable }
    #endif
    return false
  }

  static func classify(jpeg: String, prompt: String) async throws -> String {
    #if compiler(>=6.3) && canImport(FoundationModels)
    if #available(iOS 27.0, *), available, jpeg.utf8.count <= 1_500_000, prompt.utf8.count <= 1024,
       let data = Data(base64Encoded: jpeg), let source = CGImageSourceCreateWithData(data as CFData, nil),
       let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
         kCGImageSourceCreateThumbnailFromImageAlways: true,
         kCGImageSourceThumbnailMaxPixelSize: 1280
       ] as CFDictionary) {
      let session = LanguageModelSession()
      let result = try await session.respond(
        options: GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 24)
      ) {
        prompt
        Attachment(image)
      }
      return result.content
    }
    #endif
    throw Failure.unavailable
  }
}
