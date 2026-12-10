// Publier une pièce sur Ovoko. En attendant l'accès API : l'annonce est préparée (texte + photos)
// pour être collée dans Ovoko en quelques secondes (photo → recherche → pièce → état → véhicule → prix), puis la pièce est marquée « en ligne sur Ovoko ».
import { useEffect, useState } from "react";
import { groupCompat } from "./Compat";
import { euro } from "../lib/oem";
import { photoUrls, supabase, type Part, type Vehicle } from "../lib/supabase";

const pretty = (oem: string) => oem.replace(/^A(\d{3})(\d{3})(\d{2})(\d{2})$/, "A $1 $2 $3 $4");

export function buildListing(p: Part, v: Vehicle | null) {
  const car = v ? [v.brand, v.model, v.year, v.fuel, v.engine_cc ? `${v.engine_cc} cm³` : "", v.power_kw ? `${v.power_kw} kW` : "",
    v.gearbox, v.engine_code, v.mileage ? `${v.mileage.toLocaleString("fr-BE")} km` : ""].filter(Boolean).join(" · ") : "";
  const title = [p.name, p.position, pretty(p.oem_number)].filter(Boolean).join(" – ");
  const compat = groupCompat(p.compatible ?? []).map((g) => `${g.model}${g.years ? ` (${g.years})` : ""}`).join(", ");
  const lines = [
    title,
    "",
    `Numéro OEM : ${pretty(p.oem_number)}`,
    p.other_codes ? `Autres codes : ${p.other_codes}` : "",
    p.category ? `Catégorie : ${p.category_group ?? ""} › ${p.category}` : "",
    p.position ? `Position : ${p.position}` : "",
    `Qualité : ${p.quality ?? "Occasion"}`,
    car ? `Véhicule donneur : ${car}` : "",
    compat ? `Compatible : ${compat}` : "",
    p.notes ? `\n${p.notes}` : "",
    "",
    `Prix : ${euro(Number(p.value))}`,
  ];
  return { title, text: lines.filter((l) => l !== "").join("\n").replace(/\n{3,}/g, "\n\n") };
}

export function OvokoPublish({ partId, onDone }: { partId: number; onDone?: () => void }) {
  const [part, setPart] = useState<Part | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [urls, setUrls] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [adId, setAdId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("parts").select("*").eq("id", partId).maybeSingle();
      const p = data as Part | null; setPart(p);
      if (!p) return;
      if (p.vehicle_id) {
        const { data: v } = await supabase.from("vehicles").select("*").eq("id", p.vehicle_id).maybeSingle();
        setVehicle((v as Vehicle) ?? null);
      }
      const paths = p.photo_paths?.length ? p.photo_paths : p.photo_path ? [p.photo_path] : [];
      const map = await photoUrls(paths);
      setUrls(paths.map((x) => map[x]).filter(Boolean));
    })();
  }, [partId]);

  if (!part) return <div className="muted">Préparation de l'annonce…</div>;
  const { title, text } = buildListing(part, vehicle);

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); }
    catch { setMsg("Copie impossible : sélectionne le texte ci-dessous et copie-le."); }
  };
  const sharePhotos = async () => {
    setMsg(null);
    try {
      const files = await Promise.all(urls.map(async (u, i) => {
        const b = await (await fetch(u)).blob();
        return new File([b], `${part.oem_number}-${i + 1}.jpg`, { type: "image/jpeg" });
      }));
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && (!nav.canShare || nav.canShare({ files }))) {
        await nav.share({ files, title });
        setShared(true);
      } else {
        urls.forEach((u) => window.open(u, "_blank"));
        setShared(true);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMsg("Partage impossible : ouvre la fiche et enregistre les photos une par une.");
    }
  };
  const published = async () => {
    await supabase.from("parts").update({ on_ovoko: true, ovoko_pending: false, ovoko_id: adId.trim() || part.ovoko_id || null }).eq("id", part.id);
    setMsg("✅ Marquée « en ligne sur Ovoko ». Une vente au comptoir te rappellera de retirer l'annonce.");
    onDone?.();
  };

  return (
    <div className="card sell">
      <div className="title">Publier sur Ovoko</div>
      <div className="muted small">
        En attendant l'accès API Ovoko, l'annonce est prête à coller dans Ovoko. Ensuite la publication sera automatique.
      </div>
      <button className={`btn ${copied ? "" : "primary"}`} onClick={copy}>{copied ? "✓ Annonce copiée" : "1. 📋 Copier le texte de l'annonce"}</button>
      <button className={`btn ${shared || !copied ? "" : "primary"}`} disabled={!urls.length} onClick={sharePhotos}>
        {urls.length ? (shared ? `✓ Photos envoyées (${urls.length})` : `2. 🖼️ Enregistrer les ${urls.length} photo${urls.length > 1 ? "s" : ""}`) : "2. Aucune photo"}
      </button>
      <div className="muted small">3. Dans l'app Ovoko : nouvelle annonce → colle le texte, ajoute les photos, publie.</div>
      <label>N° d'annonce Ovoko (facultatif)<input value={adId} onChange={(e) => setAdId(e.target.value)} inputMode="numeric" /></label>
      <button className="btn primary" onClick={published}>4. ✅ C'est publié sur Ovoko</button>
      {msg && <div className="pill">{msg}</div>}
      <details>
        <summary className="small muted">Voir le texte de l'annonce</summary>
        <pre className="listing-text">{text}</pre>
      </details>
    </div>
  );
}
