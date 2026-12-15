package mx.miracalle.evidence

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.annotation.RequiresApi
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.GenerativeModel
import com.google.mlkit.genai.prompt.ImagePart
import com.google.mlkit.genai.prompt.TextPart
import com.google.mlkit.genai.prompt.generateContentRequest
import kotlinx.coroutines.withTimeout

@RequiresApi(34)
internal object LocalVision {
  private suspend fun <T> usingModel(block: suspend (GenerativeModel) -> T): T {
    val model = Generation.getClient()
    return try {
      block(model)
    } finally {
      model.close()
    }
  }

  suspend fun available(): Boolean = withTimeout(5_000) {
    usingModel { it.checkStatus() == FeatureStatus.AVAILABLE }
  }

  suspend fun classify(jpeg: String, prompt: String): String = withTimeout(28_000) {
    usingModel { model ->
      check(model.checkStatus() == FeatureStatus.AVAILABLE)
      val bytes = Base64.decode(jpeg, Base64.NO_WRAP)
      val info = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size, info)
      require(info.outWidth in 100..1280 && info.outHeight in 100..1280 && info.outMimeType == "image/jpeg")
      val bitmap = requireNotNull(BitmapFactory.decodeByteArray(bytes, 0, bytes.size))
      try {
        val request = generateContentRequest(ImagePart(bitmap), TextPart(prompt)) {
          temperature = 0f
          maxOutputTokens = 24
        }
        model.generateContent(request).candidates.firstOrNull()?.text.orEmpty()
      } finally {
        bitmap.recycle()
      }
    }
  }
}
