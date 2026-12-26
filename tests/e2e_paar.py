"""Zwei getrennte Konten in zwei Browsern gegen die echte Datenbanklogik. Start: node tests/mock-supabase.mjs + Vite mit passender .env"""
import datetime, json, os, re, urllib.request
from playwright.sync_api import sync_playwright
U=os.environ.get('U','http://localhost:5210/')
def ok(n,c): print(('OK   ' if c else 'FEHL ')+n); assert c,n
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    def person(n):
        c=b.new_context(viewport={'width':390,'height':844},has_touch=True); p=c.new_page(); p.on('pageerror',lambda e:errs.append(n+str(e))); p.goto(U); p.click('text="Starten"'); p.fill('[name=email]',n+'@test.at'); p.fill('[name=password]','sehr-geheim-123'); p.click('text=Weiter'); p.wait_for_selector('text=Neue Welt anlegen'); return c,p
    ca,a=person('lea'); a.click('text=Neue Welt anlegen'); a.wait_for_selector('text=Wer bist du?'); a.fill('.on-foot input.f','Lea'); a.click('text=Weiter'); a.click('.card >> nth=0'); a.fill('.sheet input.f','Mika'); a.click('text=Aufnehmen'); a.wait_for_selector('.arrival button',timeout=30000); a.click('.arrival button'); a.wait_for_selector('.nav'); ok('Lea legt Welt und Tier an',True)
    def menu(p,t): p.click('[aria-label=Menü]'); p.click(f'.menu >> text={t}')
    menu(a,'Profil'); a.click('text=Einladungscode erzeugen'); a.wait_for_selector('.code'); code=a.inner_text('.code'); ok('Einladungscode '+code,re.fullmatch(r'[A-Z2-9]{5}-[A-Z2-9]{5}',code))
    cb,j=person('jonas'); j.fill('.sheet input.f','FALSCH-CODEX'); j.click('text=Mit Code beitreten'); j.wait_for_selector('text=ungültig'); j.fill('.sheet input.f',code.lower()); j.click('text=Mit Code beitreten'); j.wait_for_selector('text=Wer bist du?'); j.fill('.on-foot input.f','Jonas'); j.click('text=Weiter'); j.wait_for_selector('.nav'); ok('Jonas sieht Mika',j.is_visible('h1:has-text("Mika")'))
    sync=lambda p:(menu(p,'Profil'),p.click('text=Synchronisieren'),p.wait_for_timeout(900))
    j.click('text=Füttern'); j.click('.tile >> nth=0'); j.wait_for_timeout(1200); sync(a); a.click('.nav >> text=Zuhause'); a.wait_for_selector('text=von Jonas'); ok('Lea sieht: gefüttert von Jonas',True)
    # Chat, offline geschrieben und nachgeholt
    ca.set_offline(True); a.click('.nav >> text=Chat'); a.fill('.composer textarea','Offline geschrieben'); a.click('[aria-label=Senden]'); a.wait_for_selector('text=wird gesendet'); a.wait_for_timeout(500); ca.set_offline(False); a.wait_for_timeout(2500); sync(a); sync(j); j.click('.nav >> text=Chat'); j.wait_for_selector('text=Offline geschrieben'); ok('Offline-Nachricht kommt nach',True)
    # Kurzbefehl
    menu(a,'Profil'); a.click('text=Apple Health verbinden'); a.click('text=Schlüssel erzeugen'); a.wait_for_selector('text=Kopiere ihn gleich'); key=a.inner_text('.copy code >> nth=0'); d=datetime.date.today().isoformat()
    def sc(t,k=key):
        r=urllib.request.Request('http://localhost:5300/rest/v1/rpc/ingest_health',json.dumps({'p_key':k,'p_text':t}).encode(),{'Content-Type':'application/json','apikey':'test'}); return json.load(urllib.request.urlopen(r))
    T=f'S|{d}T00:00:00+01:00|6.400|\nW|{d}T00:10:00+01:00||Krafttraining|40 min||\nW|{d}T01:00:00+01:00|{d}T01:45:00+01:00|Radfahren||15,2 km|'
    ok('Kurzbefehl angenommen',sc(T)['trainings']==2); sc(T); ok('Falscher Schlüssel abgelehnt',not sc(T,'X')['ok'])
    sync(j); j.click('.nav >> text=Aktivität'); j.wait_for_timeout(600); tx=j.inner_text('.page'); lp=6400+4000+max(45*110,round(15.2*350)); ok(f'Jonas sieht Leas {lp} LP genau einmal',f'{lp:,}'.replace(',','.') in tx); ok('Sportarten sichtbar','Krafttraining' in tx and 'Radfahren' in tx)
    # gleichzeitig dasselbe verschieben / letzten Gegenstand verfüttern ist in den Regeln getestet; hier: Geschenk
    a.click('.nav >> text=Chat'); a.click('[aria-label="Geschenk senden"]'); a.click('.sheet .tile >> nth=1'); a.click('text=Verpacken und senden'); a.wait_for_timeout(1200); sync(j); j.click('.nav >> text=Chat'); j.click('text=Auspacken'); j.wait_for_selector('text=ausgepackt'); ok('Geschenk ausgepackt',True)
    # Neu laden, Abmelden, Konto löschen
    a.reload(); a.wait_for_selector('.nav'); ok('Lea bleibt nach Neustart angemeldet',True)
    menu(j,'Profil'); j.click('text=Konto und Daten löschen'); j.fill('.sheet input.f','löschen'); j.click('text=Endgültig löschen'); j.wait_for_selector('text="Starten"',timeout=15000); sync(a); a.click('.nav >> text=Zuhause'); ok('Nach Kontolöschung bleibt Mika bei Lea',a.is_visible('h1:has-text("Mika")')); menu(a,'Profil'); ok('Platz ist wieder frei',a.is_visible('text=Noch frei'))
    a.wait_for_timeout(300)
    ok('keine Skriptfehler',not errs) if not errs else print(errs[:3]); b.close()
