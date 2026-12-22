/* Hand à 4 · Copyright (C) 2026 Christophe Honthaas · SPDX-License-Identifier: GPL-3.0-or-later
   Bilan de la séquence, tous marqueurs, rôles, évaluation (repères à ajuster), carrière et médailles, écran d'affichage. */
"use strict";

/* statistiques cumulées par équipe et par élève */
function cumul(c, ms) {
  const eq = {}, el = {};
  equipes(c).forEach(q => eq[q.id] = { q, mj: 0, v: 0, n: 0, d: 0, poss: 0, possTir: 0, tirs: 0, buts: 0, multi: 0, mono: 0, pts: 0 });
  c.eleves.forEach(e => el[e.id] = { e, buts: 0, mj: 0 });
  ms.filter(m => m.ev.length).forEach(m => {
    const st = analyse(m), r = resultat(m, st);
    for (const s of ["A", "B"]) {
      const x = eq[m[s].q], t = st[s];
      if (x) { x.mj++; x.poss += t.poss; x.possTir += t.possTir; x.tirs += t.tirs; x.buts += t.buts; x.multi += t.multi; x.mono += t.mono; x.pts += t.pts; if (m.fin && m.type !== "amical") { if (r === "N") x.n++; else if (r === s) x.v++; else x.d++; } }
      m[s].j.forEach(p => { if (p.eid && el[p.eid]) el[p.eid].mj++; });
      Object.entries(t.butsPar).forEach(([n, b]) => { const p = m[s].j.find(z => z.n === +n); if (p && p.eid && el[p.eid]) el[p.eid].buts += b; });
    }
  });
  return { eq, el };
}
/* ratios d'une équipe (ou d'un club) séance par séance */
function serie(c, filtre, k) {
  return c.seances.slice().sort((a, b) => a.date.localeCompare(b.date)).map(s => {
    let a = 0, b = 0;
    matchsSeance(s).filter(m => m.ev.length).forEach(m => { const st = analyse(m); for (const e of ["A", "B"]) if (filtre(m[e])) { const t = st[e]; if (k === "TP") { a += t.possTir; b += t.poss; } else if (k === "BT") { a += t.buts; b += t.tirs; } else { a += t.multi; b += t.multi + t.mono; } } });
    return { s, v: b ? Math.round(100 * a / b) : null };
  });
}
function courbes(lignes, titre) {
  const W = 760, H = 240, g = 38, n = Math.max(1, ...lignes.map(l => l.pts.length));
  const x = i => g + (n === 1 ? (W - 2 * g) / 2 : i * (W - 2 * g) / (n - 1)), y = v => H - 28 - v * (H - 50) / 100;
  const coul = { b: "#5f8fbf", p: "#c98a62", s: "#6f9f78", l: "#8c7cc0", j: "#b39a3f", r: "#c06a78" };
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titre)}">`;
  [0, 25, 50, 75, 100].forEach(v => svg += `<line x1="${g}" x2="${W - g}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity=".12"/><text x="${g - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${v} %</text>`);
  (lignes[0] ? lignes[0].pts : []).forEach((p, i) => svg += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="currentColor" opacity=".6">${esc(p.s.date.slice(8) + "/" + p.s.date.slice(5, 7))}</text>`);
  lignes.forEach(l => { const pts = l.pts.map((p, i) => p.v == null ? null : [x(i), y(p.v)]).filter(Boolean); if (!pts.length) return; svg += `<polyline fill="none" stroke="${coul[l.coul] || "#5f8fbf"}" stroke-width="3" points="${pts.map(p => p.join(",")).join(" ")}"/>` + pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${coul[l.coul] || "#5f8fbf"}"/>`).join(""); });
  return svg + `</svg><div class="row c small">${lignes.map(l => `<span class="pill ${l.coul}">${esc(l.nom)}</span>`).join("")}</div>`;
}

VUES.bilan = function (main, onglet) {
  const c = cls();
  if (!c) { main.innerHTML = `<div class="card empty">Créez d'abord une classe.</div>`; return; }
  onglet = onglet || "seq";
  const ms = S.matchs.filter(m => m.cid === c.id), { eq, el } = cumul(c, ms);
  const buteurs = Object.values(el).filter(x => x.buts > 0).length, joues = ms.filter(m => m.ev.length);
  main.innerHTML = `<div class="hd2"><h2>Bilan · ${esc(c.nom)}</h2>
   <div class="seg" id="bO">${[["seq", "Séquence"], ["marq", "Tous marqueurs"], ["eval", "Évaluation"]].map(([k, t]) => `<button data-o="${k}" class="${onglet === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
   <div class="g4"><div class="kpi b"><b>${c.seances.length}</b><span>séances</span></div><div class="kpi p"><b>${joues.length}</b><span>matchs saisis</span></div><div class="kpi s"><b>${buteurs} / ${c.eleves.length}</b><span>élèves ont marqué</span></div><div class="kpi l"><b>${pctTxt(Object.values(eq).reduce((s, x) => s + x.buts, 0), Object.values(eq).reduce((s, x) => s + x.tirs, 0))}</b><span>But / Tir de la classe</span></div></div>
   <div class="sp"></div><div id="bZ"></div>`;
  $("#bO").onclick = e => { const b = e.target.closest("[data-o]"); if (b) aller("bilan", b.dataset.o); };
  const z = $("#bZ");
  if (onglet === "seq") {
    let k = VUES.bilan.k || "TP";
    const dessin = () => {
      $("#bC").innerHTML = courbes(c.clubs.map(cl => ({ nom: cl.nom, coul: cl.coul, pts: serie(c, side => side.club === cl.id, k) })), "Évolution des ratios");
      $$("#bK button").forEach(b => b.classList.toggle("on", b.dataset.k === k));
    };
    z.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Évolution des clubs, séance après séance</h2><div class="seg" id="bK"><button data-k="TP">Tir / Possession</button><button data-k="BT">But / Tir</button><button data-k="MM">Multicouloirs</button></div></div><div id="bC" class="mt"></div>
     <p class="small mute">Deux ratios stables sur toute la séquence plutôt qu'une « stat flash » : ce sont les repères que les élèves retrouvent d'une séance à l'autre.</p></div><div class="sp"></div>
     <div class="card"><h2>Équipes</h2><div class="scroll"><table><thead><tr><th>Équipe</th><th>Niveau</th><th class="n">Matchs</th><th class="n">V / N / D</th><th class="n">Tir / Possession</th><th class="n">But / Tir</th><th class="n">Multicouloirs</th></tr></thead><tbody>
     ${Object.values(eq).map(x => `<tr><td><span class="pill ${x.q.club.coul}">${esc(x.q.nom)}</span></td><td>${H4.niv(x.q.niv).nom}</td><td class="n">${x.mj}</td><td class="n">${x.v} / ${x.n} / ${x.d}</td><td class="n">${pctTxt(x.possTir, x.poss)}</td><td class="n">${pctTxt(x.buts, x.tirs)}</td><td class="n">${pctTxt(x.multi, x.multi + x.mono)}</td></tr>`).join("")}
     </tbody></table></div><div class="row end mt"><button class="btn" id="bCsv">Exporter les matchs (tableur)</button></div></div><div class="sp"></div>${classementHTML(c, ms)}`;
    $("#bK").onclick = e => { const b = e.target.closest("[data-k]"); if (b) { k = VUES.bilan.k = b.dataset.k; dessin(); } };
    dessin();
    $("#bCsv").onclick = () => exporterCSV(c, ms);
  } else if (onglet === "marq") {
    const l = Object.values(el).sort((a, b) => a.buts - b.buts || a.e.p.localeCompare(b.e.p));
    const zero = l.filter(x => x.buts === 0);
    z.innerHTML = `<div class="g2"><div class="card"><h2>Pas encore marqué (${zero.length})</h2><p class="small mute">L'action de marque est souvent réservée aux plus habiles. Ces élèves sont les premiers à aider : tir indirect, zone reculée, bonus des nouveaux buteurs, Goal à goal.</p>
     <div>${zero.map(x => `<span class="pill r" style="margin:3px">${esc(x.e.p)}</span>`).join("") || `<p class="note s">Tous les élèves ont marqué au moins un but. Tous marqueurs !</p>`}</div></div>
     <div class="card"><h2>Buts par élève</h2><div class="scroll" style="max-height:420px;overflow:auto"><table><thead><tr><th>Élève</th><th class="n">Matchs</th><th class="n">Buts</th><th class="n">Arbitre</th><th class="n">Observateur</th></tr></thead><tbody>
     ${l.slice().reverse().map(x => { const r = c.roles[x.e.id] || {}; return `<tr><td>${esc(x.e.p)}</td><td class="n">${x.mj}</td><td class="n"><b>${x.buts}</b></td><td class="n">${r.arb || 0}</td><td class="n">${r.obs || 0}</td></tr>`; }).join("")}</tbody></table></div>
     <p class="small mute">Les buts sont comptés quand l'observateur note le numéro du buteur.</p></div></div>`;
  } else vueEval(c, ms, eq, el, z);
};
function exporterCSV(c, ms) {
  const L = [["Date", "Séance", "Terrain", "Équipe A", "Équipe B", "Points A", "Points B", "Buts A", "Buts B", "Tir/Poss A %", "Tir/Poss B %", "But/Tir A %", "But/Tir B %", "Multicouloirs A %", "Multicouloirs B %", "Terminé"]];
  ms.forEach(m => { const s = c.seances.find(x => x.id === m.sid) || {}, st = analyse(m); L.push([s.date || "", s.titre || "", (S.terrains[m.ter] || {}).nom || "", m.A.nom, m.B.nom, st.A.pts, st.B.pts, st.A.buts, st.B.buts, st.A.TP ?? "", st.B.TP ?? "", st.A.BT ?? "", st.B.BT ?? "", st.A.MM ?? "", st.B.MM ?? "", m.fin ? "oui" : "non"]); });
  telecharger("Hand a 4 matchs " + c.nom.replace(/[\\/:*?"<>|]/g, " ") + ".csv", "\ufeff" + L.map(r => r.map(v => /[;"\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(";")).join("\n"), "text/csv;charset=utf-8");
}

/* ---------- évaluation : repères à ajuster par l'enseignant ---------- */
function vueEval(c, ms, eq, el, z) {
  const ser = q => { const s = serie(c, side => side.q === q.id, "TP"), b = serie(c, side => side.q === q.id, "BT"); const v = a => a.map(x => x.v).filter(x => x != null); const d = a => { const l = v(a); return l.length >= 2 ? l[l.length - 1] - l[0] : null; }; return { dTP: d(s), dBT: d(b) }; };
  const degre = (x, a, b, cc) => x == null ? null : x < a ? 1 : x < b ? 2 : x < cc ? 3 : 4;
  const lignes = c.eleves.map(e => {
    const q = equipes(c).find(q => q.j.includes(e.id)); if (!q) return null;
    const x = eq[q.id], tot = x.v + x.n + x.d, r = c.roles[e.id] || {}, car = c.carriere[e.id] || {};
    const afl1 = tot ? degre(100 * (x.v + x.n / 2) / tot, 25, 50, 75) : null;
    const s = ser(q), evo = s.dTP == null && s.dBT == null ? null : (s.dTP || 0) + (s.dBT || 0);
    const afl2 = degre(evo, -5, 5, 15);
    const roles = (r.arb || 0) + (r.obs || 0) + (car.coach ? 2 : 0);
    const afl3 = roles ? degre(roles, 2, 4, 6) : null;
    return { e, q, x, afl1, afl2, afl3, evo, roles, buts: el[e.id].buts };
  }).filter(Boolean);
  const deg = d => d == null ? `<span class="mute">—</span>` : `<span class="pill ${["", "r", "j", "b", "s"][d]}">Degré ${d}</span>`;
  z.innerHTML = `<div class="card"><h2>Évaluation positive et collective</h2>
   <p>Une même évaluation du collège au lycée, qui entre par le collectif. Les degrés ci-dessous sont des <b>repères calculés à partir des données</b>, à ajuster : ce n'est pas un barème officiel.</p>
   <div class="g3 mt"><div class="note b small"><b>AFL 1 · S'engager pour gagner une rencontre</b><br>Résultats de l'équipe (victoire, nul, défaite) dans les rencontres de clubs.</div>
   <div class="note s small"><b>AFL 2 · Savoir s'entraîner</b><br>Évolution des ratios Tir / Possession et But / Tir de l'équipe entre la première et la dernière séance.</div>
   <div class="note l small"><b>AFL 3 · Rôles</b><br>Rôles tenus : arbitre, observateur, et coach (médaille du pouvoir Coach).</div></div>
   <div class="scroll mt"><table><thead><tr><th>Élève</th><th>Équipe</th><th class="n">Buts</th><th>AFL 1</th><th>AFL 2</th><th>AFL 3</th></tr></thead><tbody>
   ${lignes.map(l => `<tr><td>${esc(l.e.p)}</td><td><span class="pill ${l.q.club.coul}">${esc(l.q.nom)}</span></td><td class="n">${l.buts}</td><td>${deg(l.afl1)}</td><td>${deg(l.afl2)}${l.evo != null ? ` <span class="small mute">${l.evo > 0 ? "+" : ""}${l.evo} pts</span>` : ""}</td><td>${deg(l.afl3)} <span class="small mute">${l.roles} rôle${l.roles > 1 ? "s" : ""}</span></td></tr>`).join("") || `<tr><td colspan="6" class="mute">Formez des équipes et saisissez des matchs.</td></tr>`}
   </tbody></table></div>
   <p class="small mute">Repères AFL 1 : moins de 25 % de points pris = degré 1, 25 à 50 % = 2, 50 à 75 % = 3, plus = 4. AFL 2 : somme des progrès des deux ratios, moins de −5 points = 1, −5 à +5 = 2, +5 à +15 = 3, plus = 4. AFL 3 : nombre de rôles tenus. D'après P. Jeannin (conférence AEEPS 2025, 4/4) : le moteur reste présent dans l'AFL 2, et le gardien peut entrer dans l'AFL 1 ou l'AFL 3.</p>
   <div class="row end"><button class="btn" id="eCsv">Exporter (tableur)</button></div></div>`;
  $("#eCsv").onclick = () => telecharger("Hand a 4 evaluation " + c.nom.replace(/[\\/:*?"<>|]/g, " ") + ".csv", "\ufeff" + [["Élève", "Équipe", "Buts", "AFL1", "AFL2", "AFL3", "Rôles"]].concat(lignes.map(l => [l.e.p, l.q.nom, l.buts, l.afl1 ?? "", l.afl2 ?? "", l.afl3 ?? "", l.roles])).map(r => r.join(";")).join("\n"), "text/csv;charset=utf-8");
}

/* ---------- carrière : pouvoirs et médailles ---------- */
VUES.carriere = function (main) {
  const c = cls();
  if (!c || !c.eleves.length) { main.innerHTML = `<div class="card empty">Ajoutez d'abord des élèves dans « Classe et clubs ».</div>`; return; }
  const qs = equipes(c), filtre = VUES.carriere.f || "";
  const liste = c.eleves.filter(e => !filtre || (equipe(c, filtre) || { j: [] }).j.includes(e.id));
  const pClub = cl => cl.equipes.flatMap(q => q.j).reduce((s, id) => s + H4.pouvoirs.reduce((t, p) => t + ((c.carriere[id] || {})[p.id] || 0), 0), 0);
  main.innerHTML = `<div class="hd2"><h2>Mode carrière</h2>
   <select id="cF" style="width:auto"><option value="">Toute la classe</option>${qs.map(q => `<option value="${q.id}"${filtre === q.id ? " selected" : ""}>${esc(q.nom)}</option>`).join("")}</select></div>
  <div class="g${Math.min(H4.pouvoirs.length, 3)}" style="margin-bottom:14px">${H4.pouvoirs.slice(0, 3).map(p => `<div class="card"><span class="pill ${p.coul}">${p.nom}</span><p class="small mt">${p.but}</p></div>`).join("")}</div>
  <div class="g2" style="margin-bottom:14px">${H4.pouvoirs.slice(3).map(p => `<div class="card"><span class="pill ${p.coul}">${p.nom}</span><p class="small mt">${p.but}</p></div>`).join("")}</div>
  <div class="card"><p class="small mute">Touchez une médaille pour la faire passer de « pas encore » à bronze (fragile), argent (satisfaisant) puis or (très satisfaisant). Chaque élève choisit le pouvoir qu'il travaille ; une équipe peut aussi renforcer un pouvoir où elle est déjà forte.</p>
  <div class="scroll"><table><thead><tr><th>Élève</th><th>Pouvoir choisi</th>${H4.pouvoirs.map(p => `<th style="text-align:center">${p.nom}</th>`).join("")}</tr></thead><tbody>
  ${liste.map(e => { const k = c.carriere[e.id] || {}; return `<tr><td>${esc(e.p)}</td><td><select data-ch="${e.id}" style="padding:5px 8px"><option value="">—</option>${H4.pouvoirs.map(p => `<option value="${p.id}"${k.choix === p.id ? " selected" : ""}>${p.nom}</option>`).join("")}</select></td>${H4.pouvoirs.map(p => `<td style="text-align:center"><button class="med ${H4.medailles[k[p.id] || 0][0]}" data-e="${e.id}" data-p="${p.id}" title="${H4.medailles[k[p.id] || 0][1]}">${["·", "B", "A", "O"][k[p.id] || 0]}</button></td>`).join("")}</tr>`; }).join("")}
  </tbody></table></div></div><div class="sp"></div>
  <div class="card"><h2>Médailles des clubs</h2><p class="small mute">Bronze 1 point, argent 2, or 3 : le club progresse quand chacun progresse.</p><div class="g${Math.min(Math.max(c.clubs.length, 2), 4)}">${c.clubs.map(cl => `<div class="kpi ${cl.coul}"><b>${pClub(cl)}</b><span>${esc(cl.nom)}</span></div>`).join("")}</div></div>`;
  $("#cF").onchange = e => { VUES.carriere.f = e.target.value; dessiner(); };
  $$("[data-ch]").forEach(s => s.onchange = () => { const k = c.carriere[s.dataset.ch] = c.carriere[s.dataset.ch] || {}; k.choix = s.value; save(); });
  $$(".med[data-e]").forEach(b => b.onclick = () => { const k = c.carriere[b.dataset.e] = c.carriere[b.dataset.e] || {}; k[b.dataset.p] = ((k[b.dataset.p] || 0) + 1) % 4; save(); const v = k[b.dataset.p]; b.className = "med " + H4.medailles[v][0]; b.textContent = ["·", "B", "A", "O"][v]; b.title = H4.medailles[v][1]; });
};

/* ---------- écran d'affichage (vidéoprojecteur) ---------- */
let AFF = null;
VUES.affichage = function (main, sid) {
  const c = cls(), s = c && c.seances.find(x => x.id === sid);
  if (!s) { aller("classement"); return; }
  const rendu = () => {
    if (VUE !== "affichage") { clearInterval(AFF); return; }
    const ms = matchsSeance(s), tours = [...new Set(ms.map(m => m.tour))], enCours = ms.filter(m => m.ev.length && !m.fin), t = enCours.length ? enCours[0].tour : (tours.find(t => ms.some(m => m.tour === t && !m.fin)) ?? tours[tours.length - 1]);
    const visibles = ms.filter(m => m.tour === t);
    main.innerHTML = `<div class="aff"><div class="row" style="justify-content:space-between"><h1 style="margin:0">${esc(s.titre)}${t ? " · rotation " + t : ""}</h1><button class="btn noprint" onclick="aller('classement')">Quitter l'affichage</button></div>
    <div class="g${Math.min(Math.max(visibles.length, 1), 3)} mt">${visibles.map(m => { const st = analyse(m); return `<div class="card"><div class="small mute">${esc((S.terrains[m.ter] || {}).nom || "")} ${m.fin ? "· terminé" : m.t0 ? "· " + mmss((m.dur * 60000 - tempsEcoule(m)) / 1000) : ""}</div>
      <div class="mh"><div class="eqn" style="background:var(--${coulVar(m.A.coul)})">${esc(m.A.nom)}</div><div class="score">${st.A.pts} – ${st.B.pts}</div><div class="eqn" style="background:var(--${coulVar(m.B.coul)})">${esc(m.B.nom)}</div></div>
      <div class="g2 mt">${["A", "B"].map(e => `<div class="ratios" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="ratio"><b>${st[e].TP == null ? "—" : st[e].TP + " %"}</b><span>Tir / Poss.</span></div><div class="ratio"><b>${st[e].BT == null ? "—" : st[e].BT + " %"}</b><span>But / Tir</span></div></div>`).join("")}</div></div>`; }).join("") || `<div class="card empty">Aucun match.</div>`}</div>
    <div class="sp"></div>${classementHTML(c, ms)}</div>`;
  };
  rendu(); clearInterval(AFF); AFF = setInterval(rendu, 2000);
};
