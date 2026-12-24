"""Validate every generated entry locally, or pass --live to check Pages."""
import sys, threading, http.server, asyncio, json
from pathlib import Path
from playwright.async_api import async_playwright
live='--live' in sys.argv
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        return super().translate_path('/'+path[len('/gitzec/'):]) if path.startswith('/gitzec/') else 'nonexistent'
    def log_message(self,*a):pass
if not live:
    http.server.ThreadingHTTPServer.request_queue_size=64
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
base='https://cianmanrun.github.io/gitzec/' if live else 'http://127.0.0.1:%s/gitzec/'%server.server_port
async def run():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(channel='chrome')
        q=asyncio.Queue()
        failures=set()
        urls=[f.parent.as_posix()+'/' if f.parent!=Path('.') else '' for f in Path('.').rglob('index.html') if not any(p in f.parts for p in ('node_modules','.git','_site'))]
        for path in urls:q.put_nowait(path)
        async def worker():
            t=await b.new_page()
            t.on('response',lambda r: failures.add((r.url,str(r.status))) if r.status>=400 and r.url.startswith(base) else None)
            t.on('pageerror',lambda e: failures.add((t.url,str(e)[:200])))
            while not q.empty():
                path=q.get_nowait()
                try:
                    r=await t.goto(base+path,wait_until='domcontentloaded',timeout=18000)
                    if 'loading todozzy' in (await r.text()).lower():failures.add((path,'Startup label in HTML'))
                    await t.wait_for_selector('header .brand:visible', timeout=14000)
                    body=await t.locator('main').inner_text()
                    if len(body)<115 or 'Could not open this page' in body: failures.add((path,'Missing content: '+body[:75]))
                    if 'Todozzy' not in await t.title() or 'GitZec' in body or 'Githook' in body or 'HATCH' in body: failures.add((path,'Legacy branding'))
                    for phrase in ('Planning only. This site', 'Token launches and automatic payouts are not live', 'This page does not yet issue tokens', 'No coin or transaction will be created'):
                        if phrase in body:failures.add((path,'Stale copy: '+phrase))
                    for w in [1440,820,390,360]:
                        await t.set_viewport_size(dict(width=w,height=860))
                        width=await t.evaluate("document.documentElement.scrollWidth")
                        if width>w+1:failures.add((path,'width '+str((w,width))))
                    for href in await t.evaluate("Array.from(document.links,a=>a.href.split(/[?#]/)[0]).filter(x=>x.startsWith(location.origin+'/'))"):
                        if href.removeprefix(base) not in urls: failures.add((path,'link '+href))
                except Exception as e:failures.add((path,str(e)[:135]))
        await asyncio.gather(*(worker() for _ in range(3)))
        await b.close()
        print(len(urls),'pages checked.',len(failures),'errors.',sorted(failures)[:15])
        if failures:raise SystemExit(1)
asyncio.run(run())
