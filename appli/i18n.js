/* EPS Mania : traduction français / anglais des applications de l'enseignant.
   Un seul moteur pour les trois applications ; chaque application apporte son dictionnaire (i18n-xxx.js).
   Principe : l'application reste écrite en français. Quand la langue choisie est l'anglais, le moteur traduit
   ce qui s'affiche (texte, info-bulles, champs), les messages (confirm, prompt), les exports HTML, le PDF et les
   graphiques. Le choix est gardé dans l'appareil (clé epsm-lang) et partagé par les trois applications.
   Les données de l'utilisateur (noms, scores, sauvegardes JSON) ne sont jamais modifiées. */
(function () {
  "use strict";
  var KEY = "epsm-lang";
  var EN = false;
  var LET = "A-Za-zÀ-ÖØ-öø-ÿŒœ";
  var map = Object.create(null);     /* français normalisé (minuscules) -> anglais */
  var rx = null, dirty = true;
  var cache = new Map();
  var textStore = new WeakMap(), attrStore = new WeakMap();
  var obs = null, btn = null;

  function norm(s) { return s.replace(/\s+/g, " ").trim().toLowerCase(); }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  function add(d) {
    for (var k in d) {
      var key = norm(k);
      if (key && d[k] != null && map[key] === undefined) map[key] = d[k];
    }
    dirty = true; cache.clear();
  }

  function build() {
    var keys = Object.keys(map).filter(function (k) { return k.length >= 3 || k === "et" || k === "ou"; });
    keys.sort(function (a, b) { return b.length - a.length; });
    var re1 = new RegExp("^[" + LET + "]"), re2 = new RegExp("[" + LET + "]$");
    var parts = keys.map(function (k) {
      var body = esc(k).replace(/ /g, "\\s+");
      return (re1.test(k) ? "(?<![" + LET + "])" : "") + body + (re2.test(k) ? "(?:s|x|es|e)?(?![" + LET + "])" : "");
    });
    rx = parts.length ? new RegExp(parts.join("|"), "gi") : null;
    dirty = false;
  }

  function matchCase(orig, en) {
    if (!en) return en;
    var a = orig.charAt(0), b = en.charAt(0);
    var allCaps = orig.length > 3 && orig === orig.toUpperCase() && orig !== orig.toLowerCase();
    if (allCaps) return en.toUpperCase();
    var oU = a !== a.toLowerCase(), eU = b !== b.toLowerCase();
    if (oU && !eU) return b.toUpperCase() + en.slice(1);
    if (!oU && eU && en.charAt(1) === en.charAt(1).toLowerCase() && /[a-z]/.test(en.charAt(1))) return b.toLowerCase() + en.slice(1);
    return en;
  }

  var MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December";
  function ord(n) { n = +n; var r = n % 100; if (r >= 11 && r <= 13) return n + "th"; return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"); }

  /* mise en forme anglaise : ponctuation, décimales, dates, heures, guillemets */
  function post(s, nums) {
    s = s.replace(/(?<=[A-Za-zÀ-ÿ0-9)»”"'’])[\s  ]+(?=[:;?!](?:\s|$))/g, "")
      .replace(/«[\s  ]?/g, "“").replace(/[\s  ]?»/g, "”");
    if (nums !== false) s = s.replace(/(\d),(\d{1,3})(?!\d|,\d)/g, "$1.$2");
    s = s.replace(new RegExp("\\b(\\d{1,2})(?:er)? (" + MONTHS + ")(?: (\\d{4}))?", "g"), function (m, d, mo, y) { return mo + " " + ord(d) + (y ? ", " + y : ""); })
      .replace(/\b(\d{1,2}) h (\d{2})\b/g, "$1:$2");
    return s;
  }

  function conv(s, nums) {
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2];
    if (!core || !/[A-Za-zÀ-ÿ0-9]/.test(core)) return s;
    var e = map[norm(core)];
    if (e !== undefined) return m[1] + post(matchCase(core, e), nums) + m[3];
    if (dirty) build();
    var out = core.replace(/(\d+) présents? sur (\d+)/gi, "$1 of $2 present");
    if (rx) {
      out = out.replace(rx, function (all) {
        var en = map[norm(all)], suf = "", base = all;
        if (en === undefined) {
          var sf = ["es", "s", "x", "e"];
          for (var i = 0; i < sf.length; i++) {
            if (all.length > sf[i].length + 2 && all.slice(-sf[i].length).toLowerCase() === sf[i]) {
              var bs = all.slice(0, all.length - sf[i].length), e2 = map[norm(bs)];
              if (e2 !== undefined) { en = e2; suf = sf[i]; base = bs; break; }
            }
          }
          if (en === undefined) return all;
        }
        en = matchCase(base, en);
        if ((suf === "s" || suf === "x") && /[a-z]$/i.test(en) && !/s$/i.test(en) && base.length > 2) en += "s";
        return en;
      });
    }
    return m[1] + post(out, nums) + m[3];
  }

  function tr(s, nums) {
    if (!EN || typeof s !== "string" || !s) return s;
    var key = nums === false ? "\u0001" + s : s;
    var c = cache.get(key);
    if (c !== undefined) return c;
    var r = conv(s, nums);
    if (s.length < 600) { if (cache.size > 6000) cache.clear(); cache.set(key, r); }
    return r;
  }

  /* ---------- page ---------- */
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, TEMPLATE: 1 };
  var ATTRS = ["title", "aria-label", "placeholder", "alt", "value"];

  function skipEl(el) {
    for (; el && el.nodeType === 1; el = el.parentNode) {
      if (SKIP[el.tagName] || el.hasAttribute("data-noi18n") || el.isContentEditable === true && el.tagName !== "BODY") return true;
    }
    return false;
  }

  function textNode(n) {
    var st = textStore.get(n), v = n.nodeValue;
    if (st && st.t === v) return;
    if (!v || skipEl(n.parentNode)) return;
    var t = tr(v);
    if (t !== v) { textStore.set(n, { o: v, t: t }); n.nodeValue = t; }
    else if (st) textStore.delete(n);
  }

  function attrOne(el, a) {
    if (!el.hasAttribute(a)) return;
    if (a === "value" && !(el.tagName === "BUTTON" || (el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.type)))) return;
    var v = el.getAttribute(a), st = attrStore.get(el);
    if (st && st[a] && st[a].t === v) return;
    var t = tr(v);
    if (t !== v) { st = st || {}; st[a] = { o: v, t: t }; attrStore.set(el, st); el.setAttribute(a, t); }
    else if (st && st[a]) delete st[a];
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { textNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1 && skipEl(root)) return;
    var w = document.createTreeWalker(root, 1 | 4, {
      acceptNode: function (n) { return n.nodeType === 1 && (SKIP[n.tagName] || n.hasAttribute("data-noi18n")) ? 2 : 1; }
    });
    var n;
    if (root.nodeType === 1) for (var i = 0; i < ATTRS.length; i++) attrOne(root, ATTRS[i]);
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) textNode(n);
      else for (var j = 0; j < ATTRS.length; j++) attrOne(n, ATTRS[j]);
    }
  }

  function restore(root) {
    var w = document.createTreeWalker(root, 1 | 4, null), n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { var st = textStore.get(n); if (st && st.t === n.nodeValue) n.nodeValue = st.o; textStore.delete(n); }
      else { var as = attrStore.get(n); if (as) { for (var a in as) if (n.getAttribute(a) === as[a].t) n.setAttribute(a, as[a].o); attrStore.delete(n); } }
    }
  }

  function onMut(list) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type === "childList") { for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]); }
      else if (m.type === "characterData") textNode(m.target);
      else if (m.type === "attributes") { if (m.target !== btn && !skipEl(m.target)) attrOne(m.target, m.attributeName); }
    }
    placeBtn();
  }

  /* ---------- bouton FR / EN ---------- */
  function placeBtn() {
    if (!document.body) return;
    if (btn && document.contains(btn)) return;
    var host = document.querySelector("header.top .tool, header .tool, .tools .tool");
    if (!host) return;
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button"; btn.className = "tool epsm-lang"; btn.setAttribute("data-noi18n", "");
      btn.style.cssText = "font:700 14px/1 Barlow,system-ui,sans-serif;min-width:44px;letter-spacing:.02em";
      btn.addEventListener("click", function () { setLang(EN ? "fr" : "en"); });
    }
    btn.textContent = EN ? "FR" : "EN";
    btn.title = EN ? "Passer en français" : "Switch to English";
    btn.setAttribute("aria-label", btn.title);
    host.parentNode.insertBefore(btn, host);
  }

  /* ---------- exports et PDF ---------- */
  function trHtml(html) {
    try {
      var d = new DOMParser().parseFromString(html, "text/html");
      d.documentElement.lang = "en";
      var w = d.createTreeWalker(d.documentElement, 1 | 4, { acceptNode: function (n) { return n.nodeType === 1 && (n.tagName === "SCRIPT" || n.tagName === "STYLE") ? 2 : 1; } }), n;
      while ((n = w.nextNode())) {
        if (n.nodeType === 3) { var t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
        else for (var i = 0; i < ATTRS.length; i++) if (n.hasAttribute(ATTRS[i]) && ATTRS[i] !== "value") { var v = n.getAttribute(ATTRS[i]), tv = tr(v); if (tv !== v) n.setAttribute(ATTRS[i], tv); }
      }
      return "<!DOCTYPE html>\n" + d.documentElement.outerHTML;
    } catch (e) { return html; }
  }

  function hooks() {
    ["confirm", "alert"].forEach(function (f) {
      var o = window[f]; if (!o) return;
      window[f] = function (m) { return o.call(window, EN ? tr(String(m)) : m); };
    });
    var op = window.prompt;
    if (op) window.prompt = function (m, d) { return op.call(window, EN ? tr(String(m)) : m, d); };

    var OB = window.Blob;
    function B(parts, opts) {
      if (EN && parts && opts && opts.type && parts.length && parts.every(function (p) { return typeof p === "string"; })) {
        if (/text\/html/i.test(opts.type)) parts = [trHtml(parts.join(""))];
        else if (/text\/(csv|plain)/i.test(opts.type)) parts = [tr(parts.join(""), false)];
      }
      return new OB(parts, opts);
    }
    B.prototype = OB.prototype; window.Blob = B;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      var cw = navigator.clipboard.writeText.bind(navigator.clipboard);
      try { navigator.clipboard.writeText = function (t) { return cw(EN ? tr(String(t)) : t); }; } catch (e) {}
    }
    if (navigator.share) {
      var sh = navigator.share.bind(navigator);
      navigator.share = function (d) { if (EN && d) { d = Object.assign({}, d); if (d.title) d.title = tr(d.title); if (d.text) d.text = tr(d.text); } return sh(d); };
    }
    var cx = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
    if (cx) ["fillText", "strokeText"].forEach(function (f) {
      var o = cx[f]; cx[f] = function (t) { var a = arguments; if (EN && typeof t === "string") { a = Array.prototype.slice.call(a); a[0] = tr(t); } return o.apply(this, a); };
    });
    /* dates et nombres : le format suit la langue */
    var nl = Number.prototype.toLocaleString;
    Number.prototype.toLocaleString = function (l, o) { return nl.call(this, EN && typeof l === "string" && /^fr/i.test(l) ? "en-US" : l, o); };
    ["toLocaleDateString", "toLocaleTimeString", "toLocaleString"].forEach(function (f) {
      var o = Date.prototype[f];
      Date.prototype[f] = function (l, op) { return o.call(this, EN && typeof l === "string" && /^fr/i.test(l) ? "en-GB" : l, op); };
    });
  }

  /* ---------- langue ---------- */
  function start() {
    if (EN) return;
    EN = true;
    document.documentElement.lang = "en";
    walk(document.documentElement);
    if (!obs) obs = new MutationObserver(onMut);
    obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    placeBtn();
  }
  function stop() {
    if (obs) obs.disconnect();
    restore(document.documentElement);
    EN = false;
    document.documentElement.lang = "fr";
    cache.clear();
  }
  function setLang(l) {
    try { localStorage.setItem(KEY, l); } catch (e) {}
    if (l === "en") start(); else stop();
    if (btn) { btn.textContent = EN ? "FR" : "EN"; btn.title = EN ? "Passer en français" : "Switch to English"; btn.setAttribute("aria-label", btn.title); }
    try { window.dispatchEvent(new CustomEvent("epsm-lang", { detail: l })); } catch (e) {}
  }

  hooks();
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  var onReady = function () {
    placeBtn();
    new MutationObserver(function () { placeBtn(); }).observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onReady); else onReady();
  window.EPSM_I18N = {
    add: add,
    t: function (s, nums) { return tr(s, nums); },
    html: function (h) { return EN ? trHtml(h) : h; },
    lang: function () { return EN ? "en" : "fr"; },
    set: setLang,
    /* à appeler une fois le dictionnaire de l'application chargé */
    /* PDF (jsPDF) : traduit les textes écrits et les tableaux */
    pdf: function (doc) {
      if (!EN || !doc) return doc;
      var cell = function (c) { return typeof c === "string" ? tr(c) : (c && typeof c === "object" && typeof c.content === "string" ? Object.assign({}, c, { content: tr(c.content) }) : c); };
      var tx = doc.text;
      doc.text = function (t) { var a = Array.prototype.slice.call(arguments); a[0] = Array.isArray(t) ? t.map(function (x) { return typeof x === "string" ? tr(x) : x; }) : (typeof t === "string" ? tr(t) : t); return tx.apply(doc, a); };
      if (doc.autoTable) {
        var at = doc.autoTable;
        doc.autoTable = function (o) {
          o = Object.assign({}, o);
          if (o.head) o.head = o.head.map(function (r) { return r.map(cell); });
          if (o.body) o.body = o.body.map(function (r) { return r.map(cell); });
          if (o.foot) o.foot = o.foot.map(function (r) { return r.map(cell); });
          return at.call(doc, o);
        };
      }
      return doc;
    },
    ready: function () { if (saved === "en" && !EN) start(); if (document.body) placeBtn(); }
  };
})();
