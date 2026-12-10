import { Buffer } from "node:buffer";
import assert from "node:assert/strict";
import test from "node:test";
import { encodeImage, inspectImage, needsPreparation, preparationTarget } from "../src/dev/imagePreparationCore.js";

const limits = { maxBytes: 10 * 1024 * 1024, maxSide: 10000, maxPixels: 25000000 };

function chunk(type, data = Buffer.alloc(0)) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(data.length);
  header.write(type, 4);
  return Buffer.concat([header, data, Buffer.alloc(4)]);
}

function png({ width, height, alpha = false, animated = false }) {
  const data = Buffer.alloc(13);
  data.writeUInt32BE(width);
  data.writeUInt32BE(height, 4);
  data[8] = 8;
  data[9] = alpha ? 6 : 2;
  return new File([
    Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", data),
    ...(animated ? [chunk("acTL")] : []), chunk("IEND"),
  ], "fixture.png");
}

test("inspects dimensions and transparency before native decoding and guards oversized sources", async () => {
  const image = png({ width: 11000, height: 1200, alpha: true });
  const info = await inspectImage(image);
  assert.deepEqual(info, { width: 11000, height: 1200, alpha: true });
  assert.equal(needsPreparation(image, info, limits), true);
  await assert.rejects(inspectImage(png({ width: 10000, height: 6000 })), { code: "sourceLimit" });
  await assert.rejects(inspectImage(png({ width: 10, height: 10, animated: true })), { code: "invalid" });
  assert.equal(preparationTarget(limits), 8 * 1024 * 1024);
});

test("normal files remain eligible for the original and cancelled inspection terminates", async () => {
  const image = png({ width: 800, height: 600 });
  assert.equal(needsPreparation(image, await inspectImage(image), limits), false);
  const signal = AbortSignal.abort();
  await assert.rejects(inspectImage(image, signal), { name: "AbortError" });
});

test("encoding keeps aspect ratio, sRGB and alpha and releases each canvas before retrying", async () => {
  const image = { width: 6000, height: 3000 };
  const canvases = [];
  const options = [];
  const target = 500_000;
  const output = await encodeImage(image, { alpha: true }, limits, target, (width, height) => {
    const canvas = {
      width, height,
      getContext: (kind, settings) => {
        assert.equal(kind, "2d");
        assert.deepEqual(settings, { alpha: true, colorSpace: "srgb" });
        return { drawImage() {} };
      },
      convertToBlob: settings => {
        options.push({ width, height, ...settings });
        return new Blob([new Uint8Array(width * height / 12)], { type: settings.type });
      },
    };
    canvases.push(canvas);
    return canvas;
  });
  assert.ok(output.blob.size <= target);
  assert.deepEqual([output.originalWidth, output.originalHeight], [image.width, image.height]);
  assert.deepEqual([output.width, output.height], [options.at(-1).width, options.at(-1).height]);
  assert.ok(options.length > 1);
  for (const { width, height, type } of options) {
    assert.ok(Math.abs(width - 2 * height) <= 1);
    assert.ok(width <= image.width);
    assert.equal(type, "image/png");
  }
  assert.deepEqual(canvases.map(({ width, height }) => [width, height]), options.map(() => [1, 1]));
});
