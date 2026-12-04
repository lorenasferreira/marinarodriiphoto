// Preserve the order within each orientation. Curated sequences also retain
// the positions of landscape photographs relative to their surrounding portraits.
export function galleryLayout(images, preserveSequence = false) {
  const layout = [];
  let pendingPortrait = null;
  const add = (image, placement) => layout.push({ image, placement });

  for (const image of images) {
    if (image.width > image.height) {
      if (preserveSequence && pendingPortrait) {
        add(pendingPortrait, "solo");
        pendingPortrait = null;
      }
      add(image, "landscape");
    } else if (pendingPortrait) {
      add(pendingPortrait, "portrait");
      add(image, "portrait");
      pendingPortrait = null;
    } else {
      pendingPortrait = image;
    }
  }

  if (pendingPortrait) add(pendingPortrait, "solo");
  return layout;
}
