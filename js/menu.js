/* Honey sites: on phones (and short landscape screens) the header folds into one slim row:
   logo · account · ☰. The ☰ button opens the links, search, Pro, language and settings.
   Same file on every site; it only needs <header class="nav">. */
(() => {
"use strict";
const nav = document.querySelector("header.nav"); if (!nav) return;
const MQ = "(max-width: 900px), (max-height: 520px)";
const css = `.menubtn{display:none;width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font-size:22px;line-height:1;cursor:pointer;place-items:center;flex:none}
.menubtn:hover{border-color:var(--y)}
@media ${MQ}{
 .nav{flex-wrap:wrap;gap:8px 10px;padding:8px 14px}
 .nav>.logo{flex:1 1 auto;min-width:0}
 .nav>.menubtn{display:grid;order:5}
 .nav>.acctbtn{order:4}
 .nav>.links,.nav>.search,.nav>.pro-btn,.nav>#langPick,.nav>#openSettings{display:none!important}
 .nav.open{max-height:100vh;max-height:100dvh;overflow-y:auto;overscroll-behavior:contain}
 .nav.open>.search{display:block!important;order:10;flex:1 1 100%;max-width:none;width:100%;margin:6px 0 2px}
 .nav.open>.links{display:flex!important;order:11;flex:1 1 100%;flex-direction:column;gap:0;width:100%}
 .nav.open>.links a,.nav.open>.links .sister{display:block!important;padding:13px 4px;border-top:1px solid var(--line);font-size:17px}
 .nav.open>.pro-btn,.nav.open>#langPick,.nav.open>#openSettings{display:inline-flex!important;order:12;margin:6px 0 8px}
 .nav.open>#langPick{display:inline-block!important;width:auto;padding-right:14px}
 .nav.open>#openSettings{display:grid!important}
}
@media (max-width: 420px){.nav>.acctbtn:not(.out) .nm{display:none}.nav>.acctbtn:not(.out){padding:0 8px 0 6px}}`;
document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

const btn = document.createElement("button");
btn.className = "menubtn"; btn.type = "button";
btn.setAttribute("aria-label", "Menu"); btn.setAttribute("aria-expanded", "false"); btn.textContent = "☰";
nav.appendChild(btn);
const set = open => { nav.classList.toggle("open", open); btn.textContent = open ? "✕" : "☰"; btn.setAttribute("aria-expanded", open); };
btn.addEventListener("click", e => { e.stopPropagation(); set(!nav.classList.contains("open")); if (nav.classList.contains("open")) nav.scrollTop = 0; });
// close after choosing something, searching, pressing Escape, tapping outside or rotating to a wide screen
nav.addEventListener("click", e => { if (e.target.closest(".links a, .pro-btn, #openSettings")) set(false); });
nav.querySelector(".search")?.addEventListener("submit", () => { set(false); document.activeElement?.blur?.(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") set(false); });
document.addEventListener("click", e => { if (nav.classList.contains("open") && !nav.contains(e.target)) set(false); });
matchMedia(MQ).addEventListener?.("change", m => { if (!m.matches) set(false); });
addEventListener("hashchange", () => set(false));
})();
