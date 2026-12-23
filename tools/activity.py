"""Save the latest public GitHub commits for each listed project."""
from catalog import fetch
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
catalog=json.loads(Path("data/catalog.json").read_text(encoding="utf8"))
def recent(p):
    try:
        rows=fetch(p["name"]+"/commits?per_page=8")
        return p["name"],[dict(sha=r["sha"],title=r["commit"]["message"].splitlines()[0][:140],date=r["commit"]["committer"]["date"]) for r in rows]
    except Exception:
        print("No snapshot",p["name"])
        return p["name"],[]
with ThreadPoolExecutor(4) as pool:
    commits=dict(pool.map(recent,catalog["projects"]))
if not any(commits.values()):raise SystemExit('No activity data')
print(sum(map(len,commits.values())),'commits')
Path("data/activity.json").write_text(json.dumps({"checked":datetime.now(timezone.utc).isoformat(),"repos":commits},indent=2,ensure_ascii=False)+'\n',encoding="utf8",newline='\n')
