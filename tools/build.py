"""Build Pages entry points. Run at repository root after refreshing the catalog."""
from pathlib import Path
from html import escape
import json
P=Path
catalog=json.loads(P('data/catalog.json').read_text(encoding='utf8'))
manifest=json.loads(P('__api-manifest.json').read_text())
old=json.loads(P(next(v for k,v in manifest.items() if k.startswith('/api/scan?view=page'))[1:]).read_text(encoding='utf8'))
P('data/archive.json').write_text(json.dumps([dict(name=r['fullName'],owner=r.get('ownerId'),desc=r.get('description'),lang=r.get('language'),stars=r.get('stars'),forks=r.get('forks'),license=r.get('license'),updated=r.get('pushedAt'),evidence=r.get('evidence'),previews=r.get('previews'),topics=r.get('topics'),group='Archive',issues=[],prs=[]) for r in old['projects']],indent=2),encoding='utf8')
pages={'':'Open-source funding for Zcash','explore':'Explore projects','launch':'Launch a coin','scope':'Coins','launches':'Launch history','trending':'Trending','claim':'Creator claims','outreach':'Developer emails','rooms':'Project rooms','agents':'Agents','agents/automatic':'Automatic agents','agents/research':'Research workspace','docs':'Documentation','how-it-works':'How it works','developers':'Developer portal','proposals':'Zcash proposals','archive':'Repository archive','work':'Work tracker'}
for r in catalog['projects']+json.loads(P('data/archive.json').read_text()):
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
<title>{escape(title)} · GitZec</title>
<meta name="description" content="Find open issues, plan a Solana community coin and follow the work behind open-source Zcash projects.">
<meta name="theme-color" content="#ffc21b">
<meta property="og:title" content="GitZec | {escape(title)}">
<meta property="og:description" content="Explore real Zcash work on GitHub, plan community funding and check pull requests.">
<meta property="og:image" content="https://cianmanrun.github.io/gitzec/assets/gitZec.png">
<link rel="icon"  href="{root}assets/gitZec.png">
<link rel="preload" as="font" type="font/woff2" crossorigin href="{root}fonts/bricolage-grotesque.woff2">
<link rel="stylesheet" href="{root}assets/site.css">
{f'<link rel="preload" as="image" href="{root}assets/hero.webp">' if not route else ''}
<script type="module" src="{root}assets/site.js"></script>
</head>
<body>
<a href="#main" class="skip">Skip to content</a>
<header id="header"></header>
<main id="main"><div class="loading">Loading GitZec…</div></main>
<footer></footer><dialog id="modal"></dialog><div id="toast" role="status"></div>
<noscript>GitZec needs JavaScript to search the project directory. <a href="https://github.com/zcash">Browse Zcash on GitHub</a></noscript>
</body></html>
''',encoding='utf8',newline='\n')
print(len(pages),'routes')

order=['icons','core','discovery','studio','community','main']
P('assets/site.js').write_text('\n'.join(P('frontend/'+n+'.js').read_text(encoding='utf8') for n in order),encoding='utf8',newline='\n')
