// Normalisation et décodage local des numéros Mercedes-Benz / Smart.
// Le décodage marche sans internet et sans API : il donne le modèle pour lequel
// la pièce a été conçue (pas toutes les compatibilités — ça, c'est l'API).

export type Decoded = {
  oem: string;          // forme compacte : A2048201245
  pretty: string;       // forme lisible : A 204 820 12 45
  code?: string;        // 204
  designedFor?: string; // Classe C W204 (2007–2014)
  family?: string;      // Électricité / éclairage
};

// Code série/agrégat (chiffres 2-4) → modèle
const SERIES: Record<string, string> = {
  "000": "Pièce standard (multi-modèles)", "001": "Pièce standard (multi-modèles)", "002": "Pièce standard (multi-modèles)",
  "003": "Pièce standard (multi-modèles)", "004": "Pièce standard (multi-modèles)", "005": "Pièce standard (multi-modèles)",
  "006": "Pièce standard (multi-modèles)", "007": "Pièce standard (multi-modèles)", "008": "Pièce standard (multi-modèles)",
  "009": "Pièce standard (multi-modèles)",
  "117": "CLA C117 (2013–2019)", "118": "CLA C118 (2019–)",
  "156": "GLA X156 (2014–2020)",
  "163": "Classe M W163 (1997–2005)", "164": "Classe M / GL W164-X164 (2005–2012)", "166": "Classe M / GLE W166 (2011–2019)",
  "167": "GLE V167 (2019–)",
  "168": "Classe A W168 (1997–2004)", "169": "Classe A W169 (2004–2012)",
  "170": "SLK R170 (1996–2004)", "171": "SLK R171 (2004–2011)", "172": "SLK / SLC R172 (2011–2020)",
  "176": "Classe A W176 (2012–2018)", "177": "Classe A W177 (2018–)",
  "202": "Classe C W202 (1993–2000)", "203": "Classe C W203 (2000–2007)", "204": "Classe C W204 / GLK X204 (2007–2015)",
  "205": "Classe C W205 (2014–2021)", "206": "Classe C W206 (2021–)",
  "207": "Classe E Coupé/Cabrio C207 (2009–2017)", "208": "CLK C208 (1997–2003)", "209": "CLK C209 (2002–2010)",
  "210": "Classe E W210 (1995–2002)", "211": "Classe E W211 (2002–2009)", "212": "Classe E W212 (2009–2016)",
  "213": "Classe E W213 (2016–2023)", "214": "Classe E W214 (2023–)",
  "218": "CLS C218 (2011–2018)", "219": "CLS C219 (2004–2010)",
  "220": "Classe S W220 (1998–2005)", "221": "Classe S W221 (2005–2013)", "222": "Classe S W222 (2013–2020)",
  "223": "Classe S W223 (2020–)",
  "230": "SL R230 (2001–2012)", "231": "SL R231 (2012–2020)",
  "245": "Classe B W245 (2005–2011)", "246": "Classe B W246 (2011–2018)", "247": "Classe B / GLA W247-H247 (2018–)",
  "251": "Classe R W251 (2005–2013)", "253": "GLC X253 (2015–2022)", "254": "GLC X254 (2022–)",
  "257": "CLS C257 (2018–2023)", "292": "GLE Coupé C292 (2015–2019)",
  "414": "Vaneo W414 (2002–2005)", "415": "Citan W415 (2012–2021)", "447": "Vito / Classe V W447 (2014–)",
  "450": "Smart Fortwo 450 (1998–2007)", "451": "Smart Fortwo 451 (2007–2014)", "452": "Smart Roadster 452 (2003–2005)",
  "453": "Smart Fortwo / Forfour 453 (2014–)", "454": "Smart Forfour 454 (2004–2006)",
  "463": "Classe G W463 (1990–)", "639": "Vito / Viano W639 (2003–2014)",
  "901": "Sprinter T1N (1995–2006)", "902": "Sprinter T1N (1995–2006)", "903": "Sprinter T1N (1995–2006)",
  "904": "Sprinter T1N (1995–2006)", "905": "Sprinter T1N (1995–2006)", "906": "Sprinter W906 (2006–2018)",
  "907": "Sprinter W907 (2018–)", "910": "Sprinter W910 (2018–)",
  // Moteurs et boîtes
  "266": "Moteur M266 (essence, Classe A/B)", "270": "Moteur M270 (essence)", "271": "Moteur M271 (essence 4 cyl.)",
  "272": "Moteur M272 (V6 essence)", "273": "Moteur M273 (V8 essence)", "274": "Moteur M274 (essence 4 cyl.)",
  "276": "Moteur M276 (V6 essence)", "282": "Moteur M282 (essence 1.3)",
  "607": "Moteur OM607 (diesel 1.5)", "611": "Moteur OM611 (diesel CDI)", "612": "Moteur OM612 (diesel CDI)",
  "613": "Moteur OM613 (diesel CDI)", "640": "Moteur OM640 (diesel, Classe A/B)", "642": "Moteur OM642 (V6 diesel)",
  "646": "Moteur OM646 (diesel CDI)", "647": "Moteur OM647 (diesel CDI)", "648": "Moteur OM648 (diesel CDI)",
  "651": "Moteur OM651 (diesel 4 cyl.)", "654": "Moteur OM654 (diesel 4 cyl.)", "656": "Moteur OM656 (diesel 6 cyl.)",
  "711": "Boîte manuelle 711", "716": "Boîte manuelle 716", "722": "Boîte automatique 722.x", "725": "Boîte automatique 9G-Tronic 725",
};

// Groupe de construction (chiffres 5-6, approximatif) → famille
const GROUPS: [RegExp, string][] = [
  [/^0[0-9]/, "Moteur"], [/^1[0-4]/, "Moteur / admission / échappement"], [/^15/, "Allumage / démarrage / alternateur"],
  [/^2[0-9]/, "Embrayage / boîte de vitesses"], [/^3[0-3]/, "Train avant / suspension"], [/^3[5-9]/, "Train arrière / pont"],
  [/^4[0-2]/, "Roues / freins"], [/^4[3-9]/, "Freins / direction"], [/^5[0-4]/, "Refroidissement / électricité"],
  [/^5[5-9]/, "Électricité"], [/^6[0-9]/, "Carrosserie"], [/^7[0-9]/, "Portes / vitres / toit"],
  [/^8[0-1]/, "Rétroviseurs / accessoires"], [/^8[2-3]/, "Électricité / éclairage / climatisation"],
  [/^8[4-9]/, "Électronique / multimédia / équipements"], [/^9[0-9]/, "Sièges / habillage intérieur"],
];

const SHOW_FAMILY = false;

// Vrai numéro Mercedes (A + 10 chiffres) ou Smart (Q…V…) ? Les codes-barres des
// fournisseurs (ex. C994300300 sur les commandes clim Behr) n'en sont pas.
export function isMercedes(raw: string): boolean {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /A\d{10}/.test(s) || /Q\d{7}V\d{3}/.test(s);
}

export function normalize(input: string): string {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  // Mercedes : A + 10 chiffres (parfois suivi d'un code couleur ou de 4 chiffres variante)
  const mb = s.match(/A\d{10}(\d{4})?/);
  if (mb) return mb[0].length === 15 ? mb[0].slice(0, 11) : mb[0];
  // Ancienne Smart : Q0001234V001
  const q = s.match(/Q\d{7}V\d{3}/);
  if (q) return q[0];
  // 10 chiffres seuls : on considère que le "A" a été omis
  if (/^\d{10}$/.test(s)) return "A" + s;
  return s;
}

export function decode(input: string): Decoded {
  const oem = normalize(input);
  const m = oem.match(/^A(\d{3})(\d{3})(\d{2})(\d{2})$/);
  if (!m) return { oem, pretty: oem };
  const [, code, grp, a, b] = m;
  // La famille déduite du groupe de construction n'est pas fiable : on ne l'affiche pas.
  const family: string | undefined = SHOW_FAMILY ? GROUPS.find(([re]) => re.test(grp))?.[1] : undefined;
  return { oem, pretty: `A ${code} ${grp} ${a} ${b}`, code, designedFor: SERIES[code], family };
}

export const euro = (n: number) =>
  new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" }).format(n || 0);
