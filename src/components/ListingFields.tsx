// Champs d'annonce au format Ovoko : catégorie, position, qualité, autres codes, description, notes internes.
import { CATEGORIES, GROUPS, POSITIONS, QUALITIES, groupOf } from "../lib/ovoko";

export type Listing = {
  category_group: string; category: string; position: string; quality: string;
  other_codes: string; notes: string; internal_notes: string;
};
export const emptyListing: Listing = {
  category_group: "", category: "", position: "", quality: "Occasion", other_codes: "", notes: "", internal_notes: "",
};

// section : "category" = catégorie, pièce, position · "details" = qualité, codes, description, notes · (vide) = tout
export function ListingFields({ value, onChange, section }: { value: Listing; onChange: (v: Listing) => void; section?: "category" | "details" }) {
  const showCat = section !== "details", showDet = section !== "category";
  const set = (patch: Partial<Listing>) => onChange({ ...value, ...patch });
  const group = value.category_group || groupOf(value.category);
  return (
    <>
      {showCat && <>
      <div className="row">
        <label>Catégorie
          <select value={group} onChange={(e) => set({ category_group: e.target.value, category: "" })}>
            <option value="">— Choisir —</option>
            {GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label>Pièce
          <select value={value.category} disabled={!group} onChange={(e) => set({ category: e.target.value, category_group: group })}>
            <option value="">— Choisir —</option>
            {(CATEGORIES[group] ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </div>

      <label>Position
        <select value={value.position} onChange={(e) => set({ position: e.target.value })}>
          <option value="">— Aucune —</option>
          {POSITIONS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      </>}

      {showDet && <>
      <div className="row">
        <label>Qualité
          <select value={value.quality} onChange={(e) => set({ quality: e.target.value })}>
            {QUALITIES.map((q) => <option key={q} value={q}>{q}</option>)}
          </select>
        </label>
      </div>

      <label>Autres codes (fabricant, équivalences)
        <input value={value.other_codes} onChange={(e) => set({ other_codes: e.target.value })}
          placeholder="ex. 5HB009012-08, 1305630334" autoCapitalize="characters" autoCorrect="off" />
      </label>
      <label>Description de l'annonce (visible par les clients)
        <textarea rows={3} value={value.notes} onChange={(e) => set({ notes: e.target.value })}
          placeholder="ex. Testé, fonctionne parfaitement. Petite rayure sur le cache." />
      </label>
      <label>Notes internes (visibles seulement par l'équipe)
        <textarea rows={2} value={value.internal_notes} onChange={(e) => set({ internal_notes: e.target.value })}
          placeholder="ex. acheté 40 €, client X intéressé" />
      </label>
      </>}
    </>
  );
}
