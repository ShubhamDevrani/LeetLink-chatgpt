import os, tempfile, shutil, base64
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path('quick').resolve()
shutil.copytree('extension/assets',root/'assets',dirs_exist_ok=True)
with sync_playwright() as p,tempfile.TemporaryDirectory() as profile:
    ctx=p.chromium.launch_persistent_context(profile,executable_path=os.environ['CHROMIUM'],channel='chromium',headless=True,ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={root}',f'--load-extension={root}'])
    w=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    w.evaluate("chrome.storage.session.set({session:'mock'})")
    posts=[]; errors=[]
    enabled=False
    def mock(route):
        req=route.request
        if req.method=='OPTIONS':
            return route.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'POST'})
        assert req.url.startswith('https://test.invalid/')
        if req.url.endswith('/me'):
            return route.fulfill(json=dict(name='Test Member',member='a'*64,sub='tester',canPost=enabled,canImage=enabled,audience='CONNECTIONS'),headers={'Access-Control-Allow-Origin':'*'})
        assert req.url.endswith('/publish')
        data=req.post_data_json
        assert data['approved'] and data['audience']=='CONNECTIONS' and data['sub']=='tester'
        posts.append(data)
        route.fulfill(json={'post':'urn:li:share:'+str(len(posts))},headers={'Access-Control-Allow-Origin':'*'})
    ctx.route('https://**/*',mock)
    page=ctx.new_page()
    page.set_default_timeout(8000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    settings=w.url.rsplit('/',1)[0]+'/index.html#settings'
    page.goto(settings)
    page.get_by_text('Copy test member ID').wait_for()
    assert page.locator('#connection input').input_value()=='a'*64
    assert page.get_by_text('Preview text test').count()==0
    enabled=True
    page.reload()
    def button(name):return page.get_by_role('button',name=name,exact=True)
    dialogs=[]
    def handle(d):
        dialogs.append(d.message)
        if len(dialogs)%2==1:d.dismiss()
        else:d.accept()
    page.on('dialog',handle)
    for kind in ['text','image']:
        button('Preview '+kind+' test').click()
        button('Post to LinkedIn').wait_for()
        assert page.locator('#card').is_visible()==(kind=='image')
        assert page.locator('#copy').input_value().startswith('Testing '+kind)
        count=len(posts)
        button('Post to LinkedIn').click()
        page.wait_for_function("() => [...document.querySelectorAll('#account button')].some(b=>b.textContent==='Post to LinkedIn' && !b.disabled)")
        assert len(posts)==count and len(dialogs)==2*count+1
        assert 'first-degree connections' in dialogs[-1] and 'Test Member' in dialogs[-1]
        button('Post to LinkedIn').click()
        page.get_by_text('Published ·',exact=False).wait_for()
        assert len(posts)==count+1
        if kind=='image':assert base64.b64decode(posts[-1]['image']).startswith(bytes([255,216]))
        else: assert 'image' not in posts[-1]
        page.reload()
        page.get_by_text('Already published',exact=False).wait_for()
        assert button('Post to LinkedIn').count()==0
        page.locator('nav a[href="#settings"]').click()
        print(kind,'preview, cancel, confirm and duplicate prevention passed',flush=True)
    assert not errors,errors
    ctx.close()
