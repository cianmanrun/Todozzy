"""Cache public GitHub social cards for repositories without local demo media."""
from pathlib import Path
import json
import concurrent.futures
from urllib.request import Request, urlopen

def cache(name):
    dest = Path('repo-media/cards', name.replace('/', '--') + '.png')
    if dest.is_file():return
    req=Request('https://opengraph.githubassets.com/1/'+name, headers={'User-Agent':'Todozzy preview cache'})
    try:
        with urlopen(req,timeout=14) as r:
            data=r.read(4000000)
            if data.startswith(b'\x89PNG\r\n\x1a\n'):
                dest.write_bytes(data)
            else:print('Skipping non-PNG',name)
    except Exception as err:
        print('No card',name,err)

if __name__=='__main__':
    Path('repo-media/cards').mkdir(exist_ok=True)
    projects=json.loads(Path('data/catalog.json').read_text(encoding='utf8'))['projects']
    approved=json.loads(Path('data/requests.json').read_text(encoding='utf8'))
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        list(pool.map(cache,[r['name'] for r in projects+[entry['repo'] for entry in approved]]))
    print('Saved',len(list(Path('repo-media/cards').glob('*.png'))),'GitHub cards.')
