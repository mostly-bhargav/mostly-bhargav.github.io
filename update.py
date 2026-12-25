#!/usr/bin/env python3
"""Refresh the website's data.

  python3 update.py          # add new YouTube uploads + list files in docs/
  python3 update.py --docs   # only re-list docs/ (no internet needed)
  python3 update.py --videos # only new uploads (what the daily GitHub job runs)

Videos: keeps videos.json, adds any new uploads from the channel's RSS feed
(the 15 latest), tells Shorts from long videos, and sorts each into a topic.
Deleted and private videos move to the "hidden" list (ids only, no titles), so
visitors never see them. A video that is public again comes back by itself.
Docs: every file dropped into docs/ becomes a download on the site. Titles
and one-line descriptions live in docs-info.json (filled in for new files).
"""
import json, re, sys, os, datetime, urllib.request, urllib.error, xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CHANNEL_ID = "UCErIMFVBqP6UefVZYmPnFPA"  # The Salted Sugar

TOPICS = [  # first match wins; checked against the title + its non-generic hashtags
    ("jobs", "Jobs & career", r"\bjobs?\b|interview|office|dependant|career|english speaking|corporate"),
    ("visa", "Visas & ILR", r"\bilr\b|visa|settlement|immigration|\bihs\b|english requirement"),
    ("creator", "YouTube & AI", r"youtub|monetiz|claude|\bai\b|setting|thumbnail|subscriber|watch hours|\bgta|audio|views|s[ao]u?rav joshi|raj shamani|skills"),
    ("money", "Money & UK life", r"sav(e|ing)|£|₹|kharcha|cost|bank|hustle|hous|licen[cs]e|sabzi|price|financ|\buk\b|uklife|london|scotland|heatwave|student"),
    ("fun", "Fun & more", r"."),
]
OVERRIDES = [("fun", r"samay|raina"), ("money", r"hustle")]  # checked before TOPICS
GENERIC_TAGS = {"studentvisa", "indianyoutuber", "newyoutuber", "shorts", "short", "youtubeshorts", "shortsfeed", "ytshorts", "trending", "viral",
                "viralnow", "hottrending", "fyp", "youtubetips", "reelschallenge", "motivation", "life"}

EMOJI = re.compile("[\U0001F000-\U0001FAFF☀-➿️‍\U0001F1E6-\U0001F1FF]")


def clean(title):
    t = re.sub(r"#\S*", "", title)
    t = EMOJI.sub("", t)
    t = re.sub(r"^\s*Title:\s*", "", t)
    t = re.sub(r"\s+([!?.,:])", r"\1", t)
    t = re.sub(r"\s{2,}", " ", t).strip(" |-–—.")
    return t


def topic(title):
    tags = [w.lower() for w in re.findall(r"#(\w+)", title) if w.lower() not in GENERIC_TAGS]
    text = (clean(title) + " " + " ".join(tags)).lower()
    for key, pat in OVERRIDES + [(k, p) for k, _, p in TOPICS]:
        if re.search(pat, text):
            return key


def is_short(vid, title=""):
    """YouTube keeps a Short on /shorts/ID and sends a long video to /watch."""
    req = urllib.request.Request(f"https://www.youtube.com/shorts/{vid}", method="HEAD",
                                 headers={"User-Agent": "Mozilla/5.0"})
    try:
        url = urllib.request.urlopen(req, timeout=15).url
        if "/watch" in url:
            return False
        if f"/shorts/{vid}" in url:
            return True
    except Exception:
        pass
    return "#short" in title.lower()  # no clear answer: fall back to the title


def load_videos():
    path = ROOT / "videos.json"
    if path.exists():
        return json.loads(path.read_text())["videos"]
    seed = json.loads((ROOT / "seed-videos.json").read_text())
    vids = [{"id": i, "raw": t, "type": "long", "length": d} for i, t, d in seed["long"]]
    vids += [{"id": i, "raw": t, "type": "short"} for i, t in seed["short"]]
    return vids


def add_new_uploads(vids, skip=frozenset()):
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}"
    try:
        xml = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=20).read()
    except Exception as e:
        print("Could not reach YouTube, kept the current video list:", e)
        return [], vids
    ns = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
    known = {v["id"] for v in vids} | skip
    new = []
    for e in ET.fromstring(xml).findall("a:entry", ns):
        vid = e.find("yt:videoId", ns).text
        if vid in known:
            continue
        new.append({"id": vid, "raw": e.find("a:title", ns).text, "type": "short" if is_short(vid, e.find("a:title", ns).text) else "long",
                    "published": e.find("a:published", ns).text[:10]})
    for v in new:
        print(f"  new {v['type']}: {clean(v['raw'])}")
    return new, new + vids  # RSS is newest first, so new uploads go to the top


def status(vid):
    """(True, title) if anyone can watch it, (False, None) if deleted or private, (None, None) if unsure."""
    url = f"https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v={vid}"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=15) as r:
            return True, json.load(r).get("title")
    except urllib.error.HTTPError as e:
        return (False, None) if e.code in (401, 403, 404) else (None, None)
    except Exception:
        return None, None


def split_hidden(vids, hidden):
    """Return (videos people can watch, hidden ones), keeping things as they are when YouTube gives no clear answer."""
    with ThreadPoolExecutor(6) as pool:
        now = list(pool.map(lambda v: status(v["id"]), vids))
        was = list(pool.map(lambda v: status(v["id"]), hidden))
    gone = [v for v, (ok, _) in zip(vids, now) if ok is False]
    if len(gone) > max(5, len(vids) * .5):  # YouTube is probably blocking us, not half the channel
        print(f"  {len(gone)} of {len(vids)} videos look gone at once, so nothing was hidden. Check by hand.")
        gone = []
    ids = {v["id"] for v in gone}
    back = [{**v, "raw": t} for v, (ok, t) in zip(hidden, was) if ok and t]
    back_ids = {v["id"] for v in back}
    for v in gone:
        print("  hidden (deleted or private):", v["id"])
    for v in back:
        print("  public again:", v["raw"])
    keep = [v for v in vids if v["id"] not in ids] + back
    off = [v for v in hidden if v["id"] not in back_ids] + [{k: x for k, x in v.items() if k not in ("raw", "title")} for v in gone]
    return keep, off


def build_docs():
    info_path = ROOT / "docs-info.json"
    info = json.loads(info_path.read_text()) if info_path.exists() else {}
    docs = []
    for f in sorted((ROOT / "docs").iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
        if f.name.startswith(".") or f.is_dir():
            continue
        meta = info.setdefault(f.name, {
            "title": (lambda t: t[:1].upper() + t[1:])(re.sub(r"[-_]+", " ", f.stem).strip()),
            "description": "",
        })
        st = f.stat()
        docs.append({"file": f"docs/{f.name}", "title": meta["title"], "description": meta["description"], "image": meta.get("image", ""),
                     "type": f.suffix.lstrip(".").upper() or "FILE", "size": st.st_size,
                     "added": datetime.date.fromtimestamp(st.st_mtime).isoformat()})
    info = {k: v for k, v in info.items() if (ROOT / "docs" / k).exists()}
    info_path.write_text(json.dumps(info, indent=2, ensure_ascii=False) + "\n")
    (ROOT / "docs.json").write_text(json.dumps({"docs": docs}, indent=2, ensure_ascii=False) + "\n")
    print(f"docs.json: {len(docs)} file(s)")


def main():
    if "--docs" not in sys.argv:
        old = json.loads((ROOT / "videos.json").read_text()) if (ROOT / "videos.json").exists() else {}
        hidden = old.get("hidden", [])
        new, vids = add_new_uploads(load_videos(), {v["id"] for v in hidden})
        vids, hidden = split_hidden(vids, hidden)
        for v in vids:
            v["title"] = clean(v["raw"])
            v.setdefault("topic", topic(v["raw"]))
        out = {"channel": "https://www.youtube.com/@the_saltedsugar",
               "topics": [{"key": k, "label": l} for k, l, _ in TOPICS],
               "updated": datetime.date.today().isoformat() if new or not old else old.get("updated"), "videos": vids, "hidden": hidden}
        (ROOT / "videos.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
        counts = {}
        for v in vids:
            counts[v["topic"]] = counts.get(v["topic"], 0) + 1
        print(f"videos.json: {len(vids)} videos", counts)
    if "--videos" not in sys.argv:
        build_docs()


if __name__ == "__main__":
    main()
