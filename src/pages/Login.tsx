import { useState } from "react";
import { supabase } from "../lib/supabase";

export function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg("E-mail ou mot de passe incorrect.");
    } else {
      if (name.trim().length < 2) { setMsg("Indique ton nom : il apparaîtra sur chaque scan."); setBusy(false); return; }
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name.trim() } } });
      if (error) setMsg(error.message);
      else if (!data.session) setMsg("Compte créé. Confirme ton e-mail puis connecte-toi.");
    }
    setBusy(false);
  };

  return (
    <div className="page login">
      <div className="brand">Stock Pièces</div>
      <p className="muted center">Scanne, identifie, range.</p>
      <form className="card" onSubmit={submit}>
        <div className="seg">
          <button type="button" className={mode === "in" ? "on" : ""} onClick={() => setMode("in")}>Connexion</button>
          <button type="button" className={mode === "up" ? "on" : ""} onClick={() => setMode("up")}>Nouveau compte</button>
        </div>
        {mode === "up" && (
          <label>Ton nom<input value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Karim" autoComplete="name" /></label>
        )}
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label>Mot de passe<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6}
          autoComplete={mode === "in" ? "current-password" : "new-password"} /></label>
        {msg && <div className="notice">{msg}</div>}
        <button className="btn primary big" disabled={busy}>{busy ? "…" : mode === "in" ? "Se connecter" : "Créer mon compte"}</button>
      </form>
    </div>
  );
}
