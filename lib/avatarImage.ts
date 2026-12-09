/** Photo types a profile photo may be (the same list the server signs uploads for). */
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** For the file input's `accept`. */
export const AVATAR_ACCEPT = PHOTO_TYPES.join(",");

/** Photos are shrunk to fit this many pixels on their longest side before uploading. */
const MAX_SIDE = 1024;
/** Smaller photos are sent as they are. */
const SEND_AS_IS_BYTES = 1024 * 1024;

function megabytes(bytes: number): string {
  return String(Math.floor(bytes / (1024 * 1024)));
}

/**
 * Check a chosen photo and shrink a large one in the browser, so a photo
 * straight from a phone camera uploads quickly and fits the size limit.
 * Throws an Error with a message to show when the photo cannot be used.
 */
export async function prepareAvatarImage(file: File, maxBytes: number): Promise<Blob> {
  if (!PHOTO_TYPES.includes(file.type)) {
    throw new Error("Choose a JPG, PNG, WebP or GIF image.");
  }
  // Redrawing a GIF would stop its animation, so it goes as it is.
  if (file.type === "image/gif") {
    if (file.size > maxBytes) throw new Error(`Choose a GIF under ${megabytes(maxBytes)} MB.`);
    return file;
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image could not be read. Try another one.");
  }
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= SEND_AS_IS_BYTES) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the photo. Try another browser.");
    // PNG keeps its transparency; everything else becomes a JPEG on white.
    const type = file.type === "image/png" ? "image/png" : "image/jpeg";
    if (type === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
    if (!blob) throw new Error("This image could not be read. Try another one.");
    if (blob.size > maxBytes) throw new Error(`This photo is too large. Choose one under ${megabytes(maxBytes)} MB.`);
    return blob;
  } finally {
    bitmap.close();
  }
}
