/// <reference types="dom-chromium-ai" />
import type { PhotoModel } from "@miracalle/report-ui/photo";

const options: LanguageModelCreateCoreOptions = {
  expectedInputs: [{ type: "text", languages: ["en"] }, { type: "image" }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
  samplingMode: "most-predictable",
};

export const browserPhotos: PhotoModel = {
  async available() {
    return (
      typeof LanguageModel !== "undefined" &&
      typeof createImageBitmap === "function" &&
      (await LanguageModel.availability(options)) === "available"
    );
  },
  async classify(jpeg, prompt, signal) {
    if (!(await browserPhotos.available())) throw Error();
    signal.throwIfAborted();
    const data = Uint8Array.from(atob(jpeg), (ch) => ch.charCodeAt(0));
    const image = await createImageBitmap(new Blob([data], { type: "image/jpeg" }));
    let session: LanguageModel | undefined;
    try {
      signal.throwIfAborted();
      session = await LanguageModel.create({ ...options, signal });
      return await session.prompt(
        [
          {
            role: "user",
            content: [
              { type: "image", value: image },
              { type: "text", value: prompt },
            ],
          },
        ],
        { signal },
      );
    } finally {
      session?.destroy();
      image.close();
    }
  },
};
