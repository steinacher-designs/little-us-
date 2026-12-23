import sys
from playwright.sync_api import sync_playwright
W,H=390,844
def run(f,w=W,h=H,scale=2,url='http://localhost:5199/'):
    with sync_playwright() as p:
        b=p.chromium.launch(); c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=scale,has_touch=True); pg=c.new_page(); pg.on('console',lambda m:(m.type in('error','warning')) and print('LOG',m.text[:300])); pg.on('pageerror',lambda e:print('ERR',str(e)[:600]))
        pg.goto(url); pg.wait_for_timeout(1200); f(pg); b.close()
