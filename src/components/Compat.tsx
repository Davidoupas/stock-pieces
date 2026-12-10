// Liste des véhicules compatibles, regroupée par modèle (ex. « Classe GLK X204 · 2008–2015 »)
// au lieu d'une ligne par motorisation (plus simple à lire pour les scanneurs).

export type CompatGroup = { model: string; years: string; engines: string[] };

const MAKE = /^(MERCEDES-BENZ|MERCEDES|SMART)(\s*\(BBDC\))?\s+/i;

function prettyModel(name: string, chassis: string): string {
  let n = name.replace(/\s+/g, " ").trim().toUpperCase();
  // « CLASSE GLK », « GLK-CLASS » : on garde ; sinon seulement le 1er mot (« SPRINTER 3,5-t Bus » → SPRINTER)
  if (!/^CLASSE\s|-CLASS$|-KLASSE$/.test(n)) n = n.split(" ")[0];
  n = n.replace(/^CLASSE\s+(\S+)$/, "$1").replace(/^(\S+)-CLASS$/, "$1").replace(/^(\S+)-KLASSE$/, "$1");
  const label = /^(A|B|C|E|S|G|M|R|V|X|CL|CLA|CLC|CLK|CLS|GL|GLA|GLB|GLC|GLE|GLK|GLS|SL|SLC|SLK)$/.test(n)
    ? `Classe ${n}` : n.charAt(0) + n.slice(1).toLowerCase();
  return chassis ? `${label} ${chassis}` : label;
}

export function groupCompat(list: string[]): CompatGroup[] {
  const groups = new Map<string, { model: string; from: number; to: number; open: boolean; engines: Set<string> }>();
  for (const raw of list) {
    let s = raw.replace(MAKE, "").trim();
    // Années en fin de ligne : (2010–2015) ou (2010–…)
    let from = 0, to = 0, open = false;
    const y = s.match(/\((\d{4})\D*(\d{4}|…)?\)\s*$/);
    if (y) { from = +y[1]; if (y[2] === "…" || !y[2]) open = true; else to = +y[2]; s = s.slice(0, y.index).trim(); }
    // Code châssis (X204) ; le reste avant = nom du modèle, après = motorisation
    const c = s.match(/\(([A-Z]{0,2}\s?\d{3}[A-Z]?)\)/);
    let model: string, engine: string;
    if (c) {
      model = prettyModel(s.slice(0, c.index), c[1].replace(/\s/g, ""));
      engine = s.slice(c.index! + c[0].length);
    } else {
      const [m, ...rest] = s.split(" ");
      model = prettyModel(m, ""); engine = rest.join(" ");
    }
    engine = engine.replace(/\(\d{3}\.\d{3}(,\s*\d{3}\.\d{3})*\)/g, "").replace(/\s+/g, " ").trim().replace(/4-?matic/i, "4MATIC");
    const g = groups.get(model) ?? { model, from: 9999, to: 0, open: false, engines: new Set<string>() };
    if (from) g.from = Math.min(g.from, from);
    if (to) g.to = Math.max(g.to, to);
    g.open ||= open;
    if (engine) g.engines.add(engine);
    groups.set(model, g);
  }
  return [...groups.values()]
    .sort((a, b) => a.model.localeCompare(b.model))
    .map((g) => ({
      model: g.model,
      years: g.from === 9999 ? "" : `${g.from}–${g.open ? "" : g.to || ""}`,
      engines: [...g.engines].sort((a, b) => a.localeCompare(b, "fr", { numeric: true })),
    }));
}

export function CompatList({ list }: { list: string[] }) {
  if (!list.length) return null;
  const groups = groupCompat(list);
  return (
    <div className="compat-groups">
      <div className="muted small">Monte sur :</div>
      {groups.map((g) => (
        <div key={g.model} className="compat-group">
          <b>{g.model}</b>{g.years && <span className="muted"> · {g.years}</span>}
          {g.engines.length > 0 && <div className="muted small">{g.engines.join(", ")}</div>}
        </div>
      ))}
    </div>
  );
}
