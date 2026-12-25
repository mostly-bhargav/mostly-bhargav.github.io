# The Salted Sugar website

Everything for the site lives in this folder.

| File / folder | What it is |
|---|---|
| `index.html` | The page itself. Guides, calls and prices are in the `GOODS` list near the bottom |
| `film.js` | The 3D sugar cube, built from `3d/film.js` with `3d/build.sh` |
| `videos.json` | Every YouTube video and its topic (made by `update.py`) |
| `docs/` | **Drop your documents here.** Each file becomes a download button |
| `docs-info.json` | Title + one-line description for each document (edit freely) |
| `img/` | Banner, logo, favicon |
| `update.py` | Refreshes the video list and the downloads list |

## Add a document
1. Put the file (PDF, Excel, Word, image…) in `docs/`.
2. Run `python3 update.py --docs`.
3. Optional: change its title/description in `docs-info.json`, run step 2 again.
4. Publish the site again.

Or just tell Claude: "add <file> to my website".

## New YouTube video uploaded
Run `python3 update.py`. It picks up the 15 latest uploads from YouTube,
sorts each into a topic, and adds them to the top. Then publish again.

## Preview on this Mac
`python3 -m http.server 8765` in this folder, then open http://localhost:8765

## New videos are added automatically

GitHub runs `update.py --videos` every morning (`.github/workflows/update-videos.yml`).
A new upload shows on the site within a day. For an update right now: GitHub →
repo → Actions → "Add new YouTube uploads" → Run workflow.
It also hides videos you delete or make private, and shows them again if they go public. Documents in `docs/`
are still added by hand with `python3 update.py --docs`.
