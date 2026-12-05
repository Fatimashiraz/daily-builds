"""Copies every approved project to _site/ and writes the gallery page."""
import html
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
site = ROOT / "_site"
shutil.rmtree(site, ignore_errors=True)
site.mkdir()
cards = []
for d in sorted((ROOT / "projects").glob("*/")):
    if not (d / "project.json").is_file():
        continue
    shutil.copytree(d, site / d.name)
    m = json.loads((d / "project.json").read_text(encoding="utf-8"))
    e = {k: html.escape(str(m.get(k, ""))) for k in ("title", "tagline", "skill")}
    cards.append(f'<a class="c" href="{d.name}/"><small>{e["skill"]}</small><h2>{e["title"]}</h2><p>{e["tagline"]}</p></a>')
(site / "index.html").write_text(f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Daily Builds by Fatima Shiraz</title><style>
:root{{--bg:#f6f7f4;--ink:#17231c;--mute:#5a6a60;--card:#fff;--line:#dfe5de;--accent:#166534}}
@media(prefers-color-scheme:dark){{:root{{--bg:#111713;--ink:#e8efe9;--mute:#9aaba0;--card:#19211c;--line:#2b362f;--accent:#7ddc9c}}}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif}}main{{max-width:960px;margin:auto;padding:48px 16px}}
h1{{margin:0 0 8px;font-size:34px}}.g{{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px;margin-top:32px}}
.c{{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:20px;color:inherit;text-decoration:none}}.c:hover,.c:focus-visible{{border-color:var(--accent)}}
.c h2{{font-size:19px;margin:6px 0}}.c p,header p{{margin:0;color:var(--mute)}}small,footer a{{color:var(--accent)}}footer{{margin-top:40px;color:var(--mute)}}</style>
<main><header><h1>Daily Builds</h1><p>Small tools for everyday problems of small businesses in Malaysia. They run in your browser, your data stays on your device, and all demo data is fictional.</p></header>
<div class="g">{''.join(cards) or '<p>The first project is on its way.</p>'}</div>
<footer>Built by Fatima Shiraz. <a href="https://github.com/FatimaShiraz05">GitHub</a> · <a href="https://www.linkedin.com/in/fatima-shiraz-703632300/">LinkedIn</a></footer></main></html>""", encoding="utf-8")
print(len(cards), "projects")
