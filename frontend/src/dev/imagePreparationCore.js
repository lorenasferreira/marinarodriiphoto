const mib = 1024 * 1024;
const sourceBytes = 64 * mib;
const sourcePixels = 50_000_000;
const jpegQuality = 0.94;
const renderPixels = 16_000_000;

export function problem(code) {
  return Object.assign(new Error(code), { code });
}

function tag(data, offset) {
  return String.fromCharCode(...new Uint8Array(data.buffer, offset, 4));
}

async function read(file, start, length) {
  return new DataView(await file.slice(start, start + length).arrayBuffer());
}

async function jpegInfo(file, signal) {
  const end = await read(file, file.size - 2, 2);
  if (end.getUint16(0) !== 0xffd9) throw problem("invalid");
  for (let offset = 2, markers = 0; offset + 4 <= file.size && markers < 4096; markers++) {
    signal?.throwIfAborted();
    const segment = await read(file, offset, 4);
    if (segment.getUint8(0) !== 0xff) break;
    const marker = segment.getUint8(1);
    if (marker === 0xff) {
      offset++;
      continue;
    }
    const length = segment.getUint16(2);
    if (length < 2 || offset + 2 + length > file.size || marker === 0xda) break;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && length >= 8) {
      const frame = await read(file, offset + 5, 4);
      return { width: frame.getUint16(2), height: frame.getUint16(0), alpha: false };
    }
    offset += 2 + length;
  }
  throw problem("invalid");
}

async function pngInfo(file, header, signal) {
  if (header.byteLength < 29 || header.getUint32(8) !== 13 || tag(header, 12) !== "IHDR") throw problem("invalid");
  const color = header.getUint8(25);
  let alpha = color === 4 || color === 6;
  for (let offset = 8, chunks = 0; offset + 12 <= file.size && chunks < 8192; chunks++) {
    signal?.throwIfAborted();
    const chunk = await read(file, offset, 8);
    const type = tag(chunk, 4);
    const length = chunk.getUint32(0);
    offset += 12 + length;
    if (offset > file.size || type === "acTL") throw problem("invalid");
    if (type === "tRNS") alpha = true;
    if (type === "IEND" && length === 0 && offset === file.size) {
      return { width: header.getUint32(16), height: header.getUint32(20), alpha };
    }
  }
  throw problem("invalid");
}

function webpInfo(file, header) {
  if (header.byteLength < 25 || header.getUint32(4, true) + 8 !== file.size) throw problem("invalid");
  const type = tag(header, 12);
  if (type === "VP8X" && header.byteLength >= 30) {
    const flags = header.getUint8(20);
    if (flags & 2) throw problem("invalid");
    const dimension = offset => 1 + header.getUint8(offset) + (header.getUint16(offset + 1, true) << 8);
    return { width: dimension(24), height: dimension(27), alpha: Boolean(flags & 16) };
  }
  if (type === "VP8L" && header.getUint8(20) === 47) {
    const bits = header.getUint32(21, true);
    return { width: 1 + (bits & 16383), height: 1 + ((bits >>> 14) & 16383), alpha: Boolean(bits & (1 << 28)) };
  }
  if (type === "VP8 " && header.byteLength >= 30 && header.getUint8(23) === 0x9d
      && header.getUint16(24) === 0x012a) {
    return { width: header.getUint16(26, true) & 16383, height: header.getUint16(28, true) & 16383, alpha: false };
  }
  throw problem("invalid");
}

export async function inspectImage(file, signal) {
  if (file.size > sourceBytes) throw problem("sourceLimit");
  const header = await read(file, 0, 30);
  if (header.byteLength < 12) throw problem("invalid");
  let info;
  if (header.getUint16(0) === 0xffd8 && header.getUint8(2) === 0xff) info = await jpegInfo(file, signal);
  else if (header.getUint32(0) === 0x89504e47 && header.getUint32(4) === 0x0d0a1a0a) info = await pngInfo(file, header, signal);
  else if (tag(header, 0) === "RIFF" && tag(header, 8) === "WEBP") info = webpInfo(file, header);
  else throw problem("format");
  if (!info.width || !info.height) throw problem("invalid");
  if (info.width * info.height > sourcePixels) throw problem("sourceLimit");
  return info;
}

export function needsPreparation(file, info, limits) {
  return file.size > limits.maxBytes || Math.max(info.width, info.height) > limits.maxSide
    || info.width * info.height > limits.maxPixels;
}

export async function encodeImage(image, info, limits, target, createCanvas, signal) {
  const { width, height } = image;
  const type = info.alpha ? "image/png" : "image/jpeg";
  let scale = Math.min(1, limits.maxSide / Math.max(width, height),
    Math.sqrt(Math.min(renderPixels, limits.maxPixels) / (width * height)));
  for (let attempt = 0; attempt < 6; attempt++) {
    signal?.throwIfAborted();
    const w = Math.max(1, Math.floor(width * scale));
    const h = Math.max(1, Math.floor(height * scale));
    const canvas = createCanvas(w, h);
    let blob;
    try {
      const ctx = canvas.getContext("2d", { alpha: info.alpha, colorSpace: "srgb" });
      if (!ctx || (ctx.getContextAttributes?.().colorSpace ?? "srgb") !== "srgb") throw problem("preparation");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image.source ?? image, 0, 0, w, h);
      blob = await (canvas.convertToBlob
        ? canvas.convertToBlob({ type, quality: jpegQuality })
        : new Promise(resolve => canvas.toBlob(resolve, type, jpegQuality)));
    } finally {
      canvas.width = canvas.height = 1;
    }
    signal?.throwIfAborted();
    if (!blob?.size || blob.type !== type) throw problem("preparation");
    if (blob.size <= target) return {
      blob, originalWidth: width, originalHeight: height, width: w, height: h,
    };
    scale *= Math.min(0.88, 0.95 * Math.sqrt(target / blob.size));
    if (Math.max(width, height) * scale < 640) break;
  }
  throw problem("preparation");
}

export function preparationTarget(limits) {
  return Math.min(8 * mib, Math.floor(limits.maxBytes * 0.8));
}

