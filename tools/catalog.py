"""Refresh public GitHub records with the authenticated gh CLI. Run from repo root."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
import subprocess, json, re

GROUPS = {
    "Wallets": "zingolabs/zingo-pc zcash/zcash-android-wallet-sdk zcash/zcash-swift-wallet-sdk hhanh00/zwallet zcash/librustzcash zingolabs/zingolib ZcashFoundation/frost-tools zingolabs/zexcavator",
    "Infrastructure": "ZcashFoundation/zebra zcash/lightwalletd zingolabs/zaino ZcashFoundation/zeeder ShieldedLabs/crosslink_monolith zcash/zcash-devtool zcash/zcash-test-vectors",
    "Research": "zcash/zcash_spec zcash/orchard zcash/halo2 zcash/pasta_curves zcash/sapling-crypto zcash/incrementalmerkletree zcash/zcash_note_encryption zcash/sinsemilla ZcashFoundation/frost",
    "Tools": "ZcashFoundation/zcash-grant-system zcash/zcash-docs ZecHub/zechub zcash/zips zcash/zcash_script zcash/lightwallet-protocol"
}
def fetch(path):
    out = subprocess.run(['gh','api','repos/'+path],capture_output=True,timeout=30)
    if out.returncode:
        raise ValueError(str(out.stderr[:90]))
    return json.loads(out.stdout)
def gather(pair,allow_empty=False):
    name, group = pair
    try:
        repo = fetch(name)
        if repo.get("disabled") or repo['archived'] or repo['fork'] or repo['private'] or repo['size']==0: return
        name=repo['full_name']
        records=fetch(name+'/issues?per_page=50&state=open&sort=updated&direction=desc')
        issues=[dict(num=r['number'],title=r['title'],updated=r['updated_at'],comments=r['comments'],labels=[l['name'] for l in r['labels']][:5]) for r in records if 'pull_request' not in r and not r['locked'] and not r.get('draft')][:8]
        if not issues and not allow_empty:return
        prs=[dict(num=r['number'],title=r['title'],updated=r['updated_at']) for r in fetch(name+'/pulls?state=open&sort=updated&direction=desc&per_page=5')]
        print(name,len(issues),flush=True)
        return dict(name=name,group=group,owner=repo['owner']['id'],desc=repo['description'] or '',stars=repo['stargazers_count'],forks=repo['forks_count'],lang=repo['language'],license=(repo['license'] or {}).get('spdx_id'),updated=repo['pushed_at'],issues=issues,prs=prs)
    except Exception as e:print(name,str(e)[:100],flush=True)
if __name__=='__main__':
    names={}
    for group,items in GROUPS.items():
        for name in items.split():names.setdefault(name,group)
    with ThreadPoolExecutor(5) as workers:
        rows=[r for r in workers.map(gather,names.items()) if r]
    projects=list({r['name']:r for r in rows}.values())
    if len(projects)<12:raise SystemExit('Incomplete response. Retaining previous snapshot.')
    Path('data/catalog.json').write_text(json.dumps({'checked':datetime.now(timezone.utc).isoformat(),'projects':projects},indent=2,ensure_ascii=False)+'\n',encoding='utf8')
