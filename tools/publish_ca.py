"""Manage Todozzy's public address. Only the runtime branch is updated."""
import argparse
import base64
import datetime
import json
import subprocess
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = "cianmanrun/Todozzy"
ENDPOINT = f"repos/{REPO}/contents/mint.json"
TOPIC = "https://ntfy.sh/todozzy-962605c5c55344330ee8537884a5"


def address(value):
    alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
    if not 32 <= len(value) <= 44 or not all(c in alphabet for c in value):
        raise argparse.ArgumentTypeError("Expected a Solana mint address")
    n = 0
    for c in value:
        n = 58 * n + alphabet.index(c)
    if (n.bit_length() + 7) // 8 + len(value) - len(value.lstrip("1")) != 32 or not n:
        raise argparse.ArgumentTypeError("Expected 32 decoded bytes and a nonzero address")
    return value


def run(*args, data=None):
    return subprocess.check_output(args, input=data, cwd=ROOT, timeout=30).decode().strip()


def github(*args, data=None):
    return json.loads(run("gh", "api", *args, data=data))


def content(data):
    return json.loads(base64.b64decode(data["content"]))


def body(ca, previous=0):
    version = max(time.time_ns() // 1_000_000, previous + 1)
    return {"ca": ca, "revision": version, "publishedAt": datetime.datetime.now(datetime.timezone.utc).isoformat()}


def initialize(config):
    remote = run("git", "remote", "get-url", "origin").removesuffix(".git")
    if remote not in ("https://github.com/" + REPO, "git@github.com:" + REPO):
        raise SystemExit("Unexpected origin")
    if run("git", "ls-remote", "--heads", "origin", "refs/heads/runtime"):
        raise SystemExit("Already initialized")
    data = (json.dumps(config) + "\n").encode()
    blob = run("git", "hash-object", "-w", "--stdin", data=data)
    tree = run("git", "mktree", data=f"100644 blob {blob}\tmint.json\n".encode())
    sha = run("git", "commit-tree", tree, "-m", "Initialize Todozzy address as unannounced")
    run("git", "push", "origin", sha + ":refs/heads/runtime")
    return sha


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    for action in ("init", "show", "clear", "ping"):
        commands.add_parser(action)
    commands.add_parser("set").add_argument("mint", type=address)
    args = parser.parse_args()
    ca = getattr(args, "mint", None)
    if args.action == "init":
        config = body(None)
        sha = initialize(config)
    else:
        file = github(ENDPOINT + "?ref=runtime")
        previous = content(file)
        if args.action == "show":
            print(json.dumps(previous))
            return
        if args.action == "ping":
            ca = previous["ca"]
        config = body(ca, previous["revision"])
        data = {"message": "Refresh Todozzy address" if ca else "Keep official address unannounced",
                "content": base64.b64encode((json.dumps(config) + "\n").encode()).decode(),
                "branch": "runtime", "sha": file["sha"]}
        result = github("-X", "PUT", ENDPOINT, "--input", "-", data=json.dumps(data).encode())
        sha = result["commit"]["sha"]
    start = time.monotonic()
    print("Published", sha, json.dumps(config), time.time(), flush=True)
    # Notification is untrusted. No address or credential goes to the signal service.
    try:
        req = urllib.request.Request(TOPIC, data=str(config["revision"]).encode(),
                                     headers={"Content-Type": "text/plain", "Cache": "no"})
        with urllib.request.urlopen(req, timeout=5) as response:
            print("Signal:", response.status, flush=True)
    except OSError:
        print("Signal unavailable; browsers will reconcile periodically.", flush=True)
    for delay in (0, 1, 2, 4):
        time.sleep(delay)
        try:
            req = urllib.request.Request(f"https://api.github.com/{ENDPOINT}?ref=runtime&t={time.time_ns()}")
            with urllib.request.urlopen(req, timeout=5) as r:
                if content(json.load(r)) == config:
                    print("Public read-back OK after %.2fs" % (time.monotonic() - start))
                    return
        except (OSError, ValueError):
            pass
    raise SystemExit("Published, but could not confirm latest public value. Inspect runtime before retrying.")


if __name__ == "__main__":
    main()
