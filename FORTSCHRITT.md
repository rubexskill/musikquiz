# Jahrgang: Fortschritt

Stand: 29. Dezember 2026, **Version 3**. Deine vier Fehler aus Version 2 sind bearbeitet, dazu alles, was ich beim strengen Testen selbst gefunden habe. Getestet ist mit nachgebautem Spotify und nachgebauten Lyrics in WebKit. **Nicht getestet:** echtes iPad, echtes Spotify-Konto, AirPlay und Sonos. Dafür ist die Prüfliste da.

> **Vorab, bitte lesen:** Spotifys Regeln für Entwickler verbieten Spiele, wörtlich „Do not create a game, including trivia quizzes“. Sie verbieten auch, Spotify-Inhalte mit **Songtexten** anderer Dienste zu verbinden. Beides gilt auch privat. Technisch funktioniert es trotzdem. Spotify kann deine Developer-App aber jederzeit sperren. Ob du das möchtest, entscheidest du.

![So sieht es aus](docs/design/2-fertig.jpg)

## Deine vier Punkte

1. **Grauer Schleier oben:** Den legt iPadOS ab Version 26 selbst über den oberen Rand von Home-Bildschirm-Apps. Apple beschreibt das nirgends, und **bei mir lässt er sich nicht nachstellen.** Ich habe das eingebaut, was laut mehreren Berichten hilft: eine Fläche in genau der Hintergrundfarbe ganz oben. Ob der Schleier weg ist, zeigt nur dein iPad (Prüfliste, Punkt 2).
2. **Versionsnummer:** Sie steht jetzt ganz sichtbar unter den drei Knöpfen, mit Abstand zum Home-Balken.
3. **Lyrics:** Sie stehen fest. Von Hand geht nur hoch und runter, nach 3,5 Sekunden springt die Ansicht zur aktuellen Zeile zurück.
4. **Haken am Anfang:** Es gab mehrere Ursachen. Kam der Ton spät, startete der Song zweimal. Schrift und Cover wurden erst beim ersten Aufdecken geladen. Und solange die Jahre luden, wurden die Hinweis-Knöpfe jede Sekunde neu gebaut. Jetzt lädt die App alles auf der Startseite vor und zeichnet das Aufdecken einmal unsichtbar.

## Selbst gefunden und behoben

**Tippen und Bedienen**

- Doppelt tippen auf „Aufdecken“, „Weiter“ oder „Überspringen“ übersprang einen Schritt. „Speichern“ legte ein Set doppelt an.
- Bei offener Tastatur ging der erste Tipp auf einen Knopf verloren.
- Pause und Spulen wurden ignoriert, solange ein Song noch startete.
- Die Zeit lief schon, obwohl noch nichts zu hören war, und sprang dann zurück.
- Einstellungen und Blätter ließen sich seitlich verschieben.
- Ein Update konnte genau in dem Moment neu laden, in dem man „Runde starten“ tippte.

**Songs und Playlists**

- Eine Playlist mit nur einem Song brachte die App zum Absturz.
- Wurde die Playlist einer pausierten Runde entfernt, ging es nicht mehr weiter.
- Songs ganz ohne bekanntes Jahr bekamen „2026“. Jetzt steht dort „?“, sie kommen im Modus „Jahr raten“ nicht dran, und du kannst das Jahr eintragen.
- Fehlte ein Cover, blieb eine Lücke.
- Sehr lange Wörter und Namen wurden hart abgeschnitten.
- „Neu laden“ löschte das Ergebnis der anderen Playlists. Schloss man das Blatt beim Lesen, kam keine Rückmeldung.
- Beim Ankreuzen flackerten die Cover.

**Spotify und App-Wechsel**

- Wer nach hinten wischte, verließ die Runde, aber die Musik lief weiter.
- Schloss iPadOS die App, blieb in Spotify „Song wiederholen“ an.
- Bei langsamem Netz und schnellem Überspringen lief der falsche Song.
- Wechselte man mitten im Aufdecken die App, blieben Reste von Karte oder Platte stehen.

**Netz und Wartezeiten**

- Lyrics, Herz, Verlauf und „Als Bild sichern“ hatten kein Zeitlimit für den ganzen Vorgang. Jetzt endet jede Anzeige nach spätestens 20 Sekunden, mit Knopf zum Wiederholen.
- Anmelden ohne Internet führte auf eine leere Seite.
- Antwortete der Speicher des iPads nicht, sah es aus, als wären alle Playlists weg. Jetzt steht da, dass sie noch da sind.
- Ist das Internet wieder da, geht es von selbst weiter.

**Bild und Bewegung**

- Vor dem Abflug zur Schnur stand das Bild bis zu 78 ms still, jetzt höchstens 38 ms.
- Beim Öffnen der Startseite hing die Schnur für ein Bild falsch.
- Das Schild „Tipp 1963“ war am Bildschirmrand abgeschnitten.
- Im Modus „Titel & Künstler“ klebte der Name „Jahrgang“ an den Karten, auf dem kleinen iPhone lag er darüber.
- Auf dem iPhone quer verdeckte der Spotify-Hinweis den Knopf „Aufdecken“.
- Alte Meldungen blieben über dem nächsten Bildschirm stehen.

## Bitte auf dem iPad prüfen

**So kommt Version 3 aufs iPad:** Jahrgang mit Internet öffnen und kurz auf der Startseite lassen. **Lösch die App dabei nicht**, sonst sind Anmeldung, Playlists und Bestwert weg.

1. **Update:** Steht unten „Version 3“, vollständig und mit Abstand zum Home-Balken? Sind Playlists, Sets und Bestwert noch da?
2. **Schleier:** Läuft der Hintergrund oben nahtlos weiter, auch über dem Anfang der Schnur? **Falls nicht:** Jahrgang in Safari öffnen und ein zweites Mal „Zum Home-Bildschirm“ hinzufügen. iPadOS liest eine der Einstellungen nur beim Hinzufügen. Das neue Symbol hat einen eigenen Speicher, du musst dich dort neu anmelden. Lösch das alte erst, wenn das neue besser ist, und sag mir, welche iPadOS-Version du hast.
3. **Erste Runde:** Jahrgang und Spotify ganz schließen. Jahrgang öffnen und sofort eine Runde starten. Läuft das erste Abspielen und Aufdecken glatt?
4. **Flug an die Schnur:** Fliegt die Karte ohne Ruck los, auch bei der zehnten Karte?
5. **Lyrics:** Seitlich ziehen: Bleibt alles stehen? Hoch und runter wischen und loslassen: Kommt nach ein paar Sekunden die aktuelle Zeile zurück?
6. **Doppelt tippen:** Zweimal schnell auf „Aufdecken“, dann auf „Weiter“. Geht es jedes Mal nur einen Schritt?
7. **App-Wechsel:** Mitten im Song und mitten im Aufdecken zu Spotify und zurück. Geht es richtig weiter?
8. **App beenden:** Mitten in der Runde wegwischen und neu öffnen. Ist die Runde noch da? Ist in Spotify „Wiederholen“ aus, wenn du sie beendest?
9. **AirPlay:** In Spotify einen Lautsprecher über AirPlay wählen. Startet jeder Song nur einmal, und klappen Pause und Spulen?
10. **Sonos direkt:** Dasselbe mit dem Lautsprecher aus Spotifys Geräteliste. Falls Spotify das sperrt, sagt es die App.
11. **Schlechtes Netz:** Flugmodus an, „Weiter“ tippen, Flugmodus aus. Geht es von selbst weiter?
12. **Große Playlist:** Eine mit 500 oder mehr Songs hinzufügen. Bleibt alles flott?
13. **Split View:** Jahrgang neben eine andere App legen und die Größe ändern. Ist alles lesbar?
14. **Rückblick:** „Als Bild sichern“. Landet das Bild in Fotos?
15. **iPhone:** Eine kurze Runde, hoch und quer.

## Anleitung

**Seite veröffentlichen** (einmal, am besten am Computer)

1. <https://github.com/rubexskill/musikquiz/settings/pages> öffnen.
2. Unter „Build and deployment“ bei „Source“ **Deploy from a branch** wählen.
3. Bei „Branch“ **main** und **/ (root)** wählen, **Save** klicken.
4. Etwa 2 Minuten warten, dann ist die App unter <https://rubexskill.github.io/musikquiz/> da.

**Spotify-Developer-App anlegen**

5. <https://developer.spotify.com/dashboard> öffnen und mit deinem Premium-Konto anmelden.
6. **Create app** klicken.
7. „App name“ und „App description“ ausfüllen, zum Beispiel beide Male „Jahrgang“.
8. Bei „Redirect URIs“ genau `https://rubexskill.github.io/musikquiz/` eintragen (mit Schrägstrich am Ende) und **Add** klicken.
9. Falls gefragt wird, welche API du nutzt: **Web API** ankreuzen.
10. Bedingungen annehmen, **Save** klicken.
11. Auf der Übersicht die **Client ID** kopieren. Das „Client secret“ brauchst du nicht.

**Auf dem iPad oder iPhone** (zuerst auf den Home-Bildschirm, dann die Client ID: Safari und die App merken sich Dinge getrennt)

12. <https://rubexskill.github.io/musikquiz/> in Safari öffnen.
13. Teilen-Symbol antippen, **Zum Home-Bildschirm**, **Hinzufügen**.
14. „Jahrgang“ vom Home-Bildschirm öffnen.
15. Client ID einfügen, **Mit Spotify verbinden**, bei Spotify zustimmen.
16. In Spotify eine Playlist öffnen, **Teilen**, **Link kopieren**.
17. In Jahrgang **Playlist hinzufügen**, **Einfügen**. Oder **Aus meinem Spotify auswählen**, dann brauchst du keinen Link.
18. Zurück zur Startseite, **Runde starten**.
19. Einmal Spotify öffnen, irgendeinen Song antippen, zurück zu Jahrgang. Ab jetzt läuft alles von dort.

## Was wegen Spotify nicht geht

- **Spiele sind laut Spotifys Regeln verboten** (siehe oben). Die App kann das nicht umgehen.
- **Lyrics neben Spotify-Musik sind laut den Regeln ebenfalls nicht erlaubt.** Sie kommen von [LRCLIB](https://lrclib.net), einer freien Sammlung. Sie werden nur zum Anzeigen geladen und nirgends gespeichert. Bei manchen Songs fehlen sie oder passen nicht genau.
- **Sonos:** Über **AirPlay** bleibt das iPad das Abspielgerät, deshalb sollte die Steuerung klappen. Wählst du den Lautsprecher direkt in Spotify (Spotify Connect), sperrt Spotify bei Sonos laut Berichten oft die Steuerung durch andere Apps. Jahrgang erkennt das, erklärt es und schaltet nicht heimlich um. Beides kann ich hier nicht mit echten Geräten prüfen.
- **Von Spotify erstellte Playlists** („Today’s Top Hits“, „Mix der Woche“) sind für alle Apps gesperrt. Lösung: die Songs in eine eigene Playlist kopieren.
- **Kein Ton direkt aus der App.** Die Musik läuft in der Spotify-App, und die muss vorher wach sein. Eine Web-App kann sie nicht selbst wecken.
- **Der Titel lässt sich nicht überall verstecken.** Auch die Player-Leiste kann daran nichts ändern. Er steht in Spotify, auf dem Sperrbildschirm, im Kontrollzentrum und in der Dynamic Island.
- **Höchstens 5 weitere Nutzer** neben dir, die du im Dashboard einträgst. Zum gemeinsamen Spielen an deinem iPad braucht niemand sonst ein Konto.
- **Limit an Anfragen:** Spotify nennt die Höhe nicht. Ist es erreicht, sagt die App, ab wann es wieder geht.
- **Alle 180 Tage neu anmelden.**
- **Timer im Hintergrund:** Ist Jahrgang nicht offen, hält iPadOS die App an. Die Musik stoppt dann erst, wenn du zurückkommst.
- **Zoom:** In der App ist er aus. Den systemweiten Zoom aus den iPad-Bedienungshilfen kann keine App sperren.
- **Genre** liefert Spotify nicht mehr. Genre und Land kommen deshalb von MusicBrainz und fehlen bei manchen Songs.

### Gibt es eine bessere Lösung zum Abspielen?

| Möglichkeit | Vorteil | Nachteil |
| --- | --- | --- |
| **Spotify-App fernsteuern** (gebaut) | Zuverlässig, ganze Songs, läuft beim App-Wechsel weiter | Spotify muss wach sein, Titel steht in der Dynamic Island |
| **Musik auf einem anderen Gerät** (geht schon: Einstellungen, „Gerät“) | iPad und iPhone zeigen seltener den Titel, besserer Klang | Braucht einen Lautsprecher oder Laptop mit Spotify. **Meine Empfehlung für Abende mit Freunden** |
| Web Playback SDK (Ton direkt in der App) | Keine zweite App | Laut Doku auf dem iPhone möglich, im Forum aber viele Berichte über Ausfälle. Ton stoppt vermutlich beim App-Wechsel. Spotify verlangt, dass Titel und Cover beim Abspielen sichtbar sind |
| Echte iPhone-App mit Spotifys iOS-SDK | Kann Spotify selbst wecken | Braucht einen Mac mit Xcode und Apples Entwicklerkonto |
| 30-Sekunden-Schnipsel von Apple oder Deezer | Kein Titel sichtbar, kein Premium | Immer dieselbe Stelle, und Spotify verbietet das Mischen mit anderen Diensten |

## Trefferquote beim Erscheinungsjahr

Gemessen am 28. Dezember 2026 mit echten Antworten von MusicBrainz. Ohne Spotify-Anmeldung konnte ich hier keine Spotify-Daten abrufen. ISRC und Jahr der Neuauflage stammen deshalb von Deezer. Die Plattenfirmen liefern dort meist dieselben Angaben, einzelne Jahre können bei Spotify aber abweichen.

| Gruppe | Songs | Genau richtig | Höchstens 2 Jahre daneben | Jahr des Streaming-Dienstes wäre richtig |
| --- | --- | --- | --- | --- |
| Bekannte Remaster | 20 | **20** | 20 | 4 |
| Gemischte Playlist | 29 | **29** | 29 | 8 |
| Kontrolle, erst nach dem Abstimmen gewählt | 36 | **35** | 36 | 15 |

Die ersten beiden Gruppen habe ich beim Abstimmen der Regeln benutzt, sie sind also zu optimistisch. Ehrlicher ist die Kontrollgruppe: Beim ersten Lauf waren 34 von 36 genau richtig, nach einem behobenen Fehler bei Apostrophen („Don’t …“) sind es 35. Übrig bleibt „You’re My Heart, You’re My Soul“ von Modern Talking mit 1985 statt 1984.

<details><summary>Die 20 Remaster-Fälle</summary>

| Song | Original | Streaming zeigt | App | |
| --- | --- | --- | --- | --- |
| Queen – Bohemian Rhapsody | 1975 | 2005 | **1975** | ✓ |
| Eurythmics – Sweet Dreams (Are Made of This) (2005 Remaster) | 1983 | 2003 | **1983** | ✓ |
| Fleetwood Mac – Dreams (2004 Remaster) | 1977 | 1977 | **1977** | ✓ |
| The Beatles – Come Together (Remastered 2009) | 1969 | 2015 | **1969** | ✓ |
| David Bowie – "Heroes" (2017 Remaster) | 1977 | 2017 | **1977** | ✓ |
| a-ha – Take on Me | 1984/1985 | 2010 | **1984** | ✓ |
| Nena – 99 Luftballons (Remastered 2024) | 1983 | 2024 | **1983** | ✓ |
| Toto – Africa | 1982 | 1999 | **1982** | ✓ |
| Dire Straits – Money For Nothing (Single Edit) (2022 Remaster) | 1985 | 1988 | **1985** | ✓ |
| Led Zeppelin – Stairway to Heaven (Remaster) | 1971 | 2014 | **1971** | ✓ |
| Pink Floyd – Wish You Were Here | 1975 | 2011 | **1975** | ✓ |
| The Police – Every Breath You Take | 1983 | 2002 | **1983** | ✓ |
| The Cure – Just like Heaven (2006 Remaster) | 1987 | 2006 | **1987** | ✓ |
| Tears For Fears – Everybody Wants To Rule The World | 1985 | 2014 | **1985** | ✓ |
| The Doors – Riders on the Storm | 1971 | 1971 | **1971** | ✓ |
| Blondie – Heart Of Glass (Single Version / Remastered) | 1978 | 2005 | **1978** | ✓ |
| Prince – Purple Rain (2015 Paisley Park Remaster) | 1984 | 2017 | **1984** | ✓ |
| Elton John – Rocket Man | 1972 | 1995 | **1972** | ✓ |
| Falco – Rock Me Amadeus | 1985 | 1985 | **1985** | ✓ |
| Talking Heads – Once in a Lifetime (2005 Remaster) | 1980 | 1980 | **1980** | ✓ |

Bei „Take on Me“ zählen zwei Jahre als richtig: 1984 erste Single, 1985 die Hit-Version.

</details>

So geht die App vor: ISRC bei MusicBrainz nachschlagen, dann nach früheren Aufnahmen mit gleichem Titel und Künstler suchen (ohne Live, Remix und Cover), dann mit Spotify vergleichen. Unsichere Jahre sind markiert. Das Prüfen dauert für 100 Songs etwa 2 bis 3 Minuten, je nachdem, wie voll MusicBrainz ist. Spielen kann man meist schon nach ein paar Sekunden, und jedes Ergebnis bleibt gespeichert.

## Was getestet ist

- **29 Regel-Tests:** Titel, Doppelte, Jahre, Serie, Links, Geräte, Hinweise, falsche Antworten, Lyrics-Zeilen, Farben mit Kontrast, Mischen.
- **143 Tests in WebKit** (dem Browser hinter Safari) als Home-Bildschirm-App. Neu dabei: Doppeltipps, abgebrochene Vorgänge, langsames und hängendes Netz, 650 Songs, fehlende Jahre und Cover, sehr lange Namen.
- **Zufallstipper:** rund 2000 zufällige Aktionen in 8 Bildschirmgrößen und beiden Modi. Kein Fehler, keine Sackgasse, die Anzeige passte immer zu Spotify.
- **Alle Server gleichzeitig hängend:** Jede Ladeanzeige endete von selbst, die langsamste nach etwa 20 Sekunden.
- **12 Bildschirmgrößen mit je 27 Bildern**, einzeln durchgesehen: iPad quer und hoch, iPad mini, Split View in drei Breiten, iPhones hoch und quer.
- **Umstieg von Version 2:** Version 2 mit einer angefangenen Runde gestartet, dann Version 3 bereitgestellt. Die App wechselte nach 1,5 Sekunden von selbst, Runde, Playlists und Verlauf waren noch da.
- **Flug an die Schnur:** im Mittel 16 bis 17 ms je Bild (60 fps), längstes Bild 38 ms statt 78 ms. Auf etwa ein Viertel der Rechenleistung gebremst: längstes Bild 97 ms statt 188 ms. **Ganz glatt ist es gebremst nicht**, dort dauern Bilder im Schnitt 43 bis 69 ms. Gemessen ohne Grafikchip, das ist langsamer als dein iPad. Wie es sich dort anfühlt, zeigt erst dein Test.

## Entscheidungen

- **Name „Jahrgang“**, Design „Radio-Skala“: Von drei Richtungen ist es die ruhigste ([Vergleich](docs/design/1-drei-richtungen.jpg)). Aus der zweiten kommt das Aufdecken mit dem großen farbigen Label.
- **Die Serie läuft über Runden hinweg weiter.** Liegt ihr daneben, geht die Flamme erst aus. Mit „gewusst“ rettet ihr sie noch, sonst beginnt sie beim nächsten Song bei 0.
- **Voller Ausgleich und keine Wiederholung** vertragen sich nur, solange kleine Jahrzehnte noch Songs haben. Sind alle 60er gespielt, kommen erst wieder welche, wenn der ganze Pool durch ist.
- **Serie und Bestwert zählen je Modus getrennt**, ebenso, welche Songs schon dran waren.
- **Falsche Antworten** kommen aus derselben Playlist und möglichst aus einer ähnlichen Zeit. Hat sie weniger als 4 Songs, hilft die übrige Auswahl aus.
- **Das Herz fragt nur eine Erlaubnis zusätzlich an:** private Playlists ändern, oder öffentliche, falls dein „Music“ öffentlich ist. Es fasst nur diese eine Playlist an.
- **MusicBrainz und LRCLIB bekommen nur** ISRC, Titel, Künstler, Album und Länge. Der Browser schickt dabei automatisch die Adresse der App mit, also `rubexskill.github.io`. In Version 1 stand hier „ohne deinen Namen“, das war nicht ganz richtig: Dein GitHub-Name steckt in der Adresse.
- **Token** liegen verschlüsselt auf dem Gerät. „Alle Daten löschen“ entfernt alles.

## Für spätere Änderungen

- Bei jeder Änderung die Zahl in `version.js` erhöhen, sonst kommt sie nicht auf iPad und iPhone an. Die App lädt neue Versionen selbst und wechselt nur auf der Startseite.
- Im Repo liegt noch der Branch `claude/hopeful-euler-xa4i3n` mit einer früheren Variante („Zeitrille“, mit Punkten). Ich habe ihn nicht angefasst.
