"""Handles the owner's reply on a pull request. Only the exact version shown in the checked preview can go live."""
import json
import os
import re
import subprocess
import time
import urllib.parse
import urllib.request

REPO, OWNER = os.environ["REPO"], os.environ["OWNER"]
AUTO = os.environ.get("AUTO") == "1"  # publish straight after the checks pass (owner's choice, 8 Dec 2026)
NUM = os.environ.get("NUM", "")
first = next((l.strip().lower() for l in os.environ["COMMENT"].splitlines() if l.strip()), "")
first = re.sub(r"[^\w ]", "", first).strip()


def gh(*a):
    return subprocess.run(["gh", *a], check=True, capture_output=True, text=True).stdout.strip()


def say(text):
    gh("pr", "comment", NUM, "-R", REPO, "--body", f"@{OWNER} {text}")


def linkedin_draft(slug, url):
    """A post draft and a link that opens LinkedIn with the text filled in. The owner still presses Post."""
    try:
        p = json.loads(gh("api", "-H", "Accept: application/vnd.github.raw", f"repos/{REPO}/contents/projects/{slug}/project.json?ref=main"))
        title, tagline = re.sub(r"[\r\n]", " ", p["title"]).strip(), re.sub(r"[\r\n]", " ", p["tagline"]).strip()
    except Exception:
        return ""
    text = (f"New small tool: {title}\n\n{tagline}\n\nIt runs in the browser, nothing is uploaded, and the demo uses fictional data. "
            f"Try it: {url}\n\n#Automation #SmallBusiness #Malaysia")
    share = "https://www.linkedin.com/feed/?shareActive=true&text=" + urllib.parse.quote(text)
    return ("**LinkedIn post draft** (nothing is posted for you):\n\n```\n" + text + "\n```\n\n"
            f"To post it: open this link on your phone or laptop, check the text, then press Post on LinkedIn: {share}")


if AUTO:
    found = json.loads(gh("pr", "list", "-R", REPO, "--head", os.environ["BRANCH"], "--state", "open", "--json", "number"))
    if not found:
        raise SystemExit("No open pull request for this branch")
    NUM = str(found[0]["number"])
pr = json.loads(gh("pr", "view", NUM, "-R", REPO, "--json", "headRefOid,state,files,headRefName,isCrossRepository"))
if pr["state"] != "OPEN" or pr["isCrossRepository"]:
    raise SystemExit("Not an open pull request from this repository")
if first in {"approve", "approved", "haan", "han", "yes", "publish", "live karo"}:
    comments = json.loads(gh("api", "--paginate", f"repos/{REPO}/issues/{NUM}/comments?per_page=100"))
    shown = {m for c in comments if c["user"]["login"] == "github-actions[bot]" for m in re.findall(r"preview-ok sha=([0-9a-f]{40})", c["body"])}
    files = [f["path"] for f in pr["files"]]
    slugs = {m[1] for f in files if (m := re.match(r"projects/([a-z0-9-]+)/.", f))}
    if pr["headRefOid"] not in shown:
        if AUTO:
            raise SystemExit("Checks did not pass for this version: not published")
        say("I can't publish this: the latest version has not passed the checks yet. Please wait for the next preview email.")
    elif len(slugs) != 1 or not all(f.startswith("projects/") for f in files):
        say("I can't publish this: it changes files outside one project folder. Please look at it on GitHub.")
    else:
        slug = slugs.pop()
        gh("pr", "merge", NUM, "-R", REPO, "--squash", "--match-head-commit", pr["headRefOid"])
        gh("api", "-X", "DELETE", f"repos/{REPO}/git/refs/heads/{pr['headRefName']}")
        gh("workflow", "run", "pages.yml", "-R", REPO)
        url = f"https://{OWNER.lower()}.github.io/{REPO.split('/')[1]}/{slug}/"
        for _ in range(30):
            time.sleep(10)
            try:
                if urllib.request.urlopen(url, timeout=15).status == 200:
                    say(f"🎉 Live now: {url}\n\nCode: https://github.com/{REPO}/tree/main/projects/{slug}\n\n{linkedin_draft(slug, url)}")
                    break
            except Exception:
                pass
        else:
            say(f"Approved and merged, but the live page did not open within 5 minutes. Check {url} in a while, or the Actions tab.")
elif first in {"reject", "rejected", "nahi", "no", "close"}:
    gh("pr", "close", NUM, "-R", REPO, "--comment", "Closed, nothing was published.")
else:
    say("Noted. The next daily build will make this change and send a new preview. Nothing is live yet.")
