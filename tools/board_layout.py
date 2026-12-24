"""Chrome layout checks. Synthetic pages are isolated to a local network intercept."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys
exec(Path("tools/check.py").read_text().split("async def run")[0])
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width':1440,'height':900})
    page.set_default_timeout(35000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'how-it-works/',wait_until='domcontentloaded')
    page.wait_for_selector('.guidePair .panel')
    page.evaluate('document.fonts.ready')
    for width in [1440,1024,820,390,360]:
        page.set_viewport_size({'width':width,'height':900})
        social=page.locator('.footerSocial .social svg').all()
        assert len(social)==2
        assert abs(social[0].bounding_box()['y']-social[1].bounding_box()['y'])<1
        left,right=page.locator('.guidePair .panel').all()
        a,b=left.bounding_box(),right.bounding_box()
        if width>700:
            assert all(abs(a[k]-b[k])<1 for k in ('height','width','y')), (width,a,b)
        else:assert b['y']-a['y']-a['height']>=16
        for el in (left,right):
            el.locator('summary').first.click()
            expect(el.locator('details[open]')).to_have_count(1)
            el.locator('summary').first.click()
    page.goto(base+'scope/',wait_until='domcontentloaded')
    expect(page.locator('#chainStatus')).to_contain_text('Finalized',timeout=45000)
    first=page.locator('.coinTile').first
    expect(first).to_be_visible()
    expect(first.locator('.coinArt')).to_be_visible()
    first.locator('.coinMore').click()
    expect(first.locator('.coinReceipt')).to_contain_text('Verified fee split')
    expect(first.locator('[data-payout]')).to_be_visible()
    assert first.locator('.coinTrade').get_attribute('href').endswith(first.get_attribute('data-mint'))
    for w in [360,390,820,1080,1440,1920]:
        page.set_viewport_size({'width':w,'height':900})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        assert first.evaluate('x=>x.scrollWidth<=x.clientWidth+1')
    first.locator('.coinMore').click()
    page.fill('#coinQuery','no-match-token-never')
    page.click('#clearCoinQuery')
    page.fill('#coinQuery',first.get_attribute('data-mint'))
    expect(page.locator('.coinTile')).to_have_count(1)
    page.fill('#coinQuery','')
    if not live:
        page.route('**/assets/chain/network.js',lambda r:r.fulfill(content_type='text/javascript',body="""
          export async function board(before){
            return {failed:0,before:before?null:"next",records:Array.from({length:before?5:20},(_,j)=>{
              const i=(before?20:0)+j;
              return {repo:'zingolabs/zingo-pc',issue:549,name:'A long name for a layout check '+i,symbol:'TEST'+i,
                mint:'TestMint'+i,signature:'record'+i,slot:99-i,created:"2026-01-01",recipients:[{id:"1",shareBps:8000,address:"address"},{id:"301593180",shareBps:2000,address:"address2"}],
                uri:i===0?'https://arweave.net/test-art':''}
            })};
          }
        """))
        page.route('https://arweave.net/test-art',lambda r:r.fulfill(json={'image':'ipfs://test-image'},headers={'access-control-allow-origin':'*'}))
        page.route('https://ipfs.io/ipfs/test-image',lambda r:r.fulfill(path='assets/todozzy.png'))
        page.route('https://api.dexscreener.com/**',lambda r:r.abort())
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.coinTile')).to_have_count(12)
        expect(first.locator('.coinArt img:not(.avatar)')).to_be_visible()
        for w,cols in [(1920,4),(1440,3),(820,2),(390,1),(360,1)]:
            page.set_viewport_size({'width':w,'height':900})
            assert page.locator('#coins').evaluate("x=>getComputedStyle(x).gridTemplateColumns.split(' ').length")==cols
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        page.click('[aria-label="Next page"]')
        expect(page.locator('.coinTile')).to_have_count(8)
        page.click('#older')
        expect(page.locator('.coinTile')).to_have_count(12)
        page.click('[aria-label="Next page"]')
        expect(page.locator('.coinTile')).to_have_count(1)
        page.click('[aria-label="Previous page"]')
        page.select_option('#order','Oldest')
        expect(first).to_have_attribute('data-mint','TestMint24')
        page.fill('#coinQuery','$TEST19')
        expect(page.locator('.coinTile')).to_have_count(1)
    assert not errors,errors
    print("Guide alignment, FAQ, receipt links, fee details, responsive tiles and search passed.", "Published site." if live else "Local 25-record pagination and artwork checks passed.")
    browser.close()
