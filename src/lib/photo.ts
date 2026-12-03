import { supabase } from "./supabase";

// Réduit la photo (max 1600 px, JPEG) pour un envoi rapide depuis le garage
export async function compress(file: File, max = 1600, quality = 0.8): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return await new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("Compression impossible"))), "image/jpeg", quality),
  );
}

export async function uploadPhoto(file: File, oem: string): Promise<string> {
  const blob = await compress(file);
  const path = `${new Date().toISOString().slice(0, 7)}/${oem}-${crypto.randomUUID().slice(0, 8)}.jpg`;
  const { error } = await supabase.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return path;
}
