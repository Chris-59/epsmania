/* Hand à 4 · Copyright (C) 2026 Christophe Honthaas · SPDX-License-Identifier: GPL-3.0-or-later */
/* Service worker : installation de l'application et fonctionnement sans Internet.
   Principe : Internet d'abord (donc toujours la dernière version) ; si le réseau manque ou tarde (3,5 s),
   la copie gardée dans l'appareil. La base Firebase (transfert direct) n'est jamais interceptée. */
const CACHE = "hand-a-4-v3";
const DELAI = 3500;
const FICHIERS = ["hand-a-4.html", "hand-a-4.webmanifest", "js/donnees.js", "js/coeur.js", "js/classe.js", "js/match.js", "js/video.js", "js/direct.js", "js/bilan.js", "js/vues.js",
  "lib/polices/polices.css", "lib/qrcode.js", "lib/jsqr.js", "lib/firebase/firebase-app-compat.js", "lib/firebase/firebase-database-compat.js", "icones/h4-192.png", "icones/h4-180.png"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const f of FICHIERS) { try { await c.add(new Request(new URL(f, self.location).href, { cache: "reload" })); } catch (_) {} }
    self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("hand-a-4-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
async function reseauPuisCopie(req) {
  const c = await caches.open(CACHE);
  const reseau = fetch(req).then(r => { if (r && r.ok) c.put(req, r.clone()).catch(() => {}); return r; });
  try { return await Promise.race([reseau, new Promise((_, non) => setTimeout(non, DELAI))]); }
  catch (_) {
    const cp = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" ? await c.match(new URL("hand-a-4.html", self.location).href) : null);
    if (cp) return cp;
    return reseau;
  }
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin && !u.pathname.endsWith("/sw.js")) e.respondWith(reseauPuisCopie(req));
});
