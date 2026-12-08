const defaultFiles = {
  "editorial-artistic": "editorial-01.jpg",
  portraits: "portrait-01.jpg",
  publicity: "publicity-01.webp",
  "events-bts": "bts-02.jpg",
};

export function categoryCover(photos, category) {
  const candidates = photos.filter(photo => photo.category === category);
  const defaultPath = `/assets/images/portfolio/${category}/${defaultFiles[category]}`;
  return candidates.find(photo => photo.categoryCover)
    ?? candidates.find(photo => photo.defaultCategoryCover
      || (photo.importSourcePath ?? photo.src ?? photo.imageUrl) === defaultPath)
    ?? candidates[0];
}
