// Tests de la mise en forme des recettes (js/recette.js).
// Ouvrir tests/test-recette.html avec le serveur local.

import {
  ajusterIngredient, classerRecettes, formaterDuree, formaterIngredient, formaterInfos, formaterModification,
  formaterSource, grouperIngredients, ingredientsPour, lireStatut, majuscule, modifier, partiesIngredient, recetteEnTexte,
  texteAlternatives, trierParPage,
} from "../js/recette.js";

function egal(obtenu, attendu) {
  if (obtenu !== attendu) throw new Error(`obtenu « ${obtenu} », attendu « ${attendu} »`);
}

const ingredient = (quantite, unite, nom, precision = null, groupe = null) => ({ quantite, unite, nom, precision, groupe });
const entree = (id, champs) => ({ id, recette: { id, nom: id, ...champs } });
const noms = (groupe) => groupe.entrees.map((e) => e.recette.nom).join(",");

const exemple = {
  id: "recette-test-chef-test",
  nom: "Recette test",
  chef: "Chef Test",
  source: { type: "livre", titre: "Livre test", url: null, page: 12 },
  portions: 6,
  tempsPreparation: 20,
  tempsCuisson: 80,
  tempsRepos: null,
  ingredients: [
    ingredient(10, "g", "beurre"),
    ingredient(5, "gousse", "ail"),
    ingredient(null, null, "gros sel"),
  ],
  etapes: ["Première étape.", "Deuxième étape."],
  notes: "Note privée à ne pas partager",
};

const tests = {
  "Alternatives : liste lisible, avec ou sans quantité"() {
    const brocciu = { ...ingredient(500, "g", "brocciu", "bien frais"), alternatives: [
      { nom: "ricotta", precision: "bonne" }, { nom: "sérac" }, { nom: "brousse", precision: "fermière" }] };
    egal(texteAlternatives(brocciu), "ou ricotta (bonne), sérac ou brousse (fermière)");
    egal(texteAlternatives({ ...ingredient(1, null, "gousse de vanille"), alternatives: [ingredient(1, "c. à café", "reine-des-prés", "séchée")] }),
      "ou 1 c. à café de reine-des-prés (séchée)");
    egal(texteAlternatives(ingredient(10, "g", "beurre")), null);
    egal(texteAlternatives({ ...ingredient(10, "g", "beurre"), alternatives: [{ nom: " " }] }), null);
  },

  "Alternatives : quantités recalculées avec les portions, ligne dans le partage"() {
    const recette = { ...exemple, portions: 4, ingredients: [
      { ...ingredient(200, "g", "parmesan"), alternatives: [ingredient(300, "g", "thon", "en conserve"), { nom: "pecorino" }] }] };
    egal(texteAlternatives(ingredientsPour(recette, 2)[0]), "ou 150 g de thon (en conserve) ou pecorino");
    const texte = recetteEnTexte(recette);
    if (!texte.includes("• 200 g de parmesan\n   ou 300 g de thon (en conserve) ou pecorino")) throw new Error(texte);
  },

  "Statut : les cinq valeurs, « Pas testée » par défaut"() {
    for (const valeur of ["pas-testee", "a-essayer", "favorite", "bonne", "pas-pour-moi"]) egal(lireStatut({ statut: valeur }), valeur);
    egal(lireStatut({}), "pas-testee");
  },

  "Statut : anciennes valeurs (déjà cuisinée → Bonne, à ne pas refaire → Pas pour moi)"() {
    egal(lireStatut({ statut: "cuisinee" }), "bonne");
    egal(lireStatut({ statut: "a-eviter" }), "pas-pour-moi");
  },

  "Statut : ancien format favori / aEssayer"() {
    egal(lireStatut({ favori: false, aEssayer: true }), "pas-testee");
    egal(lireStatut({ favori: false, aEssayer: false }), "bonne");
    egal(lireStatut({ favori: true, aEssayer: false }), "favorite");
    egal(lireStatut({ statut: "inconnu", favori: true }), "favorite");
  },

  "Historique : changer de statut ajoute une ligne et supprime l'ancien format"() {
    const date = new Date("2026-10-27T09:12:00.000Z");
    const nouvelle = modifier({ id: "a", nom: "A", favori: false, aEssayer: true }, "statut", "favorite", date);
    egal(JSON.stringify(nouvelle), JSON.stringify({
      id: "a", nom: "A", statut: "favorite",
      historique: [{ date: "2026-10-27T09:12:00.000Z", champ: "statut", avant: "pas-testee", apres: "favorite" }],
    }));
  },

  "Historique : aucune ligne si la valeur ne change pas"() {
    const recette = { id: "a", statut: "favorite", notes: "Bon" };
    egal(modifier(recette, "statut", "favorite"), recette);
    egal(modifier(recette, "notes", "Bon"), recette);
  },

  "Historique : notes ajoutées, modifiées, puis retour en arrière"() {
    let recette = { id: "a", statut: "a-essayer" };
    recette = modifier(recette, "notes", "Moins de sucre");
    recette = modifier(recette, "notes", "Moins de sucre, plus de beurre");
    const ligne = recette.historique[1];
    egal(ligne.avant, "Moins de sucre");
    recette = modifier(recette, ligne.champ, ligne.avant); // bouton « Revenir »
    egal(recette.notes, "Moins de sucre");
    egal(recette.historique.length, 3);
  },

  "Historique : textes affichés"() {
    egal(formaterModification({ champ: "statut", avant: "favorite", apres: "a-essayer" }), "Statut : Favorite → À essayer");
    egal(formaterModification({ champ: "statut", avant: "a-eviter", apres: "favorite" }), "Statut : Pas pour moi → Favorite");
    egal(formaterModification({ champ: "statut", avant: "cuisinee", apres: "pas-testee" }), "Statut : Bonne → Pas testée");
    egal(formaterModification({ champ: "notes", avant: "", apres: "Moins de sucre" }), "Notes ajoutées : « Moins de sucre »");
    egal(formaterModification({ champ: "notes", avant: "Moins de sucre", apres: "" }), "Notes supprimées (c'était : « Moins de sucre »)");
    egal(formaterModification({ champ: "notes", avant: "A", apres: "B" }), "Notes modifiées (avant : « A »)");
  },

  "Majuscule à l'affichage"() {
    egal(majuscule("française"), "Française");
    egal(majuscule("éte"), "Éte");
    egal(majuscule(""), "");
  },

  "Durées"() {
    egal(formaterDuree(20), "20 min");
    egal(formaterDuree(80), "1 h 20");
    egal(formaterDuree(65), "1 h 05");
    egal(formaterDuree(120), "2 h");
    egal(formaterDuree(null), null);
    egal(formaterDuree(0), null);
  },

  "Ingrédient avec unité (de / d')"() {
    egal(formaterIngredient(ingredient(10, "g", "beurre")), "10 g de beurre");
    egal(formaterIngredient(ingredient(40, "cl", "crème liquide")), "40 cl de crème liquide");
    egal(formaterIngredient(ingredient(1, "pincée", "huile")), "1 pincée d'huile");
  },

  "Nombres décimaux à la française"() {
    egal(formaterIngredient(ingredient(1.2, "kg", "pomme de terre")), "1,2 kg de pomme de terre");
    egal(formaterIngredient(ingredient(0.5, "l", "lait")), "0,5 l de lait");
  },

  "Unités et noms accordés au pluriel"() {
    egal(formaterIngredient(ingredient(5, "gousse", "ail")), "5 gousses d'ail");
    egal(formaterIngredient(ingredient(1, "gousse", "ail")), "1 gousse d'ail");
    egal(formaterIngredient(ingredient(2, null, "œuf")), "2 œufs");
    egal(formaterIngredient(ingredient(4, null, "jaune d'œuf")), "4 jaunes d'œuf");
    egal(formaterIngredient(ingredient(3, null, "noix")), "3 noix");
    egal(formaterIngredient(ingredient(2, "c. à soupe", "huile")), "2 c. à soupe d'huile");
  },

  "Pluriels en x et h aspiré"() {
    egal(formaterIngredient(ingredient(6, null, "poireau")), "6 poireaux");
    egal(formaterIngredient(ingredient(4, null, "pruneau")), "4 pruneaux");
    egal(formaterIngredient(ingredient(2, null, "chou vert")), "2 choux verts");
    egal(formaterIngredient(ingredient(3, null, "clou de girofle")), "3 clous de girofle");
    egal(formaterIngredient(ingredient(2, null, "bleu")), "2 bleus");
    egal(formaterIngredient(ingredient(200, "g", "haricot vert")), "200 g de haricot vert");
    egal(formaterIngredient(ingredient(1, "boîte", "hareng")), "1 boîte de hareng");
    egal(formaterIngredient(ingredient(1, "c. à café", "harissa")), "1 c. à café de harissa");
    egal(formaterIngredient(ingredient(2, "c. à soupe", "huile d'olive")), "2 c. à soupe d'huile d'olive");
    egal(formaterIngredient(ingredient(2, "c. à soupe", "herbes de Provence")), "2 c. à soupe d'herbes de Provence");
  },

  "Ingrédient sans quantité et précision"() {
    egal(formaterIngredient(ingredient(null, null, "gros sel")), "Gros sel");
    egal(formaterIngredient(ingredient(2, "brin", "thym", "frais")), "2 brins de thym (frais)");
  },

  "Ingrédient en deux colonnes : quantité, puis nom et précision"() {
    const texte = (parties) => `${parties.quantite}|${parties.nom}|${parties.precision}`;
    egal(texte(partiesIngredient(ingredient(4, null, "carotte"))), "4|carottes|null");
    egal(texte(partiesIngredient(ingredient(5, "gousse", "ail"))), "5 gousses|ail|null");
    egal(texte(partiesIngredient(ingredient(1.5, "kg", "paleron de bœuf"))), "1,5 kg|paleron de bœuf|null");
    egal(texte(partiesIngredient(ingredient(1, null, "poireau", "le blanc"))), "1|poireau|le blanc");
    egal(texte(partiesIngredient(ingredient(null, null, "sel"))), "|Sel|null");
    egal(texte(partiesIngredient({ ...ingredient(2, null, "œuf"), approximatif: true })), "≈ 2|œufs|null");
  },

  "Colonne des quantités : cuillères abrégées, moitiés et quarts en fraction (sauf g, kg, ml, cl, l)"() {
    const quantite = (...valeurs) => partiesIngredient(ingredient(...valeurs)).quantite;
    egal(quantite(1, "c. à soupe", "vinaigre"), "1 c. à s.");
    egal(quantite(3, "c. à soupe", "raisin sec"), "3 c. à s.");
    egal(quantite(0.5, "c. à café", "coriandre"), "½ c. à c.");
    egal(quantite(1.5, "botte", "persil"), "1 ½ bottes");
    egal(quantite(0.25, null, "chou"), "¼");
    egal(quantite(0.5, null, "vin blanc"), "½");
    egal(quantite(1.5, "kg", "bœuf"), "1,5 kg");
    egal(quantite(0.5, "l", "lait"), "0,5 l");
    egal(quantite(0.2, null, "citron"), "0,2");
    // Le texte complet (partage) garde les unités en entier.
    egal(formaterIngredient(ingredient(0.5, "c. à café", "coriandre")), "0,5 c. à café de coriandre");
  },

  "Source et informations"() {
    egal(formaterSource(exemple), "Chef Test · Livre test, p. 12");
    egal(formaterSource({ chef: null, source: { titre: "Marmiton" } }), "Marmiton");
    egal(formaterInfos(exemple), "Pour 6 personnes · Préparation 20 min · Cuisson 1 h 20");
  },

  "Ingrédients regroupés par sous-partie, dans l'ordre"() {
    const groupes = grouperIngredients([
      ingredient(200, "g", "farine", null, "Pâte"),
      ingredient(3, null, "pomme", null, "Garniture"),
      ingredient(100, "g", "beurre", null, "Pâte"),
    ]);
    egal(groupes.map((g) => `${g.nom}:${g.ingredients.length}`).join(" "), "Pâte:2 Garniture:1");
  },

  "Texte partagé complet, sans les notes personnelles"() {
    const texte = recetteEnTexte(exemple);
    const attendu = [
      "🍽️ Recette test",
      "",
      "Chef Test",
      "Livre test, p. 12",
      "",
      "Pour 6 personnes",
      "Préparation : 20 min",
      "Cuisson : 1 h 20",
      "",
      "INGRÉDIENTS",
      "• 10 g de beurre",
      "• 5 gousses d'ail",
      "• Gros sel",
      "",
      "PRÉPARATION",
      "1. Première étape.",
      "2. Deuxième étape.",
      "",
      "Partagé depuis CuiCui Cooking 🐦",
    ].join("\n");
    egal(texte, attendu);
  },

  "Texte partagé : sans chef ni temps, pas de lignes vides en trop"() {
    const texte = recetteEnTexte({ nom: "Soupe", source: { titre: "Marmiton" }, tempsRepos: 30, ingredients: [], etapes: [] });
    egal(texte.split("\n").slice(0, 5).join("|"), "🍽️ Soupe||Marmiton||Repos : 30 min");
  },

  "Texte partagé : lien de la source web inclus"() {
    const texte = recetteEnTexte({ nom: "Crêpes", source: { type: "site", titre: "Marmiton", url: "https://www.marmiton.org/crepes" }, ingredients: [], etapes: [] });
    if (!texte.includes("https://www.marmiton.org/crepes")) throw new Error("lien absent");
  },

  "Classer par nom : un seul groupe, trié par nom"() {
    const groupes = classerRecettes([entree("b", { nom: "Œufs" }), entree("a", { nom: "Crêpes" }), entree("c", { nom: "abricot" })], "nom");
    egal(groupes.length, 1);
    egal(noms(groupes[0]), "abricot,Crêpes,Œufs");
  },

  "Classer par catégorie : ordre du repas, sans catégorie à la fin"() {
    const groupes = classerRecettes([
      entree("d", { categorie: "dessert" }), entree("p", { categorie: "plat" }),
      entree("x", {}), entree("e", { categorie: "entree" }),
    ], "categorie");
    egal(groupes.map((g) => g.titre).join(","), "Entrée,Plat,Dessert,Sans catégorie");
    egal(groupes.at(-1).cle, null);
  },

  "Classer par cuisine : majuscules et espaces ignorés, titres en majuscule"() {
    const groupes = classerRecettes([
      entree("a", { cuisine: "italienne" }), entree("b", { cuisine: " Italienne " }),
      entree("c", { cuisine: "française" }), entree("d", { cuisine: "" }),
    ], "cuisine");
    egal(groupes.map((g) => `${g.titre}:${g.entrees.length}`).join(","), "Française:1,Italienne:2,Cuisine non précisée:1");
  },

  "Classer par chef : par ordre alphabétique"() {
    const groupes = classerRecettes([entree("a", { chef: "Paul Bocuse" }), entree("b", { chef: "Cyril Lignac" }), entree("c", {})], "chef");
    egal(groupes.map((g) => g.titre).join(","), "Cyril Lignac,Paul Bocuse,Sans chef");
  },

  "Classer par statut : À essayer, Favorite, Bonne, Pas testée, Pas pour moi (anciens formats compris)"() {
    const groupes = classerRecettes([
      entree("a", { statut: "favorite" }), entree("b", { favori: true }), entree("c", {}), entree("d", { statut: "cuisinee" }),
      entree("e", { statut: "a-eviter" }), entree("f", { statut: "a-essayer" }),
    ], "statut");
    egal(groupes.map((g) => `${g.titre}:${g.entrees.length}`).join(","), "À essayer:1,Favorite:2,Bonne:1,Pas testée:1,Pas pour moi:1");
  },

  "Classer par livre : titre de la fiche du livre, sinon celui de la recette"() {
    const groupes = classerRecettes([
      entree("a", { source: { titre: "Titre dans la recette", livre: "mentor" } }),
      entree("b", { source: { titre: "Autre livre", livre: "autre" } }),
      entree("c", { source: { type: "site", titre: "Marmiton" } }),
    ], "livre", [{ id: "mentor", titre: "Méthode Mentor" }]);
    egal(groupes.map((g) => `${g.cle}:${g.titre}`).join(","), "autre:Autre livre,mentor:Méthode Mentor,null:Le carnet de CuiCui");
  },

  "Pluriel : le nom et ses adjectifs s'accordent, pas le complément"() {
    const pluriels = [
      ["piment vert doux", "2 piments verts doux"],
      ["oignon grelot rouge", "2 oignons grelots rouges"],
      ["pomme verte", "2 pommes vertes"],
      ["jaune d'œuf", "2 jaunes d'œuf"],
      ["filet de hareng fumé", "2 filets de hareng fumé"],
      ["os à moelle", "2 os à moelle"],
      ["pomme de terre", "2 pommes de terre"],
      ["saucisse de Morteau", "2 saucisses de Morteau"],
      ["pomme golden", "2 pommes golden"],
      ["pomme granny-smith", "2 pommes granny-smith"],
    ];
    for (const [nom, attendu] of pluriels) egal(formaterIngredient(ingredient(2, null, nom)), attendu);
    egal(formaterIngredient(ingredient(1, null, "piment vert doux")), "1 piment vert doux");
  },

  "Portions : gratin dauphinois de 6 à 4 personnes"() {
    const gratin = {
      portions: 6,
      ingredients: [ingredient(1.2, "kg", "pomme de terre"), ingredient(40, "cl", "lait"), ingredient(5, "gousse", "ail"),
        ingredient(10, "g", "beurre"), ingredient(2, "brin", "thym", "frais, en branches"), ingredient(null, null, "gros sel")],
    };
    egal(ingredientsPour(gratin, 4).map(formaterIngredient).join(" | "),
      "800 g de pomme de terre | 27 cl de lait | 3,5 gousses d'ail | 6,5 g de beurre | ≈ 1,5 brins de thym (frais, en branches) | Gros sel");
  },

  "Portions : même nombre → quantités inchangées, sans arrondi"() {
    const recette = { portions: 6, ingredients: [ingredient(12.5, "cl", "lait"), ingredient(0.5, null, "citron vert")] };
    egal(ingredientsPour(recette, 6), recette.ingredients);
    egal(ingredientsPour({ portions: null, ingredients: recette.ingredients }, 3), recette.ingredients);
  },

  "Portions : œufs et jaunes toujours entiers, au moins 1, avec ≈ si l'arrondi est net"() {
    egal(formaterIngredient(ajusterIngredient(ingredient(3, null, "œuf"), 0.5)), "≈ 2 œufs");
    egal(formaterIngredient(ajusterIngredient(ingredient(1, null, "jaune d'œuf"), 0.25)), "≈ 1 jaune d'œuf");
    egal(formaterIngredient(ajusterIngredient(ingredient(8, null, "jaune d'œuf"), 1.44)), "12 jaunes d'œuf");
  },

  "Portions : cuillères et pincées au ½ près, au moins ½"() {
    egal(formaterIngredient(ajusterIngredient(ingredient(4, "pincée", "sel"), 4 / 6)), "2,5 pincées de sel");
    egal(formaterIngredient(ajusterIngredient(ingredient(1, "c. à soupe", "huile d'olive"), 0.25)), "≈ 0,5 c. à soupe d'huile d'olive");
  },

  "Portions : passage aux kg et aux litres, retour aux grammes et aux cl"() {
    egal(formaterIngredient(ajusterIngredient(ingredient(800, "g", "farine"), 2)), "1,6 kg de farine");
    egal(formaterIngredient(ajusterIngredient(ingredient(70, "cl", "lait"), 1.44)), "1 l de lait");
    egal(formaterIngredient(ajusterIngredient(ingredient(1.5, "kg", "macreuse"), 0.5)), "750 g de macreuse");
    egal(formaterIngredient(ajusterIngredient(ingredient(1.75, "l", "eau"), 0.5)), "88 cl d'eau");
    egal(formaterIngredient(ajusterIngredient(ingredient(250, "g", "farine"), 1 / 3)), "83 g de farine");
  },

  "Portions : précision chiffrée signalée comme valant pour la recette d'origine"() {
    const recette = { portions: 6, ingredients: [ingredient(260, "g", "jaune d'œuf", "environ 13 jaunes"), ingredient(100, "g", "beurre", "mou")] };
    egal(ingredientsPour(recette, 3).map(formaterIngredient).join(" | "),
      "130 g de jaune d'œuf (environ 13 jaunes, recette pour 6) | 50 g de beurre (mou)");
  },

  "Texte partagé : quantités ajustées et nombre de personnes d'origine"() {
    const texte = recetteEnTexte({ ...exemple, portions: 6 }, 3);
    if (!texte.includes("Pour 3 personnes (recette d'origine : 6)")) throw new Error(texte);
    if (!texte.includes("• 5 g de beurre")) throw new Error(texte);
    if (!texte.includes("recette pour 6.)")) throw new Error("l'avertissement sur les étapes manque");
    if (recetteEnTexte(exemple).includes("recette d'origine")) throw new Error("sans ajustement, pas de mention");
  },

  "Recettes d'un livre : ordre des pages, sans page à la fin"() {
    const triees = trierParPage([
      entree("c", { source: { page: 268 } }), entree("x", { source: {} }), entree("a", { source: { page: 54 } }),
    ]);
    egal(triees.map((e) => e.id).join(","), "a,c,x");
  },
};

const lignes = [];
let echecs = 0;
for (const [nom, test] of Object.entries(tests)) {
  try {
    await test();
    lignes.push(`✅ ${nom}`);
  } catch (erreur) {
    echecs++;
    lignes.push(`❌ ${nom}\n   → ${erreur.message}`);
  }
}
lignes.push("", echecs ? `${echecs} test(s) en échec sur ${Object.keys(tests).length}.` : `Tous les tests passent (${Object.keys(tests).length}).`);
document.getElementById("resultats").textContent = lignes.join("\n");
window.resultatsTests = { echecs, total: Object.keys(tests).length, lignes };
