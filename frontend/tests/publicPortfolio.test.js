import assert from "node:assert/strict";
import { statSync } from "node:fs";
import test from "node:test";
import { portfolioImages, portfolioTypes } from "../src/pages/Category/portfolioData.js";
import { bundledPhotos, fetchPortfolioCategories, fetchPublicPortfolio, portfolioPhotoIndex, selectPortfolioPhotos } from "../src/pages/Portfolio/portfolioSource.js";

import { categoryCover } from "../src/pages/Portfolio/categoryCovers.js";

const apiPath = "/api/public/portfolio";
const bundled = bundledPhotos[0];
const fromBundle = { id: 1, category: bundled.category, width: bundled.width, height: bundled.height,
  imageUrl: bundled.src, thumbnailUrl: bundled.thumbnail, sources: [], title: null, altText: null };
const fromCloud = { id: 2, category: "portraits", width: 600, height: 400,
  imageUrl: apiPath + "/2/media/1920", thumbnailUrl: apiPath + "/2/media/320",
  sources: [{ width: 320, url: apiPath + "/2/media/320" }, { width: 600, url: apiPath + "/2/media/640" }],
  title: "Window Light", altText: "A portrait beside a window" };

function respond(t, response) {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, apiPath);
    assert.equal(options.credentials, "omit");
    assert.equal(options.cache, "no-store");
    return response;
  });
}

test("all 89 bundled photos preserve exact order, dimensions, URLs and case", () => {
  const publicRoot = new URL("../public/", import.meta.url);
  assert.equal(bundledPhotos.length, 89);
  let offset = 0;
  for (const category of portfolioTypes) {
    for (const [index, { file, width, height }] of portfolioImages[category].entries()) {
      const photo = bundledPhotos[offset + index];
      assert.equal(photo.category, category);
      assert.equal(photo.src, `/assets/images/portfolio/${category}/${file}`);
      assert.equal(photo.thumbnail, `/assets/images/portfolio-thumbnails/${category}/${file}.jpg`);
      assert.equal(photo.width, width);
      assert.equal(photo.height, height);
      for (const url of [photo.src, photo.thumbnail]) {
        assert.ok(statSync(new URL("." + url, publicRoot)).isFile());
      }
    }
    offset += portfolioImages[category].length;
  }
});

test("normalizes public metadata and image variants while keeping gallery order and selection by ID", async t => {
  respond(t, Response.json([fromCloud, fromBundle]));
  const photos = await fetchPublicPortfolio();
  assert.deepEqual(photos.map(photo => photo.id), [2, 1]);
  assert.equal(photos[0].title, "Window Light");
  assert.equal(photos[0].altText, "A portrait beside a window");
  assert.equal(photos[0].srcSet, apiPath + "/2/media/320 320w, " + apiPath + "/2/media/640 600w");
  assert.equal(photos[1].altText, null);
  assert.deepEqual(selectPortfolioPhotos(photos, "portraits"), [photos[0]]);
  assert.equal(portfolioPhotoIndex(photos.toReversed(), 2), 1);
  assert.equal(portfolioPhotoIndex([photos[1]], 2), -1);
});

test("an empty published feed is returned as empty", async t => {
  respond(t, Response.json([]));
  assert.deepEqual(await fetchPublicPortfolio(), []);
});

test("API outages are rejected without falling back to bundled photos", async t => {
  respond(t, new Response(null, { status: 503 }));
  await assert.rejects(fetchPublicPortfolio(), /could not load/i);
});

test("admin or signed Cloudinary URLs from a misconfigured endpoint are rejected", async t => {
  respond(t, Response.json([{ ...fromCloud, imageUrl: "https://res.cloudinary.com/s--private--/original" }]));
  await assert.rejects(fetchPublicPortfolio(), /invalid public portfolio photograph/i);
});

test("Home covers preserve bundled defaults and follow selections independently of gallery order", async t => {
  assert.match(categoryCover(bundledPhotos, "events-bts").src, /bts-02.jpg$/);
  for (const category of portfolioTypes) assert.ok(categoryCover(bundledPhotos, category));
  const defaultPortrait = bundledPhotos.find(photo => photo.src.endsWith("/portrait-01.jpg"));
  const defaultRow = { ...fromBundle, id: 3, category: "portraits", imageUrl: defaultPortrait.src,
    thumbnailUrl: defaultPortrait.thumbnail, width: defaultPortrait.width, height: defaultPortrait.height };
  const otherRow = { ...fromCloud, id: 4, imageUrl: apiPath + "/4/media/1920",
    thumbnailUrl: apiPath + "/4/media/320", sources: [] };
  respond(t, Response.json([otherRow, defaultRow, { ...fromCloud, categoryCover: true }]));
  const selected = await fetchPublicPortfolio();
  assert.deepEqual(selectPortfolioPhotos(selected, "portraits").map(photo => photo.id), [4, 3, 2]);
  assert.equal(categoryCover(selected, "portraits").src, fromCloud.imageUrl);
  assert.equal(categoryCover(selected.slice(0, 2), "portraits").id, 3);
  assert.equal(categoryCover(selected.slice(0, 1), "portraits").id, 4);
  assert.equal(categoryCover([], "portraits"), undefined);
});

test("public gallery layout retains a portrait before a landscape", async () => {
  const { galleryLayout } = await import("../src/data/galleryLayout.js");
  const photos = [
    { id: 1, width: 300, height: 400 },
    { id: 2, width: 400, height: 300 },
    { id: 3, width: 300, height: 400 },
  ];
  const result = galleryLayout(photos, true);
  assert.deepEqual(result.map(item => item.image.id), [1, 2, 3]);
  assert.deepEqual(result.map(item => item.placement), ["solo", "landscape", "solo"]);
});

test("replacing the image file of an implicit default keeps the same cover row", async t => {
  const earlier = { ...fromCloud, id: 4, imageUrl: apiPath + "/4/media/1920",
    thumbnailUrl: apiPath + "/4/media/320", sources: [] };
  respond(t, Response.json([earlier, { ...fromCloud, defaultCategoryCover: true }]));
  const photos = await fetchPublicPortfolio();
  assert.equal(categoryCover(photos, "portraits").id, 2);
});

test("category orders independently fall back to the live page defaults or the legacy API", async t => {
  const home = ["editorial-artistic", "portraits", "publicity", "events-bts"];
  const portfolio = ["publicity", "events-bts", "editorial-artistic", "portraits"];
  const legacy = ["portraits", "publicity", "events-bts", "editorial-artistic"];
  let response = { order: [], covers: [] };
  t.mock.method(globalThis, "fetch", async () => Response.json(response));

  assert.deepEqual(await fetchPortfolioCategories(), { homeOrder: home, portfolioOrder: portfolio, covers: [] });
  response = { order: legacy, covers: [] };
  assert.deepEqual(await fetchPortfolioCategories(), { homeOrder: legacy, portfolioOrder: legacy, covers: [] });
  response = { order: legacy, homeOrder: home, portfolioOrder: [], covers: [] };
  assert.deepEqual(await fetchPortfolioCategories(), { homeOrder: home, portfolioOrder: portfolio, covers: [] });
  response.portfolioOrder = ["portraits", "portraits", "publicity", "events-bts"];
  await assert.rejects(fetchPortfolioCategories(), /Invalid Portfolio category order/);
});
