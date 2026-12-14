// Comptoir : retrouver une pièce (scan ou recherche), la vendre, voir les ventes.
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import type { Nav } from "../App";
import { CHANNELS, SellForm, type Channel } from "../components/SellForm";
import { OvokoTodo } from "../components/OvokoTodo";
import { ovokoLinkAll, ovokoPing, ovokoSetStatus } from "../lib/ovokoApi";
import { euro, isMercedes, normalize } from "../lib/oem";
import { isPatron, supabase, type Part } from "../lib/supabase";

const Scanner = lazy(() => import("../components/Scanner").then((m) => ({ default: m.Scanner })));

type Sale = {
  id: number; part_id: number; quantity: number; price: number; total: number; channel: Channel;
  note: string | null; sold_at: string;
  part: { name: string; oem_number: string; ovoko_id: string | null; on_ovoko: boolean } | null;
  seller: { full_name: string } | null;
};

const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const startOfMonth = () => { const d = startOfDay(); d.setDate(1); return d; };

export function Sales({ nav }: { nav: Nav }) {
  const [q, setQ] = useState("");
  const [scan, setScan] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [results, setResults] = useState<Part[] | null>(null);
  const [selling, setSelling] = useState<Part | null>(null);
  const [sales, setSales] = useState<Sale[]>([]);
  const [done, setDone] = useState<string | null>(null);

  const loadSales = async () => {
    const { data } = await supabase.from("sales")
      .select("*, part:parts(name, oem_number, ovoko_id, on_ovoko), seller:profiles!sold_by(full_name)")
      .gte("sold_at", startOfMonth().toISOString())
      .order("sold_at", { ascending: false });
    setSales((data as Sale[]) ?? []);
  };
  useEffect(() => { loadSales(); }, []);

  const search = async (term: string) => {
    const t = term.trim();
    if (!t) { setResults(null); return; }
    const oem = normalize(t);
    const { data } = await supabase.from("parts").select("*").eq("status", "en_stock")
      .or(`oem_number.ilike.%${oem.replace(/[,()%]/g, "")}%,other_codes.ilike.%${oem.replace(/[,()%]/g, "")}%,name.ilike.%${t.replace(/[,()%]/g, "")}%`)
      .order("created_at", { ascending: false }).limit(30);
    const list = (data as Part[]) ?? [];
    setResults(list);
    if (list.length === 1) setSelling(list[0]);
  };

  // Photo de l'étiquette (même lecture que pour l'ajout) → retrouve la pièce par n'importe quel numéro lu
  const fromLabelPhoto = async (f: File | null) => {
    if (!f) return;
    setHint("Analyse de la photo…"); setResults(null);
    try {
      const { readLabel } = await import("../lib/ocr");
      const { numbers } = await readLabel(f, setHint);
      if (!numbers.length) { setHint("Aucun numéro lu. Rapproche-toi de l'étiquette, évite les reflets, ou tape le numéro."); return; }
      const oems = numbers.map((n) => n.oem);
      const or = oems.flatMap((o) => [`oem_number.eq.${o}`, `other_codes.ilike.%${o}%`]).join(",");
      const { data } = await supabase.from("parts").select("*").eq("status", "en_stock").or(or)
        .order("created_at", { ascending: false }).limit(30);
      const list = (data as Part[]) ?? [];
      setQ(numbers[0].oem); setResults(list);
      setHint(list.length ? null : `Numéro lu : ${oems.join(", ")} — aucune pièce en stock avec ce numéro.`);
      if (list.length === 1) setSelling(list[0]);
    } catch { setHint("Lecture impossible. Tape le numéro ou le nom."); }
  };

  const onScan = useCallback((raw: string) => {
    if (!isMercedes(raw)) { setHint(`Code-barres ${raw} : pas un numéro Mercedes. Tape le numéro ou le nom.`); return false; }
    const oem = normalize(raw);
    setScan(false); setHint(null); setQ(oem); search(oem);
    return true;
  }, []);

  const [todoKey, setTodoKey] = useState(0);
  const afterSale = (channel: Channel) => {
    const ovoko = selling?.on_ovoko && channel !== "ovoko";
    setDone(`Vendu : ${selling?.name}${ovoko ? " — ⚠️ retire-la d'Ovoko" : ""}`);
    setTodoKey((k) => k + 1);
    setSelling(null); setResults(null); setQ("");
    loadSales();
    setTimeout(() => setDone(null), 6000);
  };

  const cancel = async (s: Sale) => {
    if (!confirm(`Annuler la vente de « ${s.part?.name} » ? La pièce revient en stock.`)) return;
    const { error } = await supabase.rpc("cancel_sale", { p_sale: s.id });
    if (error) { alert(error.message); return; }
    // Vente comptoir annulée → l'annonce Ovoko retirée est remise en vente
    if (s.channel !== "ovoko" && s.part?.ovoko_id && !s.part.on_ovoko) {
      try { await ovokoSetStatus({ id: s.part_id, ovoko_id: s.part.ovoko_id }, "in_stock"); } catch { /* à remettre à la main */ }
    }
    loadSales();
  };

  const today = sales.filter((s) => new Date(s.sold_at) >= startOfDay());
  const sum = (l: Sale[]) => l.reduce((a, s) => a + Number(s.total), 0);
  const byChannel = (Object.keys(CHANNELS) as Channel[])
    .map((c) => ({ c, l: sales.filter((s) => s.channel === c) }))
    .filter((x) => x.l.length);

  return (
    <>
      <div className="stats">
        <div className="stat"><b>{euro(sum(today))}</b><span>aujourd'hui ({today.length})</span></div>
        <div className="stat"><b>{euro(sum(sales))}</b><span>ce mois ({sales.length})</span></div>
        <div className="stat"><b>{sales.reduce((a, s) => a + s.quantity, 0)}</b><span>pièces vendues (mois)</span></div>
      </div>
      {byChannel.length > 0 && (
        <div className="muted small center">{byChannel.map((x) => `${CHANNELS[x.c]} : ${euro(sum(x.l))}`).join("  ·  ")}</div>
      )}

      <OvokoBox />
      {done && <div className="pill ok">✅ {done}</div>}
      <OvokoTodo key={todoKey} nav={nav} />

      {selling ? (
        <SellForm part={selling} onDone={afterSale} onCancel={() => setSelling(null)} />
      ) : (
        <div className="card">
          <div className="title">Vendre une pièce</div>
          {scan ? (
            <>
              <Suspense fallback={<div className="scanner" />}><Scanner onResult={onScan} /></Suspense>
              <button className="btn" onClick={() => setScan(false)}>Fermer la caméra</button>
            </>
          ) : (
            <>
              <label className="btn primary big center">
                📷 Photographier l'étiquette
                <input type="file" accept="image/*" capture="environment" hidden
                  onChange={(e) => { fromLabelPhoto(e.target.files?.[0] ?? null); e.target.value = ""; }} />
              </label>
              <button className="btn" onClick={() => { setHint(null); setScan(true); }}>▦ Scanner un code-barres en direct</button>
            </>
          )}
          {hint && <div className="pill">{hint}</div>}
          <form className="row" onSubmit={(e) => { e.preventDefault(); search(q); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="N° OEM ou nom de la pièce" autoCapitalize="characters" autoCorrect="off" />
            <button className="btn" style={{ flex: "none" }}>Chercher</button>
          </form>
          {results && results.length === 0 && <div className="muted">Aucune pièce en stock ne correspond.</div>}
          {results && results.length > 1 && (
            <div className="list">
              {results.map((p) => (
                <button key={p.id} className="item" onClick={() => setSelling(p)}>
                  <div className="grow">
                    <div className="title">{p.name}{p.quantity > 1 ? ` ×${p.quantity}` : ""}{p.on_ovoko && <span className="tag">Ovoko</span>}</div>
                    <div className="muted small mono">{p.oem_number}</div>
                    <div className="muted small">{[p.location, `état ${p.condition}`].filter(Boolean).join(" · ")}</div>
                  </div>
                  <div className="price">{euro(Number(p.value))}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <h3>Ventes du mois</h3>
      <div className="list">
        {sales.length === 0 && <div className="muted">Aucune vente ce mois-ci.</div>}
        {sales.map((s) => (
          <div key={s.id} className="item">
            <div className="grow" onClick={() => nav({ name: "part", id: s.part_id })}>
              <div className="title">{s.part?.name ?? "Pièce supprimée"}</div>
              <div className="muted small">
                {CHANNELS[s.channel]} · {s.seller?.full_name ?? "?"} · {new Date(s.sold_at).toLocaleString("fr-BE", { dateStyle: "short", timeStyle: "short" })}
              </div>
              {s.note && <div className="muted small">{s.note}</div>}
            </div>
            <div className="price">
              {euro(Number(s.total))}
              {s.quantity > 1 && <span className="muted small">{s.quantity} × {euro(Number(s.price))}</span>}
              {isPatron() && <button className="link small" onClick={() => cancel(s)}>annuler</button>}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// Connexion Ovoko : état + relier les pièces du stock à leurs annonces (par numéro OEM)
function OvokoBox() {
  const [state, setState] = useState<string>("Vérification de la connexion Ovoko…");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hook, setHook] = useState("");
  useEffect(() => {
    ovokoPing().then((r) => { setOk(true); setHook(r.webhook); setState(`Ovoko connecté${r.total != null ? ` · ${r.total} annonces` : ""}`); })
      .catch(() => setState("Ventes Ovoko → stock : actif (pièces avec n° d'annonce). Retrait auto d'Ovoko : en attente des accès API Ovoko."));
  }, []);
  const link = async () => {
    setBusy(true); setState("Recherche de tes annonces Ovoko pour chaque pièce du stock…");
    try {
      const r = await ovokoLinkAll();
      setState(`${r.linked} pièce(s) reliée(s) à leur annonce sur ${r.checked} vérifiée(s)` + (r.doubt.length ? ` · ${r.doubt.length} avec plusieurs annonces possibles (à relier à la main)` : ""));
    } catch (e) { setState("Erreur : " + (e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="card">
      <div className="row between"><b>🔗 Ovoko</b>{ok && <button className="btn" disabled={busy} onClick={link}>Relier le stock</button>}</div>
      <div className="muted small">{state}</div>
      {hook && (
        <details>
          <summary className="small muted">Adresse webhook à donner à Ovoko (ventes Ovoko → stock automatique)</summary>
          <div className="row"><input readOnly value={hook} className="mono small" /><button className="btn" style={{ flex: "none" }} onClick={() => navigator.clipboard.writeText(hook)}>Copier</button></div>
        </details>
      )}
    </div>
  );
}
