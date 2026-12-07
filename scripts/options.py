"""Runs when the builder pushes a claude/options-YYYY-MM-DD branch: opens an issue with the 3 options and tags the owner (GitHub emails them)."""
import json
import os
import re
import subprocess

REPO, OWNER, BRANCH = (os.environ[k] for k in ("REPO", "OWNER", "BRANCH"))


def run(*a):
    return subprocess.run(a, check=True, capture_output=True, text=True).stdout.strip()


def plain(t):
    return re.sub(r"[<>`@\[\]!\r\n|]", " ", str(t)).strip()


m = re.fullmatch(r"claude/options-(\d{4}-\d{2}-\d{2})", BRANCH)
if not m:
    raise SystemExit(f"Not an options branch: {BRANCH}")
date = m[1]
data = json.loads(open(f"data/options/{date}.json", encoding="utf-8").read())
opts = data["options"]
if not 1 <= len(opts) <= 3:
    raise SystemExit("The options file must have 1 to 3 options")
for o in opts:
    if not re.fullmatch(r"[a-z0-9-]{3,40}", o["slug"]):
        raise SystemExit(f"Bad slug: {o['slug']!r}")

open_issues = json.loads(run("gh", "issue", "list", "-R", REPO, "--label", "options", "--state", "open", "--json", "number"))
if open_issues:
    raise SystemExit("An options email is already waiting for an answer")

body = [f"@{OWNER} Here are today's project ideas, based on what small businesses in Malaysia need right now.", ""]
for i, o in enumerate(opts, 1):
    body += [f"### {i}. {plain(o['title'])}", f"**Who it helps:** {plain(o['who'])}", f"**What it does:** {plain(o['idea'])}",
             f"**Why now:** {plain(o['why'])}"]
    srcs = [s for s in o.get("sources", []) if re.fullmatch(r"https://[^\s<>()]+", s)][:3]
    if srcs:
        body += ["Sources: " + ", ".join(srcs)]
    body += [""]
body += ["**Reply to this email with one number** (" + ", ".join(str(i) for i in range(1, len(opts) + 1)) + ").",
         "Reply `none` if you like none of them. Nothing is built until you choose.", "",
         f"<!-- options date={date} -->"]
try:
    run("gh", "label", "create", "options", "-R", REPO, "--color", "0E8A16", "--description", "Project ideas waiting for the owner")
except subprocess.CalledProcessError:
    pass  # label already exists
print(run("gh", "issue", "create", "-R", REPO, "--title", f"Choose the next project ({date})", "--label", "options", "--body", "\n".join(body)))
