// Builds data/otd.json: for each day in the next ~10 days, the best-known titles that came out
// on that calendar date in earlier years ("Jurassic Park was released today 33 years ago").
// Same file on Flickhoney, BingeHoney and LevelHoney. Runs weekly from .github/workflows/seo.yml
// (or by hand: node tools/otd.mjs). One API call per past year, so it stays cheap.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cfgText = fs.readFileSync(path.join(ROOT, "js/config.js"), "utf8");
const ID = (cfgText.match(/ID:\s*"(\w+)"/) || [])[1];
const API = ID === "levelhoney" ? "rawg" : "tmdb";
const KEY = API === "tmdb"
  ? process.env.TMDB_KEY || (cfgText.match(/TMDB_KEY:\s*"([^"]+)"/) || [])[1]
  : process.env.RAWG_KEY || (cfgText.match(/RAWG_KEY:\s*"([^"]+)"/) || [])[1];
if (!KEY) throw new Error("No API key");
const DAYS = +(process.env.OTD_DAYS || 11), PER_DAY = 10;
const FIRST_YEAR = API === "rawg" ? 1972 : ID === "bingehoney" ? 1950 : 1925;

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json" } });
      if (r.status === 429) { await sleep(2500 * (i + 1)); continue; }
      if (!r.ok) throw new Error(r.status + " " + url.replace(KEY, "KEY"));
      return await r.json();
    } catch (e) { if (i === tries - 1) throw e; await sleep(1000 * (i + 1)); }
  }
}
const pad = n => String(n).padStart(2, "0");
const md = d => `${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

// the window: yesterday (for time zones behind UTC) through DAYS days ahead
const start = new Date(); start.setUTCHours(0, 0, 0, 0); start.setUTCDate(start.getUTCDate() - 1);
const keys = Array.from({ length: DAYS + 1 }, (_, i) => { const d = new Date(start); d.setUTCDate(d.getUTCDate() + i); return md(d); });
const sMD = keys[0], eMD = keys.at(-1), wraps = eMD < sMD;
const thisYear = new Date().getUTCFullYear();

async function yearItems(y) {
  const from = `${y}-${sMD}`, to = `${wraps ? y + 1 : y}-${eMD}`;
  if (API === "rawg") {
    const d = await get(`https://api.rawg.io/api/games?key=${KEY}&dates=${from},${to}&ordering=-added&page_size=40`);
    return (d.results || []).filter(g => g.released && (g.added || 0) >= 150).map(g => ({
      id: g.id, name: g.name, background_image: g.background_image || "", released: g.released, rating: g.rating || 0,
      metacritic: g.metacritic || null, parent_platforms: (g.parent_platforms || []).map(p => ({ platform: { id: p.platform.id, slug: p.platform.slug, name: p.platform.name } })),
      pop: g.added || 0
    }));
  }
  const tv = ID === "bingehoney", base = `https://api.themoviedb.org/3/discover/${tv ? "tv" : "movie"}`;
  const q = new URLSearchParams({ api_key: KEY, language: "en-US", sort_by: "popularity.desc", include_adult: "false", "vote_count.gte": tv ? "80" : "250", page: "1" });
  q.set(tv ? "first_air_date.gte" : "primary_release_date.gte", from);
  q.set(tv ? "first_air_date.lte" : "primary_release_date.lte", to);
  if (KEY.length > 50) { q.delete("api_key"); }
  const d = KEY.length > 50
    ? await (await fetch(`${base}?${q}`, { headers: { authorization: `Bearer ${KEY}`, accept: "application/json" } })).json()
    : await get(`${base}?${q}`);
  return (d.results || []).map(m => tv
    ? { id: m.id, name: m.name, poster_path: m.poster_path, first_air_date: m.first_air_date, vote_average: m.vote_average, pop: Math.round((m.popularity || 0) * 10 + (m.vote_count || 0) / 20) }
    : { id: m.id, title: m.title, poster_path: m.poster_path, release_date: m.release_date, vote_average: m.vote_average, pop: Math.round((m.popularity || 0) * 10 + (m.vote_count || 0) / 20) });
}

const byDay = Object.fromEntries(keys.map(k => [k, []]));
const dateOf = x => x.release_date || x.first_air_date || x.released || "";
for (let y = FIRST_YEAR; y < thisYear; y++) {
  let items = [];
  try { items = await yearItems(y); } catch (e) { console.warn("year", y, e.message); }
  for (const it of items) {
    const k = dateOf(it).slice(5);
    if (byDay[k] && (API !== "tmdb" || it.poster_path)) byDay[k].push(it);
  }
  await sleep(API === "rawg" ? 250 : 60);
}
const out = { built: new Date().toISOString(), days: {} };
for (const k of keys) {
  // best known first, but no more than two titles from the same year
  const perYear = {};
  out.days[k] = byDay[k].sort((a, b) => b.pop - a.pop).filter(x => { const y = dateOf(x).slice(0, 4); perYear[y] = (perYear[y] || 0) + 1; return perYear[y] <= 2; }).slice(0, PER_DAY);
}
fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "data/otd.json"), JSON.stringify(out));
console.log("On this day:", keys.map(k => `${k}:${out.days[k].length}`).join(" "));
