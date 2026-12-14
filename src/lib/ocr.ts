// Lecture d'une photo d'étiquette : code-barres d'abord, puis texte imprimé (OCR).
// Une étiquette Mercedes porte souvent plusieurs numéros : le numéro de la pièce (souvent « 900 », marqué ZB)
// et des numéros matériel / logiciel (HW / SW, souvent « 901 » / « 902 »). On choisit le principal
// et on garde les autres comme « autres codes ».
import { BrowserMultiFormatReader } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { normalize } from "./oem";

type Detector = { detect: (src: ImageBitmapSource) => Promise<{ rawValue: string }[]> };
export type LabelNumber = { oem: string; role: "principal" | "HW" | "SW" | "autre"; score: number };
export type LabelResult = { main: string | null; numbers: LabelNumber[] };

// ── Images ────────────────────────────────────────────────────────────────
async function toCanvas(file: File, max: number): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}
function gray(c: HTMLCanvasElement) {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  const g = new Float32Array(c.width * c.height);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return g;
}
function fromGray(c: HTMLCanvasElement, f: (j: number) => number) {
  const out = document.createElement("canvas"); out.width = c.width; out.height = c.height;
  const ctx = out.getContext("2d")!; const img = ctx.createImageData(c.width, c.height); const d = img.data;
  for (let j = 0, i = 0; j < c.width * c.height; j++, i += 4) { const v = f(j); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  ctx.putImageData(img, 0, 0); return out;
}
// Contraste global (étiquettes blanches bien éclairées)
function contrast(c: HTMLCanvasElement) {
  const g = gray(c);
  return fromGray(c, (j) => (g[j] > 140 ? 255 : g[j] < 90 ? 0 : (g[j] - 90) * 5.1));
}
// Seuil adaptatif (étiquettes grises, ombres, reflets : ex. étiquettes Bosch)
function adaptive(c: HTMLCanvasElement, win = 31, k = 12) {
  const w = c.width, h = c.height, g = gray(c), I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  const r = win >> 1;
  return fromGray(c, (j) => {
    const x = j % w, y = (j / w) | 0;
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
    const s = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
    return g[j] < s / ((x1 - x0) * (y1 - y0)) - k ? 0 : 255;
  });
}
function rotate(c: HTMLCanvasElement) {
  const r = document.createElement("canvas"); r.width = c.height; r.height = c.width;
  const ctx = r.getContext("2d")!; ctx.translate(r.width, 0); ctx.rotate(Math.PI / 2); ctx.drawImage(c, 0, 0);
  return r;
}

// ── Codes-barres (1D et Data Matrix) ──────────────────────────────────────
async function barcodes(file: File): Promise<string[]> {
  const found: string[] = [];
  const BD = (window as unknown as { BarcodeDetector?: new () => Detector }).BarcodeDetector;
  if (BD) {
    try { const bmp = await createImageBitmap(file); for (const r of await new BD().detect(bmp)) found.push(r.rawValue); bmp.close(); } catch { /* non supporté */ }
  }
  // ZXing ne rend qu'un code par passe : une passe par famille de formats, sur deux tailles d'image
  const groups = [[BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.EAN_13], [BarcodeFormat.DATA_MATRIX], [BarcodeFormat.QR_CODE]];
  for (const size of [1600, 2600]) {
    const canvas = await toCanvas(file, size);
    for (const formats of groups) {
      const hints = new Map(); hints.set(DecodeHintType.TRY_HARDER, true); hints.set(DecodeHintType.POSSIBLE_FORMATS, formats);
      try { found.push(new BrowserMultiFormatReader(hints).decodeFromCanvas(canvas).getText()); } catch { /* rien dans ce format */ }
    }
    if (found.some((t) => /A\d{10}/.test(t.toUpperCase()))) break;
  }
  return found;
}

// ── Extraction + rôle de chaque numéro ────────────────────────────────────
// Rôle déduit du texte autour : « SW A 205… », « … ZGS(HW) », « (ZB) » = ensemble complet.
function roleOf(before: string, after: string, oem: string): LabelNumber["role"] {
  const b = before.slice(-6), a = after.slice(0, 14);
  if (/\(ZB\)|\bZB\b/.test(a)) return "principal";
  if (/H\s?W\b|\(HW\)|HU\b/.test(b) || /\(HW\)/.test(a)) return "HW";
  if (/S\s?W\b|\(SW\)|SU\b/.test(b) || /\(SW\)/.test(a)) return "SW";
  const g = oem.slice(4, 7);
  return g === "901" ? "HW" : g === "902" ? "SW" : "autre";
}

export function extractNumbers(text: string): { oem: string; role: LabelNumber["role"] }[] {
  const t = text.toUpperCase().replace(/[|]/g, "1").replace(/O(?=\d)|(?<=\d)O/g, "0");
  const out: { oem: string; role: LabelNumber["role"] }[] = [];
  const push = (raw: string, before: string, after: string) => {
    const oem = normalize(raw);
    if (!/^A\d{10}$|^Q\d{7}V\d{3}$/.test(oem)) return;
    const role = roleOf(before, after, oem);
    const prev = out.find((x) => x.oem === oem);
    if (!prev) out.push({ oem, role }); else if (prev.role === "autre" && role !== "autre") prev.role = role;
  };
  // A 222 900 07 02 — l'OCR lit parfois le A comme 4 ou R ; suivi possible d'un code couleur (A9068301785KZ)
  const re = /(?:^|[^A-Z0-9])[A4R]\s?[.-]?\s?(\d{3})\s?[.-]?\s?(\d{3})\s?[.-]?\s?(\d{2})\s?[.-]?\s?(\d{2})(?!\d)/g;
  for (const m of t.matchAll(re)) push(`A${m[1]}${m[2]}${m[3]}${m[4]}`, t.slice(Math.max(0, m.index! - 8), m.index! + 1), t.slice(m.index! + m[0].length));
  for (const m of t.matchAll(/A(\d{10})/g)) push(`A${m[1]}`, t.slice(Math.max(0, m.index! - 8), m.index!), t.slice(m.index! + m[0].length));
  for (const m of t.matchAll(/Q\s?\d{7}\s?V\s?\d{3}/g)) push(m[0], "", "");
  return out;
}

const ROLE_RANK = { principal: 3, autre: 2, HW: 1, SW: 0 } as const;
function decide(numbers: LabelNumber[]): LabelResult {
  numbers.sort((a, b) => ROLE_RANK[b.role] - ROLE_RANK[a.role] || b.score - a.score);
  return { main: numbers[0]?.oem ?? null, numbers };
}
function addVotes(acc: Map<string, LabelNumber>, list: { oem: string; role: LabelNumber["role"] }[], weight: number) {
  for (const n of list) {
    const cur = acc.get(n.oem);
    if (!cur) acc.set(n.oem, { ...n, score: weight });
    else { cur.score += weight; if (cur.role === "autre" && n.role !== "autre") cur.role = n.role; }
  }
}

// Ancienne interface (liste simple, numéro principal en premier)
export const extractOems = (text: string) => extractNumbers(text).map((n) => n.oem);

export async function readLabel(file: File, onStatus?: (s: string) => void): Promise<LabelResult> {
  onStatus?.("Recherche d'un code-barres…");
  const votes = new Map<string, LabelNumber>();
  for (const code of await barcodes(file)) addVotes(votes, extractNumbers(code), 5);   // code-barres = très fiable
  // Le code-barres donne le numéro principal : inutile de lire le texte
  if ([...votes.values()].some((n) => n.role !== "HW" && n.role !== "SW")) return decide([...votes.values()]);

  onStatus?.("Lecture du texte de l'étiquette…");
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    await worker.setParameters({ tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .-()" });
    const base = await toCanvas(file, 2000);
    // Deux traitements d'image × deux modes de lecture ; un numéro lu plusieurs fois est plus sûr
    const passes: [() => HTMLCanvasElement, string][] = [
      [() => contrast(base), "11"], [() => adaptive(base), "11"], [() => contrast(base), "6"], [() => adaptive(base), "6"],
    ];
    for (const [img, psm] of passes) {
      await worker.setParameters({ tessedit_pageseg_mode: psm as never });
      addVotes(votes, extractNumbers((await worker.recognize(img())).data.text), 1);
      const best = [...votes.values()].sort((a, b) => b.score - a.score)[0];
      if (best && best.score >= 2 && best.role !== "HW" && best.role !== "SW") break;   // confirmé deux fois
    }
    if (!votes.size) {                                   // étiquette photographiée de travers
      await worker.setParameters({ tessedit_pageseg_mode: "11" as never });
      addVotes(votes, extractNumbers((await worker.recognize(rotate(contrast(base)))).data.text), 1);
    }
    return decide([...votes.values()]);
  } finally {
    await worker.terminate();
  }
}
