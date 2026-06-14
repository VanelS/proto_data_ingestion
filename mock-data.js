/* Données simulées pour l'IHM « Charger des données » — domaine contrôles LoD1 CIB
   (univers Matisse / eMatch). Tout est factice et statique. */

/* --------------------------------------------------------------------- */
/*  Classeur Excel : JV3_Matisse_2026-05.xlsx                            */
/*  Chaque feuille = tableau de lignes (ligne 1 = 1re ligne du tableur). */
/* --------------------------------------------------------------------- */

const COMPTES = [
  ["3010000", "Titres de transaction", "EUR"],
  ["3741100", "Dérivés de taux — actif", "EUR"],
  ["3741200", "Dérivés de change — actif", "USD"],
  ["4011000", "Contreparties — appels de marge", "EUR"],
  ["4670000", "Comptes de régularisation", "EUR"],
  ["5118000", "Effets à l'encaissement", "GBP"],
  ["6611000", "Charges d'intérêts", "EUR"],
  ["7021000", "Produit net bancaire — trading", "EUR"],
  ["7681000", "Produits financiers divers", "USD"],
  ["3741300", "Dérivés actions — actif", "EUR"],
];
const BOOKS = ["MAT-RATES", "MAT-FX", "MAT-EQ", "EMATCH-01"];
const LIBELLES = [
  "Valorisation MTM quotidienne",
  "Appel de marge initial",
  "Coupon couru — swap de taux",
  "Réévaluation position FX",
  "Cession titre — dénouement",
  "Commission de structuration",
  "Ajustement CVA/DVA",
  "Intérêts courus non échus",
];

function genJV() {
  const rows = [];
  rows.push(["Journal des écritures — Matisse", "", "", "", "", "", "", ""]);
  rows.push(["Période : Mai 2026", "Périmètre : CIB", "", "", "", "Export : 03/06/2026 06:12", "", ""]);
  rows.push(["", "", "", "", "", "", "", ""]);
  rows.push(["Date", "Pièce", "Compte", "Intitulé", "Book", "Devise", "Débit", "Crédit"]);
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 38; i++) {
    const c = COMPTES[Math.floor(rnd() * COMPTES.length)];
    const day = String(2 + Math.floor(rnd() * 27)).padStart(2, "0");
    const piece = "JV" + (240500 + i);
    const montant = (rnd() * 4_800_000 + 12_000);
    const debit = rnd() > 0.5;
    rows.push([
      `2026-05-${day}`,
      piece,
      c[0],
      LIBELLES[Math.floor(rnd() * LIBELLES.length)],
      BOOKS[Math.floor(rnd() * BOOKS.length)],
      c[2],
      debit ? montant : "",
      debit ? "" : montant,
    ]);
  }
  return rows;
}

/* Feuille « Cadrage » : DEUX plages distinctes — rapprochement + synthèse à droite. */
function genCadrage() {
  const recon = [
    ["3010000", "Titres de transaction", 18432900.5, 18432900.5, 0, "OK"],
    ["3741100", "Dérivés de taux — actif", 7720500.0, 7719980.0, 520.0, "Écart"],
    ["3741200", "Dérivés de change — actif", 4459120.3, 4459120.3, 0, "OK"],
    ["3741300", "Dérivés actions — actif", 2210775.0, 2210775.0, 0, "OK"],
    ["4011000", "Contreparties — appels de marge", 990430.0, 988900.0, 1530.0, "Écart"],
    ["4670000", "Comptes de régularisation", 145220.0, 145220.0, 0, "OK"],
    ["5118000", "Effets à l'encaissement", 60840.0, 60840.0, 0, "OK"],
    ["6611000", "Charges d'intérêts", 1208300.0, 1208300.0, 0, "OK"],
    ["7021000", "Produit net bancaire", 9043110.0, 9043110.0, 0, "OK"],
    ["7681000", "Produits financiers divers", 332905.0, 331200.0, 1705.0, "Écart"],
  ];
  const nCols = 10;
  const rows = [];
  const blank = () => Array(nCols).fill("");
  let r0 = blank(); r0[0] = "Cadrage Matisse / eMatch — Mai 2026"; rows.push(r0);
  rows.push(blank());
  // En-têtes : tableau de rapprochement (A3:F3) + synthèse (H3:J3)
  let h = blank();
  h[0] = "Compte"; h[1] = "Intitulé"; h[2] = "Solde Matisse"; h[3] = "Solde eMatch"; h[4] = "Écart"; h[5] = "Statut";
  h[7] = "Indicateur"; h[8] = "Valeur"; h[9] = "Seuil";
  rows.push(h);
  const synth = [
    ["Total écart (EUR)", 3755.0, 5000.0],
    ["Comptes en écart", 3, 0],
    ["Taux de cadrage", "99,4 %", "99,0 %"],
    ["Lignes contrôlées", 10, ""],
    ["Statut global", "À revoir", ""],
  ];
  for (let i = 0; i < recon.length; i++) {
    const row = blank();
    const rec = recon[i];
    for (let c = 0; c < 6; c++) row[c] = rec[c];
    if (synth[i]) { row[7] = synth[i][0]; row[8] = synth[i][1]; row[9] = synth[i][2]; }
    rows.push(row);
  }
  return rows;
}

function genSeuils() {
  return [
    ["Paramètres de contrôle — seuils", "", "", ""],
    ["", "", "", ""],
    ["Contrôle", "Libellé", "Seuil alerte", "Seuil blocage"],
    ["CTRL-002", "Cadrage soldes Matisse/eMatch", 5000, 25000],
    ["CTRL-012", "Complétude des écritures", 0.99, 0.95],
    ["CTRL-018", "Cohérence devise / book", 0, 3],
    ["CTRL-024", "Appels de marge non rapprochés", 1000, 10000],
  ];
}

function genComptesSheet() {
  const rows = [["Référentiel comptes", "", "", ""], ["", "", "", ""], ["Numéro", "Intitulé", "Devise pivot", "Classe"]];
  for (const c of COMPTES) rows.push([c[0], c[1], c[2], c[0][0]]);
  return rows;
}

const WORKBOOK = {
  fichier: "JV3_Matisse_2026-05.xlsx",
  taille: "284 Ko",
  feuilles: [
    { nom: "JV", rows: genJV() },
    { nom: "Cadrage", rows: genCadrage() },
    { nom: "Seuils", rows: genSeuils() },
    { nom: "Comptes", rows: genComptesSheet() },
  ],
};

/* Plages auto-détectées par feuille (bouton « Détecter »). */
const DETECTION = {
  JV: "A4:H42",
  Cadrage: "A3:F13",
  Seuils: "A3:D7",
  Comptes: "A3:D13",
};

/* --------------------------------------------------------------------- */
/*  Base SQLite : matisse_referentiel.sqlite                             */
/* --------------------------------------------------------------------- */

const DB = {
  fichier: "matisse_referentiel.sqlite",
  taille: "1,9 Mo",
  tables: [
    {
      nom: "ecritures",
      cols: [
        ["id", "INTEGER", "pk"], ["date_compta", "DATE"], ["piece", "TEXT"],
        ["compte", "TEXT"], ["libelle", "TEXT"], ["book", "TEXT"],
        ["devise", "TEXT"], ["debit", "REAL"], ["credit", "REAL"], ["perimetre", "TEXT"],
      ],
      lignes: 48213,
    },
    {
      nom: "comptes",
      cols: [["numero", "TEXT", "pk"], ["intitule", "TEXT"], ["classe", "TEXT"], ["devise_pivot", "TEXT"]],
      lignes: 312,
    },
    {
      nom: "books",
      cols: [["code", "TEXT", "pk"], ["libelle", "TEXT"], ["entite", "TEXT"], ["desk", "TEXT"]],
      lignes: 24,
    },
    {
      nom: "perimetres",
      cols: [["code", "TEXT", "pk"], ["libelle", "TEXT"]],
      lignes: 6,
    },
    {
      nom: "seuils_controle",
      cols: [["controle", "TEXT", "pk"], ["libelle", "TEXT"], ["seuil_alerte", "REAL"], ["seuil_blocage", "REAL"]],
      lignes: 18,
    },
  ],
};

const SQL_DEFAUT = `SELECT  e.compte,
        c.intitule,
        SUM(e.debit)  AS total_debit,
        SUM(e.credit) AS total_credit,
        SUM(e.debit) - SUM(e.credit) AS solde
FROM    ecritures e
JOIN    comptes  c ON c.numero = e.compte
WHERE   e.perimetre = 'CIB'
  AND   e.date_compta BETWEEN '2026-05-01' AND '2026-05-31'
GROUP BY e.compte, c.intitule
ORDER BY ABS(solde) DESC;`;

/* Résultat simulé de la requête (renvoyé par « Exécuter »). */
const SQL_RESULTAT = {
  colonnes: [
    { nom: "compte", type: "TEXT" },
    { nom: "intitule", type: "TEXT" },
    { nom: "total_debit", type: "REAL" },
    { nom: "total_credit", type: "REAL" },
    { nom: "solde", type: "REAL" },
  ],
  lignes: [
    ["3010000", "Titres de transaction", 24180900.5, 5748000.0, 18432900.5],
    ["7021000", "Produit net bancaire — trading", 1320440.0, 10363550.0, -9043110.0],
    ["3741100", "Dérivés de taux — actif", 9012300.0, 1291800.0, 7720500.0],
    ["3741200", "Dérivés de change — actif", 5102440.3, 643320.0, 4459120.3],
    ["3741300", "Dérivés actions — actif", 2710775.0, 500000.0, 2210775.0],
    ["6611000", "Charges d'intérêts", 1208300.0, 0.0, 1208300.0],
    ["4011000", "Contreparties — appels de marge", 1502430.0, 512000.0, 990430.0],
    ["7681000", "Produits financiers divers", 41205.0, 374110.0, -332905.0],
    ["4670000", "Comptes de régularisation", 290220.0, 145000.0, 145220.0],
    ["5118000", "Effets à l'encaissement", 60840.0, 0.0, 60840.0],
  ],
  duree_ms: 38,
};
