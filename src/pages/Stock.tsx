import { useEffect, useMemo, useState } from "react";
import type { Nav } from "../App";
import { euro } from "../lib/oem";
import { photoUrls, supabase, type Part } from "../lib/supabase";

type Row = Part & { creator: { full_name: string } | null; vehicle: { brand: string; model: string; year: number | null } | null };

export function Stock({ nav, vehicleId }: { nav: Nav; vehicleId?: number }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"en_stock" | "vendu" | "sorti" | "tous">("en_stock");
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    let query = supabase.from("parts")
      .select("*, creator:profiles!created_by(full_name), vehicle:vehicles(brand, model, year)")
      .order("created_at", { ascending: false }).limit(1000);
    if (status !== "tous") query = query.eq("status", status);
    if (vehicleId) query = query.eq("vehicle_id", vehicleId);
    query.then(async ({ data }) => {
      const list = (data as Row[]) ?? [];
      setRows(list);
      setLoading(false);
      const paths = list.map((r) => r.photo_path).filter(Boolean) as string[];
      if (paths.length) setThumbs(await photoUrls(paths.slice(0, 200)));
    });
  }, [status, vehicleId]);

  const filtered = useMemo(() => {
    const s = q.toUpperCase().replace(/\s+/g, "");
    const t = q.toLowerCase().trim();
    if (!t) return rows;
    return rows.filter((r) =>
      r.oem_number.includes(s) ||
      r.name.toLowerCase().includes(t) ||
      (r.location ?? "").toLowerCase().includes(t) ||
      (r.designed_for ?? "").toLowerCase().includes(t) ||
      (r.vehicle ? `${r.vehicle.brand} ${r.vehicle.model}`.toLowerCase().includes(t) : false) ||
      r.compatible.some((c) => c.toLowerCase().includes(t)),
    );
  }, [rows, q]);

  const total = filtered.reduce((s, r) => s + Number(r.value) * r.quantity, 0);
  const count = filtered.reduce((s, r) => s + r.quantity, 0);

  const exportCsv = () => {
    const head = ["OEM", "Nom", "Conçue pour", "Véhicule d'origine", "État", "Emplacement", "Valeur", "Quantité", "Statut", "Ajoutée par", "Date"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = filtered.map((r) => [
      r.oem_number, r.name, r.designed_for, r.vehicle ? `${r.vehicle.brand} ${r.vehicle.model} ${r.vehicle.year ?? ""}` : "",
      r.condition, r.location, String(r.value).replace(".", ","), r.quantity, r.status, r.creator?.full_name,
      new Date(r.created_at).toLocaleString("fr-BE"),
    ].map(esc).join(";"));
    const blob = new Blob(["\uFEFF" + [head.map(esc).join(";"), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher : OEM, nom, modèle, emplacement…" />
      <div className="seg">
        {([["en_stock", "En stock"], ["vendu", "Vendues"], ["sorti", "Sorties"], ["tous", "Tout"]] as const).map(([k, l]) => (
          <button key={k} className={status === k ? "on" : ""} onClick={() => setStatus(k)}>{l}</button>
        ))}
      </div>
      {vehicleId && <div className="pill">Filtré sur un véhicule <button className="link" onClick={() => nav({ name: "stock" })}>retirer</button></div>}
      <div className="row between small">
        <span className="muted">{count} pièce(s) · <b>{euro(total)}</b></span>
        <button className="link" onClick={exportCsv}>Exporter (Excel)</button>
      </div>

      <div className="list">
        {loading && <div className="muted">Chargement…</div>}
        {!loading && filtered.length === 0 && <div className="muted">Aucune pièce.</div>}
        {filtered.map((r) => (
          <button key={r.id} className="item" onClick={() => nav({ name: "part", id: r.id })}>
            <div className="thumb">{r.photo_path && thumbs[r.photo_path] ? <img src={thumbs[r.photo_path]} alt="" loading="lazy" /> : null}</div>
            <div className="grow">
              <div className="title">{r.name}{r.quantity > 1 ? ` ×${r.quantity}` : ""}{r.on_ovoko && <span className="tag">Ovoko</span>}</div>
              <div className="muted small mono">{r.oem_number}</div>
              <div className="muted small">{[r.location, r.vehicle ? `${r.vehicle.model}` : r.designed_for, r.creator?.full_name].filter(Boolean).join(" · ")}</div>
            </div>
            <div className="price">{euro(Number(r.value))}<span className={`grade g${r.condition}`}>{r.condition}</span></div>
          </button>
        ))}
      </div>
    </>
  );
}
