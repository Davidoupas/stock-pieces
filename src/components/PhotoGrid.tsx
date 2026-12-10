// Grille de photos : vignettes, suppression (✕), agrandissement au toucher,
// et une case « + » pour en ajouter plusieurs (appareil photo ou photothèque).
import { useState } from "react";

type Props = {
  urls: string[];                       // une URL par photo, dans l'ordre (la 1re = photo principale)
  onAdd: (files: File[]) => void;
  onRemove: (index: number) => void;
  busy?: boolean;
};

export function PhotoGrid({ urls, onAdd, onRemove, busy }: Props) {
  const [zoom, setZoom] = useState<string | null>(null);
  return (
    <>
      <div className="photo-grid">
        {urls.map((u, i) => (
          <div key={u} className="photo-tile">
            <img src={u} alt={`Photo ${i + 1}`} onClick={() => setZoom(u)} />
            {i === 0 && <span className="photo-main">Principale</span>}
            <button type="button" className="photo-del" aria-label="Supprimer la photo"
              onClick={() => { if (confirm("Supprimer cette photo ?")) onRemove(i); }}>✕</button>
          </div>
        ))}
        <label className={`photo-tile photo-add${busy ? " busy" : ""}`}>
          <span>{busy ? "Envoi…" : urls.length ? "+ Photo" : "📷 Ajouter des photos"}</span>
          <input type="file" accept="image/*" multiple hidden disabled={busy}
            onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) onAdd(f); }} />
        </label>
      </div>
      {zoom && <div className="photo-zoom" onClick={() => setZoom(null)}><img src={zoom} alt="" /></div>}
    </>
  );
}
