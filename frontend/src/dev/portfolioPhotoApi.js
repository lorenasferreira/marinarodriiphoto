import { currentSession, request, writeWithCsrf } from "./adminSession.js";

export async function loadPortfolioPhotos(signal) {
  const response = await request("photos", { signal });
  const photos = await response.json();
  if (!Array.isArray(photos)) throw new Error("O servidor retornou uma lista de fotos inválida.");
  return photos;
}

async function save(path, method, options, signal) {
  try {
    return await writeWithCsrf(path, method, { ...options, signal });
  } catch (error) {
    // An expired session can invalidate its CSRF token before authorization runs.
    if (error.status === 403 && !await currentSession(signal)) {
      throw Object.assign(new Error("Sua sessão terminou.", { cause: error }), { status: 401 });
    }
    throw error;
  }
}

function putJson(path, data, signal) {
  return save(path, "PUT", {
    body: JSON.stringify(data),
    headers: { "Content-Type": "application/json" },
  }, signal);
}

export function updatePortfolioPhoto(id, metadata, signal) {
  return putJson(`photos/${id}`, metadata, signal);
}

export function updateCategoryCover(category, photoId, signal) {
  return putJson(`photo-categories/${encodeURIComponent(category)}/cover`, { photoId }, signal);
}

export function reorderPortfolioPhotos(category, photoIds, signal, previousPhotoIds) {
  return putJson(`photo-categories/${encodeURIComponent(category)}/order`, { photoIds, previousPhotoIds }, signal);
}

export function saveCategoryOrder(page, categories, signal) {
  return putJson(`category-orders/${page}`, { categories }, signal);
}

export function uploadWorkspaceImage(path, file, details, reference, signal, onDispatch) {
  const body = new FormData();
  body.append("file", file);
  if (reference) body.append("reference", reference);
  for (const [key, value] of Object.entries(details)) body.append(key, value);
  return save(path, "POST", { body, onDispatch }, signal);
}

export function changeWorkspacePhoto(path, signal, method = "POST") {
  return save(path, method, {}, signal);
}

export async function loadUploadLimits(signal) {
  const response = await request("photos/upload-limits", { signal });
  const limits = await response.json();
  if (![limits.maxBytes, limits.maxSide, limits.maxPixels].every(value => Number.isSafeInteger(value) && value > 0)) {
    throw new Error("Invalid upload limits");
  }
  return limits;
}

export function uploadPortfolioPhoto(file, { category, title, altText }, signal) {
  const details = { category };
  if (altText) details.altText = altText;
  if (title?.trim()) details.title = title.trim();
  return uploadWorkspaceImage("photos", file, details, null, signal);
}

export function categoryPhotos(photos, category) {
  return photos.filter(photo => photo.category === category && !photo.trashedAt && !photo.dedicatedCover)
    .sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id);
}

export function metadataForSave(photos, photo, draft) {
  const destination = categoryPhotos(photos, draft.category);
  return {
    category: draft.category,
    title: draft.title.trim() || null,
    altText: draft.altText || null,
    published: draft.published,
    displayOrder: draft.category === photo.category
      ? destination.findIndex(item => item.id === photo.id)
      : destination.length,
  };
}

export function movePhotoIds(photos, photo, direction) {
  const ids = categoryPhotos(photos, photo.category).map(item => item.id);
  const index = ids.indexOf(photo.id);
  const destination = index + direction;
  if (index < 0 || destination < 0 || destination >= ids.length) return null;
  [ids[index], ids[destination]] = [ids[destination], ids[index]];
  return ids;
}
