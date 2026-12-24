"""Refresh listed projects without losing routes on partial API failures."""
from pathlib import Path
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from catalog import gather, fetch
import json

def load(name):
    return json.loads(Path('data/'+name+'.json').read_text(encoding='utf8'))

def store(name, payload):
    Path('data/'+name+'.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')

def refresh(old):
    name=old['name']
    item=gather((name,old['group']),allow_empty=True)
    if not item or item['name']!=name or item['owner']!=old['owner']:
        return None
    if not item['issues']:
        # A busy project can have only PRs on page one. Query issues directly.
        try:
            results=fetch(name+'/issues?state=open&sort=created&direction=desc&per_page=100')
            item['issues']=[dict(num=i['number'],title=i['title'],updated=i['updated_at'],comments=i['comments'],labels=[v['name'] for v in i['labels']][:5]) for i in results if not i.get('pull_request') and not i['locked']][:8]
        except ValueError:
            return None
        if not item['issues']:return None
    return item

if __name__=='__main__':
    catalog=load('catalog')
    old=catalog['projects']
    with ThreadPoolExecutor(3) as pool:
        updated=list(pool.map(refresh,old))
    if sum(v is None for v in updated)>len(old)//4:
        raise SystemExit('Too many missing responses. Retaining published directory.')
    if sum(len(p['prs']) for p in updated if p)<5:
        raise SystemExit('Incomplete GitHub pull request response.')
    catalog['projects']=[new if new else dict(prev,retainedAt=prev.get('retainedAt',catalog['checked'])) for new,prev in zip(updated,old)]
    catalog['checked']=datetime.now(timezone.utc).isoformat()
    store('catalog',catalog)