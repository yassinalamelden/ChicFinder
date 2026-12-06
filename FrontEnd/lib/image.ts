"use client";

/** Decode a photo (respecting EXIF rotation) and re-encode it as a JPEG no larger than maxSide. */
export async function downscale(input: Blob, maxSide = 1280, quality = 0.88): Promise<Blob> {
  const bitmap = await createImageBitmap(input, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) {
    if (!input.type.startsWith("image/")) throw new Error("That file isn't an image.");
    return input; // let the server try (e.g. HEIC on Safari)
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't process the photo."))), "image/jpeg", quality),
  );
}

/** Small data-URL thumbnail for recent-search history. */
export async function thumbnailDataUrl(input: Blob, maxSide = 240): Promise<string> {
  const small = await downscale(input, maxSide, 0.7);
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(small);
  });
}

/** Grab the current frame of a <video> as a JPEG blob. */
export function captureFrame(video: HTMLVideoElement, mirror: boolean): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d")!;
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't capture the photo."))), "image/jpeg", 0.9),
  );
}

export const formatEgp = (n?: number | null) =>
  n == null ? "Price n/a" : `EGP ${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
