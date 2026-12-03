// Lecture d'une photo d'étiquette : code-barres d'abord, puis texte imprimé (OCR).
import { BrowserMultiFormatReader } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { normalize } from "./oem";

type Detector = { detect: (src: ImageBitmapSource) => Promise<{ rawValue: string }[]> };

// Redimensionne et passe en niveaux de gris contrastés (aide l'OCR)
async function prepare(file: File, max = 2000): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const v = g > 140 ? 255 : g < 90 ? 0 : (g - 90) * 5.1;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

async function barcodes(file: File): Promise<string[]> {
  const found: string[] = [];
  const BD = (window as unknown as { BarcodeDetector?: new () => Detector }).BarcodeDetector;
  if (BD) {
    try {
      const bmp = await createImageBitmap(file);
      for (const r of await new BD().detect(bmp)) found.push(r.rawValue);
      bmp.close();
    } catch { /* non supporté */ }
  }
  if (!found.length) {
    const hints = new Map();
    hints.set(DecodeHintType.TRY_HARDER, true);
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.DATA_MATRIX, BarcodeFormat.QR_CODE,
      BarcodeFormat.EAN_13, BarcodeFormat.ITF,
    ]);
    const url = URL.createObjectURL(file);
    try { found.push((await new BrowserMultiFormatReader(hints).decodeFromImageUrl(url)).getText()); } catch { /* rien */ }
    URL.revokeObjectURL(url);
  }
  return found;
}

// Extrait les numéros Mercedes / Smart plausibles d'un texte
export function extractOems(text: string): string[] {
  const t = text.toUpperCase().replace(/[|]/g, "1").replace(/O(?=\d)|(?<=\d)O/g, "0");
  const out: string[] = [];
  const push = (s: string) => { const n = normalize(s); if (!out.includes(n)) out.push(n); };
  // A 222 900 07 02 (espaces, points ou tirets possibles) — l'OCR lit parfois le A comme 4
  for (const m of t.matchAll(/\b[A4]\s?[.-]?\s?(\d{3})\s?[.-]?\s?(\d{3})\s?[.-]?\s?(\d{2})\s?[.-]?\s?(\d{2})\b/g)) {
    push(`A${m[1]}${m[2]}${m[3]}${m[4]}`);
  }
  for (const m of t.matchAll(/Q\s?\d{7}\s?V\s?\d{3}/g)) push(m[0]);
  if (!out.length) for (const m of t.matchAll(/\b(\d{3})\s?(\d{3})\s?(\d{2})\s?(\d{2})\b/g)) push(`A${m[1]}${m[2]}${m[3]}${m[4]}`);
  return out;
}

export async function readLabel(file: File, onStatus?: (s: string) => void): Promise<string[]> {
  onStatus?.("Recherche d'un code-barres…");
  const codes = (await barcodes(file)).flatMap(extractOems);
  if (codes.length) return codes;

  onStatus?.("Lecture du texte de l'étiquette…");
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    await worker.setParameters({ tessedit_char_whitelist: "AQV0123456789 .-" });
    const canvas = await prepare(file);
    const { data } = await worker.recognize(canvas);
    let found = extractOems(data.text);
    if (!found.length) {
      // 2e essai : photo tournée de 90° (étiquette prise de travers)
      const r = document.createElement("canvas");
      r.width = canvas.height; r.height = canvas.width;
      const ctx = r.getContext("2d")!;
      ctx.translate(r.width, 0); ctx.rotate(Math.PI / 2); ctx.drawImage(canvas, 0, 0);
      found = extractOems((await worker.recognize(r)).data.text);
    }
    return found;
  } finally {
    await worker.terminate();
  }
}
