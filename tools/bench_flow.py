"""Read-only workbench integration test. Uses public PR #551 as an independent review target."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json, sys
exec(Path('tools/check.py').read_text().split('async def run')[0])

with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome")
    t=b.new_page(viewport={"width":390,"height":844})
    from public_qa import public_reads
    public_reads(t)
    t.set_default_timeout(16000)
    errors=[]
    t.on("pageerror",lambda e:errors.append(str(e)))
    t.goto(base+"how-it-works/")
    for phase, text in enumerate(["Reported on GitHub","1 file changed","6 / 6", "ready for review"]):
        t.click(f'[data-phase="{phase}"]')
        expect(t.locator("#caseText")).to_contain_text(text)
    t.click("#phaseNext")
    expect(t.locator('[data-phase="0"]')).to_have_attribute('aria-pressed','true')
    t.click('.caseActions a')
    t.click("#recheck")
    expect(t.locator("#checkSummary")).to_have_text("6 / 6 passed")
    assert t.locator("#testEvidence details").count()==6
    t.locator("#testEvidence summary").first.click()
    with t.expect_download() as out:
        t.click("#downloadPatch")
    assert out.value.path().read_text()==json.loads(Path("data/grant503.json").read_text())["patch"]
    t.click("#reviewPilot")
    expect(t.locator('[data-job="2"]')).to_have_attribute("aria-pressed","true")
    assert t.input_value("#context").startswith('diff --git')
    t.click("#importPanel summary")
    t.fill("#externalDraft","<mark>Review this evidence</mark>")
    t.click("#importDraft")
    expect(t.locator("#drafts pre")).to_have_text("<mark>Review this evidence</mark>")
    assert not t.locator("#drafts mark").count()
    t.reload()
    t.click('[data-job="2"]')
    t.click("#passNote")
    assert t.input_value("#context").startswith("<mark>")
    t.click("#clearNote")
    t.click('[data-job="1"]')
    expect(t.locator("#jobHelp")).to_contain_text("smallest")
    print('AI route:',t.inner_text('#routeHint'))
    t.fill('#pullInput','https://github.com/other/project/pull/1')
    t.click('#inspect')
    expect(t.locator('#prStatus')).to_contain_text('Enter a pull request from')
    t.select_option('#repo',label='zingolabs/zingo-pc')
    expect(t.locator('#proof')).to_have_count(0)
    assert "zingolabs%2Fzingo-pc" in t.url
    t.fill('#pullInput','https://github.com/zingolabs/zingo-pc/pull/551')
    t.click('#inspect')
    expect(t.locator('#builderResult')).to_contain_text('PR #551',timeout=30000)
    expect(t.locator('#reviewResult details').first).to_be_visible()
    t.locator('#reviewResult summary').first.click()
    if t.locator('#follow').is_visible():
        t.click('#follow')
        expect(t.locator('#follow')).to_have_text('Stop watching')
        t.click('#follow')
    with t.expect_download() as out:
        t.click("#exportTask")
    data=json.loads(out.value.path().read_text())
    assert data['pull']['number']==551 and data['pull']['files'] and data['pull']['checks'] is not None
    print(data['pull']['state'],len(data['pull']['files']),'files,',data['pull']['totalRuns'],'checks')
    assert t.evaluate("document.documentElement.scrollWidth")<=390
    t.reload()
    t.click('#reviewHistory summary')
    expect(t.locator('[data-restore]')).to_have_count(1)
    t.click('#clearLog')
    expect(t.locator('[data-restore]')).to_have_count(0)
    t.route('https://api.github.com/**',lambda r:r.fulfill(status=403,body='{}',headers={'X-RateLimit-Remaining':'0','Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'X-RateLimit-Remaining'}))
    t.click('#checkIssue')
    expect(t.locator('#scoutResult')).to_contain_text('limit reached')
    assert not errors,errors
    print("Workbench interactions passed.")
    b.close()
