/* Flickhoney — live movie wiki on TMDB data */
(() => {
"use strict";

/* ---------- settings ---------- */
const SKEY = "flickhoney.settings.v1", DBKEY = "flickhoney.db.v1", LKEY = "flickhoney.pro.v1";
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
// keep lists and keys saved under the old name
for (const [o, n] of [["filmware.settings.v1", SKEY], ["filmware.db.v1", DBKEY]]) { try { if (!localStorage.getItem(n) && localStorage.getItem(o)) localStorage.setItem(n, localStorage.getItem(o)); } catch {} }
const base = window.FLICKHONEY_CONFIG || window.FILMWARE_CONFIG || {};
const cfg = Object.assign({ TMDB_KEY: "", OMDB_KEY: "", COUNTRY: "GR", LANGUAGE: "en-US" }, base);
const saved = store.get(SKEY, {});
for (const k of ["TMDB_KEY", "OMDB_KEY", "COUNTRY"]) if (saved[k]) cfg[k] = saved[k];

const COUNTRIES = { GR: "Greece", CY: "Cyprus", BG: "Bulgaria", US: "United States", GB: "United Kingdom", DE: "Germany", FR: "France", IT: "Italy", ES: "Spain", NL: "Netherlands", BE: "Belgium", AT: "Austria", SE: "Sweden", NO: "Norway", DK: "Denmark", FI: "Finland", PL: "Poland", RO: "Romania", PT: "Portugal", IE: "Ireland", TR: "Türkiye", CA: "Canada", AU: "Australia", BR: "Brazil", MX: "Mexico", JP: "Japan", IN: "India" };

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const IMG = (p, size = "w342") => p ? `https://image.tmdb.org/t/p/${size}${p}` : "";
const year = d => (d || "").slice(0, 4);
const pad = n => String(n).padStart(2, "0");
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const THIS_YEAR = new Date().getFullYear();
const rnd = n => Math.floor(Math.random() * n);
const fmtNum = n => Number(n || 0).toLocaleString("en-US");
const ICON = {
  up: '<svg class="i" viewBox="0 0 24 24"><path d="M2 21h4V9H2v12zm20-11a2 2 0 0 0-2-2h-6.3l1-4.6v-.3c0-.4-.2-.8-.4-1.1L13.2 1 6.6 7.6C6.2 8 6 8.5 6 9v10a2 2 0 0 0 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7v-2z"/></svg>',
  down: '<svg class="i" viewBox="0 0 24 24" style="transform:rotate(180deg)"><path d="M2 21h4V9H2v12zm20-11a2 2 0 0 0-2-2h-6.3l1-4.6v-.3c0-.4-.2-.8-.4-1.1L13.2 1 6.6 7.6C6.2 8 6 8.5 6 9v10a2 2 0 0 0 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7v-2z"/></svg>',
  to: '<svg class="i" viewBox="0 0 24 24"><path d="M17 3H7a2 2 0 0 0-2 2v16l7-3 7 3V5a2 2 0 0 0-2-2z"/></svg>',
  seen: '<svg class="i" viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.7 7.6 1 12c1.7 4.4 6 7.5 11 7.5s9.3-3.1 11-7.5C21.3 7.6 17 4.5 12 4.5zM12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',
  share: '<svg class="i" viewBox="0 0 24 24"><path d="M18 16a3 3 0 0 0-2.2 1l-7-4.1a3 3 0 0 0 0-1.8l7-4A3 3 0 1 0 15 5.1l-7 4.1a3 3 0 1 0 0 5.6l7 4.1A3 3 0 1 0 18 16z"/></svg>',
  list: '<svg class="i" viewBox="0 0 24 24"><path d="M3 6h12v2H3zm0 5h12v2H3zm0 5h8v2H3zm14-2v-3h2v3h3v2h-3v3h-2v-3h-3v-2z"/></svg>',
  lock: '<svg class="i" viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M17 9V7A5 5 0 0 0 7 7v2H5v13h14V9zM9 7a3 3 0 0 1 6 0v2H9z"/></svg>',
  check: '<svg class="i" viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
  stats: '<svg class="i" viewBox="0 0 24 24"><path d="M4 20h4V10H4zm6 0h4V4h-4zm6 0h4v-7h-4z"/></svg>',
  play: '<svg class="i" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg class="i" viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
  star: '<svg class="i" viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M12 17.3l6.2 3.7-1.6-7 5.4-4.7-7.2-.6L12 2 9.2 8.7 2 9.3l5.4 4.7-1.6 7z"/></svg>'
};
$$("[data-icon]").forEach(e => e.innerHTML = ICON[e.dataset.icon]);

let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1800); }

/* ---------- API ---------- */
const cache = new Map();
async function tmdb(path, params = {}) {
  const u = new URL("https://api.themoviedb.org/3" + path);
  const p = Object.assign({ language: cfg.LANGUAGE }, params);
  const bearer = cfg.TMDB_KEY.length > 50;
  if (!bearer) p.api_key = cfg.TMDB_KEY;
  for (const [k, v] of Object.entries(p)) if (v !== "" && v != null) u.searchParams.set(k, v);
  const key = u.toString();
  if (cache.has(key)) return cache.get(key);
  const pr = fetch(key, { headers: bearer ? { Authorization: "Bearer " + cfg.TMDB_KEY, accept: "application/json" } : { accept: "application/json" } })
    .then(r => { if (!r.ok) { const e = new Error("TMDB " + r.status); e.status = r.status; throw e; } return r.json(); });
  cache.set(key, pr);
  pr.catch(() => cache.delete(key));
  return pr;
}
async function omdb(imdbId) {
  if (!cfg.OMDB_KEY || !imdbId) return null;
  const k = "omdb:" + imdbId;
  if (!cache.has(k)) cache.set(k, fetch(`https://www.omdbapi.com/?apikey=${encodeURIComponent(cfg.OMDB_KEY)}&i=${encodeURIComponent(imdbId)}`).then(r => r.json()).catch(() => null));
  return cache.get(k);
}

/* ---------- my lists database (saved in this browser) ---------- */
let db = store.get(DBKEY, { movies: {} });
if (!db.movies) db = { movies: {} };
if (!db.lists) db.lists = {};
const MOV = new Map(); // id -> {t,p,y,r} seen on screen, so buttons can save it
const remember = m => {
  if (!m || !m.id) return;
  const g = m.genres ? m.genres.map(x => x.name) : m.genre_ids ? m.genre_ids.map(gName).filter(Boolean) : m.g;
  const info = { t: m.title || m.t, p: m.poster_path ?? m.p, y: year(m.release_date) || m.y, r: m.vote_average ?? m.r, g, rt: m.runtime || m.rt };
  const old = MOV.get(String(m.id)) || {};
  for (const k in info) if (info[k] === undefined || (Array.isArray(info[k]) && !info[k].length && old[k])) delete info[k];
  MOV.set(String(m.id), Object.assign(old, info));
};
const inLists = id => Object.values(db.lists).some(l => l.ids.includes(String(id)));
const st = id => db.movies[id] || {};
function setState(id, patch) {
  id = String(id);
  const info = MOV.get(id) || {};
  const cur = Object.assign({ id }, db.movies[id] || {}, info, patch, { at: Date.now() });
  if (!cur.v && !cur.w && !inLists(id)) delete db.movies[id]; else db.movies[id] = cur;
  store.set(DBKEY, db);
  syncButtons(id); counts();
  if (!$("#home").hidden) renderList();
}
function act(id, a) {
  const s = st(id);
  if (a === "up" || a === "down") {
    const v = a === "up" ? 1 : -1, nv = s.v === v ? 0 : v;
    setState(id, { v: nv });
    toast(nv === 1 ? "Liked" : nv === -1 ? "Disliked" : "Rating removed");
  } else {
    const nw = s.w === a ? "" : a;
    setState(id, { w: nw });
    toast(nw === "to" ? "Added to To watch" : nw === "seen" ? "Marked as watched" : a === "to" ? "Removed from To watch" : "Unmarked as watched");
  }
}
function pressed(id, a) { const s = st(id); return a === "up" ? s.v === 1 : a === "down" ? s.v === -1 : s.w === a; }
function syncButtons(id) {
  $$(`[data-act][data-id="${id}"]`).forEach(b => b.setAttribute("aria-pressed", pressed(id, b.dataset.act)));
  $$(`.card[data-mid="${id}"] .flag`).forEach(f => f.remove());
  const w = st(id).w;
  if (w) $$(`.card[data-mid="${id}"] .poster`).forEach(p => p.insertAdjacentHTML("beforeend", flag(w)));
}
const flag = w => w ? `<span class="flag">${w === "seen" ? "Watched" : "To watch"}</span>` : "";
function counts() {
  const all = Object.values(db.movies);
  const n = { to: all.filter(m => m.w === "to").length, seen: all.filter(m => m.w === "seen").length, up: all.filter(m => m.v === 1).length, down: all.filter(m => m.v === -1).length };
  $("#toCount").textContent = n.to;
}

/* ---------- cards ---------- */
const LABEL = { up: "Like", down: "Dislike", to: "To watch", seen: "Watched" };
function card(m, rmList) {
  remember(m);
  const id = m.id, t = m.title || m.t, p = m.poster_path ?? m.p, y = year(m.release_date) || m.y || "", r = m.vote_average ?? m.r;
  const btns = ["up", "down", "to", "seen"].map(a => `<button class="vb ${a}" data-act="${a}" data-id="${id}" aria-pressed="${pressed(String(id), a)}" aria-label="${LABEL[a]}" title="${LABEL[a]}">${ICON[a]}</button>`).join("");
  return `<a class="card" href="#movie/${id}" data-mid="${id}"><div class="poster">${p ? `<img src="${esc(IMG(p))}" alt="" loading="lazy">` : `<div class="noimg">${esc(t)}</div>`}${r ? `<span class="badge">${ICON.star}${Number(r).toFixed(1)}</span>` : ""}${flag(st(String(id)).w)}<div class="votes">${btns}</div>${rmList ? `<button class="rm" data-rm="${id}" data-list="${rmList}" aria-label="Remove from list" title="Remove from list">✕</button>` : ""}</div><h3>${esc(t)}</h3><span class="yr">${esc(y)}</span></a>`;
}
const skeletons = n => Array.from({ length: n }, () => `<div><div class="skel"></div></div>`).join("");
const errBox = e => `<div class="empty">${e && e.status === 401 ? "Your TMDB key was not accepted. Open Settings (⚙) and check it." : "Couldn't load movies. Check your internet connection and try again."}</div>`;

document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (b) { e.preventDefault(); e.stopPropagation(); act(b.dataset.id, b.dataset.act); }
}, true);

/* ---------- genres ---------- */
let GENRES = [];
const gName = id => (GENRES.find(g => g.id === id) || {}).name || "";

/* ---------- hero ---------- */
let heroTimer;
async function loadHero() {
  const rail = $("#heroRail");
  try {
    const d = await tmdb("/trending/movie/week");
    const list = d.results.filter(m => m.backdrop_path).slice(0, 8);
    list.forEach(remember);
    rail.innerHTML = list.map((m, i) => `<a class="slide" href="#movie/${m.id}"><img src="${esc(IMG(m.backdrop_path, "w1280"))}" alt="" ${i ? 'loading="lazy"' : ""}><div class="in">${m.poster_path ? `<img src="${esc(IMG(m.poster_path))}" alt="">` : ""}<div><div class="rank">#${i + 1} trending this week</div><h1>${esc(m.title)}</h1><div class="facts"><span>${year(m.release_date)}</span><span>★ ${m.vote_average.toFixed(1)}</span><span>${esc(m.genre_ids.slice(0, 2).map(gName).join(", "))}</span></div><p>${esc(m.overview)}</p></div></div></a>`).join("");
  } catch (e) { rail.innerHTML = `<div class="slide"><div class="in"><div><h1>Flickhoney</h1><p>${e.status === 401 ? "Add your TMDB key in Settings to load movies." : "Couldn't load trending movies."}</p></div></div></div>`; }
  const step = d => { const w = rail.clientWidth, i = Math.round(rail.scrollLeft / w), n = rail.children.length; rail.scrollTo({ left: ((i + d + n) % n) * w, behavior: "smooth" }); };
  $("#heroPrev").onclick = () => step(-1);
  $("#heroNext").onclick = () => step(1);
  rail.onkeydown = e => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); };
  clearInterval(heroTimer);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let paused = false;
    $(".hero").onmouseenter = () => paused = true; $(".hero").onmouseleave = () => paused = false;
    heroTimer = setInterval(() => { if (!paused && !$("#home").hidden && document.visibilityState === "visible") step(1); }, 8000);
  }
}

/* ---------- discover ---------- */
async function spin() {
  const box = $("#spin");
  try {
    const d = await tmdb("/discover/movie", { sort_by: "popularity.desc", "vote_count.gte": 1500, include_adult: false, page: 1 + rnd(25) });
    const m = d.results[rnd(d.results.length)];
    remember(m);
    box.innerHTML = `<a class="card" href="#movie/${m.id}" data-mid="${m.id}"><div class="poster">${m.poster_path ? `<img src="${esc(IMG(m.poster_path))}" alt="">` : `<div class="noimg">${esc(m.title)}</div>`}</div></a><div><p class="small" style="margin:0">Tonight's pick</p><h3>${esc(m.title)}</h3><span class="mut">${year(m.release_date)} · ★ ${m.vote_average.toFixed(1)}</span><div class="acts"><button class="btn" id="spinAgain">Spin again</button><a class="btn ghost" href="#movie/${m.id}">Open page</a><button class="btn ghost" data-act="to" data-id="${m.id}" aria-pressed="${pressed(String(m.id), "to")}">${ICON.to}To watch</button></div></div>`;
    $("#spinAgain").onclick = spin;
  } catch (e) { box.innerHTML = `<div class="spin-empty">${errBox(e)}</div>`; }
}
const MOODS = [
  { n: "Feel-good", g: "35|10751" }, { n: "Edge of your seat", g: "53|28" }, { n: "Mind-bending", g: "878|9648" },
  { n: "Tearjerker", g: "18,10749" }, { n: "Scary night", g: "27" }, { n: "Animated", g: "16" }, { n: "Epic adventure", g: "12" }
];
let mood = 0;
async function loadMood() {
  $("#moods").innerHTML = MOODS.map((m, i) => `<button class="chip" data-mood="${i}" aria-pressed="${i === mood}">${m.n}</button>`).join("");
  const row = $("#moodRow"); row.innerHTML = skeletons(6);
  try {
    const d = await tmdb("/discover/movie", { with_genres: MOODS[mood].g, sort_by: "vote_average.desc", "vote_count.gte": 1000, include_adult: false, page: 1 + rnd(3) });
    row.innerHTML = d.results.sort(() => Math.random() - .5).slice(0, 12).map(card).join("");
  } catch (e) { row.innerHTML = errBox(e); }
}
$("#moods").onclick = e => { const b = e.target.closest("[data-mood]"); if (b) { mood = +b.dataset.mood; loadMood(); } };

async function loadGenreChips() {
  const box = $("#genreChips");
  box.innerHTML = GENRES.map(g => `<button class="chip" data-genre="${g.id}">${esc(g.name)}<b data-gc="${g.id}"></b></button>`).join("");
  GENRES.forEach(g => tmdb("/discover/movie", { with_genres: g.id, include_adult: false }).then(d => { const b = $(`[data-gc="${g.id}"]`); if (b) b.textContent = fmtNum(d.total_results); }).catch(() => {}));
}
$("#genreChips").onclick = e => { const b = e.target.closest("[data-genre]"); if (b) { $("#fGenre").value = b.dataset.genre; $("#q").value = ""; browse(true); $("#browse").scrollIntoView(); } };

/* ---------- browse ---------- */
const fDecade = $("#fDecade"), fYear = $("#fYear");
for (let d = Math.floor(THIS_YEAR / 10) * 10; d >= 1900; d -= 10) fDecade.insertAdjacentHTML("beforeend", `<option value="${d}">${d}s</option>`);
fDecade.onchange = () => {
  const d = +fDecade.value;
  $("#yearWrap").hidden = !d;
  if (d) {
    let o = `<option value="">All of the ${d}s</option>`;
    for (let y = Math.min(d + 9, THIS_YEAR); y >= d; y--) o += `<option value="${y}">${y}</option>`;
    fYear.innerHTML = o;
  } else fYear.innerHTML = "";
  browse(true);
};
["#fGenre", "#fYear", "#fRating", "#fSort"].forEach(s => $(s).onchange = () => browse(true));

let bPage = 1, bBusy = false;
function filters() {
  return { q: $("#q").value.trim(), g: $("#fGenre").value, d: fDecade.value, y: fYear.value, r: $("#fRating").value, s: $("#fSort").value };
}
async function browse(reset) {
  if (bBusy) return; bBusy = true;
  const f = filters(), grid = $("#grid"), more = $("#loadMore");
  if (reset) { bPage = 1; grid.innerHTML = skeletons(12); }
  try {
    let d, list;
    if (f.q) {
      d = await tmdb("/search/movie", { query: f.q, page: bPage, include_adult: false, primary_release_year: f.y });
      list = d.results.filter(m => (!f.g || m.genre_ids.includes(+f.g)) && (!f.d || f.y || (+year(m.release_date) >= +f.d && +year(m.release_date) <= +f.d + 9)) && (!f.r || m.vote_average >= +f.r));
      $("#browseTitle").textContent = "Search results";
      $("#count").innerHTML = `<span>${fmtNum(d.total_results)}</span> results for “${esc(f.q)}”${list.length < d.results.length ? " (filters applied)" : ""}`;
    } else {
      const p = { sort_by: f.s, include_adult: false, include_video: false, page: bPage, with_genres: f.g };
      let minVotes = 0;
      if (f.y) p.primary_release_year = f.y;
      else if (f.d) { p["primary_release_date.gte"] = `${f.d}-01-01`; p["primary_release_date.lte"] = `${+f.d + 9}-12-31`; }
      if (f.r) { p["vote_average.gte"] = f.r; minVotes = 200; }
      if (f.s === "vote_average.desc") minVotes = Math.max(minVotes, f.y || f.d ? 150 : 500);
      if (f.s === "primary_release_date.desc") { minVotes = Math.max(minVotes, 10); if (!p["primary_release_date.lte"] || p["primary_release_date.lte"] > todayStr()) p["primary_release_date.lte"] = todayStr(); }
      if (f.s === "title.asc") minVotes = Math.max(minVotes, 50);
      if (minVotes) p["vote_count.gte"] = minVotes;
      d = await tmdb("/discover/movie", p);
      list = d.results;
      const gn = f.g ? gName(+f.g) + " " : "", when = f.y || (f.d ? f.d + "s" : "");
      $("#browseTitle").textContent = `${gn}${gn ? "movies" : "All movies"}${when ? " · " + when : ""}`;
      $("#count").innerHTML = `<span>${fmtNum(d.total_results)}</span> movies found`;
    }
    const html = list.map((m, i) => card(m) + ((i + 1) % 10 === 0 ? `<div class="adtile" data-ad="grid"></div>` : "")).join("");
    if (reset) grid.innerHTML = html || `<div class="empty">No movies match. Try other filters.</div>`;
    else grid.insertAdjacentHTML("beforeend", html);
    more.hidden = bPage >= Math.min(d.total_pages, 500);
    fillAds();
  } catch (e) { if (reset) grid.innerHTML = errBox(e); }
  bBusy = false;
}
$("#loadMore").onclick = () => { bPage++; browse(false); };
let qT;
$("#q").oninput = () => { clearTimeout(qT); qT = setTimeout(() => browse(true), 350); };
$("#searchForm").onsubmit = e => { e.preventDefault(); clearTimeout(qT); go("browse"); browse(true); };

/* ---------- my lists ---------- */
let tab = "to";
const BASE_TABS = [["to", "To watch"], ["seen", "Watched"], ["up", "Liked"], ["down", "Disliked"]];
function renderTabs() {
  const all = Object.values(db.movies);
  const n = { to: all.filter(m => m.w === "to").length, seen: all.filter(m => m.w === "seen").length, up: all.filter(m => m.v === 1).length, down: all.filter(m => m.v === -1).length };
  const lock = isPro() ? "" : `<span class="protag">${ICON.lock}PRO</span>`;
  $("#tabs").innerHTML = BASE_TABS.map(([k, l]) => `<button class="chip" data-tab="${k}" aria-pressed="${tab === k}">${ICON[k]}${l} <b>${n[k]}</b></button>`).join("")
    + Object.entries(db.lists).sort((x, y) => x[1].at - y[1].at).map(([k, l]) => `<button class="chip" data-tab="L:${k}" aria-pressed="${tab === "L:" + k}">${ICON.list}${esc(l.name)} <b>${l.ids.length}</b></button>`).join("")
    + `<button class="chip ghostchip" data-newlist>+ New list ${lock}</button><button class="chip" data-tab="stats" aria-pressed="${tab === "stats"}">${ICON.stats}My stats ${lock}</button>`;
}
$("#tabs").onclick = e => {
  if (e.target.closest("[data-newlist]")) { if (!isPro()) return openPro("Custom lists are part of Flickhoney Pro."); return openListModal(null); }
  const b = e.target.closest("[data-tab]"); if (!b) return;
  if (b.dataset.tab === "stats" && !isPro()) return openPro("Your movie stats are part of Flickhoney Pro.");
  tab = b.dataset.tab; renderList();
};
function renderList() {
  if (tab.startsWith("L:") && !db.lists[tab.slice(2)]) tab = "to";
  if ((tab === "stats" || tab.startsWith("L:")) && !isPro()) tab = "to";
  renderTabs(); counts();
  const grid = $("#listGrid"), sb = $("#statsBox"), tools = $("#listTools");
  tools.innerHTML = ""; sb.hidden = tab !== "stats"; grid.hidden = tab === "stats";
  if (tab === "stats") { sb.innerHTML = statsHTML(); return; }
  let all, empty, rm = null;
  if (tab.startsWith("L:")) {
    const L = db.lists[tab.slice(2)]; rm = tab.slice(2);
    all = L.ids.map(id => db.movies[id]).filter(Boolean);
    empty = "This list is empty. Open any movie and press “Add to list”.";
    tools.innerHTML = `<div class="ltools"><span class="mut">${all.length} ${all.length === 1 ? "movie" : "movies"}</span><button class="btn ghost" id="renameList">Rename</button><button class="btn ghost danger" id="delList">Delete list</button></div>`;
    $("#renameList").onclick = () => openListModal(null, rm);
    $("#delList").onclick = e => { const b = e.currentTarget; if (b.dataset.sure) { const ids = L.ids; delete db.lists[rm]; ids.forEach(id => setState(id, {})); store.set(DBKEY, db); tab = "to"; renderList(); toast("List deleted"); } else { b.dataset.sure = 1; b.textContent = "Click again to delete"; } };
  } else {
    all = Object.values(db.movies).filter(m => tab === "up" ? m.v === 1 : tab === "down" ? m.v === -1 : m.w === tab).sort((a, b) => b.at - a.at);
    empty = { to: "Nothing to watch yet. Press the bookmark on any poster to add it here.", seen: "No watched movies yet. Press the eye on a poster to mark it.", up: "No liked movies yet.", down: "No disliked movies yet." }[tab];
  }
  grid.innerHTML = all.length ? all.map(m => card(m, rm)).join("") : `<div class="empty">${empty}</div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-rm]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const L = db.lists[b.dataset.list]; if (!L) return;
  L.ids = L.ids.filter(x => x !== b.dataset.rm); store.set(DBKEY, db); setState(b.dataset.rm, {}); toast(`Removed from ${L.name}`);
}, true);

/* custom lists modal (Pro) */
let lmMovie = null;
function openListModal(movieId, renameId) {
  lmMovie = movieId ? String(movieId) : null;
  const box = $("#listBox"), lists = Object.entries(db.lists).sort((x, y) => x[1].at - y[1].at);
  if (renameId) {
    box.innerHTML = `<button class="x" data-close aria-label="Close">✕</button><h2 class="mh">Rename list</h2><form id="lmForm" class="lmform"><input id="lmName" maxlength="40" required value="${esc(db.lists[renameId].name)}" aria-label="List name"><button class="btn">Save</button></form>`;
    $("#lmForm").onsubmit = e => { e.preventDefault(); db.lists[renameId].name = $("#lmName").value.trim() || db.lists[renameId].name; store.set(DBKEY, db); $("#listModal").hidden = true; renderList(); };
  } else {
    const info = lmMovie ? (MOV.get(lmMovie) || db.movies[lmMovie] || {}) : null;
    box.innerHTML = `<button class="x" data-close aria-label="Close">✕</button><h2 class="mh">${lmMovie ? "Add “" + esc(info.t || "movie") + "” to a list" : "New list"}</h2>
      ${lmMovie ? (lists.length ? `<div class="lmlist">${lists.map(([k, l]) => `<label class="lmrow"><input type="checkbox" data-lk="${k}" ${l.ids.includes(lmMovie) ? "checked" : ""}><span>${esc(l.name)}</span><small>${l.ids.length}</small></label>`).join("")}</div>` : `<p class="mut">You have no lists yet. Make your first one:</p>`) : ""}
      <form id="lmForm" class="lmform"><input id="lmName" maxlength="40" required placeholder="List name, e.g. Christmas movies" aria-label="New list name"><button class="btn">${lmMovie ? "Create and add" : "Create list"}</button></form>`;
    $$("[data-lk]", box).forEach(c => c.onchange = () => {
      const L = db.lists[c.dataset.lk];
      L.ids = c.checked ? [...new Set([...L.ids, lmMovie])] : L.ids.filter(x => x !== lmMovie);
      store.set(DBKEY, db); setState(lmMovie, {}); toast(c.checked ? `Added to ${L.name}` : `Removed from ${L.name}`);
    });
    $("#lmForm").onsubmit = e => {
      e.preventDefault();
      const name = $("#lmName").value.trim(); if (!name) return;
      const k = "l" + Date.now().toString(36);
      db.lists[k] = { name, ids: lmMovie ? [lmMovie] : [], at: Date.now() };
      store.set(DBKEY, db);
      if (lmMovie) { setState(lmMovie, {}); toast(`Added to ${name}`); openListModal(lmMovie); }
      else { $("#listModal").hidden = true; tab = "L:" + k; renderList(); toast("List created"); }
    };
  }
  $("#listModal").hidden = false; setTimeout(() => $("#lmName")?.focus(), 30);
}

/* stats (Pro) */
function statsHTML() {
  const all = Object.values(db.movies), seen = all.filter(m => m.w === "seen");
  const mins = seen.reduce((a, m) => a + (m.rt || 0), 0), noRt = seen.filter(m => !m.rt).length;
  const count = (arr, f) => { const c = {}; arr.forEach(m => [].concat(f(m) || []).forEach(k => { if (k) c[k] = (c[k] || 0) + 1; })); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
  const bars = rows => { const max = Math.max(1, ...rows.map(r => r[1])); return rows.length ? rows.map(([k, v]) => `<div class="sbar"><span>${esc(k)}</span><div class="track"><i style="width:${v / max * 100}%"></i></div><b>${v}</b></div>`).join("") : `<p class="mut">Mark movies as watched to see this.</p>`; };
  const genres = count(seen, m => m.g).slice(0, 8);
  const decades = count(seen, m => m.y ? Math.floor(m.y / 10) * 10 + "s" : null).sort((a, b) => a[0].localeCompare(b[0]));
  const liked = all.filter(m => m.v === 1), favG = count(liked, m => m.g)[0];
  const rated = seen.filter(m => m.r), avg = rated.length ? rated.reduce((a, m) => a + m.r, 0) / rated.length : 0;
  return `<div class="stats">
    <div class="kpis">
      <div class="kpi"><b>${seen.length}</b><span>movies watched</span></div>
      <div class="kpi"><b>${Math.floor(mins / 60)}<small>h</small> ${mins % 60}<small>m</small></b><span>watching time${noRt ? ` (+${noRt} without runtime)` : ""}</span></div>
      <div class="kpi"><b>${all.filter(m => m.w === "to").length}</b><span>still to watch</span></div>
      <div class="kpi"><b>${liked.length}<small> / ${all.filter(m => m.v === -1).length}</small></b><span>liked / disliked</span></div>
      <div class="kpi"><b>${avg ? avg.toFixed(1) : "–"}</b><span>avg. TMDB score of what you watched</span></div>
      <div class="kpi"><b class="sm">${favG ? esc(favG[0]) : "–"}</b><span>genre you like most</span></div>
    </div>
    <div class="two"><div><h3>Top genres you watch</h3>${bars(genres)}</div><div><h3>Decades you watch</h3>${bars(decades)}</div></div>
    <p class="small">Runtimes and genres are saved when you open a movie's page.</p>
  </div>`;
}
$("#exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `flickhoney-lists-${todayStr()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$("#importFile").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data.movies) throw 0;
    Object.assign(db.movies, data.movies);
    for (const [k, l] of Object.entries(data.lists || {})) db.lists[k] = db.lists[k] ? { ...db.lists[k], ids: [...new Set([...db.lists[k].ids, ...l.ids])] } : l;
    store.set(DBKEY, db); counts(); renderList(); toast("Lists imported");
  } catch { toast("That file isn't a Flickhoney export"); }
  e.target.value = "";
};

/* ---------- movie page ---------- */
let curMovie = null;
async function showMovie(id) {
  const pg = $("#moviePage");
  pg.innerHTML = `<div class="mhero"><div class="in"><div class="skel"></div><div><h1>Loading…</h1></div></div></div>`;
  window.scrollTo(0, 0);
  let m;
  try {
    m = await tmdb(`/movie/${id}`, { append_to_response: "credits,videos,watch/providers,reviews,recommendations,similar,external_ids,images,release_dates,alternative_titles", include_image_language: "en,null", include_video_language: "en,null" });
  } catch (e) { pg.innerHTML = `<div class="sec">${errBox(e)}<p><a class="btn" href="#">Back to Flickhoney</a></p></div>`; return; }
  curMovie = m; remember(m);
  if (db.movies[m.id]) { Object.assign(db.movies[m.id], MOV.get(String(m.id))); store.set(DBKEY, db); }
  document.title = `${m.title} (${year(m.release_date)}) · Flickhoney`;
  const crew = m.credits?.crew || [];
  const dirs = [...new Set(crew.filter(c => c.job === "Director").map(c => c.name))];
  const writers = [...new Set(crew.filter(c => ["Screenplay", "Writer", "Story", "Novel"].includes(c.job)).map(c => c.name))].slice(0, 3);
  const rel = (m.release_dates?.results || []);
  const cert = ((rel.find(r => r.iso_3166_1 === cfg.COUNTRY) || rel.find(r => r.iso_3166_1 === "US") || {}).release_dates || []).map(r => r.certification).find(Boolean);
  const rt = m.runtime ? `${Math.floor(m.runtime / 60)}h ${m.runtime % 60}m` : "";
  const vids = (m.videos?.results || []).filter(v => v.site === "YouTube");
  const trailer = vids.find(v => v.type === "Trailer" && v.official) || vids.find(v => v.type === "Trailer") || vids.find(v => v.type === "Teaser") || vids[0];
  const shots = (m.images?.backdrops || []).slice(0, 16);
  const recs = (m.recommendations?.results?.length ? m.recommendations.results : m.similar?.results || []).slice(0, 14);
  const imdbId = m.external_ids?.imdb_id || m.imdb_id;
  const voteBtns = ["up", "down", "to", "seen"].map(a => `<button class="btn ghost ${a}" data-act="${a}" data-id="${m.id}" aria-pressed="${pressed(String(m.id), a)}">${ICON[a]}${LABEL[a]}</button>`).join("");

  pg.innerHTML = `
  <section class="mhero">${m.backdrop_path ? `<img class="bd" src="${esc(IMG(m.backdrop_path, "w1280"))}" alt="">` : ""}
    <div class="in">
      <div class="poster">${m.poster_path ? `<img src="${esc(IMG(m.poster_path, "w500"))}" alt="${esc(m.title)} poster">` : `<div class="noimg">${esc(m.title)}</div>`}</div>
      <div>
        <a class="back" href="#">‹ Back to all movies</a>
        <h1>${esc(m.title)}</h1>
        ${m.tagline ? `<p class="tagline">${esc(m.tagline)}</p>` : ""}
        <div class="facts">${[year(m.release_date), cert, rt, m.original_title !== m.title ? "Original title: " + m.original_title : ""].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join("")}</div>
        <div class="tags">${(m.genres || []).map(g => `<a class="tag" href="#" data-genre-go="${g.id}">${esc(g.name)}</a>`).join("")}</div>
        <p class="overview">${esc(m.overview || "No description yet.")}</p>
        <div class="crew">${dirs.length ? `<span>Directed by <b>${esc(dirs.join(", "))}</b></span>` : ""}${writers.length ? `<span>Written by <b>${esc(writers.join(", "))}</b></span>` : ""}</div>
        <div class="myvote">${voteBtns}<button class="btn ghost" id="addList">${ICON.list}Add to list${isPro() ? "" : ` <span class="protag">${ICON.lock}PRO</span>`}</button><button class="btn" id="shareBtn">${ICON.share}Share</button></div>
      </div>
    </div>
  </section>

  <section class="sec"><h2>Ratings</h2><div class="scores" id="scores">${scoreCards(m, null, imdbId)}</div>
  ${cfg.OMDB_KEY ? "" : `<p class="small">Add a free OMDb key in Settings (⚙) to show IMDb, Rotten Tomatoes and Metacritic scores here.</p>`}</section>

  ${details(m)}

  <section class="sec two">
    <div><h2>Trailer</h2>${trailer ? `<div class="trailer" id="trailer"><button class="play" data-yt="${esc(trailer.key)}" aria-label="Play trailer"><img src="https://i.ytimg.com/vi/${esc(trailer.key)}/hqdefault.jpg" alt=""><span>▶</span></button></div>
      <div class="vids">${vids.slice(0, 5).map(v => `<a class="chip" href="https://www.youtube.com/watch?v=${esc(v.key)}" target="_blank" rel="noopener">${esc(v.type)}: ${esc(v.name.slice(0, 40))}</a>`).join("")}</div>`
      : `<div class="empty">No trailer on TMDB yet. <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(m.title + " " + year(m.release_date) + " trailer")}" target="_blank" rel="noopener">Search YouTube</a></div>`}</div>
    <div class="watch"><div class="watchhead"><h2>Where to watch</h2><select id="wCountry" aria-label="Country">${Object.entries(COUNTRIES).map(([c, n]) => `<option value="${c}" ${c === cfg.COUNTRY ? "selected" : ""}>${n}</option>`).join("")}</select></div><div id="providers"></div></div>
  </section>

  <div class="sec"><div class="adband" data-ad="movie"></div></div>

  ${m.credits?.cast?.length ? `<section class="sec"><h2>Cast</h2><div class="cast">${m.credits.cast.slice(0, 24).map(p => `<button class="person" data-person="${p.id}"><div class="ph">${p.profile_path ? `<img src="${esc(IMG(p.profile_path, "w185"))}" alt="" loading="lazy">` : `<span class="initial">${esc((p.name || "?")[0])}</span>`}</div><div class="t"><b>${esc(p.name)}</b><small>${esc(p.character || "")}</small></div></button>`).join("")}</div></section>` : ""}

  ${crewHTML(crew)}

  <section class="sec" id="soundtrack"><h2>Soundtrack</h2><div id="stBox">${soundtrackShell(m, crew)}</div></section>

  ${shots.length ? `<section class="sec"><h2>Screenshots</h2><div class="shots">${shots.map((s, i) => `<button class="shot" data-shot="${i}" aria-label="Open screenshot ${i + 1}"><img src="${esc(IMG(s.file_path, "w780"))}" alt="" loading="lazy"></button>`).join("")}</div></section>` : ""}

  <section class="sec"><h2>Reviews</h2>${reviews(m)}</section>

  ${recs.length ? `<section class="sec"><h2>More like this</h2><div class="row">${recs.map(card).join("")}</div></section>` : ""}
  <div class="pad"></div>`;

  renderProviders(m);
  $("#shareBtn").onclick = () => share(m);
  $("#addList").onclick = () => isPro() ? openListModal(m.id) : openPro("Custom lists are part of Flickhoney Pro.");
  fillAds();
  if (imdbId && cfg.OMDB_KEY) omdb(imdbId).then(o => { const b = $("#usGross"); if (curMovie === m && b && o && o.BoxOffice && o.BoxOffice !== "N/A") { b.textContent = o.BoxOffice; b.closest(".dl").hidden = false; } });
  $("#wCountry").onchange = e => { cfg.COUNTRY = e.target.value; saveSettings(); renderProviders(m); };
  const tr = $("#trailer");
  if (tr) tr.onclick = e => {
    const b = e.target.closest("[data-yt]"); if (!b) return;
    const k = encodeURIComponent(b.dataset.yt);
    // YouTube blocks embeds on pages opened as a local file (error 153): open on YouTube instead
    if (location.protocol === "file:") { window.open(`https://www.youtube.com/watch?v=${k}`, "_blank", "noopener"); return; }
    tr.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${k}?autoplay=1&rel=0&origin=${encodeURIComponent(location.origin)}" title="Trailer" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  };
  $$(".shot", pg).forEach(b => b.onclick = () => openLightbox(shots, +b.dataset.shot));
  loadSoundtrack(m);
  if (imdbId && cfg.OMDB_KEY) omdb(imdbId).then(o => { if (curMovie === m && o && o.Response !== "False") $("#scores").innerHTML = scoreCards(m, o, imdbId); });
}

/* ---------- crew ---------- */
const JOBS = [
  ["Director", "Director"], ["Screenplay", "Screenplay"], ["Writer", "Writer"], ["Story", "Story"], ["Novel", "Novel"], ["Characters", "Characters"],
  ["Producer", "Producer"], ["Original Music Composer", "Music"], ["Music", "Music"], ["Director of Photography", "Cinematography"],
  ["Editor", "Editor"], ["Production Design", "Production design"], ["Costume Design", "Costumes"], ["Casting", "Casting"],
  ["Visual Effects Supervisor", "Visual effects"], ["Stunt Coordinator", "Stunts"], ["Executive Producer", "Executive producer"]
];
function crewHTML(crew) {
  const rank = j => { const i = JOBS.findIndex(x => x[0] === j); return i < 0 ? 99 : i; };
  const people = new Map();
  crew.filter(c => rank(c.job) < 99).forEach(c => {
    const p = people.get(c.id) || { id: c.id, name: c.name, img: c.profile_path, jobs: [], r: 99, pop: c.popularity || 0 };
    const label = JOBS[rank(c.job)][1];
    if (!p.jobs.includes(label)) p.jobs.push(label);
    p.r = Math.min(p.r, rank(c.job)); people.set(c.id, p);
  });
  const list = [...people.values()].sort((a, b) => a.r - b.r || b.pop - a.pop);
  // keep it short: max 3 producers / exec producers
  let prod = 0; const out = list.filter(p => { if (p.r >= 6 && /producer/i.test(p.jobs[0])) return ++prod <= 3; return true; }).slice(0, 18);
  if (!out.length) return "";
  return `<section class="sec"><h2>Crew</h2><div class="cast">${out.map(p => `<button class="person" data-person="${p.id}"><div class="ph">${p.img ? `<img src="${esc(IMG(p.img, "w185"))}" alt="" loading="lazy">` : `<span class="initial">${esc((p.name || "?")[0])}</span>`}</div><div class="t"><b>${esc(p.name)}</b><small class="job">${esc(p.jobs.join(", "))}</small></div></button>`).join("")}</div></section>`;
}

/* ---------- soundtrack (iTunes Search API) ---------- */
let stAudio = null;
function stLinks(m) {
  const q = encodeURIComponent(`${m.title} soundtrack`);
  return `<div class="stlinks"><a class="chip" href="https://open.spotify.com/search/${q}" target="_blank" rel="noopener">Spotify</a><a class="chip" href="https://music.apple.com/search?term=${q}" target="_blank" rel="noopener">Apple Music</a><a class="chip" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">YouTube</a><a class="chip" href="https://www.whatsong.org/search?q=${encodeURIComponent(m.title)}" target="_blank" rel="noopener">Songs in the movie</a></div>`;
}
function soundtrackShell(m, crew) {
  const comps = [...new Map(crew.filter(c => c.job === "Original Music Composer" || c.job === "Music").map(c => [c.id, c])).values()];
  return `${comps.length ? `<p class="composer">Music by ${comps.map(c => `<button class="linkbtn" data-person="${c.id}">${esc(c.name)}</button>`).join(", ")}</p>` : ""}<div id="stAlbum"><p class="mut">Looking for the soundtrack album…</p></div>${stLinks(m)}`;
}
async function loadSoundtrack(m) {
  const box = $("#stAlbum"); if (!box) return;
  const norm = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  try {
    const sr = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(m.title + " soundtrack")}&entity=album&media=music&limit=15`).then(r => r.json());
    const t = norm(m.title), y = +year(m.release_date);
    const cands = (sr.results || []).filter(a => norm(a.collectionName).includes(t) && /soundtrack|score|music from|motion picture|o\.s\.t|ost/i.test(a.collectionName));
    cands.sort((a, b) => Math.abs(+year(a.releaseDate) - y) - Math.abs(+year(b.releaseDate) - y));
    const al = cands[0];
    if (curMovie !== m || !$("#stAlbum")) return;
    if (!al) { box.innerHTML = `<p class="mut">No soundtrack album found automatically. Try the links below.</p>`; return; }
    const lr = await fetch(`https://itunes.apple.com/lookup?id=${al.collectionId}&entity=song`).then(r => r.json());
    const tracks = (lr.results || []).filter(x => x.wrapperType === "track");
    if (curMovie !== m || !$("#stAlbum")) return;
    const mmss = ms => ms ? `${Math.floor(ms / 60000)}:${pad(Math.floor(ms / 1000) % 60)}` : "";
    box.innerHTML = `<div class="album"><img src="${esc((al.artworkUrl100 || "").replace("100x100", "400x400"))}" alt="" loading="lazy"><div class="ainfo"><h3>${esc(al.collectionName)}</h3><p class="mut">${esc(al.artistName)} · ${esc(year(al.releaseDate))} · ${al.trackCount} tracks</p><a class="btn ghost" href="${esc(al.collectionViewUrl)}" target="_blank" rel="noopener">Open album</a></div>
      <ol class="tracks">${tracks.slice(0, 40).map(tr => `<li><button class="tplay" ${tr.previewUrl ? `data-prev="${esc(tr.previewUrl)}"` : "disabled"} aria-label="Play preview of ${esc(tr.trackName)}">${ICON.play}</button><span class="tn">${esc(tr.trackName)}<small>${esc(tr.artistName)}</small></span><span class="tt">${mmss(tr.trackTimeMillis)}</span></li>`).join("")}</ol></div>
      <p class="small">30-second previews from Apple Music.</p>`;
    box.onclick = e => {
      const b = e.target.closest("[data-prev]"); if (!b) return;
      const playing = b.classList.contains("on");
      if (stAudio) { stAudio.pause(); stAudio = null; }
      $$(".tplay.on").forEach(x => { x.classList.remove("on"); x.innerHTML = ICON.play; });
      if (playing) return;
      stAudio = new Audio(b.dataset.prev); stAudio.play().catch(() => {});
      b.classList.add("on"); b.innerHTML = ICON.pause;
      stAudio.onended = () => { b.classList.remove("on"); b.innerHTML = ICON.play; };
    };
  } catch { if ($("#stAlbum")) $("#stAlbum").innerHTML = `<p class="mut">Couldn't load the soundtrack right now. Try the links below.</p>`; }
}

function scoreCards(m, o, imdbId) {
  const card = (label, val, pct, href, note) => `<${href ? `a href="${esc(href)}" target="_blank" rel="noopener"` : "div"} class="sc"><small>${label}</small><b>${val}</b>${pct != null ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>` : ""}<small>${note || ""}</small></${href ? "a" : "div"}>`;
  const get = src => (o?.Ratings || []).find(r => r.Source === src)?.Value;
  const out = [card("TMDB users", m.vote_count ? m.vote_average.toFixed(1) + "/10" : "–", m.vote_count ? m.vote_average * 10 : null, `https://www.themoviedb.org/movie/${m.id}`, fmtNum(m.vote_count) + " votes")];
  const imdb = o?.imdbRating && o.imdbRating !== "N/A" ? o.imdbRating : null;
  out.push(card("IMDb", imdb ? imdb + "/10" : "View", imdb ? imdb * 10 : null, imdbId ? `https://www.imdb.com/title/${imdbId}/` : null, imdb && o.imdbVotes ? o.imdbVotes + " votes" : ""));
  const rt = get("Rotten Tomatoes");
  out.push(card("Rotten Tomatoes", rt || "View", rt ? parseInt(rt) : null, `https://www.rottentomatoes.com/search?search=${encodeURIComponent(m.title)}`, rt ? (parseInt(rt) >= 60 ? "Fresh" : "Rotten") : "Critics score"));
  const mc = get("Metacritic");
  out.push(card("Metacritic", mc ? parseInt(mc) + "/100" : "View", mc ? parseInt(mc) : null, `https://www.metacritic.com/search/${encodeURIComponent(m.title)}/`, "Metascore"));
  out.push(card("Letterboxd", "View", null, `https://letterboxd.com/tmdb/${m.id}`, "Reviews and lists"));
  return out.join("");
}

/* details, box office, tech specs (IMDb style) */
const money = n => n ? "$" + fmtNum(n) : "";
const longDate = s => { if (!s) return ""; const [y, mo, d] = s.slice(0, 10).split("-").map(Number); return new Date(y, mo - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); };
function details(m) {
  const rel = m.release_dates?.results || [];
  const local = (rel.find(r => r.iso_3166_1 === cfg.COUNTRY)?.release_dates || []).filter(r => r.type <= 3).sort((a, b) => a.release_date.localeCompare(b.release_date))[0];
  const relTxt = local ? `${longDate(local.release_date)} (${COUNTRIES[cfg.COUNTRY] || cfg.COUNTRY})` : m.release_date ? `${longDate(m.release_date)} (first release)` : "";
  const aka = (m.alternative_titles?.titles || []).filter(t => t.iso_3166_1 === cfg.COUNTRY && t.title !== m.title).map(t => t.title);
  const row = (k, v) => v ? `<div class="dl"><dt>${k}</dt><dd>${v}</dd></div>` : "";
  const join = a => a.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join("");
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  const profit = m.budget && m.revenue ? m.revenue - m.budget : null;
  const left = [
    row("Release date", esc(relTxt)),
    row("Countries of origin", join((m.production_countries || []).map(c => c.name))),
    row("Official site", m.homepage ? `<a href="${esc(m.homepage)}" target="_blank" rel="noopener">${esc(host(m.homepage))} ↗</a>` : ""),
    row("Languages", join((m.spoken_languages || []).map(l => l.english_name || l.name))),
    row("Also known as", join(aka.slice(0, 3))),
    row("Production companies", join((m.production_companies || []).map(c => c.name).slice(0, 6))),
    row("Status", m.status && m.status !== "Released" ? esc(m.status) : ""),
    row("IMDb page", (m.external_ids?.imdb_id) ? `<a href="https://www.imdb.com/title/${esc(m.external_ids.imdb_id)}/" target="_blank" rel="noopener">${esc(m.external_ids.imdb_id)} ↗</a>` : "")
  ].join("");
  const box = [
    row("Budget", m.budget ? money(m.budget) + " (estimated)" : ""),
    `<div class="dl" hidden><dt>Gross US &amp; Canada</dt><dd id="usGross"></dd></div>`,
    row("Gross worldwide", money(m.revenue)),
    row(profit >= 0 ? "Earned over budget" : "Lost against budget", profit != null ? money(Math.abs(profit)) + ` (${(m.revenue / m.budget).toFixed(1)}× budget)` : "")
  ].join("");
  const tech = [
    row("Runtime", m.runtime ? `${Math.floor(m.runtime / 60)}h ${m.runtime % 60}m&nbsp; <span class="mut">(${m.runtime} min)</span>` : ""),
    row("Original language", esc((m.spoken_languages || []).find(l => l.iso_639_1 === m.original_language)?.english_name || m.original_language)),
    row("Collection", m.belongs_to_collection ? esc(m.belongs_to_collection.name) : "")
  ].join("");
  return `<section class="sec two details">
    <div><h2>Details</h2><dl>${left}</dl></div>
    <div><h2>Box office</h2>${m.budget || m.revenue || cfg.OMDB_KEY ? `<dl>${box}</dl>` : `<p class="mut">No box office figures on TMDB yet.</p>`}
      <h2 style="margin-top:28px">Tech specs</h2><dl>${tech}</dl></div>
  </section>`;
}

async function share(m) {
  const url = location.href, title = `${m.title} (${year(m.release_date)}) on Flickhoney`;
  try {
    if (navigator.share) { await navigator.share({ title, text: title, url }); return; }
  } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); toast("Link copied"); }
  catch { prompt("Copy this link:", url); }
}

function renderProviders(m) {
  const all = m["watch/providers"]?.results || {}, r = all[cfg.COUNTRY];
  const box = $("#providers"); if (!box) return;
  const groups = [["flatrate", "Stream"], ["free", "Free"], ["ads", "Free with ads"], ["rent", "Rent"], ["buy", "Buy"]];
  const html = r ? groups.filter(([k]) => r[k]?.length).map(([k, n]) => `<h3>${n}</h3><div class="provs">${r[k].slice(0, 8).map(p => `<a class="prov" href="${esc(r.link)}" target="_blank" rel="noopener"><img src="${esc(IMG(p.logo_path, "w92"))}" alt="" loading="lazy">${esc(p.provider_name)}</a>`).join("")}</div>`).join("") : "";
  box.innerHTML = html ? html + `<p class="small">Powered by JustWatch. Prices and catalogues change often.</p>` : `<div class="empty">Not available to stream or rent in ${esc(COUNTRIES[cfg.COUNTRY] || cfg.COUNTRY)} right now.${Object.keys(all).length ? ` Available in ${Object.keys(all).length} other countries.` : ""}</div>`;
}

function reviews(m) {
  const rs = (m.reviews?.results || []).slice(0, 6);
  if (!rs.length) return `<div class="empty">No reviews on TMDB yet. <a href="https://letterboxd.com/tmdb/${m.id}" target="_blank" rel="noopener">Read reviews on Letterboxd</a></div>`;
  const av = a => { const p = a.author_details?.avatar_path; if (!p) return ""; return `<img src="${esc(p.startsWith("/http") ? p.slice(1) : IMG(p, "w45"))}" alt="" loading="lazy">`; };
  const clean = t => t.replace(/<[^>]+>/g, "").replace(/[*_#>]+/g, "").replace(/\r/g, "").trim();
  return `<div class="reviews">${rs.map(r => { const txt = clean(r.content); const rating = r.author_details?.rating; return `<article class="rev"><header><span class="av">${av(r) || esc((r.author || "?")[0].toUpperCase())}</span><div><b>${esc(r.author)}</b><div class="small" style="margin:0">${esc((r.created_at || "").slice(0, 10))}</div></div>${rating ? `<span class="stars">★ ${rating}/10</span>` : ""}</header><p>${esc(txt.length > 520 ? txt.slice(0, 520).replace(/\s+\S*$/, "") + "…" : txt)}</p>${txt.length > 520 ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">Read full review</a>` : ""}</article>`; }).join("")}</div>`;
}

/* ---------- person bio ---------- */
async function showPerson(id) {
  const modal = $("#personModal"), box = $("#personBox");
  box.innerHTML = `<button class="x" data-close aria-label="Close">✕</button><p>Loading…</p>`;
  modal.hidden = false;
  try {
    const p = await tmdb(`/person/${id}`, { append_to_response: "movie_credits" });
    const age = p.birthday ? (() => { const end = p.deathday ? new Date(p.deathday) : new Date(), b = new Date(p.birthday); let a = end.getFullYear() - b.getFullYear(); if (end < new Date(end.getFullYear(), b.getMonth(), b.getDate())) a--; return a; })() : null;
    const seen = new Set();
    const known = (p.movie_credits?.cast || []).filter(c => !seen.has(c.id) && seen.add(c.id) && c.poster_path).sort((a, b) => b.vote_count - a.vote_count).slice(0, 12);
    box.innerHTML = `<button class="x" data-close aria-label="Close">✕</button>
      <div class="pbio"><div class="ph">${p.profile_path ? `<img src="${esc(IMG(p.profile_path, "w342"))}" alt="">` : `<span class="initial">${esc(p.name[0])}</span>`}</div>
      <div><h2>${esc(p.name)}</h2><div class="facts">${p.known_for_department ? `<span>${esc(p.known_for_department)}</span>` : ""}${p.birthday ? `<span>Born ${esc(p.birthday)}${p.deathday ? "" : ` (age ${age})`}${p.place_of_birth ? " in " + esc(p.place_of_birth) : ""}</span>` : ""}${p.deathday ? `<span>Died ${esc(p.deathday)} (age ${age})</span>` : ""}</div>
      <p class="biotext">${esc(p.biography || "No biography on TMDB yet.")}</p>
      <a class="small" style="color:var(--y)" href="https://www.themoviedb.org/person/${p.id}" target="_blank" rel="noopener">Full profile on TMDB</a></div></div>
      ${known.length ? `<div class="known"><h3>Known for</h3><div class="row">${known.map(card).join("")}</div></div>` : ""}`;
  } catch (e) { box.innerHTML = `<button class="x" data-close aria-label="Close">✕</button>${errBox(e)}`; }
  $(".x", box).focus();
}
document.addEventListener("click", e => {
  const p = e.target.closest("[data-person]"); if (p) showPerson(p.dataset.person);
  const g = e.target.closest("[data-genre-go]");
  if (g) { e.preventDefault(); $("#fGenre").value = g.dataset.genreGo; $("#q").value = ""; fDecade.value = ""; fDecade.onchange(); go("browse"); }
  if (e.target.closest("[data-close]") || e.target.classList.contains("modal")) closeModals();
  if (e.target.closest("#personBox .card")) closeModals();
});
function closeModals() { $$(".modal").forEach(m => { if (m.id !== "settingsModal" || cfg.TMDB_KEY) m.hidden = true; }); }

/* ---------- screenshots lightbox ---------- */
let lbList = [], lbI = 0;
function openLightbox(list, i) { lbList = list; lbI = i; $("#lightbox").hidden = false; lbShow(); }
function lbShow() { const s = lbList[lbI]; $("#lbImg").src = IMG(s.file_path, "w1280"); $("#lbCount").textContent = `${lbI + 1} / ${lbList.length}`; }
const lbStep = d => { lbI = (lbI + d + lbList.length) % lbList.length; lbShow(); };
$("#lbPrev").onclick = e => { e.stopPropagation(); lbStep(-1); };
$("#lbNext").onclick = e => { e.stopPropagation(); lbStep(1); };
document.addEventListener("keydown", e => {
  if (!$("#lightbox").hidden) { if (e.key === "ArrowRight") lbStep(1); if (e.key === "ArrowLeft") lbStep(-1); }
  if (e.key === "Escape") closeModals();
});

/* ---------- ads ---------- */
const ADS = Object.assign({ CLIENT: "", SLOTS: {} }, cfg.ADS || {});
let adsScript = false;
function houseAd() {
  return `<div class="house"><svg class="mark" aria-hidden="true"><use href="#reel"/></svg><div><b>Enjoy Flickhoney without ads</b><span>Pro: ${esc(PRO.PRICE_MONTHLY)}/month, or ${esc(PRO.PRICE_YEARLY)}/year with 2 months free</span></div><button class="btn" data-open-pro>Go Pro</button></div>`;
}
function fillAd(el) {
  if (isPro()) { el.innerHTML = ""; el.hidden = true; return; }
  el.hidden = false; el.dataset.filled = "1";
  const slot = (ADS.SLOTS || {})[el.dataset.ad];
  if (ADS.CLIENT && slot) {
    if (!adsScript) { adsScript = true; const sc = document.createElement("script"); sc.async = true; sc.crossOrigin = "anonymous"; sc.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(ADS.CLIENT); document.head.appendChild(sc); }
    el.innerHTML = `<span class="adlabel">Advertisement</span><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(ADS.CLIENT)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
  } else el.innerHTML = houseAd();
}
function fillAds(all) { $$(all ? "[data-ad]" : "[data-ad]:not([data-filled])").forEach(fillAd); }

/* ---------- Flickhoney Pro (Lemon Squeezy license keys) ---------- */
const PRO = Object.assign({ PRICE_MONTHLY: "$1.99", PRICE_YEARLY: "$19.90", MONTHLY_URL: "", YEARLY_URL: "", STORE_ID: "", PRODUCT_IDS: [], LICENSE_API: "https://api.lemonsqueezy.com/v1/licenses" }, cfg.PRO || {});
let lic = store.get(LKEY, null);
function isPro() { return !!(lic && lic.ok); }
async function licCall(action, params) {
  const r = await fetch(`${PRO.LICENSE_API.replace(/\/$/, "")}/${action}`, { method: "POST", headers: { Accept: "application/json" }, body: new URLSearchParams(params) });
  return r.json().catch(() => ({}));
}
async function activatePro(key) {
  let j;
  try { j = await licCall("activate", { license_key: key, instance_name: "Flickhoney web " + todayStr() }); }
  catch { throw new Error("Couldn't reach the license server. Check your connection and try again."); }
  if (!j.activated) throw new Error(j.error ? `Not accepted: ${j.error}` : "That license key wasn't accepted.");
  if (PRO.STORE_ID && String(j.meta?.store_id) !== String(PRO.STORE_ID)) throw new Error("That key is for a different store.");
  if (PRO.PRODUCT_IDS.length && !PRO.PRODUCT_IDS.map(String).includes(String(j.meta?.product_id))) throw new Error("That key isn't for Flickhoney Pro.");
  lic = { key, instance: j.instance?.id, ok: true, status: j.license_key?.status, plan: j.meta?.variant_name || "", email: j.meta?.customer_email || "", checked: Date.now() };
  store.set(LKEY, lic); applyPro();
}
async function revalidatePro(force) {
  if (!lic || (!force && Date.now() - lic.checked < 3 * 864e5)) return;
  try {
    const j = await licCall("validate", { license_key: lic.key, instance_id: lic.instance || "" });
    if (j.valid === false) { lic.ok = false; toast("Your Pro subscription has ended"); }
    else if (j.valid) { lic.ok = true; lic.status = j.license_key?.status || lic.status; }
    lic.checked = Date.now(); store.set(LKEY, lic); applyPro();
  } catch {} // offline: keep current state, try again next visit
}
async function removePro() {
  if (lic?.instance) { try { await licCall("deactivate", { license_key: lic.key, instance_id: lic.instance }); } catch {} }
  lic = null; store.set(LKEY, null); applyPro(); renderProModal(); toast("Pro removed from this browser");
}
function applyPro() {
  const p = isPro();
  document.body.classList.toggle("is-pro", p);
  const nb = $("#navPro"); nb.innerHTML = p ? `${ICON.check}PRO` : "Go Pro"; nb.classList.toggle("on", p);
  fillAds(true);
  if (!$("#home").hidden) renderList();
  const al = $("#addList"); if (al) al.innerHTML = `${ICON.list}Add to list${p ? "" : ` <span class="protag">${ICON.lock}PRO</span>`}`;
}
const FEATURES = [
  ["No ads, anywhere", "A clean Flickhoney on every page."],
  ["Your own lists", "Make as many lists as you like: “Christmas movies”, “Date night”, anything."],
  ["Your movie stats", "Hours watched, favourite genres and decades."],
  ["Support an indie developer", "Every subscription keeps Flickhoney growing."]
];
function renderProModal(reason) {
  const box = $("#proBox"), p = isPro();
  const plan = (name, price, per, url, note, best) => `<div class="plan${best ? " best" : ""}">${best ? `<span class="ribbon">2 months free</span>` : ""}<h3>${name}</h3><div class="price">${esc(price)}<small>/${per}</small></div><p class="mut">${note}</p>${url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Choose ${name.toLowerCase()}</a>` : `<button class="btn" disabled>Available soon</button>`}</div>`;
  const perMonth = (parseFloat(String(PRO.PRICE_YEARLY).replace(/[^\d.]/g, "")) / 12).toFixed(2);
  box.innerHTML = `<button class="x" data-close aria-label="Close">✕</button>
    <div class="prohead"><svg class="mark big" aria-hidden="true"><use href="#reel"/></svg><div><h2 id="proTitle">Flickhoney <b>Pro</b></h2>${reason ? `<p class="mut">${esc(reason)}</p>` : `<p class="mut">More honey, no ads.</p>`}</div></div>
    ${p ? `<div class="prook">${ICON.check}<div><b>You're Pro. Thank you!</b><span>${esc(lic.plan || "Flickhoney Pro")}${lic.email ? " · " + esc(lic.email) : ""} · key ending ${esc(lic.key.slice(-4))}</span></div></div>` : ""}
    <ul class="feats">${FEATURES.map(([t, d]) => `<li>${ICON.check}<div><b>${t}</b><span>${d}</span></div></li>`).join("")}<li class="soon"><span class="soontag">Coming later</span><div><b>Sync across devices and streaming alerts</b><span>Get told when a movie on your To-watch list arrives on a streaming service in your country.</span></div></li></ul>
    ${p ? `<div class="proacts"><button class="btn ghost" id="proCheck">Check subscription</button><button class="btn ghost danger" id="proRemove">Remove Pro from this browser</button></div>` : `
    <div class="plans">${plan("Monthly", PRO.PRICE_MONTHLY, "month", PRO.MONTHLY_URL, "Cancel any time.", false)}${plan("Yearly", PRO.PRICE_YEARLY, "year", PRO.YEARLY_URL, `About $${perMonth} a month.`, true)}</div>
    <form class="keyform" id="keyForm"><label for="proKey">Already bought Pro? Paste the license key from your receipt email:</label><div class="lmform"><input id="proKey" required placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX" autocomplete="off" spellcheck="false"><button class="btn" id="keyBtn">Activate</button></div><p class="err" id="keyErr" hidden></p></form>
    <p class="small">Payments are handled securely by Lemon Squeezy, who also take care of VAT. Prices in USD.</p>`}`;
  const kf = $("#keyForm");
  if (kf) kf.onsubmit = async e => {
    e.preventDefault(); const btn = $("#keyBtn"), err = $("#keyErr");
    btn.disabled = true; btn.textContent = "Checking…"; err.hidden = true;
    try { await activatePro($("#proKey").value.trim()); renderProModal(); toast("Welcome to Flickhoney Pro!"); }
    catch (x) { err.textContent = x.message; err.hidden = false; btn.disabled = false; btn.textContent = "Activate"; }
  };
  const pc = $("#proCheck"); if (pc) pc.onclick = async () => { pc.textContent = "Checking…"; await revalidatePro(true); renderProModal(); toast(isPro() ? "Subscription is active" : "Subscription not active"); };
  const pr = $("#proRemove"); if (pr) pr.onclick = () => { if (pr.dataset.sure) removePro(); else { pr.dataset.sure = 1; pr.textContent = "Click again to remove"; } };
}
function openPro(reason) { renderProModal(typeof reason === "string" ? reason : ""); $("#proModal").hidden = false; }
document.addEventListener("click", e => { if (e.target.closest("[data-open-pro]")) { e.preventDefault(); openPro(); } });

/* ---------- settings ---------- */
const sCountry = $("#sCountry");
sCountry.innerHTML = Object.entries(COUNTRIES).map(([c, n]) => `<option value="${c}">${n}</option>`).join("");
function saveSettings() { store.set(SKEY, { TMDB_KEY: saved.TMDB_KEY || "", OMDB_KEY: saved.OMDB_KEY || "", ...pickSaved() }); }
function pickSaved() { return { TMDB_KEY: cfg.TMDB_KEY === base.TMDB_KEY ? "" : cfg.TMDB_KEY, OMDB_KEY: cfg.OMDB_KEY === base.OMDB_KEY ? "" : cfg.OMDB_KEY, COUNTRY: cfg.COUNTRY }; }
function openSettings(first) {
  $("#sTmdb").value = cfg.TMDB_KEY; $("#sOmdb").value = cfg.OMDB_KEY; sCountry.value = cfg.COUNTRY;
  $("#setIntro").textContent = first ? "Welcome! Flickhoney needs a free TMDB key to load movies. Paste it below once; it is saved in this browser." : "Your keys are saved in this browser only.";
  $(".x", $("#settingsModal")).hidden = !!first;
  $("#setErr").hidden = true; $("#settingsModal").hidden = false; $("#sTmdb").focus();
}
$("#openSettings").onclick = () => openSettings(false);
$("#settingsForm").onsubmit = async e => {
  e.preventDefault();
  const old = cfg.TMDB_KEY;
  cfg.TMDB_KEY = $("#sTmdb").value.trim(); cfg.OMDB_KEY = $("#sOmdb").value.trim(); cfg.COUNTRY = sCountry.value;
  try { cache.clear(); await tmdb("/genre/movie/list"); }
  catch (err) { $("#setErr").textContent = err.status === 401 ? "TMDB didn't accept that key. Copy it again from themoviedb.org → Settings → API." : "Couldn't reach TMDB. Check your connection."; $("#setErr").hidden = false; cfg.TMDB_KEY = old; return; }
  saveSettings(); $("#settingsModal").hidden = true; toast("Settings saved"); start();
};

/* ---------- routing ---------- */
let homeScroll = 0, pendingScroll = null;
function go(sec) {
  if (location.hash.startsWith("#movie/")) { pendingScroll = sec; location.hash = ""; }
  else $("#" + sec).scrollIntoView({ behavior: "smooth" });
}
$$("[data-go]").forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.go); });
function route() {
  const h = location.hash, mm = h.match(/^#movie\/(\d+)/);
  closeModals();
  if (mm) {
    if (stAudio) { stAudio.pause(); stAudio = null; }
    if (!$("#home").hidden) homeScroll = scrollY;
    $("#home").hidden = true; $("#moviePage").hidden = false;
    showMovie(mm[1]);
  } else {
    const wasMovie = !$("#moviePage").hidden;
    if (stAudio) { stAudio.pause(); stAudio = null; }
    $("#moviePage").hidden = true; $("#moviePage").innerHTML = ""; $("#home").hidden = false;
    document.title = "Flickhoney"; curMovie = null; renderList();
    if (pendingScroll) { const s = pendingScroll; pendingScroll = null; requestAnimationFrame(() => $("#" + s).scrollIntoView()); }
    else if (wasMovie) requestAnimationFrame(() => scrollTo(0, homeScroll));
  }
}
addEventListener("hashchange", route);

/* ---------- start ---------- */
let started = false;
async function start() {
  applyPro(); revalidatePro(); fillAds();
  if (!cfg.TMDB_KEY) { openSettings(true); return; }
  try { GENRES = (await tmdb("/genre/movie/list")).genres; } catch (e) { if (e.status === 401) { openSettings(true); return; } }
  $("#fGenre").innerHTML = `<option value="">All</option>` + GENRES.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("");
  loadHero(); spin(); loadMood(); loadGenreChips(); browse(true);
  if (!started) { started = true; route(); }
}
start();
})();
