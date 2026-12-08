/* Honey sites: Discussions under every title (movie, series, game, album, artist), like Plex discussions.
   Same file on every site. Uses this site's own Firebase project (the same sign-in as js/account.js).
   A page shows discussions by including:  <section class="sec" id="discuss" data-key="movie:603" data-title="The Matrix"></section>
   Firestore:
     threads/{id}            { key, title, body, spoiler, uid, name, photo, at, likedBy[], replies, last }
     threads/{id}/replies/{id} { uid, name, photo, body, spoiler, at, likedBy[] }
     reports/{id}            { path, reason, by, at }
     bans/{uid}              (set by the owner)                                                  */
(() => {
"use strict";
const C = window.HONEY_SITE || {}, FB = (C.AUTH || {}).FIREBASE || {};
if (!FB.apiKey || !FB.projectId) return;
const VER = "12.6.0", SITE = C.ID || "site";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s, r = document) => r.querySelector(s);
const toast = m => { const t = $("#toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2400); };
const ago = ms => { const s = (Date.now() - ms) / 1000; return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + "m" : s < 86400 ? Math.floor(s / 3600) + "h" : s < 2592000 ? Math.floor(s / 86400) + "d" : new Date(ms).toLocaleDateString(); };
const when = d => d?.toMillis ? d.toMillis() : Date.now();
// simple bad-word filter (English, Greek, common spam). Posts with these are not sent.
const BAD = /\b(fuck|fucking|cunt|nigg\w*|fag\w*|retard\w*|whore|slut|kys|kill yourself|πουτάν\w*|μαλάκ\w*|γαμ[ωώ]\w*|πούστ\w*|καριόλ\w*)\b|https?:\/\/(?!(www\.)?(youtube\.com|youtu\.be|imdb\.com|wikipedia\.org))\S+/i;
const nickKey = `${SITE}.discuss.nick`;

let fb = null, user = null, owner = false, banned = false;
async function load() {
  if (fb) return fb;
  const u = m => `https://www.gstatic.com/firebasejs/${VER}/firebase-${m}.js`;
  const [app, auth, fs] = await Promise.all([import(u("app")), import(u("auth")), import(u("firestore"))]);
  const a = app.getApps().length ? app.getApp() : app.initializeApp(FB);
  fb = { auth, fs, au: auth.getAuth(a), db: fs.getFirestore(a) };
  fb.auth.onAuthStateChanged(fb.au, async u => {
    user = u; banned = false;
    if (u) try { banned = (await fb.fs.getDoc(fb.fs.doc(fb.db, "bans", u.uid))).exists(); } catch {}
    paintAll();
  });
  return fb;
}
addEventListener("honey:owner", e => { owner = !!e.detail; paintAll(); });

const css = `.dsc-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}.dsc-head h2{margin:0}.dsc-head .mut{flex:1}
.dsc-new{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:14px;display:grid;gap:10px}
.dsc-new textarea,.dsc-reply textarea{width:100%;min-height:90px;resize:vertical;background:var(--bg,#0b0b0c);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:12px;font:inherit}
.dsc-new input[type=text]{background:var(--bg,#0b0b0c);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;width:100%}
.dsc-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.dsc-row label{display:flex;gap:6px;align-items:center;cursor:pointer}.dsc-row .sp{flex:1}
.dsc-list{display:grid;gap:12px}.dsc-t{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px 16px}
.dsc-t header{display:flex;gap:10px;align-items:center;margin-bottom:8px}.dsc-av{width:34px;height:34px;border-radius:50%;background:var(--y);color:#000;display:grid;place-items:center;font-weight:800;overflow:hidden;flex:none}
.dsc-av img{width:100%;height:100%;object-fit:cover}.dsc-t header b{display:block}.dsc-t header .small{margin:0}
.dsc-body{white-space:pre-wrap;word-break:break-word;line-height:1.5}
.dsc-spoil{background:#ffffff14;border:1px dashed var(--line);border-radius:10px;padding:10px 12px;cursor:pointer;color:var(--mut,#aaa)}.dsc-spoil:hover{border-color:var(--y)}
.dsc-acts{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}.dsc-acts button{background:none;border:1px solid var(--line);color:var(--ink);border-radius:999px;padding:5px 12px;font:inherit;font-size:14px;cursor:pointer}
.dsc-acts button:hover{border-color:var(--y)}.dsc-acts button.on{background:var(--y);color:#000;border-color:var(--y);font-weight:700}.dsc-acts .del{color:#ff6b6b}
.dsc-replies{margin:12px 0 0 16px;padding-left:14px;border-left:2px solid var(--line);display:grid;gap:12px}
.dsc-reply{display:grid;gap:8px}.dsc-reply textarea{min-height:60px}
.dsc-more{width:100%;margin-top:4px}.dsc-tag{font-size:11px;font-weight:800;background:var(--y);color:#000;border-radius:6px;padding:1px 6px;margin-left:6px;vertical-align:middle}`;
document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

const boxes = new Map(); // key -> { el, threads, open:Set, replies:Map, limit }
const avatar = (name, photo) => `<span class="dsc-av">${photo ? `<img src="${esc(photo)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : esc((name || "?")[0].toUpperCase())}</span>`;
const body = (x, id) => x.spoiler && !x._show ? `<div class="dsc-spoil" data-dsc-show="${id}">⚠ Spoiler: tap to show</div>` : `<div class="dsc-body">${esc(x.body)}</div>`;
const liked = x => !!(user && (x.likedBy || []).includes(user.uid));
const actions = (x, path, isThread) => `<div class="dsc-acts">
  <button data-dsc-like="${path}" class="${liked(x) ? "on" : ""}" aria-label="Like">♥ ${(x.likedBy || []).length || ""}</button>
  ${isThread ? `<button data-dsc-open="${x.id}">💬 ${x.replies ? x.replies + (x.replies === 1 ? " reply" : " replies") : "Reply"}</button>` : ""}
  ${user && (user.uid === x.uid || owner) ? `<button class="del" data-dsc-del="${path}">Delete</button>` : user ? `<button data-dsc-report="${path}">Report</button>` : ""}
  ${owner && user && user.uid !== x.uid ? `<button class="del" data-dsc-ban="${x.uid}" data-name="${esc(x.name)}">Ban user</button>` : ""}</div>`;

function paint(key) {
  const b = boxes.get(key); if (!b || !b.el.isConnected) { boxes.delete(key); return; }
  const list = b.threads || [];
  const shown = list.slice(0, b.limit);
  b.el.innerHTML = `<div class="dsc-head"><h2>Discussions</h2><span class="mut small">${list.length ? `${list.length} ${list.length === 1 ? "discussion" : "discussions"}` : ""}</span>
    ${b.composing ? "" : `<button class="btn sm" data-dsc-start>＋ Start a discussion</button>`}</div>
  ${b.composing ? composer() : ""}
  ${b.threads == null ? `<p class="mut">Loading…</p>` : list.length ? `<div class="dsc-list">${shown.map(t => thread(b, t)).join("")}</div>${list.length > b.limit ? `<button class="btn ghost dsc-more" data-dsc-more>Show more discussions</button>` : ""}` : b.composing ? "" : `<div class="empty">No discussions yet. Start the first one about ${esc(b.title)}.</div>`}`;
  const ta = $("textarea[data-dsc-text]", b.el); if (ta && b.composing && !b.focused) { ta.focus(); b.focused = true; }
}
function composer() {
  if (!user) return `<div class="dsc-new"><p style="margin:0">Sign in to start a discussion. It's free and takes a second.</p><div class="dsc-row"><span class="sp"></span><button class="btn ghost sm" data-dsc-cancel>Cancel</button><button class="btn sm" data-dsc-signin>Sign in</button></div></div>`;
  if (banned) return `<div class="dsc-new"><p style="margin:0">Your account can't post here.</p><div class="dsc-row"><span class="sp"></span><button class="btn ghost sm" data-dsc-cancel>Close</button></div></div>`;
  return `<div class="dsc-new"><input type="text" data-dsc-nick maxlength="30" placeholder="Your name" value="${esc(nick())}" aria-label="Name shown on your posts">
    <textarea data-dsc-text maxlength="2000" placeholder="What did you think? Ask, share a theory, start a debate…"></textarea>
    <div class="dsc-row"><label><input type="checkbox" data-dsc-spoiler> Contains spoilers</label><span class="sp"></span><button class="btn ghost sm" data-dsc-cancel>Cancel</button><button class="btn sm" data-dsc-post>Post</button></div>
    <p class="small mut" style="margin:0">Be kind. Posts are public. No links except YouTube, IMDb and Wikipedia.</p></div>`;
}
function thread(b, t) {
  const open = b.open.has(t.id), reps = b.replies.get(t.id);
  return `<article class="dsc-t"><header>${avatar(t.name, t.photo)}<div><b>${esc(t.name)}${t.ownerPost ? `<span class="dsc-tag">${esc(C.NAME || "Site")}</span>` : ""}</b><div class="small mut">${ago(when(t.at))}</div></div></header>
    ${body(t, t.id)}${actions(t, `threads/${t.id}`, true)}
    ${open ? `<div class="dsc-replies">${reps == null ? `<p class="mut small">Loading replies…</p>` : reps.map(r => `<div><header style="display:flex;gap:10px;align-items:center">${avatar(r.name, r.photo)}<div><b>${esc(r.name)}${r.ownerPost ? `<span class="dsc-tag">${esc(C.NAME || "Site")}</span>` : ""}</b><div class="small mut" style="margin:0">${ago(when(r.at))}</div></div></header><div style="margin-top:6px">${body(r, t.id + "/" + r.id)}</div>${actions(r, `threads/${t.id}/replies/${r.id}`, false)}</div>`).join("")}
      ${user && !banned ? `<div class="dsc-reply"><textarea data-dsc-rtext="${t.id}" maxlength="1500" placeholder="Write a reply…"></textarea><div class="dsc-row"><label><input type="checkbox" data-dsc-rspoiler="${t.id}"> Spoiler</label><span class="sp"></span><button class="btn sm" data-dsc-reply="${t.id}">Reply</button></div></div>` : !user ? `<button class="btn ghost sm" data-dsc-signin>Sign in to reply</button>` : ""}</div>` : ""}</article>`;
}
function paintAll() { for (const k of boxes.keys()) paint(k); }
function nick() { try { return localStorage.getItem(nickKey) || (user?.displayName || "").split(" ")[0] || "Fan"; } catch { return "Fan"; } }

async function loadThreads(key) {
  const b = boxes.get(key); if (!b) return;
  try {
    await load();
    const { fs, db } = fb;
    const snap = await fs.getDocs(fs.query(fs.collection(db, "threads"), fs.where("key", "==", key), fs.limit(200)));
    b.threads = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((x, y) => (when(y.last) || when(y.at)) - (when(x.last) || when(x.at)));
  } catch (e) { console.warn("Discussions", e); b.threads = []; b.err = true; }
  paint(key);
}
async function loadReplies(b, tid) {
  const { fs, db } = fb;
  try {
    const snap = await fs.getDocs(fs.query(fs.collection(db, "threads", tid, "replies"), fs.orderBy("at"), fs.limit(300)));
    b.replies.set(tid, snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (e) { console.warn(e); b.replies.set(tid, []); }
  paint(b.key);
}
const who = () => ({ uid: user.uid, name: (nick() || "Fan").slice(0, 30), photo: user.photoURL || "", ownerPost: owner || false });
function clean(text) {
  const t = String(text || "").replace(/\s+$/g, "").replace(/\n{4,}/g, "\n\n\n").trim();
  if (t.length < 2) return [null, "Write a little more."];
  if (BAD.test(t)) return [null, "That post has words or links that aren't allowed here."];
  return [t];
}

/* ---------- clicks ---------- */
document.addEventListener("click", async e => {
  const el = e.target.closest("[data-dsc-start],[data-dsc-cancel],[data-dsc-post],[data-dsc-signin],[data-dsc-open],[data-dsc-reply],[data-dsc-like],[data-dsc-del],[data-dsc-report],[data-dsc-ban],[data-dsc-show],[data-dsc-more]");
  if (!el) return;
  const sec = el.closest("#discuss"), b = sec && boxes.get(sec.dataset.key); if (!b) return;
  e.preventDefault();
  const { fs, db } = fb || {};
  if (el.dataset.dscStart != null) { b.composing = true; b.focused = false; paint(b.key); window.honeyTrack?.("discussion_open"); return; }
  if (el.dataset.dscCancel != null) { b.composing = false; paint(b.key); return; }
  if (el.dataset.dscMore != null) { b.limit += 10; paint(b.key); return; }
  if (el.dataset.dscSignin != null) { $(".acctbtn")?.click(); return; }
  if (el.dataset.dscShow) { const [tid, rid] = el.dataset.dscShow.split("/"); const x = rid ? (b.replies.get(tid) || []).find(r => r.id === rid) : b.threads.find(t => t.id === tid); if (x) x._show = true; paint(b.key); return; }
  if (el.dataset.dscOpen) { const tid = el.dataset.dscOpen; if (b.open.has(tid)) b.open.delete(tid); else { b.open.add(tid); if (!b.replies.has(tid)) loadReplies(b, tid); } paint(b.key); return; }
  if (!user) { $(".acctbtn")?.click(); return; }

  if (el.dataset.dscPost != null) {
    const [text, err] = clean($("[data-dsc-text]", sec).value); if (err) return toast(err);
    const n = $("[data-dsc-nick]", sec).value.trim().slice(0, 30); if (n) { if (BAD.test(n)) return toast("Please pick another name."); try { localStorage.setItem(nickKey, n); } catch {} }
    el.disabled = true;
    try {
      const data = { key: b.key, title: b.title.slice(0, 200), body: text, spoiler: $("[data-dsc-spoiler]", sec).checked, ...who(), at: fs.serverTimestamp(), last: fs.serverTimestamp(), likedBy: [], replies: 0 };
      const ref = await fs.addDoc(fs.collection(db, "threads"), data);
      b.threads.unshift({ ...data, id: ref.id, at: null, last: null, _show: true }); b.composing = false; paint(b.key);
      window.honeyTrack?.("discussion_post"); toast("Posted");
    } catch (x) { console.warn(x); el.disabled = false; toast("Couldn't post. Try again in a moment."); }
    return;
  }
  if (el.dataset.dscReply) {
    const tid = el.dataset.dscReply, [text, err] = clean($(`[data-dsc-rtext="${tid}"]`, sec).value); if (err) return toast(err);
    el.disabled = true;
    try {
      const data = { body: text, spoiler: $(`[data-dsc-rspoiler="${tid}"]`, sec).checked, ...who(), at: fs.serverTimestamp(), likedBy: [] };
      const ref = await fs.addDoc(fs.collection(db, "threads", tid, "replies"), data);
      await fs.updateDoc(fs.doc(db, "threads", tid), { replies: fs.increment(1), last: fs.serverTimestamp() }).catch(() => {});
      const t = b.threads.find(x => x.id === tid); if (t) t.replies = (t.replies || 0) + 1;
      (b.replies.get(tid) || b.replies.set(tid, []).get(tid)).push({ ...data, id: ref.id, at: null, _show: true });
      paint(b.key); window.honeyTrack?.("discussion_reply");
    } catch (x) { console.warn(x); el.disabled = false; toast("Couldn't reply. Try again in a moment."); }
    return;
  }
  const path = el.dataset.dscLike || el.dataset.dscDel || el.dataset.dscReport;
  const find = p => { const s = p.split("/"); return s.length === 2 ? b.threads.find(t => t.id === s[1]) : (b.replies.get(s[1]) || []).find(r => r.id === s[3]); };
  if (el.dataset.dscLike) {
    const x = find(path); if (!x) return; const on = liked(x);
    x.likedBy = on ? x.likedBy.filter(u => u !== user.uid) : [...(x.likedBy || []), user.uid]; paint(b.key);
    try { await fs.updateDoc(fs.doc(db, path), { likedBy: on ? fs.arrayRemove(user.uid) : fs.arrayUnion(user.uid) }); } catch (x2) { console.warn(x2); toast("Couldn't save the like."); }
    return;
  }
  if (el.dataset.dscDel) {
    if (!confirm("Delete this post?")) return;
    try {
      await fs.deleteDoc(fs.doc(db, path));
      const s = path.split("/");
      if (s.length === 2) b.threads = b.threads.filter(t => t.id !== s[1]);
      else { b.replies.set(s[1], (b.replies.get(s[1]) || []).filter(r => r.id !== s[3])); const t = b.threads.find(t => t.id === s[1]); if (t) t.replies = Math.max(0, (t.replies || 1) - 1); fs.updateDoc(fs.doc(db, "threads", s[1]), { replies: fs.increment(-1) }).catch(() => {}); }
      paint(b.key); toast("Deleted");
    } catch (x) { console.warn(x); toast("Couldn't delete."); }
    return;
  }
  if (el.dataset.dscReport) {
    const reason = prompt("What's wrong with this post? (spam, rude, spoiler without warning…)"); if (reason == null) return;
    try { await fs.addDoc(fs.collection(db, "reports"), { path, key: b.key, title: b.title.slice(0, 200), reason: reason.slice(0, 300), by: user.uid, at: fs.serverTimestamp() }); toast("Thanks. The post was reported."); }
    catch (x) { console.warn(x); toast("Couldn't send the report."); }
    return;
  }
  if (el.dataset.dscBan && owner) {
    if (!confirm(`Ban ${el.dataset.name || "this user"} from posting on ${C.NAME || "this site"}?`)) return;
    try { await fs.setDoc(fs.doc(db, "bans", el.dataset.dscBan), { at: fs.serverTimestamp(), name: el.dataset.name || "" }); toast("User banned"); }
    catch (x) { console.warn(x); toast("Couldn't ban."); }
  }
});

/* ---------- find discussion sections as pages open ---------- */
function scan() {
  for (const el of document.querySelectorAll("#discuss[data-key]")) {
    const key = el.dataset.key; if (!key || el.dataset.dscOn === key) continue;
    el.dataset.dscOn = key;
    boxes.set(key, { key, el, title: el.dataset.title || "this", threads: null, open: new Set(), replies: new Map(), limit: 10 });
    paint(key);
    // load when the section comes near the screen (saves reads)
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); loadThreads(key); } }, { rootMargin: "600px" });
    io.observe(el);
  }
}
new MutationObserver(() => scan()).observe(document.body, { childList: true, subtree: true });
scan();
})();
