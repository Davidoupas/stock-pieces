import { useEffect, useState } from "react";
import { supabase, type Vehicle } from "../lib/supabase";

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
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [mileage, setMileage] = useState("");
  const [plate, setPlate] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    if (!model.trim()) { setErr("Indique le modèle (ex. Classe C 220 CDI W204)."); return; }
    setBusy(true);
    const { data, error } = await supabase.from("vehicles").insert({
      brand, model: model.trim(), year: year ? Number(year) : null,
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
          <button key={b} type="button" className={brand === b ? "on" : ""} onClick={() => setBrand(b)}>{b}</button>
        ))}
      </div>
      <label>Modèle<input value={model} onChange={(e) => setModel(e.target.value)} placeholder="ex. Classe A 180 CDI W176" /></label>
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
