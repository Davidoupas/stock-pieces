// Formulaire de vente : quantité, prix, canal (Comptoir / Ovoko / Autre), remarque.
import { useState } from "react";
import { euro } from "../lib/oem";
import { supabase, type Part } from "../lib/supabase";
import { ovokoSetStatus } from "../lib/ovokoApi";

export const CHANNELS = { comptoir: "Comptoir", ovoko: "Ovoko", autre: "Autre" } as const;
export type Channel = keyof typeof CHANNELS;

export function SellForm({ part, onDone, onCancel }: { part: Part; onDone: (channel: Channel) => void; onCancel: () => void }) {
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState(String(part.value ?? ""));
  const [channel, setChannel] = useState<Channel>(() => {
    try { return (localStorage.getItem("lastChannel") as Channel) || "comptoir"; } catch { return "comptoir"; }
  });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const p = Number(price.replace(",", "."));
  const sell = async () => {
    setErr(null);
    if (price === "" || isNaN(p) || p < 0) { setErr("Indique le prix de vente."); return; }
    setBusy(true);
    const { error } = await supabase.rpc("sell_part", { p_part: part.id, p_qty: qty, p_price: p, p_channel: channel, p_note: note });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    try { localStorage.setItem("lastChannel", channel); } catch { /* ignore */ }
    // Vendue au comptoir (tout le stock) alors qu'elle est sur Ovoko → retirée d'Ovoko automatiquement
    if (part.ovoko_id && channel !== "ovoko" && qty === part.quantity) {
      try { await ovokoSetStatus(part, "sold"); } catch { /* échec : le rappel « à retirer d'Ovoko » reste affiché */ }
    }
    navigator.vibrate?.(80);
    onDone(channel);
  };

  return (
    <div className="card sell">
      <div>
        <div className="title">Vendre : {part.name}</div>
        <div className="muted small mono">{part.oem_number}{part.location ? ` · ${part.location}` : ""} · {part.quantity} en stock</div>
      </div>
      <div className="seg">
        {(Object.keys(CHANNELS) as Channel[]).map((c) => (
          <button key={c} type="button" className={channel === c ? "on" : ""} onClick={() => setChannel(c)}>{CHANNELS[c]}</button>
        ))}
      </div>
      {part.on_ovoko && channel !== "ovoko" && (
        <div className="notice">{part.ovoko_id
          ? "🔄 En ligne sur Ovoko : l'app va essayer de retirer l'annonce automatiquement (sinon, un rappel s'affichera)."
          : "⚠️ En ligne sur Ovoko (annonce non reliée) : pense à retirer l'annonce après la vente."}</div>
      )}
      <div className="row">
        <label>Prix unitaire (€)<input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        {part.quantity > 1 && (
          <label>Quantité
            <div className="stepper">
              <button type="button" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
              <span>{qty}</span>
              <button type="button" onClick={() => setQty(Math.min(part.quantity, qty + 1))}>+</button>
            </div>
          </label>
        )}
      </div>
      <label>Remarque (client, n° commande…)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="facultatif" /></label>
      {err && <div className="notice">{err}</div>}
      <div className="row">
        <button className="btn" onClick={onCancel}>Annuler</button>
        <button className="btn primary" disabled={busy} onClick={sell}>
          {busy ? "…" : `Vendre ${qty > 1 ? `${qty} × ` : ""}${isNaN(p) ? "" : euro(p * qty)}`}
        </button>
      </div>
    </div>
  );
}
