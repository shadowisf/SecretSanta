import { GIFT_PHOTO_MAX_SIDE } from "@santa/shared";

/**
 * Shrinks a photo in the browser before it's uploaded: fits it in a 1200px box and saves it as a
 * JPEG, so phone photos (several MB) become about 100–300 KB. Also fixes rotation from the camera.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo (JPEG, PNG, HEIC…).");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("Couldn't read that photo. Try another one.");
  });
  const scale = Math.min(1, GIFT_PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.82),
  );
  if (!blob) throw new Error("Couldn't prepare that photo. Try another one.");
  return blob;
}
