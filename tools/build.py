"""Build Pages entry points. Run at repository root after refreshing the catalog."""
from pathlib import Path
from html import escape
import json
P=Path
catalog=json.loads(P('data/catalog.json').read_text(encoding='utf8'))
requests=json.loads(P('data/requests.json').read_text(encoding='utf8'))
names={p['name'].lower() for p in catalog['projects']}
for item in requests:
    name=item['repo']['name'].lower()
    if name not in names:
        catalog['projects'].append(item['repo'])
        names.add(name)
pages={'':'Open-source funding for Zcash','explore':'Explore projects','launch':'Launch a coin','scope':'Coins','launches':'Launch history','trending':'Trending','claim':'Creator claims','outreach':'Developer emails','rooms':'Project rooms','agents':'Agents','agents/automatic':'Issue watch','agents/research':'Research workspace','docs':'Documentation','how-it-works':'How it works','developers':'Developer portal','proposals':'Zcash proposals','requests':'Developer requests','work':'Work tracker','workbench':'AI workbench','showcase':'GitHub showcase'}
for r in catalog['projects']:
 pages['project/'+r['name']]=r['name']
for route,title in pages.items():
 folder=P(route)
 folder.mkdir(parents=True,exist_ok=True)
 root='../'*len(folder.parts) or './'
 pr=route if not route.startswith('project/') else 'project'
 (folder/'index.html').write_text(f'''<!doctype html>
<html lang="en" data-root="{root}" data-route="{pr}" data-project="{escape(route.removeprefix('project/'))}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} · Todozzy</title>
<meta name="description" content="Find open issues, launch a Solana community coin and follow the work behind open-source Zcash projects.">
<meta name="theme-color" content="#fffaf0">
<style>html{{background:#fffaf0}}</style>
<meta property="og:title" content="Todozzy | {escape(title)}">
<meta property="og:description" content="Explore real Zcash work on GitHub, plan community funding and check pull requests.">
<meta property="og:image" content="https://cianmanrun.github.io/gitzec/assets/todozzy.png">
<link rel="icon"  href="{root}assets/todozzy.png">
<link rel="preload" as="font" type="font/woff2" crossorigin href="{root}fonts/bricolage-grotesque.woff2">
<link rel="stylesheet" href="{root}assets/site.css">
<link rel="modulepreload" href="{root}assets/site.js">
<link rel="preload" href="{root}data/catalog.json" as="fetch" crossorigin>
<link rel="preload" href="{root}data/activity.json" as="fetch" crossorigin>
<link rel="preload" href="{root}data/avatars.json" as="fetch" crossorigin>
<link rel="preload" href="{root}data/requests.json" as="fetch" crossorigin>
{f'<link rel="preload" as="image" href="{root}assets/mascot-poster.webp">' if not route else ''}
<script type="module" src="{root}assets/site.js"></script>
</head>
<body>
<a href="#main" class="skip">Skip to content</a>
<header id="header"></header>
<main id="main"></main>
<footer></footer><dialog id="modal"></dialog><div id="toast" role="status"></div>
<noscript>Todozzy needs JavaScript to search the project directory. <a href="https://github.com/zcash">Browse Zcash on GitHub</a></noscript>
</body></html>
''',encoding='utf8',newline='\n')
print(len(pages),'routes')

order=['icons','core','address','sidebar','showcase','listings','discovery','studio','settlement','source','models','runner','review','workbench','community','main']
P('assets/site.js').write_text('\n'.join(P('frontend/'+n+'.js').read_text(encoding='utf8') for n in order),encoding='utf8',newline='\n')
