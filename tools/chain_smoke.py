"""Read-only browser checks. Solana simulateTransaction only, no signature or send."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
exec(Path("tools/check.py").read_text().split('async def run')[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 t=b.new_page()
 t.on('pageerror',lambda e:print('error',str(e)[:140]))
 t.goto(base+'launch/')
 print(t.evaluate("""async () => {
 const net=await import(new URL('../assets/chain/network.js',location.href));
 const store=await import(new URL('../assets/chain/storage.js',location.href));
 if(typeof store.publish!=='function')throw Error("Storage unavailable");
 const v=await net.vaultInfo(net.operator);
 const index=await net.board();
 return [v,index.records.length,index.failed,net.shares(['1','2','3']).map(r=>r.shareBps)]
 }"""),flush=True)
 if not live:
  import subprocess
  subprocess.run(["node","-e",'require("esbuild").buildSync({entryPoints:["chain/probe.js"],bundle:true,minify:true,format:"esm",target:"es2020",define:{global:"globalThis"},outfile:"assets/probe.js"})'],check=True)
  print(t.evaluate("""async () => {
  const {probe}=await import('../assets/probe.js');
  const results=await probe(); if(results.filter(x=>x.units>0).length!==2) throw Error(JSON.stringify(results));return results;
  }"""),flush=True)
 b.close()