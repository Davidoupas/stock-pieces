// Listes calquées sur la fiche d'annonce Ovoko (catégorie, position, qualité, véhicule donneur).
// Quand l'accès API Ovoko sera branché, chaque valeur sera reliée à l'identifiant Ovoko correspondant.

export const CATEGORIES: Record<string, string[]> = {
  "Moteur": ["Moteur complet", "Culasse", "Bloc moteur", "Turbo", "Injecteur", "Pompe d'injection", "Rampe d'injection",
    "Collecteur d'admission", "Collecteur d'échappement", "Vanne EGR", "Débitmètre d'air", "Boîtier papillon", "Volant moteur",
    "Alternateur", "Démarreur", "Compresseur de climatisation", "Pompe de direction assistée", "Pompe à huile", "Pompe à eau",
    "Carter d'huile", "Couvre-culasse", "Support moteur", "Boîtier de filtre à air", "Calculateur moteur", "Faisceau moteur"],
  "Boîte de vitesses / transmission": ["Boîte de vitesses manuelle", "Boîte de vitesses automatique", "Calculateur de boîte",
    "Levier de vitesses", "Embrayage", "Cardan / arbre de transmission", "Pont / différentiel", "Boîte de transfert"],
  "Refroidissement / climatisation": ["Radiateur moteur", "Radiateur de climatisation (condenseur)", "Ventilateur / moto-ventilateur",
    "Radiateur de chauffage", "Pulseur d'air / ventilateur d'habitacle", "Vase d'expansion", "Thermostat", "Intercooler",
    "Commande de chauffage / climatisation", "Durites"],
  "Échappement": ["Catalyseur", "Filtre à particules (FAP)", "Silencieux", "Sonde lambda", "Ligne d'échappement"],
  "Carburant": ["Réservoir", "Pompe à carburant", "Jauge à carburant", "Filtre à carburant", "Trappe à carburant"],
  "Direction / suspension / train": ["Crémaillère de direction", "Colonne de direction", "Amortisseur", "Ressort", "Jambe de force",
    "Bras de suspension", "Porte-moyeu / fusée", "Moyeu", "Berceau / train avant", "Essieu arrière", "Barre stabilisatrice",
    "Suspension pneumatique", "Compresseur de suspension"],
  "Freinage": ["Étrier de frein", "Disque de frein", "Groupe ABS / ESP", "Maître-cylindre", "Servo-frein", "Frein à main / frein de stationnement"],
  "Roues / pneus": ["Jante", "Jante + pneu", "Pneu", "Capteur de pression (TPMS)", "Enjoliveur", "Roue de secours"],
  "Éclairage": ["Phare avant", "Feu arrière", "Antibrouillard", "Feu de recul", "Clignotant", "Troisième feu stop",
    "Module / ballast xénon", "Module LED", "Éclairage de plaque", "Plafonnier"],
  "Carrosserie extérieure": ["Capot", "Hayon / coffre", "Porte avant", "Porte arrière", "Aile avant", "Aile arrière",
    "Pare-chocs avant", "Pare-chocs arrière", "Calandre", "Renfort / traverse de pare-chocs", "Face avant / support radiateur",
    "Rétroviseur extérieur", "Toit / toit ouvrant", "Becquet / spoiler", "Bas de caisse", "Pare-brise", "Vitre de porte",
    "Lunette arrière", "Poignée de porte extérieure", "Serrure de porte", "Lève-vitre", "Essuie-glace / moteur d'essuie-glace", "Emblème / logo"],
  "Intérieur": ["Tableau de bord", "Siège avant", "Siège arrière / banquette", "Volant", "Airbag", "Ceinture de sécurité",
    "Console centrale", "Garniture de porte", "Ciel de toit", "Rétroviseur intérieur", "Boîte à gants", "Tapis", "Cache-bagages", "Pare-soleil"],
  "Électricité / électronique": ["Compteur / combiné d'instruments", "Autoradio / unité multimédia", "Écran / GPS", "Calculateur / module",
    "Boîtier de fusibles / SAM", "Commodo / commutateur de colonne", "Commande de lève-vitre", "Bouton / interrupteur",
    "Contacteur / clé / EZS", "Antenne", "Haut-parleur", "Amplificateur", "Caméra de recul", "Capteur de stationnement",
    "Capteur (autre)", "Faisceau électrique", "Batterie", "Klaxon", "Module Bluetooth / téléphone"],
  "Autre": ["Autre pièce"],
};
export const GROUPS = Object.keys(CATEGORIES);

export const POSITIONS = ["Avant gauche", "Avant droit", "Arrière gauche", "Arrière droit", "Avant", "Arrière",
  "Gauche", "Droit", "Centre", "Haut", "Bas", "Intérieur", "Extérieur"];

// Qualité Ovoko (l'état A/B/C de l'app reste en plus, pour l'usage interne)
export const QUALITIES = ["Occasion", "Neuve", "Reconditionnée", "Défectueuse / pour pièces"];

export const FUELS = ["Diesel", "Essence", "Hybride", "Électrique", "GPL", "Gaz naturel (GNC)"];
export const GEARBOXES = ["Manuelle", "Automatique"];
export const BODIES = ["Berline", "Break", "Coupé", "Cabriolet", "Hayon (3/5 portes)", "SUV / 4x4", "Monospace",
  "Utilitaire / fourgon", "Pick-up", "Minibus"];

// Propose une catégorie à partir du nom trouvé (TecDoc / eBay / saisi)
const KEYWORDS: [RegExp, string, string][] = [
  [/projecteur|phare/i, "Éclairage", "Phare avant"], [/feu arri|feu de position arri|rear light/i, "Éclairage", "Feu arrière"],
  [/antibrouillard/i, "Éclairage", "Antibrouillard"], [/clignot/i, "Éclairage", "Clignotant"], [/xénon|ballast/i, "Éclairage", "Module / ballast xénon"],
  [/commande.*(chauff|clim)|(chauff|clim).*commande|panneau.*chauff/i, "Refroidissement / climatisation", "Commande de chauffage / climatisation"],
  [/compresseur.*clim/i, "Moteur", "Compresseur de climatisation"], [/condenseur/i, "Refroidissement / climatisation", "Radiateur de climatisation (condenseur)"],
  [/radiateur/i, "Refroidissement / climatisation", "Radiateur moteur"], [/ventilat/i, "Refroidissement / climatisation", "Ventilateur / moto-ventilateur"],
  [/alternateur/i, "Moteur", "Alternateur"], [/démarreur|demarreur/i, "Moteur", "Démarreur"], [/turbo/i, "Moteur", "Turbo"],
  [/injecteur/i, "Moteur", "Injecteur"], [/\begr\b/i, "Moteur", "Vanne EGR"], [/débitmètre|debitmetre/i, "Moteur", "Débitmètre d'air"],
  [/calculateur moteur|\becu\b/i, "Moteur", "Calculateur moteur"], [/boîte de vitesse|boite de vitesse/i, "Boîte de vitesses / transmission", "Boîte de vitesses manuelle"],
  [/rétroviseur ext|retroviseur ext|rétroviseur$/i, "Carrosserie extérieure", "Rétroviseur extérieur"], [/rétroviseur int/i, "Intérieur", "Rétroviseur intérieur"],
  [/porte-moyeu|fusée/i, "Direction / suspension / train", "Porte-moyeu / fusée"],
  [/pare-?choc/i, "Carrosserie extérieure", "Pare-chocs avant"], [/capot/i, "Carrosserie extérieure", "Capot"], [/porte/i, "Carrosserie extérieure", "Porte avant"],
  [/lève-?vitre|leve-?vitre|mécanisme de vitre/i, "Carrosserie extérieure", "Lève-vitre"], [/serrure/i, "Carrosserie extérieure", "Serrure de porte"],
  [/essuie/i, "Carrosserie extérieure", "Essuie-glace / moteur d'essuie-glace"], [/airbag/i, "Intérieur", "Airbag"], [/siège|siege/i, "Intérieur", "Siège avant"],
  [/volant/i, "Intérieur", "Volant"], [/compteur|combiné/i, "Électricité / électronique", "Compteur / combiné d'instruments"],
  [/écran|ecran|\bgps\b|display/i, "Électricité / électronique", "Écran / GPS"],
  [/autoradio|multimédia|navigation|comand/i, "Électricité / électronique", "Autoradio / unité multimédia"], [/fusible|\bsam\b/i, "Électricité / électronique", "Boîtier de fusibles / SAM"],
  [/commodo|commutateur/i, "Électricité / électronique", "Commodo / commutateur de colonne"], [/appareil de commande|calculateur|module/i, "Électricité / électronique", "Calculateur / module"],
  [/capteur/i, "Électricité / électronique", "Capteur (autre)"], [/étrier|etrier/i, "Freinage", "Étrier de frein"], [/\babs\b|\besp\b/i, "Freinage", "Groupe ABS / ESP"],
  [/amortisseur/i, "Direction / suspension / train", "Amortisseur"], [/crémaillère|cremaillere/i, "Direction / suspension / train", "Crémaillère de direction"],
  [/jante/i, "Roues / pneus", "Jante"], [/catalyseur/i, "Échappement", "Catalyseur"], [/filtre à particules|\bfap\b/i, "Échappement", "Filtre à particules (FAP)"],
  [/pompe à carburant|pompe a carburant/i, "Carburant", "Pompe à carburant"],
];
export function suggestCategory(name: string): { group: string; category: string } | null {
  for (const [re, group, category] of KEYWORDS) if (re.test(name)) return { group, category };
  return null;
}
// Position déduite du nom (« phare avant gauche » → Avant gauche)
export function suggestPosition(name: string): string | null {
  const n = name.toLowerCase();
  const fr = /avant/.test(n), ar = /arri[eè]re/.test(n), g = /gauche/.test(n), d = /droit/.test(n);
  if (fr && g) return "Avant gauche"; if (fr && d) return "Avant droit";
  if (ar && g) return "Arrière gauche"; if (ar && d) return "Arrière droit";
  if (g) return "Gauche"; if (d) return "Droit";
  return null;
}
export const groupOf = (category: string | null | undefined) =>
  category ? GROUPS.find((g) => CATEGORIES[g].includes(category)) ?? "" : "";
