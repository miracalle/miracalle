import { requireOptionalNativeModule } from "expo";
import type { PhotoModel } from "@miracalle/report-ui/photo";

export type DepthPhoto = { jpeg: string; widthCm?: number; depthCm?: number };
type EvidenceModule = {
  hasCamera(): Promise<boolean>;
  canClassify(): Promise<boolean>;
  classify(jpeg: string, prompt: string): Promise<string>;
  hasDepth?(): Promise<boolean>;
  captureDepth?(): Promise<DepthPhoto | null>;
};

export const evidence = requireOptionalNativeModule<EvidenceModule>("MiracalleEvidence");
export const localPhotos: PhotoModel = {
  async available() {
    return !!(await evidence?.canClassify());
  },
  async classify(jpeg, prompt, signal) {
    if (!evidence || signal.aborted) throw Error();
    return evidence.classify(jpeg, prompt);
  },
};
