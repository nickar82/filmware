/* Honey sites: interface languages. Same file on every site; the words are in js/i18n/<lang>.js.
   Loads before app.js. It sets the TMDB/Deezer data language, then translates the page's own words as they
   appear (text, placeholders, tooltips), so the rest of the code can stay in English.
   Visitors pick a language with the 🌐 menu in the header; the first visit follows the browser language. */
(() => {
"use strict";
const LANGS = { en: ["English", "en-US"], el: ["Ελληνικά", "el-GR"], de: ["Deutsch", "de-DE"], fr: ["Français", "fr-FR"], es: ["Español", "es-ES"], bg: ["Български", "bg-BG"], ru: ["Русский", "ru-RU"] };
const C = window.HONEY_SITE || {}, ID = C.ID || "site", KEY = ID + ".lang";
let lang = null;
try { lang = localStorage.getItem(KEY); } catch {}
if (!LANGS[lang]) { const b = (navigator.languages || [navigator.language || "en"]).map(x => String(x).slice(0, 2).toLowerCase()).find(x => LANGS[x]); lang = b || "en"; }
const LOC = LANGS[lang][1];
window.HONEY_LANG = lang;
document.documentElement.lang = lang;
// data language for the site's API (TMDB etc.)
for (const k of ["FLICKHONEY_CONFIG", "FILMWARE_CONFIG", "BINGEHONEY_CONFIG", "LEVELHONEY_CONFIG", "TUNEHONEY_CONFIG", "HONEY_SITE"]) if (window[k] && typeof window[k] === "object") window[k].LANGUAGE = LOC;

// dates written with an English locale in the code follow the chosen language
if (lang !== "en") for (const fn of ["toLocaleDateString", "toLocaleString", "toLocaleTimeString"]) {
  const orig = Date.prototype[fn];
  Date.prototype[fn] = function (loc, opt) { return orig.call(this, !loc || /^en/i.test(String(loc)) ? LOC : loc, opt); };
}

/* ---------- language menu in the header ---------- */
function picker() {
  const head = document.querySelector("header.nav"); if (!head || document.getElementById("langPick")) return;
  const s = document.createElement("select");
  s.id = "langPick"; s.className = "langpick"; s.setAttribute("aria-label", "Language"); s.setAttribute("data-notr", "");
  s.innerHTML = Object.entries(LANGS).map(([k, [n]]) => `<option value="${k}"${k === lang ? " selected" : ""}>${k.toUpperCase()}\u2003\u2003${n}</option>`).join("");
  s.onchange = () => { try { localStorage.setItem(KEY, s.value); } catch {} window.honeyTrack?.("language", { lang: s.value }); location.reload(); };
  const gear = head.querySelector("#openSettings, .icon"); gear ? head.insertBefore(s, gear) : head.appendChild(s);
  const st = document.createElement("style");
  st.textContent = `.langpick{appearance:none;-webkit-appearance:none;background:var(--panel,#181818) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23a7a398' stroke-width='2'%3E%3Ccircle cx='12' cy='12' r='10'/%3E%3Cpath d='M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20'/%3E%3C/svg%3E") no-repeat 9px center;color:var(--ink,#eee);border:1px solid var(--line,#2c2c2c);border-radius:999px;height:40px;padding:0 10px 0 30px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;width:64px;text-overflow:clip;white-space:nowrap;overflow:hidden}
.langpick:hover{border-color:var(--y,#ffd400)}.langpick option{background:#181818;color:#f6f4ec}.langpick option:checked{background:#ffd400;color:#000}`;
  document.head.appendChild(st);
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", picker) : picker();
if (lang === "en") return;

/* ---------- translating the page's words ---------- */
document.write(`<script src="js/i18n/${lang}.js?v=${(document.currentScript?.src.match(/v=(\d+)/) || [])[1] || 1}"><\/script>`);
const T = window.HONEY_T = s => { const d = window.HONEY_DICT || {}; return d[s] ?? s; };
const norm = s => s.replace(/\s+/g, " ").trim();
const done = new WeakMap(); // node -> text we wrote, so we don't translate twice
function tr(raw) {
  const k = norm(raw); if (!k || !/[A-Za-z]/.test(k)) return null;
  const d = window.HONEY_DICT || {};
  let out = d[k];
  if (out == null) for (const [re, f] of window.HONEY_PATTERNS || []) { const m = k.match(re); if (m) { out = f(m, T); break; } }
  if (out == null && /^·\s/.test(k)) { const r = tr(k.slice(2)); if (r != null) out = "· " + r.trim(); }
  if (out == null) return null;
  const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
  return lead + out + trail;
}
const SKIP = "script,style,textarea,input,code,pre,[data-notr],.dsc-body,.rev p";
function textNode(n) {
  if (done.get(n) === n.nodeValue) return;
  const p = n.parentElement; if (!p || p.closest(SKIP)) return;
  const v = tr(n.nodeValue); if (v != null && v !== n.nodeValue) n.nodeValue = v;
  done.set(n, n.nodeValue);
}
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
function attrs(el) {
  if (el.closest?.("[data-notr],script,style")) return;
  for (const a of ATTRS) { const v = el.getAttribute?.(a); if (v && /[A-Za-z]/.test(v)) { const t = tr(v); if (t != null && t !== v) el.setAttribute(a, t); } }
  if ((el.tagName === "INPUT" && /^(button|submit)$/i.test(el.type)) && el.value) { const t = tr(el.value); if (t != null) el.value = t; }
}
function walk(root) {
  if (root.nodeType === 3) return textNode(root);
  if (root.nodeType !== 1) return;
  attrs(root);
  if (root.closest?.(SKIP)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && n.matches(SKIP) ? (attrs(n), NodeFilter.FILTER_REJECT) : NodeFilter.FILTER_ACCEPT });
  let n; while ((n = w.nextNode())) n.nodeType === 3 ? textNode(n) : attrs(n);
}
function start() {
  walk(document.body);
  document.title = tr(document.title) || document.title;
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === "characterData") textNode(m.target);
      else if (m.type === "attributes") attrs(m.target);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  // toasts, confirm and prompt boxes
  for (const f of ["confirm", "prompt", "alert"]) { const o = window[f]; window[f] = (msg, ...r) => o.call(window, tr(String(msg ?? "")) ?? msg, ...r); }
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
})();
