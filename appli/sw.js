/* EPS Mania : service worker des applications de l'enseignant (fonctionnement sans Internet).
   Une seule copie de ce fichier sert Gagner ou perdre avec la manière, Allure juste, le Partenaire en Or et Tournois et défis,
   chacune avec sa propre portée (voir l'enregistrement dans chaque page).
   Principe : la page vient d'abord d'Internet (donc toujours la dernière version) ;
   si le réseau est absent ou trop lent (3,5 s), on prend la copie gardée dans l'appareil.
   La saisie en direct (Firebase) n'est jamais interceptée : elle a besoin d'Internet. */
const CACHE = "epsm-appli-v1";
const DELAI = 3500;
const EXTERNES = ["fonts.googleapis.com", "fonts.gstatic.com", "www.gstatic.com", "static.arasaac.org"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    /* la page de cette application : indispensable */
    await c.add(new Request(self.registration.scope, { cache: "reload" }));
    /* moteur de traduction et dictionnaire (pour l'anglais hors ligne) */
    for (const f of ["i18n.js", "i18n-dict.js", "i18n-tournois.js"]) { try { await c.add(new Request(new URL(f, self.location).href, { cache: "reload" })); } catch (_) {} }
    /* le reste : au mieux (polices), sans bloquer l'installation */
    try {
      const page = await (await c.match(self.registration.scope)).text();
      const css = [...page.matchAll(/https:\/\/fonts\.googleapis\.com\/css2[^"'<>\s]+/g)].map(m => m[0].replace(/&amp;/g, "&"));
      for (const u of new Set(css)) {
        try {
          const r = await fetch(u);
          await c.put(u, r.clone());
          const t = await r.text();
          for (const f of new Set(t.match(/https:\/\/fonts\.gstatic\.com[^)'"\s]+/g) || [])) {
            try { await c.add(f); } catch (_) {}
          }
        } catch (_) {}
      }
    } catch (_) {}
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("epsm-appli-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

function prevenir() {
  self.clients.matchAll({ type: "window" }).then(cs => cs.forEach(c => c.postMessage({ type: "epsm-maj" })));
}

async function reseauPuisCopie(req) {
  const c = await caches.open(CACHE);
  const PAGE = self.registration.scope;
  const estPage = new URL(req.url).pathname === new URL(PAGE).pathname;
  const cle = estPage ? PAGE : req;
  const nav = req.mode === "navigate";
  let livree = false;
  const reseau = (async () => {
    const r = await fetch(req);
    let diff = false;
    if (r && r.ok) {
      if (estPage) {
        try {
          const vieux = await c.match(PAGE);
          if (vieux) diff = (await vieux.text()) !== (await r.clone().text());
        } catch (_) {}
      }
      c.put(cle, r.clone()).catch(() => {});
    }
    return { r, diff };
  })();
  /* une version plus récente que celle affichée : on prévient la page (sauf si on vient de la lui donner) */
  reseau.then(o => { if (o.diff) setTimeout(() => { if (!(nav && livree)) prevenir(); }, 50); }).catch(() => {});
  try {
    const o = await Promise.race([reseau, new Promise((_, no) => setTimeout(no, DELAI))]);
    livree = true;
    return o.r;
  } catch (_) {
    const cp = await c.match(req, { ignoreSearch: true });
    if (cp) return cp;
    const o = await reseau;
    livree = true;
    return o.r;
  }
}

async function copiePuisReseau(req) {
  const c = await caches.open(CACHE);
  const cp = await c.match(req);
  const reseau = fetch(req).then(r => {
    if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()).catch(() => {});
    return r;
  }).catch(() => cp);
  return cp || reseau;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (u.pathname.endsWith("/sw.js")) return;
    e.respondWith(reseauPuisCopie(req));
  } else if (EXTERNES.includes(u.hostname)) {
    e.respondWith(copiePuisReseau(req));
  }
  /* tout le reste (Firebase en direct, etc.) passe directement par Internet */
});
