// CuiCui Cooking – mise en forme d'une recette en texte lisible
// (affichage et partage). Fonctions pures, sans accès à la page.

// Statuts possibles d'une recette, dans l'ordre d'affichage (Classer par statut, filtres) :
// d'abord la sélection et les avis positifs, puis les recettes sans avis, puis celles à ne pas refaire.
// « Pas testée » est le statut par défaut : sa pastille affiche simplement « Statut ».
export const STATUTS = [
  { valeur: "a-essayer", libelle: "À essayer" },
  { valeur: "favorite", libelle: "Favorite" },
  { valeur: "bonne", libelle: "Bonne" },
  { valeur: "pas-testee", libelle: "Pas testée", pastille: "Statut" },
  { valeur: "pas-pour-moi", libelle: "Pas pour moi" },
];

// Ordre de la liste de choix sur la fiche : du neutre aux avis.
export const ORDRE_CHOIX_STATUT = ["pas-testee", "a-essayer", "favorite", "bonne", "pas-pour-moi"];

export const STATUT_PAR_DEFAUT = "pas-testee";

// Statut d'une recette. Comprend aussi les anciens formats :
// « cuisinee » (Déjà cuisinée, remplacé par trois avis) → Bonne ; « a-eviter » (à ne pas refaire) → Pas pour moi ;
// favori / aEssayer (booléens) → Favorite, Bonne ou Pas testée. Sans statut : Pas testée.
export function lireStatut(recette) {
  if (STATUTS.some((statut) => statut.valeur === recette.statut)) return recette.statut;
  if (recette.statut === "cuisinee") return "bonne";
  if (recette.statut === "a-eviter") return "pas-pour-moi";
  if (recette.favori === true) return "favorite";
  if (recette.aEssayer === false) return "bonne";
  return STATUT_PAR_DEFAUT;
}

export const infosStatut = (valeur) => STATUTS.find((statut) => statut.valeur === valeur);

// Catégories, dans l'ordre d'une journée et d'un repas.
export const CATEGORIES = {
  "petit-dejeuner": "Petit-déjeuner", aperitif: "Apéritif", entree: "Entrée", plat: "Plat",
  accompagnement: "Accompagnement",
  dessert: "Dessert", gouter: "Goûter", boisson: "Boisson", sauce: "Sauce", autre: "Autre",
};

// Livre fictif qui rassemble les recettes sans livre (sites, recettes perso…).
export const TITRE_CARNET = "Le carnet de CuiCui";

// Critères proposés pour classer Mes recettes, dans l'ordre des pastilles ; Livre est le classement
// à l'ouverture. La cuisine se choisit dans les Filtres, un chef se retrouve par la recherche
// (les classements « cuisine » et « chef » restent compris par classerRecettes).
export const CLASSEMENTS = [
  { valeur: "livre", libelle: "Livre" },
  { valeur: "categorie", libelle: "Catégorie" },
  { valeur: "statut", libelle: "Statut" },
  { valeur: "nom", libelle: "Nom" },
];

export const CLASSEMENT_PAR_DEFAUT = "livre";

const nomRecette = (entree) => String(entree.recette.nom ?? entree.id);
const parNom = (a, b) => nomRecette(a).localeCompare(nomRecette(b), "fr");
const texteNettoye = (valeur) => (typeof valeur === "string" && valeur.trim() ? valeur.trim() : null);

// Pour chaque critère : la clé et le titre du groupe d'une recette (ou null), le rang d'un groupe
// (les groupes de même rang sont triés par titre) et le titre du groupe des recettes non classées.
function criteres(livres) {
  const titresLivres = new Map(livres.map((livre) => [livre.id, livre.titre]));
  const ordreCategories = Object.keys(CATEGORIES);
  const ordreStatuts = STATUTS.map((statut) => statut.valeur);
  const rangDans = (ordre) => (cle) => (ordre.includes(cle) ? ordre.indexOf(cle) : ordre.length);
  const texteLibre = (champ) => (recette) => {
    const valeur = texteNettoye(recette[champ]);
    return valeur && { cle: valeur.toLocaleLowerCase("fr"), titre: majuscule(valeur) };
  };
  return {
    livre: {
      groupe: (recette) => {
        const id = texteNettoye(recette.source?.livre);
        return id && { cle: id, titre: titresLivres.get(id) ?? texteNettoye(recette.source?.titre) ?? id };
      },
      sansGroupe: TITRE_CARNET,
    },
    categorie: {
      groupe: (recette) => {
        const cle = texteNettoye(recette.categorie);
        return cle && { cle, titre: CATEGORIES[cle] ?? majuscule(cle) };
      },
      rang: rangDans(ordreCategories),
      sansGroupe: "Sans catégorie",
    },
    cuisine: { groupe: texteLibre("cuisine"), sansGroupe: "Cuisine non précisée" },
    chef: { groupe: texteLibre("chef"), sansGroupe: "Sans chef" },
    statut: {
      groupe: (recette) => {
        const statut = infosStatut(lireStatut(recette));
        return { cle: statut.valeur, titre: statut.libelle };
      },
      rang: rangDans(ordreStatuts),
    },
  };
}

// Range des entrées { id, recette } selon un critère de CLASSEMENTS.
// Renvoie [{ cle, titre, entrees }] : groupes dans l'ordre du critère, recettes non classées
// en dernier (cle null), recettes triées par nom. « nom » donne un seul groupe sans titre.
// livres : [{ id, titre }], pour afficher le titre des livres.
export function classerRecettes(entrees, critere, livres = []) {
  const definition = criteres(livres)[critere];
  if (!definition) return entrees.length ? [{ cle: null, titre: null, entrees: [...entrees].sort(parNom) }] : [];

  const groupes = new Map();
  const sansGroupe = [];
  for (const entree of entrees) {
    const groupe = definition.groupe(entree.recette);
    if (!groupe) {
      sansGroupe.push(entree);
      continue;
    }
    if (!groupes.has(groupe.cle)) groupes.set(groupe.cle, { cle: groupe.cle, titre: groupe.titre, entrees: [] });
    groupes.get(groupe.cle).entrees.push(entree);
  }
  const rang = definition.rang ?? (() => 0);
  const resultat = [...groupes.values()].sort((a, b) =>
    rang(a.cle) - rang(b.cle) || a.titre.localeCompare(b.titre, "fr"));
  if (sansGroupe.length) resultat.push({ cle: null, titre: definition.sansGroupe, entrees: sansGroupe });
  for (const groupe of resultat) groupe.entrees.sort(parNom);
  return resultat;
}

// Recettes d'un livre dans l'ordre du livre (numéro de page), celles sans page à la fin.
export function trierParPage(entrees) {
  const page = (entree) => (Number.isFinite(entree.recette.source?.page) ? entree.recette.source.page : Infinity);
  return [...entrees].sort((a, b) => page(a) - page(b) || parNom(a, b));
}

// Valeur actuelle d'un champ suivi par l'historique.
function valeurSuivie(recette, champ) {
  if (champ === "statut") return lireStatut(recette);
  if (champ === "notes") return recette.notes ?? "";
  return recette[champ];
}

// Nouvelle version de la recette avec un champ modifié (« statut » ou « notes »),
// et une ligne ajoutée à son historique. Renvoie la même recette si rien ne change.
// Les champs de l'ancien format (favori / aEssayer) disparaissent au passage.
export function modifier(recette, champ, valeur, date = new Date()) {
  const avant = valeurSuivie(recette, champ);
  if (avant === valeur) return recette;
  const { favori, aEssayer, ...reste } = recette;
  return {
    ...reste,
    [champ]: valeur,
    historique: [...(Array.isArray(recette.historique) ? recette.historique : []),
      { date: date.toISOString(), champ, avant, apres: valeur }],
  };
}

// Valeur actuelle du champ concerné par une ligne d'historique (pour savoir si « Revenir » a un sens).
export const valeurActuelle = valeurSuivie;

const extrait = (texte, longueur = 60) =>
  (texte.length > longueur ? `${texte.slice(0, longueur).trimEnd()}…` : texte);

// Une ligne d'historique en texte : « Statut : Favorite → À essayer ».
export function formaterModification({ champ, avant, apres }) {
  if (champ === "statut") {
    const libelle = (valeur) => infosStatut(lireStatut({ statut: valeur }))?.libelle ?? valeur;
    return `Statut : ${libelle(avant)} → ${libelle(apres)}`;
  }
  if (champ === "notes") {
    if (!avant) return `Notes ajoutées : « ${extrait(apres)} »`;
    if (!apres) return `Notes supprimées (c'était : « ${extrait(avant)} »)`;
    return `Notes modifiées (avant : « ${extrait(avant)} »)`;
  }
  return `${majuscule(champ)} modifié`;
}

// « française » → « Française » (affichage seulement : les fiches restent en minuscules).
export function majuscule(texte) {
  return texte.charAt(0).toLocaleUpperCase("fr-FR") + texte.slice(1);
}

// Unités qui prennent un « s » au pluriel (« 5 gousses d'ail »).
const UNITES_VARIABLES = new Set(["pincée", "gousse", "tranche", "botte", "brin", "feuille", "boîte", "sachet"]);

export function formaterNombre(nombre) {
  return Number(nombre).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

// 80 → « 1 h 20 », 20 → « 20 min », 120 → « 2 h ».
export function formaterDuree(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  const heures = Math.floor(minutes / 60);
  const reste = Math.round(minutes % 60);
  if (!heures) return `${reste} min`;
  return reste ? `${heures} h ${String(reste).padStart(2, "0")}` : `${heures} h`;
}

// Pluriel d'un mot : -eau et -au prennent un x (poireaux, pruneaux, jambonneaux), -eu aussi sauf
// bleu, pneu, émeu ; les sept noms en -ou qui prennent un x (choux) ; les autres un s.
const PLURIEL_EN_S = new Set(["landau", "sarrau", "bleu", "pneu", "émeu"]);
const OU_EN_X = new Set(["bijou", "caillou", "chou", "genou", "hibou", "joujou", "pou"]);
function pluriel(mot) {
  const minuscule = mot.toLowerCase();
  if (/[sxz]$/.test(minuscule)) return mot;
  if (!PLURIEL_EN_S.has(minuscule) && /(au|eu)$/.test(minuscule)) return `${mot}x`;
  if (OU_EN_X.has(minuscule)) return `${mot}x`;
  return `${mot}s`;
}

// Met au pluriel le premier mot : « jaune d'œuf » → « jaunes d'œuf ».
// Mots qui ne s'accordent pas : variétés et mots étrangers.
const INVARIABLES = new Set(["golden", "granny-smith", "bio", "nature"]);
// Le complément du nom commence à ces mots : « filet de hareng fumé », « os à moelle ».
const MOTS_DE_LIAISON = new Set(["de", "du", "des", "à", "au", "aux", "en", "pour", "sans", "et", "ou"]);

// Met au pluriel le nom et ses adjectifs, jusqu'au complément :
// « piment vert doux » → « piments verts doux », « jaune d'œuf » → « jaunes d'œuf ».
// Les noms propres (« Morteau ») et les mots invariables ne changent pas.
function pluralizerNom(nom) {
  const mots = nom.split(" ");
  for (let index = 0; index < mots.length; index++) {
    const mot = mots[index];
    if (MOTS_DE_LIAISON.has(mot.toLowerCase()) || /^[dl]['’]/i.test(mot)) break;
    if (!INVARIABLES.has(mot.toLowerCase()) && !/^\p{Lu}/u.test(mot)) mots[index] = pluriel(mot);
  }
  return mots.join(" ");
}

// « de beurre », « d'ail », « d'œuf », « d'huile » ; mais « de haricot », « de homard » : h aspiré.
const H_ASPIRE = /^(hach|hadd|hamp|hareng|haricot|harissa|haut|homard|houmous)/i;
const de = (nom) => (/^[aeiouyhàâéèêëîïôœûù]/i.test(nom) && !H_ASPIRE.test(nom) ? `d'${nom}` : `de ${nom}`);

// { quantite: 5, unite: "gousse", nom: "ail" } → « 5 gousses d'ail ».
// approximatif (quantité ajustée nettement arrondie) → « ≈ 2 œufs ».
export function formaterIngredient({ quantite, unite, nom = "", precision, approximatif = false }) {
  return (approximatif ? "≈ " : "") + texteIngredient({ quantite, unite, nom, precision });
}

function texteIngredient({ quantite, unite, nom, precision }) {
  let texte;
  if (quantite == null) {
    texte = nom.charAt(0).toUpperCase() + nom.slice(1);
  } else if (!unite) {
    texte = `${formaterNombre(quantite)} ${quantite > 1 ? pluralizerNom(nom) : nom}`;
  } else {
    const uniteAccordee = quantite > 1 && UNITES_VARIABLES.has(unite) ? pluriel(unite) : unite;
    texte = `${formaterNombre(quantite)} ${uniteAccordee} ${de(nom)}`;
  }
  return precision ? `${texte} (${precision})` : texte;
}

// Colonne des quantités : cuillères abrégées, pour une colonne étroite.
const UNITES_COURTES = { "c. à soupe": "c. à s.", "c. à café": "c. à c." };
const UNITES_METRIQUES = new Set(["g", "kg", "ml", "cl", "l"]);
const FRACTIONS = { 0.25: "¼", 0.5: "½", 0.75: "¾" };

// Nombre de la colonne des quantités : ½, ¼, ¾ (« ½ c. à c. », « 1 ½ botte ») sauf avec g, kg, ml, cl
// et l, qui restent en décimales (« 1,5 kg »).
function nombreCourt(quantite, unite) {
  const entier = Math.floor(quantite);
  const fraction = FRACTIONS[Math.round((quantite - entier) * 100) / 100];
  if (!fraction || UNITES_METRIQUES.has(unite)) return formaterNombre(quantite);
  return entier ? `${entier} ${fraction}` : fraction;
}

// Les deux parties d'un ingrédient pour un affichage en colonnes (fiche recette, liste de courses) :
// { quantite: "5 gousses", nom: "ail", precision } ; « 4 carottes » → { quantite: "4", nom: "carottes" } ;
// « ½ c. à c. » (cuillères abrégées, moitiés en fraction) ; sans quantité → { quantite: "", nom: "Sel" }.
// Le texte d'une ligne entière (partage) reste formaterIngredient(), sans abréviation.
export function partiesIngredient({ quantite, unite, nom = "", precision = null, approximatif = false }) {
  const prefixe = approximatif ? "≈ " : "";
  let parties;
  if (quantite == null) {
    parties = { quantite: "", nom: nom.charAt(0).toUpperCase() + nom.slice(1) };
  } else if (!unite) {
    parties = { quantite: prefixe + nombreCourt(quantite, unite), nom: quantite > 1 ? pluralizerNom(nom) : nom };
  } else {
    const uniteAccordee = UNITES_COURTES[unite] ?? (quantite > 1 && UNITES_VARIABLES.has(unite) ? pluriel(unite) : unite);
    parties = { quantite: `${prefixe}${nombreCourt(quantite, unite)} ${uniteAccordee}`, nom };
  }
  return { ...parties, precision: typeof precision === "string" && precision.trim() ? precision : null };
}

// Ingrédients de remplacement proposés par la source (champ facultatif « alternatives ») :
// [ricotta, sérac, brousse (fermière)] → « ou ricotta, sérac ou brousse (fermière) ». Sans quantité, une
// alternative remplace la même quantité que l'ingrédient. null s'il n'y en a pas.
export function texteAlternatives(ingredient) {
  const alternatives = (Array.isArray(ingredient?.alternatives) ? ingredient.alternatives : [])
    .filter((alternative) => typeof alternative?.nom === "string" && alternative.nom.trim())
    .map((alternative) => {
      const texte = formaterIngredient({ ...alternative, nom: alternative.nom.trim() });
      return alternative.quantite == null ? texte.charAt(0).toLowerCase() + texte.slice(1) : texte;
    });
  if (!alternatives.length) return null;
  const derniere = alternatives.pop();
  return `ou ${alternatives.length ? `${alternatives.join(", ")} ou ` : ""}${derniere}`;
}

// ---- Ajustement des portions ----
// Les quantités sont recalculées puis arrondies à ce qui se mesure en cuisine.
// Les quantités citées dans les étapes (texte libre) ne sont pas modifiées.

const MASSES = { g: 1, kg: 1000 };   // en grammes
const VOLUMES = { ml: 1, cl: 10, l: 1000 }; // en millilitres
const versBase = (quantite, unite) => quantite * (MASSES[unite] ?? VOLUMES[unite] ?? 1);
const arrondir = (valeur, pas) => Math.round(valeur / pas) * pas;

// Au ½ g sous 10 g, au gramme, aux 5 g dès 100 g, aux 50 g dès 1 kg (affiché en kg).
function arrondirMasse(grammes) {
  const pas = grammes >= 1000 ? 50 : grammes >= 100 ? 5 : grammes >= 10 ? 1 : 0.5;
  const valeur = Math.max(arrondir(grammes, pas), pas);
  return valeur >= 1000 ? { quantite: valeur / 1000, unite: "kg" } : { quantite: valeur, unite: "g" };
}

// En cl (au ½ cl sous 10 cl), en l dès 1 l (aux 10 cl). Une recette en ml reste en ml.
function arrondirVolume(millilitres, uniteOrigine) {
  if (millilitres >= 1000) return { quantite: Math.max(arrondir(millilitres, 100), 100) / 1000, unite: "l" };
  if (uniteOrigine === "ml") {
    const pas = millilitres >= 100 ? 5 : 1;
    return { quantite: Math.max(arrondir(millilitres, pas), pas), unite: "ml" };
  }
  const centilitres = millilitres / 10;
  const pas = centilitres >= 10 ? 1 : 0.5;
  return { quantite: Math.max(arrondir(centilitres, pas), pas), unite: "cl" };
}

// Un ingrédient multiplié par « facteur ». Cuillères, pincées et pièces : au ½ près ;
// œufs, jaunes et blancs : à l'entier. approximatif = l'arrondi s'écarte de plus de 10 % du calcul exact.
export function ajusterIngredient(ingredient, facteur) {
  const { quantite, unite = null, nom = "" } = ingredient;
  if (facteur === 1 || !Number.isFinite(quantite) || quantite <= 0) return ingredient;
  const exacte = quantite * facteur;
  let resultat;
  if (unite in MASSES) resultat = arrondirMasse(exacte * MASSES[unite]);
  else if (unite in VOLUMES) resultat = arrondirVolume(exacte * VOLUMES[unite], unite);
  else if (!unite && /œufs?$/i.test(nom.trim())) resultat = { quantite: Math.max(Math.round(exacte), 1), unite };
  else resultat = { quantite: Math.max(arrondir(exacte, 0.5), 0.5), unite };
  const ecart = Math.abs(versBase(resultat.quantite, resultat.unite) - versBase(exacte, unite)) / versBase(exacte, unite);
  return { ...ingredient, ...resultat, approximatif: ecart > 0.1 };
}

// Ingrédients de la recette pour « personnes » au lieu de recette.portions.
// Une précision chiffrée (« environ 13 jaunes ») ne peut pas être recalculée : on indique pour combien elle vaut.
export function ingredientsPour(recette, personnes) {
  const origine = recette.portions;
  const ingredients = Array.isArray(recette.ingredients) ? recette.ingredients : [];
  if (!origine || !personnes || personnes === origine) return ingredients;
  return ingredients.map((ingredient) => {
    const ajuste = ajusterIngredient(ingredient, personnes / origine);
    const precision = typeof ajuste.precision === "string" && /\d/.test(ajuste.precision)
      ? `${ajuste.precision}, recette pour ${origine}`
      : ajuste.precision;
    const alternatives = Array.isArray(ajuste.alternatives)
      ? ajuste.alternatives.map((alternative) => ajusterIngredient(alternative, personnes / origine))
      : ajuste.alternatives;
    return { ...ajuste, precision, alternatives };
  });
}

export const nombrePersonnes = (nombre) => `${nombre} personne${nombre > 1 ? "s" : ""}`;

// « Chef · Titre du livre, p. 120 »
export function formaterSource(recette) {
  const source = recette.source ?? {};
  const origine = [source.titre, source.page ? `p. ${source.page}` : null].filter(Boolean).join(", ");
  return [recette.chef, origine].filter(Boolean).join(" · ");
}

// « Pour 6 personnes · Préparation 20 min · Cuisson 1 h 20 »
// avecPortions : false quand l'écran affiche à part le réglage du nombre de personnes.
export function formaterInfos(recette, { avecPortions = true } = {}) {
  return [
    avecPortions && recette.portions ? `Pour ${nombrePersonnes(recette.portions)}` : null,
    formaterDuree(recette.tempsPreparation) && `Préparation ${formaterDuree(recette.tempsPreparation)}`,
    formaterDuree(recette.tempsCuisson) && `Cuisson ${formaterDuree(recette.tempsCuisson)}`,
    formaterDuree(recette.tempsRepos) && `Repos ${formaterDuree(recette.tempsRepos)}`,
  ].filter(Boolean).join(" · ");
}

// Regroupe les ingrédients par sous-partie (« Pâte », « Garniture »…), dans l'ordre d'apparition.
export function grouperIngredients(ingredients = []) {
  const groupes = new Map();
  for (const ingredient of ingredients) {
    const groupe = ingredient.groupe ?? "";
    if (!groupes.has(groupe)) groupes.set(groupe, []);
    groupes.get(groupe).push(ingredient);
  }
  return [...groupes].map(([nom, liste]) => ({ nom, ingredients: liste }));
}

// Texte complet envoyé par le bouton Partager (WhatsApp, SMS, e-mail…).
// Une information par ligne : chef, puis livre ; portions, puis chaque temps.
// Les notes personnelles ne sont pas partagées.
// personnes : nombre choisi à l'écran ; les quantités sont alors celles ajustées.
export function recetteEnTexte(recette, personnes = recette.portions) {
  const ajustee = recette.portions && personnes && personnes !== recette.portions;
  const lignes = [`🍽️ ${recette.nom ?? recette.id}`];

  const source = recette.source ?? {};
  const origine = [source.titre, source.page ? `p. ${source.page}` : null].filter(Boolean).join(", ");
  const lignesSource = [recette.chef, origine].filter(Boolean);
  if (lignesSource.length) lignes.push("", ...lignesSource);

  const lignesInfos = [
    ajustee ? `Pour ${nombrePersonnes(personnes)} (recette d'origine : ${recette.portions})`
      : recette.portions ? `Pour ${nombrePersonnes(recette.portions)}` : null,
    formaterDuree(recette.tempsPreparation) && `Préparation : ${formaterDuree(recette.tempsPreparation)}`,
    formaterDuree(recette.tempsCuisson) && `Cuisson : ${formaterDuree(recette.tempsCuisson)}`,
    formaterDuree(recette.tempsRepos) && `Repos : ${formaterDuree(recette.tempsRepos)}`,
  ].filter(Boolean);
  if (lignesInfos.length) lignes.push("", ...lignesInfos);

  lignes.push("", "INGRÉDIENTS");
  for (const groupe of grouperIngredients(ingredientsPour(recette, personnes))) {
    if (groupe.nom) lignes.push(`${groupe.nom} :`);
    for (const ingredient of groupe.ingredients) {
      lignes.push(`• ${formaterIngredient(ingredient)}`);
      const alternatives = texteAlternatives(ingredient);
      if (alternatives) lignes.push(`   ${alternatives}`);
    }
  }

  lignes.push("", "PRÉPARATION");
  if (ajustee) lignes.push(`(Quantités citées dans les étapes : recette pour ${recette.portions}.)`);
  (recette.etapes ?? []).forEach((etape, index) => lignes.push(`${index + 1}. ${etape}`));

  if (recette.source?.url) lignes.push("", recette.source.url);
  lignes.push("", "Partagé depuis CuiCui Cooking 🐦");
  return lignes.join("\n");
}
