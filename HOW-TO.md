# The Salted Sugar website

Everything for the site lives in this folder.

| File / folder | What it is |
|---|---|
| `index.html` | The page itself (design, sections, social links at the top of the script) |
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
