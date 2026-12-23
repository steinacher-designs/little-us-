# Apple Health mit Kurzbefehlen verbinden

Eine Web-App darf Apple Health nicht lesen. Die App **Kurzbefehle** darf es. Sie sendet deine Schritte und Radkilometer mit deinem persönlichen Schlüssel. **Jede Person macht das auf dem eigenen iPhone mit eigenem Schlüssel.** Aktionsnamen können je nach iOS-Version leicht abweichen; suche in der Aktionssuche nach „Health“.

## 1. Schlüssel
In little us.: **Profil > Apple Health verbinden > Schlüssel erzeugen**. Er wird nur einmal gezeigt. Gib ihn nicht weiter.

## 2. Kurzbefehl „little us“ bauen
1. Kurzbefehle öffnen, **+**, Name genau **little us**.
2. **Health-Messungen suchen** (Find Health Samples): Typ **Schritte**, Startdatum **ist in den letzten 7 Tagen**, Gruppieren nach **Tag**, Fehlende auffüllen **aus**. Keine Sortierung, kein Limit.
3. **Mit jedem wiederholen**. Darin **Text**: `S|[Startdatum]|[Wert]|`
   Die Klammern sind Variablen: *Wiederholungsobjekt* antippen und das Detail wählen. Startdatum: Format **ISO 8601**, **Uhrzeit einschließen**.
4. Unter „Wiederholen beenden“: **Inhalte von URL abrufen**
   - URL: `https://DEIN-PROJEKT.supabase.co/rest/v1/rpc/ingest_health`
   - Methode **POST**
   - Header: `apikey` = öffentlicher Supabase-Schlüssel
   - Haupttext **JSON**, zwei Textfelder: `p_key` = dein Schlüssel, `p_text` = Variable *Wiederholungsergebnisse*
5. **Mitteilung anzeigen** mit *Inhalt der URL*. Ausführen, alle Abfragen erlauben. Erwartet: `"ok":true` und z. B. „7 Tage und 0 Trainings übertragen“.

**Radfahren:** Schritte 2 bis 4 am Ende wiederholen, Typ *Distanz (Radfahren)*, gruppiert nach Tag, Text `R|[Startdatum]|[Wert] km`.

**Andere Trainings** kann die App Kurzbefehle nicht aus Health lesen. In der App unter **Aktivität > Eintragen** ergänzen. Die Schnittstelle nimmt zusätzlich Zeilen der Form `W|Start|Ende|Art|Dauer|Distanz|Quelle` an.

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
- Oder Schritt 4 durch **In die Zwischenablage kopieren** ersetzen und den Text in der App einfügen.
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
