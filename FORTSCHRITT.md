# Jahrgang: Fortschritt

Stand: 29. Dezember 2026, **Version 2**. Dein Feedback vom iPad ist komplett eingebaut (Punkte A bis G). Getestet ist alles mit nachgebautem Spotify und nachgebauten Lyrics. **Noch nicht getestet:** echtes iPad, echtes Spotify-Konto, AirPlay und Sonos. Das geht nur bei dir, die Liste dafür steht unter 2.

> **Vorab, bitte lesen:** Spotifys Regeln für Entwickler verbieten Spiele, wörtlich „Do not create a game, including trivia quizzes“. Neu in Version 2: Sie verbieten auch, Spotify-Inhalte mit **Songtexten** anderer Dienste zu verbinden. Beides gilt auch privat. Technisch funktioniert es nach der aktuellen Doku trotzdem. Spotify kann deine Developer-App aber jederzeit sperren. Ob du das möchtest, entscheidest du. Ohne Lyrics spielst du im Modus „Jahr raten“.

![So sieht es aus](docs/design/2-fertig.jpg)

## Neu in Version 2

- **iPad:** Startseite mittig, Hintergrund bis zum Rand, kein Zoom, Kopfzeile fest, Hinweise wie „J _ _ _ _  B _ _ _ _“.
- **Karten** mit fester Farbe je Jahrzehnt, überall dieselbe ([Farbtafel](docs/design/3-farbtafel.jpg)).
- **Schnur:** Jede Karte fliegt nach dem Aufdecken an ihren Platz. Antippen zeigt Details und „Nochmal hören“. Am Ende gibt es sie als Bild.
- **Player-Leiste** mit Spulen, 15 Sekunden vor und zurück, Pause, Überspringen.
- **Bibliothek** für alle deine Playlists. Auswahl per Häkchen, speicherbar als Set.
- **Titel & Künstler:** zweiter Modus ohne Jahr, mit „gewusst“ oder 4 Antworten, danach laufen die Lyrics mit.
- **Herz:** speichert den Song in deiner Spotify-Playlist „Music“.

**So kommt Version 2 auf dein iPad:** Jahrgang mit Internet öffnen und kurz auf der Startseite lassen. Unten steht dann „Version 2“. Steht dort noch „Version 1“, die App einmal schließen und neu öffnen. **Lösch die App nicht vom Home-Bildschirm**, sonst sind Anmeldung, Playlists und Bestwert weg.

## 1. Anleitung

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

## 2. Bitte auf dem iPad testen

1. **Update:** Steht unten „Version 2“, und sind deine Playlists, Sets und der Bestwert noch da?
2. **Startseite:** Ist alles mittig, quer und hoch?
3. **Rand unten:** Ist der schwarze Streifen weg, auch hinter dem Home-Balken?
4. **Zoom:** Mit zwei Fingern ziehen und doppelt tippen. Bleibt alles gleich groß?
5. **Kopfzeile:** Bei „Playlists“ kräftig nach oben und unten wischen. Bleibt sie unter der Statusleiste stehen?
6. **Hinweise:** Bei „Künstler“ und „Titel“ tippen. Sind alle Wörter vollständig zu sehen?
7. **Karten:** Gefallen dir die acht Farben auf dem echten Bildschirm?
8. **Schnur:** Fliegt die Karte flüssig in ihre Lücke, und schwingt die Schnur schön nach?
9. **Schnur wischen und antippen:** Bei vielen Karten seitlich wischen. Eine Karte antippen, „Nochmal hören“, schließen. Läuft danach wieder der aktuelle Song?
10. **Spulen:** Balken ziehen, 15 Sekunden vor und zurück, Pause. Stimmt die Zeit mit Spotify überein?
11. **AirPlay:** In Spotify den Sonos-Lautsprecher **über AirPlay** wählen, dann eine Runde spielen. Bleibt der Ton dort, und klappen Pause, Spulen und Weiter?
12. **Sonos direkt:** Dasselbe mit dem Lautsprecher aus Spotifys eigener Geräteliste. Falls das nicht geht, sagt es die App.
13. **Bibliothek:** Playlist hinzufügen, umbenennen, neu laden, entfernen. Zwei ankreuzen und als Set speichern.
14. **Titel & Künstler:** Eine Runde mit „Gewusst?“ und eine mit „4 Antworten“.
15. **Lyrics:** Läuft die hervorgehobene Zeile passend mit? Über AirPlay kommt der Ton oft etwas später. Mit − und + unter dem Text gleichst du das aus.
16. **Herz:** Antippen, „Erlauben“, bei Spotify zustimmen. Steht der Song in „Music“? Nochmal tippen: Ist er wieder weg?
17. **Rückblick:** „Als Bild sichern“ antippen. Landet das Bild in Fotos?
18. **App-Wechsel:** Mitten im Song zu Spotify und zurück, danach die App wegwischen und neu öffnen. Geht es an derselben Stelle weiter?
19. **Split View:** Jahrgang neben eine andere App legen und die Größe ändern. Ist alles lesbar?
20. **iPhone:** Eine kurze Runde. Passt alles auch dort?

## 3. Was wegen Spotify nicht geht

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

- **29 Regel-Tests:** Titel, Doppelte, Jahre, Serie, Links, Geräte, Hinweise, falsche Antworten, Lyrics-Zeilen, Farben mit Kontrast. Das Mischen ist statistisch geprüft: Bei 80 % Songs aus den 2020ern kommt mit vollem Ausgleich jedes Jahrzehnt auf 10 % genau gleich oft dran (7000 Ziehungen).
- **102 Tests in WebKit** (dem Browser hinter Safari), als Home-Bildschirm-App, mit nachgebautem Spotify und nachgebauten Lyrics: Anmeldung, Bibliothek, Umzug der Daten von Version 1, komplette Runden in beiden Modi, Schnur, Spulen, Gerät bleibt gleich, Lyrics, Herz, App-Wechsel, rund 20 Fehlerfälle, Offline-Start, Updates.
- **Umstieg von Version 1:** Die veröffentlichte Version 1 mit Playlists, Sets, Bestwert und Verlauf gestartet, dann Version 2 bereitgestellt. Die App wechselte nach 1,5 Sekunden von selbst, alles war noch da.
- **12 Bildschirmgrößen:** iPad quer und hoch, iPad mini, Split View in drei Breiten, iPhones hoch und quer. In jeder Größe sucht ein Test auf allen Bildschirmen nach Überlappungen, abgeschnittenem Text, zu kleinen Knöpfen und verdeckten Eingabefeldern. Danach habe ich die Bilder selbst durchgesehen.
- **Flug an die Schnur** in iPad-Größe gemessen: im Mittel 16,6 ms je Bild (60 fps). 2 bis 3 von rund 270 Bildern dauerten länger, das längste 78 ms. Es liegt genau vor dem Abflug, wenn die Karte noch steht. Wie es sich auf dem iPad anfühlt, zeigt erst dein Test.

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
