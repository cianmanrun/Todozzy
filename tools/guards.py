"""Offline signature tests. No external writes or live wallets."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,subprocess
exec(Path("tools/check.py").read_text().split('async def run')[0])
assert not live
subprocess.run(["node","-e",'require("esbuild").buildSync({entryPoints:["chain/guards.js"],bundle:true,minify:true,format:"esm",target:"es2020",define:{global:"globalThis"},outfile:"assets/guards.js"})'],check=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 t=b.new_page()
 t.route("**/*",lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
 t.goto(base+'launch/')
 t.evaluate("async()=>{window.qa=await import('../assets/guards.js')}")
 t.context.set_offline(True)
 print(t.evaluate("async()=>await qa.guards()"))
 b.close()