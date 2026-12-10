import { useEffect, useState } from "react";
import { supabase, type Vehicle } from "../lib/supabase";
import { MODELS, modelsForCode, type CarModel } from "../lib/models";

export const vehicleLabel = (v: Vehicle) =>
  `${v.brand} ${v.model}${v.year ? " " + v.year : ""}${v.plate ? " · " + v.plate : ""}`;

export function useVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const reload = () =>
    supabase.from("vehicles").select("*").order("created_at", { ascending: false }).limit(200)
      .then(({ data }) => setVehicles((data as Vehicle[]) ?? []));
  useEffect(() => { reload(); }, []);
  return { vehicles, reload };
}

export function VehicleForm({ onCreated, onCancel }: { onCreated: (v: Vehicle) => void; onCancel?: () => void }) {
  const [brand, setBrand] = useState("Mercedes-Benz");
  const [model, setModel] = useState("");        // modèle choisi dans la liste (ou tapé si « Autre »)
  const [custom, setCustom] = useState(false);
  const [version, setVersion] = useState("");
  const [year, setYear] = useState("");
  const [mileage, setMileage] = useState("");
  const [plate, setPlate] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    if (!model.trim()) { setErr("Choisis le modèle."); return; }
    const full = [model.trim(), version.trim()].filter(Boolean).join(" · ");
    setBusy(true);
    const { data, error } = await supabase.from("vehicles").insert({
      brand, model: full, year: year ? Number(year) : null,
      mileage: mileage ? Number(mileage) : null, plate: plate.trim() || null,
    }).select().single();
    setBusy(false);
    if (error) setErr(error.message); else onCreated(data as Vehicle);
  };

  return (
    <div className="card">
      <h3>Nouveau véhicule à démonter</h3>
      <div className="seg">
        {["Mercedes-Benz", "Smart", "Autre"].map((b) => (
          <button key={b} type="button" className={brand === b ? "on" : ""} onClick={() => { setBrand(b); setModel(""); setCustom(b === "Autre"); }}>{b}</button>
        ))}
      </div>
      {custom ? (
        <label>Modèle<input value={model} onChange={(e) => setModel(e.target.value)} placeholder="ex. Classe A W176" /></label>
      ) : (
        <label>Modèle
          <select value={model} onChange={(e) => { if (e.target.value === "__other") { setCustom(true); setModel(""); } else setModel(e.target.value); }}>
            <option value="">— Choisir —</option>
            {MODELS.filter((m) => m.brand === brand).map((m) => <option key={m.label} value={m.label}>{m.label}</option>)}
            <option value="__other">Autre (taper)…</option>
          </select>
        </label>
      )}
      <label>Version / moteur (facultatif)<input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="ex. 220 CDI, C 200, Fortwo cabrio" /></label>
      <div className="row">
        <label>Année<input inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} placeholder="2014" /></label>
        <label>Km<input inputMode="numeric" value={mileage} onChange={(e) => setMileage(e.target.value.replace(/\D/g, ""))} placeholder="185000" /></label>
      </div>
      <label>Plaque / réf. interne (facultatif)<input value={plate} onChange={(e) => setPlate(e.target.value)} /></label>
      {err && <div className="notice">{err}</div>}
      <div className="row">
        {onCancel && <button className="btn" onClick={onCancel}>Annuler</button>}
        <button className="btn primary" onClick={save} disabled={busy}>Créer</button>
      </div>
    </div>
  );
}

// Choix du véhicule d'origine : véhicules déjà créés + tous les modèles Mercedes/Smart (sans rien taper).
// Un modèle choisi dans la liste est créé une seule fois puis réutilisé.
type SelectProps = {
  value: number | null;
  onChange: (id: number | null) => void;
  vehicles: Vehicle[];
  reload: () => unknown;
  suggestCode?: string;        // code série du numéro OEM → modèles proposés en premier
  onNew?: () => void;          // « + Nouveau véhicule (année, km, plaque)… »
};

export function VehicleSelect({ value, onChange, vehicles, reload, suggestCode, onNew }: SelectProps) {
  const [busy, setBusy] = useState(false);
  const suggested = modelsForCode(suggestCode);

  const pickModel = async (m: CarModel) => {
    const found = vehicles.find((v) => v.brand === m.brand && v.model === m.label && !v.plate && !v.year && !v.mileage);
    if (found) { onChange(found.id); return; }
    setBusy(true);
    const { data } = await supabase.from("vehicles").insert({ brand: m.brand, model: m.label }).select().single();
    setBusy(false);
    if (data) { await reload(); onChange((data as Vehicle).id); }
  };

  const handle = (val: string) => {
    if (val === "new") { onNew?.(); return; }
    if (val.startsWith("m:")) { const m = MODELS[Number(val.slice(2))]; if (m) pickModel(m); return; }
    onChange(val ? Number(val) : null);
  };
  const opt = (m: CarModel) => <option key={"m" + MODELS.indexOf(m)} value={`m:${MODELS.indexOf(m)}`}>{m.label}</option>;

  return (
    <select value={value ?? ""} disabled={busy} onChange={(e) => handle(e.target.value)}>
      <option value="">— Aucun —</option>
      {suggested.length > 0 && <optgroup label="Suggérés pour cette pièce">{suggested.map(opt)}</optgroup>}
      {vehicles.length > 0 && (
        <optgroup label="Véhicules enregistrés">
          {vehicles.map((v) => <option key={v.id} value={v.id}>{vehicleLabel(v)}</option>)}
        </optgroup>
      )}
      <optgroup label="Mercedes-Benz">{MODELS.filter((m) => m.brand === "Mercedes-Benz").map(opt)}</optgroup>
      <optgroup label="Smart">{MODELS.filter((m) => m.brand === "Smart").map(opt)}</optgroup>
      {onNew && <option value="new">+ Nouveau véhicule (année, km, plaque)…</option>}
    </select>
  );
}
