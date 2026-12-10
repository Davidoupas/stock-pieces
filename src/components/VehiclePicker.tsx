import { useEffect, useState } from "react";
import { supabase, type Vehicle } from "../lib/supabase";
import { MODELS, modelsForCode, type CarModel } from "../lib/models";
import { BODIES, FUELS, GEARBOXES } from "../lib/ovoko";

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

export function VehicleForm({ onCreated, onCancel, vehicle }: { onCreated: (v: Vehicle) => void; onCancel?: () => void; vehicle?: Vehicle }) {
  // Même fiche « véhicule donneur » qu'Ovoko : modèle, année, carburant, cylindrée, kW, boîte, carrosserie, km, VIN…
  const known = vehicle ? MODELS.find((m) => vehicle.model.startsWith(m.label)) : undefined;
  const [brand, setBrand] = useState(vehicle?.brand ?? "Mercedes-Benz");
  const [model, setModel] = useState(known?.label ?? vehicle?.model ?? "");
  const [custom, setCustom] = useState(!!vehicle && !known);
  const [version, setVersion] = useState(known && vehicle ? vehicle.model.slice(known.label.length).replace(/^ · /, "") : "");
  const [f, setF] = useState({
    year: vehicle?.year ? String(vehicle.year) : "", mileage: vehicle?.mileage ? String(vehicle.mileage) : "",
    plate: vehicle?.plate ?? "", fuel: vehicle?.fuel ?? "", engine_cc: vehicle?.engine_cc ? String(vehicle.engine_cc) : "",
    power_kw: vehicle?.power_kw ? String(vehicle.power_kw) : "", gearbox: vehicle?.gearbox ?? "", gearbox_code: vehicle?.gearbox_code ?? "",
    body_type: vehicle?.body_type ?? "", vin: vehicle?.vin ?? "", engine_code: vehicle?.engine_code ?? "",
    color: vehicle?.color ?? "", color_code: vehicle?.color_code ?? "",
  });
  const set = (k: keyof typeof f, v: string) => setF({ ...f, [k]: v });
  const num = (v: string) => (v ? Number(v.replace(/\D/g, "")) : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    if (!model.trim()) { setErr("Choisis le modèle."); return; }
    const full = [model.trim(), version.trim()].filter(Boolean).join(" · ");
    const row = {
      brand, model: full, year: num(f.year), mileage: num(f.mileage), plate: f.plate.trim() || null,
      fuel: f.fuel || null, engine_cc: num(f.engine_cc), power_kw: num(f.power_kw), gearbox: f.gearbox || null,
      gearbox_code: f.gearbox_code.trim() || null, body_type: f.body_type || null, vin: f.vin.trim().toUpperCase() || null,
      engine_code: f.engine_code.trim().toUpperCase() || null, color: f.color.trim() || null, color_code: f.color_code.trim().toUpperCase() || null,
    };
    setBusy(true);
    const q = vehicle
      ? supabase.from("vehicles").update(row).eq("id", vehicle.id).select().single()
      : supabase.from("vehicles").insert(row).select().single();
    const { data, error } = await q;
    setBusy(false);
    if (error) setErr(error.message); else onCreated(data as Vehicle);
  };

  return (
    <div className="card">
      <h3>{vehicle ? "Modifier le véhicule" : "Nouveau véhicule à démonter"}</h3>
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
      <label>Version / moteur<input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="ex. 220 CDI, C 200, Fortwo cabrio" /></label>
      <div className="row">
        <label>Année<input inputMode="numeric" value={f.year} onChange={(e) => set("year", e.target.value.replace(/\D/g, ""))} placeholder="2014" /></label>
        <label>Km<input inputMode="numeric" value={f.mileage} onChange={(e) => set("mileage", e.target.value.replace(/\D/g, ""))} placeholder="185000" /></label>
      </div>
      <div className="muted small">Carburant</div>
      <div className="seg">
        {FUELS.map((x) => <button key={x} type="button" className={f.fuel === x ? "on" : ""} onClick={() => set("fuel", f.fuel === x ? "" : x)}>{x}</button>)}
      </div>
      <div className="row">
        <label>Cylindrée (cm³)<input inputMode="numeric" value={f.engine_cc} onChange={(e) => set("engine_cc", e.target.value.replace(/\D/g, ""))} placeholder="2143" /></label>
        <label>Puissance (kW)<input inputMode="numeric" value={f.power_kw} onChange={(e) => set("power_kw", e.target.value.replace(/\D/g, ""))} placeholder="125" /></label>
      </div>
      <div className="muted small">Boîte de vitesses</div>
      <div className="seg">
        {GEARBOXES.map((x) => <button key={x} type="button" className={f.gearbox === x ? "on" : ""} onClick={() => set("gearbox", f.gearbox === x ? "" : x)}>{x}</button>)}
      </div>
      <div className="row">
        <label>Carrosserie
          <select value={f.body_type} onChange={(e) => set("body_type", e.target.value)}>
            <option value="">—</option>
            {BODIES.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label>Code boîte<input value={f.gearbox_code} onChange={(e) => set("gearbox_code", e.target.value)} placeholder="722.9" /></label>
      </div>
      <label>N° de châssis (VIN)<input value={f.vin} onChange={(e) => set("vin", e.target.value)} autoCapitalize="characters" autoCorrect="off" placeholder="WDD2040021A123456" /></label>
      <div className="row">
        <label>Code moteur<input value={f.engine_code} onChange={(e) => set("engine_code", e.target.value)} autoCapitalize="characters" placeholder="OM651" /></label>
        <label>Plaque / réf.<input value={f.plate} onChange={(e) => set("plate", e.target.value)} /></label>
      </div>
      <div className="row">
        <label>Couleur<input value={f.color} onChange={(e) => set("color", e.target.value)} placeholder="Noir obsidienne" /></label>
        <label>Code couleur<input value={f.color_code} onChange={(e) => set("color_code", e.target.value)} autoCapitalize="characters" placeholder="197" /></label>
      </div>
      {err && <div className="notice">{err}</div>}
      <div className="row">
        {onCancel && <button className="btn" onClick={onCancel}>Annuler</button>}
        <button className="btn primary" onClick={save} disabled={busy}>{vehicle ? "Enregistrer" : "Créer"}</button>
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
