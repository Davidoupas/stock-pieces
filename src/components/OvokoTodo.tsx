// Rappel : pièces vendues ailleurs qu'Ovoko alors qu'elles y sont en ligne → à retirer (ou ajuster) sur Ovoko.
import { useEffect, useState } from "react";
import type { Nav } from "../App";
import { supabase } from "../lib/supabase";

type Todo = { id: number; name: string; oem_number: string; status: string; quantity: number; ovoko_id: string | null };

export async function markOvokoDone(p: { id: number; status: string }) {
  // Pièce entièrement vendue : l'annonce Ovoko n'existe plus. Sinon (vente partielle) elle reste en ligne.
  await supabase.from("parts").update({ ovoko_todo: false, ...(p.status !== "en_stock" ? { on_ovoko: false } : {}) }).eq("id", p.id);
}

export function OvokoTodo({ nav, compact = false }: { nav: Nav; compact?: boolean }) {
  const [list, setList] = useState<Todo[]>([]);
  const load = async () => {
    const { data } = await supabase.from("parts").select("id, name, oem_number, status, quantity, ovoko_id")
      .eq("ovoko_todo", true).order("updated_at", { ascending: false });
    setList((data as Todo[]) ?? []);
  };
  useEffect(() => { load(); }, []);
  if (!list.length) return null;

  if (compact) {
    return (
      <button className="card warn" onClick={() => nav({ name: "sales" })}>
        <b>⚠️ {list.length} pièce{list.length > 1 ? "s" : ""} à retirer d'Ovoko</b>
        <span className="muted small">Vendue(s) au comptoir — touche pour voir</span>
      </button>
    );
  }
  return (
    <div className="card warn">
      <b>⚠️ À retirer d'Ovoko ({list.length})</b>
      <div className="muted small">Vendues ailleurs que sur Ovoko. Retire l'annonce sur Ovoko, puis touche « Fait ».</div>
      {list.map((t) => (
        <div key={t.id} className="row between">
          <div className="grow" onClick={() => nav({ name: "part", id: t.id })}>
            <div className="title">{t.name}</div>
            <div className="muted small mono">
              {t.oem_number}{t.ovoko_id ? ` · annonce ${t.ovoko_id}` : ""}
              {t.status === "en_stock" ? ` · reste ${t.quantity} : ajuste la quantité` : ""}
            </div>
          </div>
          <button className="btn" onClick={async () => { await markOvokoDone(t); load(); }}>Fait</button>
        </div>
      ))}
    </div>
  );
}
