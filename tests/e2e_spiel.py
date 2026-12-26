"""Spielfunktionen in der Testwelt (Produktions-Build auf Port 5210)."""
import io
from playwright.sync_api import sync_playwright
from PIL import Image
def ok(n,c): print(('OK   ' if c else 'FEHL ')+n); assert c,n
with sync_playwright() as pw:
    b=pw.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844},has_touch=True); p=c.new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e))); p.set_default_timeout(15000); p.goto('http://localhost:5210/')
    def menu(t): p.click('[aria-label=Menü]'); p.click(f'.menu >> text={t}')
    def nav(t): p.click(f'.nav >> text={t}')
    def close(): p.click('.sheet [aria-label=Schließen]'); p.wait_for_timeout(200)
    p.click('text=Testwelt ausprobieren'); p.fill('.sheet input.f >> nth=1','Jonas'); p.click('text=Bei null beginnen'); p.click('.card:has-text("Katze")'); p.fill('.sheet input.f','Minze'); p.click('text=Aufnehmen'); p.wait_for_selector('.arrival button',timeout=30000); p.click('.arrival button'); p.wait_for_selector('h1:has-text("Minze")'); ok('Start bei null',p.is_visible('text=Neugeborenes'))
    p.click('.testtag'); p.click('text=+1 Mio.'); p.click('text=+1 Mio.'); close(); p.wait_for_selector('text=Ausgewachsenes Tier'); ok('Wächst mit Life Points',True)
    p.click('.testtag'); [p.click('text=+1 Mio.') for _ in range(4)]; p.click('text=Mittag'); close()
    p.click('text=Pflegen'); p.wait_for_selector('text=Streiche über'); p.mouse.move(150,430); p.mouse.down()
    for i in range(30): p.mouse.move(235 if i%2 else 155,360+(i%16)*9,steps=6)
    p.mouse.up(); p.wait_for_selector('.acts'); ok('Bürsten',p.is_visible('text=Gepflegt'))
    p.click('.acts >> text=Spielen'); p.click('text=Ball holen')
    for i in range(3): p.mouse.click(90 if i%2 else 300,640); p.wait_for_timeout(3300)
    p.wait_for_selector('.acts',timeout=20000); ok('Ball spielen',p.is_visible('text=Gespielt'))
    p.click('.acts >> text=Ruhen'); p.wait_for_timeout(300); ok('Ruhen',p.is_visible('text=Schlafen gelegt'))
    nav('Tiere'); p.click('.card >> nth=0'); p.click('text=Nachwuchs'); p.wait_for_selector('text=ist bereit'); p.click('.sheet .card >> nth=0'); p.wait_for_timeout(300); p.click('.testtag'); p.click('text=+100 Tsd.'); close(); p.wait_for_timeout(600); menu('Familie'); p.wait_for_timeout(500); n=p.locator('.tree button').count(); ok(f'Geburt, Stammbaum mit {n} Tieren',n>=4)
    p.click('.tree button >> nth=2'); p.fill('.sheet input.f','Pfeffer'); p.click('text=Speichern'); p.wait_for_selector('h1:has-text("Pfeffer")'); ok('Jungtier benannt',True)
    p.click('text=Anziehen'); p.click('.sheet >> text=Schleife'); p.wait_for_timeout(300); ok('Accessoire',p.is_visible('text=trägt es')); close()
    nav('Welt'); p.wait_for_selector('.zoom',timeout=40000); p.click('.mapfoot >> text=Orte'); p.click('.sheet >> text=Wald'); p.wait_for_timeout(900); p.click('text=Entdecken für'); p.wait_for_selector('text=Betreten',timeout=40000); ok('Gebiet entdeckt',True); p.click('text=Betreten'); p.wait_for_timeout(900)
    p.click('text=Gestalten'); p.click('text=Laden'); p.click('.sheet .tile:has-text("Farn")'); close(); p.click('.home-foot .tile:has-text("Farn")'); p.wait_for_selector('text=Einpacken'); ev="new Promise(r=>{const q=indexedDB.open('little-us');q.onsuccess=()=>{const g=q.result.transaction('events').objectStore('events').getAll();g.onsuccess=()=>r(g.result.filter(e=>e.type==='move').length)}})"
    pl=p.evaluate("new Promise(r=>{const q=indexedDB.open('little-us');q.onsuccess=()=>{const g=q.result.transaction('events').objectStore('events').getAll();g.onsuccess=()=>r(g.result.filter(e=>e.type==='place').at(-1).data)}})"); k=844/900; cam=(1100-390/k)/2; x=(pl['x']-cam)*k; p.wait_for_timeout(900); y=pl['y']*k-22-max(0,868*k-(p.evaluate("document.querySelector('.home-foot').getBoundingClientRect().top")-10)); p.mouse.move(x,y); p.mouse.down(); p.mouse.move(x-70,y+30,steps=8); p.mouse.up(); p.wait_for_timeout(300); ok('Objekt verschoben',p.evaluate(ev)==1); p.click('text=Einpacken'); p.click('text=Fertig')
    menu('Tagebuch'); p.click('text=Erinnerung'); im=io.BytesIO(); Image.new('RGB',(2400,1600),'#8ea3ad').save(im,'JPEG'); p.set_input_files('.sheet input[type=file]',{'name':'a.jpg','mimeType':'image/jpeg','buffer':im.getvalue()}); p.wait_for_selector('.sheet .card img'); p.fill('.sheet input.f','Am See'); p.click('.sheet >> text=Speichern'); p.click('text=Alle Einträge'); p.wait_for_selector('.page img'); ok('Erinnerung mit Foto, verkleinert',p.evaluate("document.querySelector('.page img').naturalWidth")==1280)
    nav('Aktivität'); p.click('text=Eintragen'); p.click('.sheet .pill.light'); p.wait_for_timeout(400); ok('Manuelles Training',p.locator('.toast').count()>0)
    menu('Profil'); p.click('[role=switch]:has-text("Urlaub")'); ok('Urlaubsmodus',p.is_visible('text=im Urlaub')); p.click('text=Sicherungen'); p.click('text=Exportierte Sicherung einlesen'); p.fill('.sheet textarea','kein json ist das hier ganz sicher'); p.click('.sheet >> text=Einlesen >> nth=-1'); p.wait_for_timeout(300); close()
    p.click('.testtag'); [p.click('text=Ruhige Woche') for _ in range(3)]; close(); nav('Zuhause'); ok('Zeitsprung ohne Fehler',p.is_visible('.home-head h1'))
    p.wait_for_timeout(1500); c.set_offline(True); p.reload(); p.wait_for_selector('.nav',timeout=20000); ok('Startet offline (Service Worker)',True); c.set_offline(False)
    ok('keine Skriptfehler: '+str(errs[:2]),not errs); b.close()
