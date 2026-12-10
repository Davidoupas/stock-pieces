import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import type { Nav } from "../App";
import { VehicleForm, VehicleSelect, useVehicles } from "../components/VehiclePicker";
import { decode, euro, isMercedes, type Decoded } from "../lib/oem";
import { CompatList } from "../components/Compat";
import { uploadPhoto } from "../lib/photo";
import { PhotoGrid } from "../components/PhotoGrid";
import { ListingFields, emptyListing, type Listing } from "../components/ListingFields";
import { suggestCategory, suggestPosition } from "../lib/ovoko";
import { lookupOem, supabase, type Lookup } from "../lib/supabase";

const Scanner = lazy(() => import("../components/Scanner").then((m) => ({ default: m.Scanner })));

type Props = { nav: Nav; currentVehicle: number | null; setCurrentVehicle: (id: number | null) => void };

export function AddPart({ nav, currentVehicle, setCurrentVehicle }: Props) {
  const [step, setStep] = useState<"scan" | "form" | "done">("scan");
  const [manual, setManual] = useState("");
  const [decoded, setDecoded] = useState<Decoded | null>(null);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [loading, setLoading] = useState(false);
  const [existing, setExisting] = useState<{ count: number; lastValue: number | null }>({ count: 0, lastValue: null });
  const [savedId, setSavedId] = useState<number | null>(null);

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

  const addPhotos = (files: File[]) => setPhotos((p) => [...p, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  const removePhoto = (i: number) => setPhotos((p) => { URL.revokeObjectURL(p[i].url); return p.filter((_, j) => j !== i); });

  const identify = useCallback(async (raw: string) => {
    const d = decode(raw);
    setDecoded(d); setOem(d.oem); setStep("form"); setLoading(true); setErr(null);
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
      const found = await readLabel(f, setReading);
      setReading(null);
      if (found.length === 1) identify(found[0]);
      else if (found.length > 1) setCandidates(found);
      else setReading("Aucun numéro lu sur la photo. Rapproche-toi de l'étiquette, évite les reflets, ou tape le numéro.");
    } catch {
      setReading("Lecture impossible. Tape le numéro à la main.");
    }
  };

  const save = async () => {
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
        location: location.trim() || null, value: v, quantity, photo_path, photo_paths, on_ovoko: onOvoko, notes: listing.notes.trim() || null,
        category_group: listing.category_group || null, category: listing.category || null, position: listing.position || null,
        quality: listing.quality, other_codes: listing.other_codes.trim() || null, internal_notes: listing.internal_notes.trim() || null,
      }).select("id").single();
      if (error) throw error;
      try { localStorage.setItem("lastLocation", location.trim()); } catch { /* ignore */ }
      setSavedId(data.id);
      setStep("done");
    } catch (e) {
      setErr("Enregistrement impossible : " + (e as Error).message);
    }
    setSaving(false);
  };

  const reset = () => {
    setStep("scan"); setManual(""); setDecoded(null); setLookup(null); setOem(""); setName(""); setValue("");
    setQuantity(1); setCondition("B"); setListing(emptyListing); setPhotos([]); setSavedId(null); setErr(null);
    setReading(null); setCandidates([]);
  };

  if (step === "done") {
    return (
      <div className="card center">
        <div className="check">✓</div>
        <h2>Pièce ajoutée au stock</h2>
        <p className="mono">{oem}</p>
        <p>{name} · {euro(Number(value.replace(",", ".")))}</p>
        <button className="btn primary huge" onClick={reset}>Scanner la suivante</button>
        <button className="btn" onClick={() => savedId && nav({ name: "part", id: savedId })}>Voir la fiche</button>
      </div>
    );
  }

  if (step === "scan") {
    return (
      <>
        <Suspense fallback={<div className="scanner" />}><Scanner onResult={onScan} /></Suspense>
        <p className="muted small center">Vise le code-barres : la lecture est automatique.</p>

        <label className="btn primary huge center">
          📷 Photographier l'étiquette
          <input type="file" accept="image/*" capture="environment" hidden
            onChange={(e) => { fromLabelPhoto(e.target.files?.[0] ?? null); e.target.value = ""; }} />
        </label>
        {reading && <div className="pill center">{reading}</div>}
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
        <label>Nom de la pièce<input value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Phare avant gauche" /></label>

        <div className="muted small">Photos {photos.length ? `(${photos.length})` : ""}</div>
        <PhotoGrid urls={photos.map((p) => p.url)} onAdd={addPhotos} onRemove={removePhoto} />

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

        <div className="muted small">État</div>
        <div className="seg">
          {(["A", "B", "C", "HS"] as const).map((c) => (
            <button key={c} type="button" className={condition === c ? "on" : ""} onClick={() => setCondition(c)}>
              {c === "A" ? "A · Très bon" : c === "B" ? "B · Bon" : c === "C" ? "C · Usé" : "HS"}
            </button>
          ))}
        </div>

        <label>Emplacement<input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="ex. Étagère 3 - Case B" /></label>

        <label>Véhicule d'origine
          <VehicleSelect value={vehicleId} onChange={setVehicleId} vehicles={vehicles} reload={reload}
            suggestCode={decoded?.code} onNew={() => setNewVehicle(true)} />
        </label>
        {newVehicle && (
          <VehicleForm
            onCancel={() => setNewVehicle(false)}
            onCreated={(v) => { reload(); setVehicleId(v.id); setCurrentVehicle(v.id); setNewVehicle(false); }}
          />
        )}

        <label className="check"><input type="checkbox" checked={onOvoko} onChange={(e) => setOnOvoko(e.target.checked)} /> En ligne sur Ovoko</label>

        <ListingFields value={listing} onChange={setListing} />

        {err && <div className="notice">{err}</div>}
        <button className="btn primary huge" onClick={save} disabled={saving || loading}>
          {saving ? "Enregistrement…" : "Mettre en stock"}
        </button>
        <button className="btn" onClick={reset}>Annuler</button>
      </div>
    </>
  );
}
