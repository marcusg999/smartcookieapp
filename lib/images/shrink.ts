/**
 * Prepares a photo in the browser before it's uploaded:
 *
 * - Shrinks large photos so they fit the server's upload limit (4 MB:
 *   next.config serverActions.bodySizeLimit, under Vercel's 4.5 MB and
 *   Netlify's 6 MB request caps). Small files are sent as they are.
 * - Converts iPhone HEIC/HEIF photos (e.g. AirDropped to a Mac) to WebP or
 *   JPEG when this browser can open them (Safari can; Chrome can't). If it
 *   can't, it throws an Error with a message that says what to do.
 *
 * The browser applies the photo's rotation (EXIF orientation) when drawing.
 * The server still checks the file type, re-encodes it and strips EXIF
 * (lib/images/process.ts); this only saves bandwidth and adds HEIC support.
 */
export const UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;
const TARGET_BYTES = 3.5 * 1024 * 1024;
const MAX_SIDE = 2400;

export const HEIC_MESSAGE =
  "This photo is in the iPhone HEIC format, which this browser can't open. Upload it using Safari, or on a Mac open it in Preview and choose File → Export → JPEG.";

export function isHeic(file: File): boolean {
  return /^image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

// Safari's canvas can't encode WebP (it quietly returns PNG), so check the
// type we got back and fall back to JPEG.
const OUTPUTS = [
  { type: "image/webp", ext: "webp" },
  { type: "image/jpeg", ext: "jpg" },
] as const;

export async function shrinkForUpload(file: File): Promise<File> {
  const heic = isHeic(file);
  if (!heic && file.size <= TARGET_BYTES) return file;
  if (typeof createImageBitmap !== "function") {
    if (heic) throw new Error(HEIC_MESSAGE);
    return file;
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    if (heic) throw new Error(HEIC_MESSAGE);
    return file; // not decodable here (e.g. AVIF on an older browser): let the server decide
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const base = file.name.replace(/\.[^.]+$/, "") || "photo";
  for (const out of OUTPUTS) {
    for (const quality of [0.9, 0.8, 0.7]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, out.type, quality));
      if (!blob || blob.type !== out.type) break; // this browser can't encode it: try the next type
      if (blob.size <= TARGET_BYTES) return new File([blob], `${base}.${out.ext}`, { type: out.type });
    }
  }
  if (heic) throw new Error(HEIC_MESSAGE);
  return file;
}

/** Message for an upload the server refused before the action ran (too large, network). */
export const UPLOAD_FAILED_MESSAGE =
  "That upload didn't go through. Try a smaller image (under 4 MB) or check your connection.";

/** shrinkForUpload, or null after showing why the photo can't be used. */
export async function prepareUpload(file: File, onError: (message: string) => void): Promise<File | null> {
  try {
    return await shrinkForUpload(file);
  } catch (e) {
    onError(e instanceof Error ? e.message : UPLOAD_FAILED_MESSAGE);
    return null;
  }
}
