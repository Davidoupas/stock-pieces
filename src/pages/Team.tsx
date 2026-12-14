// Équipe (patron) : ajouter un employé, changer son rôle, le désactiver, réinitialiser son mot de passe.
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Member = { id: string; full_name: string; role: "patron" | "employe"; active: boolean; email: string; last_login: string | null; me: boolean };

async function team<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("team", { body });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export function Team() {
  const [members, setMembers] = useState<Member[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ full_name: "", email: "", password: "", role: "employe" });

  const load = () => team<{ members: Member[] }>({ action: "list" }).then((r) => setMembers(r.members)).catch((e) => setMsg((e as Error).message));
  useEffect(() => { load(); }, []);

  const run = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true); setMsg(null);
    try { await team(body); setMsg(ok); await load(); return true; }
    catch (e) { setMsg("❌ " + (e as Error).message); return false; }
    finally { setBusy(false); }
  };

  const create = async () => {
    if (await run({ action: "create", ...f }, `✅ Compte créé pour ${f.full_name}. Donne-lui son e-mail et son mot de passe : il pourra se connecter tout de suite.`))
      setF({ full_name: "", email: "", password: "", role: "employe" });
  };
  const suggest = () => setF({ ...f, password: Array.from(crypto.getRandomValues(new Uint8Array(6))).map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("") + "-" + (100 + (crypto.getRandomValues(new Uint8Array(1))[0] % 900)) });

  return (
    <>
      <h2>Équipe</h2>
      {msg && <div className="pill">{msg}</div>}

      <div className="list">
        {members.map((m) => (
          <div key={m.id} className="item">
            <div className="grow">
              <div className="title">{m.full_name}{m.me ? " (toi)" : ""}{!m.active && <span className="tag">désactivé</span>}</div>
              <div className="muted small">{m.email}</div>
              <div className="muted small">{m.role === "patron" ? "Patron" : "Employé"} · {m.last_login ? `dernière connexion ${new Date(m.last_login).toLocaleDateString("fr-BE")}` : "jamais connecté"}</div>
            </div>
            {!m.me && (
              <div className="price">
                <button className="link small" disabled={busy} onClick={() => run({ action: "set_role", id: m.id, role: m.role === "patron" ? "employe" : "patron" }, "✅ Rôle modifié")}>
                  {m.role === "patron" ? "→ employé" : "→ patron"}
                </button>
                <button className="link small" disabled={busy} onClick={() => {
                  if (m.active && !confirm(`Désactiver ${m.full_name} ? Il ne pourra plus se connecter.`)) return;
                  run({ action: "set_active", id: m.id, active: !m.active }, m.active ? "✅ Compte désactivé" : "✅ Compte réactivé");
                }}>{m.active ? "désactiver" : "réactiver"}</button>
                <button className="link small" disabled={busy} onClick={() => {
                  const pw = prompt(`Nouveau mot de passe pour ${m.full_name} (8 caractères minimum) :`);
                  if (pw) run({ action: "reset_password", id: m.id, password: pw }, "✅ Mot de passe changé");
                }}>mot de passe</button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="card">
        <div className="title">Ajouter une personne</div>
        <label>Prénom / nom<input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} placeholder="ex. Karim" /></label>
        <label>E-mail<input type="email" autoCapitalize="none" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="karim@exemple.be" /></label>
        <label>Mot de passe provisoire
          <div className="row">
            <input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="8 caractères minimum" autoCapitalize="none" />
            <button type="button" className="btn" style={{ flex: "none" }} onClick={suggest}>Générer</button>
          </div>
        </label>
        <div className="seg">
          <button type="button" className={f.role === "employe" ? "on" : ""} onClick={() => setF({ ...f, role: "employe" })}>Employé</button>
          <button type="button" className={f.role === "patron" ? "on" : ""} onClick={() => setF({ ...f, role: "patron" })}>Patron</button>
        </div>
        <div className="muted small">Employé : scanne, ajoute, vend, modifie. Patron : en plus, supprime des pièces, annule des ventes et gère l'équipe.</div>
        <button className="btn primary" disabled={busy || !f.full_name || !f.email || f.password.length < 8} onClick={create}>Créer le compte</button>
      </div>
    </>
  );
}
