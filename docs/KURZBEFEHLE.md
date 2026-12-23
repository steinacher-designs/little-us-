# Apple Health mit Kurzbefehlen verbinden

Eine Web-App darf Apple Health nicht lesen. Die App **Kurzbefehle** darf es. Sie sendet deine Schritte und Trainings mit deinem persönlichen Schlüssel. **Jede Person macht das auf dem eigenen iPhone mit eigenem Schlüssel.** Aktionsnamen können je nach iOS-Version leicht abweichen; suche in der Aktionssuche nach „Health“.

## 1. Schlüssel
In little us.: **Profil > Apple Health verbinden > Schlüssel erzeugen**. Er wird nur einmal gezeigt. Gib ihn nicht weiter.

## 2. Kurzbefehl „little us“ bauen
1. Kurzbefehle öffnen, **+**, Name genau **little us**.
2. **Health-Messungen suchen** (Find Health Samples): Typ **Schritte**, Startdatum **ist in den letzten 7 Tagen**, Gruppieren nach **Tag**, Fehlende auffüllen **aus**. Keine Sortierung, kein Limit.
3. **Mit jedem wiederholen**. Darin **Text**: `S|[Startdatum]|[Wert]|`
   Die Klammern sind Variablen: *Wiederholungsobjekt* antippen und das Detail wählen. Startdatum: Format **ISO 8601**, **Uhrzeit einschließen**.
4. Nach „Wiederholen beenden“: **Text kombinieren** (Wiederholungsergebnisse, neue Zeile) → **Variable setzen**: `Schritte`.
5. **Health-Messungen suchen**, Typ **Trainings** (je nach iOS eigene Aktion **Trainings suchen**), letzte 7 Tage, ohne Gruppierung.
6. **Mit jedem wiederholen**, darin **Text**: `W|[Startdatum]|[Enddatum]|[Trainingsart]|[Dauer]|[Distanz]|`
   Was dein iPhone nicht anbietet, bleibt leer, die Striche bleiben. Daten wieder als ISO 8601 mit Uhrzeit.
7. **Text kombinieren** → **Variable setzen**: `Trainings`.
8. **Text**: Variable `Schritte`, neue Zeile, Variable `Trainings`.
9. **Inhalte von URL abrufen**
   - URL: `https://DEIN-PROJEKT.supabase.co/rest/v1/rpc/ingest_health`
   - Methode **POST**
   - Header: `apikey` = öffentlicher Supabase-Schlüssel
   - Haupttext **JSON**, zwei Textfelder: `p_key` = dein Schlüssel, `p_text` = der Text aus Schritt 8
10. **Mitteilung anzeigen** mit *Inhalt der URL*. Ausführen, alle Abfragen erlauben. Erwartet: `"ok":true` und z. B. „7 Tage und 2 Trainings übertragen“.

**Kein Typ „Trainings“ vorhanden?** Für Radfahren den Typ *Distanz (Radfahren)*, gruppiert nach Tag, mit `R|[Startdatum]|[Wert] km`. Krafttraining in der App unter **Aktivität > Eintragen** ergänzen.

## 3. Automationen
Kurzbefehle > **Automation** > **+**, jeweils **Sofort ausführen**, dann Kurzbefehl *little us*:
- **Tageszeit** 12:30, täglich
- **Tageszeit** 21:30, täglich
- empfohlen: **App** „wird geöffnet“ mit einer App, die du täglich nutzt
- mit Apple Watch: **Apple Watch-Training** „endet“

Bei gesperrtem iPhone sind Health-Daten verschlüsselt, dann kommt nichts an. Wähle Zeiten, zu denen du das iPhone in der Hand hast. Der nächste Lauf holt die letzten sieben Tage nach.

## Apple Watch und iPhone zusammen
Vergleiche einen vollen Tag mit der Health-App. Ist der Wert in little us. zu hoch, addiert dein iPhone beide Quellen. Dann Schritt 2 bis 4 verdoppeln:
- Filter **Quelle ist** *Apple Watch*, Text `S|[Startdatum]|[Wert]|watch`
- Filter **Quelle ist** *iPhone*, Text `S|[Startdatum]|[Wert]|iphone`

Es zählt der höhere Wert pro Tag. Genauer: Gruppieren nach **Stunde** und `H` statt `S`. Dann gilt das je Stunde und die Tageskurve erscheint.

## Ohne Automation
- Kurzbefehl antippen, als Widget ablegen, oder in der App **Jetzt synchronisieren**.
- Oder Schritt 9 durch **In die Zwischenablage kopieren** ersetzen und den Text in der App einfügen.
- Oder Schritte und Trainings von Hand eintragen.

## Fehlerhilfe
| Meldung | Lösung |
|---|---|
| Schlüssel ungültig | Neuen Schlüssel erzeugen und in `p_key` einsetzen |
| 0 Tage und 0 Trainings | iPhone war gesperrt, oder Startdatum ist nicht ISO 8601 |
| Zeilen nicht erkannt | Die App zeigt ein Beispiel. Meist fehlt ein `|` oder das Datumsformat |
| „Große Datenmengen“ blockiert | Einstellungen > Apps > Kurzbefehle > Erweitert: Teilen großer Datenmengen erlauben |
| 401 oder „No API key“ | Header `apikey` fehlt oder ist falsch |

Mehrfaches Senden ist immer gefahrlos: Werte werden aktualisiert, nie addiert.
