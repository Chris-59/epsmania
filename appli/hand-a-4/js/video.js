/* Hand à 4 · Copyright (C) 2026 Christophe Honthaas · SPDX-License-Identifier: GPL-3.0-or-later
   Vidéo : miroir différé (rien n'est enregistré), enregistrement d'un match avec ses moments clés, vidéothèque de l'appareil.
   Idée du différé reprise de l'usage de BAM Video Delay décrit par Y. Tomaszower (atelier AEEPS 2025, 1/3). */
"use strict";

/* ---------- vidéothèque : IndexedDB, dans cet appareil seulement ---------- */
const VDB = { p: null };
function vdb() {
  if (VDB.p) return VDB.p;
  VDB.p = new Promise((ok, ko) => { const r = indexedDB.open("hand-a-4-videos", 1); r.onupgradeneeded = () => r.result.createObjectStore("v", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  return VDB.p;
}
async function vTx(mode, f) { const db = await vdb(); return new Promise((ok, ko) => { const t = db.transaction("v", mode), s = t.objectStore("v"); const r = f(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); }); }
const vMettre = o => vTx("readwrite", s => s.put(o));
const vTous = () => vTx("readonly", s => s.getAll());
const vSuppr = id => vTx("readwrite", s => s.delete(id));
const tailleTxt = n => n > 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " Mo" : Math.round(n / 1e3) + " ko";
function camOk() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
function formatRec() { const l = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]; return window.MediaRecorder ? (l.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "") : null; }

/* ---------- vue Vidéo ---------- */
let DIFF = null;
VUES.video = function (main, onglet) {
  onglet = onglet || "diff";
  main.innerHTML = `<div class="hd2"><h2>Vidéo</h2>
   <div class="seg" id="vO">${[["diff", "Miroir différé"], ["film", "Filmer un passage"], ["lib", "Vidéos de l'appareil"]].map(([k, t]) => `<button data-o="${k}" class="${onglet === k ? "on" : ""}">${t}</button>`).join("")}</div></div><div id="vZ"></div>`;
  $("#vO").onclick = e => { const b = e.target.closest("[data-o]"); if (b) { arreterDiff(); aller("video", b.dataset.o); } };
  const z = $("#vZ");
  if (onglet === "diff") vueDiff(z); else if (onglet === "film") vueFilm(z); else vueLib(z);
};

function vueDiff(z) {
  z.innerHTML = `<div class="g2"><div class="card"><h2>Se revoir quelques secondes après</h2>
   <p>La tablette, posée sur un trépied, montre ce qu'elle a filmé avec un retard. L'élève passe, vient se revoir, puis repart : personne ne reste devant l'écran.</p>
   <p class="note s small">Rien n'est enregistré : pas de stockage, pas de galerie, pas de question de droit à l'image. Un simple miroir différé.</p>
   <div class="g2 mt"><label class="fld"><span>Retard de l'écran 1 (secondes)</span><input id="dR1" type="number" min="2" max="180" value="${DIFF ? DIFF.r[0] : 8}"></label>
   <label class="fld"><span>Retard de l'écran 2 (0 = un seul écran)</span><input id="dR2" type="number" min="0" max="180" value="${DIFF ? DIFF.r[1] : 0}"></label></div>
   <label class="fld"><span>Critère à regarder (1 à 3 lignes)</span><textarea id="dC" style="min-height:70px">${esc(DIFF ? DIFF.c : "Le ballon passe-t-il au-dessus de la tête au déclenchement ?")}</textarea></label>
   <div class="row"><label class="fld" style="flex:1"><span>Caméra</span><select id="dCam"><option value="environment">Arrière</option><option value="user">Avant</option></select></label></div>
   <div class="row"><button class="btn pri" id="dGo">${DIFF ? "Arrêter" : "Démarrer le différé"}</button></div>
   <p class="small mute mt">De 3 s par défaut à 3 min (la durée d'une montée de balle). Un critère, deux, trois au plus : on critérie une observation vidéo.</p></div>
   <div class="card"><h2>Exemples de critères</h2>
   <ul><li>Goal à goal, étape 1 : le ballon passe-t-il au-dessus de la tête au déclenchement ?</li><li>Goal à goal, étape 2 : est-ce que je tire au plot, sans m'arrêter ?</li><li>Hand de course : est-ce que je lève la tête pour voir la cible ?</li><li>Contact : suis-je bassin et appuis face à l'attaquant avant de toucher ?</li></ul>
   <p class="small mute">Placez une lentille grand angle sur la tablette pour voir toute la zone sans l'éloigner. Balisez le poste vidéo avec quelques plots.</p></div></div>
   <div class="sp"></div><div id="dVue"></div>`;
  $("#dGo").onclick = async () => {
    if (DIFF) { arreterDiff(); vueDiff(z); return; }
    if (!camOk()) { toast("Ce navigateur ne donne pas accès à la caméra."); return; }
    const r = [Math.min(180, Math.max(2, +$("#dR1").value || 8)), Math.min(180, Math.max(0, +$("#dR2").value || 0))];
    try { await demarrerDiff(r, $("#dC").value.trim(), $("#dCam").value); vueDiff(z); dessinerDiff(); } catch (e) { toast("La caméra n'est pas disponible : autorisez-la dans le navigateur."); }
  };
  if (DIFF) dessinerDiff();
}
async function demarrerDiff(r, c, cam) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: cam, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.srcObject = stream; await v.play();
  DIFF = { stream, v, r, c, buf: [], run: true, fps: 10 };
  const cv = document.createElement("canvas"), cx = cv.getContext("2d");
  const garde = Math.max(r[0], r[1]) * 1000 + 1500;
  const prise = () => {
    if (!DIFF || !DIFF.run) return;
    if (v.videoWidth) {
      const w = 640, h = Math.round(w * v.videoHeight / v.videoWidth); if (cv.width !== w) { cv.width = w; cv.height = h; }
      cx.drawImage(v, 0, 0, w, h); const t = performance.now();
      cv.toBlob(b => { if (!DIFF) return; DIFF.buf.push({ t, b }); while (DIFF.buf.length && t - DIFF.buf[0].t > garde) DIFF.buf.shift(); }, "image/jpeg", .7);
    }
    DIFF.tp = setTimeout(prise, 1000 / DIFF.fps);
  };
  prise();
}
function arreterDiff() { if (!DIFF) return; DIFF.run = false; clearTimeout(DIFF.tp); cancelAnimationFrame(DIFF.raf); DIFF.stream.getTracks().forEach(t => t.stop()); DIFF = null; }
function dessinerDiff() {
  const z = $("#dVue"); if (!z || !DIFF) return;
  const r = DIFF.r.filter(Boolean);
  z.innerHTML = `<div class="vbox${r.length > 1 ? " v2" : ""}">${r.map((x, i) => `<div class="vfr"><canvas id="dc${i}"></canvas><span class="vlab">Retard ${x} s</span>${DIFF.c ? `<div class="vcrit">${esc(DIFF.c).replace(/\n/g, "<br>")}</div>` : ""}<span class="vlab" id="dw${i}" style="left:auto;right:10px"></span></div>`).join("")}</div>
  <div class="row c mt"><button class="btn" id="dPlein">Plein écran</button><button class="btn dan" id="dStop">Arrêter</button></div>`;
  $("#dStop").onclick = () => { arreterDiff(); aller("video", "diff"); };
  $("#dPlein").onclick = () => { const e = z.querySelector(".vbox"); (e.requestFullscreen || e.webkitRequestFullscreen || (() => {})).call(e); };
  const cvs = r.map((_, i) => $("#dc" + i)), dern = r.map(() => null);
  const boucle = () => {
    if (!DIFF || VUE !== "video") { if (DIFF && VUE !== "video") arreterDiff(); return; }
    const now = performance.now();
    r.forEach((x, i) => {
      const cible = now - x * 1000, buf = DIFF.buf; const w = $("#dw" + i);
      if (!buf.length || buf[0].t > cible) { if (w) w.textContent = "Début dans " + Math.ceil((buf.length ? buf[0].t - cible : x * 1000) / 1000) + " s"; return; }
      if (w) w.textContent = "";
      let f = buf[0]; for (const q of buf) { if (q.t <= cible) f = q; else break; }
      if (f === dern[i]) return; dern[i] = f;
      createImageBitmap(f.b).then(bm => { const cv = cvs[i]; if (!cv) return; if (cv.width !== bm.width) { cv.width = bm.width; cv.height = bm.height; } cv.getContext("2d").drawImage(bm, 0, 0); bm.close && bm.close(); }).catch(() => {});
    });
    DIFF.raf = requestAnimationFrame(boucle);
  };
  boucle();
}

/* ---------- filmer un passage (hors match) ---------- */
function vueFilm(z) {
  const c = cls();
  z.innerHTML = `<div class="g2"><div class="card"><h2>Filmer un passage</h2>
   <p>Pour l'autoscopie des niveaux avancés : on filme une dizaine de passages, puis on les analyse pendant la rotation des équipes.</p>
   <label class="fld"><span>Titre</span><input id="fT" value="Passage ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}"></label>
   <label class="fld"><span>Équipe ou situation</span><select id="fQ"><option value="">—</option>${equipes(c).map(q => `<option>${esc(q.nom)}</option>`).join("")}${H4.situations.map(s => `<option>${esc(s.nom)}</option>`).join("")}</select></label>
   <label class="fld"><span>Critère d'observation</span><input id="fC" placeholder="Un critère, deux au plus"></label>
   <p class="note small">Les vidéos restent dans cet appareil. Vérifiez le cadre de votre établissement sur le droit à l'image avant de filmer.</p></div>
   <div class="card"><div id="fZone"></div></div></div>`;
  const zone = $("#fZone");
  const meta = () => ({ titre: $("#fT").value.trim() || "Passage", tag: $("#fQ").value, crit: $("#fC").value.trim(), cid: c ? c.id : null });
  monterCamera(zone, meta, null);
}
/* bloc caméra réutilisable : aperçu + enregistrer / arrêter */
let FILM = null;
function monterCamera(zone, meta, m) {
  if (FILM && FILM.el) { zone.appendChild(FILM.el); return; }
  const el = document.createElement("div");
  el.innerHTML = `<div class="vfr"><video playsinline muted></video><span class="vlab" id="fEt">Caméra arrêtée</span></div><div class="row c mt"><button class="btn" data-a="cam">Allumer la caméra</button><button class="btn dan" data-a="rec" disabled>Enregistrer</button><button class="btn" data-a="off">Fermer</button></div><p class="small mute">${m ? "Chaque saisie du match devient un repère dans la vidéo : tirs, buts, pertes de balle." : ""}</p>`;
  zone.appendChild(el);
  const F = FILM = { el, m: m ? m.id : null, meta, stream: null, rec: null, ch: [], marks: [], t0: 0 };
  const v = $("video", el), et = $("#fEt", el), bc = $('[data-a="cam"]', el), br = $('[data-a="rec"]', el);
  $('[data-a="off"]', el).onclick = () => fermerFilm();
  bc.onclick = async () => {
    if (!camOk()) { toast("Ce navigateur ne donne pas accès à la caméra."); return; }
    try { F.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); v.srcObject = F.stream; await v.play(); et.textContent = "Prête"; br.disabled = false; bc.disabled = true; }
    catch (e) { toast("La caméra n'est pas disponible : autorisez-la dans le navigateur."); }
  };
  br.onclick = () => {
    if (F.rec) { F.rec.stop(); return; }
    const type = formatRec(); if (type === null) { toast("Ce navigateur ne sait pas enregistrer de vidéo."); return; }
    F.ch = []; F.marks = []; F.rec = new MediaRecorder(F.stream, type ? { mimeType: type, videoBitsPerSecond: 1500000 } : undefined);
    F.rec.ondataavailable = e => { if (e.data && e.data.size) F.ch.push(e.data); };
    F.rec.onstop = async () => {
      const b = new Blob(F.ch, { type: F.rec.mimeType || type || "video/webm" }), d = (Date.now() - F.t0) / 1000, mt = F.meta();
      F.rec = null; br.textContent = "Enregistrer"; et.textContent = "Prête"; et.classList.remove("rec");
      try { await vMettre({ id: uid(), date: new Date().toISOString(), titre: mt.titre, tag: mt.tag || "", crit: mt.crit || "", cid: mt.cid, mid: F.m, dur: d, marks: F.marks.slice(), blob: b, type: b.type }); toast("Vidéo gardée dans cet appareil (" + tailleTxt(b.size) + ")."); }
      catch (e) { toast("L'appareil n'a pas pu garder la vidéo : mémoire pleine ?"); }
    };
    F.t0 = Date.now(); F.rec.start(1000); br.textContent = "Arrêter l'enregistrement"; et.textContent = "● Enregistrement"; et.classList.add("rec");
  };
}
function fermerFilm() { if (!FILM) return; try { if (FILM.rec) FILM.rec.stop(); } catch (e) {} if (FILM.stream) FILM.stream.getTracks().forEach(t => t.stop()); if (FILM.el) FILM.el.remove(); FILM = null; }
function filmerMatch(m, zone) {
  if (FILM && FILM.m !== m.id) fermerFilm();
  const c = S.classes.find(x => x.id === m.cid);
  zone.classList.add("card", "mt");
  monterCamera(zone, () => ({ titre: m.A.nom + " – " + m.B.nom, tag: "Match", crit: "", cid: c ? c.id : null }), m);
}
function filmReattacher(m, zone) { if (FILM && FILM.m === m.id && FILM.el) { zone.classList.add("card", "mt"); zone.appendChild(FILM.el); } }
function videoMarque(m, ev) { if (FILM && FILM.rec && FILM.m === m.id) FILM.marks.push({ t: (Date.now() - FILM.t0) / 1000, l: libEv(m, ev).replace(/<[^>]+>/g, "") }); }

/* ---------- vidéothèque ---------- */
async function vueLib(z) {
  z.innerHTML = `<div class="card"><p class="mute">Chargement…</p></div>`;
  let l = []; try { l = (await vTous()).sort((a, b) => b.date.localeCompare(a.date)); } catch (e) { z.innerHTML = `<div class="card empty">Ce navigateur ne permet pas de garder des vidéos.</div>`; return; }
  const tot = l.reduce((s, x) => s + (x.blob ? x.blob.size : 0), 0);
  z.innerHTML = `<div class="row" style="justify-content:space-between"><p class="mute" style="margin:0">${l.length} vidéo${l.length > 1 ? "s" : ""} dans cet appareil · ${tailleTxt(tot)}</p><button class="btn" id="vImp">Ajouter une vidéo du téléphone</button></div><div class="sp"></div>
  <div class="g3">${l.map(x => `<div class="card"><b>${esc(x.titre)}</b><div class="small mute">${new Date(x.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} · ${mmss(x.dur || 0)} · ${tailleTxt(x.blob.size)}</div>${x.tag ? `<span class="pill l mt">${esc(x.tag)}</span>` : ""}${x.marks && x.marks.length ? ` <span class="pill b">${x.marks.length} repères</span>` : ""}
   <div class="row mt"><button class="btn sm pri" data-v="${x.id}">Regarder</button><button class="btn sm" data-sh="${x.id}">Partager</button><button class="btn sm" data-del="${x.id}">Supprimer</button></div></div>`).join("") || `<div class="card empty" style="grid-column:1/-1">Aucune vidéo. Filmez un passage ou un match.</div>`}</div>`;
  $("#vImp").onclick = () => { const i = document.createElement("input"); i.type = "file"; i.accept = "video/*"; i.onchange = async () => { const f = i.files[0]; if (!f) return; await vMettre({ id: uid(), date: new Date().toISOString(), titre: f.name.replace(/\.[^.]+$/, ""), tag: "Importée", crit: "", cid: S.cls, mid: null, dur: 0, marks: [], blob: f, type: f.type }); vueLib(z); }; i.click(); };
  $$("[data-v]", z).forEach(b => b.onclick = () => regarder(l.find(x => x.id === b.dataset.v)));
  $$("[data-sh]", z).forEach(b => b.onclick = () => partagerVideo(l.find(x => x.id === b.dataset.sh)));
  $$("[data-del]", z).forEach(b => b.onclick = () => confirmer("Supprimer définitivement cette vidéo de l'appareil ?", async () => { await vSuppr(b.dataset.del); vueLib(z); }, "Supprimer"));
}
function regarder(x) {
  const url = URL.createObjectURL(x.blob);
  const m = modal(`<h2>${esc(x.titre)}</h2>${x.crit ? `<p class="note b small">Critère : ${esc(x.crit)}</p>` : ""}<div class="vfr" style="aspect-ratio:auto"><video id="vP" src="${url}" controls playsinline style="max-height:60vh"></video></div>
  <div class="row mt"><span class="small mute">Vitesse</span><div class="seg" id="vS">${[.25, .5, 1].map(v => `<button data-s="${v}" class="${v === 1 ? "on" : ""}">${String(v).replace(".", ",")}×</button>`).join("")}</div></div>
  ${x.marks && x.marks.length ? `<h3 class="mt">Repères du match</h3><div class="log">${x.marks.map(k => `<div><button class="link" data-t="${k.t}">${mmss(k.t)}</button> · ${esc(k.l)}</div>`).join("")}</div>` : ""}
  <div class="row end mt"><button class="btn pri" data-close>Fermer</button></div>`, true, () => URL.revokeObjectURL(url));
  const v = $("#vP", m);
  $("#vS", m).onclick = e => { const b = e.target.closest("[data-s]"); if (!b) return; v.playbackRate = +b.dataset.s; $$("#vS button", m).forEach(y => y.classList.toggle("on", y === b)); };
  $$("[data-t]", m).forEach(b => b.onclick = () => { v.currentTime = Math.max(0, +b.dataset.t - 3); v.play(); });
}
async function partagerVideo(x) {
  const ext = (x.type || "").includes("mp4") ? "mp4" : "webm", f = new File([x.blob], x.titre.replace(/[\\/:*?"<>|]/g, " ") + "." + ext, { type: x.type || x.blob.type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: x.titre }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  telecharger(f.name, f); toast("La vidéo est téléchargée : envoyez-la par AirDrop, Partage à proximité ou l'ENT.");
}
