import { useEffect, useState } from "react";
import type { Nav } from "../App";
import { euro } from "../lib/oem";
import { supabase, type Vehicle } from "../lib/supabase";
import { vehicleLabel } from "../components/VehiclePicker";
import { OvokoTodo } from "../components/OvokoTodo";

type Props = { nav: Nav; currentVehicle: number | null; setCurrentVehicle: (id: number | null) => void };

export function Home({ nav, currentVehicle, setCurrentVehicle }: Props) {
  const [stats, setStats] = useState({ count: 0, value: 0, today: 0 });
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [recent, setRecent] = useState<{ id: number; name: string; oem_number: string; value: number; created_at: string; who: string }[]>([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("parts").select("value, quantity, created_at").eq("status", "en_stock");
      const rows = data ?? [];
      const start = new Date(); start.setHours(0, 0, 0, 0);
      setStats({
        count: rows.reduce((s, r) => s + r.quantity, 0),
        value: rows.reduce((s, r) => s + Number(r.value) * r.quantity, 0),
        today: rows.filter((r) => new Date(r.created_at) >= start).length,
      });
      const { data: last } = await supabase.from("parts")
        .select("id, name, oem_number, value, created_at, creator:profiles!created_by(full_name)")
        .order("created_at", { ascending: false }).limit(8);
      setRecent((last ?? []).map((r: any) => ({ ...r, who: r.creator?.full_name ?? "?" })));
    })();
  }, []);

  useEffect(() => {
    if (!currentVehicle) { setVehicle(null); return; }
    supabase.from("vehicles").select("*").eq("id", currentVehicle).maybeSingle()
      .then(({ data }) => { if (data) setVehicle(data as Vehicle); else setCurrentVehicle(null); });
  }, [currentVehicle]);

  return (
    <>
      <button className="btn primary huge" onClick={() => nav({ name: "add" })}>Scanner une pièce</button>
      <OvokoTodo nav={nav} compact />

      <div className="card">
        <div className="muted small">Véhicule en cours de démontage</div>
        {vehicle ? (
          <div className="row between">
            <strong>{vehicleLabel(vehicle)}</strong>
            <button className="link" onClick={() => setCurrentVehicle(null)}>Terminer</button>
          </div>
        ) : (
          <div className="row between">
            <span className="muted">Aucun</span>
            <button className="link" onClick={() => nav({ name: "vehicles" })}>Choisir / créer</button>
          </div>
        )}
      </div>

      <div className="stats">
        <div className="stat"><b>{stats.count}</b><span>pièces en stock</span></div>
        <div className="stat"><b>{euro(stats.value)}</b><span>valeur du stock</span></div>
        <div className="stat"><b>{stats.today}</b><span>entrées aujourd'hui</span></div>
      </div>

      <h3>Derniers scans</h3>
      <div className="list">
        {recent.length === 0 && <div className="muted">Rien encore. Scanne ta première pièce.</div>}
        {recent.map((r) => (
          <button key={r.id} className="item" onClick={() => nav({ name: "part", id: r.id })}>
            <div>
              <div className="title">{r.name}</div>
              <div className="muted small mono">{r.oem_number} · {r.who} · {new Date(r.created_at).toLocaleString("fr-BE", { dateStyle: "short", timeStyle: "short" })}</div>
            </div>
            <div className="price">{euro(Number(r.value))}</div>
          </button>
        ))}
      </div>
    </>
  );
}
