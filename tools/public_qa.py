"""Optional authenticated QA reads. The browser never receives the gh credential."""
import json
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

def public_reads(page):
    if '--gh' not in sys.argv:
        return
    catalog=json.loads(Path('data/catalog.json').read_text(encoding='utf8'))
    names={p['name'] for p in catalog['projects']}|{'cianmanrun/Todozzy','zcash/zcash','ZcashFoundation/zinder'}

    def handle(route):
        url=urlparse(route.request.url)
        path=url.path.lstrip('/')
        parts=path.split('/')
        if (route.request.method!='GET' or url.netloc!='api.github.com' or
            not re.fullmatch(r'[A-Za-z0-9_./-]+',path) or '..' in path or
            not re.fullmatch(r'[a-z0-9_=&-]*',url.query)):
            route.abort()
            return
        if path not in ('users/adam3us','users/example','users/cianmanrun'):
            if (parts[0]!='repos' or '/'.join(parts[1:3]) not in names or
                not re.fullmatch(r'(|issues(/\d+)?|contributors|pulls/\d+(/files)?|commits(/[0-9a-f]{40}/check-runs)?|contents/README.md)','/'.join(parts[3:]))):
                route.abort()
                return
        result=subprocess.run(['gh','api','--method','GET',path+('?' + url.query if url.query else '')],capture_output=True,timeout=12)
        if result.returncode:
            route.fulfill(status=502,body='{}')
            return
        obj=json.loads(result.stdout)
        if isinstance(obj,dict) and obj.get('private'):
            route.abort()
            return
        if path.startswith('users/'):
            obj={k:obj[k] for k in ('login','id','type')}
        route.fulfill(status=200,content_type='application/json',body=json.dumps(obj),headers={'access-control-allow-origin':'*'})
    page.route('https://api.github.com/**',handle)
