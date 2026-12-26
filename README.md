# little us.

Ein gemeinsames virtuelles Haustier für zwei Personen, das mit eurer Bewegung wächst. Installierbare Web-App (PWA) für das iPhone: ohne App Store, ohne Apple-Developer-Mitgliedschaft, mit kostenlosem Hosting.

**Inhalt:** 36 handgezeichnete Tierarten mit je acht Entwicklungsstufen, Vererbung und Stammbaum, 15 Lebensräume, eine begehbare Weltlandschaft, Life Points für alle Sportarten, Chat, Tagebuch, Geschenke, Offline-Betrieb.

## Einrichtung (etwa 30 Minuten, einmalig)

Du brauchst kostenlose Konten bei [GitHub](https://github.com) und [Supabase](https://supabase.com). Ein Computer macht es bequemer, nötig ist kein Mac.

### 1. Datenbank
1. In Supabase ein neues Projekt anlegen (Region Frankfurt, Postgres 16 oder neuer).
2. **SQL Editor** öffnen, den Inhalt von `supabase/migrations/0001_init.sql` einfügen, ausführen. Danach dasselbe mit `0002_realtime_storage.sql`.
3. **Authentication > Sign In / Providers > Email**: „Confirm email“ ausschalten. Der kostenlose Mailversand ist stark begrenzt, sonst wartet ihr eventuell auf die Bestätigung.
4. **Project Settings > API Keys**: Projekt-URL und den *publishable* (früher *anon*) Schlüssel notieren. Der *secret/service_role*-Schlüssel gehört nirgendwohin außer in Supabase.

### 2. Veröffentlichen
1. Auf GitHub ein neues Repository anlegen und diesen Ordner hochladen:
   ```bash
   git remote add origin https://github.com/DEIN-NAME/little-us.git
   git push -u origin main
   ```
   GitHub Pages ist im Gratis-Tarif nur für öffentliche Repositories verfügbar. Der Code enthält keine Geheimnisse und keine Daten.
2. **Settings > Pages**: Source auf **GitHub Actions**.
3. Projekt-URL und publishable key in `.env.production` eintragen (beide sind öffentlich). In diesem Repository ist das schon erledigt.
4. Unter **Actions** den Ablauf „Testen und veröffentlichen“ starten. Die Adresse lautet danach `https://DEIN-NAME.github.io/little-us/`.

### 3. Auf beiden iPhones installieren
1. Adresse in **Safari** öffnen, **Teilen > Zum Home-Bildschirm > Hinzufügen**.
2. little us. über das neue Symbol öffnen (die installierte App hat einen eigenen Speicher) und dort ein Konto anlegen.
3. Person A: „Neue Welt anlegen“, Tier wählen, **Profil > Einladungscode erzeugen**. Person B: eigenes Konto, „Mit Code beitreten“.
4. Wenn beide drin sind: in Supabase unter **Authentication > Sign In / Providers** neue Registrierungen ausschalten. Dann kann niemand sonst euer Projekt benutzen.

### 4. Bewegung übertragen
Jede Person richtet einmal den Kurzbefehl ein: [docs/KURZBEFEHLE.md](docs/KURZBEFEHLE.md). Dieselbe Anleitung mit Kopierknöpfen steht in der App unter **Profil > Apple Health verbinden**.

### 5. Mitteilungen (optional)
```bash
npx web-push generate-vapid-keys
npx supabase login && npx supabase link --project-ref DEIN-PROJEKT
npx supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:du@example.com CRON_SECRET=langes-zufallswort
npx supabase functions deploy notify
```
Den öffentlichen Schlüssel zusätzlich als GitHub-Variable `VITE_VAPID_PUBLIC_KEY` anlegen und neu veröffentlichen. Für den Abendgruß in Supabase die Erweiterungen `pg_cron` und `pg_net` einschalten und im SQL Editor:
```sql
select cron.schedule('abendgruss', '0 18 * * *', $$ select net.http_post(url := 'https://DEIN-PROJEKT.supabase.co/functions/v1/notify',
  headers := '{"Content-Type":"application/json","x-cron-secret":"langes-zufallswort"}'::jsonb, body := '{"kind":"daily"}'::jsonb) $$);  -- Uhrzeit in UTC
```

## Kosten und Grenzen
- Gedacht für die Gratis-Tarife von GitHub Pages und Supabase. Aktuelle Grenzen: [supabase.com/pricing](https://supabase.com/pricing). Kostenlose Supabase-Projekte pausieren nach einer Woche ohne Aktivität. Der tägliche Kurzbefehl hält das Projekt aktiv; pausierte Projekte lassen sich im Dashboard wieder starten.
- Automatische Datenbank-Backups sind im Gratis-Tarif nicht enthalten. Deshalb liegt der vollständige Spielstand auf beiden iPhones, mit täglicher Sicherung für sieben Tage und Export (**Profil > Sicherungen**).
- Eine Web-App kann **keine iPhone-Widgets**, keine Apple-Watch-App und keinen direkten HealthKit-Zugriff bieten. Dafür wäre eine native App nötig.
- Bei gesperrtem iPhone sind Health-Daten nicht lesbar. Verpasste Übertragungen holt der nächste Lauf nach.
- Mountainbiken kennt Apple Health nicht als eigene Art: Einheit in der App antippen und umordnen.

## So funktioniert es
| Bereich | Ort |
|---|---|
| Alle Schwellen und Spielregeln | `src/config/game.ts` |
| Life-Point-Faktoren je Sportart | `src/config/activities.ts` |
| Tierarten, Lebensräume, Gegenstände | `src/config/species.ts`, `habitats.ts`, `items.ts` |
| Spiellogik (rein, getestet) | `src/engine/` |
| Illustrationen, Landschaft, Weltrelief | `src/art/` |
| Offline-Speicher und Synchronisierung | `src/sync/` |
| Oberfläche | `src/ui/` |
| Datenbank, Zugriffsschutz, Kurzbefehl-Schnittstelle | `supabase/` |

- **Spielstand = Ereignislog.** Jede Aktion ist ein unveränderliches Ereignis mit eigener ID. Offline entstandene Ereignisse werden nachgereicht, doppelte IDs zählen einmal, die Reihenfolge vergibt der Server. Beide iPhones rechnen daraus denselben Stand.
- **Konflikte:** Verbrauchen beide denselben Gegenstand, gilt die erste Aktion; die zweite Person erhält einen Hinweis. Beim Verschieben gilt die spätere Position.
- **Keine Doppelzählung:** Schritte sind absolute Tages- oder Stundenwerte, pro Zeitraum gilt die höchste Quelle, nie die Summe. Überlappende Trainings zählen einmal. Ein Training bringt nur Life Points, die nicht schon als Schritte gutgeschrieben sind.
- **Sicherheit:** Row Level Security auf allen Tabellen. Der Kurzbefehl-Schlüssel ist nur als Hash gespeichert, kann ausschließlich eigene Aktivität schreiben, ist auf 60 Aufrufe pro Stunde begrenzt und jederzeit widerrufbar.
- **Geschichte eurer Welt** (`src/engine/story.ts`, Werte in `src/config/story.ts`): Baum, Album, Fundstücke, Besuch, Wetter, Freundschaften und Bauwerke sind eine reine Funktion aus Ereignissen und Aktivität. Beide Geräte zeigen dasselbe, ohne zusätzliche Tabellen. Nur Entstehung und Phasen des Baums werden als Meilenstein-Ereignis gespeichert, damit er dauerhaft bleibt.
- **Testwelt:** Simulierte Aktivität lebt in einem getrennten lokalen Speicher und kann nicht in eine echte Welt gelangen.

**Neue Tierart:** Eintrag in `species.ts`, Zeichenfunktion in `src/art/animals/`. **Neuer Lebensraum:** Eintrag in `habitats.ts`, Szene in `scene.ts`, Ort in `atlas.ts`.

## Entwicklung
```bash
npm ci
cp .env.example .env     # ohne Werte läuft nur die Testwelt
npm run dev
npm test                 # Spielregeln + echte Migrationen in PGlite
npm run build            # PWA nach dist/
npm run build:demo       # einzelne HTML-Datei ohne Backend
```
End-to-End: `node tests/mock-supabase.mjs` starten, mit `VITE_SUPABASE_URL=http://localhost:5300 VITE_SUPABASE_ANON_KEY=test` bauen, `dist/` auf Port 5210 ausliefern, dann `python3 tests/e2e_paar.py` und `tests/e2e_spiel.py` (benötigen Playwright und Pillow).

Schrift: DM Sans (SIL Open Font License, `src/assets/DMSans-OFL.txt`).

## Mehrere Welten, Android und Updates (Version 1.1)

- **Allein oder zusammen:** Eine Welt hat ein bis sechs Personen, ein Konto kann in bis zu acht Welten sein. Schritte gehören zur Person und zählen in jeder ihrer Welten. Datenbank: `supabase/migrations/0003_mehrere_welten.sql` (rein ergänzend, ältere App-Versionen laufen weiter).
- **Updates:** Der Service Worker lädt neue Versionen im Hintergrund. Die App zeigt dann „Neue Version bereit“, im Profil gibt es „Nach Updates suchen“.
- **Mitzählen:** `src/engine/steps.ts` zählt über den Bewegungssensor, nur bei offener App und eingeschaltetem Display.
- **Android-App:** `android/` ist eine kleine native Hülle um die Website. Sie liest Tagesschritte aus Health Connect (ab Android 14, dorthin schreibt Samsung Health) und den Schrittsensor. Bauen mit `android/build.sh`, Ergebnis `public/little-us.apk`. Der Signaturschlüssel liegt bewusst nicht im Repository.
- Pro Tag gilt immer der höchste Wert einer Quelle, Quellen werden nie addiert.
- **Tests:** `npm test`, dazu `tests/e2e_paar.py`, `tests/e2e_welten.py` und `tests/e2e_spiel.py`.
