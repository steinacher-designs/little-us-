"""Erzeugt App-Icons und Startbilder aus den eigenen Illustrationen (Dev-Server muss laufen: tools/dev.sh)."""
from playwright.sync_api import sync_playwright
import base64, os, re
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page()
    def g(qs,out):
        pg.goto('http://localhost:5199/tools/icon.html?'+qs); pg.wait_for_function("document.title==='ok'"); d=pg.evaluate("document.getElementById('c').toDataURL('image/png')"); open('public/'+out,'wb').write(base64.b64decode(d.split(',')[1]))
    for q,o in (('w=192','icon-192'),('w=512','icon-512'),('w=512&m=1','icon-maskable-512'),('w=180','apple-touch-icon')): g(q,f'icons/{o}.png')
    for f in os.listdir('public/splash'):
        w,h=re.findall(r'\d+',f); g(f'w={w}&h={h}','splash/'+f)
    b.close()
