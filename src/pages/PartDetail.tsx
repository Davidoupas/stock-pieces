import { useEffect, useState } from "react";
import type { Nav } from "../App";
import { VehicleSelect, useVehicles, vehicleLabel } from "../components/VehiclePicker";
import { euro } from "../lib/oem";
import { uploadPhoto } from "../lib/photo";
import { CompatList } from "../components/Compat";
import { PhotoGrid } from "../components/PhotoGrid";
import { SellForm } from "../components/SellForm";
import { OvokoPublish } from "../components/OvokoPublish";
import { ListingFields, type Listing } from "../components/ListingFields";
import { markOvokoDone } from "../components/OvokoTodo";
import { isPatron, photoUrls, supabase, type Part, type PartEvent } from "../lib/supabase";

type Ev = PartEvent & { user: { full_name: string } | null };

// Photos d'une pièce (anciennes fiches : une seule photo dans photo_path)
const pathsOf = (p: Part) => (p.photo_paths?.length ? p.photo_paths : p.photo_path ? [p.photo_path] : []);

export function PartDetail({ nav, id }: { nav: Nav; id: number }) {
  const [part, setPart] = useState<Part | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [edit, setEdit] = useState(false);
  const [selling, setSelling] = useState(false);
  const [publish, setPublish] = useState(false);
  const [form, setForm] = useState<Partial<Part>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { vehicles, reload: reloadVehicles } = useVehicles();

  const load = async () => {
    const { data } = await supabase.from("parts").select("*").eq("id", id).maybeSingle();
    const p = data as Part | null;
    setPart(p);
    if (p) setForm(p);
    setUrls(p ? await photoUrls(pathsOf(p)) : {});
    const { data: ev } = await supabase.from("part_events")
      .select("*, user:profiles!user_id(full_name)").eq("part_id", id).order("created_at", { ascending: false });
    setEvents((ev as Ev[]) ?? []);
  };
  useEffect(() => { load(); }, [id]);

  if (!part) return <div className="muted">Chargement…</div>;
  const vehicle = vehicles.find((v) => v.id === part.vehicle_id);

  const update = async (patch: Partial<Part>) => {
    setBusy(true); setErr(null);
    const { error } = await supabase.from("parts").update(patch).eq("id", id);
    setBusy(false);
    if (error) setErr(error.message); else { setEdit(false); load(); }
  };

  const saveEdit = () => {
    const value = Number(String(form.value ?? "").replace(",", "."));
    if (isNaN(value) || value < 0) { setErr("Valeur invalide."); return; }
    update({
      name: form.name, value, quantity: form.quantity, condition: form.condition,
      location: form.location || null, notes: form.notes || null, vehicle_id: form.vehicle_id ?? null,
      category_group: form.category_group || null, category: form.category || null, position: form.position || null,
      quality: form.quality || "Occasion", other_codes: form.other_codes || null, internal_notes: form.internal_notes || null,
    });
  };

  const paths = pathsOf(part);
  const setPaths = (next: string[]) => update({ photo_paths: next, photo_path: next[0] ?? null });

  const addPhotos = async (files: File[]) => {
    setBusy(true);
    try {
      const added = await Promise.all(files.map((f) => uploadPhoto(f, part.oem_number)));
      await setPaths([...paths, ...added]);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };

  const removePhoto = async (i: number) => {
    await supabase.storage.from("photos").remove([paths[i]]);
    await setPaths(paths.filter((_, j) => j !== i));
  };

  const remove = async () => {
    if (!confirm("Supprimer définitivement cette pièce et son historique ?")) return;
    if (paths.length) await supabase.storage.from("photos").remove(paths);
    await supabase.from("parts").delete().eq("id", id);
    nav({ name: "stock" });
  };

  return (
    <>
      <button className="link" onClick={() => nav({ name: "stock" })}>← Stock</button>

      <PhotoGrid urls={paths.map((p) => urls[p]).filter(Boolean)} onAdd={addPhotos} onRemove={removePhoto} busy={busy} />

      {part.status === "en_stock" && !part.on_ovoko && (part.ovoko_pending || publish) && (
        <OvokoPublish partId={part.id} onDone={() => { setPublish(false); load(); }} />
      )}
      {part.status === "en_stock" && !part.on_ovoko && !part.ovoko_pending && !publish && (
        <button className="btn ovoko-btn" onClick={() => setPublish(true)}>Publier sur Ovoko</button>
      )}
      {part.ovoko_todo && (
        <div className="card warn">
          <b>⚠️ À retirer d'Ovoko</b>
          <span className="muted small">Vendue ailleurs alors qu'elle est en ligne sur Ovoko.</span>
          <button className="btn" onClick={async () => { await markOvokoDone(part); load(); }}>C'est fait, retirée d'Ovoko</button>
        </div>
      )}
      {selling && <SellForm part={part} onDone={() => { setSelling(false); load(); }} onCancel={() => setSelling(false)} />}

      {!edit ? (
        <div className="card">
          <h2>{part.name}</h2>
          <div className="mono">{part.oem_number}</div>
          {part.designed_for && <div className="pill">Conçue pour : {part.designed_for}</div>}
          <div className="kv">
            {part.category && <><span>Catégorie</span><b>{part.category}</b></>}
            {part.position && <><span>Position</span><b>{part.position}</b></>}
            <span>Qualité</span><b>{part.quality}</b>
            {part.other_codes && <><span>Autres codes</span><b className="mono">{part.other_codes}</b></>}
            <span>Prix</span><b>{euro(Number(part.value))}{part.quantity > 1 ? ` × ${part.quantity}` : ""}</b>
            <span>État</span><b>{part.condition}</b>
            <span>Emplacement</span><b>{part.location ?? "—"}</b>
            <span>Véhicule d'origine</span><b>{vehicle ? vehicleLabel(vehicle) : "—"}</b>
            <span>Statut</span><b>{part.status === "en_stock" ? "En stock" : part.status === "vendu" ? "Vendue" : "Sortie"}</b>
            <span>Ovoko</span>
            <b>
              {part.on_ovoko ? "En ligne" : "Non"}{part.ovoko_id ? ` · annonce ${part.ovoko_id}` : ""}{" "}
              {part.status === "en_stock" && (
                <button className="link small" disabled={busy} onClick={() => update({ on_ovoko: !part.on_ovoko })}>
                  {part.on_ovoko ? "retirer" : "marquer en ligne"}
                </button>
              )}
              {" "}
              <button className="link small" disabled={busy} onClick={() => {
                // N° d'annonce Ovoko : sert à reconnaître la pièce quand Ovoko signale une vente
                const v = prompt("N° d'annonce Ovoko (visible dans ton portail vendeur Ovoko) :", part.ovoko_id ?? "");
                if (v === null) return;
                const id = v.replace(/\D/g, "");
                update({ ovoko_id: id || null, ...(id ? { on_ovoko: true, ovoko_pending: false } : {}) });
              }}>{part.ovoko_id ? "changer n°" : "n° d'annonce"}</button>
            </b>
          </div>
          {part.notes && <p>{part.notes}</p>}
          {part.internal_notes && <p className="muted small">🔒 {part.internal_notes}</p>}
          {part.compatible.length > 0 && (
            <CompatList list={part.compatible} />
          )}
          <div className="row">
            <button className="btn" onClick={() => setEdit(true)}>Modifier</button>
            {part.status === "en_stock" ? (
              <>
                <button className="btn primary" disabled={busy} onClick={() => setSelling(true)}>Vendre</button>
                <button className="btn" disabled={busy} onClick={() => update({ status: "sorti" })}>Sortie</button>
              </>
            ) : (
              <button className="btn" disabled={busy} onClick={() => update({ status: "en_stock" })}>Remettre en stock</button>
            )}
          </div>
        </div>
      ) : (
        <div className="card">
          <label>Nom<input value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <div className="row">
            <label>Prix (€)<input inputMode="decimal" value={String(form.value ?? "")} onChange={(e) => setForm({ ...form, value: e.target.value as unknown as number })} /></label>
            <label>Quantité<input inputMode="numeric" value={form.quantity ?? 1} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value.replace(/\D/g, "")) || 0 })} /></label>
          </div>
          <div className="seg">
            {(["A", "B", "C", "HS"] as const).map((c) => (
              <button key={c} className={form.condition === c ? "on" : ""} onClick={() => setForm({ ...form, condition: c })}>{c}</button>
            ))}
          </div>
          <label>Emplacement<input value={form.location ?? ""} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
          <label>Véhicule d'origine
            <VehicleSelect value={form.vehicle_id ?? null} onChange={(id) => setForm({ ...form, vehicle_id: id })}
              vehicles={vehicles} reload={reloadVehicles} suggestCode={part.oem_number.slice(1, 4)} />
          </label>
          <ListingFields
            value={{
              category_group: form.category_group ?? "", category: form.category ?? "", position: form.position ?? "",
              quality: form.quality ?? "Occasion", other_codes: form.other_codes ?? "", notes: form.notes ?? "", internal_notes: form.internal_notes ?? "",
            }}
            onChange={(l: Listing) => setForm({ ...form, ...l })}
          />
          <div className="row">
            <button className="btn" onClick={() => { setEdit(false); setForm(part); }}>Annuler</button>
            <button className="btn primary" disabled={busy} onClick={saveEdit}>Enregistrer</button>
          </div>
          {isPatron() && <button className="btn danger" onClick={remove}>Supprimer la pièce</button>}
        </div>
      )}
      {err && <div className="notice">{err}</div>}

      <h3>Historique</h3>
      <div className="list">
        {events.map((e) => (
          <div key={e.id} className="event">
            <b>{e.action}</b> · {e.user?.full_name ?? "?"} · <span className="muted">{new Date(e.created_at).toLocaleString("fr-BE", { dateStyle: "short", timeStyle: "short" })}</span>
            {e.details && <div className="muted small">{e.details}</div>}
          </div>
        ))}
      </div>
    </>
  );
}
