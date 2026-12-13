#!/usr/bin/env python3
"""Honey Bot: four daily posts (feed post + story) for a Honey site's Facebook Page,
and its Instagram account once one is linked to the Page.

  python3 tools/social/social.py SLOT [--live]

SLOT is one of: otd (On this day), new (New release), pick (Daily suggestion), dyk (Did you know?).
Without --live (or without the FB_PAGE_TOKEN secret) it only renders the pictures and captions
into social-out/ so they can be checked. Posted titles are remembered in data/social/posted.json
so the same title isn't posted twice in a row. Same file on Flickhoney and BingeHoney.
"""
import datetime as dt
import io
import json
import os
import random
import re
import sys
import time
import urllib.parse
import urllib.request
import uuid
from zoneinfo import ZoneInfo

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CFG = open(os.path.join(ROOT, "js", "config.js"), encoding="utf8").read()
SITE_ID = re.search(r'ID:\s*"(\w+)"', CFG).group(1)
TMDB_KEY = os.environ.get("TMDB_KEY") or re.search(r'TMDB_KEY:\s*"([^"]+)"', CFG).group(1)
SITES = {
    "flickhoney": dict(name="Flickhoney", host="flickhoney.com", folder="movie", hash="movie", kind="movie",
                       noun="movie", tags="#movies #film #cinema #Flickhoney"),
    "bingehoney": dict(name="BingeHoney", host="bingehoney.com", folder="series", hash="show", kind="tv",
                       noun="series", tags="#tvseries #series #bingewatching #BingeHoney"),
}
S = SITES[SITE_ID]
TV = S["kind"] == "tv"
GRAPH = "https://graph.facebook.com/v27.0"
OUT = os.path.join(ROOT, "social-out")
STATE = os.path.join(ROOT, "data", "social", "posted.json")
TODAY = dt.datetime.now(ZoneInfo("Europe/Athens")).date()

Y = (255, 214, 10)
WHITE = (246, 244, 236)
GREY = (190, 188, 180)
F_ANTON = os.path.join(HERE, "fonts", "Anton-Regular.ttf")
F_INTER = os.path.join(HERE, "fonts", "Inter-Medium.otf")
F_INTERB = os.path.join(HERE, "fonts", "Inter-Bold.otf")


# ---------------------------------------------------------------- data
def get_json(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"accept": "application/json"}), timeout=30) as r:
                return json.load(r)
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(2 * (i + 1))


def tmdb(path, **params):
    params = {"api_key": TMDB_KEY, "language": "en-US", **params}
    return get_json(f"https://api.themoviedb.org/3/{path}?{urllib.parse.urlencode(params)}")


def get_image(path, size):
    if not path:
        return None
    with urllib.request.urlopen(f"https://image.tmdb.org/t/p/{size}{path}", timeout=30) as r:
        return Image.open(io.BytesIO(r.read())).convert("RGB")


def title_of(x):
    return x.get("title") or x.get("name") or ""


def date_of(x):
    return x.get("release_date") or x.get("first_air_date") or ""


def slug(s):
    import unicodedata
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower().replace("&", " and ")
    return (re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:60]) or "title"


def link_for(x):
    """The title's own search-engine page when the site has one, otherwise the app page."""
    t, y = title_of(x), date_of(x)[:4]
    sl = slug(t + (" " + y if y else ""))
    if os.path.isdir(os.path.join(ROOT, S["folder"], f"{x['id']}-{sl}")):
        return f"https://{S['host']}/{S['folder']}/{x['id']}-{sl}/"
    return f"https://{S['host']}/#{S['hash']}/{x['id']}"


def load_state():
    try:
        return json.load(open(STATE, encoding="utf8"))
    except Exception:
        return {}


def save_state(st):
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    for k in st:
        if isinstance(st[k], list):
            st[k] = st[k][-400:]
    json.dump(st, open(STATE, "w", encoding="utf8"), indent=0)


SKIP_GENRES = {10763, 10764, 10766, 10767}  # news, reality, soap, talk


def fresh(items, used):
    return [x for x in items if x.get("id") not in used and x.get("poster_path") and not x.get("adult")
            and not SKIP_GENRES & set(x.get("genre_ids") or [])]


def clip(s, n):
    s = re.sub(r"\s+", " ", s or "").strip()
    return s if len(s) <= n else s[: n - 1].rsplit(" ", 1)[0] + "…"


def money(n):
    if n >= 1e9:
        return f"${n / 1e9:.2f} billion".replace(".00 ", " ")
    if n >= 1e6:
        return f"${round(n / 1e6)} million"
    return f"${n:,}"


def pick_otd(used):
    days = json.load(open(os.path.join(ROOT, "data", "otd.json"), encoding="utf8"))["days"]
    items = fresh(days.get(TODAY.strftime("%m-%d"), []), used) or days.get(TODAY.strftime("%m-%d"), [])
    if not items:
        raise SystemExit("No 'on this day' titles for today")
    x = items[0]
    d = tmdb(f"{S['kind']}/{x['id']}")
    years = TODAY.year - int(date_of(d)[:4])
    verb = "premiered" if TV else "was released"
    head = f"{years} YEARS AGO TODAY" if years != 1 else "1 YEAR AGO TODAY"
    text = f"🗓️ On this day in {date_of(d)[:4]}, {title_of(d)} {verb}, {years} years ago today."
    return d, dict(label="ON THIS DAY", sub=head, text=text, tag="#OnThisDay")


def pick_new(used):
    if TV:
        frm = (TODAY - dt.timedelta(days=45)).isoformat()
        res = tmdb("discover/tv", sort_by="popularity.desc", **{"first_air_date.gte": frm, "first_air_date.lte": TODAY.isoformat(),
                   "vote_count.gte": 5, "with_original_language": "en"})["results"]
        label, verb = "NEW SERIES", "New series"
    else:
        frm = (TODAY - dt.timedelta(days=30)).isoformat()
        res = tmdb("discover/movie", region="US", sort_by="popularity.desc", with_release_type="2|3",
                   **{"primary_release_date.gte": frm, "primary_release_date.lte": TODAY.isoformat(), "vote_count.gte": 5})["results"]
        label, verb = "NEW RELEASE", "Now in cinemas"
    items = fresh(res, used)
    if not items:
        raise SystemExit("No new titles")
    d = tmdb(f"{S['kind']}/{items[0]['id']}")
    return d, dict(label=label, sub=fmt_date(date_of(d)), text=f"🍿 {verb}: {title_of(d)}.", tag="#NewRelease" if not TV else "#NewSeries")


def pick_pick(used):
    rng = random.Random(TODAY.toordinal())
    for _ in range(5):
        res = tmdb(f"{S['kind']}/top_rated", page=rng.randint(1, 15))["results"]
        items = [x for x in fresh(res, used) if x.get("vote_count", 0) >= 500]
        if items:
            break
    d = tmdb(f"{S['kind']}/{rng.choice(items)['id']}")
    return d, dict(label="TODAY'S PICK", sub=f"★ {d.get('vote_average', 0):.1f} / 10", text=f"🍯 Today's pick: {title_of(d)} ({date_of(d)[:4]}).", tag="#WhatToWatch")


def facts(d):
    t, y, out = title_of(d), date_of(d)[:4], []
    if TV:
        s, e = d.get("number_of_seasons") or 0, d.get("number_of_episodes") or 0
        net = (d.get("networks") or [{}])[0].get("name")
        if s and e and net:
            out.append(f"{t} has {s} season{'s' if s != 1 else ''} and {e} episodes, first shown on {net} in {y}.")
        cb = [c["name"] for c in d.get("created_by") or []]
        if cb:
            out.append(f"{t} was created by {' and '.join(cb[:2])}.")
        if d.get("original_name") and d["original_name"] != t:
            out.append(f"{t} was first shown under the title “{d['original_name']}”.")
    else:
        b, r = d.get("budget") or 0, d.get("revenue") or 0
        if b >= 1_000_000 and r >= 2 * b:
            out.append(f"{t} ({y}) made {money(r)} worldwide on a {money(b)} budget. That's about {r / b:.0f} times what it cost.")
        crew = tmdb(f"movie/{d['id']}/credits").get("crew", [])
        dirs = [c["name"] for c in crew if c.get("job") == "Director"]
        if dirs and d.get("runtime"):
            out.append(f"{t} ({y}) was directed by {' and '.join(dirs[:2])} and runs {d['runtime'] // 60}h {d['runtime'] % 60}min.")
        if d.get("original_title") and d["original_title"] != t:
            out.append(f"{t} was originally released as “{d['original_title']}”.")
    if d.get("tagline"):
        out.append(f"The tagline of {t}: “{d['tagline']}”")
    return out


def pick_dyk(used):
    rng = random.Random(TODAY.toordinal() * 7)
    for _ in range(6):
        res = tmdb(f"{S['kind']}/popular" if rng.random() < 0.5 else f"{S['kind']}/top_rated", page=rng.randint(1, 10))["results"]
        for x in [x for x in fresh(res, used) if x.get("vote_count", 0) >= 1500]:
            d = tmdb(f"{S['kind']}/{x['id']}")
            fs = facts(d) if d.get("backdrop_path") else []
            if fs:
                return d, dict(label="DID YOU KNOW?", sub="", fact=fs[0], text=f"💡 Did you know? {fs[0]}", tag="#DidYouKnow")
    raise SystemExit("No fact found")


def fmt_date(s):
    try:
        return dt.date.fromisoformat(s).strftime("%-d %B %Y").upper()
    except Exception:
        return ""


# ---------------------------------------------------------------- pictures
def font(path, size):
    return ImageFont.truetype(path, size)


def cover_fit(img, w, h):
    sc = max(w / img.width, h / img.height)
    img = img.resize((int(img.width * sc + 1), int(img.height * sc + 1)), Image.LANCZOS)
    x, y = (img.width - w) // 2, (img.height - h) // 2
    return img.crop((x, y, x + w, y + h))


def rounded(img, r):
    m = Image.new("L", img.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, img.width - 1, img.height - 1], r, fill=255)
    out = img.convert("RGBA")
    out.putalpha(m)
    return out


def paste_card(canvas, img, x, y, r=22):
    sh = Image.new("RGBA", (img.width + 120, img.height + 120), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([60, 70, 60 + img.width, 70 + img.height], r, fill=(0, 0, 0, 200))
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(28)), (x - 60, y - 60))
    canvas.alpha_composite(rounded(img, r), (x, y))


def wrap(draw, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=f) <= width or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def fit_lines(draw, text, path, size, width, max_lines, min_size):
    while True:
        f = font(path, size)
        lines = wrap(draw, text, f, width)
        if len(lines) <= max_lines or size <= min_size:
            if len(lines) > max_lines:
                lines = lines[:max_lines]
                lines[-1] = lines[-1].rstrip(".,;: ") + "…"
            return f, lines
        size -= 4


def centered(draw, lines, f, y, fill, gap=1.12):
    h = f.size * gap
    for i, ln in enumerate(lines):
        draw.text(((draw.im.size[0] - draw.textlength(ln, font=f)) / 2, y + i * h), ln, font=f, fill=fill)
    return y + len(lines) * h


def background(src, w, h):
    bg = cover_fit(src, w // 4, h // 4).filter(ImageFilter.GaussianBlur(10)).resize((w, h), Image.BILINEAR).convert("RGBA")
    bg.alpha_composite(Image.new("RGBA", (w, h), (8, 8, 8, 190)))
    g = Image.linear_gradient("L").resize((w, h)).point(lambda v: int(v * 0.85))
    shade = Image.new("RGBA", (w, h), (8, 8, 8, 255))
    shade.putalpha(g)
    bg.alpha_composite(shade)
    return bg


def chip(canvas, text, y):
    d = ImageDraw.Draw(canvas)
    f = font(F_ANTON, 44)
    tw = d.textlength(text, font=f)
    x = (canvas.width - tw) / 2
    d.rounded_rectangle([x - 34, y, x + tw + 34, y + 74], 37, fill=Y)
    d.text((x, y + 8), text, font=f, fill=(12, 12, 12))


def footer(canvas, y):
    d = ImageDraw.Draw(canvas)
    lg = Image.open(os.path.join(HERE, f"logo-{SITE_ID}.png")).convert("RGBA")
    lg = lg.resize((int(lg.width * 64 / lg.height), 64), Image.LANCZOS)
    f = font(F_INTERB, 34)
    url = S["host"].upper()
    tw = d.textlength(url, font=f)
    total = lg.width + 22 + tw
    x = int((canvas.width - total) / 2)
    canvas.alpha_composite(lg, (x, y))
    d.text((x + lg.width + 22, y + 12), url, font=f, fill=Y)


def render(d, info, w, h):
    story = h > w * 1.5
    poster = get_image(d.get("poster_path"), "w780")
    back = get_image(d.get("backdrop_path"), "w1280") or poster
    c = background(back or poster, w, h)
    dr = ImageDraw.Draw(c)
    top = 200 if story else 64
    chip(c, info["label"], top)
    y = top + 110
    if info.get("sub"):
        f = font(F_INTERB, 34)
        y = centered(dr, [info["sub"]], f, y, WHITE) + 26
    else:
        y += 10
    if info.get("fact"):  # Did you know: wide picture, then the fact
        pw = w - 120
        pic = cover_fit(back, pw, int(pw * 9 / 16))
        paste_card(c, pic, 60, int(y + 10))
        y += pic.height + 70
        f, lines = fit_lines(dr, info["fact"], F_INTERB, 60 if story else 50, w - 140, 7 if story else 5, 34)
        centered(dr, lines, f, y, WHITE, 1.3)
    else:
        foot = h - (230 if story else 104)
        f, lines = fit_lines(dr, title_of(d).upper(), F_ANTON, 86 if story else 76, w - 140, 2, 50)
        title_h = len(lines) * f.size * 1.12
        ph = int(foot - y - 10 - 50 - title_h - 60 - 50)
        pic = cover_fit(poster, int(ph * 2 / 3), ph)
        paste_card(c, pic, (w - pic.width) // 2, int(y + 10))
        y += 10 + ph + 50
        y = centered(dr, lines, f, y, WHITE)
        meta = " · ".join(p for p in [date_of(d)[:4], ", ".join(g["name"] for g in (d.get("genres") or [])[:2])] if p)
        centered(dr, [meta], font(F_INTER, 32), y + 28, GREY)
    footer(c, h - (230 if story else 104))
    return c.convert("RGB")


# ---------------------------------------------------------------- Facebook / Instagram
def graph(method, path, token, fields=None, files=None):
    url = f"{GRAPH}/{path}"
    fields = dict(fields or {}, access_token=token)
    if method == "GET":
        req = urllib.request.Request(url + "?" + urllib.parse.urlencode(fields))
    elif files:
        b = uuid.uuid4().hex
        body = io.BytesIO()
        for k, v in fields.items():
            body.write(f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode())
        for k, (name, data) in files.items():
            body.write(f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"; filename=\"{name}\"\r\nContent-Type: image/jpeg\r\n\r\n".encode())
            body.write(data + b"\r\n")
        body.write(f"--{b}--\r\n".encode())
        req = urllib.request.Request(url, data=body.getvalue(), headers={"Content-Type": f"multipart/form-data; boundary={b}"})
    else:
        req = urllib.request.Request(url, data=urllib.parse.urlencode(fields).encode())
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {path}: {e.read().decode(errors='replace')}") from None


def jpeg(img):
    b = io.BytesIO()
    img.save(b, "JPEG", quality=92)
    return b.getvalue()


def biggest_url(photo_id, token):
    imgs = graph("GET", photo_id, token, {"fields": "images"}).get("images") or []
    return max(imgs, key=lambda i: i["width"])["source"] if imgs else None


def ig_publish(ig, token, fields):
    c = graph("POST", f"{ig}/media", token, fields)["id"]
    for _ in range(30):
        st = graph("GET", c, token, {"fields": "status_code"}).get("status_code")
        if st == "FINISHED":
            break
        if st == "ERROR":
            raise RuntimeError("Instagram could not process the picture")
        time.sleep(4)
    return graph("POST", f"{ig}/media_publish", token, {"creation_id": c})["id"]


def publish(token, post, story, caption, ig_caption):
    done = []
    page = graph("GET", "me", token, {"fields": "id,name,instagram_business_account"})
    feed = graph("POST", "me/photos", token, {"caption": caption}, {"source": ("post.jpg", jpeg(post))})
    done.append(f"Facebook post {feed.get('post_id') or feed['id']} on {page['name']}")
    st_photo = graph("POST", "me/photos", token, {"published": "false"}, {"source": ("story.jpg", jpeg(story))})["id"]
    try:
        graph("POST", "me/photo_stories", token, {"photo_id": st_photo})
        done.append("Facebook story")
    except RuntimeError as e:
        print("Facebook story failed:", e)
    ig = (page.get("instagram_business_account") or {}).get("id")
    if ig:
        try:
            ig_publish(ig, token, {"image_url": biggest_url(feed["id"], token), "caption": ig_caption})
            done.append("Instagram post")
            ig_publish(ig, token, {"image_url": biggest_url(st_photo, token), "media_type": "STORIES"})
            done.append("Instagram story")
        except Exception as e:
            print("Instagram failed:", e)
    else:
        print("No Instagram account linked to the Page yet, skipping Instagram")
    return done


# ---------------------------------------------------------------- main
# Athens times of the four daily posts. The workflow runs every hour; "due" posts the earliest
# slot whose time has passed today and that hasn't gone out yet (one per run), so late or
# skipped GitHub runs catch up instead of losing the post.
TIMES = [("otd", 9), ("new", 13), ("pick", 18), ("dyk", 21)]


def due_slot(st):
    from zoneinfo import ZoneInfo
    now = dt.datetime.now(ZoneInfo("Europe/Athens"))
    today, done = now.strftime("%Y-%m-%d"), st.get("done", {})
    for name, hour in TIMES:
        if now.hour >= hour and done.get(name) != today:
            return name, today
    return None, today


def main():
    slot = sys.argv[1] if len(sys.argv) > 1 else ""
    if slot == "due":
        slot, today = due_slot(load_state())
        if not slot:
            print("Nothing due right now.")
            return
        print(f"Due now: {slot}")
    if slot not in ("otd", "new", "pick", "dyk"):
        raise SystemExit("usage: social.py otd|new|pick|dyk|due [--live]")
    token = os.environ.get("FB_PAGE_TOKEN", "").strip()
    live = "--live" in sys.argv and bool(token)
    st = load_state()
    used = set(st.get(slot, []))
    d, info = {"otd": pick_otd, "new": pick_new, "pick": pick_pick, "dyk": pick_dyk}[slot](used)
    link = link_for(d)
    about = clip(d.get("overview"), 280)
    body = info["text"] + (f"\n\n{about}" if about and slot != "dyk" else "")
    caption = f"{body}\n\n👉 {link}\n\n{info['tag']} {S['tags']}"
    ig_caption = f"{body}\n\n🔗 More on {S['host']} (link in bio)\n\n{info['tag']} {S['tags']}"
    post, story = render(d, info, 1080, 1350), render(d, info, 1080, 1920)
    os.makedirs(OUT, exist_ok=True)
    post.save(os.path.join(OUT, f"{SITE_ID}-{slot}-post.jpg"), quality=92)
    story.save(os.path.join(OUT, f"{SITE_ID}-{slot}-story.jpg"), quality=92)
    open(os.path.join(OUT, f"{SITE_ID}-{slot}-caption.txt"), "w", encoding="utf8").write(caption + "\n\n---- Instagram ----\n" + ig_caption)
    print(f"[{slot}] {title_of(d)} ({date_of(d)[:4]}) -> {link}")
    if not live:
        print("Preview only (not live). Pictures and caption are in social-out/")
        return
    for line in publish(token, post, story, caption, ig_caption):
        print("Posted:", line)
    st.setdefault(slot, []).append(d["id"])
    from zoneinfo import ZoneInfo
    st.setdefault("done", {})[slot] = dt.datetime.now(ZoneInfo("Europe/Athens")).strftime("%Y-%m-%d")
    save_state(st)


if __name__ == "__main__":
    main()
