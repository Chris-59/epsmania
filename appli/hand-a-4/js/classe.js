/* Hand à 4 · Copyright (C) 2026 Christophe Honthaas · SPDX-License-Identifier: GPL-3.0-or-later
   Classes, élèves, clubs et équipes ; sauvegarde. */
"use strict";
const COULS = [["b", "Bleu"], ["p", "Pêche"], ["s", "Sauge"], ["l", "Lavande"], ["j", "Sable"], ["r", "Rose"]];

function nouvelleClasse(nom) {
  const c = { id: uid(), nom: nom || "Nouvelle classe", eleves: [], clubs: [], seances: [], carriere: {}, roles: {} };
  S.classes.push(c); S.cls = c.id; save(); return c;
}

VUES.classe = function (main) {
  const c = cls();
  if (!c) {
    main.innerHTML = `<div class="g2"><div class="box"><h2>Votre première classe</h2><p>Saisissez vos élèves, puis l'appli forme des clubs et des équipes mixtes. Vous pouvez aussi découvrir l'outil avec une classe d'exemple aux prénoms fictifs.</p>
    <div class="row mt"><button class="btn pri" id="cNew">Créer une classe</button><button class="btn" id="cEx">Ouvrir la classe d'exemple</button><button class="btn" id="cCsv">Importer un fichier CSV</button><button class="btn" id="cRest">Restaurer une sauvegarde</button></div></div>
    <div class="blk"><h3>Les clubs, au cœur du hand à 4</h3><p>Une classe compte 2 ou 3 clubs. Chaque club réunit 2 ou 3 équipes de 4, de niveaux différents. Le résultat du club compte plus que celui de l'équipe : on coopère dans le club, on collabore dans l'équipe.</p><p class="mute small">D'après P. Jeannin (conférence AEEPS 2025, partie 4/4) et S. Connac.</p></div></div>`;
    $("#cNew").onclick = () => demander("Nom de la classe", "", v => { nouvelleClasse(v || "Nouvelle classe"); dessiner(); });
    $("#cEx").onclick = () => { const x = classeExemple(); S.classes.push(x); S.cls = x.id; save(); dessiner(); };
    $("#cRest").onclick = restaurer; $("#cCsv").onclick = importerCSV;
    return;
  }
  const libres = c.eleves.filter(e => !equipes(c).some(q => q.j.includes(e.id)));
  main.innerHTML = `
  <div class="hd2"><h2>${esc(c.nom)}</h2>
   <div class="row"><button class="btn sm" id="cAdd">Nouvelle classe</button><button class="btn sm" id="cRen">Renommer</button><button class="btn sm" id="cDel">Supprimer</button></div></div>
  <div class="g2">
   <div class="card"><h2>Élèves (${c.eleves.length})</h2>
    <p class="mute small">Un élève par ligne. Ajoutez « F » ou « G » après le prénom pour équilibrer la mixité, par exemple « Inès F ». Prénom ou pseudonyme : l'appli n'a besoin de rien d'autre. Vous pouvez aussi importer un fichier CSV de Pronote, de l'ENT ou d'un tableur.</p>
    <textarea id="eTxt" placeholder="Inès F&#10;Yanis G"></textarea>
    <div class="row mt"><button class="btn pri" id="eAdd">Ajouter ces élèves</button><button class="btn" id="eCsv">Importer un fichier CSV</button></div>
    <div class="scroll mt" style="max-height:340px;overflow:auto"><table><thead><tr><th>Prénom</th><th>F / G</th><th>Équipe</th><th></th></tr></thead><tbody>
    ${c.eleves.map(e => { const q = equipes(c).find(q => q.j.includes(e.id)); return `<tr><td>${esc(e.p)}</td><td>${e.g || "—"}</td><td>${q ? `<span class="pill ${q.club.coul}">${esc(q.nom)}</span>` : `<span class="mute">—</span>`}</td><td class="n"><button class="link small" data-ed="${e.id}">modifier</button></td></tr>`; }).join("") || `<tr><td colspan="4" class="mute">Aucun élève.</td></tr>`}
    </tbody></table></div></div>
   <div class="card"><h2>Clubs et équipes</h2>
    <p class="mute small">Équipes de 4 (3 joueurs de champ et 1 gardien qui tourne), mixtes. En équipe de 5 ou 6, on joue toujours à 4 contre 4 : les 1 ou 2 remplaçants entrent à tour de rôle ; tous comptent comme buteurs. Le numéro de chaque joueur sert à la saisie et à Goal à goal.</p>
    <div class="row"><label class="fld" style="flex:1"><span>Clubs</span><select id="kN">${[2, 3, 4].map(n => `<option${n === (c.clubs.length || 2) ? " selected" : ""}>${n}</option>`).join("")}</select></label>
    <label class="fld" style="flex:1"><span>Joueurs par équipe</span><select id="kJ">${[[3, "3"], [4, "4"], [5, "5, dont 1 remplaçant"], [6, "6, dont 2 remplaçants"]].map(([n, t]) => `<option value="${n}"${n === (c.parEq || 4) ? " selected" : ""}>${t}</option>`).join("")}</select></label></div>
    <div class="row"><button class="btn pri" id="kAuto">Former les clubs et les équipes</button>${libres.length && c.clubs.length ? `<span class="pill r">${libres.length} élève${libres.length > 1 ? "s" : ""} sans équipe</span>` : ""}</div>
    <p class="mute small mt">L'appli mélange les élèves en équilibrant filles et garçons. Ensuite, déplacez un élève avec « modifier », et réglez le niveau de chaque équipe.</p></div>
  </div>
  <div class="sp"></div>
  <div class="g${Math.min(Math.max(c.clubs.length, 2), 3)}">${c.clubs.map(cl => `<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0"><span class="pill ${cl.coul}" style="font-size:20px">${esc(cl.nom)}</span></h2><button class="link small" data-cl="${cl.id}">modifier</button></div>
    ${cl.equipes.map(q => `<div class="mt"><div class="row" style="justify-content:space-between"><b>${esc(q.nom)}${q.j.length > 4 ? ` <span class="small mute" style="font-weight:500">· 4 sur le terrain, ${q.j.length - 4} remplaçant${q.j.length > 5 ? "s" : ""}</span>` : ""}</b><select data-niv="${q.id}" style="width:auto;padding:5px 8px">${H4.niveaux.map(n => `<option value="${n.id}"${q.niv === n.id ? " selected" : ""}>${n.nom}</option>`).join("")}</select></div>
      <div class="small">${q.j.map((id, i) => { const e = eleve(c, id); return e ? `<span class="pill">${i + 1} · ${esc(e.p)}</span>` : ""; }).join(" ") || `<span class="mute">Aucun joueur</span>`}</div></div>`).join("")}
    <div class="row mt"><button class="btn sm" data-qa="${cl.id}">Ajouter une équipe</button></div></div>`).join("")}</div>
  <div class="sp"></div>
  <div class="card"><h2>Sauvegarde</h2><p>Toutes les données restent dans ce navigateur. Téléchargez une sauvegarde de temps en temps, ou pour passer à un autre appareil.</p>
   <div class="row"><button class="btn" id="bSave">Télécharger une sauvegarde</button><button class="btn" id="bRest">Restaurer une sauvegarde</button></div></div>`;
  $("#cAdd").onclick = () => demander("Nom de la classe", "", v => { nouvelleClasse(v || "Nouvelle classe"); dessiner(); });
  $("#cRen").onclick = () => demander("Nom de la classe", c.nom, v => { if (v) { c.nom = v; save(); dessiner(); } });
  $("#cDel").onclick = () => confirmer(`Supprimer la classe « ${esc(c.nom)} », ses séances et ses matchs ? Les vidéos de l'appareil restent dans Vidéo.`, () => { S.matchs = S.matchs.filter(m => m.cid !== c.id); S.classes = S.classes.filter(x => x !== c); S.cls = S.classes[0] ? S.classes[0].id : null; save(); dessiner(); }, "Supprimer");
  $("#eAdd").onclick = () => {
    const l = $("#eTxt").value.split(/\n|;/).map(x => x.trim()).filter(Boolean); if (!l.length) return;
    for (const x of l) { const m = x.match(/^(.*?)[\s,]+([FGfg])$/); c.eleves.push({ id: uid(), p: (m ? m[1] : x).trim(), g: m ? m[2].toUpperCase() : "" }); }
    save(); toast(l.length + " élève" + (l.length > 1 ? "s ajoutés" : " ajouté") + "."); dessiner();
  };
  $$("[data-ed]").forEach(b => b.onclick = () => editerEleve(c, eleve(c, b.dataset.ed)));
  $$("[data-cl]").forEach(b => b.onclick = () => editerClub(c, c.clubs.find(x => x.id === b.dataset.cl)));
  $$("[data-qa]").forEach(b => b.onclick = () => { const cl = c.clubs.find(x => x.id === b.dataset.qa); cl.equipes.push({ id: uid(), nom: cl.nom.replace(/^Club /, "") + " " + (cl.equipes.length + 1), niv: "deb", j: [] }); save(); dessiner(); });
  $$("[data-niv]").forEach(s => s.onchange = () => { const q = c.clubs.flatMap(x => x.equipes).find(x => x.id === s.dataset.niv); q.niv = s.value; save(); });
  $("#kAuto").onclick = () => { const go = () => { c.parEq = +$("#kJ").value; formerClubs(c, +$("#kN").value, c.parEq); save(); dessiner(); }; if (c.clubs.length) confirmer("Refaire les clubs et les équipes ? Les équipes actuelles sont remplacées ; les matchs déjà joués sont gardés.", go, "Refaire"); else go(); };
  $("#bSave").onclick = sauvegarder; $("#bRest").onclick = restaurer; $("#eCsv").onclick = importerCSV;
};

function formerClubs(c, nClubs, parEq) {
  const melange = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const F = melange(c.eleves.filter(e => e.g === "F")), G = melange(c.eleves.filter(e => e.g === "G")), X = melange(c.eleves.filter(e => e.g !== "F" && e.g !== "G"));
  const ordre = []; while (F.length || G.length) { if (F.length) ordre.push(F.shift()); if (G.length) ordre.push(G.shift()); } ordre.push(...X);
  const nEq = Math.max(nClubs, Math.round(c.eleves.length / parEq)); const parClub = Math.max(1, Math.round(nEq / nClubs));
  const noms = ["Club A", "Club B", "Club C", "Club D"];
  c.clubs = []; for (let k = 0; k < nClubs; k++) { const cl = { id: uid(), nom: noms[k], coul: COULS[k][0], equipes: [] }; for (let r = 0; r < parClub; r++) cl.equipes.push({ id: uid(), nom: noms[k].slice(-1) + (r + 1), niv: "deb", j: [] }); c.clubs.push(cl); }
  const toutes = c.clubs.flatMap(cl => cl.equipes); /* distribution en serpentin pour équilibrer */
  ordre.forEach((e, i) => { const tour = Math.floor(i / toutes.length), k = i % toutes.length; toutes[tour % 2 ? toutes.length - 1 - k : k].j.push(e.id); });
}
function editerEleve(c, e) {
  const qs = equipes(c), q0 = qs.find(q => q.j.includes(e.id));
  const m = modal(`<h2>${esc(e.p)}</h2><label class="fld"><span>Prénom ou pseudonyme</span><input id="eP" value="${esc(e.p)}"></label>
  <label class="fld"><span>F / G</span><select id="eG"><option value="">—</option><option${e.g === "F" ? " selected" : ""}>F</option><option${e.g === "G" ? " selected" : ""}>G</option></select></label>
  <label class="fld"><span>Équipe</span><select id="eQ"><option value="">Sans équipe</option>${qs.map(q => `<option value="${q.id}"${q0 && q0.id === q.id ? " selected" : ""}>${esc(q.club.nom)} · ${esc(q.nom)}</option>`).join("")}</select></label>
  <div class="row end"><button class="btn dan" id="eDel">Retirer de la classe</button><button class="btn" data-close>Annuler</button><button class="btn pri" id="eOk">Valider</button></div>`);
  $("#eOk", m).onclick = () => {
    e.p = $("#eP", m).value.trim() || e.p; e.g = $("#eG", m).value;
    const nq = $("#eQ", m).value; c.clubs.forEach(cl => cl.equipes.forEach(q => { if (q.id !== nq) q.j = q.j.filter(x => x !== e.id); else if (!q.j.includes(e.id)) q.j.push(e.id); }));
    save(); closeModal(); dessiner();
  };
  $("#eDel", m).onclick = () => { closeModal(); confirmer(`Retirer ${esc(e.p)} de la classe ?`, () => { c.eleves = c.eleves.filter(x => x !== e); c.clubs.forEach(cl => cl.equipes.forEach(q => q.j = q.j.filter(x => x !== e.id))); save(); dessiner(); }, "Retirer"); };
}
function editerClub(c, cl) {
  const m = modal(`<h2>${esc(cl.nom)}</h2><label class="fld"><span>Nom du club</span><input id="kNom" value="${esc(cl.nom)}"></label>
  <label class="fld"><span>Couleur</span><select id="kCoul">${COULS.map(([k, t]) => `<option value="${k}"${cl.coul === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>
  ${cl.equipes.map(q => `<label class="fld"><span>Nom de l'équipe</span><div class="row"><input data-qn="${q.id}" value="${esc(q.nom)}" style="flex:1"><button class="btn sm" data-qd="${q.id}">Supprimer</button></div></label>`).join("")}
  <div class="row end"><button class="btn dan" id="kDel">Supprimer le club</button><button class="btn" data-close>Annuler</button><button class="btn pri" id="kOk">Valider</button></div>`);
  $$("[data-qd]", m).forEach(b => b.onclick = () => { cl.equipes = cl.equipes.filter(q => q.id !== b.dataset.qd); save(); closeModal(); dessiner(); });
  $("#kOk", m).onclick = () => { cl.nom = $("#kNom", m).value.trim() || cl.nom; cl.coul = $("#kCoul", m).value; $$("[data-qn]", m).forEach(i => { const q = cl.equipes.find(x => x.id === i.dataset.qn); if (q) q.nom = i.value.trim() || q.nom; }); save(); closeModal(); dessiner(); };
  $("#kDel", m).onclick = () => { closeModal(); confirmer(`Supprimer le club « ${esc(cl.nom)} » ? Ses élèves restent dans la classe, sans équipe.`, () => { c.clubs = c.clubs.filter(x => x !== cl); save(); dessiner(); }, "Supprimer"); };
}
function sauvegarder() { telecharger("Hand a 4 sauvegarde " + auj() + ".json", JSON.stringify(S), "application/json"); }
function restaurer() {
  const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
  i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (!d || d.v !== 1 || !Array.isArray(d.classes)) throw 0; confirmer("Remplacer toutes les données de ce navigateur par cette sauvegarde ?", () => { localStorage.setItem(CLE, JSON.stringify(d)); charger(); toast("Sauvegarde restaurée."); dessiner(); }, "Remplacer"); } catch (e) { toast("Ce fichier n'est pas une sauvegarde de Hand à 4."); } };
  i.click();
}

/* ---------- Import CSV des classes (même lecture que dans Allure juste) ---------- */
const normCSV = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
function roleEntete(cell) {
  const t = normCSV(cell); if (!t) return null;
  if (/^(prenom|prenoms|prenom usuel|first ?name|given name)$/.test(t)) return "prenom";
  if (/^(nom|noms|nom de famille|nom d usage|nom usuel|last ?name|surname)$/.test(t)) return "nom";
  if (/^(eleve|eleves|nom complet|nom et prenom|nom prenom|prenom nom|identite|name|full name|participant)$/.test(t)) return "complet";
  if (/^(sexe|genre|sex|gender|f g|g f|fille garcon|f m)$/.test(t)) return "sexe";
  if (/^(classe|classes|groupe|groupes|division|div|section|class)$/.test(t)) return "classe";
  return null;
}
function decoderCSV(buf) { let t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder("windows-1252").decode(buf); } return t.replace(/^\uFEFF/, ""); }
function separateurCSV(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim()).slice(0, 15); let best = "", bs = 0;
  for (const sep of [";", "\t", ","]) {
    const counts = lines.map(l => { let n = 0, q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) n++; } return n; });
    const w = counts.filter(x => x > 0).length; if (!w) continue;
    const sc = w / lines.length * 10; if (sc > bs) { bs = sc; best = sep; }
  }
  return bs >= 5 ? best : "";
}
function lireCSV(text, sep) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"' && cell.trim() === "") { q = true; cell = ""; }
    else if (sep && ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  row.push(cell); rows.push(row);
  return rows.map(r => r.map(x => x.replace(/\s+/g, " ").trim())).filter(r => r.some(x => x !== ""));
}
const sexeCSV = v => { const t = normCSV(v); return /^(f|fille|feminin|femme|female|w)$/.test(t) ? "F" : /^(g|m|h|garcon|masculin|homme|male)$/.test(t) ? "G" : ""; };
function devinerRoles(rows, entete) {
  const nc = Math.max(...rows.map(r => r.length)), roles = Array(nc).fill("ignorer");
  if (entete) { const vu = new Set(); for (let k = 0; k < nc; k++) { const r = roleEntete(rows[0][k]); if (r && !vu.has(r)) { roles[k] = r; vu.add(r); } } return roles; }
  const data = rows.slice(0, 40), col = k => data.map(r => r[k] || "").filter(Boolean), noms = [];
  for (let k = 0; k < nc; k++) {
    const v = col(k); if (!v.length) continue;
    if (!roles.includes("sexe") && v.every(x => sexeCSV(x))) { roles[k] = "sexe"; continue; }
    if (v.filter(x => /^[\p{L}][\p{L}'’\- ]*$/u.test(x)).length >= v.length * .8) noms.push(k);
  }
  if (noms.length === 1) roles[noms[0]] = "complet";
  else if (noms.length >= 2) { const [a, b] = noms, maj = k => col(k).filter(x => x === x.toUpperCase()).length; if (maj(b) > maj(a)) { roles[b] = "nom"; roles[a] = "prenom"; } else { roles[a] = "nom"; roles[b] = "prenom"; } }
  if (!roles.some(r => r !== "ignorer") && nc) roles[0] = "complet";
  return roles;
}
const capCSV = s => s.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
function nomCSV(r, roles, fmt) {
  const get = role => { const i = roles.indexOf(role); return i >= 0 ? (r[i] || "").trim() : ""; };
  const nom = get("nom"), pre = get("prenom"), comp = get("complet");
  if (!nom && !pre) return comp; if (!pre) return nom; if (!nom) return pre;
  const na = nom === nom.toUpperCase() ? capCSV(nom) : nom;
  return fmt === "pi" ? pre + " " + na.charAt(0).toUpperCase() + "." : fmt === "pn" ? pre + " " + na : pre;
}
let IMP = null;
function importerCSV() {
  const i = document.createElement("input"); i.type = "file"; i.accept = ".csv,.txt,text/csv,text/plain";
  i.onchange = async () => { const f = i.files[0]; if (!f) return; debutImport(decoderCSV(await f.arrayBuffer()), f.name); };
  i.click();
}
function debutImport(text, source) {
  const rows = lireCSV(text, separateurCSV(text));
  if (!rows.length) { toast("Aucune ligne lisible dans ce fichier."); return; }
  const entete = rows.length > 1 && rows[0].some(x => roleEntete(x));
  const c = cls();
  IMP = { rows, entete, source, roles: devinerRoles(rows, entete), fmt: "p", cible: c ? "ajouter" : "nouvelle", div: "" };
  if (IMP.roles.includes("nom") && IMP.roles.includes("prenom")) { const l = calculImport(); if (new Set(l.map(x => x.p)).size < l.length) IMP.fmt = "pi"; }
  vueImport();
}
function lignesImport() { return IMP.entete ? IMP.rows.slice(1) : IMP.rows; }
function divisionsImport() { const ci = IMP.roles.indexOf("classe"); return ci >= 0 ? [...new Set(lignesImport().map(r => r[ci] || "").filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr", { numeric: true })) : []; }
function calculImport() {
  const ci = IMP.roles.indexOf("classe"), si = IMP.roles.indexOf("sexe"), out = [];
  lignesImport().forEach(r => {
    const d = ci >= 0 ? (r[ci] || "") : "";
    if (IMP.cible !== "parDiv" && IMP.div && d !== IMP.div) return;
    const p = nomCSV(r, IMP.roles, IMP.fmt).replace(/\s+/g, " ").trim().slice(0, 40); if (!p) return;
    out.push({ p, g: si >= 0 ? sexeCSV(r[si]) : "", d });
  });
  return out;
}
function vueImport() {
  const nc = Math.max(...IMP.rows.map(r => r.length)), divs = divisionsImport(), c = cls();
  if (IMP.cible === "parDiv" && divs.length < 2) IMP.cible = c ? "ajouter" : "nouvelle";
  const liste = calculImport(), nF = liste.filter(x => x.g === "F").length, nG = liste.filter(x => x.g === "G").length;
  const RL = [["ignorer", "Ignorer"], ["prenom", "Prénom"], ["nom", "Nom"], ["complet", "Nom complet"], ["sexe", "F / G"], ["classe", "Classe"]];
  const cibles = [...(c ? [["ajouter", "Ajouter à " + c.nom]] : []), ["nouvelle", "Créer une classe"], ...(divs.length > 1 ? [["parDiv", "Une classe par division (" + divs.length + ")"]] : [])];
  const m = modal(`<h2>Importer une classe</h2><p class="small mute">${esc(IMP.source)} · ${IMP.rows.length} ligne${IMP.rows.length > 1 ? "s" : ""}. Vérifiez le rôle de chaque colonne.</p>
   <label class="chk"><input type="checkbox" id="iHead"${IMP.entete ? " checked" : ""}><span>La première ligne contient les titres des colonnes</span></label>
   <div class="scroll mt"><table><thead><tr>${Array.from({ length: nc }, (_, k) => `<th><select data-icol="${k}" style="min-width:110px;padding:5px 8px">${RL.map(([v, t]) => `<option value="${v}"${IMP.roles[k] === v ? " selected" : ""}>${t}</option>`).join("")}</select></th>`).join("")}</tr></thead>
   <tbody>${IMP.rows.slice(0, 4).map(r => `<tr>${Array.from({ length: nc }, (_, k) => `<td class="small">${esc(r[k] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
   <div class="g2 mt">
    ${IMP.roles.includes("nom") && IMP.roles.includes("prenom") ? `<label class="fld"><span>Nom affiché dans l'appli</span><select id="iFmt">${[["p", "Prénom"], ["pi", "Prénom N."], ["pn", "Prénom Nom"]].map(([v, t]) => `<option value="${v}"${IMP.fmt === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
    ${divs.length > 1 && IMP.cible !== "parDiv" ? `<label class="fld"><span>Division à importer</span><select id="iDiv"><option value="">Toutes (${divs.length})</option>${divs.map(x => `<option${x === IMP.div ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>` : ""}
   </div>
   <div class="fld mt"><span>Où ranger ces élèves</span><div class="seg" style="width:100%">${cibles.map(([v, t]) => `<button style="flex:1" data-icib="${v}" class="${IMP.cible === v ? "on" : ""}">${esc(t)}</button>`).join("")}</div></div>
   <p class="mt"><b>${liste.length} élève${liste.length > 1 ? "s" : ""}</b>${nF + nG ? ` · ${nF} F, ${nG} G` : ""}${liste.length ? " : " + esc(liste.slice(0, 6).map(x => x.p).join(", ")) + (liste.length > 6 ? "…" : "") : ""}</p>
   ${IMP.roles.includes("sexe") ? "" : `<p class="small mute">Sans colonne F / G, vous pourrez l'indiquer ensuite avec « modifier » ; les équipes restent formées au hasard.</p>`}
   <div class="row end mt"><button class="btn" data-close>Annuler</button><button class="btn pri" id="iOk"${liste.length ? "" : " disabled"}>Importer ${liste.length} élève${liste.length > 1 ? "s" : ""}</button></div>`, true);
  $("#iHead", m).onchange = e => { IMP.entete = e.target.checked; IMP.roles = devinerRoles(IMP.rows, IMP.entete); vueImport(); };
  $$("[data-icol]", m).forEach(s => s.onchange = () => { const k = +s.dataset.icol; if (s.value !== "ignorer") IMP.roles = IMP.roles.map(r => r === s.value ? "ignorer" : r); IMP.roles[k] = s.value; vueImport(); });
  const f = $("#iFmt", m); if (f) f.onchange = () => { IMP.fmt = f.value; vueImport(); };
  const d = $("#iDiv", m); if (d) d.onchange = () => { IMP.div = d.value; vueImport(); };
  $$("[data-icib]", m).forEach(b => b.onclick = () => { IMP.cible = b.dataset.icib; vueImport(); });
  $("#iOk", m).onclick = appliquerImport;
}
function appliquerImport() {
  const liste = calculImport(); if (!liste.length) return;
  const ajoute = (c, l) => { const vu = new Set(c.eleves.map(e => e.p)); let n = 0; l.forEach(x => { if (vu.has(x.p)) return; vu.add(x.p); c.eleves.push({ id: uid(), p: x.p, g: x.g }); n++; }); return n; };
  let n = 0, nc = 0;
  if (IMP.cible === "parDiv") {
    divisionsImport().forEach(dv => { const c = nouvelleClasse(dv); n += ajoute(c, liste.filter(x => x.d === dv)); nc++; });
  } else if (IMP.cible === "nouvelle") {
    const nom = IMP.div || (divisionsImport().length === 1 ? divisionsImport()[0] : IMP.source.replace(/\.(csv|txt)$/i, "").replace(/_/g, " ").slice(0, 40)) || "Nouvelle classe";
    n = ajoute(nouvelleClasse(nom), liste); nc = 1;
  } else n = ajoute(cls(), liste);
  IMP = null; save(); closeModal(); aller("classe");
  toast(n + " élève" + (n > 1 ? "s importés" : " importé") + (nc > 1 ? " dans " + nc + " classes" : nc ? " dans une nouvelle classe" : "") + ".");
}
