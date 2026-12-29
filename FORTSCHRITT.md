# Music: Fortschritt

Stand: 29. Dezember 2026, **Version 5**. Die App heißt jetzt „Music“, vorher „Jahrgang“. Getestet ist mit nachgebautem Spotify in WebKit, auch Relinking und ein gerade erst aufgewachtes Spotify. **Nicht getestet:** echtes iPad, echtes Spotify-Konto, AirPlay und Sonos. Dafür ist die Prüfliste da.

> **Vorab, bitte lesen:** Spotifys Regeln für Entwickler verbieten Spiele, wörtlich „Do not create a game, including trivia quizzes“. Sie verbieten auch, Spotify-Inhalte mit **Songtexten** anderer Dienste zu verbinden. Beides gilt auch privat. Technisch funktioniert es trotzdem. Spotify kann deine Developer-App aber jederzeit sperren. Ob du das möchtest, entscheidest du.

![So sieht es aus](docs/design/2-fertig.jpg)

## Neu in Version 5

**1. Kein Hänger mehr bei alten Songs**

- **Ursache:** Dein Verdacht passt. Spotify spielt manche Songs in Deutschland unter einer anderen Nummer, oft auch mit anderem Zusatz im Titel. Die App verglich nur Nummer und Titel, hielt den Song für fremd und hörte auf nachzusehen. Dasselbe konnte passieren, wenn Spotify kurz nach dem Start noch den Song davor meldete.
- **Jetzt derselbe Song:** gleiche Playlist-Nummer, gleiche Ursprungsnummer (`linked_from`), gleiche ISRC, oder gleicher Titel vom selben Künstler. Passt nichts davon, fragt die App Spotify nach genau diesem Song und merkt sich die andere Nummer.
- **Wichtig zu `linked_from`:** Spotify hat das Feld im Februar 2026 für private Apps gestrichen. Die ISRC ist geblieben, sie trägt jetzt die Hauptlast.
- **Nicht abspielbare Songs** fallen schon beim Hinzufügen einer Playlist heraus. Deine vorhandenen Playlists prüft die App einmal pro Woche leise nach. Wie viele es sind, steht unter „…“ bei der Playlist.
- **Rutscht doch einer durch,** geht es nach ein paar Sekunden mit dem nächsten Song weiter, mit kurzem Hinweis oben. Der Song zählt nicht. Nach drei Fehlversuchen hintereinander kommt eine Meldung mit Knopf.
- **Läuft in Spotify wirklich etwas anderes,** sieht die App weiter nach und macht von selbst weiter, wenn euer Song zurückkommt.

**2. Cover im Vollbild**

- Cover antippen: nach dem Aufdecken, oder im Blatt „Karte“, das sich an der Schnur, im Rückblick und im Verlauf öffnet. Dunkler Hintergrund, X oben links, weich ein und aus. Tippen neben das Bild schließt auch.
- Vor dem Aufdecken steht auf dem Spielbildschirm kein Cover, das man antippen könnte.
- Auf dem iPad hochkant fehlte das Cover im Blatt „Karte“ bisher ganz. Jetzt ist es da.

**3. Ruhigerer Start, wenn Spotify ganz zu war**

- Findet die App kein Gerät oder meldet Spotify einen Fehler, versucht sie es erst selbst noch einmal, je nach Fehler ein- bis dreimal. So lange steht nur „Spotify braucht einen Moment …“ da.
- Kommst du aus Spotify zurück, steht „Spotify wird gesucht …“ da, und die Musik startet von selbst. Das klappt jetzt auch in Split View, ohne App-Wechsel.
- **Was bleibt:** War Spotify ganz geschlossen, musst du es einmal öffnen. Das kann keine Web-App für dich tun.

**4. Name „Music“**

- Überschrift, Titel, Name für den Home-Bildschirm, alle Texte und das Rückblick-Bild.
- **Dein vorhandenes Symbol heißt weiter „Jahrgang“.** iPadOS liest den Namen nur beim Hinzufügen. Ein neues Symbol heißt „Music“, hat aber einen eigenen Speicher: neu anmelden, Playlists neu hinzufügen, Serie und Bestwert beginnen bei 0.
- Playlists, Sets, Verlauf und Bestwert bleiben beim Update erhalten.

**5. Ausgleich zwischen den Playlists**

- Unter „Mischen“ steht ein zweiter Regler „Playlists ausgleichen“, von „Nach Songanzahl“ bis „Alle gleich oft“. Er steht auf 85 von 100 und ist nur da, wenn mehr als eine Playlist ausgewählt ist. Er gehört wie die anderen zum Set.
- Für jeden Song wird erst die Playlist gelost, dann darin das Jahrzehnt, dann der Song. Steht ein Song in zwei Playlists, ist er nur einmal dabei und zählt zu jeder zur Hälfte.
- Darunter zeigt ein Balken je Playlist, wie oft sie ungefähr drankommt. Die Jahrzehnt-Balken rechnen das mit ein.
- Beispiel mit 70, 20 und 6 Songs: nach Songanzahl 73, 21 und 6 Prozent, mit dem Standard 40, 33 und 27 Prozent.
- **Gut zu wissen:** Es gibt weiter keine Wiederholung, bis alles durch ist. Eine kleine Playlist ist dadurch früher aufgebraucht, danach kommen nur noch die anderen.

## Bitte auf dem iPad prüfen

**So kommt Version 5 aufs iPad:** Die App mit Internet öffnen und kurz auf der Startseite lassen. **Lösch sie dabei nicht**, sonst sind Anmeldung, Playlists und Bestwert weg.

**Neu in Version 5**

1. **Update:** Steht unten „Version 5“ und oben „Music“? Sind Playlists, Sets und Bestwert noch da?
2. **Alte Songs:** Eine Runde mit der Playlist, bei der es hing. Laufen die Songs über 0:02 hinaus weiter, ohne „In Spotify läuft gerade etwas anderes“?
3. **Nicht abspielbar:** Auf der Startseite ein paar Sekunden warten, dann „Playlists“, „…“ bei einer alten Playlist. Steht dort, wie viele Songs hier nicht abspielbar sind? In Spotify sind solche Songs grau.
4. **Hinweis:** Kommt oben „Nicht abspielbar, übersprungen“, sag mir bitte, welcher Song es war und ob er in Spotify normal läuft.
5. **Etwas anderes antippen:** Mitten im Song in Spotify einen anderen Song starten, dann zurück. Steht dort weiterhin ehrlich, dass etwas anderes läuft?
6. **Cover:** Aufdecken, Cover antippen. Ist es groß und scharf, und geht es weich auf und zu? Dann dasselbe über eine Karte an der Schnur und im Verlauf, iPad quer und hoch, und auf dem iPhone.
7. **Kaltstart:** Spotify ganz schließen, dann „Runde starten“. Spotify öffnen, einen Song antippen, zurück. Startet die Musik von selbst, ohne „Spotify hat gerade ein Problem“?
8. **Mischen:** Eine große und zwei kleine Playlists ankreuzen. Den neuen Regler ganz nach links und rechts ziehen: Passen die Balken zu dem, was du erwartest?
9. **Runde mit drei Playlists:** Kommen die kleinen jetzt oft genug dran? Falls nicht, sag mir, wo der Regler stehen sollte.
10. **Name, nur wenn du willst:** In Safari noch einmal „Zum Home-Bildschirm“. Heißt das neue Symbol „Music“? Lösch das alte erst, wenn im neuen alles eingerichtet ist.

**Noch offen aus Version 4**

11. **Mitlaufen:** Passt nach dem Aufdecken die helle Zeile zur Musik? Falls nicht: mit − oder + verschieben.
12. **Von Hand und Springen:** Hoch und runter wischen, 15 Sekunden springen, eine Zeile antippen. Folgt der Text jedes Mal?
13. **iPhone:** Ist der Text groß genug, und sind dir die Karten an der Schnur noch groß genug?

**Noch offen aus Version 3**

14. **Schleier:** Läuft der Hintergrund oben nahtlos weiter, auch über dem Anfang der Schnur? Falls nicht, hilft vielleicht ein neues Symbol (Punkt 10), denn iPadOS liest eine der Einstellungen nur beim Hinzufügen. Sag mir dann auch deine iPadOS-Version.
15. **Flug an die Schnur:** Fliegt die Karte ohne Ruck los, auch bei der zehnten Karte?
16. **App beenden:** Mitten in der Runde wegwischen und neu öffnen. Ist die Runde noch da? Ist in Spotify „Wiederholen“ aus, wenn du sie beendest?
17. **AirPlay:** In Spotify einen Lautsprecher über AirPlay wählen. Startet jeder Song nur einmal, und klappen Pause und Spulen?
18. **Sonos direkt:** Dasselbe mit dem Lautsprecher aus Spotifys Geräteliste. Falls Spotify das sperrt, sagt es die App.
19. **Schlechtes Netz:** Flugmodus an, „Weiter“ tippen, Flugmodus aus. Geht es von selbst weiter?
20. **Große Playlist:** Eine mit 500 oder mehr Songs hinzufügen. Bleibt alles flott?
21. **Rückblick:** „Als Bild sichern“. Landet das Bild in Fotos?

## Frühere Versionen

<details><summary>Was in Version 3 und 4 neu war</summary>

### Version 4: Lyrics bei „Jahr raten“

- **Wann:** Sobald die aufgedeckte Karte zur Schnur geflogen ist, blendet der Text ein. Mit „Weiter“ oder „Überspringen“ ist er weg.
- **Wie:** Genau wie bei „Titel & Künstler“: aktuelle Zeile hell, läuft von selbst mit, von Hand nur hoch und runter, nach 3,5 Sekunden zurück zur aktuellen Zeile. Tippt ihr eine Zeile an, springt der Song dorthin. Die Verzögerung mit − und + gilt für beide Modi gemeinsam.
- **Wo auf dem iPad:** An der Stelle der Platte, also unter der Schnur. Quer steht rechts daneben das Ergebnis, hoch steht es darunter.
- **Wo auf dem iPhone:** Hochkant unter der Schnur. Quer neben der Karte, auf kleinen iPhones darunter.
- **Ohne mitlaufenden Text** steht der normale Text da. Gibt es gar keinen, steht dort nur klein „Keine Lyrics gefunden“, und auf dem iPad bleibt die Platte zu sehen.
- **Abschalten:** Einstellungen, „Abspielen“, „Lyrics bei Jahr raten“. Steht es auf „Aus“, sieht alles aus wie in Version 3, und es wird kein Text geladen.

**Was sich dafür ändern musste** (nur solange die Lyrics an sind):

- Auf iPhone und iPad mini sind die Karten an der Schnur etwas kleiner, sonst wäre kein Platz für den Text.
- Auf dem iPhone hochkant und in schmalen Fenstern steht statt „Jahr ändern“ ein kleiner Stift neben dem Ergebnis. „In Spotify“ findest du dort, wenn du die Karte antippst. Ist ein Jahr unsicher, bleibt der Hinweis ausgeschrieben.
- Auf sehr kleinen iPhones (Größe SE) sind nur zwei bis drei Zeilen Text zu sehen, und lange Titel werden unter der Karte auf eine Zeile gekürzt.

**Beim Testen gefunden und behoben**

- Auf dem iPad quer schob ein langer Text die Schnur zusammen und die Leiste aus dem Bild.
- Auf dem kleinen iPhone rutschte „Aufdecken“ bei sehr langem Titel und allen Hinweisen unter den Rand.
- „Jahr ändern“ fehlte auf dem iPhone zuerst ganz, daher jetzt der Stift.
- Der Text wurde mitten im Umdrehen der Karte aufgebaut. Jetzt wartet er, bis sie umgedreht ist.

### Version 3: deine vier Punkte

1. **Grauer Schleier oben:** Den legt iPadOS ab Version 26 selbst über den oberen Rand von Home-Bildschirm-Apps. Apple beschreibt das nirgends, und **bei mir lässt er sich nicht nachstellen.** Ich habe das eingebaut, was laut mehreren Berichten hilft: eine Fläche in genau der Hintergrundfarbe ganz oben. Ob der Schleier weg ist, zeigt nur dein iPad (Prüfliste, Punkt 2).
2. **Versionsnummer:** Sie steht jetzt ganz sichtbar unter den drei Knöpfen, mit Abstand zum Home-Balken.
3. **Lyrics:** Sie stehen fest. Von Hand geht nur hoch und runter, nach 3,5 Sekunden springt die Ansicht zur aktuellen Zeile zurück.
4. **Haken am Anfang:** Es gab mehrere Ursachen. Kam der Ton spät, startete der Song zweimal. Schrift und Cover wurden erst beim ersten Aufdecken geladen. Und solange die Jahre luden, wurden die Hinweis-Knöpfe jede Sekunde neu gebaut. Jetzt lädt die App alles auf der Startseite vor und zeichnet das Aufdecken einmal unsichtbar.

### Version 3: selbst gefunden und behoben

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
- Im Modus „Titel & Künstler“ klebte der Name der App an den Karten, auf dem kleinen iPhone lag er darüber.
- Auf dem iPhone quer verdeckte der Spotify-Hinweis den Knopf „Aufdecken“.
- Alte Meldungen blieben über dem nächsten Bildschirm stehen.

</details>

## Anleitung

**Seite veröffentlichen** (einmal, am besten am Computer)

1. <https://github.com/rubexskill/musikquiz/settings/pages> öffnen.
2. Unter „Build and deployment“ bei „Source“ **Deploy from a branch** wählen.
3. Bei „Branch“ **main** und **/ (root)** wählen, **Save** klicken.
4. Etwa 2 Minuten warten, dann ist die App unter <https://rubexskill.github.io/musikquiz/> da.

**Spotify-Developer-App anlegen**

5. <https://developer.spotify.com/dashboard> öffnen und mit deinem Premium-Konto anmelden.
6. **Create app** klicken.
7. „App name“ und „App description“ ausfüllen, zum Beispiel beide Male „Music“.
8. Bei „Redirect URIs“ genau `https://rubexskill.github.io/musikquiz/` eintragen (mit Schrägstrich am Ende) und **Add** klicken.
9. Falls gefragt wird, welche API du nutzt: **Web API** ankreuzen.
10. Bedingungen annehmen, **Save** klicken.
11. Auf der Übersicht die **Client ID** kopieren. Das „Client secret“ brauchst du nicht.

**Auf dem iPad oder iPhone** (zuerst auf den Home-Bildschirm, dann die Client ID: Safari und die App merken sich Dinge getrennt)

12. <https://rubexskill.github.io/musikquiz/> in Safari öffnen.
13. Teilen-Symbol antippen, **Zum Home-Bildschirm**, **Hinzufügen**.
14. „Music“ vom Home-Bildschirm öffnen.
15. Client ID einfügen, **Mit Spotify verbinden**, bei Spotify zustimmen.
16. In Spotify eine Playlist öffnen, **Teilen**, **Link kopieren**.
17. In Music **Playlist hinzufügen**, **Einfügen**. Oder **Aus meinem Spotify auswählen**, dann brauchst du keinen Link.
18. Zurück zur Startseite, **Runde starten**.
19. Einmal Spotify öffnen, irgendeinen Song antippen, zurück zu Music. Ab jetzt läuft alles von dort.

## Was wegen Spotify nicht geht

- **Spiele sind laut Spotifys Regeln verboten** (siehe oben). Die App kann das nicht umgehen.
- **Lyrics neben Spotify-Musik sind laut den Regeln ebenfalls nicht erlaubt.** Sie kommen von [LRCLIB](https://lrclib.net), einer freien Sammlung. Sie werden nur zum Anzeigen geladen und nirgends gespeichert. Bei manchen Songs fehlen sie oder passen nicht genau.
- **Sonos:** Über **AirPlay** bleibt das iPad das Abspielgerät, deshalb sollte die Steuerung klappen. Wählst du den Lautsprecher direkt in Spotify (Spotify Connect), sperrt Spotify bei Sonos laut Berichten oft die Steuerung durch andere Apps. Die App erkennt das, erklärt es und schaltet nicht heimlich um. Beides kann ich hier nicht mit echten Geräten prüfen.
- **Von Spotify erstellte Playlists** („Today’s Top Hits“, „Mix der Woche“) sind für alle Apps gesperrt. Lösung: die Songs in eine eigene Playlist kopieren.
- **Kein Ton direkt aus der App.** Die Musik läuft in der Spotify-App, und die muss vorher wach sein. Eine Web-App kann sie nicht selbst wecken.
- **Der Titel lässt sich nicht überall verstecken.** Auch die Player-Leiste kann daran nichts ändern. Er steht in Spotify, auf dem Sperrbildschirm, im Kontrollzentrum und in der Dynamic Island.
- **Höchstens 5 weitere Nutzer** neben dir, die du im Dashboard einträgst. Zum gemeinsamen Spielen an deinem iPad braucht niemand sonst ein Konto.
- **Limit an Anfragen:** Spotify nennt die Höhe nicht. Ist es erreicht, sagt die App, ab wann es wieder geht.
- **Alle 180 Tage neu anmelden.**
- **Timer im Hintergrund:** Ist die App nicht offen, hält iPadOS die App an. Die Musik stoppt dann erst, wenn du zurückkommst.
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

- **36 Regel-Tests:** Titel, Doppelte, Jahre, Serie, Links, Geräte, Hinweise, falsche Antworten, Lyrics-Zeilen, Farben mit Kontrast, Mischen. Neu: Song-Vergleich und die Statistik mit drei verschieden großen Playlists.
- **198 Tests in WebKit** (dem Browser hinter Safari) als Home-Bildschirm-App, davon 34 neu:
  - **Relinking nachgebaut:** Spotify spielt eine andere Nummer, mit und ohne `linked_from`, mit anderem Titel, mit verspäteter Antwort. Dazu gesperrte Songs, die Spotify erst annimmt und dann nicht spielt.
  - **Start mit geschlossenem Spotify:** kein Gerät, Serverfehler, langsame Antwort, Rückkehr aus Spotify, Split View.
  - **Cover im Vollbild** in 8 Bildschirmgrößen, und dass es vor dem Aufdecken kein Cover gibt.
  - **Regler „Playlists ausgleichen“:** nur bei mehreren Playlists, Vorschau stimmt, bleibt gespeichert.
- **Ein Test schlug beim letzten Durchlauf einmal fehl** (Player-Leiste). Ursache war der Test selbst: Er verglich die Zeit, bevor der Spulbefehl gesendet war. Das habe ich nachgestellt, den Test strenger gemacht und ihn dreimal wiederholt, ohne Fehler.
- **Bilder von Version 5** einzeln durchgesehen: iPad quer und hoch, iPad mini, Split View, iPhones hoch und quer, auch mit extrem langen Namen.
- **Umstieg von Version 4:** Version 4 mit einer angefangenen Runde gestartet, dann Version 5 bereitgestellt. Die App wechselte nach 1,5 Sekunden von selbst. Runde, Playlist und Verlauf waren noch da.
- **Flug an die Schnur:** 6 Flüge, im Mittel 16 ms je Bild (60 fps), längstes Bild 32 ms. Gemessen ohne Grafikchip und ohne Bremse. Wie es sich auf deinem iPad anfühlt, zeigt erst dein Test.
- **Zufallstipper:** rund 450 zufällige Aktionen in 4 Bildschirmgrößen, mit App-Wechsel, Drehen und Netzausfall. Kein Absturz, keine Sackgasse.
- **Aus Version 3 und 4, nicht wiederholt:** Flug mit gebremster Rechenleistung, und alle Server gleichzeitig hängend (jede Ladeanzeige endete nach spätestens etwa 20 Sekunden).

## Entscheidungen

- **Name „Music“** auf deinen Wunsch, bis Version 4 „Jahrgang“. Der alte Name steckt noch unsichtbar in den Namen der gespeicherten Daten, sonst wären deine Playlists nach dem Update weg.
- **Design „Radio-Skala“:** Von drei Richtungen ist es die ruhigste ([Vergleich](docs/design/1-drei-richtungen.jpg)). Aus der zweiten kommt das Aufdecken mit dem großen farbigen Label.
- **Die Serie läuft über Runden hinweg weiter.** Liegt ihr daneben, geht die Flamme erst aus. Mit „gewusst“ rettet ihr sie noch, sonst beginnt sie beim nächsten Song bei 0.
- **Voller Ausgleich und keine Wiederholung** vertragen sich nur, solange kleine Jahrzehnte noch Songs haben. Sind alle 60er gespielt, kommen erst wieder welche, wenn der ganze Pool durch ist.
- **Playlists ausgleichen steht auf 85, nicht auf 100:** So kommt eine große Playlist noch etwas öfter dran, verdrängt die kleinen aber nicht.
- **Das Vollbild zeigt nur das Cover,** ohne Titel darunter und ohne Schatten oder Logo darauf. Spotify verlangt, dass nichts auf dem Cover liegt.
- **Nicht abspielbare Songs** stehen nicht im Rückblick und nicht im Verlauf, denn ihr habt sie nie gehört.
- **Serie und Bestwert zählen je Modus getrennt**, ebenso, welche Songs schon dran waren.
- **Falsche Antworten** kommen aus derselben Playlist und möglichst aus einer ähnlichen Zeit. Hat sie weniger als 4 Songs, hilft die übrige Auswahl aus.
- **Das Herz fragt nur eine Erlaubnis zusätzlich an:** private Playlists ändern, oder öffentliche, falls dein „Music“ öffentlich ist. Es fasst nur diese eine Playlist an.
- **MusicBrainz und LRCLIB bekommen nur** ISRC, Titel, Künstler, Album und Länge. Der Browser schickt dabei automatisch die Adresse der App mit, also `rubexskill.github.io`. In Version 1 stand hier „ohne deinen Namen“, das war nicht ganz richtig: Dein GitHub-Name steckt in der Adresse.
- **Lyrics bei „Jahr raten“ ersetzen die Platte,** nicht die Karte: Die Platte ist nach dem Aufdecken nur noch Schmuck, die Karte an der Schnur nicht.
- **Token** liegen verschlüsselt auf dem Gerät. „Alle Daten löschen“ entfernt alles.

## Für spätere Änderungen

- Bei jeder Änderung die Zahl in `version.js` erhöhen, sonst kommt sie nicht auf iPad und iPhone an. Die App lädt neue Versionen selbst und wechselt nur auf der Startseite.
- Im Repo liegt noch der Branch `claude/hopeful-euler-xa4i3n` mit einer früheren Variante („Zeitrille“, mit Punkten). Ich habe ihn nicht angefasst.
