/* IHM « Règles métier » — éditeur d'arbre de décision (vanille, données simulées). */
(function () {
  "use strict";

  let arbre = arbreInitial();
  let seq = 1000;
  let jsonOuvert = false;
  const uid = () => "n" + ++seq;

  const $ = (s) => document.querySelector(s);
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let toastT;
  function toast(msg, ok) {
    const t = $("#toast");
    t.className = "toast" + (ok ? " ok" : "");
    t.textContent = msg;
    requestAnimationFrame(() => t.classList.add("visible"));
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("visible"), 2600);
  }

  /* --------------------------- Recherche d'arbre ----------------------- */
  function trouver(id, node = arbre, parent = null) {
    if (node.id === id) return { node, parent };
    for (const c of node.children || []) {
      const r = trouver(id, c, node);
      if (r) return r;
    }
    return null;
  }
  const estFeuille = (n) => !n.children || n.children.length === 0;
  const aElse = (n) => (n.children || []).some((c) => c.cond === "else");

  /* ------------------------------- Mutations --------------------------- */
  function nouvelleFeuille(cond) {
    return { id: uid(), cond, children: [], verdict: { statut: "OK", actions: [] } };
  }
  function ajouterBranche(parentId, type) {
    const r = trouver(parentId); if (!r) return;
    const p = r.node;
    p.children = p.children || [];
    if (p.verdict) p.verdict = null; // devient une branche
    if (type === "else") {
      if (aElse(p)) return;
      p.children.push(nouvelleFeuille("else"));
    } else {
      const champ = CHAMPS[0].nom;
      const feuille = nouvelleFeuille({ col: champ, op: "=", val: "" });
      // insérer avant un éventuel SINON
      const idxElse = p.children.findIndex((c) => c.cond === "else");
      if (idxElse === -1) p.children.push(feuille);
      else p.children.splice(idxElse, 0, feuille);
    }
    rendre();
  }
  function supprimer(id) {
    const r = trouver(id); if (!r || !r.parent) return;
    const p = r.parent;
    p.children = p.children.filter((c) => c.id !== id);
    if (p.children.length === 0 && p.id !== arbre.id && !p.verdict) {
      p.verdict = { statut: "OK", actions: [] }; // redevient feuille
    }
    rendre();
  }
  function majCond(id, cle, val) {
    const r = trouver(id); if (!r || r.node.cond === "else" || !r.node.cond) return;
    r.node.cond[cle] = val;
    if (jsonOuvert) rendreJson();
  }
  function majStatut(id, statut) {
    const r = trouver(id); if (!r || !r.node.verdict) return;
    r.node.verdict.statut = statut;
    rendre();
  }
  function ajouterAction(id, type) {
    const r = trouver(id); if (!r || !r.node.verdict) return;
    const meta = ACTION_PAR_TYPE[type];
    r.node.verdict.actions.push({ id: uid(), type, cible: "" });
    rendre();
    toast(`Action « ${meta.label} » ajoutée.`, true);
  }
  function supprimerAction(id, actId) {
    const r = trouver(id); if (!r || !r.node.verdict) return;
    r.node.verdict.actions = r.node.verdict.actions.filter((a) => a.id !== actId);
    rendre();
  }
  function majCible(id, actId, val) {
    const r = trouver(id); if (!r || !r.node.verdict) return;
    const a = r.node.verdict.actions.find((x) => x.id === actId);
    if (a) a.cible = val;
    if (jsonOuvert) rendreJson();
  }

  /* ------------------------------- Rendu ------------------------------- */
  function selectCol(node) {
    const s = el("select", "col");
    for (const c of CHAMPS) {
      const o = el("option", null, c.nom); o.value = c.nom;
      if (node.cond.col === c.nom) o.selected = true;
      s.appendChild(o);
    }
    s.onchange = () => majCond(node.id, "col", s.value);
    return s;
  }
  function selectOp(node) {
    const s = el("select", "op");
    for (const op of OPERATEURS) {
      const o = el("option", null, op); o.value = op;
      if (node.cond.op === op) o.selected = true;
      s.appendChild(o);
    }
    s.onchange = () => majCond(node.id, "op", s.value);
    return s;
  }

  function barreCondition(node, isRacine) {
    const bar = el("div", "noeud-cond");
    if (isRacine) {
      const ctrl = CTRL_REGLES.find((c) => c.code === $("#ctx-select").value) || CTRL_REGLES[0];
      bar.appendChild(el("span", "cond-mot racine", "ENTRÉE"));
      bar.appendChild(el("span", "titre-racine",
        `${esc(ctrl.code)} — ${esc(ctrl.libelle)}<span class="sub">point d'entrée du contrôle</span>`));
      return bar;
    }
    if (node.cond === "else") {
      bar.appendChild(el("span", "cond-mot sinon", "SINON"));
      bar.appendChild(el("span", null, "<span style='color:var(--muted);font-size:13px;'>dans tous les autres cas</span>"));
    } else {
      bar.appendChild(el("span", "cond-mot", "SI"));
      bar.appendChild(selectCol(node));
      bar.appendChild(selectOp(node));
      const sansVal = node.cond.op === "est vide" || node.cond.op === "non vide";
      if (!sansVal) {
        const inp = el("input", "val");
        inp.value = node.cond.val || ""; inp.placeholder = "valeur / champ";
        inp.setAttribute("list", "liste-champs");
        inp.spellcheck = false;
        inp.oninput = () => majCond(node.id, "val", inp.value);
        bar.appendChild(inp);
      }
    }
    const outils = el("div", "outils");
    const del = el("button", "icone-btn supp", "✕ supprimer"); del.type = "button";
    del.onclick = () => supprimer(node.id);
    outils.appendChild(del);
    bar.appendChild(outils);
    return bar;
  }

  function blocVerdict(node) {
    const v = node.verdict;
    const cls = v.statut.toLowerCase().replace("reserve", "reserve");
    const wrap = el("div", "verdict");
    const ligne = el("div", "verdict-ligne");
    ligne.appendChild(el("span", "verdict-lib", "Statut"));
    const seg = el("div", "statut-seg");
    for (const s of ORDRE_STATUT) {
      const meta = STATUTS[s];
      const b = el("button", `s-${s.toLowerCase()}` + (v.statut === s ? " actif" : ""),
        `${meta.mark} ${meta.label}`);
      b.type = "button";
      b.onclick = () => majStatut(node.id, s);
      seg.appendChild(b);
    }
    ligne.appendChild(seg);
    const tr = el("button", "transformer", "+ sous-condition"); tr.type = "button";
    tr.title = "Transformer cette feuille en branche conditionnelle";
    tr.onclick = () => ajouterBranche(node.id, "cond");
    ligne.appendChild(tr);
    wrap.appendChild(ligne);

    // Actions
    const af = el("div", "actions-feuille");
    af.appendChild(el("div", "at", "Actions déclenchées"));
    const liste = el("div", "action-liste");
    if (!v.actions.length) {
      liste.appendChild(el("div", "action-vide", "Aucune action — la feuille produit seulement le statut."));
    }
    for (const a of v.actions) {
      const meta = ACTION_PAR_TYPE[a.type];
      const row = el("div", "action-row");
      row.appendChild(el("span", "action-tag", meta.tag));
      row.appendChild(el("span", "lib", meta.label));
      row.appendChild(el("span", "cible-lab", meta.cible + " :"));
      const inp = el("input", "cible");
      inp.value = a.cible || ""; inp.placeholder = meta.ph; inp.spellcheck = false;
      inp.oninput = () => majCible(node.id, a.id, inp.value);
      row.appendChild(inp);
      const x = el("button", "supp", "×"); x.type = "button"; x.title = "Retirer l'action";
      x.onclick = () => supprimerAction(node.id, a.id);
      row.appendChild(x);
      liste.appendChild(row);
    }
    af.appendChild(liste);

    const ajout = el("div", "action-ajout");
    const sel = el("select");
    sel.appendChild(el("option", null, "+ Ajouter une action…"));
    sel.firstChild.value = "";
    const groupes = {};
    for (const a of CATALOGUE_ACTIONS) (groupes[a.groupe] = groupes[a.groupe] || []).push(a);
    for (const g of Object.keys(groupes)) {
      const og = el("optgroup"); og.label = g;
      for (const a of groupes[g]) { const o = el("option", null, a.label); o.value = a.type; og.appendChild(o); }
      sel.appendChild(og);
    }
    sel.onchange = () => { if (sel.value) { ajouterAction(node.id, sel.value); sel.value = ""; } };
    ajout.appendChild(sel);
    af.appendChild(ajout);
    wrap.appendChild(af);
    return wrap;
  }

  function controlesAjout(node) {
    const box = el("div", "branche-ajout");
    const b1 = el("button", "btn-branche", "+ Condition"); b1.type = "button";
    b1.onclick = () => ajouterBranche(node.id, "cond");
    box.appendChild(b1);
    const b2 = el("button", "btn-branche sinon", "+ Sinon (cas par défaut)"); b2.type = "button";
    b2.disabled = aElse(node);
    b2.onclick = () => ajouterBranche(node.id, "else");
    box.appendChild(b2);
    return box;
  }

  function rendreNoeud(node, isRacine) {
    const wrap = el("div", "noeud-wrap");
    const feuille = estFeuille(node);
    let cls = "noeud";
    if (isRacine) cls += " racine";
    if (feuille && node.verdict) cls += " feuille " + node.verdict.statut.toLowerCase();
    const carte = el("div", cls);
    carte.appendChild(barreCondition(node, isRacine));
    if (feuille && node.verdict) {
      carte.appendChild(blocVerdict(node));
    }
    wrap.appendChild(carte);

    if (!feuille) {
      const enf = el("div", "noeud-enfants");
      // ordonner : conditions puis SINON
      const ordonnes = [...node.children].sort((a, b) => (a.cond === "else" ? 1 : 0) - (b.cond === "else" ? 1 : 0));
      for (const c of ordonnes) enf.appendChild(rendreNoeud(c, false));
      enf.appendChild(controlesAjout(node));
      wrap.appendChild(enf);
    } else if (isRacine) {
      // racine sans enfants : proposer d'ajouter
      wrap.appendChild(controlesAjout(node));
    }
    return wrap;
  }

  function rendreArbre() {
    const host = $("#arbre");
    host.innerHTML = "";
    host.appendChild(rendreNoeud(arbre, true));
  }

  /* ------------------------------ Synthèse ----------------------------- */
  function feuilles(node = arbre, acc = []) {
    if (estFeuille(node) && node.verdict) acc.push(node);
    for (const c of node.children || []) feuilles(c, acc);
    return acc;
  }
  function branchesSansElse(node = arbre, acc = []) {
    if (!estFeuille(node)) {
      if (!aElse(node)) acc.push(node);
      for (const c of node.children) branchesSansElse(c, acc);
    }
    return acc;
  }

  function rendreSynthese() {
    const fs = feuilles();
    const compte = { OK: 0, RESERVE: 0, KO: 0 };
    let sansAction = 0;
    for (const f of fs) { compte[f.verdict.statut]++; if (!f.verdict.actions.length) sansAction++; }

    const stats = $("#synth-stats"); stats.innerHTML = "";
    for (const s of ORDRE_STATUT) {
      const d = el("div", "synth-stat " + s.toLowerCase(),
        `<div class="n">${compte[s]}</div><div class="l">${STATUTS[s].court}</div>`);
      stats.appendChild(d);
    }

    const al = $("#alertes"); al.innerHTML = "";
    const sansElse = branchesSansElse().length;
    const msgs = [];
    if (sansAction) msgs.push(["warn", `${sansAction} feuille(s) sans action associée.`]);
    if (sansElse) msgs.push(["warn", `${sansElse} branche(s) sans cas « SINON » — couverture incomplète.`]);
    if (!msgs.length) msgs.push(["ok", `Arbre complet : ${fs.length} feuilles, toutes couvertes et actionnées.`]);
    for (const [k, m] of msgs) {
      al.appendChild(el("div", "alerte" + (k === "ok" ? " okmsg" : ""),
        `<span class="mk">${k === "ok" ? "✓" : "!"}</span><span>${esc(m)}</span>`));
    }
  }

  function rendreLegende() {
    const lg = $("#legende"); lg.innerHTML = "";
    for (const s of ORDRE_STATUT) {
      const m = STATUTS[s];
      const row = el("div", "lg",
        `<span class="pastatut" style="background:${m.bg};color:${m.color};">${m.mark}</span>
         <span><strong>${esc(m.label)}</strong></span>`);
      lg.appendChild(row);
    }
  }

  function rendreChamps() {
    const host = $("#champs"); host.innerHTML = "";
    for (const c of CHAMPS) {
      host.appendChild(el("span", "champ-puce", `${esc(c.nom)}<span class="t">${c.type === "nombre" ? "№" : "abc"}</span>`));
    }
    if (!$("#liste-champs")) {
      const dl = el("datalist"); dl.id = "liste-champs";
      for (const c of CHAMPS) { const o = el("option"); o.value = c.nom; dl.appendChild(o); }
      document.body.appendChild(dl);
    }
  }

  /* ------------------------------ JSON --------------------------------- */
  function versJson(node) {
    if (estFeuille(node) && node.verdict) {
      return {
        cond: node.cond === "else" ? "sinon" : node.cond,
        statut: node.verdict.statut,
        actions: node.verdict.actions.map((a) => ({ type: a.type, cible: a.cible })),
      };
    }
    return {
      cond: node.cond === "else" ? "sinon" : (node.cond || "entree"),
      branches: [...node.children]
        .sort((a, b) => (a.cond === "else" ? 1 : 0) - (b.cond === "else" ? 1 : 0))
        .map(versJson),
    };
  }
  function rendreJson() {
    let panneau = $("#json-panneau");
    if (!jsonOuvert) { if (panneau) panneau.remove(); return; }
    const data = JSON.stringify(versJson(arbre), null, 2);
    const colore = esc(data)
      .replace(/&quot;(\w+)&quot;:/g, '<span class="k">"$1"</span>:')
      .replace(/: &quot;([^&]*)&quot;/g, ': <span class="s">"$1"</span>');
    if (!panneau) {
      panneau = el("pre", "json-panneau"); panneau.id = "json-panneau";
      $(".arbre-section").after(panneau);
    }
    panneau.innerHTML = colore;
  }

  /* ------------------------------- Rendu global ------------------------ */
  function rendre() {
    rendreArbre();
    rendreSynthese();
    rendreJson();
  }

  /* ------------------------------- Init -------------------------------- */
  function init() {
    const sel = $("#ctx-select");
    for (const c of CTRL_REGLES) {
      const o = el("option", null, `${c.code} — ${c.libelle}`); o.value = c.code;
      sel.appendChild(o);
    }
    sel.onchange = () => { $("#ctx-code").textContent = sel.value; rendreArbre(); };

    $("#btn-json").onclick = () => {
      jsonOuvert = !jsonOuvert;
      $("#btn-json").textContent = jsonOuvert ? "Masquer le JSON" : "Voir le JSON";
      $("#btn-json").classList.toggle("fantome", !jsonOuvert);
      rendreJson();
    };
    $("#btn-versionner").onclick = () => {
      const fs = feuilles().length;
      toast(`Règles versionnées (v3) — ${fs} feuilles enregistrées pour ${sel.value}.`, true);
    };

    rendreChamps();
    rendreLegende();
    rendre();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
