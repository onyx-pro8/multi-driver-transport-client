/** Shrink a photo in the browser before upload: max 1280 px, JPEG, under ~1.4 MB. */
export async function photoToDataUrl(file: File, maxSide = 1280): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo (JPEG, PNG or WebP)");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("This photo could not be read"));
      el.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot prepare photos");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.75, 0.6]) {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      // base64 is ~4/3 of the byte size; the server limit is 1.5 MB.
      if (dataUrl.length * 0.75 < 1_400_000) return dataUrl;
    }
    throw new Error("This photo is too large. Try a smaller one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
