"""Runs from main after the checks: saves the screenshots, opens the pull request and tags the owner (GitHub emails them)."""
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

REPO, OWNER, BRANCH, SHA = (os.environ[k] for k in ("REPO", "OWNER", "BRANCH", "SHA"))
SHOTS = Path("shots")


def run(*a, **k):
    return subprocess.run(a, check=True, capture_output=True, text=True, **k).stdout.strip()


def plain(t):
    return re.sub(r"[<>`@\[\]!\r\n|]", " ", t).strip()


def push_images(slug):
    tmp = Path(tempfile.mkdtemp())
    url = f"https://x-access-token:{os.environ['GH_TOKEN']}@github.com/{REPO}.git"
    if subprocess.run(["git", "clone", "-q", "--depth", "1", "-b", "previews", url, str(tmp)], capture_output=True).returncode:
        run("git", "init", "-q", "-b", "previews", str(tmp))
        run("git", "remote", "add", "origin", url, cwd=tmp)
    folder = tmp / slug / SHA[:8]
    folder.mkdir(parents=True, exist_ok=True)
    links = {}
    for png in SHOTS.glob("*.png"):
        shutil.copy(png, folder)
        links[png.stem] = f"https://raw.githubusercontent.com/{REPO}/previews/{slug}/{SHA[:8]}/{png.name}"
    run("git", "add", "-A", cwd=tmp)
    if run("git", "status", "--porcelain", cwd=tmp):
        run("git", "-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
            "commit", "-q", "-m", f"Screenshots: {slug}", cwd=tmp)
        run("git", "push", "-q", "origin", "previews", cwd=tmp)
    return links


res = json.loads((SHOTS / "result.json").read_text(encoding="utf-8"))
slug = res["slug"] if re.fullmatch(r"[a-z0-9-]+", res["slug"]) else "unknown"
title = plain(res["title"]) or slug
links = push_images(slug)
found = json.loads(run("gh", "pr", "list", "-R", REPO, "--head", BRANCH, "--state", "open", "--json", "number"))
if found:
    num = str(found[0]["number"])
else:
    num = run("gh", "pr", "create", "-R", REPO, "--head", BRANCH, "--base", "main", "--title", f"New project: {title}",
              "--body", f"{plain(res['tagline'])}\n\nOpened automatically. Nothing goes live until the owner approves.").rsplit("/", 1)[1]
ok = not res["errors"]
body = [f"@{OWNER} **{title}**: {plain(res['tagline'])}", ""]
if ok:
    body += ["✅ Browser checks passed (desktop and phone, no errors).", "",
             "**Reply to this email with one word:**", "- `approve` to make it live", "- `reject` to close it",
             "- or write what to change, and the next daily build will do it", "", f"<!-- preview-ok sha={SHA} -->"]
else:
    body += ["❌ **Not ready yet.** The checks found problems, so it cannot be approved:", *[f"- {plain(e)}" for e in res["errors"][:10]]]
body += ["", *[f"**{k.title()}**\n\n<img src=\"{v}\" width=\"{560 if k == 'desktop' else 260}\" alt=\"{k} screenshot\">\n" for k, v in sorted(links.items())],
         f"Code: https://github.com/{REPO}/tree/{BRANCH}/projects/{slug}"]
print(run("gh", "pr", "comment", num, "-R", REPO, "--body", "\n".join(body)))
