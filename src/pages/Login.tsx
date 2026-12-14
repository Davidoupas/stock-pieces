import { useState } from "react";
import { supabase } from "../lib/supabase";

// Connexion seulement : les comptes sont créés par le patron (onglet Équipe).
export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setMsg(/banned/i.test(error.message) ? "Ce compte a été désactivé. Vois avec le patron." : "E-mail ou mot de passe incorrect.");
    setBusy(false);
  };

  return (
    <div className="page login">
      <div className="brand">Stock Pièces</div>
      <p className="muted center">Scanne, identifie, range.</p>
      <form className="card" onSubmit={submit}>
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoCapitalize="none" /></label>
        <label>Mot de passe<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
        {msg && <div className="notice">{msg}</div>}
        <button className="btn primary big" disabled={busy}>{busy ? "…" : "Se connecter"}</button>
        <p className="muted small center">Pas de compte ? Demande au patron de t'en créer un.</p>
      </form>
    </div>
  );
}
