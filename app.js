/* IHM « Charger des données » — logique de prototype (vanille, données simulées). */
(function () {
  "use strict";

  /* ------------------------------- État -------------------------------- */
  const state = {
    source: "excel",       // 'excel' | 'db'
    sheet: WORKBOOK.feuilles[0].nom,
    selection: null,        // {r1,c1,r2,c2} 0-based, ou null
    datasets: [],           // jeux de données chargés
    editingId: null,        // id en cours d'édition (sinon null)
    pending: null,          // contexte de configuration courant
  };
  let dragging = false, dragStart = null, seq = 1;

  const PALETTE = [
    { line: "#1c5d8c", fill: "rgba(28,93,140,.12)" },
    { line: "#0f8a7e", fill: "rgba(15,138,126,.12)" },
    { line: "#b8860b", fill: "rgba(184,134,11,.15)" },
    { line: "#6d5bbf", fill: "rgba(109,91,191,.13)" },
    { line: "#9c5b2e", fill: "rgba(156,91,46,.13)" },
  ];

  /* ----------------------------- Utilitaires --------------------------- */
  const $ = (s) => document.querySelector(s);
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const isNum = (v) => typeof v === "number" && isFinite(v);
  const fmt = (v) => (v === "" || v == null) ? "" : isNum(v) ? v.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : String(v);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function slug(s) {
    return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "col";
  }
  function colLetter(i) { let n = i, s = ""; do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0); return s; }
  function colIndex(L) { let n = 0; for (const ch of L.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; }
  function parseRange(str) {
    const m = /^\s*([A-Za-z]+)(\d+)\s*:\s*([A-Za-z]+)(\d+)\s*$/.exec(str || "");
    if (!m) return null;
    const c1 = colIndex(m[1]), c2 = colIndex(m[3]), r1 = +m[2] - 1, r2 = +m[4] - 1;
    return { r1: Math.min(r1, r2), c1: Math.min(c1, c2), r2: Math.max(r1, r2), c2: Math.max(c1, c2) };
  }
  const fmtRange = (s) => s ? `${colLetter(s.c1)}${s.r1 + 1}:${colLetter(s.c2)}${s.r2 + 1}` : "";
  const sheetOf = (n) => WORKBOOK.feuilles.find((f) => f.nom === n);
  const nbCols = (rows) => rows.reduce((m, r) => Math.max(m, r.length), 0);

  let toastT;
  function toast(msg, ok) {
    const t = $("#toast");
    t.className = "toast" + (ok ? " ok" : "");
    t.textContent = msg;
    requestAnimationFrame(() => t.classList.add("visible"));
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("visible"), 2600);
  }

  /* ======================= Bascule de source ========================== */
  function setSource(src) {
    state.source = src;
    document.querySelectorAll(".source-tuile").forEach((b) => b.classList.toggle("actif", b.dataset.src === src));
    $("#excel-builder").hidden = src !== "excel";
    $("#db-builder").hidden = src !== "db";
  }

  /* ====================== Constructeur Excel ========================== */
  function renderExcelFichier() {
    $("#excel-fichier").innerHTML =
      `<span class="ico">XLSX</span>
       <span class="nom">${WORKBOOK.fichier}</span>
       <span class="meta">· ${WORKBOOK.taille} · ${WORKBOOK.feuilles.length} feuilles</span>
       <span class="pousse"><button class="fantome petit" type="button" id="btn-changer-xls">Changer de fichier…</button></span>`;
    $("#btn-changer-xls").onclick = () => toast("Démo : un seul classeur est simulé.");
  }

  function excelDatasetsOnSheet() {
    return state.datasets.filter((d) => d.source === "excel" && d.sheet === state.sheet);
  }

  function renderOnglets() {
    const wrap = $("#feuille-onglets");
    wrap.innerHTML = "";
    for (const f of WORKBOOK.feuilles) {
      const n = state.datasets.filter((d) => d.source === "excel" && d.sheet === f.nom).length;
      const b = el("button", f.nom === state.sheet ? "actif" : "", null);
      b.type = "button";
      b.innerHTML = esc(f.nom) + (n ? `<span class="pastille">${n}</span>` : "");
      b.onclick = () => { state.sheet = f.nom; autoSelectDetected(); renderGrid(); renderOnglets(); renderChips(); };
      wrap.appendChild(b);
    }
  }

  function renderChips() {
    let row = $("#plages-feuille");
    if (!row) {
      row = el("div", "actions");
      row.id = "plages-feuille";
      row.style.cssText = "margin:12px 0 0;font-size:12.5px;";
      $("#grille-wrap").before(row);
    }
    const list = excelDatasetsOnSheet();
    if (!list.length) { row.innerHTML = ""; row.style.display = "none"; return; }
    row.style.display = "flex";
    row.innerHTML = `<span style="color:var(--muted);font-weight:600;">Plages sur « ${esc(state.sheet)} » :</span>`;
    for (const d of list) {
      const c = PALETTE[d.colorIdx % PALETTE.length];
      const chip = el("span", null,
        `<span style="width:9px;height:9px;border-radius:3px;background:${c.line};display:inline-block;"></span>
         <b style="font-weight:700;">${esc(d.name)}</b>
         <span style="font-family:var(--mono);color:var(--muted);">${esc(d.range)}</span>`);
      chip.style.cssText = "display:inline-flex;align-items:center;gap:7px;border:1px solid var(--border);border-radius:999px;padding:4px 11px;background:#fff;";
      row.appendChild(chip);
    }
  }

  let tdMap = [];
  function renderGrid() {
    const sheet = sheetOf(state.sheet);
    const rows = sheet.rows, ncol = nbCols(rows);
    const committed = excelDatasetsOnSheet().map((d) => ({ r: parseRange(d.range), c: PALETTE[d.colorIdx % PALETTE.length] })).filter((x) => x.r);

    const table = el("table", "excel");
    const thead = el("thead");
    const htr = el("tr");
    htr.appendChild(el("th", "coin"));
    for (let c = 0; c < ncol; c++) { const th = el("th", null, colLetter(c)); th.dataset.c = c; htr.appendChild(th); }
    thead.appendChild(htr);
    table.appendChild(thead);

    const tbody = el("tbody");
    tdMap = [];
    for (let r = 0; r < rows.length; r++) {
      const tr = el("tr");
      const num = el("th", "num", String(r + 1)); num.dataset.r = r; tr.appendChild(num);
      tdMap[r] = [];
      for (let c = 0; c < ncol; c++) {
        const v = rows[r][c] ?? "";
        const td = el("td", isNum(v) ? "num-cell" : null, esc(fmt(v)));
        td.dataset.r = r; td.dataset.c = c;
        // teinte + contour des plages déjà ajoutées
        const hit = committed.find((x) => r >= x.r.r1 && r <= x.r.r2 && c >= x.r.c1 && c <= x.r.c2);
        if (hit) {
          td.style.background = hit.c.fill;
          const sh = [];
          if (r === hit.r.r1) sh.push(`inset 0 2px 0 0 ${hit.c.line}`);
          if (r === hit.r.r2) sh.push(`inset 0 -2px 0 0 ${hit.c.line}`);
          if (c === hit.r.c1) sh.push(`inset 2px 0 0 0 ${hit.c.line}`);
          if (c === hit.r.c2) sh.push(`inset -2px 0 0 0 ${hit.c.line}`);
          if (sh.length) td.style.boxShadow = sh.join(",");
        }
        tdMap[r][c] = td;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    const wrap = $("#grille-wrap");
    wrap.innerHTML = "";
    wrap.appendChild(table);
    applySelection();
  }

  function applySelection() {
    const s = state.selection;
    document.querySelectorAll("#grille-wrap td.selection").forEach((t) => t.classList.remove("selection"));
    document.querySelectorAll("#grille-wrap .entete-active").forEach((t) => t.classList.remove("entete-active"));
    if (!s) return;
    for (let r = s.r1; r <= s.r2; r++)
      for (let c = s.c1; c <= s.c2; c++)
        if (tdMap[r] && tdMap[r][c]) tdMap[r][c].classList.add("selection");
    document.querySelectorAll("#grille-wrap thead th[data-c]").forEach((th) => {
      th.classList.toggle("entete-active", +th.dataset.c >= s.c1 && +th.dataset.c <= s.c2);
    });
    document.querySelectorAll("#grille-wrap th.num[data-r]").forEach((th) => {
      th.classList.toggle("entete-active", +th.dataset.r >= s.r1 && +th.dataset.r <= s.r2);
    });
  }

  function setSelection(sel, opts) {
    state.selection = sel;
    $("#plage-input").value = fmtRange(sel);
    $("#btn-config-excel").disabled = !sel;
    if (sel && (opts && opts.suggestName || !$("#nom-input").value)) {
      const base = slug(state.sheet);
      const taken = new Set(state.datasets.map((d) => d.name));
      let nom = base, i = 2;
      while (taken.has(nom)) nom = base + "_" + i++;
      if (!state.editingId) $("#nom-input").value = nom;
    }
    applySelection();
  }

  function autoSelectDetected() {
    const r = parseRange(DETECTION[state.sheet]);
    state.editingId = null;
    $("#volet-excel").innerHTML = "";
    $("#nom-input").value = "";
    setSelection(r, { suggestName: true });
  }

  /* glisser-sélection sur la grille */
  function cellFrom(e) {
    const td = e.target.closest && e.target.closest("td[data-r]");
    return td ? { r: +td.dataset.r, c: +td.dataset.c } : null;
  }
  function bindGrid() {
    const wrap = $("#grille-wrap");
    wrap.addEventListener("mousedown", (e) => {
      const cell = cellFrom(e); if (!cell) return;
      e.preventDefault();
      dragging = true; dragStart = cell;
      state.editingId = null; $("#volet-excel").innerHTML = "";
      setSelection({ r1: cell.r, c1: cell.c, r2: cell.r, c2: cell.c });
    });
    wrap.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const cell = cellFrom(e); if (!cell) return;
      setSelection({
        r1: Math.min(dragStart.r, cell.r), c1: Math.min(dragStart.c, cell.c),
        r2: Math.max(dragStart.r, cell.r), c2: Math.max(dragStart.c, cell.c),
      });
    });
    document.addEventListener("mouseup", () => {
      if (!dragging) return;
      dragging = false;
      setSelection(state.selection, { suggestName: true });
    });
  }

  /* construire le contexte de config depuis la plage Excel */
  function buildExcelPending() {
    const s = state.selection; if (!s) return;
    const rows = sheetOf(state.sheet).rows;
    const header = [];
    for (let c = s.c1; c <= s.c2; c++) {
      const v = rows[s.r1] && rows[s.r1][c];
      header.push(v !== "" && v != null ? String(v) : colLetter(c));
    }
    const data = [];
    for (let r = s.r1 + 1; r <= s.r2; r++) {
      const line = [];
      for (let c = s.c1; c <= s.c2; c++) line.push(rows[r] ? (rows[r][c] ?? "") : "");
      data.push(line);
    }
    const cols = header.map((h, i) => {
      const sample = data.find((d) => d[i] !== "" && d[i] != null);
      return { name: h, type: sample && isNum(sample[i]) ? "nombre" : "texte" };
    });
    const mapping = {};
    cols.forEach((c, i) => { mapping[i] = slug(c.name); });
    state.pending = { kind: "excel", name: $("#nom-input").value || slug(state.sheet), sheet: state.sheet, range: fmtRange(s), cols, rows: data, mapping };
    renderVolet("#volet-excel");
  }

  /* ========================= Constructeur DB ========================= */
  function renderDbFichier() {
    $("#db-fichier").innerHTML =
      `<span class="ico">DB</span>
       <span class="nom">${DB.fichier}</span>
       <span class="meta">· ${DB.taille} · ${DB.tables.length} tables</span>
       <span class="pousse"><button class="fantome petit" type="button" id="btn-changer-db">Changer de base…</button></span>`;
    $("#btn-changer-db").onclick = () => toast("Démo : une seule base est simulée.");
  }

  function renderSchema() {
    const tree = $("#schema-tree");
    tree.innerHTML = "";
    const search = el("input", "schema-recherche");
    search.placeholder = "Filtrer tables / colonnes…";
    search.spellcheck = false;
    tree.appendChild(search);
    const host = el("div");
    tree.appendChild(host);

    function draw(filter) {
      host.innerHTML = "";
      const f = (filter || "").toLowerCase();
      for (const t of DB.tables) {
        const colMatch = t.cols.filter((c) => c[0].toLowerCase().includes(f));
        const show = !f || t.nom.toLowerCase().includes(f) || colMatch.length;
        if (!show) continue;
        const open = !!f || t.nom === "ecritures";
        const box = el("div", "schema-table" + (open ? " ouvert" : ""));
        const head = el("div", "tete",
          `<span class="chev">▶</span><span class="ic">TBL</span><span>${esc(t.nom)}</span><span class="cnt">${t.lignes.toLocaleString("fr-FR")}</span>`);
        head.onclick = (e) => {
          if (e.target.closest(".ic") || e.detail === 2) { insertSql(t.nom); return; }
          box.classList.toggle("ouvert");
        };
        head.querySelector(".ic").title = "Insérer le nom de table";
        box.appendChild(head);
        const cols = el("div", "schema-cols");
        for (const c of (f ? (colMatch.length ? colMatch : t.cols) : t.cols)) {
          const ce = el("div", "schema-col",
            `<span>${esc(c[0])}</span>${c[2] === "pk" ? '<span class="pk">PK</span>' : ""}<span class="typ">${c[1]}</span>`);
          ce.title = "Insérer la colonne";
          ce.onclick = () => insertSql(c[0]);
          cols.appendChild(ce);
        }
        box.appendChild(cols);
        host.appendChild(box);
      }
    }
    search.oninput = () => draw(search.value);
    draw("");
  }

  function insertSql(token) {
    const ta = $("#sql-editeur");
    const a = ta.selectionStart, b = ta.selectionEnd, v = ta.value;
    const before = v.slice(0, a), needSp = before && !/\s$/.test(before) ? " " : "";
    const ins = needSp + token;
    ta.value = before + ins + v.slice(b);
    const pos = a + ins.length;
    ta.focus(); ta.setSelectionRange(pos, pos);
    $("#sql-indice").textContent = `Inséré : ${token}`;
  }

  function buildDbPending() {
    const res = SQL_RESULTAT;
    const cols = res.colonnes.map((c) => ({ name: c.nom, type: c.type.toLowerCase() === "real" || c.type.toLowerCase() === "integer" ? "nombre" : "texte" }));
    const mapping = {};
    cols.forEach((c, i) => { mapping[i] = slug(c.name); });
    const taken = new Set(state.datasets.map((d) => d.name));
    let nom = state.editingId ? state.pending.name : "soldes_cib";
    let i = 2; while (!state.editingId && taken.has(nom)) nom = "soldes_cib_" + i++;
    state.pending = { kind: "db", name: nom, sql: $("#sql-editeur").value, cols, rows: res.lignes, mapping };
    renderVolet("#volet-db");
    toast(`Requête exécutée — ${res.lignes.length} lignes en ${res.duree_ms} ms.`, true);
  }

  /* ==================== Volet commun (aperçu + mapping) ============== */
  function renderVolet(sel) {
    const p = state.pending, host = $(sel);
    if (!p) { host.innerHTML = ""; return; }
    const editing = !!state.editingId;
    const pochette = p.kind === "excel" ? `${p.sheet} ! ${p.range}` : "Résultat SQL";

    const head = p.rows.slice(0, 8);
    let prev = "<table class='donnees'><thead><tr>";
    p.cols.forEach((c) => { prev += `<th>${esc(c.name)}</th>`; });
    prev += "</tr></thead><tbody>";
    head.forEach((row) => {
      prev += "<tr>";
      row.forEach((v, i) => { prev += `<td class="${p.cols[i] && p.cols[i].type === "nombre" ? "num" : ""}">${esc(fmt(v))}</td>`; });
      prev += "</tr>";
    });
    prev += "</tbody></table>";

    let map = "<div class='mapping-grille'>";
    p.cols.forEach((c, i) => {
      map += `<div class="mapping-ligne">
        <span class="src" title="${esc(c.name)}">${esc(c.name)}</span>
        <span class="fl">→</span>
        <input data-mi="${i}" value="${esc(p.mapping[i])}" spellcheck="false" />
        <span class="typebadge">${c.type}</span></div>`;
    });
    map += "</div>";

    host.innerHTML =
      `<div class="volet-config">
        <div class="ruban">
          <span class="tt">${editing ? "Modifier le jeu de données" : "Nouveau jeu de données"}</span>
          <span class="pochette">${esc(pochette)}</span>
          <span class="compte">${p.rows.length} lignes · ${p.cols.length} colonnes</span>
        </div>
        <div class="volet-corps">
          <p class="sous-titre">Aperçu des données (${Math.min(8, p.rows.length)} premières lignes)</p>
          <div class="mini-apercu">${prev}</div>
          <p class="sous-titre" style="margin-top:16px;">Mapping des colonnes — en-tête source → nom logique</p>
          ${map}
        </div>
        <div class="volet-pied">
          <label style="flex-direction:row;align-items:center;gap:8px;color:var(--text);">Nom du jeu
            <input id="volet-nom" value="${esc(p.name)}" spellcheck="false" style="width:220px;" /></label>
          <div class="pousse">
            <button class="fantome" type="button" id="volet-annuler">Annuler</button>
            <button type="button" id="volet-ajouter">${editing ? "Enregistrer" : "Ajouter le jeu de données"}</button>
          </div>
        </div>
      </div>`;

    host.querySelectorAll("input[data-mi]").forEach((inp) => {
      inp.oninput = () => { state.pending.mapping[+inp.dataset.mi] = inp.value; };
    });
    $("#volet-nom").oninput = (e) => { state.pending.name = e.target.value; };
    $("#volet-annuler").onclick = () => { state.pending = null; state.editingId = null; host.innerHTML = ""; renderRail(); };
    $("#volet-ajouter").onclick = commitDataset;
  }

  function commitDataset() {
    const p = state.pending;
    const name = ($("#volet-nom").value || p.name || "jeu").trim();
    if (!name) { toast("Donnez un nom au jeu de données."); return; }
    const dup = state.datasets.find((d) => d.name === name && d.id !== state.editingId);
    if (dup) { toast(`Le nom « ${name} » est déjà utilisé.`); return; }

    if (state.editingId) {
      const d = state.datasets.find((x) => x.id === state.editingId);
      Object.assign(d, { name, sheet: p.sheet, range: p.range, sql: p.sql, cols: p.cols, rows: p.rows, mapping: { ...p.mapping } });
      toast(`Jeu « ${name} » mis à jour.`, true);
    } else {
      state.datasets.push({
        id: "ds" + seq++, name, source: p.kind,
        sheet: p.sheet, range: p.range, sql: p.sql,
        cols: p.cols, rows: p.rows, mapping: { ...p.mapping },
        colorIdx: state.datasets.length,
      });
      toast(`Jeu « ${name} » ajouté.`, true);
    }
    state.pending = null; state.editingId = null;
    $("#volet-excel").innerHTML = ""; $("#volet-db").innerHTML = "";
    renderAll();
    if (state.source === "excel") autoSelectDetected();
  }

  /* ===================== Rail des jeux de données ==================== */
  function renderRail() {
    $("#rail-compte").textContent = state.datasets.length ? `· ${state.datasets.length}` : "";
    const host = $("#rail-corps");
    if (!state.datasets.length) {
      host.innerHTML = `<div class="rail-vide"><div class="gros">⊞</div>
        Aucun jeu de données pour l'instant.<br>Sélectionnez une plage Excel ou exécutez une requête, puis « Ajouter ».</div>`;
      return;
    }
    const list = el("div", "dataset-liste");
    for (const d of state.datasets) {
      const c = PALETTE[d.colorIdx % PALETTE.length];
      const det = d.source === "excel" ? `${d.sheet} ! ${d.range}` : (d.sql.split("\n")[0].slice(0, 38) + "…");
      const card = el("div", "dataset-carte" + (d.id === state.editingId ? " edition" : ""));
      card.style.setProperty("--ds-color", c.line);
      card.innerHTML =
        `<div class="haut">
           <span class="pll"></span>
           <span class="nom" title="${esc(d.name)}">${esc(d.name)}</span>
           <span class="typ ${d.source}">${d.source === "excel" ? "Excel" : "SQLite"}</span>
         </div>
         <div class="det" title="${esc(det)}">${esc(det)}</div>
         <div class="chiffres"><span><b>${d.rows.length}</b> lignes</span><span><b>${d.cols.length}</b> colonnes</span></div>
         <div class="pied">
           <button class="fantome petit" type="button" data-act="edit">Modifier</button>
           <button class="danger petit" type="button" data-act="del">Supprimer</button>
         </div>`;
      card.querySelector('[data-act="edit"]').onclick = () => editDataset(d.id);
      card.querySelector('[data-act="del"]').onclick = () => removeDataset(d.id);
      list.appendChild(card);
    }
    host.innerHTML = "";
    host.appendChild(list);
  }

  function editDataset(id) {
    const d = state.datasets.find((x) => x.id === id); if (!d) return;
    state.editingId = id;
    state.pending = {
      kind: d.source, name: d.name, sheet: d.sheet, range: d.range, sql: d.sql,
      cols: d.cols.map((c) => ({ ...c })), rows: d.rows, mapping: { ...d.mapping },
    };
    if (d.source === "excel") {
      setSource("excel");
      state.sheet = d.sheet;
      renderOnglets(); renderChips();
      state.selection = parseRange(d.range);
      $("#plage-input").value = d.range; $("#nom-input").value = d.name;
      $("#btn-config-excel").disabled = false;
      renderGrid();
      renderVolet("#volet-excel");
      $("#volet-excel").scrollIntoView ? null : null;
    } else {
      setSource("db");
      $("#sql-editeur").value = d.sql;
      renderVolet("#volet-db");
    }
    toast(`Édition de « ${d.name} ».`);
  }

  function removeDataset(id) {
    const d = state.datasets.find((x) => x.id === id);
    if (!d) return;
    if (!confirm(`Supprimer le jeu de données « ${d.name} » ?`)) return;
    state.datasets = state.datasets.filter((x) => x.id !== id);
    if (state.editingId === id) { state.editingId = null; state.pending = null; $("#volet-excel").innerHTML = ""; $("#volet-db").innerHTML = ""; }
    renderAll();
    toast(`Jeu « ${d.name} » supprimé.`);
  }

  /* ============================== Rendu =============================== */
  function renderAll() {
    renderOnglets();
    renderChips();
    renderGrid();
    renderRail();
  }

  /* ============================== Init =============================== */
  function init() {
    renderExcelFichier();
    renderDbFichier();
    renderSchema();
    $("#sql-editeur").value = SQL_DEFAUT;

    document.querySelectorAll(".source-tuile").forEach((b) => { b.onclick = () => setSource(b.dataset.src); });
    $("#btn-detecter").onclick = () => {
      const r = parseRange(DETECTION[state.sheet]);
      setSelection(r, { suggestName: true });
      toast(`Plage détectée : ${DETECTION[state.sheet]}.`);
    };
    $("#btn-effacer-sel").onclick = () => { state.editingId = null; $("#volet-excel").innerHTML = ""; setSelection(null); };
    $("#plage-input").oninput = (e) => {
      const r = parseRange(e.target.value);
      state.selection = r; $("#btn-config-excel").disabled = !r; applySelection();
    };
    $("#btn-config-excel").onclick = buildExcelPending;
    $("#btn-executer").onclick = buildDbPending;
    $("#btn-sql-reset").onclick = () => { $("#sql-editeur").value = SQL_DEFAUT; $("#volet-db").innerHTML = ""; state.pending = null; state.editingId = null; $("#sql-indice").textContent = "Requête réinitialisée."; };

    bindGrid();
    setSource("excel");
    autoSelectDetected();
    renderAll();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
