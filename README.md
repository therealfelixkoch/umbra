# CMBT

Persönliche Muay-Thai-App fürs iPhone: Einheiten loggen, Bang-Muay-Thai-Wochen abarbeiten, Timer und Drills an der Matte, dazu täglich FLOW zum Mobilisieren.

- **Offline:** Läuft als Web-App vom Homescreen, auch im Flugmodus. Alle Dateien liegen nach dem ersten Laden im Cache.
- **Privat:** Alle Daten liegen nur auf dem iPhone (IndexedDB). Kein Konto, kein Server. Sicherung über Export/Import (JSON).

## Was drin ist

| Bereich | Inhalt |
| --- | --- |
| **ARENA → Eintragen** | Intensität 1–10, Dauer, Inhalte (Technik, Pratzen, Sack, Clinch, Sparring, Kondition), Runden-Blöcke, Notiz, heute/gestern, Verlauf |
| **ARENA → BMT** | Bang Muay Thai · Jahr 1: Wochenpläne als Text eintragen, Blöcke abhaken, Rundentimer- und Footwork-Knöpfe pro Block, Woche abschließen, Einheit mit Woche verknüpfen |
| **ARENA → Timer** | Rundentimer (Runde/Pause/Anzahl, Boxring-Glocke, Klacken 10 s vorher) und HIIT (Tabata, 30/30, 40/20, 45/15 oder frei) |
| **ARENA → Drills** | Footwork (zufällige Kommandos per Stimme) und Runden am Sack (Kombis 1–4 plus Zusätze, Kick/Knee/Hands) |
| **ARENA → Status** | Einheiten, Stunden, Sparringsrunden, Inhalte, pro Monat, monatlicher Technik-Check mit Radar |
| **FLOW** | 8 Positionen à 30 s, 2 Runden (ca. 11 min), geführt mit Uhr und Tönen, täglich leicht variiert. Mobility-Check (8 Tests, alle 4 Wochen) setzt 3 Fokus-Stretches nach Muay-Thai-Gewicht |
| **Mehr** | Ton an/aus und testen, Sicherung exportieren/importieren, App-Dateien neu laden |

## Umbau UMBRA → CMBT (v48, 01.12.2026)

Aus der großen Trainings-App UMBRA wurde CMBT. Entfernt: Krafttraining (BANG COMBAT, Missionen, Check-in, Kodex, Progression), XP, Ränge, Story, Wächter-Bilder, TEMPER, Handgelenk- und Fuß-Module, Conditioning.

Beim ersten Start nach dem Update bleiben ARENA-Einträge, FLOW-Tage, BMT-Wochen, Technik- und Mobility-Checks sowie die Timer-Einstellungen erhalten. Der komplette alte Stand wird einmal beiseitegelegt und lässt sich unter **Mehr → Alte UMBRA-Daten** exportieren oder löschen.

## Entwicklung

- Vanilla-ES-Module, keine Abhängigkeiten. `js/engine/` reine Logik, `js/ui/` Screens, `js/state.js` Datenmodell und Migration.
- Tests im Browser: `sh tools/test-mirror.sh`, dann Launch-Konfiguration `umbra-app`, `http://localhost:8767/tests/index.html`.
- Neue Version: `python3 tools/build_sw.py vNN` (schreibt `sw.js`, `js/version.js`, Stempel in `css/app.css`), veröffentlichen mit `sh tools/publish.sh "Beschreibung"`.
