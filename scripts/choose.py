"""Handles the owner's reply on an options issue: puts the chosen idea at the top of data/ideas.json on main."""
import base64
import json
import os
import re
import subprocess

REPO, OWNER, NUM = (os.environ[k] for k in ("REPO", "OWNER", "NUM"))
first = next((l.strip().lower() for l in os.environ["COMMENT"].splitlines() if l.strip()), "")
first = re.sub(r"[^\w ]", "", first).strip()


def gh(*a, stdin=None):
    return subprocess.run(["gh", *a], check=True, capture_output=True, text=True, input=stdin).stdout.strip()


def say(text):
    gh("issue", "comment", NUM, "-R", REPO, "--body", f"@{OWNER} {text}")


issue = json.loads(gh("issue", "view", NUM, "-R", REPO, "--json", "body,state,labels"))
if issue["state"] != "OPEN" or "options" not in {l["name"] for l in issue["labels"]}:
    raise SystemExit("Not an open options issue")
date = re.search(r"<!-- options date=(\d{4}-\d{2}-\d{2}) -->", issue["body"])[1]
branch = f"claude/options-{date}"

if first in {"none", "nahi", "no", "reject", "koi nahi"}:
    gh("issue", "close", NUM, "-R", REPO, "--comment", "OK, none chosen. New ideas will come in the next options email.")
    subprocess.run(["gh", "api", "-X", "DELETE", f"repos/{REPO}/git/refs/heads/{branch}"], capture_output=True)
    raise SystemExit(0)

num = re.match(r"(?:option )?(\d)\b", first)
opts = json.loads(gh("api", "-H", "Accept: application/vnd.github.raw", f"repos/{REPO}/contents/data/options/{date}.json?ref={branch}"))["options"]
if not num or not 1 <= int(num[1]) <= len(opts):
    say(f"I did not understand that. Please reply with just a number from 1 to {len(opts)}, or `none`.")
    raise SystemExit(0)

pick = opts[int(num[1]) - 1]
meta = json.loads(gh("api", f"repos/{REPO}/contents/data/ideas.json?ref=main"))
ideas = json.loads(base64.b64decode(meta["content"]))
if any(i["slug"] == pick["slug"] for i in ideas["ideas"]):
    ideas["ideas"] = [i for i in ideas["ideas"] if i["slug"] != pick["slug"]]
ideas["ideas"].insert(0, {"slug": pick["slug"], "skill": pick.get("skill", "Workflow automation"), "idea": pick["idea"], "chosen": date})
new = base64.b64encode((json.dumps(ideas, ensure_ascii=False, indent=1) + "\n").encode()).decode()
payload = json.dumps({"message": f"Owner chose: {pick['slug']}", "content": new, "sha": meta["sha"], "branch": "main"})
gh("api", "-X", "PUT", f"repos/{REPO}/contents/data/ideas.json", "--input", "-", stdin=payload)
subprocess.run(["gh", "api", "-X", "DELETE", f"repos/{REPO}/git/refs/heads/{branch}"], capture_output=True)
gh("issue", "close", NUM, "-R", REPO, "--comment",
   f"Got it: **{pick['title']}**. The next build run (within about an hour) will make it. Once its checks pass it goes live on GitHub by itself, and you get an email with the link.")
