"""Exercise the Pages UI with isolated provider responses. No credentials or live inference."""
import sys,json,re,hashlib,base64,secrets
from pathlib import Path
from urllib.parse import urlparse,parse_qs,urlencode
from playwright.sync_api import sync_playwright,expect
exec(Path("tools/check.py").read_text().split("async def run")[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome")
    c=b.new_context(viewport=dict(width=1440,height=950))
    c.add_init_script("Object.defineProperty(window,'LanguageModel',{value:undefined, configurable:true})")
    t=c.new_page()
    errors=[]
    t.on("pageerror",lambda e:errors.append(str(e)))
    calls=[]
    fail_at=0
    hold=False
    testkey='sk-or-'+secrets.token_hex(24)
    auth={}
    def mock(r):
        req=r.request
        headers={'Access-Control-Allow-Origin':'*'}
        def reply(data,status=200):
            r.fulfill(headers=headers,json=data,status=status)
        if req.method=='OPTIONS':
            r.fulfill(headers={**headers,'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Authorization,Content-Type'},status=204)
            return
        path=urlparse(req.url).path
        if path=="/auth":
            auth.update(parse_qs(urlparse(req.url).query))
            r.fulfill(content_type="text/html",body="<p>Test authorization</p>")
            return
        if path.endswith("/auth/keys"):
            body=req.post_data_json
            assert body['code']=='temporary-test-code'
            assert base64.urlsafe_b64encode(hashlib.sha256(body['code_verifier'].encode()).digest()).decode().rstrip('=')==auth['code_challenge'][0]
            reply({'key':testkey})
            return
        assert req.headers.get("authorization")=="Bearer "+testkey
        if path.endswith("/key"):
            reply({'data':{'limit':1}})
            return
        assert path.endswith('/chat/completions')
        data=req.post_data_json
        assert testkey not in req.post_data
        calls.append(data)
        if hold:
            pending.append(r)
            return
        if len(calls)==fail_at:
            reply({'error':{'message':'not for display'}},402)
            return
        reply({'model':data['model'],'usage':{'total_tokens':42,'cost':.002},'choices':[{'message':{'content':'Test output '+str(len(calls))+' <mark>plain text</mark>'},'finish_reason':'stop'}]})
    c.route("https://openrouter.ai/**",mock)
    t.set_default_timeout(12000)
    t.goto(base+'agents/')
    t.select_option('[name="modelBuilder"]','qwen/qwen3-coder-next')
    t.click('button:text-is("Save settings")')
    t.goto(base+'workbench/')
    t.click('#jumpAI')
    t.click('#loadSource')
    expect(t.locator('#context')).to_have_value(re.compile('.*make_explore_url',re.S))
    t.click('[data-job="1"]')
    expect(t.locator('#roleModel')).to_have_value('qwen/qwen3-coder-next')
    t.select_option('#roleModel','auto')
    t.click('#access')
    t.click('#keyForm >> xpath=../summary')
    t.fill('#tempKey',testkey)
    t.click('#keyForm button')
    expect(t.locator('#access')).to_contain_text("Connected")
    t.click('#runTeam')
    assert not calls
    t.click('#modal button:text-is("Cancel")')
    assert not calls
    t.click('#runTeam')
    t.click('#confirmAI')
    expect(t.locator('.runLog b:text-is("Ready")')).to_have_count(4)
    assert [d['model'] for d in calls]==['google/gemini-3.5-flash','anthropic/claude-sonnet-4.6','openai/gpt-5.4-mini','deepseek/deepseek-v4-flash']
    for i,call in enumerate(calls):
        text=call['messages'][0]['content']
        assert ('Scout','Builder','Reviewer','Steward')[i] in text
        if i: assert 'Test output '+str(i) in text
    assert t.locator('#drafts mark').count()==0
    assert testkey not in t.evaluate('JSON.stringify([localStorage,sessionStorage,document.body.innerHTML])')
    with t.expect_download() as out:t.click("#exportTask")
    data=out.value.path().read_text(encoding="utf8")
    assert testkey not in data and len(json.loads(data)['drafts'])==4
    t.click('[data-job="1"]')
    t.select_option('#roleModel','qwen/qwen3-coder-next')
    t.click('#draft')
    t.click('#confirmAI')
    expect(t.locator('#drafts pre')).to_contain_text('Test output 5')
    assert calls[-1]['model']=='qwen/qwen3-coder-next'
    fail_at=7
    t.click('#runTeam')
    t.click('#confirmAI')
    expect(t.locator('#device')).to_contain_text('Insufficient credits')
    assert len(calls)==7
    expect(t.locator('#drafts pre')).to_contain_text('Test output 5')
    pending=[]
    hold=True
    t.click('#draft')
    t.click('#confirmAI')
    t.click('#stopAI')
    expect(t.locator('#device')).to_contain_text('Stopped')
    for request in pending:request.abort()
    t.click('#access')
    t.click('#forgetAI')
    t.click('#access')
    with c.expect_page() as result:t.click('#signInAI')
    popup=result.value
    popup.wait_for_load_state()
    assert auth['code_challenge_method']==['S256']
    assert auth['callback_url']==[base+'workbench/']
    try:popup.goto(base+'workbench/?'+urlencode({'code':'temporary-test-code','state':auth['state'][0]}))
    except Exception:
        if not popup.is_closed():raise
    expect(t.locator('#access')).to_contain_text('Connected')
    t.reload()
    t.set_viewport_size(dict(width=360,height=812))
    t.click('#jumpAI')
    t.click('#loadSource')
    expect(t.locator('#context')).to_have_value(re.compile('.*make_explore_url',re.S))
    expect(t.locator('#access')).to_have_text("Connect AI")
    expect(t.locator('#roleModel')).to_have_value('auto')
    assert t.evaluate('document.documentElement.scrollWidth')<=360
    t.select_option('#roleModel','device')
    expect(t.locator('#draft')).to_be_disabled()
    t.click('#access')
    assert t.locator('#modal').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    t.keyboard.press('Escape')
    assert not errors,errors
    print('Passed model routing, PKCE callback, preview, handoff, error, stop, export, disconnect and mobile layout. Test transport only.')
    b.close()
