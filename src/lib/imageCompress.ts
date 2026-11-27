/**
 * Shrinks a photo in the browser before upload, so passport photos and
 * payment screenshots fit the Apps Script request limit on slow networks.
 */

export const MAX_UPLOAD_INPUT_BYTES = 5 * 1024 * 1024;

export interface CompressOptions {
  /** Longest side in pixels. */
  maxSide: number;
  /** JPEG quality 0-1. */
  quality: number;
  /** Largest acceptable output in bytes (approximate, from the base64 length). */
  maxOutputBytes: number;
}

export type CompressResult = { ok: true; dataUrl: string } | { ok: false; message: string };

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    img.src = url;
  });
}

export async function compressImage(file: File, opts: CompressOptions): Promise<CompressResult> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp|heic)$/i.test(file.name)) {
    return { ok: false, message: "Choose a photo (JPG or PNG)." };
  }
  if (file.size > MAX_UPLOAD_INPUT_BYTES) {
    return { ok: false, message: "That file is bigger than 5 MB. Choose a smaller photo." };
  }
  let img: HTMLImageElement;
  try {
    img = await loadImage(file);
  } catch {
    return { ok: false, message: "We could not open that photo. Try a JPG or PNG." };
  }
  let side = opts.maxSide;
  let quality = opts.quality;
  for (let attempt = 0; attempt < 5; attempt++) {
    const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { ok: false, message: "Your browser could not prepare the photo." };
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    if ((dataUrl.length * 3) / 4 <= opts.maxOutputBytes) return { ok: true, dataUrl };
    side = Math.round(side * 0.8);
    quality = Math.max(0.45, quality - 0.1);
  }
  return { ok: false, message: "That photo is too detailed to upload. Try a simpler or smaller photo." };
}

export const PASSPORT_PHOTO: CompressOptions = { maxSide: 400, quality: 0.8, maxOutputBytes: 60_000 };
export const DOCUMENT_PHOTO: CompressOptions = { maxSide: 1400, quality: 0.72, maxOutputBytes: 600_000 };
