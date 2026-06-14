/* Données simulées pour l'IHM « Règles métier » (arbre de décision). Tout est factice. */

/* Contrôles disponibles (contexte). */
const CTRL_REGLES = [
  { code: "CTRL-002", libelle: "Cadrage soldes Matisse / eMatch", perimetre: "CIB" },
  { code: "CTRL-012", libelle: "Complétude des écritures", perimetre: "CIB" },
  { code: "CTRL-018", libelle: "Cohérence devise / book", perimetre: "CIB" },
];

/* Champs disponibles (issus des jeux de données chargés). */
const CHAMPS = [
  { nom: "ecart_absolu", type: "nombre", source: "cadrage_002" },
  { nom: "ecart", type: "nombre", source: "cadrage_002" },
  { nom: "solde_matisse", type: "nombre", source: "cadrage_002" },
  { nom: "solde_ematch", type: "nombre", source: "cadrage_002" },
  { nom: "taux_cadrage", type: "nombre", source: "synthese_002" },
  { nom: "nb_comptes_ecart", type: "nombre", source: "synthese_002" },
  { nom: "statut_ligne", type: "texte", source: "cadrage_002" },
  { nom: "compte", type: "texte", source: "cadrage_002" },
  { nom: "seuil_alerte", type: "nombre", source: "seuils" },
  { nom: "seuil_blocage", type: "nombre", source: "seuils" },
];

const OPERATEURS = ["=", "≠", "<", "≤", ">", "≥", "entre", "dans", "est vide", "non vide"];

/* Statuts terminaux (feuilles). */
const STATUTS = {
  OK: { label: "OK", court: "OK", mark: "✓", color: "#1a7f4b", bg: "#e3f4ea" },
  RESERVE: { label: "OK avec réserve", court: "Réserve", mark: "⚠", color: "#b8860b", bg: "#fff4e0" },
  KO: { label: "KO", court: "KO", mark: "✗", color: "#c0392b", bg: "#fbe6e3" },
};
const ORDRE_STATUT = ["OK", "RESERVE", "KO"];

/* Catalogue d'actions associables à une feuille. */
const CATALOGUE_ACTIONS = [
  { type: "word", label: "Rapport Word", tag: "DOCX", groupe: "Rapports", cible: "Modèle", ph: "modele_cadrage.docx" },
  { type: "pptx", label: "Présentation", tag: "PPTX", groupe: "Rapports", cible: "Modèle", ph: "comite_lod1.pptx" },
  { type: "cadrage", label: "Export tableau de cadrage", tag: "XLSX", groupe: "Rapports", cible: "Format", ph: "xlsx" },
  { type: "blackline", label: "Publier sur BlackLine", tag: "BL", groupe: "Publications", cible: "Tâche", ph: "Rapprochement 002" },
  { type: "kure", label: "Publier sur Kure", tag: "KURE", groupe: "Publications", cible: "Espace", ph: "CIB / LoD1" },
  { type: "sun", label: "Créer un ticket SUN", tag: "SUN", groupe: "Tickets", cible: "File", ph: "FDI-DATR" },
  { type: "notifier", label: "Notifier (e-mail / Teams)", tag: "@", groupe: "Notifications", cible: "Destinataire", ph: "equipe-lod1@…" },
];
const ACTION_PAR_TYPE = Object.fromEntries(CATALOGUE_ACTIONS.map((a) => [a.type, a]));

/* Arbre de décision initial (exemple Cadrage 002, avec un niveau imbriqué). */
function arbreInitial() {
  let n = 0;
  const id = () => "n" + ++n;
  return {
    id: id(),
    cond: null, // racine
    children: [
      {
        id: id(), cond: { col: "ecart_absolu", op: "=", val: "0" }, children: [],
        verdict: { statut: "OK", actions: [
          { id: id(), type: "word", cible: "modele_cadrage.docx" },
          { id: id(), type: "blackline", cible: "Rapprochement 002" },
        ] },
      },
      {
        id: id(), cond: { col: "ecart_absolu", op: "≤", val: "seuil_alerte" }, children: [],
        verdict: { statut: "RESERVE", actions: [
          { id: id(), type: "word", cible: "modele_cadrage.docx" },
          { id: id(), type: "sun", cible: "FDI-DATR" },
        ] },
      },
      {
        id: id(), cond: "else",
        verdict: null,
        children: [
          {
            id: id(), cond: { col: "compte", op: "dans", val: "comptes_sensibles" }, children: [],
            verdict: { statut: "KO", actions: [
              { id: id(), type: "notifier", cible: "equipe-lod1@finsaight" },
              { id: id(), type: "kure", cible: "CIB / LoD1" },
            ] },
          },
          {
            id: id(), cond: "else", children: [],
            verdict: { statut: "RESERVE", actions: [
              { id: id(), type: "word", cible: "modele_cadrage.docx" },
            ] },
          },
        ],
      },
    ],
  };
}
