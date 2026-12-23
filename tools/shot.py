import sys,asyncio
from playwright.sync_api import sync_playwright
url,out=sys.argv[1:3]; w,h=(int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '1400x900').split('x'))
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':w,'height':h}); pg.on('console',lambda m:print(m.text[:300])); pg.on('pageerror',lambda e:print('ERR',str(e)[:400]))
    pg.goto(url); pg.wait_for_function("document.title==='ok'",timeout=60000); (pg.locator('canvas')).first.screenshot(path=out); b.close()
