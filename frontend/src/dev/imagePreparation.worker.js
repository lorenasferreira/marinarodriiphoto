import { encodeImage, needsPreparation, preparationTarget } from "./imagePreparationCore.js";

self.onmessage = async ({ data: { file, info, limits, target } }) => {
  if (typeof OffscreenCanvas !== "function" || typeof createImageBitmap !== "function") {
    self.postMessage({ error: "unsupported" });
    return;
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image", colorSpaceConversion: "default" });
  } catch {
    self.postMessage({ error: "invalid" });
    return;
  }
  try {
    const prepared = needsPreparation(file, info, limits) || target !== undefined
      ? await encodeImage(bitmap, info, limits, target ?? preparationTarget(limits),
        (width, height) => new OffscreenCanvas(width, height))
      : null;
    self.postMessage({ prepared });
  } catch (error) {
    self.postMessage({ error: error.code ?? "preparation" });
  } finally {
    bitmap.close();
  }
};
