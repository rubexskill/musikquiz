# Music

Ein ruhiges Musik-Ratespiel mit den eigenen Spotify-Playlists, für ein iPad oder iPhone und eine Runde Freunde. Ein Song läuft, alle raten gemeinsam das Erscheinungsjahr, dazu Künstler und Titel. Aufgedeckte Karten hängen nach Jahr sortiert an einer Schnur, darunter laufen die Lyrics mit (abschaltbar). Im zweiten Modus geht es nur um Titel und Künstler. Keine Punkte, nur eine Serie.

![Startseite, Hinweise, Schnur, Karte, Rückblick, Bibliothek, vier Antworten und Lyrics auf dem iPad, darunter das iPhone](docs/design/2-fertig.jpg)

- **Einrichten, Testliste und Grenzen:** [FORTSCHRITT.md](FORTSCHRITT.md)
- Vanilla JS ohne Build-Schritt, offline startbar, läuft direkt über GitHub Pages.
- Anmeldung mit PKCE im Browser. Im Repo stehen keine Schlüssel oder Tokens. Die Client ID trägt man in der App ein.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `version.js` | Versionsnummer und Baunummer. **Die Baunummer bei jeder Änderung hochzählen**, sonst laden iPad und iPhone die neue Fassung nicht. |
| `js/spotify.js`, `js/player.js`, `js/deck.js` | Anmeldung, Playlists, Fernsteuerung der Spotify-App, Player-Leiste |
| `js/card.js`, `js/line.js`, `js/picture.js` | Karte, Schnur mit Physik, Rückblick als Bild. Farben stehen in `js/card.js` und `css/cards.css`, beide müssen gleich sein. |
| `js/detail.js`, `js/heart.js`, `js/lyrics.js` | Blatt zu einer Karte, Herz („Music“), mitlaufende Lyrics |
| `js/years.js`, `js/text.js` | Original-Erscheinungsjahr über MusicBrainz |
| `js/pool.js`, `js/game.js` | Doppelte entfernen, Mischen (erst Hits oder eigene, dann Playlist, dann Jahrzehnt, dann Song), Serie, Rückblick |
| `js/hitdata.js`, `js/hits.js`, `js/hunt.js` | Bekannte Hits je Jahrzehnt: Listen mit Quellen, Auswahl der richtigen Aufnahme, Suche bei Spotify |
| `js/stats.js`, `js/statsview.js` | Spielzeit und Statistik: Rechnung und Ansicht |
| `mit.html`, `js/guest.js`, `js/remote.js`, `js/each.js` | Party-Modus, Seite für die Handys: Verbindung halten, Fernbedienung, eigener Tipp |
| `js/party.js`, `js/lobby.js`, `js/crowd.js` | Party-Modus auf dem iPad: Handys, Stand verschicken, Einladung, Tipps und Punkte |
| `js/link.js`, `js/qr.js` | Verschlüsselte Verbindung über öffentliche Vermittler, QR-Code |
| `js/bar.js`, `js/bits.js` | Player-Leiste und kleine Bausteine, die iPad und Handy gemeinsam benutzen |
| `js/state.js`, `js/store.js` | Alles, was gespeichert bleibt, auch die offenen Runden |
| `js/play.js`, `js/lists.js`, `js/setup.js` | Bildschirme |
| `sw.js` | Offline-Start und Updates. Neue Dateien dort in `FILES` eintragen. |

## Testen

```sh
npm install && npx playwright install webkit
npm start          # http://127.0.0.1:4173/musikquiz/
npm test           # Regeln in Node, dann alle Abläufe in WebKit mit nachgebautem Spotify
npm run jahre      # Trefferquote der Jahre an echten MusicBrainz-Daten, dauert etwa 1 Minute
node tests/shots.cjs bilder pad,gross   # Bildschirmfotos, der Ordner darf fehlen
node tests/farbtafel.cjs                # Farbtafel aller Jahrzehnte
```

Songdaten und Cover kommen von Spotify, Erscheinungsjahre von [MusicBrainz](https://musicbrainz.org), Lyrics zur Laufzeit von [LRCLIB](https://lrclib.net). Die Hitlisten sind aus deutschen Jahrescharts, den Billboard Year-End Hot 100 und den britischen Official Charts zusammengestellt, nachgelesen bei Wikipedia (Quellen in `js/hitdata.js`). Schrift: Jost (SIL Open Font License, siehe `fonts/OFL-Jost.txt`). Dieses Projekt gehört nicht zu Spotify.
