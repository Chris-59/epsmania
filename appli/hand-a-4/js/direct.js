/* Hand à 4 · Copyright (C) 2026 Christophe Honthaas · SPDX-License-Identifier: GPL-3.0-or-later
   Transfert des données : tablettes des terrains (QR code), envoi direct par la base Firebase d'EPS Mania,
   et, sans Internet, retour des résultats par QR code ou par fichier.
   Chemin dans la base : h4/<clé>/g/<terrain> = { d: texte JSON, ts } ; repli sur gpm/ si la base refuse h4/.
   Seuls passent les numéros des joueurs et les événements des matchs, jamais les prénoms ni les vidéos. */
"use strict";
const FB_URL = "https://epsmania-21a98-default-rtdb.europe-west1.firebasedatabase.app", FB_SDK = "lib/firebase/";
const DIR = { db: null, dbp: null, online: false, st: "off", subs: [], recu: 0, envT: {}, envoye: {} };
const appURL = () => location.href.split("#")[0];
/* h4/ prend la clé de 20 caractères ; gpm/ (repli) n'accepte que des clés de 24 caractères : on la complète */
const cleNs = (ns, lk) => ns === "gpm" && lk.length < 24 ? (lk + "h4h4h4h4").slice(0, 24) : lk;
function cleDirect() { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", b = new Uint8Array(20); crypto.getRandomValues(b); return Array.from(b, x => A[x % 62]).join(""); }
function dbDirect() {
  if (DIR.dbp) return DIR.dbp;
  DIR.dbp = (async () => {
    if (!window.firebase || !window.firebase.database) { await scriptCharge(FB_SDK + "firebase-app-compat.js"); await scriptCharge(FB_SDK + "firebase-database-compat.js"); }
    let app; try { app = firebase.app("h4"); } catch (e) { app = firebase.initializeApp({ databaseURL: FB_URL }, "h4"); }
    const db = firebase.database(app); db.ref(".info/connected").on("value", x => { DIR.online = x.val() === true; directStatut(); }); DIR.db = db; return db;
  })();
  DIR.dbp.catch(() => { DIR.dbp = null; DIR.st = "err"; directStatut(); });
  return DIR.dbp;
}

/* ---------- compression pour les QR codes et les adresses ---------- */
const b64u = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64u = s => { const b = atob(s.replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pack(o) {
  const t = new TextEncoder().encode(JSON.stringify(o));
  if (window.CompressionStream) { try { const z = await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer(); return "z" + b64u(new Uint8Array(z)); } catch (e) {} }
  return "j" + b64u(t);
}
async function unpack(s) {
  const k = s[0], u = unb64u(s.slice(1));
  if (k === "z") { const t = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text(); return JSON.parse(t); }
  return JSON.parse(new TextDecoder().decode(u));
}
async function qrImg(txt, px) { await scriptCharge("lib/qrcode.js"); const q = qrcode(0, "L"); q.addData(txt); q.make(); const n = q.getModuleCount(); return q.createDataURL(Math.max(2, Math.floor((px || 220) / (n + 8))), 4); }

/* ---------- côté enseignant ---------- */
function directDemarrer() { if (S.direct && S.direct.actif && S.direct.lk) ecouter(); directStatut(); $("#hLive").onclick = () => { const c = cls(); if (TAB) { aller("terrain"); return; } const s = seanceCourante(c); if (s) terrainsDirect(c, s); else { toast("Préparez d'abord une séance."); aller("seance", 0); } }; }
function directStatut() {
  const b = $("#hLive"); if (!b) return; const d = $(".dot", b), t = b.querySelector("span:last-child");
  const actif = TAB ? !!TAB.lk : S.direct.actif;
  
  d.className = "dot " + (!actif ? "" : DIR.st === "deny" || DIR.st === "err" ? "bad" : DIR.online ? "on" : "wait");
  t.textContent = !actif ? "Direct" : DIR.st === "deny" ? "Direct refusé" : DIR.online ? "En direct" + (DIR.recu && !TAB ? " · " + DIR.recu : "") : "Hors ligne";
}
async function ecouter() {
  DIR.subs.forEach(f => f()); DIR.subs = [];
  if (!S.direct.lk) return;
  try {
    const db = await dbDirect(); DIR.st = "ok";
    /* on écoute les deux chemins : une tablette passe sur gpm/ si la base refuse h4/ */
    let refus = 0;
    for (const ns of ["h4", "gpm"]) for (let i = 0; i < 3; i++) {
      const r = db.ref(ns + "/" + cleNs(ns, S.direct.lk) + "/g/" + i), f = r.on("value", x => { const v = x.val(); if (v && v.d) try { recevoir(JSON.parse(v.d), "tablette"); } catch (e) {} }, () => { if (++refus >= 6) { DIR.st = "deny"; directStatut(); } });
      DIR.subs.push(() => r.off("value", f));
    }
  } catch (e) { DIR.st = "err"; }
  directStatut();
}
function recevoir(o, src) {
  if (!o || !Array.isArray(o.ms)) return 0; let n = 0;
  for (const x of o.ms) {
    const m = S.matchs.find(z => z.id === x.id); if (!m) continue;
    if ((x.maj || 0) <= (m.maj || 0) && m.ev.length >= x.ev.length) continue;
    m.ev = x.ev; m.el = x.el || 0; m.t0 = x.run ? Date.now() : null;
    m.maj = x.maj || Date.now(); m.src = src; m.obsN = x.obsN || m.obsN;
    if (x.fin && !m.fin) { m.fin = true; const c = S.classes.find(z => z.id === m.cid); if (c && !m.rolesComptes) { const q = m.off.arb && equipe(c, m.off.arb); if (q) q.j.forEach(id => { const r = c.roles[id] = c.roles[id] || {}; r.arb = (r.arb || 0) + 1; r.obs = (r.obs || 0) + 1; }); m.rolesComptes = true; } }
    else if (!x.fin) m.fin = false;
    n++;
  }
  if (n) { DIR.recu += n; save(); if (["seance", "matchs", "classement", "affichage", "match", "bilan"].includes(VUE)) dessiner(); else directStatut(); }
  return n;
}
function directPublierMatch() { /* l'enseignant saisit lui-même : rien à envoyer */ }

function terrainsDirect(c, s) { c.cur = s.id; save(); aller("seance", 4); }
async function panneauTablettes(m, c, s) {
  const ms = matchsSeance(s), nT = s.ter || S.reglages.nbTer;
  m.innerHTML = `<p>Sur chaque terrain, la tablette des observateurs scanne le QR code du terrain, avec l'appareil photo ou avec « Lire un QR code » dans l'accueil de l'appli. Elle reçoit les matchs de ce terrain, ses règles et les numéros des joueurs.</p>
  <div class="liveband${S.direct.actif ? " on" : ""}"><div><b>Transfert direct${S.direct.actif ? " : activé" : ""}</b><span class="small">Chaque saisie d'une tablette arrive tout de suite dans « Matchs » et « Classement » (Internet nécessaire, aucun prénom en ligne). Sans Internet, la tablette affiche un QR code des résultats que vous scannez ici.</span><span id="tSt" class="small"></span></div><button class="btn ${S.direct.actif ? "" : "pri"}" id="tDir">${S.direct.actif ? "Arrêter le direct" : "Activer le direct"}</button></div>
  <label class="chk"><input type="checkbox" id="tNum"${S.reglages.prenoms ? "" : " checked"}><span>Numéros seulement sur les QR codes (sans les prénoms)</span></label>
  <div class="g${Math.min(nT, 3)} mt" id="tQR"></div>
  <div class="row end mt"><button class="btn" id="tScan">Lire un QR code de résultats</button>${S.direct.lk ? `<button class="btn dan" id="tEff">Effacer les données en ligne</button>` : ""}<button class="btn" id="tPr">Imprimer les QR codes</button></div>`;
  const st = () => { const z = $("#tSt", m); if (z) z.innerHTML = S.direct.actif ? (DIR.st === "deny" ? `<span class="dot bad"></span> La base d'EPS Mania refuse l'envoi : utilisez les QR codes des résultats.` : DIR.online ? `<span class="dot on"></span> En direct : ${DIR.recu} mise${DIR.recu > 1 ? "s" : ""} à jour reçue${DIR.recu > 1 ? "s" : ""}.` : `<span class="dot wait"></span> Connexion à la base en ligne…`) : ""; };
  const dessinerQR = async () => {
    const z = $("#tQR", m); z.innerHTML = "";
    for (let i = 0; i < nT; i++) {
      const T = S.terrains[i] || S.terrains[0], lm = ms.filter(x => x.ter === i);
      const o = { v: 1, lk: S.direct.actif ? S.direct.lk : null, ns: S.direct.ns, ter: i, nom: T.nom, cn: c.nom, rg: T.regles, niv: T.niv, sc: S.reglages.saisie, co: S.reglages.couloirs, bu: S.reglages.buteurs,
        ms: lm.map(x => ({ id: x.id, A: { nom: x.A.nom, coul: x.A.coul, j: x.A.j.map(p => ({ n: p.n, p: S.reglages.prenoms ? p.p : "" })) }, B: { nom: x.B.nom, coul: x.B.coul, j: x.B.j.map(p => ({ n: p.n, p: S.reglages.prenoms ? p.p : "" })) }, bar: x.bar, rg: x.rg, dur: x.dur, tour: x.tour, type: x.type, offN: x.off.arb ? ((equipe(c, x.off.arb) || {}).nom || "") : "" })) };
      const url = appURL() + "#t=" + await pack(o);
      let img = ""; try { img = await qrImg(url, 260); } catch (e) {}
      z.insertAdjacentHTML("beforeend", `<div class="box qrbox"><b>${esc(T.nom)}</b><div class="small" style="color:#5b6067">${lm.length} match${lm.length > 1 ? "s" : ""}</div>${img ? `<img src="${img}" alt="QR code du ${esc(T.nom)}">` : ""}<button class="link small" data-cp="${esc(url)}">Copier le lien</button></div>`);
    }
    $$("[data-cp]", z).forEach(b => b.onclick = () => navigator.clipboard.writeText(b.dataset.cp).then(() => toast("Lien copié."), () => toast("Copie impossible.")));
  };
  $("#tDir", m).onclick = () => { if (!S.direct.actif) { if (!S.direct.lk) S.direct.lk = cleDirect(); S.direct.actif = true; ecouter(); } else { S.direct.actif = false; DIR.subs.forEach(f => f()); DIR.subs = []; } save(); panneauTablettes(m, c, s); directStatut(); };
  $("#tNum", m).onchange = e => { S.reglages.prenoms = !e.target.checked; save(); dessinerQR(); };
  $("#tScan", m).onclick = () => scanner(txt => lireCode(txt));
  $("#tPr", m).onclick = () => window.print();
  const ef = $("#tEff", m); if (ef) ef.onclick = () => confirmer("Effacer ce que les tablettes ont mis en ligne ? Les résultats déjà reçus restent ici. Les anciens QR codes ne serviront plus.", async () => { try { const db = await dbDirect(); for (const ns of ["h4", "gpm"]) for (let i = 0; i < 3; i++) await db.ref(ns + "/" + cleNs(ns, S.direct.lk) + "/g/" + i).remove().catch(() => {}); } catch (e) {} DIR.subs.forEach(f => f()); DIR.subs = []; S.direct = { lk: null, actif: false, ns: "h4" }; save(); toast("Données en ligne effacées."); directStatut(); panneauTablettes(m, c, s); }, "Effacer");
  dessinerQR(); st(); const ti = setInterval(() => { if (!$("#tSt")) { clearInterval(ti); return; } st(); }, 1500);
}

/* ---------- lecture d'un QR code avec la caméra ---------- */
async function scanner(ok) {
  if (!camOk()) { toast("Ce navigateur ne donne pas accès à la caméra. Ouvrez le lien à la place."); return; }
  await scriptCharge("lib/jsqr.js");
  const m = modal(`<h2>Lire un QR code</h2><div class="vfr"><video id="qV" playsinline muted></video></div><p class="small mute mt">Présentez le QR code devant la caméra.</p><div class="row end"><button class="btn" data-close>Fermer</button></div>`, false, () => { run = false; if (stream) stream.getTracks().forEach(t => t.stop()); });
  let run = true, stream = null;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); } catch (e) { closeModal(); toast("La caméra n'est pas disponible."); return; }
  const v = $("#qV", m); v.srcObject = stream; await v.play();
  const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  const boucle = () => { if (!run) return; if (v.videoWidth) { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const r = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height); if (r && r.data) { run = false; closeModal(); ok(r.data); return; } } requestAnimationFrame(boucle); };
  boucle();
}
async function lireCode(txt) {
  const i = txt.indexOf("#"); const h = i >= 0 ? txt.slice(i) : txt;
  if (h.startsWith("#r=")) { try { const o = await unpack(h.slice(3)); const n = recevoir(o, "qr"); toast(n ? n + " match" + (n > 1 ? "s" : "") + " mis à jour." : "Ces résultats sont déjà à jour, ou les matchs ne sont pas dans ce navigateur."); } catch (e) { toast("Ce QR code est incomplet."); } return; }
  if (h.startsWith("#t=")) { location.hash = h; return; }
  toast("Ce QR code ne vient pas de Hand à 4.");
}
function ouvrirAdresse(h) {
  if (!h || h.length < 4) return false;
  if (h.startsWith("#t=")) { unpack(h.slice(3)).then(o => devenirTablette(o)).catch(() => toast("Ce lien de terrain est incomplet.")); return true; }
  if (h.startsWith("#r=")) { if (!S.matchs.length) { toast("Ouvrez ce lien sur l'appareil de l'enseignant."); return false; } lireCode(h); history.replaceState(null, "", appURL()); aller("seance"); return true; }
  return false;
}

/* ---------- côté tablette d'un terrain ---------- */
function devenirTablette(o) {
  history.replaceState(null, "", appURL());
  let ancien = null; try { ancien = JSON.parse(localStorage.getItem(CLE + "-tab") || "null"); } catch (e) {}
  const terrains = []; terrains[o.ter] = { nom: o.nom, regles: o.rg, niv: o.niv };
  const ms = o.ms.map(x => { const a = ancien && ancien.matchs.find(z => z.id === x.id); return a || Object.assign({ cid: null, sid: null, ter: o.ter, off: { arb: null, obs: null }, el: 0, t0: null, ev: [], fin: false, maj: 0 }, x); });
  TAB = { lk: o.lk, ns: o.ns || "h4", ter: o.ter, nom: o.nom, cn: o.cn, terrains, matchs: ms };
  S.reglages.saisie = o.sc || S.reglages.saisie; S.reglages.couloirs = o.co !== false; S.reglages.buteurs = !!o.bu;
  sauverTab(); aller("terrain"); toast("Cette tablette saisit les matchs du " + o.nom + ".");
}
function sauverTab() { try { localStorage.setItem(CLE + "-tab", JSON.stringify(TAB)); } catch (e) {} }
const compactMatch = (m, sansTrace) => ({ id: m.id, ev: m.ev.map(e => e.k === "trace" ? (sansTrace ? { k: "trace", e: e.e, c: e.c, pts: [], t: e.t } : Object.assign({}, e, { pts: e.pts.filter((_, i, a) => i % Math.ceil(a.length / 12) === 0 || i === a.length - 1).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]) })) : e), el: tempsEcoule(m), run: !!m.t0, fin: m.fin, maj: m.maj, obsN: TAB && TAB.obsN });
function tabletteEnvoyer(m) {
  sauverTab(); if (!TAB.lk) { majTabEtat(m); return; }
  clearTimeout(DIR.envT.x); DIR.envT.x = setTimeout(async () => {
    const corps = sans => ({ d: JSON.stringify({ ter: TAB.ter, ms: TAB.matchs.filter(x => x.ev.length).map(x => compactMatch(x, sans)) }), ts: firebase.database.ServerValue.TIMESTAMP });
    try {
      const db = await dbDirect(); const ref = () => db.ref(TAB.ns + "/" + cleNs(TAB.ns, TAB.lk) + "/g/" + TAB.ter);
      try { await ref().set(corps(false)); }
      catch (e) { if (TAB.ns === "h4") { TAB.ns = "gpm"; sauverTab(); try { await ref().set(corps(false)); } catch (e2) { await ref().set(corps(true)); } } else await ref().set(corps(true)); }
      DIR.st = "ok"; TAB.matchs.forEach(x => DIR.envoye[x.id] = x.maj);
    } catch (e) { DIR.st = "deny"; }
    majTabEtat(m); directStatut();
  }, 600);
}
function tabletteEtat(m) {
  if (!TAB) return "";
  if (!TAB.lk) return `Sans transfert direct : en fin de match, montrez le <button class="link" onclick="qrResultats()">QR code des résultats</button> à l'enseignant.`;
  if (!m.ev.length && DIR.st !== "deny") return `<span class="dot"></span> Le match partira chez l'enseignant dès la première saisie.`;
  return DIR.st === "deny" ? `<span class="dot bad"></span> La base en ligne refuse l'envoi. <button class="link" onclick="qrResultats()">QR code des résultats</button>` : DIR.envoye[m.id] === m.maj ? `<span class="dot on"></span> Envoyé à l'enseignant.` : DIR.online ? `<span class="dot wait"></span> Envoi en cours…` : `<span class="dot wait"></span> Pas de réseau : l'envoi repartira tout seul. Sinon : <button class="link" onclick="qrResultats()">QR code des résultats</button>`;
}
function majTabEtat(m) { const z = $("#tabEnv"); if (z) z.innerHTML = tabletteEtat(m); }
async function qrResultats() {
  const o = { ter: TAB.ter, ms: TAB.matchs.filter(x => x.ev.length).map(x => compactMatch(x, true)) };
  const url = appURL() + "#r=" + await pack(o);
  let img = ""; try { img = await qrImg(url, 340); } catch (e) {}
  const m = modal(`<h2>Résultats du ${esc(TAB.nom)}</h2><p>L'enseignant scanne ce QR code dans « Tablettes des terrains », puis « Lire un QR code de résultats ».</p>
  <div class="qrbox">${img ? `<img src="${img}" alt="QR code des résultats" style="max-width:340px">` : `<p class="mute">Trop de données pour un QR code : utilisez le partage.</p>`}</div>
  <div class="row end mt"><button class="btn" id="rSh">Partager le lien</button><button class="btn pri" data-close>Fermer</button></div>`);
  $("#rSh", m).onclick = async () => { if (navigator.share) { try { await navigator.share({ title: "Résultats " + TAB.nom, url }); return; } catch (e) { if (e.name === "AbortError") return; } } navigator.clipboard.writeText(url).then(() => toast("Lien copié : envoyez-le à l'enseignant."), () => toast("Copie impossible.")); };
}
VUES.terrain = function (main) {
  if (!TAB) { aller("accueil"); return; }
  const T = TAB.terrains[TAB.ter] || { regles: H4.reglesBase };
  const tours = [...new Set(TAB.matchs.map(m => m.tour))];
  main.innerHTML = `<div class="hero"><div class="card"><span class="pill b">Tablette des observateurs</span><h1 class="mt">${esc(TAB.nom)}</h1><p class="mute">${esc(TAB.cn || "")}</p>
   <div class="row"><label class="fld" style="flex:1;margin:0"><span>Observateurs (prénoms ou numéros, facultatif)</span><input id="tObs" value="${esc(TAB.obsN || "")}" placeholder="Ex. : Lina et Hugo"></label></div>
   <p class="small mute mt">Un élève dicte, l'autre saisit : à deux, le recueil est plus fiable.</p></div>
   <div class="card"><h3>Règles de ce terrain</h3><p class="small">${reglesResume(T.regles)}</p><p class="small mute">${TAB.lk ? "Transfert direct vers l'enseignant activé." : "Sans transfert direct : vous montrerez le QR code des résultats."}</p></div></div>
  ${tours.map(t => `<h2>${t ? "Rotation " + t : "Matchs"}</h2><div class="g2">${TAB.matchs.filter(m => m.tour === t).map(m => { const st = analyse(m); return `<div class="card"><div class="mh"><div class="eqn" style="background:var(--${coulVar(m.A.coul)})">${esc(m.A.nom)}</div><div class="score" style="font-size:30px">${m.ev.length ? st.A.pts + " – " + st.B.pts : "–"}</div><div class="eqn" style="background:var(--${coulVar(m.B.coul)})">${esc(m.B.nom)}</div></div>${m.offN ? `<p class="small mute mt">Arbitrage et observation : ${esc(m.offN)}</p>` : ""}<div class="row mt"><button class="btn pri" data-m="${m.id}">${m.fin ? "Voir" : m.ev.length ? "Reprendre" : "Saisir ce match"}</button>${m.fin ? `<span class="pill s">Terminé</span>` : ""}</div></div>`; }).join("")}</div>`).join("") || `<div class="card empty">Aucun match prévu sur ce terrain.</div>`}
  <div class="row mt"><button class="btn" id="tCpt">Compteur libre</button><button class="btn" id="tRes">QR code des résultats</button><button class="btn" id="tScan">Lire un autre QR code de terrain</button></div>`;
  $("#tObs").onchange = e => { TAB.obsN = e.target.value.trim(); sauverTab(); };
  $$("[data-m]").forEach(b => b.onclick = () => aller("match", b.dataset.m));
  $("#tCpt").onclick = () => aller("compteur");
  $("#tRes").onclick = qrResultats;
  $("#tScan").onclick = () => scanner(lireCode);
  if (TAB.lk) dbDirect().catch(() => {});
};
