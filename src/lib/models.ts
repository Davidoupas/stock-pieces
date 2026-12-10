// Catalogue des modèles Mercedes-Benz / Smart (pour choisir le véhicule d'origine sans rien taper).
// code = code châssis/série (les chiffres 2-4 du numéro OEM), sert à proposer le bon modèle en premier.

export type CarModel = { brand: "Mercedes-Benz" | "Smart"; label: string; code: string };

const M = (label: string, code: string): CarModel => ({ brand: "Mercedes-Benz", label, code });
const S = (label: string, code: string): CarModel => ({ brand: "Smart", label, code });

export const MODELS: CarModel[] = [
  // Classe A / B
  M("Classe A W168 (1997–2004)", "168"), M("Classe A W169 (2004–2012)", "169"),
  M("Classe A W176 (2012–2018)", "176"), M("Classe A W177 (2018–)", "177"),
  M("Classe B W245 (2005–2011)", "245"), M("Classe B W246 (2011–2018)", "246"), M("Classe B W247 (2018–)", "247"),
  // Classe C
  M("Classe C W202 (1993–2000)", "202"), M("Classe C W203 (2000–2007)", "203"),
  M("Classe C W204 (2007–2014)", "204"), M("Classe C W205 (2014–2021)", "205"), M("Classe C W206 (2021–)", "206"),
  M("CLC CL203 (2008–2011)", "203"),
  // Classe E
  M("Classe E W210 (1995–2002)", "210"), M("Classe E W211 (2002–2009)", "211"),
  M("Classe E W212 (2009–2016)", "212"), M("Classe E Coupé/Cabrio C207 (2009–2017)", "207"),
  M("Classe E W213 (2016–2023)", "213"), M("Classe E W214 (2023–)", "214"),
  // Classe S / CL / CLS
  M("Classe S W220 (1998–2005)", "220"), M("Classe S W221 (2005–2013)", "221"),
  M("Classe S W222 (2013–2020)", "222"), M("Classe S W223 (2020–)", "223"),
  M("CL C215 (1999–2006)", "215"), M("CL C216 (2006–2014)", "216"),
  M("CLS C219 (2004–2010)", "219"), M("CLS C218 (2011–2018)", "218"), M("CLS C257 (2018–2023)", "257"),
  // CLA / CLK / SLK / SL
  M("CLA C117 (2013–2019)", "117"), M("CLA C118 (2019–)", "118"),
  M("CLK C208 (1997–2003)", "208"), M("CLK C209 (2002–2010)", "209"),
  M("SLK R170 (1996–2004)", "170"), M("SLK R171 (2004–2011)", "171"), M("SLK / SLC R172 (2011–2020)", "172"),
  M("SL R230 (2001–2012)", "230"), M("SL R231 (2012–2020)", "231"), M("SL R232 (2021–)", "232"),
  M("AMG GT C190 (2014–2021)", "190"),
  // SUV
  M("GLA X156 (2014–2020)", "156"), M("GLA H247 (2020–)", "247"), M("GLB X247 (2019–)", "247"),
  M("GLK X204 (2008–2015)", "204"), M("GLC X253 (2015–2022)", "253"), M("GLC Coupé C253 (2016–2023)", "253"),
  M("GLC X254 (2022–)", "254"),
  M("Classe M W163 (1997–2005)", "163"), M("Classe M W164 (2005–2011)", "164"), M("Classe M / GLE W166 (2011–2019)", "166"),
  M("GLE V167 (2019–)", "167"), M("GLE Coupé C292 (2015–2019)", "292"),
  M("GL X164 (2006–2012)", "164"), M("GL / GLS X166 (2012–2019)", "166"), M("GLS X167 (2019–)", "167"),
  M("Classe G W463 (1990–)", "463"), M("Classe R W251 (2005–2013)", "251"), M("Classe X W470 (2017–2020)", "470"),
  // Électriques
  M("EQA H243 (2021–)", "243"), M("EQB X243 (2021–)", "243"), M("EQC N293 (2019–2024)", "293"),
  M("EQE V295 (2022–)", "295"), M("EQS V297 (2021–)", "297"),
  // Utilitaires
  M("Vaneo W414 (2002–2005)", "414"), M("Citan W415 (2012–2021)", "415"), M("Citan W420 (2021–)", "420"),
  M("Vito / Viano W638 (1996–2003)", "638"), M("Vito / Viano W639 (2003–2014)", "639"),
  M("Vito / Classe V W447 (2014–)", "447"),
  M("Sprinter T1N W901-905 (1995–2006)", "903"), M("Sprinter W906 (2006–2018)", "906"),
  M("Sprinter W907 / W910 (2018–)", "907"),
  // Smart
  S("Fortwo 450 (1998–2007)", "450"), S("Fortwo 451 (2007–2014)", "451"), S("Fortwo 453 (2014–)", "453"),
  S("Forfour 454 (2004–2006)", "454"), S("Forfour 453 (2014–)", "453"), S("Roadster 452 (2003–2005)", "452"),
  S("#1 HX11 (2022–)", "HX11"), S("#3 HC11 (2023–)", "HC11"),
];

// Modèles qui correspondent au code série d'un numéro OEM (ex. 204 → Classe C W204, GLK X204)
export const modelsForCode = (code?: string) => (code ? MODELS.filter((m) => m.code === code) : []);
