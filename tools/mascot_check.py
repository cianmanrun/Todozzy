"""Render the static WebGL fallback or verify the interactive homepage in Chrome."""
from pathlib import Path
import base64, sys
from playwright.sync_api import sync_playwright, expect
exec(Path("tools/check.py").read_text().split("async def run")[0])
poster = "--poster" in sys.argv
assert not (poster and live)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for width in ([1680] if poster else [1440,390]):
        tab=browser.new_page(viewport=dict(width=width,height=930), device_scale_factor=2.25 if poster else 1,has_touch=width<600)
        tab.add_init_script("""
          const context = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(kind, options) {
            return context.call(this,kind,kind==='webgl2'?{...options,preserveDrawingBuffer:true}:options);
          };
        """)
        tab.goto(base)
        art=tab.locator('.heroArt.glReady')
        art.wait_for(timeout=25000)
        canvas=art.locator('canvas')
        if poster:
            src=canvas.evaluate("""el=>{
               const c=document.createElement('canvas'); c.width=1440; c.height=960;
               c.getContext('2d').drawImage(el,0,0,1440,960);
               return c.toDataURL('image/webp',.94);
            }""")
            assert src.startswith('data:image/webp;')
            Path('assets/mascot-poster.webp').write_bytes(base64.b64decode(src.split(',')[1]))
            print("Saved 1440x960 poster.")
            break
        def pixels():
            return canvas.evaluate("""el=>{
              const c=document.createElement('canvas'); c.width=72; c.height=48;
              const ctx=c.getContext('2d'); ctx.drawImage(el,0,0,72,48);
              return [...ctx.getImageData(0,0,72,48).data];
            }""")
        def delta(a,b):
            return sum(abs(x-y) for x,y in zip(a,b))/len(a)
        start = pixels()
        assert sum(start[3::4])>200000
        r=art.bounding_box()
        if width>600:
            tab.mouse.move(350,70)
        else:
            touch=tab.context.new_cdp_session(tab)
            touch.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[dict(x=r["x"]+r["width"]*.92,y=r["y"]+r["height"]*.8)]})
        tab.wait_for_timeout(720)
        moved=delta(start,pixels())
        assert moved>5, moved
        if width>600:
            tab.mouse.move(430,760)
        else:
            touch.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        tab.wait_for_timeout(1300)
        home=delta(start,pixels())
        assert home<2,home
        assert tab.evaluate("document.documentElement.scrollWidth")<=width
        tab.emulate_media(reduced_motion="reduce")
        tab.wait_for_timeout(350)
        tab.mouse.move(r["x"]+20,r["y"]+40)
        tab.wait_for_timeout(300)
        assert delta(start,pixels())<2
        print(width, "interaction, rest and reduced motion passed", round(moved,2),round(home,2))
        tab.close()
    if not poster:
        t=browser.new_page()
        t.add_init_script("Object.defineProperty(window,'WebGL2RenderingContext',{value:undefined})")
        t.goto(base,wait_until='networkidle')
        expect(t.locator('.heroArt img')).to_be_visible()
        assert t.locator('.heroArt img').evaluate('img=>img.naturalWidth')==1440
        print("Fallback passed")
    browser.close()
