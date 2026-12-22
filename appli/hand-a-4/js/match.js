/* Hand à 4 · Copyright (C) 2026 Christophe Honthaas · SPDX-License-Identifier: GPL-3.0-or-later
   Matchs : création, saisie (boutons ou tracé dans les couloirs), score, ratios, séances et rencontres. */
"use strict";
const autre = e => e === "A" ? "B" : "A";

/* ---------- analyse d'un match : on rejoue les événements ---------- */
function analyse(m) {
  const mk = () => ({ poss: 0, possTir: 0, tirs: 0, buts: 0, butsZ: 0, multi: 0, mono: 0, excl: 0, extra: 0, pertes: 0, buteurs: [], butsPar: {} });
  const st = { A: mk(), B: mk(), posses: [], cur: null, exclus: { A: [], B: [] } };
  const debut = (e, extra) => { const p = { e, tir: false, c: 0, extra: !!extra, fin: null, tr: [] }; st.posses.push(p); st.cur = p; st[e].poss++; if (extra) st[e].extra++; st.exclus[e] = []; return p; };
  const finir = (p, f) => { p.fin = f; if (p.tir) st[p.e].possTir++; if (p.c === 1) st[p.e].mono++; else if (p.c >= 2) st[p.e].multi++; };
  for (const ev of m.ev) {
    let cur = st.cur;
    if (ev.k === "eng") { if (cur && !cur.fin) finir(cur, "eng"); debut(ev.e); continue; }
    if (ev.k === "trace") { if (!cur || cur.fin || cur.e !== ev.e) cur = debut(ev.e); cur.tr.push(ev.pts); cur.c = Math.max(cur.c, ev.c || 0); continue; }
    if (ev.k === "coul") { if (cur && !cur.fin && cur.e === ev.e) cur.c = ev.c; continue; }
    if (ev.k === "excl") { st[ev.e].excl++; st.exclus[ev.e].push(ev.j || "?"); if (cur && !cur.fin && cur.e === ev.e) { finir(cur, "excl"); debut(autre(ev.e)); st.exclus[ev.e] = [ev.j || "?"]; } continue; }
    if (ev.k === "perte") { if (!cur || cur.fin) cur = debut(ev.e); st[cur.e].pertes++; finir(cur, "perte"); debut(autre(cur.e)); continue; }
    if (ev.k === "tir") {
      if (!cur || cur.fin || cur.e !== ev.e) cur = debut(ev.e);
      cur.tir = true; st[ev.e].tirs++;
      if (ev.r === "but") {
        const s = st[ev.e]; s.buts++; if (ev.z) s.butsZ++;
        if (ev.j) { if (!s.buteurs.includes(ev.j)) s.buteurs.push(ev.j); s.butsPar[ev.j] = (s.butsPar[ev.j] || 0) + 1; }
        finir(cur, "but"); if (ev.x) debut(ev.e, true); else debut(autre(ev.e));
      } else if (ev.r === "rate") { finir(cur, "tir"); debut(autre(ev.e)); }
      /* « recup » : tir raté, balle récupérée par l'attaque : la possession continue */
    }
  }
  for (const e of ["A", "B"]) { const s = st[e]; s.TP = pct(s.possTir, s.poss); s.BT = pct(s.buts, s.tirs); s.MM = pct(s.multi, s.multi + s.mono); }
  /* la possession en cours compte dans le nombre de possessions, et ses couloirs une fois terminée */
  for (const e of ["A", "B"]) st[e].pts = points(m, e, st[e]);
  return st;
}
function points(m, e, s) {
  const b = m.bar || "simple", side = m[e];
  if (b === "zone") return 100 * s.butsZ + (s.buts - s.butsZ);
  if (b === "nouveaux") { const n = s.buteurs.length, taille = (side.j || []).length; return s.buts + 100 * n + (taille && n >= taille ? 1000 : 0); }
  if (b === "progressif") { let t = 0, connus = 0; s.buteurs.forEach((j, i) => { t += (i + 1) * s.butsPar[j]; connus += s.butsPar[j]; }); return t + (s.buts - connus); }
  return s.buts;
}
function resultat(m, st) { st = st || analyse(m); return st.A.pts > st.B.pts ? "A" : st.B.pts > st.A.pts ? "B" : "N"; }
const butNeeded = m => m.bar === "nouveaux" || m.bar === "progressif" || S.reglages.buteurs;

/* ---------- création ---------- */
function cote(c, q) {
  if (!q) return { q: null, nom: "Équipe", coul: "b", j: [1, 2, 3, 4].map(n => ({ n, p: "" })) };
  return { q: q.id, nom: q.nom, coul: q.club ? q.club.coul : "b", club: q.club ? q.club.id : null, cn: q.club ? q.club.nom : "", niv: q.niv, j: q.j.map((id, i) => { const e = eleve(c, id); return { n: i + 1, p: e ? e.p : "", eid: id }; }) };
}
function creerMatch(c, o) {
  const qA = equipe(c, o.A), qB = equipe(c, o.B), ter = o.ter || 0, rg = S.terrains[ter] ? S.terrains[ter].regles : H4.reglesBase;
  const m = { id: uid(), cid: c ? c.id : null, sid: o.sid || null, ter, tour: o.tour || 0, A: cote(c, qA), B: cote(c, qB),
    off: { arb: o.arb || null, obs: o.obs || null }, bar: o.bar || S.reglages.score, rg: { extra: !!rg.extra, couloirs: S.reglages.couloirs },
    dur: o.dur || S.reglages.duree, el: 0, t0: null, ev: [], fin: false, maj: Date.now(), type: o.type || "competition" };
  if (qA && qA.club && qB && qB.club && qA.club.coul === qB.club.coul) m.B.coul = m.A.coul === "p" ? "b" : "p";
  S.matchs.push(m); save(); return m;
}
const matchsSeance = (s) => S.matchs.filter(m => m.sid === s.id).sort((a, b) => a.tour - b.tour || a.ter - b.ter);

/* ---------- rencontres d'une séance : équipes de même rang, de clubs différents ---------- */
function proposerRencontres(c, s) {
  const rangs = []; c.clubs.forEach(cl => cl.equipes.forEach((q, r) => { (rangs[r] = rangs[r] || []).push(q); }));
  const paires = []; rangs.forEach(l => { for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) paires.push([l[i], l[j]]); });
  const nEq = equipes(c).length, nT = Math.max(1, Math.min(s.ter || S.reglages.nbTer || 3, nEq >= 3 ? Math.floor(nEq / 3) : 1)), tours = []; /* une équipe libre arbitre et observe chaque match */
  for (const p of paires) { let t = tours.find(t => t.length < nT && !t.some(x => x.includes(p[0]) || x.includes(p[1]))); if (!t) { t = []; tours.push(t); } t.push(p); }
  const toutes = equipes(c), crees = [];
  tours.forEach((t, ti) => {
    const libres = toutes.filter(q => !t.some(p => p.some(x => x.id === q.id)));
    t.forEach((p, k) => {
      const off = libres.length ? libres[k % libres.length] : null;
      crees.push(creerMatch(c, { A: p[0].id, B: p[1].id, ter: k, tour: ti + 1, sid: s.id, arb: off && off.id, obs: off && off.id, type: s.mode === "amicaux" ? "amical" : "competition" }));
    });
  });
  return crees;
}

/* ---------- vue des séances ---------- */
/* la séance se prépare en 5 étapes, comme le tournoi de Tournois et défis */
const ETAPES = [["Séance", "date et temps"], ["Terrains", "règles éphémères"], ["Score", "barème et durée"], ["Rencontres", "matchs et rotations"], ["Tablettes", "QR codes et direct"]];
function besoinClasse(main, titre) {
  main.innerHTML = `<h2>${titre}</h2><div class="empty"><p>Aucune classe pour l'instant.</p><div class="row c"><button class="btn pri" id="nC">Créer une classe</button><button class="btn" id="nE">Essayer avec l'exemple</button></div></div>`;
  $("#nC").onclick = () => demander("Nom de la classe", "", v => { nouvelleClasse(v || "Nouvelle classe"); aller("classe"); });
  $("#nE").onclick = () => { const x = classeExemple(); S.classes.push(x); S.cls = x.id; save(); dessiner(); };
}
VUES.seance = function (main, arg) {
  const c = cls(); if (!c) { besoinClasse(main, "Séance"); return; }
  if (arg && typeof arg === "string" && c.seances.some(x => x.id === arg)) { c.cur = arg; save(); }
  if (typeof arg === "number") VUES.seance.k = arg;
  ARG = null; /* l'étape demandée ne vaut qu'une fois : les boutons d'étape restent libres ensuite */
  let s = seanceCourante(c), k = s ? (VUES.seance.k ?? 3) : 0;
  const ms = s ? matchsSeance(s) : [];
  const resume = i => !s ? (i ? "après la séance" : "à créer") : [esc(s.titre) + " · " + dateFr(s.date), Array.from({ length: s.ter }, (_, t) => H4.niv((S.terrains[t] || S.terrains[0]).niv).nom).join(" · "), H4.scores[S.reglages.score].nom + " · " + S.reglages.duree + " min", ms.length + " match" + (ms.length > 1 ? "s" : ""), S.direct.actif ? "direct activé" : "QR codes"][i];
  main.innerHTML = `<nav class="stn" aria-label="Étapes de la séance">${ETAPES.map(([b], i) => `<button data-k="${i}"${i === k ? ' aria-current="step"' : ""} class="${s && i < k ? "done" : ""}"${!s && i ? " disabled" : ""}><span class="sn">${i + 1}</span><span class="stt"><b>${b}</b><small>${resume(i)}</small></span></button>`).join("")}</nav><div id="eZ"></div>
  <div class="stf"><span class="stsum">${s ? esc(s.titre) + " · " + dateFr(s.date) + " · " + ms.filter(m => m.fin).length + " / " + ms.length + " matchs terminés" : "Créez d'abord la séance."}</span>${s && k < 4 ? `<button class="btn nxt" id="eN">Étape suivante : ${ETAPES[k + 1][0]}</button>` : s ? `<button class="btn nxt" id="eM">Aller aux matchs</button>` : ""}</div>`;
  $$(".stn [data-k]").forEach(b => b.onclick = () => { VUES.seance.k = +b.dataset.k; dessiner(); });
  const n = $("#eN"); if (n) n.onclick = () => { VUES.seance.k = k + 1; dessiner(); };
  const g = $("#eM"); if (g) g.onclick = () => aller("matchs");
  const z = $("#eZ");
  if (k === 0) etapeSeance(z, c, s);
  else if (k === 1) { z.innerHTML = `<div class="box"><h2>Règles des terrains</h2><div id="tZ"></div></div>`; vueTerrains($("#tZ"), s.ter); }
  else if (k === 2) etapeScore(z);
  else if (k === 3) etapeRencontres(z, c, s);
  else { z.innerHTML = `<div class="box"><h2>Tablettes des terrains</h2><div id="dZ"></div></div>`; panneauTablettes($("#dZ"), c, s); }
};
function etapeSeance(z, c, s) {
  const d = s || (etapeSeance.d = etapeSeance.d && etapeSeance.d.cid === c.id ? etapeSeance.d : { cid: c.id, date: auj(), titre: "Séance " + (c.seances.length + 1), mode: "competition", ter: S.reglages.nbTer });
  z.innerHTML = `<div class="g2"><div class="box"><div class="hd2"><h2>${s ? "La séance" : "Nouvelle séance"}</h2>${c.seances.length ? `<select id="sCh" style="width:auto">${c.seances.slice().reverse().map(x => `<option value="${x.id}"${s && s.id === x.id ? " selected" : ""}>${esc(x.titre)} · ${dateFr(x.date)}</option>`).join("")}</select>` : ""}</div>
   <label class="fld"><span>Titre</span><input id="sT" value="${esc(d.titre)}"></label>
   <div class="g2"><label class="fld"><span>Date</span><input id="sD" type="date" value="${d.date}"></label><label class="fld"><span>Terrains</span><select id="sN">${[1, 2, 3].map(n => `<option${n === d.ter ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
   <div class="row mt">${s ? `<button class="btn pri" id="sOk">Enregistrer</button><button class="btn" id="sNew">Nouvelle séance</button><button class="btn dan" id="sDel">Supprimer la séance</button>` : `<button class="btn pri" id="sOk">Créer la séance</button>`}</div></div>
   <div class="box"><h2>Temps de la séquence</h2><div class="g3" id="sM" style="grid-template-columns:minmax(0,1fr)">${H4Modes.map(([m, t, txt, cl]) => `<button class="col" data-m="${m}" style="text-align:left;${d.mode === m ? "border-color:var(--ru);background:color-mix(in srgb,var(--ru) 7%,var(--sf))" : ""}"><b style="font:700 21px/1.1 var(--display)">${t}</b><span class="small mute">${txt}</span></button>`).join("")}</div></div></div>`;
  $$("#sM [data-m]").forEach(b => b.onclick = () => { d.mode = b.dataset.m; d.titre = $("#sT").value.trim() || d.titre; d.date = $("#sD").value || d.date; d.ter = +$("#sN").value; save(); etapeSeance(z, c, s); });
  const sc = $("#sCh"); if (sc) sc.onchange = () => { c.cur = sc.value; save(); dessiner(); };
  $("#sOk").onclick = () => {
    d.titre = $("#sT").value.trim() || d.titre; d.date = $("#sD").value || auj(); d.ter = +$("#sN").value;
    if (!s) { d.id = uid(); delete d.cid; etapeSeance.d = null; c.seances.push(d); c.cur = d.id; VUES.seance.k = 1; } else toast("Séance enregistrée.");
    save(); dessiner();
  };
  const nw = $("#sNew"); if (nw) nw.onclick = () => { c.cur = null; const x = { id: uid(), date: auj(), titre: "Séance " + (c.seances.length + 1), mode: "competition", ter: S.reglages.nbTer }; c.seances.push(x); c.cur = x.id; save(); VUES.seance.k = 0; dessiner(); toast("Nouvelle séance créée : réglez-la."); };
  const dl = $("#sDel"); if (dl) dl.onclick = () => confirmer("Supprimer la séance et ses matchs ?", () => { S.matchs = S.matchs.filter(x => x.sid !== s.id); c.seances = c.seances.filter(x => x !== s); c.cur = null; save(); VUES.seance.k = 0; dessiner(); }, "Supprimer");
}
function etapeScore(z) {
  const R = S.reglages;
  z.innerHTML = `<div class="g2"><div class="box"><h2>Gagner avec la manière</h2>
   <div class="g2" id="rS" style="gap:10px">${Object.entries(H4.scores).map(([k, v]) => `<button class="col" data-s="${k}" style="text-align:left;${R.score === k ? "border-color:var(--ru);background:color-mix(in srgb,var(--ru) 7%,var(--sf))" : ""}"><b style="font:700 20px/1.1 var(--display)">${v.nom}</b><span class="small mute">${v.txt}</span></button>`).join("")}</div>
   <label class="fld mt"><span>Points de club : victoire ; nul ; défaite</span><input id="rP" value="${R.pts.join(" ; ")}"></label></div>
   <div class="box"><h2>Pendant le match</h2>
   <div class="g2"><label class="fld"><span>Durée d'un match (minutes)</span><input id="rD" type="number" min="1" max="30" value="${R.duree}"></label>
   <label class="fld"><span>Profils de démarquage (balles reçues)</span><input id="rF" value="${R.profils.join(" ; ")}"></label></div>
   <div class="fld"><span>Saisie des possessions</span><div class="seg" id="rM"><button data-v="boutons" class="${R.saisie === "boutons" ? "on" : ""}">Boutons</button><button data-v="trace" class="${R.saisie === "trace" ? "on" : ""}">Tracé dans les couloirs</button></div></div>
   <label class="chk"><input type="checkbox" id="rC"${R.couloirs ? " checked" : ""}><span>Noter les couloirs (multicouloirs / monocouloir)</span></label>
   <label class="chk"><input type="checkbox" id="rB"${R.buteurs ? " checked" : ""}><span>Toujours noter le buteur</span></label>
   <p class="small mute mt">Les nouveaux réglages valent pour les matchs créés ensuite. Les tablettes les reçoivent avec le QR code du terrain.</p></div></div>`;
  $$("#rS [data-s]").forEach(b => b.onclick = () => { R.score = b.dataset.s; save(); etapeScore(z); });
  $("#rP").onchange = e => { const v = e.target.value.split(/[;, ]+/).map(Number).filter(x => !isNaN(x)); if (v.length === 3) { R.pts = v; save(); } else toast("Donnez trois nombres, par exemple 3 ; 2 ; 1."); };
  $("#rD").onchange = e => { R.duree = Math.min(30, Math.max(1, +e.target.value || 6)); save(); };
  $("#rF").onchange = e => { const v = e.target.value.split(/[;, ]+/).map(Number).filter(x => !isNaN(x)); if (v.length === 2 && v[0] < v[1]) { R.profils = v; save(); } else toast("Donnez deux nombres, par exemple 5 ; 12."); };
  $("#rM").onclick = e => { const b = e.target.closest("[data-v]"); if (!b) return; R.saisie = b.dataset.v; save(); etapeScore(z); };
  $("#rC").onchange = e => { R.couloirs = e.target.checked; save(); };
  $("#rB").onchange = e => { R.buteurs = e.target.checked; save(); };
}
function etapeRencontres(z, c, s) {
  const ms = matchsSeance(s), tours = [...new Set(ms.map(m => m.tour))], nT = s.ter || S.reglages.nbTer;
  z.innerHTML = `<div class="box"><div class="hd2"><h2>Rencontres</h2><div class="row"><button class="btn sm" id="mAdd">Ajouter un match</button>${ms.length ? `<button class="btn sm gh" id="mRaz">Tout refaire</button>` : `<button class="btn sm pri" id="mAuto">Proposer les rencontres</button>`}</div></div>
   ${ms.length ? tours.map(t => `<h3 class="mt">${t ? "Rotation " + t : "Matchs"}</h3><div class="g${Math.min(nT, 3)}">${ms.filter(m => m.tour === t).map(m => carteMatch(c, m)).join("")}</div>`).join("") : `<p class="mute">Les équipes de même rang des différents clubs s'affrontent, une équipe libre arbitre et observe chaque match, et les terrains sans match accueillent les situations du mode carrière.</p>`}</div>`;
  $("#mAdd").onclick = () => ajouterMatch(c, s);
  const a = $("#mAuto"); if (a) a.onclick = () => { if (equipes(c).length < 2) { toast("Formez d'abord des équipes dans « Élèves »."); return; } proposerRencontres(c, s); dessiner(); };
  const r = $("#mRaz"); if (r) r.onclick = () => confirmer("Supprimer les matchs de cette séance et proposer de nouvelles rencontres ?", () => { S.matchs = S.matchs.filter(m => m.sid !== s.id); proposerRencontres(c, s); save(); dessiner(); }, "Tout refaire");
  liensCartes(z);
}
function liensCartes(z) {
  $$("[data-m]", z).forEach(b => b.onclick = () => aller("match", b.dataset.m));
  $$("[data-md]", z).forEach(b => b.onclick = () => confirmer("Supprimer ce match et sa saisie ?", () => { S.matchs = S.matchs.filter(m => m.id !== b.dataset.md); save(); dessiner(); }, "Supprimer"));
}
VUES.matchs = function (main) {
  const c = cls(); if (!c) { besoinClasse(main, "Matchs"); return; }
  const s = seanceCourante(c);
  if (!s) { main.innerHTML = `<h2>Matchs</h2><div class="empty"><p>Préparez d'abord une séance.</p><button class="btn pri" onclick="aller('seance',0)">Préparer la séance</button></div>`; return; }
  const ms = matchsSeance(s), tours = [...new Set(ms.map(m => m.tour))], nT = s.ter || S.reglages.nbTer;
  main.innerHTML = `<div class="hd2"><h2>Matchs · ${esc(s.titre)}</h2><div class="row"><button class="btn" id="oCpt">Compteur libre</button><button class="btn" id="oScan">Lire un QR code de résultats</button><button class="btn pri" id="oTab">Tablettes des terrains</button></div></div>
  ${ms.length ? tours.map(t => `<h3 class="mt">${t ? "Rotation " + t : "Matchs"}</h3><div class="g${Math.min(nT, 3)}">${ms.filter(m => m.tour === t).map(m => carteMatch(c, m)).join("")}</div>`).join("") : `<div class="empty"><p>Aucun match dans cette séance.</p><button class="btn pri" onclick="aller('seance',3)">Proposer les rencontres</button></div>`}`;
  $("#oCpt").onclick = () => aller("compteur");
  $("#oScan").onclick = () => scanner(lireCode);
  $("#oTab").onclick = () => aller("seance", 4);
  liensCartes(main);
};
VUES.classement = function (main) {
  const c = cls(); if (!c) { besoinClasse(main, "Classement"); return; }
  const s = seanceCourante(c), all = S.matchs.filter(m => m.cid === c.id);
  const vue = VUES.classement.v || "seance", ms = vue === "seance" && s ? matchsSeance(s) : all;
  main.innerHTML = `<div class="hd2"><h2>Classement</h2><div class="row"><div class="seg" id="cV"><button data-v="seance" class="${vue === "seance" ? "on" : ""}">${s ? esc(s.titre) : "Séance"}</button><button data-v="seq" class="${vue === "seq" ? "on" : ""}">Toute la séquence</button></div>${s ? `<button class="btn pri" id="cAff">Écran d'affichage</button>` : ""}</div></div>
  ${classementHTML(c, ms) || `<div class="empty">Formez d'abord des clubs dans « Élèves ».</div>`}`;
  $("#cV").onclick = e => { const b = e.target.closest("[data-v]"); if (b) { VUES.classement.v = b.dataset.v; dessiner(); } };
  const a = $("#cAff"); if (a) a.onclick = () => aller("affichage", s.id);
};

const H4Modes = [
  ["competition", "Compétition", "S'éprouver : la FSP est jouée en rencontres de clubs. Les observateurs recueillent les ratios de leur club.", "b"],
  ["carriere", "Carrière", "Acquérir de nouveaux pouvoirs : chacun choisit un pouvoir à travailler et gagne des médailles dans les petites boucles.", "s"],
  ["amicaux", "Matchs amicaux", "Tester ses nouveaux pouvoirs : matchs à thème et retour à la FSP avec les savoir-faire acquis.", "l"]
];
function reglesResume(r) {
  const o = H4.opts, g = (k) => (o[k].v.find(x => x[0] === r[k]) || ["", "—"])[1];
  return [g("depl"), g("contact"), g("defense"), "Tir indirect : " + g("tir").toLowerCase(), r.engGB ? "Engagement par le gardien" : "", r.extra ? "Extra-balle" : "", "Zone à " + String(r.zone).replace(".", ",") + " m", r.exclusion ? "Exclusion le temps d'une possession" : ""].filter(Boolean).join(" · ");
}
function carteMatch(c, m) {
  const st = analyse(m), off = m.off.arb ? equipe(c, m.off.arb) : null, T = S.terrains[m.ter] || { nom: "Terrain " + (m.ter + 1) };
  const etat = m.fin ? `<span class="pill s">Terminé</span>` : m.ev.length ? `<span class="pill j">En cours</span>` : `<span class="pill">À jouer</span>`;
  return `<div class="card" style="box-shadow:none"><div class="row" style="justify-content:space-between"><span class="small mute">${esc(T.nom)}</span>${etat}</div>
  <div class="mh mt"><div class="eqn" style="background:var(--${coulVar(m.A.coul)})">${esc(m.A.nom)}</div><div class="score" style="font-size:30px">${m.ev.length ? st.A.pts + " – " + st.B.pts : "–"}</div><div class="eqn" style="background:var(--${coulVar(m.B.coul)})">${esc(m.B.nom)}</div></div>
  ${off ? `<p class="small mute mt">Arbitrage et observation : ${esc(off.nom)}</p>` : ""}
  ${m.src === "tablette" ? `<p class="small mute">Reçu d'une tablette</p>` : ""}
  <div class="row mt"><button class="btn sm pri" data-m="${m.id}">${m.fin ? "Voir" : "Saisir"}</button><button class="btn sm" data-md="${m.id}">Supprimer</button></div></div>`;
}
const coulVar = k => ({ b: "bleu", p: "peche", s: "sauge", l: "lav", j: "sable", r: "rose" }[k] || "bleu");
function nouvelleSeance(c, s) {
  const neuf = !s; s = s || { id: uid(), date: auj(), titre: "Séance " + (c.seances.length + 1), mode: "competition", ter: S.reglages.nbTer };
  const m = modal(`<h2>${neuf ? "Nouvelle séance" : "Modifier la séance"}</h2><label class="fld"><span>Titre</span><input id="sT" value="${esc(s.titre)}"></label>
  <div class="g2"><label class="fld"><span>Date</span><input id="sD" type="date" value="${s.date}"></label><label class="fld"><span>Terrains</span><select id="sN">${[1, 2, 3].map(n => `<option${n === s.ter ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
  <div class="fld"><span>Temps de la séquence</span><div class="seg" id="sM">${H4Modes.map(([k, t]) => `<button data-k="${k}" class="${s.mode === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
  <div class="row end">${neuf ? "" : `<button class="btn dan" id="sDel">Supprimer</button>`}<button class="btn" data-close>Annuler</button><button class="btn pri" id="sOk">Valider</button></div>`);
  $("#sM", m).onclick = e => { const b = e.target.closest("[data-k]"); if (!b) return; s.mode = b.dataset.k; $$("#sM button", m).forEach(x => x.classList.toggle("on", x === b)); };
  $("#sOk", m).onclick = () => { s.titre = $("#sT", m).value.trim() || s.titre; s.date = $("#sD", m).value || auj(); s.ter = +$("#sN", m).value; if (neuf) c.seances.push(s); save(); closeModal(); aller("seance", s.id); };
  const d = $("#sDel", m); if (d) d.onclick = () => { closeModal(); confirmer("Supprimer la séance et ses matchs ?", () => { S.matchs = S.matchs.filter(x => x.sid !== s.id); c.seances = c.seances.filter(x => x !== s); save(); aller("seance"); }, "Supprimer"); };
}
function ajouterMatch(c, s) {
  const qs = equipes(c), opt = sel => `<option value="">—</option>` + qs.map(q => `<option value="${q.id}"${sel === q.id ? " selected" : ""}>${esc(q.club.nom)} · ${esc(q.nom)}</option>`).join("");
  const m = modal(`<h2>Ajouter un match</h2><div class="g2"><label class="fld"><span>Équipe A</span><select id="aA">${opt(qs[0] && qs[0].id)}</select></label><label class="fld"><span>Équipe B</span><select id="aB">${opt(qs[1] && qs[1].id)}</select></label></div>
  <div class="g2"><label class="fld"><span>Terrain</span><select id="aT">${Array.from({ length: s.ter || 3 }, (_, i) => `<option value="${i}">${esc((S.terrains[i] || {}).nom || "Terrain " + (i + 1))}</option>`).join("")}</select></label><label class="fld"><span>Arbitrage et observation</span><select id="aO">${opt("")}</select></label></div>
  <div class="g2"><label class="fld"><span>Score</span><select id="aS">${Object.entries(H4.scores).map(([k, v]) => `<option value="${k}"${k === S.reglages.score ? " selected" : ""}>${v.nom}</option>`).join("")}</select></label><label class="fld"><span>Durée (minutes)</span><input id="aD" type="number" min="1" max="30" value="${S.reglages.duree}"></label></div>
  <div class="row end"><button class="btn" data-close>Annuler</button><button class="btn pri" id="aOk">Ajouter</button></div>`);
  $("#aOk", m).onclick = () => { const A = $("#aA", m).value, B = $("#aB", m).value; if (A && A === B) { toast("Choisissez deux équipes différentes."); return; } const tours = matchsSeance(s).map(x => x.tour); creerMatch(c, { A, B, ter: +$("#aT", m).value, sid: s.id, tour: tours.length ? Math.max(...tours) : 1, arb: $("#aO", m).value, obs: $("#aO", m).value, bar: $("#aS", m).value, dur: +$("#aD", m).value || 6, type: s.mode === "amicaux" ? "amical" : "competition" }); closeModal(); dessiner(); };
}

/* ---------- classement des clubs ---------- */
function classementClubs(c, ms) {
  const P = S.reglages.pts, t = {};
  c.clubs.forEach(cl => t[cl.id] = { cl, pts: 0, v: 0, n: 0, d: 0, buts: 0, tirs: 0, poss: 0, possTir: 0 });
  ms.filter(m => m.fin && m.type !== "amical").forEach(m => {
    const st = analyse(m), r = resultat(m, st);
    for (const e of ["A", "B"]) { const x = t[m[e].club]; if (!x) continue; x.buts += st[e].buts; x.tirs += st[e].tirs; x.poss += st[e].poss; x.possTir += st[e].possTir; if (r === "N") { x.n++; x.pts += P[1]; } else if (r === e) { x.v++; x.pts += P[0]; } else { x.d++; x.pts += P[2]; } }
  });
  return Object.values(t).sort((a, b) => b.pts - a.pts || (b.buts - a.buts));
}
function classementHTML(c, ms) {
  if (!c.clubs.length) return "";
  const l = classementClubs(c, ms);
  return `<div class="card"><h2>Classement des clubs</h2><p class="small mute">Victoire ${S.reglages.pts[0]} points, nul ${S.reglages.pts[1]}, défaite ${S.reglages.pts[2]} : le résultat dépend de toutes les équipes du club. Les matchs amicaux ne comptent pas.</p>
  <div class="scroll"><table><thead><tr><th>Club</th><th class="n">Points</th><th class="n">V / N / D</th><th class="n">Tir / Possession</th><th class="n">But / Tir</th></tr></thead><tbody>
  ${l.map(x => `<tr><td><span class="pill ${x.cl.coul}">${esc(x.cl.nom)}</span></td><td class="n"><b>${x.pts}</b></td><td class="n">${x.v} / ${x.n} / ${x.d}</td><td class="n">${pctTxt(x.possTir, x.poss)}</td><td class="n">${pctTxt(x.buts, x.tirs)}</td></tr>`).join("")}
  </tbody></table></div></div>`;
}

/* ---------- saisie d'un match ---------- */
let CHR = null;
function tempsEcoule(m) { return m.el + (m.t0 ? Date.now() - m.t0 : 0); }
function majMatch(m) { m.maj = Date.now(); save(); if (TAB && typeof tabletteEnvoyer === "function") tabletteEnvoyer(m); else if (typeof directPublierMatch === "function") directPublierMatch(m); }
function ajouterEv(m, ev) { ev.t = Math.round(tempsEcoule(m) / 1000); if (typeof videoMarque === "function") videoMarque(m, ev); m.ev.push(ev); majMatch(m); }
const libEv = (m, ev) => {
  const n = esc(m[ev.e] ? m[ev.e].nom : ""), j = ev.j ? " (n° " + ev.j + ")" : "";
  if (ev.k === "eng") return `${n} engage`;
  if (ev.k === "perte") return `Perte de balle de ${n}`;
  if (ev.k === "excl") return `Exclusion ${n}${j}`;
  if (ev.k === "coul") return `${n} : ${ev.c >= 2 ? "plusieurs couloirs" : "un seul couloir"}`;
  if (ev.k === "trace") return `Tracé de ${n} (${ev.c} couloir${ev.c > 1 ? "s" : ""})`;
  if (ev.k === "tir") return ev.r === "but" ? `But de ${n}${j}${ev.z ? " en zone" : ""}${ev.x ? " · extra-balle" : ""}` : ev.r === "recup" ? `Tir raté de ${n}, balle récupérée` : `Tir raté de ${n}`;
  return ev.k;
};

VUES.match = function (main, id) {
  const m = S.matchs.find(x => x.id === id) || (TAB && TAB.matchs.find(x => x.id === id));
  if (!m) { main.innerHTML = `<div class="card empty">Ce match n'existe plus.</div>`; return; }
  const c = S.classes.find(x => x.id === m.cid);
  const st = analyse(m), cur = st.cur && !st.cur.fin ? st.cur : null, P = cur ? cur.e : null;
  const T = (TAB ? TAB.terrains : S.terrains)[m.ter] || { nom: "Terrain", regles: H4.reglesBase };
  const trace = S.reglages.saisie === "trace";
  const colonne = e => {
    const s = st[e], has = P === e;
    return `<div class="col ${e}${has ? " has" : ""}">
     <div class="colh"><b>${esc(m[e].nom)}</b><span class="small mute">${has ? "En attaque · " : P ? "En défense · " : ""}${m[e].j.length > 4 ? m[e].j.length + " joueurs, 4 sur le terrain · " : ""}${s.poss} poss. · ${s.tirs} tir${s.tirs > 1 ? "s" : ""}</span></div>
     ${m.fin ? "" : !P ? `<button class="btn big pri" data-eng="${e}">${esc(m[e].nom)} engage</button>` : has ? (trace ? `<p class="small mute mt">Tracez le trajet de la balle sur le terrain ci-dessous.</p>` : `<div class="acts"><button class="btn big pri" data-tir="${e}">Tir</button><button class="btn big" data-perte="${e}">Perte de balle</button></div>
       ${m.rg.couloirs ? `<div class="fld mt"><span>Couloirs de cette possession</span><div class="seg cseg" style="width:100%">${[[1, "Un seul"], [2, "Deux et plus"]].map(([v, t]) => `<button style="flex:1" data-coul="${e}" data-c="${v}" class="${cur && cur.c === v ? "on" : ""}">${t}</button>`).join("")}</div></div>` : ""}`)
       : `<button class="btn big" data-perte="${P}">Récupère la balle</button>`}
     ${m.fin ? "" : `<button class="btn sm mt bexc" data-excl="${e}">Exclusion</button>`}
     ${st.exclus[e].length ? `<div class="excl">Exclu le temps d'une possession : n° ${st.exclus[e].join(", ")} · jeu à ${Math.max(1, 4 - st.exclus[e].length)} contre ${4 - st.exclus[autre(e)].length}</div>` : ""}
     <div class="ratios"><div class="ratio"><b>${s.TP == null ? "—" : s.TP + " %"}</b><span>Tir / Possession</span></div><div class="ratio"><b>${s.BT == null ? "—" : s.BT + " %"}</b><span>But / Tir</span></div><div class="ratio"><b>${s.MM == null ? "—" : s.MM + " %"}</b><span>Multicouloirs</span></div></div>
    </div>`;
  };
  const restant = m.dur * 60000 - tempsEcoule(m);
  main.innerHTML = `
  <div class="row" style="justify-content:space-between;margin-bottom:8px"><button class="link small" id="mRet">← ${TAB ? "Matchs du terrain" : "Matchs de la séance"}</button><span class="small mute">${esc(T.nom)} · ${H4.scores[m.bar].nom}${m.rg.extra ? " · extra-balle" : ""}</span></div>
  <div class="card mcard"><div class="mh">
    <div class="eqn" style="background:var(--${coulVar(m.A.coul)})">${esc(m.A.nom)}</div>
    <div><div class="score">${st.A.pts} – ${st.B.pts}</div><div class="small mute">${st.A.buts} – ${st.B.buts} but${st.A.buts + st.B.buts > 1 ? "s" : ""}</div></div>
    <div class="eqn" style="background:var(--${coulVar(m.B.coul)})">${esc(m.B.nom)}</div></div>
    <div class="row c mt mchr"><span class="chrono" id="chr">${mmss(restant / 1000)}</span>${m.fin ? "" : `<button class="btn sm" id="cGo">${m.t0 ? "Pause" : "Lancer le chrono"}</button>`}<button class="btn sm" id="cFilm">Filmer</button></div>
  </div>
  <div id="filmZone"></div>
  <div class="pad">${colonne("A")}${colonne("B")}</div>
  ${trace && !m.fin ? `<div class="card mt"><div class="row" style="justify-content:space-between"><b>Tracé de la balle</b><span class="small mute">${esc(m.A.nom)} attaque vers la droite, ${esc(m.B.nom)} vers la gauche</span></div><div class="terrain mt" id="ter"><canvas width="900" height="450"></canvas></div></div>` : ""}
  <div class="g2 mt">
   <div class="card"><div class="row" style="justify-content:space-between"><b>Déroulé</b>${m.ev.length && !m.fin ? `<button class="btn sm" id="mUndo">Annuler la dernière saisie</button>` : ""}</div>
    <div class="log mt">${m.ev.slice().reverse().map(ev => `<div><span class="mute">${mmss(ev.t || 0)}</span> · ${libEv(m, ev)}</div>`).join("") || `<p class="mute">Choisissez l'équipe qui engage.</p>`}</div></div>
   <div class="card"><b>Fin du match</b>
    ${m.fin ? `<p class="mt">Match terminé. ${resultat(m, st) === "N" ? "Match nul." : "Victoire de " + esc(m[resultat(m, st)].nom) + "."}</p><div class="row"><button class="btn" id="mRe">Reprendre la saisie</button>${TAB ? "" : `<button class="btn" id="mBil">Voir le bilan</button>`}</div>`
      : `<p class="small mute mt">Terminez quand l'arbitre siffle la fin : le résultat compte pour le club${TAB ? " et part chez l'enseignant" : ""}.</p><button class="btn ok bfin" id="mFin">Terminer le match</button>`}
    ${TAB ? `<div class="mt small" id="tabEnv">${tabletteEtat(m)}</div>` : ""}</div>
  </div>`;
  $("#mRet").onclick = () => { if (TAB) { aller("terrain"); return; } const c = S.classes.find(x => x.id === m.cid); if (c && m.sid) c.cur = m.sid; aller("matchs"); };
  $$("[data-eng]").forEach(b => b.onclick = () => { ajouterEv(m, { k: "eng", e: b.dataset.eng }); if (!m.t0 && !m.el) { m.t0 = Date.now(); } dessiner(); });
  $$("[data-perte]").forEach(b => b.onclick = () => { ajouterEv(m, { k: "perte", e: b.dataset.perte }); dessiner(); });
  $$("[data-coul]").forEach(b => b.onclick = () => { ajouterEv(m, { k: "coul", e: b.dataset.coul, c: +b.dataset.c }); dessiner(); });
  $$("[data-tir]").forEach(b => b.onclick = () => saisirTir(m, b.dataset.tir));
  $$("[data-excl]").forEach(b => b.onclick = () => choisirJoueur(m, b.dataset.excl, "Qui est exclu le temps d'une possession ?", j => { ajouterEv(m, { k: "excl", e: b.dataset.excl, j }); dessiner(); }));
  const u = $("#mUndo"); if (u) u.onclick = () => { m.ev.pop(); majMatch(m); dessiner(); };
  const g = $("#cGo"); if (g) g.onclick = () => { if (m.t0) { m.el += Date.now() - m.t0; m.t0 = null; } else m.t0 = Date.now(); majMatch(m); dessiner(); };
  $("#cFilm").onclick = () => { if (typeof filmerMatch === "function") filmerMatch(m, $("#filmZone")); };
  const f = $("#mFin"); if (f) f.onclick = () => confirmer("Terminer le match ?", () => terminerMatch(m), "Terminer");
  const r = $("#mRe"); if (r) r.onclick = () => { m.fin = false; majMatch(m); dessiner(); };
  const bl = $("#mBil"); if (bl) bl.onclick = () => aller("bilan");
  if (trace && !m.fin) traceTerrain(m, st);
  clearInterval(CHR); CHR = setInterval(() => { const z = $("#chr"); if (!z || VUE !== "match") { clearInterval(CHR); return; } const r = m.dur * 60000 - tempsEcoule(m); z.textContent = mmss(r / 1000); if (r <= 0 && m.t0) { m.el = m.dur * 60000; m.t0 = null; save(); bip(); toast("Temps écoulé : l'arbitre peut siffler la fin."); dessiner(); } }, 500);
  if (typeof filmReattacher === "function") filmReattacher(m, $("#filmZone"));
};
function bip() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.value = .15; o.start(); o.stop(a.currentTime + .6); } catch (e) {} }
function terminerMatch(m) {
  if (m.t0) { m.el += Date.now() - m.t0; m.t0 = null; }
  m.fin = true;
  const c = S.classes.find(x => x.id === m.cid);
  if (c && !m.rolesComptes) { /* rôles tenus : arbitre et observateur pour l'équipe libre */
    const q = m.off.arb && equipe(c, m.off.arb);
    if (q) q.j.forEach(id => { const r = c.roles[id] = c.roles[id] || {}; r.arb = (r.arb || 0) + 1; r.obs = (r.obs || 0) + 1; });
    m.rolesComptes = true;
  }
  majMatch(m); dessiner();
}
function choisirJoueur(m, e, titre, ok, sansNom) {
  const j = m[e].j.length ? m[e].j : [1, 2, 3, 4].map(n => ({ n, p: "" }));
  const mm = modal(`<h2>${titre}</h2><p class="mute">${esc(m[e].nom)}</p><div class="nums">${j.map(x => `<button data-n="${x.n}">${x.n}${x.p && !sansNom ? `<br><span class="small" style="font-weight:500">${esc(x.p)}</span>` : ""}</button>`).join("")}<button data-n="">Je ne sais pas</button></div><div class="row end mt"><button class="btn" data-close>Annuler</button></div>`);
  $$("[data-n]", mm).forEach(b => b.onclick = () => { closeModal(); ok(b.dataset.n ? +b.dataset.n : null); });
}
function saisirTir(m, e, depuisTrace) {
  const mm = modal(`<h2>Tir de ${esc(m[e].nom)}</h2><div class="g3">
   <button class="btn big ok" data-r="but">But</button><button class="btn big" data-r="rate">Raté, balle perdue</button><button class="btn big" data-r="recup">Raté, balle récupérée</button></div>
   <div class="row end mt"><button class="btn" data-close>Annuler</button></div>`);
  $$("[data-r]", mm).forEach(b => b.onclick = () => {
    if (b.dataset.r !== "but") { closeModal(); ajouterEv(m, { k: "tir", e, r: b.dataset.r }); dessiner(); return; }
    detailsBut(m, e);
  });
}
function detailsBut(m, e) {
  const besoinJ = butNeeded(m), besoinZ = m.bar === "zone", besoinX = m.rg.extra;
  const ev = { k: "tir", e, r: "but", z: besoinZ ? 1 : 0, j: null, x: false };
  const j = m[e].j.length ? m[e].j : [1, 2, 3, 4].map(n => ({ n, p: "" }));
  const mm = modal(`<h2>But de ${esc(m[e].nom)}</h2>
   ${besoinZ ? `<div class="fld"><span>Où ?</span><div class="seg" id="bZ"><button data-z="1" class="on">En zone favorable de marque</button><button data-z="0">Ailleurs</button></div></div>` : ""}
   ${besoinX ? `<div class="fld"><span>Comment ? (extra-balle)</span><div class="seg" id="bX"><button data-x="ca">Contre-attaque (1 passe au plus)</button><button data-x="mrb">Montée de balle (2 passes et plus)</button><button data-x="pl" class="on">Attaque placée</button></div></div>` : ""}
   ${besoinJ ? `<div class="fld"><span>Buteur</span><div class="nums" id="bJ">${j.map(x => `<button data-n="${x.n}">${x.n}${x.p ? `<br><span class="small" style="font-weight:500">${esc(x.p)}</span>` : ""}</button>`).join("")}</div></div>` : ""}
   <div class="row end mt"><button class="btn" data-close>Annuler</button><button class="btn pri" id="bOk">Valider le but</button></div>`);
  const z = $("#bZ", mm); if (z) z.onclick = x => { const b = x.target.closest("[data-z]"); if (!b) return; ev.z = +b.dataset.z; $$("[data-z]", mm).forEach(y => y.classList.toggle("on", y === b)); };
  const xx = $("#bX", mm); if (xx) xx.onclick = x => { const b = x.target.closest("[data-x]"); if (!b) return; ev.ty = b.dataset.x; ev.x = b.dataset.x !== "pl"; $$("[data-x]", mm).forEach(y => y.classList.toggle("on", y === b)); };
  const jj = $("#bJ", mm); if (jj) jj.onclick = x => { const b = x.target.closest("[data-n]"); if (!b) return; ev.j = +b.dataset.n; $$("#bJ button", mm).forEach(y => y.classList.toggle("on", y === b)); $$("#bJ button", mm).forEach(y => y.style.background = y === b ? "var(--sauge)" : ""); };
  $("#bOk", mm).onclick = () => { closeModal(); ajouterEv(m, ev); if (ev.x) toast("Extra-balle : " + m[e].nom + " garde la balle face à une défense placée."); dessiner(); };
}

/* ---------- tracé dans les couloirs (façon GribouillisEPS) ---------- */
function traceTerrain(m, st) {
  const box = $("#ter"), cv = $("canvas", box), cx = cv.getContext("2d"), W = cv.width, H = cv.height;
  if (!cx) return;
  const fond = () => {
    cx.clearRect(0, 0, W, H); const ink = getComputedStyle(document.body).color;
    cx.strokeStyle = ink; cx.globalAlpha = .35; cx.lineWidth = 2;
    for (const y of [H / 3, 2 * H / 3]) { cx.setLineDash([10, 8]); cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); }
    cx.setLineDash([]); cx.beginPath(); cx.moveTo(W / 2, 0); cx.lineTo(W / 2, H); cx.stroke();
    for (const x of [0, W]) { cx.beginPath(); cx.arc(x, H / 2, H * .3, 0, Math.PI * 2); cx.stroke(); }
    cx.globalAlpha = 1;
    const anc = st.posses.filter(p => p.tr.length).slice(-6);
    anc.forEach(p => { cx.strokeStyle = p.e === "A" ? "#5f8fbf" : "#c98a62"; cx.globalAlpha = p === st.cur ? .95 : .35; cx.lineWidth = 4; p.tr.forEach(l => { cx.beginPath(); l.forEach(([x, y], i) => i ? cx.lineTo(x * W, y * H) : cx.moveTo(x * W, y * H)); cx.stroke(); }); });
    cx.globalAlpha = 1;
  };
  fond();
  let pts = null; const pos = ev => { const r = cv.getBoundingClientRect(); return [Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))]; };
  cv.onpointerdown = ev => { const P = st.cur && !st.cur.fin ? st.cur.e : null; if (!P) { toast("Choisissez d'abord l'équipe qui engage."); return; } cv.setPointerCapture(ev.pointerId); pts = [pos(ev)]; };
  cv.onpointermove = ev => { if (!pts) return; const p = pos(ev), q = pts[pts.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < .008) return; pts.push(p); cx.strokeStyle = st.cur.e === "A" ? "#3c6488" : "#9a5a33"; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(q[0] * W, q[1] * H); cx.lineTo(p[0] * W, p[1] * H); cx.stroke(); };
  cv.onpointerup = () => {
    if (!pts) return; const l = pts.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]); pts = null;
    if (l.length < 2) { fond(); return; }
    const e = st.cur.e, avant = st.cur.tr.flat(), bandes = new Set(avant.concat(l).map(([, y]) => Math.min(2, Math.floor(y * 3))));
    const mm = modal(`<h2>Fin du tracé de ${esc(m[e].nom)}</h2><p class="mute">${bandes.size} couloir${bandes.size > 1 ? "s" : ""} utilisé${bandes.size > 1 ? "s" : ""} depuis le début de la possession.</p>
    <div class="g2"><button class="btn big" data-f="cons">Balle conservée</button><button class="btn big" data-f="perte">Perte de balle</button><button class="btn big" data-f="rate">Tir raté, balle perdue</button><button class="btn big" data-f="recup">Tir raté, balle récupérée</button></div>
    <button class="btn big ok" data-f="but">But</button><div class="row end mt"><button class="btn" id="tAnn">Effacer ce tracé</button></div>`);
    $("#tAnn", mm).onclick = () => { closeModal(); dessiner(); };
    $$("[data-f]", mm).forEach(b => b.onclick = () => {
      const f = b.dataset.f; m.ev.push({ k: "trace", e, pts: l, c: bandes.size, t: Math.round(tempsEcoule(m) / 1000) });
      if (f === "cons") { closeModal(); majMatch(m); dessiner(); return; }
      if (f === "perte") { closeModal(); ajouterEv(m, { k: "perte", e }); dessiner(); return; }
      if (f === "rate" || f === "recup") { closeModal(); ajouterEv(m, { k: "tir", e, r: f }); dessiner(); return; }
      detailsBut(m, e);
    });
  };
}

/* ---------- compteur libre (façon MultiCompteur) et observation individuelle ---------- */
const PRESETS = [
  { nom: "Possession, tir, but", crit: ["Possession", "Tir", "But"], n: 2, txt: "Tir / Possession et But / Tir en pourcentage." },
  { nom: "Goal à goal", crit: ["But", "Tir raté"], n: 2, txt: "+ quand c'est but, − quand le tir est raté : pourcentage direct." },
  { nom: "Balles reçues", crit: ["Balle reçue"], n: 4, txt: "Démarquage : 0 à 5 = fantôme, 6 à 11 = intermittent du spectacle, 12 et plus = super partenaire.", profil: true },
  { nom: "Bons choix du porteur", crit: ["Bon choix", "Choix à revoir"], n: 4, txt: "+ choix pertinent, − choix non pertinent : pourcentage de bons choix." },
  { nom: "Voleur de ballon", crit: ["Passe adverse", "Interception"], n: 2, txt: "Interceptions / passes de l'adversaire direct." }
];
VUES.compteur = function (main, cid) {
  let k = cid ? S.compteurs.find(x => x.id === cid) : null;
  if (!k) {
    main.innerHTML = `<div class="hd2"><h2>Compteur libre</h2><button class="link" onclick="aller(TAB?'terrain':'seance')">← Retour</button></div>
    <p>Comme MultiCompteur : c'est vous qui choisissez ce que l'élève observe. Un ou deux critères, revus à chaque séance, valent mieux qu'une avalanche de chiffres.</p>
    <div class="g3">${PRESETS.map((p, i) => `<div class="card"><h3>${p.nom}</h3><p class="small">${p.txt}</p><button class="btn pri" data-p="${i}">Ouvrir</button></div>`).join("")}
    <div class="card"><h3>Sur mesure</h3><p class="small">Vos critères, de 2 à 5 équipes ou joueurs.</p><button class="btn pri" id="kPer">Créer</button></div></div>
    ${S.compteurs.length ? `<div class="card mt"><h2>Comptages enregistrés</h2><table><tbody>${S.compteurs.slice().reverse().slice(0, 20).map(x => `<tr><td>${dateFr(x.date)}</td><td>${esc(x.nom)}</td><td class="n"><button class="btn sm" data-k="${x.id}">Ouvrir</button></td></tr>`).join("")}</tbody></table></div>` : ""}`;
    $$("[data-p]").forEach(b => b.onclick = () => configCompteur(PRESETS[+b.dataset.p]));
    $("#kPer").onclick = () => configCompteur({ nom: "Mon compteur", crit: ["Critère 1", "Critère 2"], n: 2 });
    $$("[data-k]").forEach(b => b.onclick = () => aller("compteur", b.dataset.k));
    return;
  }
  const tot = k.ent.map(e => e.v);
  main.innerHTML = `<div class="hd2"><h2>${esc(k.nom)}</h2><div class="row"><button class="btn sm" id="kRaz">Remettre à zéro</button><button class="btn sm" onclick="aller('compteur')">Terminer</button></div></div>
  <div class="g${Math.min(k.ent.length, 4)}">${k.ent.map((e, i) => `<div class="card" style="background:color-mix(in srgb,var(--${coulVar(COULS[i % COULS.length][0])}) 45%,var(--sf))"><h3>${esc(e.nom)}</h3>
   ${k.crit.map((cr, j) => `<div class="row" style="justify-content:space-between;margin-top:8px"><span><b style="font-size:26px">${e.v[j]}</b> ${esc(cr)}</span><span class="row"><button class="btn sm" data-m="${i}.${j}">−</button><button class="btn pri" style="min-width:64px;min-height:56px;font-size:22px" data-p="${i}.${j}">+</button></span></div>`).join("")}
   ${k.crit.length >= 2 ? `<div class="ratios" style="grid-template-columns:repeat(${k.crit.length - 1},minmax(0,1fr))">${k.crit.slice(1).map((cr, j) => `<div class="ratio"><b>${k.pc === "part" ? pctTxt(e.v[j + 1], e.v[0] + e.v[j + 1]) : pctTxt(e.v[j + 1], e.v[j])}</b><span>${esc(cr)} / ${esc(k.pc === "part" ? "total" : k.crit[j])}</span></div>`).join("")}</div>` : ""}
   ${k.profil ? `<div class="mt"><span class="pill s">${profil(e.v[0])}</span></div>` : ""}</div>`).join("")}</div>
  <p class="small mute mt">${esc(k.txt || "")}</p>`;
  const bump = (s, d) => { const [i, j] = s.split(".").map(Number); k.ent[i].v[j] = Math.max(0, k.ent[i].v[j] + d); save(); dessiner(); };
  $$("[data-p]").forEach(b => b.onclick = () => bump(b.dataset.p, 1));
  $$("[data-m]").forEach(b => b.onclick = () => bump(b.dataset.m, -1));
  $("#kRaz").onclick = () => confirmer("Remettre tous les compteurs à zéro ?", () => { k.ent.forEach(e => e.v = e.v.map(() => 0)); save(); dessiner(); }, "Remettre à zéro");
};
function profil(n) { const [a, b] = S.reglages.profils; return n <= a ? "Fantôme" : n < b ? "Intermittent du spectacle" : "Super partenaire"; }
function configCompteur(p) {
  const c = cls(), qs = equipes(c);
  const mm = modal(`<h2>${esc(p.nom)}</h2><label class="fld"><span>Nom</span><input id="kN" value="${esc(p.nom)}"></label>
  <label class="fld"><span>Critères, un par ligne (3 au plus)</span><textarea id="kC">${p.crit.join("\n")}</textarea></label>
  <label class="fld"><span>Qui compte-t-on ? Une équipe ou un joueur par ligne</span><textarea id="kE">${p.n === 4 && qs[0] ? qs[0].j.map((id, i) => (i + 1) + " " + ((eleve(c, id) || {}).p || "")).join("\n") : qs.slice(0, p.n).map(q => q.nom).join("\n") || (p.n === 4 ? "Joueur 1\nJoueur 2\nJoueur 3\nJoueur 4" : "Équipe A\nÉquipe B")}</textarea></label>
  ${qs.length ? `<label class="fld"><span>Remplir avec une équipe</span><select id="kQ"><option value="">—</option>${qs.map(q => `<option value="${q.id}">${esc(q.nom)} (ses joueurs)</option>`).join("")}</select></label>` : ""}
  <div class="row end"><button class="btn" data-close>Annuler</button><button class="btn pri" id="kOk">Commencer</button></div>`);
  const q = $("#kQ", mm); if (q) q.onchange = () => { const x = qs.find(z => z.id === q.value); if (x) $("#kE", mm).value = x.j.map((id, i) => (i + 1) + " " + ((eleve(c, id) || {}).p || "")).join("\n"); };
  $("#kOk", mm).onclick = () => {
    const crit = $("#kC", mm).value.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 3), ent = $("#kE", mm).value.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 5);
    if (!crit.length || !ent.length) { toast("Il faut au moins un critère et une ligne à compter."); return; }
    const k = { id: uid(), date: auj(), cid: c ? c.id : null, nom: $("#kN", mm).value.trim() || p.nom, crit, txt: p.txt, profil: !!p.profil, pc: p.nom === "Bons choix du porteur" || p.nom === "Goal à goal" ? "part" : "", ent: ent.map(n => ({ nom: n, v: crit.map(() => 0) })) };
    S.compteurs.push(k); save(); closeModal(); aller("compteur", k.id);
  };
}
