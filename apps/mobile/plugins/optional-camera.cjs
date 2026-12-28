const { withAndroidManifest } = require("expo/config-plugins");

module.exports = (config) =>
  withAndroidManifest(config, (config) => {
    const features = (config.modResults.manifest["uses-feature"] ??= []);
    for (const name of [
      "android.hardware.camera",
      "android.hardware.camera.any",
      "android.hardware.camera.autofocus",
      "android.hardware.camera.flash",
    ]) {
      const existing = features.find((f) => f.$["android:name"] === name);
      if (existing) existing.$["android:required"] = "false";
      else features.push({ $: { "android:name": name, "android:required": "false" } });
    }
    return config;
  });
