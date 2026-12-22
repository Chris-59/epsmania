/* Hand à 4 · Copyright (C) 2026 Christophe Honthaas · SPDX-License-Identifier: GPL-3.0-or-later
   Cœur : état, enregistrement dans le navigateur, outils d'affichage, fenêtres, navigation. */
"use strict";
const CLE = "hand-a-4-v1";
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pct = (a, b) => b ? Math.round(100 * a / b) : null;
const pctTxt = (a, b) => b ? pct(a, b) + " %" : "—";
const auj = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const dateFr = s => { if (!s) return ""; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }); };
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

/* ---------- état ---------- */
function etatNeuf() {
  return { v: 1, cls: null, classes: [], matchs: [], compteurs: [],
    reglages: { score: "progressif", pts: [3, 2, 1], profils: [5, 12], couloirs: true, saisie: "boutons", buteurs: true, prenoms: true, duree: 6, nbTer: 3 },
    terrains: [0, 1, 2].map(i => ({ nom: "Terrain " + (i + 1), niv: ["deb", "dbr", "cnf"][i], regles: Object.assign({}, H4.reglesBase, H4.niveaux[i].preset) })),
    direct: { lk: null, actif: false, ns: "h4" } };
}
let S;
function charger() {
  try { S = JSON.parse(localStorage.getItem(CLE)); } catch (e) { S = null; }
  if (!S || S.v !== 1) S = etatNeuf();
  const n = etatNeuf();
  for (const k in n) if (S[k] === undefined) S[k] = n[k];
  for (const k in n.reglages) if (S.reglages[k] === undefined) S.reglages[k] = n.reglages[k];
}
let saveT = null;
function save(now) {
  clearTimeout(saveT);
  const f = () => { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { toast("Le navigateur refuse d'enregistrer : la mémoire est pleine ou bloquée."); } };
  if (now) f(); else saveT = setTimeout(f, 250);
}
addEventListener("pagehide", () => save(true));
const cls = () => S.classes.find(c => c.id === S.cls) || S.classes[0] || null;
const eleve = (c, id) => (c && c.eleves.find(e => e.id === id)) || null;
const equipes = c => c ? c.clubs.flatMap(cl => cl.equipes.map(e => Object.assign({ club: cl }, e))) : [];
const equipe = (c, id) => equipes(c).find(e => e.id === id) || null;

/* ---------- fenêtres et messages ---------- */
let toastT;
function toast(t) { const z = $("#toast"); z.textContent = t; z.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => z.classList.remove("on"), 3200); }
let modalFin = null;
function modal(html, large, onClose) {
  const ov = $("#ov"), b = $("#ovb");
  b.className = "ovb" + (large ? " w" : ""); b.innerHTML = html + `<button class="ovx" data-close aria-label="Fermer">×</button>`; ov.classList.add("on");
  modalFin = onClose || null;
  const f = b.querySelector("input,select,textarea,button"); if (f && !("ontouchstart" in window)) f.focus();
  return b;
}
function closeModal() { $("#ov").classList.remove("on"); $("#ovb").innerHTML = ""; const f = modalFin; modalFin = null; if (f) f(); }
document.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeModal(); if (e.target.id === "ov") closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#ov").classList.contains("on")) closeModal(); });
function confirmer(txt, oui, libelle) {
  const m = modal(`<h2>Confirmer</h2><p>${txt}</p><div class="row end"><button class="btn" data-close>Annuler</button><button class="btn dan" id="cOui">${libelle || "Confirmer"}</button></div>`);
  $("#cOui", m).onclick = () => { closeModal(); oui(); };
}
function demander(titre, val, ok, aide) {
  const m = modal(`<h2>${titre}</h2>${aide ? `<p class="mute small">${aide}</p>` : ""}<input id="dVal" value="${esc(val || "")}"><div class="row end mt"><button class="btn" data-close>Annuler</button><button class="btn pri" id="dOk">Valider</button></div>`);
  const go = () => { const v = $("#dVal", m).value.trim(); closeModal(); ok(v); };
  $("#dOk", m).onclick = go; $("#dVal", m).onkeydown = e => { if (e.key === "Enter") go(); };
}
function telecharger(nom, contenu, type) {
  const b = contenu instanceof Blob ? contenu : new Blob([contenu], { type: type || "text/plain;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nom; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function scriptCharge(src) { return new Promise((ok, ko) => { if ($(`script[src="${src}"]`)) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }

/* ---------- navigation ---------- */
const RUB = [["accueil", "Accueil"], ["seance", "Séance"], ["matchs", "Matchs"], ["classement", "Classement"], ["video", "Vidéo"], ["carriere", "Carrière"], ["bilan", "Bilan"], ["fsp", "Le principe"], ["classe", "Élèves"]];
const VUES = {};
let VUE = "accueil", ARG = null, TAB = null; /* TAB : mode tablette d'un terrain */
function aller(v, arg) { if (TAB && !["terrain", "match", "video", "compteur"].includes(v)) v = "terrain"; VUE = v; ARG = arg == null ? null : arg; dessiner(); try { scrollTo(0, 0); } catch (e) {} }
const ongletDe = v => ({ match: "matchs", compteur: "matchs", affichage: "classement" }[v] || v);
function nav() {
  document.body.classList.toggle("tabmode", !!TAB);
  document.body.classList.toggle("aff", VUE === "affichage");
  if (TAB) {
    $("#tabh").innerHTML = `<b>${esc(TAB.nom || "Terrain")} · Hand à 4</b><div class="row"><button class="btn sm" data-v="terrain">Matchs du terrain</button><button class="btn sm" data-v="compteur">Compteur</button><button class="btn sm" data-v="video">Vidéo</button><button class="btn sm" data-v="quitter">Quitter</button></div>`;
    return;
  }
  const o = ongletDe(VUE);
  $("#nav").innerHTML = RUB.map(([k, t]) => `<button data-v="${k}" class="${o === k ? "on" : ""}"${o === k ? ' aria-current="true"' : ""}>${t}</button>`).join("");
  const sel = $("#clsSel");
  sel.innerHTML = S.classes.length ? S.classes.map(c => `<option value="${c.id}"${cls() && cls().id === c.id ? " selected" : ""}>${esc(c.nom)}</option>`).join("") + `<option value="+">+ Nouvelle classe</option>` : `<option value="+">Créer une classe</option>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("#nav [data-v], #tabh [data-v]"); if (!b) return;
  if (b.dataset.v === "quitter") { confirmer("Quitter le mode tablette ? Les matchs saisis restent sur cette tablette jusqu'à leur envoi.", () => { TAB = null; try { localStorage.removeItem(CLE + "-tab"); } catch (e) {} aller("accueil"); }, "Quitter"); return; }
  aller(b.dataset.v);
});
function dessiner() {
  nav();
  const f = VUES[VUE] || VUES.accueil;
  try { f($("#main"), ARG); } catch (e) { console.error(e); $("#main").innerHTML = `<div class="empty">Un problème d'affichage est survenu : ${esc(e.message)}.<div class="sp"></div><button class="btn" onclick="aller('accueil')">Revenir à l'accueil</button></div>`; }
  if (typeof directStatut === "function") directStatut();
}
const seanceCourante = c => c ? (c.seances.find(s => s.id === c.cur) || c.seances[c.seances.length - 1] || null) : null;
function outils() {
  $("#clsSel").onchange = e => { const v = e.target.value; if (v === "+") { demander("Nom de la classe", "", n => { if (n) { nouvelleClasse(n); aller("classe"); } else dessiner(); }); return; } S.cls = v; save(); dessiner(); };
  $("#hAff").onclick = () => { const s = seanceCourante(cls()); if (s) aller("affichage", s.id); else toast("Préparez d'abord une séance."); };
  $("#hBk").onclick = () => { const m = modal(`<h2>Sauvegarde</h2><p>Toutes les données restent dans ce navigateur. Téléchargez une sauvegarde après chaque séance, ou pour passer à un autre appareil.</p><div class="row"><button class="btn pri" id="bS">Télécharger une sauvegarde</button><button class="btn" id="bR">Restaurer une sauvegarde</button></div>`); $("#bS", m).onclick = () => { sauvegarder(); closeModal(); }; $("#bR", m).onclick = () => { closeModal(); restaurer(); }; };
  const th = () => { let t = null; try { t = localStorage.getItem(CLE + "-theme"); } catch (e) {} if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; $("#hTheme").textContent = document.documentElement.dataset.theme === "dark" ? "☀" : "🌙"; };
  $("#hTheme").onclick = () => { const sombre = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches); try { localStorage.setItem(CLE + "-theme", sombre ? "light" : "dark"); } catch (e) {} th(); };
  th();
  $("#hFull").onclick = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else (d.documentElement.requestFullscreen || (() => {})).call(d.documentElement); };
  $("#pied").addEventListener("click", e => { const b = e.target.closest("button[data-pied]"); if (!b) return; const ouvrir = b.getAttribute("aria-expanded") !== "true"; $$("#pied button[data-pied]").forEach(x => { const on = x === b && ouvrir; x.setAttribute("aria-expanded", on); document.getElementById(x.getAttribute("aria-controls")).hidden = !on; }); });
}

/* ---------- classe d'exemple (prénoms fictifs) ---------- */
function classeExemple() {
  const F = ["Inès", "Lou", "Maëlle", "Jade", "Chloé", "Nora", "Lina", "Zoé", "Léa", "Emma", "Sarah", "Manon"];
  const G = ["Yanis", "Malo", "Tom", "Noah", "Adam", "Hugo", "Sacha", "Ethan", "Louis", "Rayan", "Enzo", "Liam"];
  const el = []; for (let i = 0; i < 12; i++) { el.push({ id: uid(), p: F[i], g: "F" }); el.push({ id: uid(), p: G[i], g: "G" }); }
  const c = { id: uid(), nom: "Classe exemple (4e)", eleves: el, clubs: [], seances: [], carriere: {}, roles: {}, ex: true };
  const coul = ["b", "p"], noms = ["Club Nancy", "Club Metz"], niv = ["dbr", "deb", "deb"];
  for (let k = 0; k < 2; k++) {
    const cl = { id: uid(), nom: noms[k], coul: coul[k], equipes: [] };
    for (let r = 0; r < 3; r++) cl.equipes.push({ id: uid(), nom: noms[k].replace("Club ", "") + " " + (r + 1), niv: niv[r], j: [] });
    c.clubs.push(cl);
  }
  /* mixité : 2 filles et 2 garçons par équipe */
  let fi = 0, gi = 0;
  for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) { const e = c.clubs[k].equipes[r]; e.j = [el[2 * fi++].id, el[2 * fi++].id, el[2 * gi++ + 1].id, el[2 * gi++ + 1].id]; }
  return c;
}

/* ---------- démarrage ---------- */
function demarrer() {
  charger();
  $("#piedSrc").onclick = () => aller("fsp", "sources");
  $("#logo").onclick = () => aller(TAB ? "terrain" : "accueil");
  outils();
  if (typeof directDemarrer === "function") directDemarrer();
  const h = location.hash;
  if (typeof ouvrirAdresse === "function" && ouvrirAdresse(h)) return;
  try { const t = JSON.parse(localStorage.getItem(CLE + "-tab") || "null"); if (t) { TAB = t; aller("terrain"); return; } } catch (e) {}
  aller("accueil");
}
function vieprivee() {
  modal(`<h2>Données et vie privée</h2>
  <p>Les classes, les matchs, les médailles et les réglages restent dans ce navigateur. Il n'y a ni compte, ni publicité, ni mesure d'audience.</p>
  <p>Les vidéos enregistrées restent dans l'appareil qui a filmé. Le miroir différé n'enregistre rien. Avant de filmer, vérifiez le cadre de votre établissement sur le droit à l'image.</p>
  <p>Le transfert direct, seulement si vous l'activez, passe par la base Google Firebase d'EPS Mania (serveur en Belgique) : il n'envoie que des numéros de joueurs, des scores et des compteurs, jamais les prénoms ni les vidéos. Le bouton « Effacer les données en ligne » les supprime.</p>
  <p>Les QR codes des terrains contiennent les prénoms des joueurs, sauf si vous cochez « Numéros seulement » dans les réglages.</p>
  <p>Le bouton « Sauvegarde » (Classe et clubs) télécharge ou restaure toutes les données.</p>
  <div class="row end"><button class="btn pri" data-close>Fermer</button></div>`);
}
window.addEventListener("hashchange", () => { if (typeof ouvrirAdresse === "function") ouvrirAdresse(location.hash); });
document.addEventListener("DOMContentLoaded", demarrer);
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
