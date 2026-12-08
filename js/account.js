/* Honey sites: sign in (Google / social) and sync this site's lists, diary, settings and Pro across browsers and devices.
   Same file on every site; each site has its OWN Firebase project (set in js/config.js → AUTH), so accounts are independent.
   Works by syncing this site's saved data (localStorage) with one private document per user in Firestore:
     users/{uid}  →  { db: "<this site's lists json>", lic: "<this site's Pro json>", at, v }
   Changes made on two devices are merged item by item (three-way merge against the last synced copy). */
(() => {
"use strict";
const C = window.HONEY_SITE || {}, A = C.AUTH || {}, FB = A.FIREBASE || {};
if (!FB.apiKey || !FB.projectId || !C.DB_KEY) return; // sign-in not set up for this site yet: nothing shows
const VER = "12.6.0", SITE = C.ID || "site", NAME = C.NAME || "this site";
const KEYS = { db: C.DB_KEY, lic: C.LIC_KEY };
const PROV = { google: ["Google", "#fff", "#1f1f1f"], facebook: ["Facebook", "#1877f2", "#fff"], apple: ["Apple", "#000", "#fff"], microsoft: ["Microsoft", "#2f2f2f", "#fff"], github: ["GitHub", "#24292f", "#fff"], twitter: ["X", "#000", "#fff"] };
const providers = (A.PROVIDERS || ["google"]).filter(p => PROV[p]);
const LOGO = {
  google: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="#fff" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>',
  apple: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="#fff" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8s2.3-1.3 3.1-2.5c1-1.4 1.4-2.8 1.4-2.9-.1 0-2.6-1-2.6-4.1zM13.9 5c.7-.8 1.2-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z"/></svg>',
  microsoft: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="#f25022" d="M1 1h10v10H1z"/><path fill="#7fba00" d="M13 1h10v10H13z"/><path fill="#00a4ef" d="M1 13h10v10H1z"/><path fill="#ffb900" d="M13 13h10v10H13z"/></svg>',
  github: '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="#fff" d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z"/></svg>',
  twitter: '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#fff" d="M17.8 2h3.4l-7.4 8.5L22.5 22h-6.8l-5.3-7-6.1 7H.9l7.9-9L.5 2h7l4.8 6.4zm-1.2 18h1.9L6.5 3.9h-2z"/></svg>'
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = s => document.querySelector(s);
const toast = m => { const t = $("#toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2200); };

/* ---------- reading and writing this site's saved data, without echo ---------- */
const rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem;
const readLocal = () => { const o = {}; for (const [k, key] of Object.entries(KEYS)) { if (!key) continue; try { const v = localStorage.getItem(key); o[k] = v ? JSON.parse(v) : null; } catch { o[k] = null; } } return o; };
function writeLocal(o) {
  for (const [k, key] of Object.entries(KEYS)) { if (!key) continue; try { if (o[k] == null) rawRemove.call(localStorage, key); else rawSet.call(localStorage, key, JSON.stringify(o[k])); } catch {} }
}
// any change the site saves schedules a sync
let pushT = null;
Storage.prototype.setItem = function (k, v) { rawSet.call(this, k, v); if (this === localStorage && Object.values(KEYS).includes(k)) schedulePush(); };
Storage.prototype.removeItem = function (k) { rawRemove.call(this, k); if (this === localStorage && Object.values(KEYS).includes(k)) schedulePush(); };

/* ---------- three-way merge (local, remote, last synced) ---------- */
const J = v => JSON.stringify(v ?? null);
const isMap = v => v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0 && Object.values(v).every(x => x && typeof x === "object" && !Array.isArray(x));
function pick(l, r, b, key) {
  const lj = J(l), rj = J(r), bj = J(b);
  if (lj === rj) return l;
  if (lj === bj) return r;           // only the other device changed it
  if (rj === bj) return l;           // only this device changed it
  if (l == null || r == null) return l ?? r; // changed on one side, deleted on the other: keep the change
  // changed on both: lists keep every item, everything else keeps the newest
  if (Array.isArray(l.ids) && Array.isArray(r.ids)) return Object.assign({}, r, l, { ids: [...new Set([...r.ids, ...l.ids])] });
  return (+r.at || 0) > (+l.at || 0) ? r : l;
}
function mergeObj(l, r, b) {
  l = l || {}; r = r || {}; b = b || {};
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r), ...Object.keys(b)])) {
    const lv = l[k], rv = r[k], bv = b[k];
    let v;
    if ((isMap(lv) || isMap(rv)) && (lv == null || isMap(lv) || J(lv) === "{}") && (rv == null || isMap(rv) || J(rv) === "{}")) {
      v = {}; const bm = isMap(bv) ? bv : {};
      for (const id of new Set([...Object.keys(lv || {}), ...Object.keys(rv || {}), ...Object.keys(bm)])) { const x = pick((lv || {})[id], (rv || {})[id], bm[id], id); if (x != null) v[id] = x; }
    } else v = pick(lv, rv, bv, k);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
function merge(local, remote, base) {
  return { db: local.db || remote.db ? mergeObj(local.db, remote.db, base.db) : null, lic: pick(local.lic, remote.lic, base.lic, "lic") ?? null };
}

/* ---------- Firebase ---------- */
let fb = null, user = null, lastSync = 0, busy = false, state = "idle", needsRefresh = false;
const baseKey = () => `${SITE}.sync.base.${user.uid}`;
const getBase = () => { try { return JSON.parse(localStorage.getItem(baseKey()) || "{}"); } catch { return {}; } };
const setBase = o => { try { rawSet.call(localStorage, baseKey(), JSON.stringify(o)); } catch {} };
async function load() {
  if (fb) return fb;
  const u = m => `https://www.gstatic.com/firebasejs/${VER}/firebase-${m}.js`;
  const [app, auth, fs] = await Promise.all([import(u("app")), import(u("auth")), import(u("firestore"))]);
  const a = app.getApps().length ? app.getApp() : app.initializeApp(FB), au = auth.getAuth(a);
  try { await auth.setPersistence(au, auth.browserLocalPersistence); } catch {}
  fb = { auth, fs, au, db: fs.getFirestore(a) };
  return fb;
}
const docRef = () => fb.fs.doc(fb.db, "users", user.uid);
async function pull() {
  const s = await fb.fs.getDoc(docRef());
  if (!s.exists()) return null;
  const d = s.data(); let db = null, lic = null;
  try { db = d.db ? JSON.parse(d.db) : null; } catch {}
  try { lic = d.lic ? JSON.parse(d.lic) : null; } catch {}
  return { db, lic };
}
async function sync(first) {
  if (!user || busy) { if (user) schedulePush(); return; }
  busy = true; setState("syncing");
  try {
    const local = readLocal(), remote = (await pull()) || { db: null, lic: null }, base = getBase();
    const merged = merge(local, remote, base);
    const dbStr = J(merged.db), licStr = J(merged.lic);
    if (dbStr.length > 950000) { setState("full"); busy = false; return; }
    const stale = J(merged.db) !== J(local.db) || J(merged.lic) !== J(local.lic);
    if (dbStr !== J(remote.db) || licStr !== J(remote.lic))
      await fb.fs.setDoc(docRef(), { db: merged.db ? dbStr : null, lic: merged.lic ? licStr : null, at: fb.fs.serverTimestamp(), site: SITE, v: 1 });
    if (stale) {
      writeLocal(merged);
      if (first && !sessionStorage.getItem(`${SITE}.sync.reloaded`)) { sessionStorage.setItem(`${SITE}.sync.reloaded`, "1"); setBase(merged); location.reload(); return; }
      // the page still holds the older copy in memory until it reloads; its next save will look like `local` plus edits,
      // so `local` is the right base: the other device's changes then count as theirs and are kept
      needsRefresh = true; setBase(local); showRefreshBar();
    } else setBase(merged);
    lastSync = Date.now(); setState("ok");
  } catch (e) { console.warn("Sync failed", e); setState("error"); }
  busy = false;
  render();
}
function schedulePush() { if (!user) return; clearTimeout(pushT); pushT = setTimeout(() => sync(false), 1500); }
// coming back to the tab: pick up changes made on other devices
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && user && Date.now() - lastSync > 20000) sync(false); });

/* ---------- sign in / out ---------- */
async function signIn(p) {
  setMsg("");
  try {
    await load();
    const { auth } = fb;
    const prov = p === "google" ? new auth.GoogleAuthProvider() : p === "facebook" ? new auth.FacebookAuthProvider() : p === "github" ? new auth.GithubAuthProvider() : p === "twitter" ? new auth.TwitterAuthProvider() : new auth.OAuthProvider(p === "apple" ? "apple.com" : "microsoft.com");
    if (p === "google") prov.setCustomParameters({ prompt: "select_account" });
    if (p === "apple") { prov.addScope("email"); prov.addScope("name"); }
    try { await auth.signInWithPopup(fb.au, prov); window.honeyTrack?.("login", { method: p }); }
    catch (e) { if (/popup-blocked|operation-not-supported|web-storage/.test(e.code || "")) await auth.signInWithRedirect(fb.au, prov); else throw e; }
  } catch (e) {
    const c = e.code || "";
    setMsg(/popup-closed|cancelled-popup/.test(c) ? "" : /account-exists-with-different-credential/.test(c) ? "You already signed in here with another service using the same email. Use that one." : /unauthorized-domain/.test(c) ? "Sign-in isn't allowed on this address yet (add it in Firebase → Authentication → Settings → Authorized domains)." : /operation-not-allowed|configuration-not-found/.test(c) ? "This sign-in option isn't switched on yet." : "Couldn't sign in. Please try again.");
  }
}
async function signOut() { if (!fb) return; await sync(false); await fb.auth.signOut(fb.au); toast("Signed out. Your data stays on this device too."); }
async function deleteAll() {
  if (!user) return;
  try { await fb.fs.deleteDoc(docRef()); try { rawRemove.call(localStorage, baseKey()); } catch {} await fb.auth.deleteUser(user); toast("Your account and synced data were deleted"); }
  catch (e) { if (/requires-recent-login/.test(e.code || "")) setMsg("For safety, sign out, sign in again, then delete."); else setMsg("Couldn't delete. Try again."); }
}

/* ---------- interface ---------- */
const css = `.acctbtn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 14px 0 6px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font-weight:700;cursor:pointer}
.acctbtn:hover{border-color:var(--y)}.acctbtn .av{width:32px;height:32px;border-radius:50%;background:var(--y);color:#000;display:grid;place-items:center;font-weight:800;overflow:hidden;flex:none}
.acctbtn .av img{width:100%;height:100%;object-fit:cover}.acctbtn.out{padding:0 16px}.acctbtn.out .av{display:none}
.acctbtn .dot{width:8px;height:8px;border-radius:50%;background:#3ddc97;margin-left:-2px}.acctbtn .dot.syncing{background:var(--y)}.acctbtn .dot.error,.acctbtn .dot.full{background:#ff5d5d}
@media(max-width:700px){.acctbtn .nm{display:none}.acctbtn{padding:0 6px}.acctbtn.out{padding:0 14px}.acctbtn.out .nm{display:inline;white-space:nowrap}}
.acctbox{max-width:440px}.acctbox h2{margin-bottom:6px}.provs2{display:grid;gap:10px;margin:18px 0}
.pbtn{display:flex;align-items:center;justify-content:center;gap:12px;min-height:50px;border-radius:12px;border:1px solid #ffffff22;font-weight:700;font-size:16px;cursor:pointer;background:var(--pb);color:var(--pc)}
.pbtn:hover{filter:brightness(1.08);outline:2px solid var(--y)}.acctme{display:flex;gap:14px;align-items:center;margin:10px 0 16px}
.acctme .av{width:56px;height:56px;border-radius:50%;background:var(--y);color:#000;display:grid;place-items:center;font:800 24px Inter,sans-serif;overflow:hidden;flex:none}.acctme .av img{width:100%;height:100%;object-fit:cover}
.acctme b{display:block;font-size:18px}.acctme span{color:var(--mut);font-size:14px}.acctacts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.acctnews{margin-top:14px;font-weight:700}.accterr{color:#ff8a8a;font-size:14px;min-height:1em}.acctbar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:60;display:flex;gap:12px;align-items:center;background:var(--panel);border:1px solid var(--y);border-radius:999px;padding:8px 8px 8px 18px;box-shadow:0 8px 30px #000a}`;
document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);
const btn = document.createElement("button");
btn.className = "acctbtn out"; btn.id = "acctBtn"; btn.type = "button";
const anchor = $("#openSettings"); if (anchor) anchor.before(btn); else ($(".nav") || document.body).appendChild(btn);
document.body.insertAdjacentHTML("beforeend", `<div class="modal" id="acctModal" role="dialog" aria-modal="true" aria-labelledby="acctTitle" hidden><div class="mbox acctbox" id="acctBox"></div></div>`);
const modal = $("#acctModal"), box = $("#acctBox");
modal.addEventListener("click", e => { if (e.target === modal || e.target.closest("[data-acct-close]")) modal.hidden = true; });
btn.onclick = () => { render(); modal.hidden = false; };
let msg = "";
function setMsg(m) { msg = m; const el = $("#acctErr"); if (el) el.textContent = m; }
function setState(s) { state = s; paintBtn(); }
const initial = u => esc(((u.displayName || u.email || "?").trim()[0] || "?").toUpperCase());
const avatar = u => u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : initial(u);
function ago(t) { if (!t) return "not yet"; const s = Math.round((Date.now() - t) / 1000); return s < 10 ? "just now" : s < 60 ? `${s} seconds ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; }
function paintBtn() {
  if (!user) { btn.className = "acctbtn out"; btn.innerHTML = `<span class="nm">Sign in</span>`; btn.title = "Sign in to sync your lists on all your devices"; return; }
  btn.className = "acctbtn"; btn.title = `Signed in as ${user.email || user.displayName || ""}`;
  btn.innerHTML = `<span class="av">${avatar(user)}</span><span class="nm">${esc((user.displayName || user.email || "").split(" ")[0])}</span><span class="dot ${state}"></span>`;
}
function render() {
  paintBtn();
  if (!user) {
    box.innerHTML = `<button type="button" class="x" data-acct-close aria-label="Close">✕</button><h2 id="acctTitle">Sign in</h2>
      <p class="mut">Keep your ${esc(NAME)} lists, diary, ratings, settings and Pro on every browser and device.</p>
      <div class="provs2">${providers.map(p => `<button type="button" class="pbtn" data-prov="${p}" style="--pb:${PROV[p][1]};--pc:${PROV[p][2]}">${LOGO[p]}Continue with ${PROV[p][0]}</button>`).join("")}</div>
      <p class="accterr" id="acctErr">${esc(msg)}</p>
      <p class="small">Your account is only for ${esc(NAME)}. What's already saved in this browser is kept and added to your account. We only store your lists and settings, never your password.</p>`;
  } else {
    const st = { ok: `Synced ${ago(lastSync)}`, syncing: "Syncing…", error: "Couldn't sync. Will try again.", full: "Too much data to sync. Export a backup and remove some items.", idle: "Connecting…" }[state];
    box.innerHTML = `<button type="button" class="x" data-acct-close aria-label="Close">✕</button><h2 id="acctTitle">Your account</h2>
      <div class="acctme"><span class="av">${avatar(user)}</span><div><b>${esc(user.displayName || "Signed in")}</b><span>${esc(user.email || "")}</span></div></div>
      <p class="mut">${esc(st)}. Your lists, diary, settings and Pro follow you on every device where you sign in to ${esc(NAME)}.</p>
      ${needsRefresh ? `<p><button type="button" class="btn" data-acct="reload">Show changes from your other devices</button></p>` : ""}
      ${NEWS.FORM_URL && user.email ? newsHTML() : ""}
      <div class="acctacts"><button type="button" class="btn ghost" data-acct="sync">Sync now</button><button type="button" class="btn ghost" data-acct="out">Sign out</button><button type="button" class="btn ghost danger" data-acct="del">Delete account</button></div>
      <p class="accterr" id="acctErr">${esc(msg)}</p>`;
  }
  const nb = $("#acctNews"); if (nb) nb.onchange = () => newsToggle(nb.checked);
  box.onclick = e => {
    const p = e.target.closest("[data-prov]"); if (p) signIn(p.dataset.prov);
    const a = e.target.closest("[data-acct]"); if (!a) return;
    if (a.dataset.acct === "sync") sync(false);
    if (a.dataset.acct === "out") { modal.hidden = true; signOut(); }
    if (a.dataset.acct === "reload") location.reload();
    if (a.dataset.acct === "del") { if (a.dataset.sure) deleteAll(); else { a.dataset.sure = 1; a.textContent = "Click again: deletes your account and synced data (this browser keeps its copy)"; } }
  };
}
/* ---------- newsletter (opt-in, only for signed-in people) ---------- */
// Brevo sign-up form for this site's list; Brevo handles unsubscribing. Set NEWS.CONFIRM: true once the
// Brevo form sends a confirmation email (double opt-in), so the message tells people to confirm.
const NEWS = C.NEWS || {};
const newsKey = () => `${SITE}.news.${user.uid}`;
function newsHTML() {
  const st = localStorage.getItem(newsKey()) || "";
  return `<label class="tog acctnews"><input type="checkbox" id="acctNews" ${st ? "checked" : ""}> ${esc(NEWS.LABEL || `Email me the weekly ${NAME} newsletter`)}</label>
    <p class="small" id="acctNewsMsg">${st === "pending" ? "Almost done: open the email we sent you and confirm." : st ? `Subscribed as ${esc(user.email)}. To stop, use “Unsubscribe” at the bottom of any newsletter.` : "Trending picks and new releases, once a week. No spam, unsubscribe any time."}</p>`;
}
async function newsToggle(on) {
  const msg = $("#acctNewsMsg");
  if (!on) {
    try { rawRemove.call(localStorage, newsKey()); } catch {}
    msg.textContent = "To stop the emails, press “Unsubscribe” at the bottom of any newsletter (that's what removes you from the list)."; return;
  }
  msg.textContent = "Subscribing…";
  try {
    const fd = new FormData(); fd.append("EMAIL", user.email); fd.append("email_address_check", ""); fd.append("locale", "en");
    await fetch(NEWS.FORM_URL, { method: "POST", mode: "no-cors", body: fd });
    try { rawSet.call(localStorage, newsKey(), NEWS.CONFIRM ? "pending" : "yes"); } catch {}
    msg.textContent = NEWS.CONFIRM ? `Almost done: we sent a confirmation email to ${user.email}. Open it and press the button to start receiving the newsletter.` : `You're subscribed as ${user.email}. The newsletter arrives once a week. To stop, use “Unsubscribe” at the bottom of any newsletter.`;
    window.honeyTrack?.("newsletter_signup");
  } catch { msg.textContent = "Couldn't subscribe right now. Please try again."; const nb = $("#acctNews"); if (nb) nb.checked = false; }
}
function showRefreshBar() {
  if ($("#acctBar") || !needsRefresh) return;
  document.body.insertAdjacentHTML("beforeend", `<div class="acctbar" id="acctBar"><span>Updated from your other device</span><button class="btn sm" type="button">Refresh</button></div>`);
  $("#acctBar button").onclick = () => location.reload();
}
paintBtn();

/* ---------- start: only load Firebase if this browser signed in before, or when asked ---------- */
const HINT = `${SITE}.sync.signedin`;
async function boot() {
  await load();
  try { await fb.auth.getRedirectResult(fb.au); } catch {}
  fb.auth.onAuthStateChanged(fb.au, u => {
    const was = user; user = u;
    ownerCheck(u);
    try { u ? rawSet.call(localStorage, HINT, "1") : rawRemove.call(localStorage, HINT); } catch {}
    paintBtn(); if (!modal.hidden) render();
    if (u && !was) { if (!modal.hidden) modal.hidden = true; sync(true).then(() => { showRefreshBar(); if (!sessionStorage.getItem(`${SITE}.sync.welcomed`)) { sessionStorage.setItem(`${SITE}.sync.welcomed`, "1"); toast(`Signed in. ${NAME} is synced.`); } }); }
  });
}
// the site owner (by a scrambled Google account ID in config.js OWNERS) gets Pro without a key
async function ownerCheck(u) {
  const ids = C.OWNERS || []; let ok = false;
  if (u && ids.length && crypto?.subtle) for (const pd of u.providerData || []) {
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pd.providerId + ":" + pd.uid)))].map(b => b.toString(16).padStart(2, "0")).join("");
    if (ids.includes(h)) ok = true;
  }
  dispatchEvent(new CustomEvent("honey:owner", { detail: ok }));
}
let booted = false;
const bootOnce = () => { if (!booted) { booted = true; boot().catch(e => console.warn("Sign-in unavailable", e)); } };
if (localStorage.getItem(HINT) || /[?&]apiKey=|__\/auth/.test(location.href)) bootOnce();
btn.addEventListener("click", () => setTimeout(bootOnce, 0));
// keep a pending change from being lost when the tab closes
addEventListener("pagehide", () => { if (pushT && user) { clearTimeout(pushT); sync(false); } });
})();
