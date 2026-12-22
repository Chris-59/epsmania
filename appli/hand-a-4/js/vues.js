/* Hand à 4 · Copyright (C) 2026 Christophe Honthaas · SPDX-License-Identifier: GPL-3.0-or-later
   Accueil, réglages, forme scolaire de pratique, terrains, situations, sources. */
"use strict";
const TERRAIN_SVG = `<svg viewBox="0 0 400 210" role="img" aria-label="Terrain de hand à 4 : demi-terrain de hand en travers, deux cibles avec leur zone, trois couloirs, 4 contre 4" style="width:100%;height:auto">
 <rect x="4" y="4" width="392" height="202" rx="14" fill="var(--sauge)" stroke="currentColor" stroke-opacity=".25"/>
 <line x1="4" y1="71" x2="396" y2="71" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="7 6"/><line x1="4" y1="139" x2="396" y2="139" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="7 6"/>
 <line x1="200" y1="4" x2="200" y2="206" stroke="currentColor" stroke-opacity=".35"/>
 <path d="M4 45 A62 62 0 0 1 4 165" fill="var(--sable)" stroke="currentColor" stroke-opacity=".35"/><path d="M396 45 A62 62 0 0 0 396 165" fill="var(--sable)" stroke="currentColor" stroke-opacity=".35"/>
 <rect x="4" y="88" width="9" height="34" fill="currentColor" opacity=".55"/><rect x="387" y="88" width="9" height="34" fill="currentColor" opacity=".55"/>
 ${[[110, 40], [150, 120], [95, 160], [30, 105]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="var(--bleu)" stroke="var(--bleuf)" stroke-width="2"/>`).join("")}
 ${[[290, 60], [250, 140], [320, 160], [370, 105]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="var(--peche)" stroke="var(--pechef)" stroke-width="2"/>`).join("")}
 <path d="M150 120 Q200 60 250 40 T330 95" fill="none" stroke="var(--bleuf)" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>
 <text x="14" y="22" font-size="12" fill="currentColor" opacity=".7">couloir</text><text x="14" y="92" font-size="12" fill="currentColor" opacity=".7">couloir</text><text x="14" y="160" font-size="12" fill="currentColor" opacity=".7">couloir</text>
 <text x="328" y="200" font-size="12" fill="currentColor" opacity=".7">zone ± 5 m</text></svg>`;

VUES.accueil = function (main) {
  const c = cls(), ms = c ? S.matchs.filter(m => m.cid === c.id) : [], s = seanceCourante(c);
  const tirs = ms.reduce((a, m) => { const st = analyse(m); return a + st.A.tirs + st.B.tirs; }, 0), buts = ms.reduce((a, m) => { const st = analyse(m); return a + st.A.buts + st.B.buts; }, 0);
  const marqueurs = c ? (() => { const { el } = cumul(c, ms); return Object.values(el).filter(x => x.buts > 0).length; })() : 0;
  main.innerHTML = `
  <div class="hero"><div>
    <h2>Tous traverseurs, <span>tous marqueurs</span></h2>
    <p class="lead">Le hand à 4 de Pascale Jeannin et Yoann Tomaszower fait jouer toute la classe en 4 contre 4. Les élèves observateurs saisissent chaque match sur la tablette de leur terrain : possessions, tirs, buts, couloirs. Les ratios arrivent chez vous en direct, et la vidéo différée aide chacun à se revoir.</p>
    <div class="row">${S.classes.some(x => x.ex) ? "" : `<button class="btn pri" id="aEx">▶ Essayer avec l'exemple (24 élèves)</button>`}<button class="btn" id="aCls">${c ? "Mes élèves et mes clubs" : "Préparer ma classe"}</button>${c && c.clubs.length ? `<button class="btn" id="aSea">${s ? "Reprendre la séance" : "Préparer la séance"}</button>` : ""}</div>
  </div>
  <div class="blk"><h3>Ce que l'outil change</h3>
    <b>Un fil rouge mesuré</b><p>Tir / Possession, But / Tir et multicouloirs, calculés à partir d'une seule saisie.</p>
    <b>Des données qui arrivent seules</b><p>Une tablette par terrain, les saisies en direct chez l'enseignant, ou par QR code sans Internet.</p>
    <b>Gagner avec la manière</b><p>Bonus des nouveaux buteurs, zone favorable, clubs : chacun compte pour le collectif.</p>
  </div></div>
  ${c ? `<div class="box"><div class="hd2"><h3>${esc(c.nom)}</h3><span class="pill">${c.eleves.length} élève${c.eleves.length > 1 ? "s" : ""} · ${c.clubs.length} club${c.clubs.length > 1 ? "s" : ""} · ${c.seances.length} séance${c.seances.length > 1 ? "s" : ""}</span></div>
    <div class="g4"><div class="kpi"><b>${ms.filter(m => m.fin).length}</b><span>matchs terminés</span></div><div class="kpi"><b>${tirs}</b><span>tirs observés</span></div><div class="kpi"><b>${pctTxt(buts, tirs)}</b><span>But / Tir de la classe</span></div><div class="kpi"><b>${marqueurs} / ${c.eleves.length}</b><span>élèves ont marqué</span></div></div>
    <div class="row mt"><button class="btn" data-go="matchs">Saisir des matchs</button><button class="btn" data-go="bilan">Voir le bilan</button>${c.ex ? `<button class="btn gh sm" id="aDelEx">Supprimer l'exemple</button>` : ""}</div></div><div class="sp"></div>` : ""}
  <div class="steps4">
    <div class="box"><span class="num">1</span><h3>Votre classe</h3><p class="small">Saisissez les prénoms ; l'appli forme des clubs de 2 ou 3 équipes mixtes de 4, et numérote les joueurs.</p></div>
    <div class="box"><span class="num">2</span><h3>La séance</h3><p class="small">Compétition, carrière ou matchs amicaux ; règles éphémères de chaque terrain ; score « gagner avec la manière » ; rencontres et rotations.</p></div>
    <div class="box"><span class="num">3</span><h3>Au bord du terrain</h3><p class="small">Une tablette par terrain : chrono, tirs, pertes, couloirs, extra-balle, exclusions. Miroir différé pour se revoir.</p></div>
    <div class="box"><span class="num">4</span><h3>Après la séance</h3><p class="small">Classement des clubs, médailles des pouvoirs, évolution des ratios, élèves qui n'ont pas encore marqué, repères AFL.</p></div>
  </div>
  <div class="box" style="margin-top:16px"><div class="hd2"><h3>Tablettes des terrains</h3></div>
    <p>Chaque tablette scanne le QR code de son terrain : elle reçoit les matchs, les règles et les numéros des joueurs. Deux observateurs saisissent, un qui dicte et un qui touche l'écran.</p>
    <div class="liveband${S.direct.actif ? " on" : ""}"><div><b>Transfert direct${S.direct.actif ? " : activé" : ""}</b><span class="small">Chaque saisie arrive seule dans « Matchs » et « Classement », sans scanner de QR code (Internet nécessaire, aucun prénom en ligne).</span></div><button class="btn ${S.direct.actif ? "" : "pri"}" id="aDir">${S.direct.actif ? "Voir le direct" : "Activer"}</button></div>
    <div class="row"><button class="btn gold" id="aScan">Je suis sur la tablette d'un terrain : lire le QR code</button></div>
  </div>`;
  const ex = $("#aEx"); if (ex) ex.onclick = () => { const x = classeExemple(); S.classes.push(x); S.cls = x.id; save(); aller("classe"); };
  $("#aCls").onclick = () => aller("classe");
  const sa = $("#aSea"); if (sa) sa.onclick = () => aller("seance", s ? 3 : 0);
  const de = $("#aDelEx"); if (de) de.onclick = () => confirmer("Supprimer la classe d'exemple et ses matchs ?", () => { S.matchs = S.matchs.filter(m => m.cid !== c.id); S.classes = S.classes.filter(x => x !== c); S.cls = S.classes[0] ? S.classes[0].id : null; save(); dessiner(); }, "Supprimer");
  $$("[data-go]", main).forEach(b => b.onclick = () => aller(b.dataset.go));
  $("#aDir").onclick = () => { if (!c) { aller("classe"); return; } if (s) terrainsDirect(c, s); else aller("seance", 0); };
  $("#aScan").onclick = () => scanner(lireCode);
};

VUES.fsp = function (main, onglet) {
  onglet = onglet || "fsp";
  main.innerHTML = `<div class="hd2"><h2>Le principe</h2>
   <div class="seg" id="fO">${[["fsp", "FSP et niveaux"], ["sit", "Situations"], ["sources", "Sources"]].map(([k, t]) => `<button data-o="${k}" class="${onglet === k ? "on" : ""}">${t}</button>`).join("")}</div></div><div id="fZ"></div>`;
  $("#fO").onclick = e => { const b = e.target.closest("[data-o]"); if (b) aller("fsp", b.dataset.o); };
  const z = $("#fZ");
  if (onglet === "fsp") {
    z.innerHTML = `<div class="hero"><div class="card"><span class="pill b">Objet d'enseignement</span><h2 class="mt">Construire collectivement une situation favorable de tir, pour que toutes et tous traversent la défense adverse et marquent.</h2>
     <p class="small mute">Fil rouge : traverser un rideau défensif en s'engageant dans l'espace libre pour accéder à la zone favorable de marque et à la situation favorable de tir (P. Jeannin, atelier AEEPS 2025).</p></div>
     <div class="card"><h3>Trois ratios pour observer le fil rouge</h3><div class="ratios" style="grid-template-columns:minmax(0,1fr)">
      <div class="ratio" style="text-align:left"><b>Tir / Possession</b><span>La traversée : l'équipe transforme-t-elle ses possessions en tirs ?</span></div>
      <div class="ratio" style="text-align:left"><b>But / Tir</b><span>La marque : la situation de tir construite est-elle favorable ?</span></div>
      <div class="ratio" style="text-align:left"><b>Multicouloirs / Monocouloir</b><span>Le collectif : l'équipe utilise-t-elle la largeur ?</span></div></div></div></div>
    <h2>Une FSP générique, habillée selon le niveau</h2>
    <div class="g4">${H4.niveaux.map(n => `<div class="card"><span class="pill ${n.coul}">${n.nom}</span><ul class="small">${n.regles.map(r => `<li>${r}</li>`).join("")}</ul><p class="small"><b>On observe :</b> ${n.obs}</p><p class="small"><b>Axe de transformation :</b> ${n.axe}</p></div>`).join("")}</div>
    <div class="sp"></div><h2>Les 8 contraintes emblématiques</h2>
    <div class="g4">${H4.contraintes.map((k, i) => `<div class="card"><span class="pill">${i + 1}</span><h3 class="mt">${k.nom}</h3><p class="small">${k.txt}</p><p class="small mute">${k.src}</p></div>`).join("")}</div>
    <div class="sp"></div><div class="g3">${H4.contextes.map(([a, b, d]) => `<div class="card"><span class="pill l">${b}</span><h3 class="mt">${a}</h3><p class="small">${d}</p></div>`).join("")}</div>
    <div class="sp"></div><div class="g3"><div class="card"><h3>Joueur</h3><p class="small">Traverseur, marqueur, voleur de ballon, gardien. Le pouvoir d'agir.</p></div><div class="card"><h3>Arbitre</h3><p class="small">Lit le jeu, applique les règles, régule. Le pouvoir de juger.</p></div><div class="card"><h3>Observateur</h3><p class="small">Recueil chiffré sur la tablette, retour à l'équipe. Le pouvoir de voir.</p></div></div>
    <p class="small mute mt">Rotation des rôles : la coopération est assidue (personne n'en est exempté) et équitable (chacun a droit aux rôles actifs), Bourbousson et Baron (2026).</p>`;
  } else if (onglet === "ter") vueTerrains(z);
  else if (onglet === "sit") {
    z.innerHTML = `<p>La FSP est la grande boucle ; les situations sont les petites boucles qui font le détour, pour revenir à la FSP avec plus de pouvoirs. « À trop changer les situations, on ne change pas les élèves » (Testevuide et Ubaldi, 2024).</p>
    <div class="g2">${H4.situations.map(s => { const p = H4.pouvoirs.find(x => x.id === s.pouvoir); return `<div class="card sit"><div class="row" style="justify-content:space-between"><h3>${s.nom}</h3><span>${s.boucle ? `<span class="pill b">Petite boucle ${s.boucle}</span> ` : ""}<span class="pill ${p.coul}">${p.nom}</span></span></div><p class="small mute">${s.ctx}</p>
      <dl><dt>But</dt><dd>${s.but}</dd><dt>Dispositif</dt><dd>${s.disp}</dd><dt>Règles</dt><dd>${s.regles}</dd><dt>Score</dt><dd>${s.score}</dd><dt>Observable</dt><dd>${s.obs}</dd></dl>
      ${s.src ? `<p class="small mute mt">Source : ${s.src}</p>` : ""}</div>`; }).join("")}</div>`;
  } else vueSources(z);
};
function vueTerrains(z) {
  z.innerHTML = `<p>« Les règles sont éphémères » : chaque terrain a son niveau et ses règles, et on les fait évoluer quand presque tous maîtrisent. Les tablettes des terrains reçoivent ces règles avec le QR code.</p>
  <div class="g3">${S.terrains.map((T, i) => `<div class="card"><input data-tn="${i}" value="${esc(T.nom)}" style="font:700 20px 'Barlow Condensed',sans-serif;margin-bottom:8px">
   <label class="fld"><span>Niveau</span><select data-tniv="${i}">${H4.niveaux.map(n => `<option value="${n.id}"${T.niv === n.id ? " selected" : ""}>${n.nom}</option>`).join("")}</select></label>
   ${Object.entries(H4.opts).map(([k, o]) => `<label class="fld"><span>${o.nom}</span><select data-r="${i}" data-k="${k}">${o.v.map(([v, t]) => `<option value="${v}"${T.regles[k] === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>`).join("")}
   <label class="fld"><span>Zone (mètres)</span><input type="number" step=".5" min="4" max="6" data-r="${i}" data-k="zone" value="${T.regles.zone}"></label>
   ${[["engGB", "Engagement par le gardien"], ["extra", "Extra-balle"], ["exclusion", "Exclusion le temps d'une possession"], ["coin", "Jet de coin"]].map(([k, t]) => `<label class="chk"><input type="checkbox" data-rc="${i}" data-k="${k}"${T.regles[k] ? " checked" : ""}><span>${t}</span></label>`).join("")}
   <div class="row mt"><button class="btn sm" data-pre="${i}">Règles conseillées pour ce niveau</button></div></div>`).join("")}</div>
  <div class="row end mt"><button class="btn" id="tPr">Imprimer les fiches des arbitres</button></div>`;
  $$("[data-tn]", z).forEach(x => x.onchange = () => { S.terrains[+x.dataset.tn].nom = x.value.trim() || S.terrains[+x.dataset.tn].nom; save(); });
  $$("[data-tniv]", z).forEach(x => x.onchange = () => { S.terrains[+x.dataset.tniv].niv = x.value; save(); });
  $$("[data-r]", z).forEach(x => x.onchange = () => { const T = S.terrains[+x.dataset.r]; T.regles[x.dataset.k] = x.dataset.k === "zone" ? Math.min(6, Math.max(4, +x.value || 5)) : x.value; save(); });
  $$("[data-rc]", z).forEach(x => x.onchange = () => { S.terrains[+x.dataset.rc].regles[x.dataset.k] = x.checked; save(); });
  $$("[data-pre]", z).forEach(b => b.onclick = () => { const T = S.terrains[+b.dataset.pre]; T.regles = Object.assign({}, H4.reglesBase, H4.niv(T.niv).preset); save(); dessiner(); });
  $("#tPr").onclick = () => { const w = $("#main"); w.innerHTML = `<div class="g3">${S.terrains.map(T => `<div class="card"><h2>${esc(T.nom)}</h2><p><span class="pill">${H4.niv(T.niv).nom}</span></p><ul>${reglesResume(T.regles).split(" · ").map(r => `<li>${esc(r)}</li>`).join("")}</ul><p class="small">Exclusion : tir direct ou contact non conforme. Le joueur sort par la touche la plus proche et revient quand son équipe récupère la balle.</p></div>`).join("")}</div><div class="row end mt noprint"><button class="btn" onclick="aller('fsp','ter')">Retour</button></div>`; setTimeout(() => window.print(), 300); };
}
function vueSources(z) {
  z.innerHTML = `<div class="card"><h2>Crédits</h2><p>Hand à 4 met en application les travaux de <b>Pascale Jeannin</b> et <b>Yoann Tomaszower</b> sur le hand à 4 et le numérique éducatif. Les règles, les situations et les repères leur reviennent ; les erreurs de mise en application sont celles de l'appli.</p>
   <ul>${H4.sources.map(([a, t]) => `<li><b>${esc(a)}</b> · ${esc(t)}</li>`).join("")}</ul>
   <p class="small">${H4.applisCitees}</p>
   <p class="small mute">Application conçue par Christophe Honthaas, avec l'aide d'un assistant d'intelligence artificielle générative pour l'écriture du code. Elle ne contient aucune IA et n'envoie rien à un service d'IA. Licence GNU GPL v3 ou ultérieure.</p></div>
`;
}
