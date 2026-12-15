package mx.miracalle.evidence

import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.MediaStore
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class MiracalleEvidenceModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MiracalleEvidence")

    AsyncFunction("hasCamera") {
      val packages = appContext.reactContext?.packageManager
      packages != null && packages.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY) &&
        Intent(MediaStore.ACTION_IMAGE_CAPTURE).resolveActivity(packages) != null
    }

    AsyncFunction("canClassify") Coroutine { ->
      Build.VERSION.SDK_INT >= 34 && withContext(Dispatchers.Default) { LocalVision.available() }
    }

    AsyncFunction("classify") Coroutine { jpeg: String, prompt: String ->
      require(Build.VERSION.SDK_INT >= 34)
      require(jpeg.length in 1..1_500_000 && prompt.length in 1..1024)
      withContext(Dispatchers.Default) { LocalVision.classify(jpeg, prompt) }
    }
  }
}
