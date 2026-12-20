// Builds search-engine pages for the most popular titles: one real page per title
// (e.g. /movie/603-the-matrix/), a list page per section, and sitemap.xml.
// Each page has its own title, description, share picture, structured data and readable text,
// then opens the normal app on that title. Same file on Flickhoney, BingeHoney and LevelHoney.
// Runs every week from .github/workflows/seo.yml (or by hand: node tools/seo-build.mjs).
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cfgText = fs.readFileSync(path.join(ROOT, "js/config.js"), "utf8");
const ID = (cfgText.match(/ID:\s*"(\w+)"/) || [])[1];
const SITES = {
  flickhoney: { host: "https://flickhoney.com", name: "Flickhoney", folder: "movie", hash: "movie", api: "tmdb", kind: "movie", noun: "movie", nouns: "movies", hub: "Popular movies" },
  bingehoney: { host: "https://bingehoney.com", name: "BingeHoney", folder: "series", hash: "show", api: "tmdb", kind: "tv", noun: "TV series", nouns: "TV series", hub: "Popular TV series" },
  levelhoney: { host: "https://levelhoney.com", name: "LevelHoney", folder: "game", hash: "game", api: "rawg", kind: "game", noun: "game", nouns: "games", hub: "Popular games" }
};
const S = SITES[ID];
if (!S) throw new Error("Unknown site " + ID);
const LIMIT = +(process.env.SEO_LIMIT || 1000);
const KEY = S.api === "tmdb"
  ? process.env.TMDB_KEY || (cfgText.match(/TMDB_KEY:\s*"([^"]+)"/) || [])[1]
  : process.env.RAWG_KEY || (cfgText.match(/RAWG_KEY:\s*"([^"]+)"/) || [])[1];
if (!KEY) throw new Error("No API key");

/* ---------- helpers ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = s => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "title";
const clip = (s, n) => { s = String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; };
const year = d => (d || "").slice(0, 4);
async function get(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json" } });
      if (r.status === 429) { await sleep(2000 * (i + 1)); continue; }
      if (!r.ok) throw new Error(r.status + " " + url.replace(KEY, "KEY"));
      return await r.json();
    } catch (e) { if (i === tries - 1) throw e; await sleep(1000 * (i + 1)); }
  }
}
const tmdb = (p, q = {}) => get(`https://api.themoviedb.org/3${p}?` + new URLSearchParams({ api_key: KEY, language: "en-US", ...q }));
const rawg = (p, q = {}) => get(`https://api.rawg.io/api${p}?` + new URLSearchParams({ key: KEY, ...q }));
async function pool(items, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { console.warn(String(e.message || e)); } } })); return out.filter(Boolean); }

/* ---------- collect the titles ---------- */
async function collect() {
  const ids = new Map();
  const add = (list, src) => (list || []).forEach(x => { if (x && x.id && !ids.has(x.id) && !x.adult) ids.set(x.id, src); });
  if (S.api === "tmdb") {
    const k = S.kind;
    const lists = [[`/trending/${k}/week`, 5], [`/${k}/popular`, 25], [`/${k}/top_rated`, 25], [k === "movie" ? "/movie/now_playing" : "/tv/on_the_air", 5]];
    for (const [p, pages] of lists) for (let pg = 1; pg <= pages && ids.size < LIMIT * 1.2; pg++) { const d = await tmdb(p, { page: pg }); add(d.results, p); await sleep(60); }
    const list = [...ids.keys()].slice(0, LIMIT);
    return pool(list, 8, async id => {
      const d = await tmdb(`/${k}/${id}`, { append_to_response: "credits" });
      if (!d || !(d.title || d.name) || !d.overview) return null;
      return d;
    });
  }
  const orders = [["-added", 15], ["-rating", 5], ["-metacritic", 5], ["-released", 3]];
  const today = new Date().toISOString().slice(0, 10);
  for (const [o, pages] of orders) for (let pg = 1; pg <= pages && ids.size < LIMIT * 1.2; pg++) {
    const q = { ordering: o, page: pg, page_size: 40 };
    if (o === "-released") q.dates = `2000-01-01,${today}`;
    const d = await rawg("/games", q); add(d.results, o); await sleep(120);
  }
  const list = [...ids.keys()].slice(0, LIMIT);
  return pool(list, 4, async id => { const d = await rawg(`/games/${id}`); return d && d.name ? d : null; });
}

/* ---------- one title → page data ---------- */
function toPage(d) {
  const IMG = "https://image.tmdb.org/t/p/";
  if (S.api === "tmdb") {
    const t = d.title || d.name, date = d.release_date || d.first_air_date || "", y = year(date);
    const cast = (d.credits?.cast || []).slice(0, 10).map(c => c.name);
    const crew = d.credits?.crew || [];
    const dirs = S.kind === "movie" ? crew.filter(c => c.job === "Director").map(c => c.name) : (d.created_by || []).map(c => c.name);
    const genres = (d.genres || []).map(g => g.name);
    const facts = S.kind === "movie"
      ? [y, d.runtime ? `${Math.floor(d.runtime / 60)}h ${d.runtime % 60}m` : "", genres.slice(0, 3).join(", ")]
      : [y ? `${y}${d.last_air_date && year(d.last_air_date) !== y ? "–" + (d.in_production ? "" : year(d.last_air_date)) : ""}` : "", d.number_of_seasons ? `${d.number_of_seasons} season${d.number_of_seasons > 1 ? "s" : ""}` : "", genres.slice(0, 3).join(", ")];
    const rating = d.vote_count > 20 ? +d.vote_average.toFixed(1) : null;
    const ld = {
      "@context": "https://schema.org", "@type": S.kind === "movie" ? "Movie" : "TVSeries", name: t,
      description: clip(d.overview, 300), image: d.poster_path ? IMG + "w500" + d.poster_path : undefined,
      datePublished: date || undefined, genre: genres.length ? genres : undefined,
      actor: cast.length ? cast.slice(0, 6).map(n => ({ "@type": "Person", name: n })) : undefined,
      [S.kind === "movie" ? "director" : "creator"]: dirs.length ? dirs.map(n => ({ "@type": "Person", name: n })) : undefined,
      numberOfSeasons: S.kind === "tv" ? d.number_of_seasons || undefined : undefined,
      aggregateRating: rating ? { "@type": "AggregateRating", ratingValue: rating, bestRating: 10, worstRating: 0, ratingCount: d.vote_count } : undefined
    };
    return {
      id: d.id, title: t, y, slug: slug(t + (y ? " " + y : "")),
      desc: clip(`${t}${y ? ` (${y})` : ""}: ${d.overview}`, 158),
      text: d.overview, facts: facts.filter(Boolean), genres, cast, dirs,
      dirLabel: S.kind === "movie" ? "Directed by" : "Created by",
      poster: d.poster_path ? IMG + "w342" + d.poster_path : "", share: d.backdrop_path ? IMG + "w1280" + d.backdrop_path : d.poster_path ? IMG + "w780" + d.poster_path : "",
      rating: rating ? `${rating}/10 on TMDB` : "", ld, pop: d.popularity || 0
    };
  }
  const t = d.name, y = year(d.released), genres = (d.genres || []).map(g => g.name), plats = (d.platforms || []).map(p => p.platform?.name).filter(Boolean);
  const devs = (d.developers || []).map(x => x.name), pubs = (d.publishers || []).map(x => x.name);
  const text = clip(d.description_raw || d.description || "", 1200);
  const ld = {
    "@context": "https://schema.org", "@type": "VideoGame", name: t, description: clip(text, 300),
    image: d.background_image || undefined, datePublished: d.released || undefined, genre: genres.length ? genres : undefined,
    gamePlatform: plats.length ? plats : undefined, author: devs.length ? devs.map(n => ({ "@type": "Organization", name: n })) : undefined,
    publisher: pubs.length ? pubs.map(n => ({ "@type": "Organization", name: n })) : undefined,
    aggregateRating: d.ratings_count > 20 && d.rating ? { "@type": "AggregateRating", ratingValue: d.rating, bestRating: 5, worstRating: 0, ratingCount: d.ratings_count } : undefined
  };
  return {
    id: d.id, title: t, y, slug: slug(d.slug || t),
    desc: clip(`${t}${y ? ` (${y})` : ""}: ${text || `${genres.join(", ")} game for ${plats.slice(0, 4).join(", ")}`}`, 158),
    text, facts: [y, genres.slice(0, 3).join(", "), d.metacritic ? `Metascore ${d.metacritic}` : ""].filter(Boolean), genres,
    cast: plats, castLabel: "Platforms", dirs: devs, dirLabel: "Developed by",
    poster: d.background_image ? d.background_image.replace("/media/", "/media/crop/600/400/") : "", share: d.background_image || "",
    rating: d.rating && d.ratings_count > 20 ? `${d.rating}/5 from players on RAWG` : "", ld, pop: d.added || 0
  };
}

/* ---------- write the pages ---------- */
const template = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
if (!template.includes("<!--seo-->")) throw new Error("index.html needs the <!--seo--> … <!--/seo--> block");
const strip = o => JSON.parse(JSON.stringify(o));
function headBlock({ title, desc, url, image, ld, imgAlt }) {
  return `<!--seo-->
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:site_name" content="${esc(S.name)}">
<meta property="og:type" content="${ld && ld["@type"] !== "WebSite" ? "video.other" : "website"}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:alt" content="${esc(imgAlt || title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">
${ld ? `<script type="application/ld+json">${JSON.stringify(strip(ld)).replace(/</g, "\\u003c")}</script>` : ""}
<!--/seo-->`;
}
function page(head, article, hashScript) {
  return template
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, head)
    .replace("<head>", `<head>\n<base href="/">`)
    .replace(/<main id="home"([^>]*)>/, `<main id="home" hidden$1>`)
    .replace(/<main id="moviePage" hidden><\/main>/, `<main id="moviePage"><div class="seo-pre wrap">${article}</div></main>`)
    .replace("</head>", `${hashScript ? `<script>${hashScript}</script>\n` : ""}<style>.seo-pre{padding:40px 0 60px}.seo-pre .sp{display:grid;grid-template-columns:minmax(0,260px) minmax(0,1fr);gap:32px;align-items:start}.seo-pre img{width:100%;border-radius:14px}.seo-pre h1{margin:.1em 0}.seo-pre ul{columns:3 180px}.seo-pre a{color:var(--y)}@media(max-width:700px){.seo-pre .sp{grid-template-columns:minmax(0,1fr)}}</style>\n</head>`);
}
function writeFile(rel, html) { const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); }

const items = (await collect()).map(toPage).sort((a, b) => b.pop - a.pop);
console.log(`${S.name}: ${items.length} ${S.nouns}`);
const outDir = path.join(ROOT, S.folder);
// Keep pages from earlier weeks: a title that drops out of the top list stays online,
// so Google never finds a 404 for a page it already knows.
fs.mkdirSync(outDir, { recursive: true });
const urls = [];
for (const p of items) {
  const rel = `${S.folder}/${p.id}-${p.slug}/`, url = `${S.host}/${rel}`;
  urls.push(url);
  const title = `${p.title}${p.y ? ` (${p.y})` : ""}: ${S.api === "rawg" ? "ratings, platforms and where to buy" : "ratings, cast, trailer and where to watch"} | ${S.name}`;
  const article = `<nav class="small"><a href="/">${esc(S.name)}</a> › <a href="/${S.folder}/">${esc(S.hub)}</a></nav>
<div class="sp">${p.poster ? `<img src="${esc(p.poster)}" alt="${esc(p.title)}" width="260" loading="eager">` : "<div></div>"}<div>
<h1>${esc(p.title)}${p.y ? ` <small>(${esc(p.y)})</small>` : ""}</h1>
<p class="mut">${p.facts.map(esc).join(" · ")}${p.rating ? ` · ${esc(p.rating)}` : ""}</p>
<p>${esc(p.text)}</p>
${p.dirs.length ? `<p><b>${esc(p.dirLabel)}:</b> ${p.dirs.map(esc).join(", ")}</p>` : ""}
${p.cast.length ? `<h2>${esc(p.castLabel || "Cast")}</h2><ul>${p.cast.map(c => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
<p><a class="btn" href="/#${S.hash}/${p.id}">Open ${esc(p.title)} on ${esc(S.name)}</a></p></div></div>`;
  writeFile(rel + "index.html", page(headBlock({ title, desc: p.desc, url, image: p.share || `${S.host}/assets/og.jpg`, ld: p.ld, imgAlt: p.title }), article,
    `if(!location.hash)history.replaceState(null,"",location.pathname+location.search+"#${S.hash}/${p.id}");`));
}
// list page: every built title, most popular first
const hubUrl = `${S.host}/${S.folder}/`;
writeFile(`${S.folder}/index.html`, page(
  headBlock({ title: `${S.hub}: ratings and where to watch | ${S.name}`.replace("where to watch", S.api === "rawg" ? "where to buy" : "where to watch"), desc: `The ${items.length} most popular ${S.nouns} on ${S.name}, with ratings, ${S.api === "rawg" ? "platforms, trailers and where to buy" : "cast, trailers and where to watch"}.`, url: hubUrl, image: `${S.host}/assets/og.jpg`, ld: { "@context": "https://schema.org", "@type": "CollectionPage", name: S.hub, url: hubUrl } }),
  `<nav class="small"><a href="/">${esc(S.name)}</a></nav><h1>${esc(S.hub)}</h1><ul>${items.map(p => `<li><a href="/${S.folder}/${p.id}-${p.slug}/">${esc(p.title)}${p.y ? ` (${esc(p.y)})` : ""}</a></li>`).join("")}</ul>`,
  `if(!location.hash)history.replaceState(null,"",location.pathname+"#browse");`));
// earlier pages that are not in this week's list (still online, still in the sitemap)
const built = new Set(urls);
const kept = fs.readdirSync(outDir, { withFileTypes: true })
  .filter(d => d.isDirectory() && fs.existsSync(path.join(outDir, d.name, "index.html")))
  .map(d => `${S.host}/${S.folder}/${d.name}/`).filter(u => !built.has(u)).sort();
// sitemap
const today = new Date().toISOString().slice(0, 10);
const sm = [`${S.host}/`, hubUrl, ...urls, ...kept].map((u, i) => `<url><loc>${u}</loc><lastmod>${today}</lastmod><changefreq>${i < 2 ? "daily" : "weekly"}</changefreq><priority>${i === 0 ? "1.0" : i === 1 ? "0.8" : "0.6"}</priority></url>`).join("\n");
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sm}\n</urlset>\n`);
console.log(`Wrote ${urls.length} pages (+${kept.length} kept from earlier weeks), /${S.folder}/ and sitemap.xml`);
