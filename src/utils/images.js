import { IMAGES, IMAGES_SMALL } from "../data/seed";

/** Resolves a campaign's `image` (built-in key or uploaded data URL) to a src. */
export function campaignImage(campaign) {
  if (!campaign) return IMAGES.pottery;
  return IMAGES[campaign.image] || campaign.image || IMAGES.pottery;
}

/** A srcSet for built-in covers that have a small version, so phones download less. */
export function campaignSrcSet(campaign) {
  const small = campaign && IMAGES_SMALL[campaign.image];
  return small ? `${small} 600w, ${IMAGES[campaign.image]} 1200w` : undefined;
}

/** srcSet for a success story image. */
export function storySrcSet(story) {
  return story.imageSmall ? `${story.imageSmall} 600w, ${story.image} 1200w` : undefined;
}

/** Card-sized images: full width on phones, a third of the page on desktop. */
export const CARD_SIZES = "(max-width: 600px) 100vw, (max-width: 880px) 50vw, 380px";

/** Reads an image file and downsizes it to a JPEG data URL for local storage. */
export function resizeImageFile(file, maxWidth = 1000, quality = 0.8) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please choose an image file."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("That image could not be opened."));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
