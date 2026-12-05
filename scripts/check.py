"""Opens the changed project in a real browser, checks it and takes screenshots. Read-only: it never publishes."""
import functools
import http.server
import json
import re
import subprocess
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "shots"
OUT.mkdir(exist_ok=True)


def main():
    errors = []
    changed = subprocess.run(["git", "diff", "--name-only", "origin/main...HEAD"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split("\n")
    changed = [c for c in changed if c]
    slugs = {c.split("/")[1] for c in changed if re.match(r"projects/[a-z0-9-]+/.", c)}
    outside = [c for c in changed if not re.match(r"projects/[a-z0-9-]+/.", c)]
    if outside:
        errors.append("Files outside projects/ were changed: " + ", ".join(outside[:5]))
    if len(slugs) != 1:
        errors.append(f"Expected exactly one project, found: {sorted(slugs)}")
    res = {"slug": min(slugs) if slugs else "", "title": "", "tagline": "", "errors": errors}
    if slugs:
        d = ROOT / "projects" / res["slug"]
        for f in ("index.html", "README.md", "project.json", "logic.js", "logic.test.js"):
            if not (d / f).is_file():
                errors.append(f"{f} is missing")
        if (d / "logic.test.js").is_file():
            run_tests(d, errors)
        try:
            meta = json.loads((d / "project.json").read_text(encoding="utf-8"))
            res["title"], res["tagline"] = str(meta["title"])[:80], str(meta["tagline"])[:200]
        except Exception as e:
            errors.append(f"project.json: {type(e).__name__}")
        if (d / "index.html").is_file():
            browse(res["slug"], errors)
    (OUT / "result.json").write_text(json.dumps(res), encoding="utf-8")
    print(json.dumps(res, indent=1))


def run_tests(d, errors):
    """The project's own tests must pass before anyone is asked to approve it."""
    try:
        r = subprocess.run(["node", "logic.test.js"], cwd=d, capture_output=True, text=True, timeout=120)
    except FileNotFoundError:
        errors.append("Node.js is not installed, so the tests could not run")
        return
    except subprocess.TimeoutExpired:
        errors.append("logic.test.js did not finish within 2 minutes")
        return
    if r.returncode:
        last = (r.stderr.strip() or r.stdout.strip()).splitlines()[-3:]
        errors.append("logic.test.js failed: " + " / ".join(last)[:300])


def browse(slug, errors):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "projects")))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_port}/{slug}/"
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for name, w, h in (("desktop", 1280, 800), ("phone", 390, 844)):
            p = b.new_page(viewport={"width": w, "height": h})
            p.on("pageerror", lambda e: errors.append(f"{name}: page error: {str(e)[:150]}"))
            p.on("console", lambda m: errors.append(f"{name}: console error: {m.text[:150]}") if m.type == "error" and "favicon" not in m.location.get("url", "") else None)
            p.goto(url, wait_until="networkidle", timeout=60000)
            demo = p.locator("[data-demo]")  # every project has a button that loads its demo data
            if demo.count():
                demo.first.click()
                p.wait_for_timeout(1500)
            elif name == "desktop":
                errors.append("No [data-demo] button to load the demo data")
            if len(p.inner_text("body").strip()) < 200:
                errors.append(f"{name}: the page is almost empty")
            if p.evaluate("document.documentElement.scrollWidth - innerWidth") > 2:
                errors.append(f"{name}: the page scrolls sideways")
            p.screenshot(path=str(OUT / f"{name}.png"), full_page=name == "desktop")
            p.close()
        b.close()
    srv.shutdown()


if __name__ == "__main__":
    main()
