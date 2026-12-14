import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "../config";

const url = (import.meta.env.VITE_SUPABASE_URL as string) || SUPABASE_URL;
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || SUPABASE_PUBLISHABLE_KEY;

export const configured = Boolean(url && key);
export const supabase = createClient(url || "https://placeholder.supabase.co", key || "placeholder");

export type Profile = { id: string; full_name: string; role?: "patron" | "employe"; active?: boolean };

// Rôle de la personne connectée (rempli par App au chargement)
export const session = { role: "employe" as "patron" | "employe" };
export const isPatron = () => session.role === "patron";
export type Vehicle = {
  id: number; brand: string; model: string; year: number | null; mileage: number | null;
  plate: string | null; notes: string | null; created_at: string; created_by: string | null;
  fuel?: string | null; engine_cc?: number | null; power_kw?: number | null; gearbox?: string | null; gearbox_code?: string | null;
  body_type?: string | null; vin?: string | null; engine_code?: string | null; color?: string | null; color_code?: string | null;
};
export type Part = {
  id: number; oem_number: string; name: string; designed_for: string | null; compatible: string[];
  vehicle_id: number | null; condition: "A" | "B" | "C" | "HS"; location: string | null;
  value: number; quantity: number; status: "en_stock" | "vendu" | "sorti"; photo_path: string | null; photo_paths: string[] | null;
  on_ovoko: boolean; ovoko_todo: boolean; ovoko_id: string | null; ovoko_pending?: boolean;
  category_group: string | null; category: string | null; position: string | null; quality: string;
  other_codes: string | null; internal_notes: string | null;
  notes: string | null; created_by: string | null; created_at: string; updated_at: string;
};
export type PartEvent = { id: number; part_id: number; action: string; details: string | null; user_id: string | null; created_at: string };

export type Lookup = { oem: string; name: string | null; compatible: string[]; suggestions?: string[]; source: string; warning?: string };

export async function lookupOem(oem: string, force = false): Promise<Lookup> {
  const { data, error } = await supabase.functions.invoke("lookup-oem", { body: { oem, force } });
  if (error) return { oem, name: null, compatible: [], source: "erreur", warning: "Identification indisponible (fonction serveur non déployée ?)" };
  return data as Lookup;
}

// URLs signées des photos (bucket privé), avec petit cache mémoire
const urlCache = new Map<string, { url: string; exp: number }>();
export async function photoUrls(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now();
  const out: Record<string, string> = {};
  const missing: string[] = [];
  for (const p of paths) {
    const c = urlCache.get(p);
    if (c && c.exp > now) out[p] = c.url; else missing.push(p);
  }
  if (missing.length) {
    const { data } = await supabase.storage.from("photos").createSignedUrls(missing, 3600);
    for (const d of data ?? []) {
      if (d.path && d.signedUrl) {
        out[d.path] = d.signedUrl;
        urlCache.set(d.path, { url: d.signedUrl, exp: now + 50 * 60 * 1000 });
      }
    }
  }
  return out;
}
