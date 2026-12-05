/* Filmware — live movie wiki on TMDB data */
(() => {
"use strict";

/* ---------- settings ---------- */
const SKEY = "filmware.settings.v1", DBKEY = "filmware.db.v1";
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const base = window.FILMWARE_CONFIG || {};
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
const MOV = new Map(); // id -> {t,p,y,r} seen on screen, so buttons can save it
const remember = m => { if (m && m.id) MOV.set(String(m.id), { t: m.title || m.t, p: m.poster_path ?? m.p, y: year(m.release_date) || m.y, r: m.vote_average ?? m.r }); };
const st = id => db.movies[id] || {};
function setState(id, patch) {
  id = String(id);
  const info = MOV.get(id) || db.movies[id] || {};
  const cur = Object.assign({ id, t: info.t, p: info.p, y: info.y, r: info.r }, db.movies[id] || {}, patch, { at: Date.now() });
  if (!cur.v && !cur.w) delete db.movies[id]; else db.movies[id] = cur;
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
  $$("[data-n]").forEach(b => b.textContent = n[b.dataset.n]);
  $("#toCount").textContent = n.to;
}

/* ---------- cards ---------- */
const LABEL = { up: "Like", down: "Dislike", to: "To watch", seen: "Watched" };
function card(m) {
  remember(m);
  const id = m.id, t = m.title || m.t, p = m.poster_path ?? m.p, y = year(m.release_date) || m.y || "", r = m.vote_average ?? m.r;
  const btns = ["up", "down", "to", "seen"].map(a => `<button class="vb ${a}" data-act="${a}" data-id="${id}" aria-pressed="${pressed(String(id), a)}" aria-label="${LABEL[a]}" title="${LABEL[a]}">${ICON[a]}</button>`).join("");
  return `<a class="card" href="#movie/${id}" data-mid="${id}"><div class="poster">${p ? `<img src="${esc(IMG(p))}" alt="" loading="lazy">` : `<div class="noimg">${esc(t)}</div>`}${r ? `<span class="badge">${ICON.star}${Number(r).toFixed(1)}</span>` : ""}${flag(st(String(id)).w)}<div class="votes">${btns}</div></div><h3>${esc(t)}</h3><span class="yr">${esc(y)}</span></a>`;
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
  } catch (e) { rail.innerHTML = `<div class="slide"><div class="in"><div><h1>Filmware</h1><p>${e.status === 401 ? "Add your TMDB key in Settings to load movies." : "Couldn't load trending movies."}</p></div></div></div>`; }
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
    const html = list.map(card).join("");
    if (reset) grid.innerHTML = html || `<div class="empty">No movies match. Try other filters.</div>`;
    else grid.insertAdjacentHTML("beforeend", html);
    more.hidden = bPage >= Math.min(d.total_pages, 500);
  } catch (e) { if (reset) grid.innerHTML = errBox(e); }
  bBusy = false;
}
$("#loadMore").onclick = () => { bPage++; browse(false); };
let qT;
$("#q").oninput = () => { clearTimeout(qT); qT = setTimeout(() => browse(true), 350); };
$("#searchForm").onsubmit = e => { e.preventDefault(); clearTimeout(qT); go("browse"); browse(true); };

/* ---------- my lists ---------- */
let tab = "to";
$$("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; $$("[data-tab]").forEach(x => x.setAttribute("aria-pressed", x === b)); renderList(); });
function renderList() {
  const all = Object.values(db.movies).filter(m => tab === "up" ? m.v === 1 : tab === "down" ? m.v === -1 : m.w === tab).sort((a, b) => b.at - a.at);
  const empty = { to: "Nothing to watch yet. Press the bookmark on any poster to add it here.", seen: "No watched movies yet. Press the eye on a poster to mark it.", up: "No liked movies yet.", down: "No disliked movies yet." };
  $("#listGrid").innerHTML = all.length ? all.map(m => card({ id: m.id, t: m.t, p: m.p, y: m.y, r: m.r })).join("") : `<div class="empty">${empty[tab]}</div>`;
}
$("#exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `filmware-lists-${todayStr()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$("#importFile").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data.movies) throw 0;
    Object.assign(db.movies, data.movies); store.set(DBKEY, db); counts(); renderList(); toast("Lists imported");
  } catch { toast("That file isn't a Filmware export"); }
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
  } catch (e) { pg.innerHTML = `<div class="sec">${errBox(e)}<p><a class="btn" href="#">Back to Filmware</a></p></div>`; return; }
  curMovie = m; remember(m);
  document.title = `${m.title} (${year(m.release_date)}) · Filmware`;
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
        <div class="myvote">${voteBtns}<button class="btn" id="shareBtn">${ICON.share}Share</button></div>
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

  ${m.credits?.cast?.length ? `<section class="sec"><h2>Cast</h2><div class="cast">${m.credits.cast.slice(0, 24).map(p => `<button class="person" data-person="${p.id}"><div class="ph">${p.profile_path ? `<img src="${esc(IMG(p.profile_path, "w185"))}" alt="" loading="lazy">` : `<span class="initial">${esc((p.name || "?")[0])}</span>`}</div><div class="t"><b>${esc(p.name)}</b><small>${esc(p.character || "")}</small></div></button>`).join("")}</div></section>` : ""}

  ${shots.length ? `<section class="sec"><h2>Screenshots</h2><div class="shots">${shots.map((s, i) => `<button class="shot" data-shot="${i}" aria-label="Open screenshot ${i + 1}"><img src="${esc(IMG(s.file_path, "w780"))}" alt="" loading="lazy"></button>`).join("")}</div></section>` : ""}

  <section class="sec"><h2>Reviews</h2>${reviews(m)}</section>

  ${recs.length ? `<section class="sec"><h2>More like this</h2><div class="row">${recs.map(card).join("")}</div></section>` : ""}
  <div class="pad"></div>`;

  renderProviders(m);
  $("#shareBtn").onclick = () => share(m);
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
  if (imdbId && cfg.OMDB_KEY) omdb(imdbId).then(o => { if (curMovie === m && o && o.Response !== "False") $("#scores").innerHTML = scoreCards(m, o, imdbId); });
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
  const url = location.href, title = `${m.title} (${year(m.release_date)}) on Filmware`;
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

/* ---------- settings ---------- */
const sCountry = $("#sCountry");
sCountry.innerHTML = Object.entries(COUNTRIES).map(([c, n]) => `<option value="${c}">${n}</option>`).join("");
function saveSettings() { store.set(SKEY, { TMDB_KEY: saved.TMDB_KEY || "", OMDB_KEY: saved.OMDB_KEY || "", ...pickSaved() }); }
function pickSaved() { return { TMDB_KEY: cfg.TMDB_KEY === base.TMDB_KEY ? "" : cfg.TMDB_KEY, OMDB_KEY: cfg.OMDB_KEY === base.OMDB_KEY ? "" : cfg.OMDB_KEY, COUNTRY: cfg.COUNTRY }; }
function openSettings(first) {
  $("#sTmdb").value = cfg.TMDB_KEY; $("#sOmdb").value = cfg.OMDB_KEY; sCountry.value = cfg.COUNTRY;
  $("#setIntro").textContent = first ? "Welcome! Filmware needs a free TMDB key to load movies. Paste it below once; it is saved in this browser." : "Your keys are saved in this browser only.";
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
    if (!$("#home").hidden) homeScroll = scrollY;
    $("#home").hidden = true; $("#moviePage").hidden = false;
    showMovie(mm[1]);
  } else {
    const wasMovie = !$("#moviePage").hidden;
    $("#moviePage").hidden = true; $("#moviePage").innerHTML = ""; $("#home").hidden = false;
    document.title = "Filmware"; curMovie = null; renderList();
    if (pendingScroll) { const s = pendingScroll; pendingScroll = null; requestAnimationFrame(() => $("#" + s).scrollIntoView()); }
    else if (wasMovie) requestAnimationFrame(() => scrollTo(0, homeScroll));
  }
}
addEventListener("hashchange", route);

/* ---------- start ---------- */
let started = false;
async function start() {
  counts(); renderList();
  if (!cfg.TMDB_KEY) { openSettings(true); return; }
  try { GENRES = (await tmdb("/genre/movie/list")).genres; } catch (e) { if (e.status === 401) { openSettings(true); return; } }
  $("#fGenre").innerHTML = `<option value="">All</option>` + GENRES.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("");
  loadHero(); spin(); loadMood(); loadGenreChips(); browse(true);
  if (!started) { started = true; route(); }
}
start();
})();
