// Appels à la fonction serveur « ovoko » (les identifiants Ovoko restent côté serveur).
import { supabase } from "./supabase";

async function call<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("ovoko", { body });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export const ovokoPing = () => call<{ ok: boolean; total: number | null; statuses: { id: number; name: string }[]; webhook: string }>({ action: "ping" });
export const ovokoLinkAll = () => call<{ checked: number; linked: number; doubt: { id: number; oem: string; matches: number }[] }>({ action: "link_all" });

// Vendue ailleurs qu'Ovoko → l'annonce passe en « vendue » sur Ovoko ; retour → remise en vente
export async function ovokoSetStatus(part: { id: number; ovoko_id: string | null }, to: "sold" | "in_stock") {
  if (!part.ovoko_id) return false;
  await call({ action: "set_status", ovoko_id: part.ovoko_id, to });
  // L'annonce est réglée automatiquement : plus de rappel « à retirer d'Ovoko »
  await supabase.from("parts").update(to === "sold" ? { ovoko_todo: false, on_ovoko: false } : { on_ovoko: true }).eq("id", part.id);
  return true;
}
