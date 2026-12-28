# Jahrgang

Ein ruhiges Musik-Ratespiel mit den eigenen Spotify-Playlists, für ein iPhone und eine Runde Freunde. Ein Song läuft, alle raten gemeinsam das Erscheinungsjahr, dazu Künstler und Titel. Keine Punkte, nur eine Serie.

![Startseite, Hören, Hinweise, Aufdecken, Rückblick und Set](docs/design/2-fertig.jpg)

- **Einrichten, Testliste und Grenzen:** [FORTSCHRITT.md](FORTSCHRITT.md)
- Vanilla JS ohne Build-Schritt, offline startbar, läuft direkt über GitHub Pages.
- Anmeldung mit PKCE im Browser. Im Repo stehen keine Schlüssel oder Tokens. Die Client ID trägt man in der App ein.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `version.js` | Versionsnummer. **Bei jeder Änderung hochzählen**, sonst laden Handys die neue Fassung nicht. |
| `js/spotify.js`, `js/player.js` | Anmeldung, Playlists, Fernsteuerung der Spotify-App |
| `js/years.js`, `js/text.js` | Original-Erscheinungsjahr über MusicBrainz |
| `js/pool.js`, `js/game.js` | Doppelte entfernen, Mischen, Serie, Rückblick |
| `js/state.js`, `js/store.js` | Alles, was gespeichert bleibt |
| `js/play.js`, `js/lists.js`, `js/setup.js` | Bildschirme |
| `sw.js` | Offline-Start und Updates. Neue Dateien dort in `FILES` eintragen. |

## Testen

```sh
npm install && npx playwright install webkit
npm start          # http://127.0.0.1:4173/musikquiz/
npm test           # Regeln in Node, dann alle Abläufe in WebKit mit nachgebautem Spotify
npm run jahre      # Trefferquote der Jahre an echten MusicBrainz-Daten, dauert etwa 1 Minute
```

Songdaten und Cover kommen von Spotify, Erscheinungsjahre von [MusicBrainz](https://musicbrainz.org). Schrift: Jost (SIL Open Font License, siehe `fonts/OFL-Jost.txt`). Dieses Projekt gehört nicht zu Spotify.
