/* Honey sites: Google Analytics 4, only after the visitor agrees.
   Turn on by setting HONEY_SITE.GA_ID ("G-XXXXXXXXXX") in js/config.js. Same file on every Honey site.
   - Nothing loads and no cookies are set until the visitor presses "Accept".
   - Each in-app page (#movie/603) is counted as its own page (/movie/603) with its title.
   - window.honeyTrack(name, params) sends a custom event (spin, own_saved, login, …). */
(() => {
  "use strict";
  const S = window.HONEY_SITE || {}, GA = (S.GA_ID || "").trim(), SITE = S.ID || "honey";
  const KEY = SITE + ".consent.v1";
  let on = false, last = "";
  window.honeyTrack = (name, params) => { if (on && window.gtag) window.gtag("event", name, params || {}); };
  if (!/^G-[A-Z0-9]{4,}$/.test(GA)) return;

  const get = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
  const set = v => { try { localStorage.setItem(KEY, v); } catch {} };
  const vpath = () => { const h = location.hash.replace(/^#\/?/, ""); return h ? "/" + h.split("?")[0] : location.pathname; };

  function pageview() {
    if (!on) return;
    const p = vpath();
    if (p === last) return;
    last = p;
    // wait a moment so the app has set the new page title
    setTimeout(() => window.gtag("event", "page_view", { page_location: location.origin + p, page_path: p, page_title: document.title }), 700);
  }
  function start() {
    if (on) return;
    on = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA, { send_page_view: false, anonymize_ip: true });
    const s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA);
    document.head.appendChild(s);
    pageview();
    addEventListener("hashchange", pageview);
  }
  function banner() {
    if (document.getElementById("consentBar")) return;
    const b = document.createElement("div");
    b.id = "consentBar"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Cookie choice");
    b.innerHTML = `<p>We'd like to use Google Analytics cookies to see which pages people visit, so we can make ${S.NAME || "this site"} better. Nothing is shared for advertising.</p><div><button type="button" data-c="no">No thanks</button><button type="button" data-c="yes">Accept</button></div>`;
    const css = document.createElement("style");
    css.textContent = "#consentBar{position:fixed;left:12px;right:12px;bottom:12px;z-index:80;max-width:720px;margin:auto;display:flex;flex-wrap:wrap;gap:12px 18px;align-items:center;justify-content:space-between;padding:14px 16px;border-radius:14px;background:#141414;color:#eee;border:1px solid #333;box-shadow:0 10px 40px rgba(0,0,0,.6);font:14px/1.45 system-ui,sans-serif}#consentBar p{margin:0;flex:1 1 320px}#consentBar div{display:flex;gap:8px}#consentBar button{font:inherit;font-weight:700;padding:9px 16px;border-radius:999px;border:1px solid #444;background:transparent;color:inherit;cursor:pointer}#consentBar button[data-c=yes]{background:var(--y,#ffd23f);color:#111;border-color:transparent}";
    document.head.appendChild(css);
    b.onclick = e => {
      const c = e.target.closest("[data-c]"); if (!c) return;
      set(c.dataset.c); b.remove();
      if (c.dataset.c === "yes") start();
    };
    document.body.appendChild(b);
  }
  // footer link to change the choice later
  function footerLink() {
    if (SITE === "uncuthoney") return; // UncutHoney keeps its footer free of links
    const f = document.querySelector("footer p:last-of-type") || document.querySelector("footer");
    if (!f || document.querySelector("[data-cookie-choice]")) return;
    f.insertAdjacentHTML("beforeend", ` · <a href="#" data-cookie-choice>Cookie choice</a>`);
    f.querySelector("[data-cookie-choice]").onclick = e => {
      e.preventDefault();
      if (get() === "yes") { set("no"); location.reload(); } else banner();
    };
  }
  const go = () => { footerLink(); const c = get(); if (c === "yes") start(); else if (!c) banner(); };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", go); else go();
})();
