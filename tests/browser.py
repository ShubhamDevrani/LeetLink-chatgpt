from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile,os,sys
offline="--offline" in sys.argv
root=Path(__file__).resolve().parents[1]/('unpacked' if offline else 'extension')
with sync_playwright() as p,tempfile.TemporaryDirectory() as profile:
    ctx=p.chromium.launch_persistent_context(profile,executable_path=os.environ.get('CHROMIUM'),channel='chromium',headless=True,ignore_default_args=['--disable-extensions'],args=[f'--disable-extensions-except={root}',f'--load-extension={root}'])
    print("Browser",ctx.browser.version if ctx.browser else "persistent",flush=True)
    w=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    if not offline:w.evaluate('chrome.storage.local.set({prefs:{detect:true}})')
    url='https://leetcode.com/problems/two-sum/'
    ctx.route('https://**/*',lambda r:r.fulfill(content_type='text/html',body='<h1>1. Two Sum</h1><div data-difficulty>Easy</div><button>Submit</button><main data-submission-id="10"><span>Accepted</span> Runtime 3 ms</main>'))
    def tab():
        a=ctx.new_page();a.goto(url);a.wait_for_timeout(400);return a
    def rows():return w.evaluate('chrome.storage.local.get("rows").then(x=>x.rows||[])')
    def submit(a,n,v='Accepted',stats='Runtime 1 ms Beats 95.3% Memory 12 MB Beats 50% Language C++'):
        a.get_by_role('button',name='Submit',exact=True).click()
        a.evaluate('(s)=>document.querySelector("main").outerHTML=s',f'<main data-submission-id="{n}"><span>{v}</span> {stats}</main>')
        a.wait_for_timeout(500)
    if not offline:
        a=tab();assert not rows()
        submit(a,11,'Wrong Answer');assert not rows()
        submit(a,12);assert rows()[0]['runtimePct']=='95.3' and rows()[0]['language']=='C++'
        a.reload();a.wait_for_timeout(400);assert len(rows())==1
        b=tab();submit(b,12);assert len(rows())==1
        submit(b,13,stats='Memory 8 MB');assert 'runtime' not in rows()[0]
        submit(a,14,stats='Runtime 0 ms');assert 'memory' not in rows()[0]
        a.get_by_text('Skip',exact=True).last.click();a.wait_for_timeout(200);assert rows()[0]['state']=='SKIPPED'
        w.evaluate('chrome.storage.local.set({prefs:{paused:true}})')
        submit(b,15);assert len(rows())==3
        print('Detector fixtures passed')
    studio=ctx.new_page()
    errors=[]
    studio.on('pageerror',lambda error:errors.append(str(error)))
    studio.goto(w.url.rsplit('/',1)[0]+'/index.html#new')
    studio.locator('summary').click()
    studio.fill('#paste','217. Contains Duplicate\nEasy\nPython3\nRuntime 1 ms Beats 95%')
    studio.click('#parse')
    assert studio.locator('[name=number]').input_value()=='217'
    studio.locator('#entry button').click()
    studio.locator('#copy').wait_for()
    assert 'Contains Duplicate' in studio.locator('#copy').input_value()
    studio.click('#regen');studio.click('#remove')
    assert studio.locator('#download').is_disabled()
    studio.click('#restore')
    with studio.expect_download() as dl:studio.click('#download')
    assert dl.value.suggested_filename.endswith('.jpg')
    studio.fill('#copy','My local draft');studio.click('#save')
    studio.get_by_text('Caption saved locally').wait_for()
    assert rows()[0]['caption']=='My local draft'
    studio.reload()
    studio.locator('#copy').wait_for()
    assert studio.locator('#copy').input_value()=='My local draft'
    for width in (360,768,1280):
        studio.set_viewport_size({'width':width,'height':900})
        assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth')
    studio.locator('nav a[href="#settings"]').click()
    studio.locator('[name=theme]').select_option('Dark')
    studio.locator('#preferences button.primary').click()
    studio.locator('html.dark').wait_for(state='attached')
    assert not errors,errors
    print('Editor fixtures passed')
    ctx.close()
