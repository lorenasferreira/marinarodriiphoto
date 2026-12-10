import { encodeImage, inspectImage, needsPreparation, preparationTarget, problem } from "./imagePreparationCore.js";

async function prepareWithCanvas(file, info, limits, target, signal) {
  const prepare = needsPreparation(file, info, limits) || target !== undefined;
  // Keep synchronous canvas work small on browsers without worker canvas.
  if (prepare && (info.width * info.height > 12_000_000
      || !CSS.supports("image-orientation", "from-image"))) throw problem("unsupported");
  const preview = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = preview;
    await image.decode().catch(() => { throw problem("invalid"); });
    signal.throwIfAborted();
    if (!prepare) return null;
    return await encodeImage(
      { width: image.naturalWidth, height: image.naturalHeight, source: image },
      info, limits, target ?? preparationTarget(limits),
      (width, height) => Object.assign(document.createElement("canvas"), { width, height }), signal,
    );
  } finally {
    image.removeAttribute("src");
    URL.revokeObjectURL(preview);
  }
}

let handlingImage = false;

export async function preparePortfolioImage(file, limits, signal, target) {
  if (handlingImage) throw problem("busy");
  handlingImage = true;
  try {
    const info = await inspectImage(file, signal);
    signal.throwIfAborted();
    if (typeof Worker === "function") {
      try {
        return await prepareWithWorker(file, info, limits, signal, target);
      } catch (error) {
        if (error.code !== "unsupported") throw error;
      }
    }
    return await prepareWithCanvas(file, info, limits, target, signal);
  } finally {
    handlingImage = false;
  }
}

function prepareWithWorker(file, info, limits, signal, target) {
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = new Worker(new URL("./imagePreparation.worker.js", import.meta.url), { type: "module" });
    } catch {
      reject(problem("unsupported"));
      return;
    }
    function cleanup() {
      worker.terminate();
      signal.removeEventListener("abort", cancel);
    }
    function cancel() {
      cleanup();
      reject(signal.reason);
    }
    signal.addEventListener("abort", cancel, { once: true });
    worker.onmessage = ({ data }) => {
      cleanup();
      if (data.error) reject(problem(data.error));
      else resolve(data.prepared);
    };
    worker.onerror = () => {
      cleanup();
      reject(problem("unsupported"));
    };
    try {
      worker.postMessage({ file, info, limits, target });
    } catch {
      cleanup();
      reject(problem("unsupported"));
    }
  });
}
