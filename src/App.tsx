import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { configured, session as roleStore, supabase, type Profile } from "./lib/supabase";
import { Login } from "./pages/Login";
import { Home } from "./pages/Home";
import { AddPart } from "./pages/AddPart";
import { Stock } from "./pages/Stock";
import { PartDetail } from "./pages/PartDetail";
import { Vehicles } from "./pages/Vehicles";
import { Sales } from "./pages/Sales";
import { Team } from "./pages/Team";

export type View =
  | { name: "home" }
  | { name: "add" }
  | { name: "stock"; vehicleId?: number }
  | { name: "part"; id: number }
  | { name: "vehicles" }
  | { name: "sales" }
  | { name: "team" };

export type Nav = (v: View) => void;

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string | null) => {
    try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* ignore */ }
  },
};

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [view, setView] = useState<View>({ name: "home" });
  const [currentVehicle, setCurrentVehicleState] = useState<number | null>(() => {
    const v = store.get("currentVehicle");
    return v ? Number(v) : null;
  });

  const setCurrentVehicle = (id: number | null) => {
    setCurrentVehicleState(id);
    store.set("currentVehicle", id === null ? null : String(id));
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setProfile(null); return; }
    supabase.from("profiles").select("id, full_name, role, active").eq("id", session.user.id).maybeSingle()
      .then(({ data }) => {
        const p = (data as Profile) ?? { id: session.user.id, full_name: session.user.email ?? "" };
        roleStore.role = p.role === "patron" ? "patron" : "employe";
        setProfile(p);
      });
  }, [session]);

  const nav: Nav = (v) => { setView(v); window.scrollTo(0, 0); };

  if (!configured) {
    return (
      <div className="page"><div className="card">
        <h2>Configuration manquante</h2>
        <p>Renseigne VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY (voir le guide d'installation).</p>
      </div></div>
    );
  }
  if (!ready) return <div className="page center muted">Chargement…</div>;
  if (!session) return <Login />;
  if (profile && profile.active === false) {
    return (
      <div className="page"><div className="card">
        <h2>Compte désactivé</h2>
        <p>Ton accès a été désactivé. Vois avec le patron.</p>
        <button className="btn" onClick={() => supabase.auth.signOut()}>Déconnexion</button>
      </div></div>
    );
  }
  if (!profile) return <div className="page center muted">Chargement…</div>;

  const tab = view.name === "part" ? "stock" : view.name;

  return (
    <div className="app">
      <header className="topbar">
        <strong>Stock Pièces</strong>
        <span className="who">
          {profile?.full_name}
          {profile?.role === "patron" && <button className="link" onClick={() => nav({ name: "team" })}>Équipe</button>}
          <button className="link" onClick={() => supabase.auth.signOut()}>Déconnexion</button>
        </span>
      </header>

      <main className="page">
        {view.name === "home" && <Home nav={nav} currentVehicle={currentVehicle} setCurrentVehicle={setCurrentVehicle} />}
        {view.name === "add" && <AddPart nav={nav} currentVehicle={currentVehicle} setCurrentVehicle={setCurrentVehicle} />}
        {view.name === "stock" && <Stock nav={nav} vehicleId={view.vehicleId} />}
        {view.name === "part" && <PartDetail nav={nav} id={view.id} />}
        {view.name === "sales" && <Sales nav={nav} />}
        {view.name === "team" && profile?.role === "patron" && <Team />}
        {view.name === "vehicles" && <Vehicles nav={nav} currentVehicle={currentVehicle} setCurrentVehicle={setCurrentVehicle} />}
      </main>

      <nav className="tabbar">
        <button className={tab === "home" ? "on" : ""} onClick={() => nav({ name: "home" })}>Accueil</button>
        <button className={`scan-tab ${tab === "add" ? "on" : ""}`} onClick={() => nav({ name: "add" })}>Scanner</button>
        <button className={tab === "stock" ? "on" : ""} onClick={() => nav({ name: "stock" })}>Stock</button>
        <button className={tab === "sales" ? "on" : ""} onClick={() => nav({ name: "sales" })}>Ventes</button>
        <button className={tab === "vehicles" ? "on" : ""} onClick={() => nav({ name: "vehicles" })}>Véhicules</button>
      </nav>
    </div>
  );
}
