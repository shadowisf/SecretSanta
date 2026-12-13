import { GIFT_PHOTO_MAX_BYTES } from "@santa/shared";
import { fail } from "./http";

/** The image type, judged by the file's own first bytes (not what the browser claims). */
function sniff(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Checks an uploaded photo and returns it ready to store (base64). */
export function readPhoto(body: ArrayBuffer): { mime: string; data: string } {
  if (body.byteLength === 0) fail(400, "Choose a photo to upload.");
  if (body.byteLength > GIFT_PHOTO_MAX_BYTES)
    fail(413, "That photo is too big. Try a smaller one.");
  const bytes = new Uint8Array(body);
  const mime = sniff(bytes);
  if (!mime) fail(415, "That doesn't look like a photo (JPEG, PNG or WebP).");
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return { mime, data: btoa(binary) };
}

/** A stored photo as an image response. */
export function photoResponse(photo: { mime: string; data: string }) {
  const binary = atob(photo.data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Response(bytes, {
    headers: { "Content-Type": photo.mime, "Content-Length": String(bytes.length) },
  });
}
