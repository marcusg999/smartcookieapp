/**
 * Shrinks a large photo in the browser before it's uploaded, so it fits the
 * server's upload limit (4 MB: next.config serverActions.bodySizeLimit,
 * under Vercel's 4.5 MB and Netlify's 6 MB request caps). Small files are
 * sent as they are. The server still checks the file type, re-encodes it and
 * strips EXIF (lib/images/process.ts); this only saves bandwidth.
 */
export const UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;
const TARGET_BYTES = 3.5 * 1024 * 1024;
const MAX_SIDE = 2400;

export async function shrinkForUpload(file: File): Promise<File> {
  if (file.size <= TARGET_BYTES || typeof createImageBitmap !== "function") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file; // not decodable here (e.g. AVIF on an older browser): let the server decide
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.9, 0.8, 0.7]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", quality));
    if (blob && blob.size <= TARGET_BYTES) {
      return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
    }
  }
  return file;
}

/** Message for an upload the server refused before the action ran (too large, network). */
export const UPLOAD_FAILED_MESSAGE =
  "That upload didn't go through. Try a smaller image (under 4 MB) or check your connection.";
