import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import type { Nav } from "../App";
import { VehicleForm, VehicleSelect, useVehicles } from "../components/VehiclePicker";
import { decode, euro, isMercedes, type Decoded } from "../lib/oem";
import { CompatList } from "../components/Compat";
import { uploadPhoto } from "../lib/photo";
import { PhotoGrid } from "../components/PhotoGrid";
import { OvokoPublish } from "../components/OvokoPublish";
import { ListingFields, emptyListing, type Listing } from "../components/ListingFields";
import { suggestCategory, suggestPosition } from "../lib/ovoko";
import { lookupOem, supabase, type Lookup } from "../lib/supabase";

const Scanner = lazy(() => import("../components/Scanner").then((m) => ({ default: m.Scanner })));

type Props = { nav: Nav; currentVehicle: number | null; setCurrentVehicle: (id: number | null) => void };

export function AddPart({ nav, currentVehicle, setCurrentVehicle }: Props) {
  // Même déroulé qu'Ovoko : 1. étiquette → 2. photos guidées → 3. annonce (prix, détails) → en stock
  const [step, setStep] = useState<"scan" | "photos" | "form" | "done">("scan");
  const [liveScan, setLiveScan] = useState(false);
  const [manual, setManual] = useState("");
  const [decoded, setDecoded] = useState<Decoded | null>(null);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [loading, setLoading] = useState(false);
  const [existing, setExisting] = useState<{ count: number; lastValue: number | null }>({ count: 0, lastValue: null });
  const [savedId, setSavedId] = useState<number | null>(null);
  const [publishing, setPublishing] = useState(false);   // « Mettre en stock + publier sur Ovoko »

  // Champs de la fiche
  const [oem, setOem] = useState("");
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [condition, setCondition] = useState<"A" | "B" | "C" | "HS">("B");
  const [location, setLocation] = useState(() => { try { return localStorage.getItem("lastLocation") ?? ""; } catch { return ""; } });
  // Champs d'annonce Ovoko (catégorie, position, qualité, codes, description, notes internes)
  const [listing, setListing] = useState<Listing>(emptyListing);
  useEffect(() => {
    if (!name) return;
    setListing((l) => {
      const c = l.category ? null : suggestCategory(name);
      const p = l.position ? null : suggestPosition(name);
      return c || p ? { ...l, ...(c ? { category_group: c.group, category: c.category } : {}), ...(p ? { position: p } : {}) } : l;
    });
  }, [name]);
  const [onOvoko, setOnOvoko] = useState(false);
  // Plusieurs photos : la 1re (souvent l'étiquette) devient la photo principale
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [vehicleId, setVehicleId] = useState<number | null>(currentVehicle);
  const [newVehicle, setNewVehicle] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { vehicles, reload } = useVehicles();
  const [reading, setReading] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<string[]>([]);
  // Autres numéros lus sur l'étiquette (matériel HW, logiciel SW…) : gardés en « autres codes »
  const [labelOthers, setLabelOthers] = useState<{ oem: string; role: string }[]>([]);

  const addPhotos = (files: File[]) => setPhotos((p) => [...p, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  const removePhoto = (i: number) => setPhotos((p) => { URL.revokeObjectURL(p[i].url); return p.filter((_, j) => j !== i); });

  const identify = useCallback(async (raw: string) => {
    const d = decode(raw);
    setDecoded(d); setOem(d.oem); setStep("photos"); setLoading(true); setErr(null);
    const [res, ex] = await Promise.all([
      lookupOem(d.oem),
      supabase.from("parts").select("name, value, quantity, status").eq("oem_number", d.oem).order("created_at", { ascending: false }),
    ]);
    const rows = ex.data ?? [];
    setExisting({
      count: rows.filter((r) => r.status === "en_stock").reduce((s, r) => s + r.quantity, 0),
      lastValue: rows.length ? Number(rows[0].value) : null,
    });
    setLookup(res);
    setName((n) => n || res.name || rows[0]?.name || "");
    if (rows.length) setValue((v) => v || String(rows[0].value));
    setLoading(false);
  }, []);

  // Scan en direct : on refuse les codes-barres fournisseur (pas un numéro Mercedes)
  const onScan = useCallback((raw: string) => {
    if (!isMercedes(raw)) {
      setReading(`Ce code-barres (${raw}) n'est pas le numéro Mercedes. Prends l'étiquette en photo 📷 ou tape le numéro qui commence par A.`);
      return false;
    }
    identify(raw);
    return true;
  }, [identify]);

  const retryLookup = async () => {
    const d = decode(oem);
    setDecoded(d); setOem(d.oem); setLoading(true);
    const res = await lookupOem(d.oem, true);
    setLookup(res);
    if (res.name) setName(res.name);
    setLoading(false);
  };


  // Photo de l'étiquette : lit le code-barres ou le numéro imprimé, puis lance la recherche.
  // La photo est gardée comme photo de la pièce.
  const fromLabelPhoto = async (f: File | null) => {
    if (!f) return;
    addPhotos([f]);
    setCandidates([]);
    setReading("Analyse de la photo…");
    try {
      const { readLabel } = await import("../lib/ocr");
      const { main, numbers } = await readLabel(f, setReading);
      setReading(null);
      if (!main) { setReading("Aucun numéro lu sur la photo. Rapproche-toi de l'étiquette, évite les reflets, ou tape le numéro."); return; }
      const others = numbers.filter((n) => n.oem !== main);
      setLabelOthers(others);
      if (others.length) {
        const codes = others.map((n) => `${n.oem}${n.role === "HW" || n.role === "SW" ? ` (${n.role})` : ""}`).join(", ");
        setListing((l) => ({ ...l, other_codes: l.other_codes || codes }));
      }
      identify(main);
    } catch {
      setReading("Lecture impossible. Tape le numéro à la main.");
    }
  };

  const save = async (publish = false) => {
    setErr(null);
    if (!oem) { setErr("Numéro OEM manquant."); return; }
    if (!name.trim()) { setErr("Donne un nom à la pièce."); return; }
    const v = Number(value.replace(",", "."));
    if (value === "" || isNaN(v) || v < 0) { setErr("Indique une valeur en euros."); return; }
    setSaving(true);
    try {
      const photo_paths = await Promise.all(photos.map((p) => uploadPhoto(p.file, oem)));
      const photo_path = photo_paths[0] ?? null;
      const { data, error } = await supabase.from("parts").insert({
        oem_number: oem, name: name.trim(), designed_for: decoded?.designedFor ?? null,
        compatible: lookup?.compatible ?? [], vehicle_id: vehicleId, condition,
        location: location.trim() || null, value: v, quantity, photo_path, photo_paths, on_ovoko: onOvoko, ovoko_pending: publish && !onOvoko, notes: listing.notes.trim() || null,
        category_group: listing.category_group || null, category: listing.category || null, position: listing.position || null,
        quality: listing.quality, other_codes: listing.other_codes.trim() || null, internal_notes: listing.internal_notes.trim() || null,
      }).select("id").single();
      if (error) throw error;
      try { localStorage.setItem("lastLocation", location.trim()); } catch { /* ignore */ }
      setSavedId(data.id);
      setPublishing(publish && !onOvoko);
      setStep("done");
    } catch (e) {
      setErr("Enregistrement impossible : " + (e as Error).message);
    }
    setSaving(false);
  };

  const reset = () => {
    setStep("scan"); setManual(""); setDecoded(null); setLookup(null); setOem(""); setName(""); setValue("");
    setQuantity(1); setCondition("B"); setListing(emptyListing); setPhotos([]); setSavedId(null); setPublishing(false); setErr(null);
    setReading(null); setCandidates([]); setLabelOthers([]);
  };

  if (step === "done") {
    return (
      <div className="card center">
        <div className="check">✓</div>
        <h2>Pièce ajoutée au stock</h2>
        <p className="mono">{oem}</p>
        <p>{name} · {euro(Number(value.replace(",", ".")))}</p>
        {publishing && savedId && <OvokoPublish partId={savedId} />}
        <button className={`btn huge ${publishing ? "" : "primary"}`} onClick={reset}>Scanner la suivante</button>
        <button className="btn" onClick={() => savedId && nav({ name: "part", id: savedId })}>Voir la fiche</button>
      </div>
    );
  }

  if (step === "photos") {
    return (
      <>
        <Steps current={2} />
        <div className="card">
          <div className="mono small muted">{oem}</div>
          <div className="title">{loading ? "Identification en cours…" : name || "Pièce à nommer"}</div>
          {!loading && listing.category && <div className="muted small">{listing.category_group} › {listing.category}</div>}
          {decoded?.designedFor && <div className="muted small">Conçue pour : {decoded.designedFor}</div>}
          {labelOthers.length > 0 && (
            <div className="small">
              <span className="muted">Aussi sur l'étiquette (gardés en « autres codes ») : </span>
              {labelOthers.map((n) => (
                <button key={n.oem} className="link small mono" title="Utiliser comme numéro principal"
                  onClick={() => { setLabelOthers((o) => [...o.filter((x) => x.oem !== n.oem), { oem, role: "autre" }]); identify(n.oem); }}>
                  {n.oem}{n.role === "HW" || n.role === "SW" ? ` (${n.role})` : ""}
                </button>
              ))}
              <div className="muted small">Pas le bon ? Touche un numéro pour l'utiliser à la place.</div>
            </div>
          )}
        </div>
        <div className="card">
          <div className="title">Photos de la pièce</div>
          <ul className="shot-list small">
            <li className={photos.length >= 1 ? "done" : ""}>Étiquette avec le numéro</li>
            <li className={photos.length >= 2 ? "done" : ""}>Vue d'ensemble (face)</li>
            <li className={photos.length >= 3 ? "done" : ""}>Arrière / connecteurs</li>
            <li className={photos.length >= 4 ? "done" : ""}>Défauts éventuels (rayures, pattes cassées…)</li>
          </ul>
          <label className="btn primary huge center">
            📷 {photos.length ? "Photo suivante" : "Prendre une photo"}
            <input type="file" accept="image/*" capture="environment" hidden
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) addPhotos([f]); }} />
          </label>
          <PhotoGrid urls={photos.map((p) => p.url)} onAdd={addPhotos} onRemove={removePhoto} />
        </div>
        <button className="btn primary huge" onClick={() => setStep("form")}>
          {photos.length ? `Continuer avec ${photos.length} photo${photos.length > 1 ? "s" : ""} →` : "Continuer sans photo →"}
        </button>
        <button className="btn" onClick={reset}>Annuler</button>
      </>
    );
  }

  if (step === "scan") {
    return (
      <>
        <Steps current={1} />
        <label className="btn primary huge center label-shot">
          📷 Photographier l'étiquette
          <span className="small">Le numéro Mercedes (A…) bien net, sans reflet</span>
          <input type="file" accept="image/*" capture="environment" hidden
            onChange={(e) => { fromLabelPhoto(e.target.files?.[0] ?? null); e.target.value = ""; }} />
        </label>
        {reading && <div className="pill center">{reading}</div>}
        {liveScan ? (
          <>
            <Suspense fallback={<div className="scanner" />}><Scanner onResult={onScan} /></Suspense>
            <button className="btn" onClick={() => setLiveScan(false)}>Fermer la caméra</button>
          </>
        ) : (
          <button className="btn" onClick={() => setLiveScan(true)}>▦ Scanner un code-barres en direct</button>
        )}
        {candidates.length > 1 && (
          <div className="card">
            <div className="muted small">Plusieurs numéros lus — choisis le bon :</div>
            {candidates.map((c) => <button key={c} className="btn mono" onClick={() => identify(c)}>{c}</button>)}
          </div>
        )}
        <form className="card" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) identify(manual); }}>
          <label>Numéro OEM
            <input className="mono" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="A 204 820 12 45" autoCapitalize="characters" autoCorrect="off" />
          </label>
          <button className="btn primary">Identifier</button>
        </form>
      </>
    );
  }

  return (
    <>
      <Steps current={3} />
      <div className="card">
        <label>Numéro OEM
          <div className="row">
            <input className="mono" value={oem} onChange={(e) => setOem(e.target.value.toUpperCase())} />
            <button className="btn" onClick={retryLookup} disabled={loading}>Relancer</button>
          </div>
        </label>
        {decoded?.designedFor && (
          <div className="pill">Conçue pour : <b>{decoded.designedFor}</b>{decoded.family ? ` · ${decoded.family}` : ""}</div>
        )}
        {loading && <div className="muted">Identification en cours…</div>}
        {!loading && lookup && (
          lookup.source === "ebay"
            ? <div className="pill">Pas dans le catalogue — noms trouvés dans les annonces eBay. Touche le bon (tu peux le corriger ensuite) :</div>
            : lookup.name
              ? <div className="ok">Identifiée{lookup.source === "cache" ? " (déjà connue)" : ""} : <b>{lookup.name}</b></div>
              : <div className="notice">{lookup.warning ?? "Pièce non trouvée (ni catalogue, ni eBay) : tape le nom une fois, il sera repris la prochaine fois."}</div>
        )}
        {!loading && lookup?.source === "ebay" && (lookup.suggestions ?? []).map((t) => (
          <button key={t} type="button" className={`btn ${name === t ? "primary" : ""}`} style={{ textAlign: "left" }} onClick={() => setName(t)}>{t}</button>
        ))}
        {existing.count > 0 && (
          <div className="pill">Déjà {existing.count} en stock{existing.lastValue !== null ? ` · dernière valeur ${euro(existing.lastValue)}` : ""}</div>
        )}
        {lookup && lookup.compatible.length > 0 && (
          <CompatList list={lookup.compatible} />
        )}
      </div>

      <div className="card">
        {/* Même ordre qu'Ovoko : pièce → état A/B/C → véhicule d'origine → prix */}
        <label>Nom de la pièce<input value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Phare avant gauche" /></label>
        <ListingFields value={listing} onChange={setListing} section="category" />

        <div className="muted small">État</div>
        <div className="seg">
          {(["A", "B", "C", "HS"] as const).map((c) => (
            <button key={c} type="button" className={condition === c ? "on" : ""} onClick={() => setCondition(c)}>
              {c === "A" ? "A · Très bon" : c === "B" ? "B · Bon" : c === "C" ? "C · Usé" : "HS"}
            </button>
          ))}
        </div>

        <label>Véhicule d'origine
          <VehicleSelect value={vehicleId} onChange={(id) => { setVehicleId(id); setCurrentVehicle(id); }} vehicles={vehicles} reload={reload}
            suggestCode={decoded?.code} onNew={() => setNewVehicle(true)} />
        </label>
        {vehicleId && vehicleId === currentVehicle && (
          <div className="muted small">🔁 Véhicule mémorisé : il sera repris pour les pièces suivantes (changer : onglet Véhicules → Terminer).</div>
        )}
        {newVehicle && (
          <VehicleForm
            onCancel={() => setNewVehicle(false)}
            onCreated={(v) => { reload(); setVehicleId(v.id); setCurrentVehicle(v.id); setNewVehicle(false); }}
          />
        )}

        <div className="row">
          <label>Prix (€)<input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0" /></label>
          <label>Quantité
            <div className="stepper">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
              <span>{quantity}</span>
              <button type="button" onClick={() => setQuantity((q) => q + 1)}>+</button>
            </div>
          </label>
        </div>

        <label>Emplacement<input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="ex. Étagère 3 - Case B" /></label>

        <ListingFields value={listing} onChange={setListing} section="details" />

        <div className="muted small">Photos {photos.length ? `(${photos.length})` : ""}</div>
        <PhotoGrid urls={photos.map((p) => p.url)} onAdd={addPhotos} onRemove={removePhoto} />

        <label className="check"><input type="checkbox" checked={onOvoko} onChange={(e) => setOnOvoko(e.target.checked)} /> Déjà en ligne sur Ovoko</label>

        {err && <div className="notice">{err}</div>}
        <button className="btn primary huge" onClick={() => save(false)} disabled={saving || loading}>
          {saving ? "Enregistrement…" : "Mettre en stock"}
        </button>
        {!onOvoko && (
          <button className="btn huge ovoko-btn" onClick={() => save(true)} disabled={saving || loading}>
            Mettre en stock + publier sur Ovoko
          </button>
        )}
        <button className="btn" onClick={reset}>Annuler</button>
      </div>
    </>
  );
}

// Bandeau d'étapes, comme le dépôt d'annonce Ovoko
function Steps({ current }: { current: 1 | 2 | 3 }) {
  const labels = ["Étiquette", "Photos", "Annonce"];
  return (
    <div className="steps">
      {labels.map((l, i) => (
        <span key={l} className={i + 1 === current ? "on" : i + 1 < current ? "done" : ""}>{i + 1 < current ? "✓" : i + 1}. {l}</span>
      ))}
    </div>
  );
}
