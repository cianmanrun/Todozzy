"""Browser regression tests. No test mint is ever published."""
import base64
import http.server
import json
import threading
from playwright.sync_api import sync_playwright
from publish_ca import address
import argparse

MINT = "So11111111111111111111111111111111111111112"
assert address(MINT) == MINT
for bad in ("", "1"*32, "0"*44, "<script>", "z"*44):
    try:
        address(bad)
        raise AssertionError("invalid mint allowed")
    except argparse.ArgumentTypeError:
        pass

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Quiet)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for route, width in [("", 1440), ("docs/", 390), ("launch/", 360)]:
        data = {"ca": None, "revision": 1700000000001}
        ctx = browser.new_context(viewport={"width":width, "height":850},
                                   permissions=["clipboard-read", "clipboard-write"])
        page = ctx.new_page()
        problems = []
        page.on("pageerror", lambda err: problems.append(str(err)))
        page.add_init_script("""window.EventSource = class {
          constructor() { window.hints = this; } close() {}
        }; window.marker = Math.random();""")
        def answer(req):
            req.fulfill(json={"content":base64.b64encode(json.dumps(data).encode()).decode()})
        page.route("https://api.github.com/repos/cianmanrun/Todozzy/contents/mint.json*", answer)
        page.route("https://raw.githubusercontent.com/cianmanrun/Todozzy/runtime/mint.json*", lambda r:r.fulfill(json=data))
        page.goto(base+route,wait_until="domcontentloaded")
        page.wait_for_function("document.documentElement.dataset.caRevision==='1700000000001'",timeout=8000)
        marker = page.evaluate("window.marker")
        assert page.locator("#header .ca").all_text_contents() == ["CA: TBA"]*2
        if route == "launch/":
            page.locator("#hamburger").click()
        data.update(ca=MINT, revision=1700000000002)
        page.evaluate("hints.onmessage({data:JSON.stringify({message:'1700000000002'})})")
        page.wait_for_selector("#header button.ca:visible",timeout=4000)
        assert page.locator("#header button.ca").count() == 2
        page.locator("#header button.ca:visible").first.click()
        assert page.evaluate("navigator.clipboard.readText()") == MINT
        if route == "docs/":
            assert page.locator("#officialAddress a").text_content() == MINT
            assert page.locator("#officialAddress a").get_attribute("href").endswith("/"+MINT)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        for invalid, rev in [(None,1700000000001),("<bad>",1700000000003)]:
            data.update(ca=invalid,revision=rev)
            with page.expect_response("**/mint.json?ref=runtime*"):
                page.evaluate("window.dispatchEvent(new Event('online'))")
            page.wait_for_timeout(150)
            assert page.locator("#header button.ca").first.get_attribute("data-copy") == MINT
        data.update(ca=None,revision=1700000000004)
        page.evaluate("window.dispatchEvent(new Event('online'))")
        page.wait_for_function("document.documentElement.dataset.caRevision==='1700000000004'")
        assert page.locator("#header .ca").all_text_contents() == ["CA: TBA"]*2
        if route == "docs/":
            assert "not been announced" in page.locator("#officialAddress").text_content()
        assert page.evaluate("window.marker") == marker
        assert not problems, problems
        print("PASS:",route or "home",width,"publish/copy/rollback guard/clear without reload",flush=True)
        ctx.close()
    browser.close()
server.shutdown()
