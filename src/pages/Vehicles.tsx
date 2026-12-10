import { useEffect, useState } from "react";
import type { Nav } from "../App";
import { VehicleForm, useVehicles, vehicleLabel } from "../components/VehiclePicker";
import { euro } from "../lib/oem";
import { supabase } from "../lib/supabase";

type Props = { nav: Nav; currentVehicle: number | null; setCurrentVehicle: (id: number | null) => void };

export function Vehicles({ nav, currentVehicle, setCurrentVehicle }: Props) {
  const { vehicles, reload } = useVehicles();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [totals, setTotals] = useState<Record<number, { n: number; v: number }>>({});

  useEffect(() => {
    supabase.from("parts").select("vehicle_id, value, quantity").eq("status", "en_stock").not("vehicle_id", "is", null)
      .then(({ data }) => {
        const t: Record<number, { n: number; v: number }> = {};
        for (const r of data ?? []) {
          const k = r.vehicle_id as number;
          t[k] ??= { n: 0, v: 0 };
          t[k].n += r.quantity; t[k].v += Number(r.value) * r.quantity;
        }
        setTotals(t);
      });
  }, [vehicles.length]);

  return (
    <>
      {creating ? (
        <VehicleForm onCancel={() => setCreating(false)} onCreated={(v) => { setCreating(false); setCurrentVehicle(v.id); reload(); nav({ name: "add" }); }} />
      ) : (
        <button className="btn primary huge" onClick={() => setCreating(true)}>+ Nouveau véhicule à démonter</button>
      )}
      <div className="list">
        {vehicles.map((v) => editing === v.id ? (
          <VehicleForm key={v.id} vehicle={v} onCancel={() => setEditing(null)} onCreated={() => { setEditing(null); reload(); }} />
        ) : (
          <div key={v.id} className={`item ${currentVehicle === v.id ? "current" : ""}`}>
            <div className="grow">
              <div className="title">{vehicleLabel(v)}</div>
              <div className="muted small">
                {[v.fuel, v.engine_cc ? `${v.engine_cc} cm³` : "", v.power_kw ? `${v.power_kw} kW` : "", v.gearbox, v.engine_code].filter(Boolean).join(" · ")}
                {v.fuel || v.engine_cc || v.power_kw || v.gearbox || v.engine_code ? <br /> : null}
                {v.mileage ? `${v.mileage.toLocaleString("fr-BE")} km · ` : ""}
                {totals[v.id] ? `${totals[v.id].n} pièce(s) en stock · ${euro(totals[v.id].v)}` : "aucune pièce en stock"}
              </div>
            </div>
            <div className="col">
              {currentVehicle === v.id
                ? <span className="pill">En cours</span>
                : <button className="link" onClick={() => { setCurrentVehicle(v.id); nav({ name: "add" }); }}>Démonter</button>}
              <button className="link" onClick={() => nav({ name: "stock", vehicleId: v.id })}>Pièces</button>
              <button className="link" onClick={() => setEditing(v.id)}>Modifier</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
