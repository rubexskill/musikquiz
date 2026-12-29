# Music: Fortschritt

Stand: 30. Dezember 2026, **Version 10**. Getestet ist mit nachgebautem Spotify in WebKit als Home-Bildschirm-App, auch mit dem Umstieg einer Endlos-Runde aus Version 4. **Nicht getestet:** echtes iPad, echtes Spotify-Konto, AirPlay, Sonos und die Suche nach den Hits im echten Spotify. Dafür ist die Prüfliste da.

> **Vorab, bitte lesen:** Spotifys Regeln für Entwickler verbieten Spiele, wörtlich „Do not create a game, including trivia quizzes“. Sie verbieten auch, Spotify-Inhalte mit **Songtexten** anderer Dienste zu verbinden. Beides gilt auch privat. Technisch funktioniert es trotzdem. Spotify kann deine Developer-App aber jederzeit sperren. Ob du das möchtest, entscheidest du.

![So sieht es aus](docs/design/2-fertig.jpg)

## Neu in Version 10

Version 10 kommt in Teilen. Fertige Punkte sind sofort live, die Liste hier wächst mit.

### Teil 1: Party-Modus mit Beamer

**1. Technik: Wie iPad und Handys miteinander reden**

- **Du musst nichts einrichten.** Kein Konto, kein Server, keine Kosten.
- **So geht es:** iPad und Handys schicken sich kurze Nachrichten über öffentliche Vermittler im Internet (Technik: MQTT über WebSocket). Drei unabhängige laufen gleichzeitig: [EMQX](https://www.emqx.com/en/mqtt/public-mqtt5-broker), [Mosquitto](https://test.mosquitto.org/) und [shiftr.io](https://www.shiftr.io/try). Solange einer davon geht, läuft die Party.
- **Datensparsam:** Alles ist auf den Geräten verschlüsselt. Den Schlüssel ergibt der Code im QR-Code, die Vermittler sehen nur Zeichensalat. Dort wird nichts abgelegt. Wie bei jeder Internetseite sehen sie die Internet-Adresse der Geräte.
- **Warum nicht etwas anderes?**

| Weg | Warum nicht |
| --- | --- |
| WebRTC (Geräte direkt verbunden) | Scheitert oft, wenn ein Handy im Mobilfunk oder im Gäste-WLAN ist. Dagegen hilft nur ein Zusatzdienst mit Konto. |
| Supabase | Legt [kostenlose Projekte nach einer Woche ohne Nutzung still](https://supabase.com/docs/guides/platform/free-project-pausing). Für eine Party alle paar Wochen unbrauchbar. |
| Firebase | Zuverlässig und [gratis bis 100 Geräte](https://firebase.google.com/pricing), aber du bräuchtest ein Google-Projekt und müsstest Regeln einrichten. Das wäre der Plan B. |

- **Ehrlich:** Die drei Vermittler sind kostenlose Dienste zum Ausprobieren. Niemand garantiert, dass sie immer laufen. Deshalb sind es drei. Von hier aus konnte ich nur shiftr.io echt testen, hin und zurück in etwa 0,25 Sekunden. Die beiden anderen sind von meinem Testrechner aus gesperrt und nur nachgebaut getestet.

**2. Ein Handy als Fernbedienung**

- Auf der Startseite gibt es neben „Runde starten“ den Knopf **„Mit Handys“**. Dort „Ein Handy für alle“ wählen, dann erscheint der QR-Code groß auf dem Beamer.
- Das Handy scannt ihn mit der Kamera und ist verbunden. Kein Spotify, keine App, kein Konto.
- Auf dem Handy liegen dieselben Bausteine wie auf dem iPad: Jahresrad, Hinweise, Aufdecken, die ganze Player-Leiste, Weiter, Herz, „gewusst“ und Zwischenstand. Auch „Titel & Künstler“ mit vier Antworten geht so. Das iPad lässt sich weiter ganz normal bedienen, beide bleiben gleich.
- Am Beamer sieht alles aus wie bisher, nur sind Jahr, Ergebnis, Titel, Karten und Lyrics größer. Das gilt für das iPad im Querformat.
- In einer laufenden Runde: X antippen, „Mit Handys spielen“. Das Handy-Symbol oben links zeigt den QR-Code jederzeit noch einmal, zum Beispiel wenn ein Akku leer ist.
- Reißt die Verbindung ab, verbindet sich alles von selbst neu, und der letzte Tipp kommt nach. Nach einer Pause geht es ohne neuen QR-Code weiter.

**3. Jeder mit eigenem Handy**

- Unter „Mit Handys“ die zweite Karte wählen, dazu **„Gegen Freunde“** (mit Punkten) oder **„Locker“**. Alle scannen denselben QR-Code und geben kurz einen Namen ein.
- Auf dem Handy sind nur das Jahresrad und die Schnur mit den bisherigen Songs. „Fertig“ gibt den Tipp ab, bis zum Aufdecken lässt er sich noch ändern. Am Beamer steht, wer schon getippt hat, aber nicht was.
- **Aufgedeckt wird,** wenn alle fertig sind oder du auf dem iPad „Aufdecken“ antippst. Dann zählt auch ein gedrehtes Rad ohne „Fertig“.
- **Gegen Freunde:** Genau getroffen gibt 10 Punkte, jedes Jahr daneben einen weniger. Am Ende steht eine Rangliste. Korrigierst du später ein Jahr, stimmen die Punkte sofort.
- **Locker:** Am Beamer steht etwa 8 Sekunden, wer am nächsten dran war. Nur dieses Handy zeigt „Du warst am nächsten!“. Bei Gleichstand gilt es für alle, die gleich nah dran waren.
- **Weiter geht es,** wenn alle „Weiter“ getippt haben. So lange läuft die Musik, und am Beamer ist zu sehen, wer schon so weit ist. Dein „Weiter“ auf dem iPad geht immer.
- Ist ein Handy weg (Akku leer), wartet die Runde nach spätestens 30 Sekunden nicht mehr darauf. Wer später kommt, scannt über das Handy-Symbol oben links. Antippen eines Namens auf dem iPad nimmt jemanden heraus.
- Geraten wird in dieser Spielart immer das Jahr. Eure gemeinsame Serie und die Trefferquote in der Statistik bleiben davon unberührt.
- Bis zu 24 Handys. Geprüft mit 12, ab 9 rücken die Namen enger zusammen.

**Bitte prüfen, Teil 1:**

1. iPad an den Beamer, Runde mit einem Handy spielen. Ist alles von hinten gut lesbar?
2. Reagiert das Handy schnell genug, auch im Mobilfunk statt im WLAN?
3. Handy kurz sperren und wieder öffnen: Ist es nach ein paar Sekunden wieder verbunden?
4. Mit zwei oder mehr Handys „Gegen Freunde“ und „Locker“ je ein paar Songs spielen. Fühlt sich das Tempo richtig an, oder springt es zu schnell weiter?

### Teil 2: Kleinigkeiten

**4. Rahmen um die neue Karte**

- Statt des gelben Rahmens hat die neu aufgedeckte Karte jetzt einen **hellen Rand mit leichtem Leuchten**. Dazwischen liegt ein schmaler dunkler Spalt. Dadurch hebt er sich von jeder Jahrzehnt-Farbe ab, auch von Gelb und Türkis.

## Neu in Version 9: Spielstände, Fortschritt, bekannte Hits

![Offene Runden, bekannte Hits, Prozent im Spiel und das iPhone](docs/design/9-neu.jpg)

**1. Mehrere Spielstände**

- **Die Startseite zeigt alle offenen Runden,** die zuletzt gespielte oben: Name, Prozent, Modus, Songs und „Zuletzt heute, 21:14“. Antippen spielt weiter.
- **Drei Punkte daneben:** Weiterspielen, Auswahl anpassen, Zwischenstand, Umbenennen, Runde beenden, Löschen. Löschen fragt nach. Verlauf und Statistik behalten die gespielten Songs.
- **„Neue Runde“ beendet nichts mehr.** Die andere Runde wird geparkt, mit Schnur, Serie, Song, Stelle im Song, eurem Tipp, Hinweisen, Auswahl und Spielzeit.
- Ohne Namen heißen sie „Runde 1“, „Runde 2“ und so weiter.
- **Deine Endlos-Runde aus Version 4 ist jetzt „Runde 1“,** vollständig. Zur Sicherheit liegt auf dem Gerät zusätzlich eine Kopie, wie sie vor dem Update war.
- **Jede Runde hat ihre eigene Auswahl und ihre eigene Serie.** Beim Start nimmt eine Runde die freie Serie mit, am Ende gibt sie ihre zurück. Der Bestwert gilt weiter für alle.
- **Geändert:** „Playlists“ unten auf der Startseite gilt jetzt für neue Runden. Eine offene Runde änderst du über die drei Punkte oder im Spiel über X.
- Beim Öffnen springt die App nur noch ins Spiel, wenn du mittendrin warst oder nur eine Runde offen ist.
- Ist der Speicher voll, startet keine neue Runde, und die alte bleibt heil.

**2. Fortschritt in Prozent**

- Klein neben der Songnummer, in der Rundenliste und beim Anpassen unten: gespielte Songs von allen Songs der Auswahl.
- Er rechnet sofort neu, wenn ihr Playlists, Hits oder den Zeitraum ändert. Dann kann die Zahl auch kleiner werden.
- Bei 10 oder 20 Songs bezieht er sich auf diese Länge. Doppelte Songs zählen einmal, ausgeschlossene gar nicht.

**3. Bekannte Hits**

- **Unter „Playlists“ stehen jetzt Jahrzehnte von 50er bis 2020er.** Antippen genügt. Dazu 10, 25, 50 oder alle (100) je Jahrzehnt.
- **„Anteil Hits“ von 0 bis 100 %,** die Zahl steht am Regler. 30 % heißt: Etwa 30 % der Songs sind Hits. Ohne Playlists sind es immer 100 %.
- Alles geht auch mitten in der Runde und gilt ab dem nächsten Song. Ein Set merkt sich die Hits mit.
- Nach dem Aufdecken steht „Aus Hits 80er“. In Statistik, Verlauf und Fortschritt zählen Hits wie andere Songs.
- **Woher die Listen kommen:** 880 Songs, 110 je Jahrzehnt, automatisch zusammengestellt aus drei Jahrescharts, nachgelesen bei Wikipedia:
  - [Deutschland](https://de.wikipedia.org/wiki/Liste_der_Nummer-eins-Hits_in_Deutschland_(1984)): Jahreshitparaden und Nummer-eins-Hits (Musikmarkt, Media Control, GfK Entertainment), 1954 bis 2025
  - [USA](https://en.wikipedia.org/wiki/Billboard_Year-End_Hot_100_singles_of_1984): Billboard Year-End Hot 100, 1956 bis 2025
  - [Großbritannien](https://en.wikipedia.org/wiki/List_of_UK_top-ten_singles_in_1984): Official Charts, Top Ten, 1953 bis 2025
- Abwechselnd steht dort der stärkste Hit insgesamt und der stärkste in Deutschland. Weihnachtslieder sind weggelassen. Die 50er sind am dünnsten belegt, weil es damals kaum Jahrescharts gab.
- **Suche bei Spotify:** Laut [Spotifys Änderungsliste vom Dezember 2026](https://developer.spotify.com/personal/documentation/web-api/references/changes/december-2026) dürfen private Apps suchen, mit [höchstens 10 Treffern je Anfrage](https://developer.spotify.com/documentation/web-api/reference/search). Jeder Hit wird einmal gesucht und dann gemerkt. Das läuft nebenher, während ihr spielt langsamer.
- **Findet Spotify einen Hit nicht, rückt der nächste nach.** Karaoke-, Live- und Cover-Fassungen nimmt die App nicht.
- **Jahre** prüft wie immer MusicBrainz. Später als sein erstes Jahr in den Charts kann ein Hit nicht erschienen sein, das nutzt die App als Grenze.
- **Ehrlich:** Mit dem echten Spotify konnte ich die Suche nicht testen. Als Ersatz habe ich alle 880 Titel bei Deezer gesucht, rund 835 fanden sich mit der passenden Aufnahme. Sperrt Spotify die Suche, sagt es die App, und eure Playlists laufen normal weiter.

## Neu in Version 8: nur noch Songs aus euren Playlists

**Was dahintersteckte.** Dein Verdacht stimmt zum Teil. Ich habe Autoplay nachgebaut und drei Ursachen gefunden:

1. **Fremde Musik lief einfach weiter.** Die App merkte zwar meist, dass in Spotify etwas anderes lief, stoppte es aber nicht. Das passierte am Songende ohne „Wiederholen“, nach „Weiter“ am Kopfhörer oder Sperrbildschirm und bei Songs, die Spotify hier nicht spielt.
2. **Zu lockerer Vergleich.** Direkt nach dem Start reichten derselbe Künstler und fast dieselbe Länge. So konnte ein Song vom Autoplay als eurer durchgehen, passend zu „oft von passenden Künstlern“.
3. **Veraltete Playlists.** Die App las eine Playlist nur beim Hinzufügen und bei „Neu laden“. Songs, die ihr in Spotify herausgenommen habt, kamen hier weiter dran, auch auf den Karten.

Titel, Karte und Wertung kamen immer vom gezogenen Song, nie aus Spotifys Wiedergabe. **Steht ein fremder Titel auf der Karte, ist deshalb Ursache 3 am wahrscheinlichsten.** Welche es bei dir war, kann ich von hier nicht sehen.

**1. Nur der gezogene Song**

- Verglichen wird über Nummer, bekannte Zweitnummern und ISRC. Einzige Ausnahme: gleicher Titel vom selben Künstler in gleicher Länge, denn so sehen ausgetauschte Ausgaben desselben Songs aus. Künstler und Länge allein reichen nie.
- **Läuft etwas Fremdes, startet sofort wieder euer Song,** an derselben Stelle. Bemerkt wird es bei der nächsten Nachfrage, also **nach höchstens etwa 6 Sekunden**. Schneller geht es nicht, weil Spotify sich nicht von selbst meldet.
- Drängelt sich viermal in einer Minute etwas dazwischen, geht die Musik aus, und ein Hinweis erklärt es.
- Den nächsten Song zieht immer die App. Spotifys „nächster Song“ wird nirgends benutzt.
- **Ausnahme:** Habt ihr in der App Pause gemacht und hört in Spotify selbst etwas, bleibt das in Ruhe.

**2. Kein Autoplay am Ende**

- „Wiederholen“ ist beim Spielen an. Schaltet Spotify es aus, schaltet die App es wieder ein.
- Der Song steht jetzt achtmal im Startbefehl. Geht „Wiederholen“ nicht oder ist die App im Hintergrund, kommt derselbe Song noch einmal. Dasselbe gilt für „Weiter“ am Kopfhörer.
- Geht „Wiederholen“ nicht und ist die App offen, hält sie knapp 2 Sekunden vor dem Ende an.

**3. Woher der Song kommt**

- Nach dem Aufdecken steht klein unter dem Künstler „Aus Party, Deutsch“, bei mehreren alle ausgewählten. Genauso im Blatt zur Karte an der Schnur, im Rückblick und im Verlauf. Ist es sehr eng, steht die volle Liste im Blatt zur Karte.

**4. Fremde Songs von früher**

- Der Verlauf markiert Songs, die in keiner eurer Playlists stehen. In der Statistik zählen sie nicht mehr mit. Mit „Entfernen“ löscht ihr sie nach einer Nachfrage endgültig. Von selbst gelöscht wird nichts.
- **Grenzen:** Was Spotify damals wirklich gespielt hat, wurde nie gespeichert. Und Songs aus der Zeit vor Version 6, deren Playlist ihr inzwischen aus der App entfernt habt, sehen auch fremd aus. Fügt ihr die Playlist wieder hinzu, zählen sie wieder.
- Karten in der laufenden Runde bleiben hängen, damit nichts verloren geht. Im Blatt zur Karte steht dann, dass der Song in keiner Playlist steht.

**5. Playlists bleiben aktuell**

- Die App fragt beim Öffnen und nach der Rückkehr aus Spotify kurz nach, ob sich die ausgewählten Playlists geändert haben, höchstens alle 5 Minuten. Nur dann liest sie neu. Beim ersten Start von Version 8 liest sie jede ausgewählte Playlist einmal neu.
- **Neu in den Einstellungen:** „Tipp: Autoplay in Spotify ausschalten“, mit dem Weg dorthin. Laut Nutzern in Spotifys Forum greift der Schalter auf Lautsprechern wie Sonos nicht immer.

## Neu in Version 7

**1. Zwischenstand**

- **Im Spiel:** X oben links, dann „Zwischenstand“. **Auf der Startseite:** drei Punkte neben der Runde, dann „Zwischenstand“.
- Er zeigt den ganzen Rückblick bis jetzt: Zahlen, Schnur, beste und schlechteste Schätzung, Jahrzehnte. „Als Bild sichern“ geht auch hier.
- **Er ändert nichts an der Runde.** „Weiterspielen“ führt zum selben Song, mit eurem Tipp und euren Hinweisen. Lief die Musik, hält sie so lange an und geht danach an derselben Stelle weiter. Auch ein Zeitlimit wartet.
- **Der Song, den ihr gerade ratet, wird nicht verraten.** Ist er schon aufgedeckt, zählt er mit.
- **Deine Runde aus Version 4** steht vollständig drin, nur die Spielzeit ist teils geschätzt.

**2. Runde beenden**

- Den Knopf gab es schon: im Spiel über X, er hieß „Runde beenden und zurückblicken“. Jetzt heißt er „Runde beenden“ und steht auch auf der Startseite hinter den drei Punkten. Er fragt einmal nach und zeigt dann den endgültigen Rückblick.
- Er erscheint, sobald ein Song aufgedeckt ist, in jeder Runde und nicht nur bei „Endlos“.
- **Selbst gefunden und behoben:** Bei sehr langen Runden hätte das Bild leer bleiben können, weil Safari die Bildgröße begrenzt. Jetzt wird es etwas kleiner gerechnet.

## Neu in Version 6

**1. Laufende Runde anpassen**

- **Im Spiel:** X oben links, dann „Auswahl anpassen“. Lief die Musik, geht sie danach von selbst weiter. **Auf der Startseite:** drei Punkte neben der Runde, dann „Auswahl anpassen“.
- Es öffnet sich die bekannte Playlist-Ansicht mit einem Hinweis oben, dass gerade eine Runde läuft. Dort könnt ihr Playlists an- und abwählen und Zeitraum, „Jahrzehnte ausgleichen“ und „Playlists ausgleichen“ verstellen.
- **Es gilt ab dem nächsten Song.** Der laufende Song und sein Jahresrad bleiben. Schnur, Serie und Position bleiben auch.
- **Gespielte Songs kommen nicht wieder,** auch nicht, wenn dieselbe Aufnahme in einer anderen Playlist unter anderer Nummer steht. Erst wenn die ganze Auswahl durch ist, wird neu gemischt.
- **Deine Runde aus Version 4 läuft weiter** und lässt sich genauso anpassen.
- Wählt ihr alles ab, behält die Runde ihre letzten Playlists. Ein gespeichertes Set ändert sich nicht, wenn ihr nur die Runde anpasst.
- **Selbst gefunden und behoben:** Habt ihr die Playlist einer laufenden Runde aus der App entfernt, wurde die Runde bisher beendet. Auch „Auswahl anpassen“ bei „Kein Song passt“ warf sie weg. Jetzt bleibt sie, und ihr wählt etwas anderes aus.

**2. Rückblick**

- **Jahr raten:** längste Serie, Spielzeit, Songs, auf ±2 Jahre getroffen, genau getroffen, Jahre daneben im Schnitt. Darunter die Schnur, die beste und die schlechteste Schätzung und die gespielten Jahrzehnte.
- **Titel & Künstler:** dasselbe mit Titel, Künstler und beides „gewusst“, oder „richtig“ bei 4 Antworten.
- „Als Bild sichern“ macht daraus ein Bild mit Schnur, Zahlen und Jahrzehnten. Das geht jetzt auch bei „Titel & Künstler“.

**3. Statistik**

- Neuer Knopf „Statistik“ auf der Startseite: Spielzeit, Runden, Songs und Herz-Songs über alles. Darunter je Modus Treffer, Schnitt, beste Serie, stärkstes und schwächstes Jahrzehnt und die Entwicklung. Ganz unten die meistgespielten Playlists.
- **Diagramm:** ein Balken je Tag, an dem ihr gespielt habt. Ab 15 Tagen sind es Wochen, später Monate. Antippen oder mit dem Finger darüberfahren zeigt den genauen Wert, „Songs“ schaltet um auf die Anzahl.
- **Dein bisheriger Verlauf zählt mit.** Diese Grenzen hat er:
  - **Spielzeit und Zahl der Runden** wurden bis Version 5 nicht gespeichert. Sie sind aus den Uhrzeiten im Verlauf geschätzt, und das steht auch dort.
  - **Playlists:** Bei alten Songs kennt die App nur den Namen der Auswahl. Passt er zu keiner Playlist, zählt der Song anteilig zu jeder, in der er heute steht.
  - **„Gewusst“ bei „Titel & Künstler“** wurde nicht gespeichert. Alte Songs zählen dort nur bei der Anzahl. Ausnahme: deine laufende Runde, da ist es noch bekannt.
- **Spielzeit ab jetzt:** zählt, solange der Spielbildschirm offen ist. Kurze App-Wechsel zählen mit. Nach 10 Minuten ohne Tippen hält die Uhr an, bis ihr wieder tippt.

## Bitte auf dem iPad prüfen

**So kommt Version 9 aufs iPad:** In der laufenden Runde X antippen, „Pause machen, Stand bleibt“, dann mit Internet kurz auf der Startseite bleiben. **Lösch die App dabei nicht**, sonst sind Runden, Anmeldung, Playlists und Bestwert weg.

**Neu in Version 9**

1. **Update:** Steht unten „Version 9“, und heißt deine alte Endlos-Runde jetzt „Runde 1“? Stimmen Songzahl, Schnur und Serie?
2. **Zweite Runde:** „Neue Runde“, ein paar Songs spielen, X, „Pause machen, Stand bleibt“. Dann „Runde 1“ antippen: Kommt derselbe Song an derselben Stelle?
3. **Drei Punkte neben einer Runde:** Umbenennen, Zwischenstand und Auswahl anpassen ausprobieren. Findest du alles schnell?
4. **Prozent:** Steht die kleine Zahl oben im Spiel neben „Song 12“ unauffällig genug? Ändert sie sich, wenn du eine Playlist dazunimmst?
5. **Hits suchen, der wichtigste Test:** „Playlists“, unter „Bekannte Hits“ 80er antippen. Läuft „Hits werden bei Spotify gesucht“ hoch? **Kommt stattdessen eine Meldung, schick sie mir bitte.**
6. **Richtige Songs:** Sind es die bekannten Originale? Falls eine Neuaufnahme oder Live-Fassung kommt, sag mir bitte den Titel.
7. **Anteil Hits:** Regler auf 30 %, eine Runde spielen. Steht nach dem Aufdecken bei etwa jedem dritten Song „Aus Hits 80er“?
8. **Mitten in der Runde:** X, „Auswahl anpassen“, ein Jahrzehnt dazu, „Fertig“. Kommen ab dem nächsten Song auch Hits?
9. **Nur Hits:** Alle Playlists abwählen und nur Jahrzehnte nehmen. Startet die Runde?
10. **Auswahl der Hits:** Kennt ihr die meisten? Wenn zu viele unbekannt sind, probier 10 oder 25 je Jahrzehnt, oder sag mir, welche raus sollen.
11. **iPhone:** Ist die Liste mit mehreren Runden gut lesbar?

**Noch offen aus Version 8**

12. **Update:** Kommt kurz danach vielleicht „… abgeglichen: … entfernt“? Dann waren Playlists veraltet. **Sag mir bitte die Zahl**, sie zeigt, ob das die Ursache war.
13. **Ein paar Songs spielen:** Kommt noch einer, der in keiner Playlist steht? Dann schau, was klein unter dem Künstler steht, und schick mir Titel und Playlist.
14. **Weiter am Kopfhörer oder Sperrbildschirm:** Mitten im Song „Weiter“ tippen. Kommt derselbe Song noch einmal von vorn?
15. **Fremder Song:** Während ein Song läuft, in Spotify einen anderen antippen und zurückkommen. Startet euer Song nach ein paar Sekunden von selbst wieder?
16. **Songende:** Einen Song bis zum Schluss laufen lassen, auch mit der App im Hintergrund und über AirPlay oder Sonos. Bleibt es beim selben Song?
17. **Playlist-Name:** Steht er nach dem Aufdecken, im Blatt zur Karte und im Verlauf? Stimmt er?
18. **Fremde Songs im Verlauf:** Stehen dort markierte Songs? Schau sie dir mit „Nur diese zeigen“ an, bevor du „Entfernen“ tippst.
19. **Playlist ändern:** In Spotify einen Song aus einer Playlist nehmen, nach 5 Minuten zur App zurück. Stimmt die Zahl der Songs?
20. **Autoplay:** Stimmt der Weg im Tipp in den Einstellungen mit deiner Spotify-App überein?

**Noch offen aus Version 7**

21. **Update:** Ist deine Runde nach dem Update noch da?
22. **Zwischenstand im Spiel:** Mitten in einem Song X, „Zwischenstand“. Sind alle Songs deiner alten Runde an der Schnur?
23. **Weiterspielen:** Kommt derselbe Song mit deinem Tipp zurück, und läuft die Musik an derselben Stelle weiter?
24. **Am nächsten Tag:** Zwischenstand ansehen, App schließen, morgen weiterspielen. Stimmt alles noch?
25. **Bild:** Im Zwischenstand „Als Bild sichern“. Landet es in Fotos, auch bei deiner langen Runde?
26. **Runde beenden:** Erst antippen, wenn die Runde wirklich vorbei sein soll. Kommt die Nachfrage und dann der Rückblick?

**Noch offen aus Version 6**

27. **Update:** Steht in der Mitte noch deine Runde mit „Weiterspielen“?
28. **Runde fortsetzen:** Sind Schnur, Serie und Songnummer wie vorher?
29. **Playlist dazunehmen:** Mitten in einem Song X, „Auswahl anpassen“, eine Playlist ankreuzen, „Fertig“. Läuft derselbe Song weiter, und kommen danach auch Songs aus der neuen Playlist?
30. **Zeitraum ändern:** Zum Beispiel ab 1980. Zeigt das Jahresrad beim nächsten Song den neuen Zeitraum?
31. **Von der Startseite:** Pause machen, drei Punkte neben der Runde, „Auswahl anpassen“, eine Playlist abwählen, „Weiterspielen“. Passt es?
32. **Rückblick:** Runde beenden. Stimmen die Zahlen? Bei der alten Runde steht „geschätzt“ unter der Spielzeit.
33. **Bild:** „Als Bild sichern“ in beiden Modi. Landet es in Fotos, und gefällt es dir?
34. **Statistik:** Passen Songs und Trefferquote zu deinem Gefühl? Ist die geschätzte Spielzeit ungefähr richtig? Stimmt die Zahl der Herz-Songs?
35. **Diagramm:** Einen Balken antippen und mit dem Finger darüberfahren. Ändert sich der Text darüber?

**Noch offen aus Version 5**

36. **Alte Songs:** Eine Runde mit der Playlist, bei der es hing. Laufen die Songs über 0:02 hinaus weiter, ohne „In Spotify läuft gerade etwas anderes“?
37. **Nicht abspielbar:** Auf der Startseite ein paar Sekunden warten, dann „Playlists“, „…“ bei einer alten Playlist. Steht dort, wie viele Songs hier nicht abspielbar sind? In Spotify sind solche Songs grau.
38. **Hinweis:** Kommt oben „Nicht abspielbar, übersprungen“, sag mir bitte, welcher Song es war und ob er in Spotify normal läuft.
39. **Etwas anderes antippen:** In der App Pause tippen, dann in Spotify etwas anderes hören und zurückkommen. Bleibt deine Musik in Ruhe, mit dem Hinweis, dass etwas anderes läuft?
40. **Cover:** Aufdecken, Cover antippen. Ist es groß und scharf, und geht es weich auf und zu? Dann dasselbe über eine Karte an der Schnur und im Verlauf, iPad quer und hoch, und auf dem iPhone.
41. **Kaltstart:** Spotify ganz schließen, dann „Runde starten“. Spotify öffnen, einen Song antippen, zurück. Startet die Musik von selbst, ohne „Spotify hat gerade ein Problem“?
42. **Mischen:** Eine große und zwei kleine Playlists ankreuzen. Den neuen Regler ganz nach links und rechts ziehen: Passen die Balken zu dem, was du erwartest?
43. **Runde mit drei Playlists:** Kommen die kleinen jetzt oft genug dran? Falls nicht, sag mir, wo der Regler stehen sollte.
44. **Name, nur wenn du willst:** In Safari noch einmal „Zum Home-Bildschirm“. Heißt das neue Symbol „Music“? Lösch das alte erst, wenn im neuen alles eingerichtet ist.

**Noch offen aus Version 4**

45. **Mitlaufen:** Passt nach dem Aufdecken die helle Zeile zur Musik? Falls nicht: mit − oder + verschieben.
46. **Von Hand und Springen:** Hoch und runter wischen, 15 Sekunden springen, eine Zeile antippen. Folgt der Text jedes Mal?
47. **iPhone:** Ist der Text groß genug, und sind dir die Karten an der Schnur noch groß genug?

**Noch offen aus Version 3**

48. **Schleier:** Läuft der Hintergrund oben nahtlos weiter, auch über dem Anfang der Schnur? Falls nicht, hilft vielleicht ein neues Symbol (Punkt 44), denn iPadOS liest eine der Einstellungen nur beim Hinzufügen. Sag mir dann auch deine iPadOS-Version.
49. **Flug an die Schnur:** Fliegt die Karte ohne Ruck los, auch bei der zehnten Karte?
50. **App beenden:** Mitten in der Runde wegwischen und neu öffnen. Ist die Runde noch da? Ist in Spotify „Wiederholen“ aus, wenn du sie beendest?
51. **AirPlay:** In Spotify einen Lautsprecher über AirPlay wählen. Startet jeder Song nur einmal, und klappen Pause und Spulen?
52. **Sonos direkt:** Dasselbe mit dem Lautsprecher aus Spotifys Geräteliste. Falls Spotify das sperrt, sagt es die App.
53. **Schlechtes Netz:** Flugmodus an, „Weiter“ tippen, Flugmodus aus. Geht es von selbst weiter?
54. **Große Playlist:** Eine mit 500 oder mehr Songs hinzufügen. Bleibt alles flott?

## Frühere Versionen

<details><summary>Was in Version 3, 4 und 5 neu war</summary>

### Version 5: alte Songs, Cover, Start, Name, Ausgleich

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
- **Von Spotify erstellte Playlists** („Today’s Top Hits“, „Mix der Woche“) sind für alle Apps gesperrt. Lösung: die Songs in eine eigene Playlist kopieren, oder die „Bekannten Hits“ nehmen.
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

**Version 9**

- **45 Regel-Tests und die ganze Suite mit 276 Tests in WebKit** als Home-Bildschirm-App. Neu:
  - **8 zu Spielständen und Fortschritt:** parken und genau dort weitermachen, Namen, Löschen, Beenden aus der Liste, eigene Auswahl je Runde, voller Speicher, App mitten im Wechsel beendet, Prozente nach jeder Änderung.
  - **6 zu Hits:** ohne Playlist, gemischt, mitten in der Runde dazu und weg, nicht gefundene Hits, gebremste und gesperrte Suche, falscher Zeitraum.
  - **4 Regel-Tests:** Anteil Hits in 24.000 Ziehungen nachgezählt, Listen geprüft, richtige Aufnahme, Jahr.
  - **Alle neuen Ansichten in 12 Bildschirmgrößen:** nichts überlappt, nichts ist hart abgeschnitten.
- **Im Gesamtlauf schlug ein Test fehl,** der Zwischenstand im Spiel. Er verlangte, dass sich an der Runde gar nichts ändert, das neue „zuletzt gespielt“ ändert sich aber mit Absicht. Ich habe ihn angepasst, danach lief er durch. Vorher hatte ich weitere alte Tests an die neue Startseite angepasst, zum Beispiel an die drei Punkte.
- **Flug an die Schnur:** 6 Flüge, im Mittel 16 ms je Bild (60 fps), längstes Bild 31 ms. Die Prozente rechnet die App bei 1.500 Songs in höchstens 9 ms aus.
- **Umstieg:** Eine in Version 4 begonnene Endlos-Runde lief über Version 8 bis Version 9. Songs, laufender Song, Spielzeit und Auswahl waren gleich, danach ließ sie sich neben einer zweiten Runde weiterspielen, anpassen und beenden.
- **Bilder einzeln durchgesehen:** iPad quer, kleines iPad quer, iPhone groß, klein und quer.

**Version 8**

- **Fehler zuerst nachgestellt:** Mit nachgebautem Autoplay spielte Version 7 in allen drei Versuchen einen fremden Song weiter (gesperrter Song, Songende ohne „Wiederholen“, „Weiter“ am Sperrbildschirm).
- **41 Regel-Tests und die ganze Suite mit 262 Tests in WebKit** als Home-Bildschirm-App, alle bestanden. 31 sind neu:
  - **19 zu Autoplay, Abgleich und Herkunft:** Songende mit und ohne „Wiederholen“, App im Hintergrund, App beendet, „Weiter“ am Sperrbildschirm, gesperrter Song mit ähnlichem Ersatz, ständiges Dazwischenfunken, geänderte Playlists, Playlist-Namen, fremde Songs markieren und entfernen.
  - **12 zum Aussehen,** einer je Bildschirmgröße, mit langen Playlist-Namen.
- **Geänderte Erwartung:** Tippt jemand mitten im Song in Spotify etwas anderes an, startet jetzt euer Song neu. Bisher blieb der fremde an. Zwei alte Tests habe ich dafür angepasst. Ein dritter prüfte den zu lockeren Vergleich und ist entfallen.
- **Umstieg:** Eine in Version 4 begonnene Runde lief über Version 7 bis Version 8. Songs und laufender Song waren gleich.
- **Bilder einzeln durchgesehen:** iPad quer, iPad mini, kleines iPad quer, iPhone groß, klein und quer.
- **Nicht prüfbar von hier:** wie das echte Spotify auf den achtfachen Song im Startbefehl reagiert. Lehnt es ihn ab, schickt die App ihn einzeln, das ist getestet.

**Version 7**

- **41 Regel-Tests und 152 Tests in WebKit** als Home-Bildschirm-App, alle bestanden. Das sind alle Testdateien, die Runde, Rückblick, Startseite, Statistik und Bildschirmgrößen betreffen. Die ganze Suite lief zuletzt bei Version 6.
- **8 Tests sind neu:** Zwischenstand im Spiel und von der Startseite, mit aufgedecktem und mit laufendem Song, am nächsten Tag, mit einer Runde aus Version 4, mit 250 Songs, mit Zeitlimit, und „Runde beenden“.
- **Umstieg:** Eine in Version 4 begonnene Runde lief über Version 6 bis Version 7. Songs und laufender Song waren gleich, der Zwischenstand zeigte alle Karten.
- **Bilder einzeln durchgesehen:** iPad quer, iPhone groß und klein, iPhone quer. Der Überlappungstest läuft in 12 Größen.

**Version 6**

- **41 Regel-Tests:** wie bisher Titel, Doppelte, Jahre, Serie, Mischen und mehr. Neu: Spielzeit, Rückblick, Statistik aus altem und neuem Verlauf, Zusammenfassen nach Tagen, Wochen und Monaten.
- **224 Tests in WebKit** (dem Browser hinter Safari) als Home-Bildschirm-App, davon 26 neu:
  - **Runde anpassen:** Playlist dazu und weg, Zeitraum und beide Regler, alles abgewählt, kein Song im Zeitraum, dieselbe Aufnahme in zwei Playlists, ein Set bleibt unverändert.
  - **Eine Runde, wie Version 4 sie speichert,** fortgesetzt und angepasst.
  - **Rückblick** in beiden Modi mit nachgerechneten Zahlen, **Statistik** mit altem Verlauf, mit 200 Abenden, leer und mit hängendem Speicher.
  - **Alle neuen Ansichten in 12 Bildschirmgrößen** mit langen Playlist-Namen: nichts überlappt, nichts ist abgeschnitten.
- **Im Gesamtlauf schlug ein Test fehl,** der Umzug von Version 1. Er erwartete, dass die Playlist-Ansicht die alte Auswahl zeigt statt die der laufenden Runde. Das ist jetzt so gewollt. Ich habe den Test angepasst, danach lief er durch.
- **Umstieg:** Version 4 mit einer angefangenen Runde gestartet, dann Version 5 und danach Version 6 bereitgestellt. Die App wechselte beide Male nach 1,5 Sekunden von selbst. Songs, laufender Song, Playlists und Verlauf waren gleich, und die Runde ließ sich anpassen.
- **Bilder einzeln durchgesehen:** iPad quer und hoch, iPad mini, iPhones hoch und quer, auch mit langen Songtiteln.
- **Flug an die Schnur:** 6 Flüge, im Mittel 16 ms je Bild (60 fps), längstes Bild 31 ms. Gemessen ohne Grafikchip. Wie es sich auf deinem iPad anfühlt, zeigt erst dein Test.
- **Zufallstipper:** rund 270 zufällige Aktionen auf iPad und iPhone mit App-Wechsel und Netzausfall. Kein Absturz, keine Sackgasse.

## Entscheidungen

- **Name „Music“** auf deinen Wunsch, bis Version 4 „Jahrgang“. Der alte Name steckt noch unsichtbar in den Namen der gespeicherten Daten, sonst wären deine Playlists nach dem Update weg.
- **Design „Radio-Skala“:** Von drei Richtungen ist es die ruhigste ([Vergleich](docs/design/1-drei-richtungen.jpg)). Aus der zweiten kommt das Aufdecken mit dem großen farbigen Label.
- **Jede offene Runde führt ihre eigene Serie.** Sonst würde eine Runde der anderen die Serie nehmen. Nach dem Ende läuft sie in der nächsten neuen Runde weiter. Liegt ihr daneben, geht die Flamme erst aus. Mit „gewusst“ rettet ihr sie noch, sonst beginnt sie beim nächsten Song bei 0.
- **Voller Ausgleich und keine Wiederholung** vertragen sich nur, solange kleine Jahrzehnte noch Songs haben. Sind alle 60er gespielt, kommen erst wieder welche, wenn der ganze Pool durch ist.
- **Ein Set bleibt, wie es ist,** wenn ihr nur die laufende Runde anpasst. Ohne laufende Runde ändern die Regler das ausgewählte Set, wie bisher.
- **Stärkstes und schwächstes Jahrzehnt** erscheinen erst ab je 3 Songs. Vorher wäre es Zufall.
- **Ein Spieleabend endet um 4 Uhr früh.** Was nach Mitternacht läuft, zählt noch zum Abend davor.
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
