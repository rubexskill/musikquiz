// Bekannte Hits je Jahrzehnt, die bekanntesten zuerst. Jede Zeile: Titel | Künstler | Jahr in den Charts. Es sind nur Fakten, keine Musik und keine Texte.
//
// Zusammengestellt aus den Tabellen dieser Jahrescharts, nachzulesen bei Wikipedia (Stand Dezember 2026):
//  - Deutschland: Jahreshitparaden (Top 10) 1959 bis 2025 und Nummer-eins-Hits 1954 bis 1958 und 1972 bis 2025, erhoben von Musikmarkt,
//    Media Control und GfK Entertainment. de.wikipedia.org/wiki/Liste_der_Nummer-eins-Hits_in_Deutschland_(JAHR)
//  - USA: Billboard Year-End Hot 100, 1956 bis 2025. en.wikipedia.org/wiki/Billboard_Year-End_Hot_100_singles_of_JAHR
//  - Großbritannien: Top Ten der Official Charts, 1953 bis 2025. en.wikipedia.org/wiki/List_of_UK_top-ten_singles_in_JAHR
//
// Reihenfolge: abwechselnd der stärkste Hit insgesamt (wer in mehreren Ländern vorn war, steht weiter oben) und der stärkste in
// Deutschland. Ein Song steht nur in dem Jahrzehnt, in dem er zuerst in diesen Charts war. Weihnachtslieder sind ausgelassen.
const RAW = {
  1950: `
Petite Fleur | Chris Barber's Jazz Band | 1959
Marina | Rocco Granata | 1959
Diana | Paul Anka | 1957
Die Gitarre und das Meer | Freddy Quinn | 1959
Jailhouse Rock | Elvis Presley | 1957
Tom Dooley | Nilsen Brothers | 1959
I'll Be Home | Pat Boone | 1956
Sugar Baby | Peter Kraus | 1959
Patricia | Pérez 'Prez' Prado | 1958
My Happiness | Gitta Lind & Christa Williams | 1959
All Shook Up | Elvis Presley | 1957
Am Tag, als der Regen kam | Dalida | 1959
All I Have to Do Is Dream | The Everly Brothers | 1958
Tschau, tschau, Bambina | Caterina Valente | 1959
Singing the Blues | Guy Mitchell | 1956
Das hab' ich in Paris gelernt | Chris Howland | 1959
Que Sera, Sera (Whatever Will Be, Will Be) | Doris Day | 1956
Kitty Cat | Peter Kraus | 1959
(The) Rock and Roll Waltz | Kay Starr | 1956
Sail Along Silvery Moon | Billy Vaughn | 1958
Young Love | Tab Hunter | 1957
Rock Around the Clock | Bill Haley & His Comets | 1955
Dream Lover | Bobby Darin | 1959
Der lachende Vagabund | Fred Bertelmann | 1958
Mack the Knife | Bobby Darin | 1959
March from the River Kwai & Colonel Bogey | Mitch Miller | 1958
Heartbreak Hotel | Elvis Presley | 1956
La Paloma | Billy Vaughn | 1958
Memories Are Made of This | Dean Martin | 1956
Arrivederci, Roma | Lys Assia | 1955
Smoke Gets in Your Eyes | The Platters | 1959
Steig in das Traumboot der Liebe | Club Indonesia | 1956
Love Letters in the Sand | Pat Boone | 1957
Heimweh | Freddy | 1956
It's Only Make Believe | Conway Twitty | 1958
Smoky | Die Sieben Raben | 1956
Hound Dog | Elvis Presley | 1956
Sei zufrieden | Rodgers-Gesangs-Duett | 1957
It's All in the Game | Tommy Edwards | 1958
Cindy, Oh Cindy | Margot Eskens | 1957
Just Walkin' in the Rain | Johnnie Ray | 1956
Don't Forbid Me | Pat Boone | 1957
Köhlerliesel | Die Heimatsänger | 1957
Little Darlin' | The Diamonds | 1957
Siebenmal in der Woche | Vico Torriani | 1957
Lonely Boy | Paul Anka | 1959
Wo meine Sonne scheint | Caterina Valente | 1957
Return to Me | Dean Martin | 1958
Jim, Jonny und Jonas | Hula Hawaiian Quartett | 1955
Who's Sorry Now? | Connie Francis | 1958
Ganz Paris träumt von der Liebe | Caterina Valente | 1955
Tammy | Debbie Reynolds | 1957
Die Gipsy-Band (Polly-Dolly-do) | Bibi Johns und die Penny-Pipers | 1955
A Fool Such as I | Elvis Presley | 1959
He Mr. Banjo | Silvio Francesco | 1955
Why Do Fools Fall in Love | Frankie Lymon & The Teenagers | 1956
Domingo Santo Domingo | Die Hilo Hawaiians | 1955
Day-O (The Banana Boat Song) | Harry Belafonte | 1957
Wir, wir, wir haben ein Klavier | Zehn Whiskys und ein Soda | 1954
Don't | Elvis Presley | 1958
Schweden-Mädel | Lys Assia | 1954
Bird Dog | The Everly Brothers | 1958
Heideröslein | Friedel Hensch und die Cyprys | 1954
Sixteen Tons | Tennessee Ernie Ford | 1956
Wodka-Fox (Gib mir den Wodka, Anuschka) | Hans-Arno Simon | 1954
(Till) I Kissed You | The Everly Brothers | 1959
Schuster, bleib' bei deinen Leisten | Werner Dies | 1954
(Let Me Be Your) Teddy Bear | Elvis Presley | 1957
Am 30. Mai ist der Weltuntergang | Kurt-Adolf Thelen | 1954
My Prayer | The Platters | 1956
On the Street Where You Live | Vic Damone | 1956
When | The Kalin Twins | 1958
At the Hop | Danny & the Juniors | 1958
Butterfly | Andy Williams | 1957
Lipstick on Your Collar | Connie Francis | 1959
A Wonderful Time Up There | Pat Boone | 1958
Wake Up Little Susie | The Everly Brothers | 1957
Twilight Time | The Platters | 1958
The Three Bells | The Browns | 1959
Hot Diggity (Dog Ziggity Boom) | Perry Como | 1956
Red River Rock | Johnny and the Hurricanes | 1959
Great Balls of Fire | Jerry Lee Lewis | 1957
Come Softly to Me | The Fleetwoods | 1959
Tequila | The Champs | 1958
Put Your Head on My Shoulder | Paul Anka | 1959
The Great Pretender | The Platters | 1956
Bye Bye Love | The Everly Brothers | 1957
Personality | Lloyd Price | 1959
Stagger Lee | Lloyd Price | 1959
Tea for Two Cha Cha | The Tommy Dorsey Orchestra starring Warren Covington | 1958
True Love | Bing Crosby & Grace Kelly | 1956
Volare (Nel blu, dipinto di blu) | Domenico Modugno | 1958
The Wayward Wind | Gogi Grant | 1956
I Believe | Frankie Laine | 1953
Rose Marie | Slim Whitman | 1955
Secret Love | Doris Day | 1954
Living Doll | Cliff Richard & The Drifters | 1959
Wear My Ring Around Your Neck | Elvis Presley | 1958
Too Much | Elvis Presley | 1957
Charlie Brown | The Coasters | 1959
Catch a Falling Star | Perry Como | 1958
Poor Little Fool | Ricky Nelson | 1958
Tom Dooley | The Kingston Trio | 1958
Long Tall Sally | Little Richard | 1956
A Tear Fell | Teresa Brewer | 1956
A Sweet Old Fashioned Girl | Teresa Brewer | 1956
See You Later Alligator | Bill Haley & His Comets | 1956
To Know Him Is to Love Him | The Teddy Bears | 1958
A Big Hunk o' Love | Elvis Presley | 1959
My Happiness | Connie Francis | 1959
`,
  1960: `
It's Now or Never | Elvis Presley | 1960
Strangers in the Night | Frank Sinatra | 1966
I Want to Hold Your Hand | The Beatles | 1963
Mexico | Bob Moore | 1961
Downtown | Petula Clark | 1964
Baby Sittin' Boogie | Buzz Clifford | 1961
These Boots Are Made for Walkin' | Nancy Sinatra | 1966
Eloise | Barry Ryan | 1968
I'm a Believer | The Monkees | 1967
Il Silenzio | Nini Rosso | 1965
Speedy Gonzales | Pat Boone | 1962
Liebeskummer lohnt sich nicht | Siw Malmkvist | 1964
The Twist | Chubby Checker | 1960
Schiwago-Melodie (Lara's Theme) | Maurice Jarre Orchester | 1967
Monday, Monday | The Mamas & the Papas | 1966
Mama | Heintje | 1968
Delilah | Tom Jones | 1968
Junge, komm bald wieder | Freddy Quinn | 1963
Hello Mary Lou | Ricky Nelson | 1961
Oh Happy Day | The Edwin Hawkins Singers | 1969
In the Ghetto | Elvis Presley | 1969
Puppet on a String | Sandie Shaw | 1967
Wooly Bully | Sam the Sham and the Pharaohs | 1965
Das kannst du mir nicht verbieten | Bernd Spier | 1964
Sugar, Sugar | The Archies | 1969
Hundert Mann und ein Befehl | Freddy Quinn | 1966
Barbara Ann | The Beach Boys | 1966
Du sollst nicht weinen | Heintje | 1968
Something's Gotten Hold of My Heart | Gene Pitney | 1967
Schuld war nur der Bossa Nova | Manuela | 1963
Wooden Heart | Elvis Presley | 1961
Wheels | Billy Vaughn & Orchestra | 1961
Sloop John B | The Beach Boys | 1966
Banjo Boy | Jan & Kjeld | 1960
Hey Jude | The Beatles | 1968
Oh, My Darling Caroline | Ronny | 1964
Wonderful World | Sam Cooke | 1960
Das war mein schönster Tanz mit dir | Bernd Spier | 1965
Unchained Melody | The Righteous Brothers | 1965
Frag' nur dein Herz | Roy Black | 1967
Release Me | Engelbert Humperdinck | 1967
Mendocino | Sir Douglas Quintet | 1969
Can't Buy Me Love | The Beatles | 1964
Ich kauf' mir lieber einen Tirolerhut | Billy Mo | 1963
Yesterday Man | Chris Andrews | 1965
Heißer Sand | Mina | 1962
Runaway | Del Shannon | 1961
Da sprach der alte Häuptling | Gus Backus | 1961
I Can't Stop Loving You | Ray Charles | 1962
Unter fremden Sternen (fährt ein weißes Schiff nach Hongkong) | Freddy Quinn | 1960
Stranger on the Shore | Mr. Acker Bilk | 1961
Meine Liebe zu Dir | Roy Black | 1967
Cathy's Clown | The Everly Brothers | 1960
Der letzte Walzer | Peter Alexander | 1968
Honky Tonk Women | The Rolling Stones | 1969
Es geht eine Träne auf Reisen | Adamo | 1969
Oh, Pretty Woman | Roy Orbison | 1964
Barcarole in der Nacht | Connie Francis | 1963
Running Bear | Johnny Preston | 1960
Zwei kleine Italiener | Conny | 1962
The Good, the Bad and the Ugly | Hugo Montenegro | 1968
Weiße Rosen aus Athen | Nana Mouskouri | 1961
Somethin' Stupid | Nancy Sinatra & Frank Sinatra | 1967
Ein Schiff wird kommen (Hafen von Piräus) | Lale Andersen | 1960
(I Can't Get No) Satisfaction | The Rolling Stones | 1965
Gib mir dein Wort | Freddy | 1964
Handy Man | Jimmy Jones | 1960
Santo Domingo | Wanda Jackson | 1965
Help! | The Beatles | 1965
Dear Mrs. Applebee | David Garrick | 1967
Help Yourself | Tom Jones | 1968
Delilah | Peter Alexander | 1968
Reach Out I'll Be There | Four Tops | 1966
Heidschi Bumbeidschi | Heintje | 1968
A Hard Day's Night | The Beatles | 1964
Ich will 'nen Cowboy als Mann | Gitte | 1963
Glad All Over | The Dave Clark Five | 1963
Einmal weht der Südwind wieder | Nana Mouskouri | 1962
Good Luck Charm | Elvis Presley | 1962
Ramona | Blue Diamonds | 1961
Young Girl | Gary Puckett & The Union Gap | 1968
Seemann (deine Heimat ist das Meer) | Lolita | 1960
Do Wah Diddy Diddy | Manfred Mann | 1964
Shake Hands | Drafi Deutscher | 1964
Green, Green Grass of Home | Tom Jones | 1966
Rag Doll | Die Five Tops | 1965
Crying in the Chapel | Elvis Presley | 1965
Lass die Sonne wieder scheinen | Ronny | 1967
Dizzy | Tommy Roe | 1969
Das Mädchen Carina | Roy Black | 1969
Mony Mony | Tommy James and the Shondells | 1968
Gaucho Mexicano | Renate und Werner Leismann | 1963
Michael | The Highwaymen | 1961
Schwarze Rose, Rosemarie | Peter Kraus | 1962
Only the Lonely | Roy Orbison | 1960
I Was Kaiser Bill's Batman | Whistling Jack Smith | 1967
You've Lost That Lovin' Feelin' | The Righteous Brothers | 1965
Wenn die Cowboys träumen | Marika Kilius | 1964
King of the Road | Roger Miller | 1965
Poupée de cire, poupée de son | France Gall | 1965
Honey | Bobby Goldsboro | 1968
Michelle | The Beatles | 1966
Little Children | Billy J. Kramer & The Dakotas | 1964
Cotton Fields | Udo Jürgens | 1968
The Loco-Motion | Little Eva | 1962
Ich denk' an Dich | Roy Black | 1969
I Got You Babe | Sonny & Cher | 1965
Wini-Wini | Tahiti-Tamourés | 1963
Theme from A Summer Place | Percy Faith | 1960
The Peppermint-Twist | Caterina & Silvio | 1962
`,
  1970: `
Seasons in the Sun | Terry Jacks | 1974
Paloma Blanca | George Baker Selection | 1975
You're the One That I Want | John Travolta & Olivia Newton-John | 1978
Get Down | Gilbert O'Sullivan | 1973
Heart of Glass | Blondie | 1979
Rivers of Babylon | Boney M. | 1978
Y.M.C.A. | The Village People | 1978
Mull of Kintyre | Wings | 1977
My Sweet Lord | George Harrison | 1971
Yes Sir, I Can Boogie | Baccara | 1977
In the Summertime | Mungo Jerry | 1970
Living Next Door to Alice | Smokie | 1976
Night Fever | Bee Gees | 1978
Sugar Baby Love | The Rubettes | 1974
Pop Muzik | M | 1979
Das Lied der Schlümpfe | Vader Abraham | 1978
Waterloo | ABBA | 1974
Born to Be Alive | Patrick Hernandez | 1979
Fox on the Run | Sweet | 1975
Griechischer Wein | Udo Jürgens | 1975
Mississippi | Pussycat | 1976
So bist du | Peter Maffay | 1979
Rock Your Baby | George McCrae | 1974
Fernando | ABBA | 1976
Let Your Love Flow | The Bellamy Brothers | 1976
Ma Baker | Boney M. | 1977
Knowing Me, Knowing You | ABBA | 1977
Ich wünsch' mir 'ne kleine Miezekatze | Wums Gesang | 1972
Stayin' Alive | Bee Gees | 1978
Komm gib mir deine Hand | Tony Marshall | 1972
Let It Be | The Beatles | 1970
Goodbye, My Love, Goodbye | Demis Roussos | 1973
I Can Help | Billy Swan | 1975
Dan the Banjo Man | Dan the Banjo Man | 1974
Kung Fu Fighting | Carl Douglas | 1974
Sacramento (A Wonderful Town) | Middle of the Road | 1972
Dancing Queen | ABBA | 1976
Hello-A | Mouth & MacNeal | 1972
We Don't Talk Anymore | Cliff Richard | 1979
Der Junge mit der Mundharmonika | Bernd Clüver | 1973
Baker Street | Gerry Rafferty | 1978
Theo, wir fahr'n nach Lodz | Vicky Leandros | 1974
Don't Cry for Me Argentina | Julie Covington | 1977
Can the Can | Suzi Quatro | 1973
Chirpy Chirpy Cheep Cheep | Middle of the Road | 1971
Dschinghis Khan | Dschinghis Khan | 1979
Rose Garden | Lynn Anderson | 1971
Rocky | Frank Farian | 1976
Bright Eyes | Art Garfunkel | 1979
Michaela | Bata Illic | 1972
Yellow River | Christie | 1970
Ein Bett im Kornfeld | Jürgen Drews | 1976
Tie a Yellow Ribbon Round the Ole Oak Tree | Tony Orlando and Dawn | 1973
Mama Loo | The Les Humphries Singers | 1973
Maggie May | Rod Stewart | 1971
Es fährt ein Zug nach Nirgendwo | Christian Anders | 1972
Don't Go Breaking My Heart | Elton John & Kiki Dee | 1976
This Flight Tonight | Nazareth | 1974
Without You | Nilsson | 1972
Orzowei | Oliver Onions | 1977
Band of Gold | Freda Payne | 1970
Butterfly | Danyel Gérard | 1971
I Am... I Said | Neil Diamond | 1971
El Condor Pasa (If I Could) | Simon & Garfunkel | 1970
Bridge over Troubled Water | Simon & Garfunkel | 1970
Die kleine Kneipe | Peter Alexander | 1976
Ballroom Blitz | Sweet | 1973
Porque te vas | Jeanette | 1977
Knock Three Times | Tony Orlando and Dawn | 1971
One Way Wind | The Cats | 1972
Bohemian Rhapsody | Queen | 1975
Du | Peter Maffay | 1970
TSOP (The Sound of Philadelphia) | MFSB & The Three Degrees | 1974
Hey Tonight | Creedence Clearwater Revival | 1971
House of the Rising Sun | Frijid Pink | 1970
Mademoiselle Ninette | Soulful Dynamics | 1970
Three Times a Lady | Commodores | 1978
Schmidtchen Schleicher | Nico Haak | 1976
Don't Give Up on Us | David Soul | 1977
Dreams Are Ten a Penny (Jenny Jenny) | Kincade | 1973
I Will Survive | Gloria Gaynor | 1979
Only You Can | Fox | 1975
When You're in Love with a Beautiful Woman | Dr. Hook | 1979
Für dich allein (Du kannst nicht alles haben) | Roy Black | 1971
Little Willy | Sweet | 1972
Schöne Maid | Tony Marshall | 1972
Popcorn | Hot Butter | 1972
Dein schönstes Geschenk | Roy Black | 1970
Spirit in the Sky | Norman Greenbaum | 1970
Flying Through the Air | Guido & Maurizio De Angelis | 1973
When I Need You | Leo Sayer | 1977
Magic Fly | Space | 1977
(Is This the Way To) Amarillo | Tony Christie | 1972
Oh, Susi (Der zensierte Song) | Frank Zander | 1977
Cecilia | Simon & Garfunkel | 1970
A Glass of Champagne | Sailor | 1976
Block Buster! | Sweet | 1973
Abraham (Das Lied vom Trödler) | Wolfgang | 1971
December, 1963 (Oh, What a Night) | The Four Seasons | 1976
Deine Spuren im Sand | Howard Carpendale | 1975
The Wonder of You | Elvis Presley | 1970
Follow Me | Amanda Lear | 1978
I Can't Stand The Rain | Eruption | 1978
Girls, Girls, Girls | Sailor | 1976
Puppy Love | Donny Osmond | 1972
You Ain't Seen Nothing Yet | Bachman-Turner Overdrive | 1975
If You Leave Me Now | Chicago | 1976
Juanita | Nick MacKenzie | 1974
All Right Now | Free | 1970
Chiquitita | ABBA | 1979
`,
  1980: `
I Wanna Dance with Somebody (Who Loves Me) | Whitney Houston | 1987
Major Tom (völlig losgelöst) | Peter Schilling | 1983
I Just Called to Say I Love You | Stevie Wonder | 1984
Dance Little Bird (Ententanz) | Electronica's | 1981
Do You Really Want to Hurt Me | Culture Club | 1982
Looking for Freedom | David Hasselhoff | 1989
Another Day in Paradise | Phil Collins | 1989
Das Omen (Teil 1) | Mysterious Art | 1989
Girl You Know It's True | Milli Vanilli | 1988
Live Is Life | Opus | 1985
Self Control | Laura Branigan | 1984
Jenseits von Eden | Nino de Angelo | 1984
Rock Me Amadeus | Falco | 1985
Im Nin'alu | Ofra Haza | 1988
La Isla Bonita | Madonna | 1987
Stars on 45 | Stars on 45 | 1981
The Look | Roxette | 1989
Skandal im Sperrbezirk | Spider Murphy Gang | 1982
Don't Worry, Be Happy | Bobby McFerrin | 1988
Lambada | Kaoma | 1989
Shout | Tears for Fears | 1984
Voyage, voyage | Desireless | 1987
Always on My Mind | Pet Shop Boys | 1987
Sun of Jamaica | Goombay Dance Band | 1980
Bette Davis Eyes | Kim Carnes | 1981
You're My Heart, You're My Soul | Modern Talking | 1985
Never Gonna Give You Up | Rick Astley | 1987
Midnight Lady | Chris Norman | 1986
Relax | Frankie Goes to Hollywood | 1984
First Time | Robin Beck | 1988
We Don't Need Another Hero (Thunderdome) | Tina Turner | 1985
19 | Paul Hardcastle | 1985
Tell It to My Heart | Taylor Dayne | 1988
It's a Sin | Pet Shop Boys | 1987
Tainted Love | Soft Cell | 1981
Lessons in Love | Level 42 | 1986
Flashdance... What a Feeling | Irene Cara | 1983
Maid of Orleans (The Waltz Joan of Arc) | Orchestral Manoeuvres in the Dark | 1982
Like a Prayer | Madonna | 1989
Fade to Grey | Visage | 1981
Funkytown | Lipps Inc. | 1980
Juliet | Robin Gibb | 1983
Ebony and Ivory | Paul McCartney & Stevie Wonder | 1982
Another Brick in the Wall, Pt. 2 | Pink Floyd | 1980
Woman in Love | Barbra Streisand | 1980
Adios Amor | Andy Borg | 1982
She Drives Me Crazy | Fine Young Cannibals | 1989
Holiday Rap | MC Miker G & DJ Sven | 1986
99 Luftballons | Nena | 1983
(I'll Never Be) Maria Magdalena | Sandra | 1985
Take On Me | A-ha | 1985
Ella, elle l'a | France Gall | 1988
Touch Me (I Want Your Body) | Samantha Fox | 1986
Codo (düse im Sauseschritt) | DÖF | 1983
Walk Like an Egyptian | The Bangles | 1986
Big in Japan | Alphaville | 1984
Two Tribes | Frankie Goes to Hollywood | 1984
Reality | Richard Sanderson | 1987
Kids in America | Kim Wilde | 1981
It's a Real Good Feeling | Peter Kent | 1980
D.I.S.C.O. | Ottawan | 1980
Der Kommissar | Falco | 1982
Swing the Mood | Jive Bunny and the Mastermixers | 1989
Send Me an Angel | Real Life | 1984
Too Shy | Kajagoogoo | 1983
Angel of Mine | Frank Duval & Orchestra | 1981
Karma Chameleon | Culture Club | 1983
In the Air Tonight | Phil Collins | 1981
Venus | Bananarama | 1986
You're the Voice | John Farnham | 1987
The Final Countdown | Europe | 1986
Weekend | Earth & Fire | 1980
Don't You Want Me | The Human League | 1981
Ein bißchen Frieden | Nicole | 1982
One Night in Bangkok | Murray Head | 1985
Bruttosozialprodukt | Geier Sturzflug | 1983
Nothing's Gonna Stop Us Now | Starship | 1987
Geil | Bruce & Bongo | 1986
Come On Eileen | Dexys Midnight Runners & The Emerald Express | 1982
Sunshine Reggae | Laid Back | 1983
Eye of the Tiger | Survivor | 1982
Jeanny | Falco | 1986
Baby Jane | Rod Stewart | 1983
High Energy | Evelyn Thomas | 1984
The Wild Boys | Duran Duran | 1984
Stay | Bonnie Bianco & Pierre Cosso | 1987
Tarzan Boy | Baltimora | 1985
Der Nippel | Mike Krüger | 1980
Careless Whisper | George Michael | 1984
Moonlight Shadow | Mike Oldfield | 1983
Total Eclipse of the Heart | Bonnie Tyler | 1983
Felicità | Al Bano & Romina Power | 1982
Let's Dance | David Bowie | 1983
Okay | Okay | 1988
Hello | Lionel Richie | 1984
Such a Shame | Talk Talk | 1984
Uptown Girl | Billy Joel | 1983
Ohne dich (schlaf ich heut Nacht nicht ein) | Münchener Freiheit | 1986
Down Under | Men at Work | 1983
You Want Love (Maria, Maria...) | Mixed Emotions | 1987
You Win Again | Bee Gees | 1987
Ich will Spaß | Markus | 1982
I Think We're Alone Now | Tiffany | 1987
You Can Win If You Want | Modern Talking | 1985
Eternal Flame | The Bangles | 1989
Boat on the River | Styx | 1980
Running Up That Hill | Kate Bush | 1985
Da Da Da | Trio | 1982
Red Red Wine | UB40 | 1983
Bobby Brown (Goes Down) | Frank Zappa | 1980
`,
  1990: `
My Heart Will Go On | Celine Dion | 1998
Rhythm Is a Dancer | Snap! | 1992
I'll Be Missing You | Puff Daddy & Faith Evans | 1997
Mambo No. 5 (A Little Bit of...) | Lou Bega | 1999
Nothing Compares 2 U | Sinéad O'Connor | 1990
Wind of Change | Scorpions | 1991
(Everything I Do) I Do It for You | Bryan Adams | 1991
Time to Say Goodbye (Con te partiró) | Sarah Brightman & Andrea Bocelli | 1996
All That She Wants | Ace of Base | 1993
Verdammt, ich lieb' Dich | Matthias Reim | 1990
Gangsta's Paradise | Coolio | 1995
Conquest of Paradise | Vangelis | 1995
I Swear | All-4-One | 1994
Killing Me Softly With His Song | Fugees | 1996
...Baby One More Time | Britney Spears | 1999
Blue (Da Ba Dee) | Eiffel 65 | 1999
I Will Always Love You | Whitney Houston | 1992
What's Up? | 4 Non Blondes | 1993
Without You | Mariah Carey | 1994
Sadeness (Part I) | Enigma | 1990
Wannabe | Spice Girls | 1996
Das Boot | U 96 | 1992
Macarena | Los del Rio | 1996
It's My Life | Dr. Alban | 1992
Informer | Snow | 1993
Cotton Eye Joe | Rednex | 1994
Children | Robert Miles | 1996
Sweat (A La La La La Long) | Inner Circle | 1992
Mr. Vain | Culture Beat | 1993
Flugzeuge im Bauch | Oli.P | 1998
Joyride | Roxette | 1991
Männer sind Schweine | Die Ärzte | 1998
Barbie Girl | Aqua | 1997
Something About the Way You Look Tonight | Elton John | 1997
Back for Good | Take That | 1995
Wish You Were Here | Rednex | 1995
To Be with You | Mr. Big | 1992
Big Big World | Emilia | 1998
I'd Do Anything for Love (But I Won't Do That) | Meat Loaf | 1993
Bacardi Feeling (Summer Dreamin') | Kate Yanai | 1991
Streets of Philadelphia | Bruce Springsteen | 1994
Warum? | Tic Tac Toe | 1997
Believe | Cher | 1998
Tom's Diner | DNA & Suzanne Vega | 1990
All for Love | Bryan Adams, Rod Stewart & Sting | 1994
It's Like That | Run-D.M.C. | 1997
Ice Ice Baby | Vanilla Ice | 1990
Lemon Tree | Fools Garden | 1996
The Power | Snap! | 1990
Omen III | Magic Affair | 1994
Genie in a Bottle | Christina Aguilera | 1999
Beinhart | Torfrock | 1991
What Is Love | Haddaway | 1993
So bist du (und wenn du gehst …) | Oli.P | 1999
My Love Is Your Love | Whitney Houston | 1999
Lonely | Nana | 1997
Have You Ever Really Loved a Woman? | Bryan Adams | 1995
Men in Black | Will Smith | 1997
Where Do You Go | No Mercy | 1996
Zombie | The Cranberries | 1995
Missing (Todd Terry Remix) | Everything but the Girl | 1995
Bailando | Loona | 1998
The Sign | Ace of Base | 1994
They Don't Care About Us | Michael Jackson | 1996
Love Is All Around | Wet Wet Wet | 1994
Flat Beat | Mr. Oizo | 1999
No Limit | 2 Unlimited | 1993
I Can't Help Myself (I Love You, I Want You) | Kelly Family | 1996
Gonna Make You Sweat (Everybody Dance Now) | C+C Music Factory | 1991
Be My Lover | La Bouche | 1995
I Want It That Way | Backstreet Boys | 1999
Sonic Empire | Members of Mayday | 1997
MMMBop | Hanson | 1997
Insomnia | Faithless | 1996
The Shoop Shoop Song (It's in His Kiss) | Cher | 1991
Out of the Dark | Falco | 1998
I Don't Want to Miss a Thing | Aerosmith | 1998
(I Can't Help) Falling in Love with You | UB40 | 1993
Scatman (Ski-Ba-Bop-Ba-Dop-Bop) | Scatman John | 1995
Quit Playing Games (with My Heart) | Backstreet Boys | 1996
Ooops Up | Snap! | 1990
Would I Lie to You? | Charles & Eddie | 1992
Alane | Wes | 1998
Don't Speak | No Doubt | 1997
Somewhere over the Rainbow | Marusha | 1994
End of the Road | Boyz II Men | 1992
I Promised Myself | Nick Kamen | 1990
Return of the Mack | Mark Morrison | 1996
Please Don't Go | Double You | 1992
I've Been Thinking About You | Londonbeat | 1990
Stand by Me | 4 the Cause | 1998
I'm Too Sexy | Right Said Fred | 1991
Coco Jamboo | Mr. President | 1996
Livin' la Vida Loca | Ricky Martin | 1999
It's Alright | East 17 | 1993
Enjoy the Silence | Depeche Mode | 1990
Don't Talk Just Kiss | Right Said Fred | 1991
Mmm Mmm Mmm Mmm | Crash Test Dummies | 1994
Kingston Town | UB40 | 1990
Stay | Shakespears Sister | 1992
Tears Don't Lie | Mark'Oh | 1995
Vogue | Madonna | 1990
Sing Hallelujah | Dr. Alban | 1993
Ghetto Supastar (That Is What You Are) | Pras Michel | 1998
Die Flut | Witt | 1998
Saturday Night | Whigfield | 1994
Let's Talk About Sex | Salt-N-Pepa | 1991
Earth Song | Michael Jackson | 1995
Knockin' on Heaven's Door | Guns N' Roses | 1992
Always | Bon Jovi | 1994
`,
  2000: `
Poker Face | Lady Gaga | 2009
Dragostea Din Tei | O-Zone | 2004
Bleeding Love | Leona Lewis | 2007
Schnappi, das kleine Krokodil | Schnappi | 2005
Umbrella | Rihanna | 2007
Apologize | Timbaland | 2007
Hips Don't Lie | Shakira | 2006
Ein Stern (… der deinen Namen trägt) | DJ Ötzi & Nik P. | 2007
Whenever, Wherever | Shakira | 2002
Spirit of the Hawk | Rednex | 2000
Yeah! | Usher | 2004
The Ketchup Song (Aserejé) | Las Ketchup | 2002
I Kissed a Girl | Katy Perry | 2008
Jungle Drum | Emilíana Torrini | 2009
Where Is the Love? | Black Eyed Peas | 2003
We Have a Dream | Deutschland sucht den Superstar | 2003
Without Me | Eminem | 2002
Daylight in Your Eyes | No Angels | 2001
Lonely | Akon | 2005
All Summer Long | Kid Rock | 2008
Crazy | Gnarls Barkley | 2006
Only Time | Enya | 2001
Don't Cha | The Pussycat Dolls | 2005
All Good Things (Come to an End) | Nelly Furtado | 2006
Can't Get You Out of My Head | Kylie Minogue | 2001
Kuschel Song | Schnuffel | 2008
I Gotta Feeling | Black Eyed Peas | 2009
Durch den Monsun | Tokio Hotel | 2005
Angel | Shaggy | 2001
Für dich (GZSZ-Lovesong) | Yvonne Catterfeld | 2003
4 Minutes | Madonna | 2008
Around the World (La La La La La) | ATC | 2000
TiK ToK | Kesha | 2009
Love Generation | Bob Sinclar presents Goleo VI | 2006
Butterfly | Crazy Town | 2001
Mensch | Herbert Grönemeyer | 2002
Candy Shop | 50 Cent | 2005
Der Steuersong (Las Kanzlern) | Die Gerd Show | 2002
Maria Maria | Santana | 2000
Anton aus Tirol | Anton | 2000
I Don't Wanna Know | Mario Winans | 2004
Take Me Tonight | Alexander | 2003
Lose Yourself | Eminem | 2002
No No Never | Texas Lightning | 2006
Follow Me | Uncle Kracker | 2001
All the Things She Said | t.A.T.u. | 2003
Dilemma | Nelly | 2002
Whole Again | Atomic Kitten | 2001
Say It Right | Nelly Furtado | 2007
Fuck It (I Don't Want You Back) | Eamon | 2004
Never Leave You (Uh Oooh, Uh Oooh) | Lumidee | 2003
Freestyler | Bomfunk MC's | 2000
Mercy | Duffy | 2008
Shut Up | Black Eyed Peas | 2003
SexyBack | Justin Timberlake | 2006
Obsesión | Aventura | 2004
Hot n Cold | Katy Perry | 2008
Can't Wait Until Tonight | Max | 2004
Bad Romance | Lady Gaga | 2009
Ich vermiss dich … (Wie die Hölle) | Zlatko | 2000
Hey There Delilah | Plain White T's | 2007
Zeit, dass sich was dreht | Herbert Grönemeyer | 2006
Hung Up | Madonna | 2005
Aicha | Outlandish | 2003
In da Club | 50 Cent | 2003
Augen auf! | Oomph! | 2004
Let Me Love You | Mario | 2005
Ich kenne nichts (das so schön ist wie du) | Xavier Naidoo | 2003
It Wasn't Me | Shaggy | 2001
Das Beste | Silbermond | 2006
You're Beautiful | James Blunt | 2005
'54, '74, '90, 2006 | Sportfreunde Stiller | 2006
Lady Marmalade | Christina Aguilera, Lil' Kim, Mya & Pink | 2001
Big City Life | Mattafix | 2006
Ignition (Remix) | R. Kelly | 2003
Großer Bruder | Zlatko & Jürgen | 2000
Just Dance | Lady Gaga | 2009
La camisa negra | Juanes | 2005
Underneath Your Clothes | Shakira | 2002
Hamma! | Culcha Candela | 2007
Meet Me Halfway | Black Eyed Peas | 2009
Now or Never | Mark Medlock | 2007
Ms. Jackson | Outkast | 2001
You Can Get It | Mark Medlock & Dieter Bohlen | 2007
Beautiful Liar | Beyoncé & Shakira | 2007
Irgendwas bleibt | Silbermond | 2009
Hero | Enrique Iglesias | 2001
Lebt denn dr alte Holzmichl noch? | De Randfichten | 2004
Boom Boom Pow | Black Eyed Peas | 2009
Played-A-Live (The Bongo Song) | Safri Duo | 2001
Call on Me | Eric Prydz | 2004
Shame | Monrose | 2006
White Flag | Dido | 2003
Ayo Technology | Milow | 2009
The Way I Are | Timbaland | 2007
Lucky | Britney Spears | 2000
Teenage Dirtbag | Wheatus | 2001
I Belong to You (Il ritmo della passione) | Eros Ramazzotti & Anastacia | 2006
In the Shadows | The Rasmus | 2003
I Like | Keri Hilson | 2009
It Feels So Good | Sonique | 2000
Femme like U | K-Maro | 2005
Rockstar | Nickelback | 2007
Summer Wine | Ville Valo & Natalia Avelon | 2007
Fireflies | Owl City | 2009
Stadt | Cassandra Steen | 2009
Bad Day | Daniel Powter | 2005
It's My Life | Bon Jovi | 2000
American Boy | Estelle | 2008
Und wenn ein Lied | Söhne Mannheims | 2005
`,
  2010: `
Shape of You | Ed Sheeran | 2017
Wake Me Up | Avicii | 2013
Despacito | Luis Fonsi & Daddy Yankee | 2017
Faded | Alan Walker | 2016
Happy | Pharrell Williams | 2013
Somewhere over the Rainbow | Israel Kamakawiwoʻole | 2010
Perfect | Ed Sheeran | 2017
Ai Se Eu Te Pego! | Michel Teló | 2012
Blurred Lines | Robin Thicke | 2013
Scream & Shout | will.i.am & Britney Spears | 2012
Somebody That I Used to Know | Gotye | 2011
Don't Be So Shy (Filatov & Karas Remix) | Imany | 2016
Old Town Road | Lil Nas X | 2019
Mr. Saxobeat | Alexandra Stan | 2011
Dance Monkey | Tones and I | 2019
Ain't Nobody (Loves Me Better) | Felix Jaehn | 2015
Cheerleader | Omi | 2015
Was du Liebe nennst | Bausa | 2017
Hello | Adele | 2015
On the Floor | Jennifer Lopez | 2011
One Dance | Drake | 2016
In My Mind | Dynoro & Gigi D'Agostino | 2018
Get Lucky | Daft Punk | 2013
Waka Waka (This Time for Africa) | Shakira | 2010
Love Me like You Do | Ellie Goulding | 2015
Diamonds | Rihanna | 2012
Cheap Thrills | Sia | 2016
Satellite | Lena Meyer-Landrut | 2010
Grenade | Bruno Mars | 2011
I Follow Rivers | Lykke Li | 2012
Let Her Go | Passenger | 2013
We No Speak Americano | Yolanda Be Cool & DCUP | 2010
Party Rock Anthem | LMFAO | 2011
New Age | Marlon Roudette | 2011
Sweet but Psycho | Ava Max | 2018
Tage wie diese | Die Toten Hosen | 2012
Rather Be | Clean Bandit | 2014
One Day / Reckoning Song (Wankelmut Remix) | Asaf Avidan | 2012
See You Again | Wiz Khalifa | 2015
Atemlos durch die Nacht | Helene Fischer | 2014
One Kiss | Calvin Harris & Dua Lipa | 2018
Are You with Me | Lost Frequencies | 2015
Call Me Maybe | Carly Rae Jepsen | 2012
Waves | Mr. Probz | 2014
Rolling in the Deep | Adele | 2011
Human | Rag'n'Bone Man | 2016
Señorita | Shawn Mendes & Camila Cabello | 2019
Astronaut | Sido | 2015
Bad Guy | Billie Eilish | 2019
Call My Name | Pietro Lombardi | 2011
Gangnam Style | Psy | 2012
Prayer in C | Lilly Wood and the Prick & Robin Schulz | 2014
I Don't Care | Ed Sheeran & Justin Bieber | 2019
Roller | Apache 207 | 2019
Something Just Like This | The Chainsmokers & Coldplay | 2017
Vermissen | Juju | 2019
Thrift Shop | Macklemore & Ryan Lewis | 2013
Auf uns | Andreas Bourani | 2014
Lean On | Major Lazer & DJ Snake | 2015
More Than You Know | Axwell Λ Ingrosso | 2017
Give Me Everything | Pitbull | 2011
This Girl | Kungs | 2016
Unforgettable | French Montana | 2017
Wavin' Flag | K'naan | 2010
Can't Stop the Feeling! | Justin Timberlake | 2016
Alors on danse | Stromae | 2010
Love the Way You Lie | Eminem | 2010
Je ne parle pas français (Remix) | Namika | 2018
Friends | Marshmello & Anne-Marie | 2018
Traum | Cro | 2014
God's Plan | Drake | 2018
Safe and Sound | Capital Cities | 2013
We Found Love | Rihanna | 2011
Sugar | Robin Schulz | 2015
All About That Bass | Meghan Trainor | 2014
Die immer lacht | Stereoact | 2016
Don't Let Me Down | The Chainsmokers | 2016
Solo | Clean Bandit | 2018
Can't Hold Us | Macklemore & Ryan Lewis | 2013
Wonderful Life | Hurts | 2010
La La La | Naughty Boy | 2013
Euphoria | Loreen | 2012
Timber | Pitbull | 2013
Tilidin | Capital Bra & Samra | 2019
Just Give Me a Reason | Pink | 2013
Thunder | Imagine Dragons | 2017
Good Feeling | Flo Rida | 2011
Geboren um zu leben | Unheilig | 2010
Talk Dirty | Jason Derulo | 2013
Wieder Lila | Samra & Capital Bra | 2019
Uptown Funk | Mark Ronson | 2014
Heart Skips a Beat | Olly Murs | 2011
Someone You Loved | Lewis Capaldi | 2019
Au revoir | Mark Forster | 2014
Rockabye | Clean Bandit | 2016
Tuesday | Burak Yeter | 2017
The Time (Dirty Bit) | Black Eyed Peas | 2010
Nevermind | Dennis Lloyd | 2018
We Are Young | Fun | 2012
Bella Ciao (Hugel Remix) | El Profesor | 2018
7 Years | Lukas Graham | 2016
Sweat (David Guetta Remix) | Snoop Dogg & David Guetta | 2011
Thinking Out Loud | Ed Sheeran | 2014
OK | Robin Schulz | 2017
Born This Way | Lady Gaga | 2011
Stressed Out | Twenty One Pilots | 2016
Moves Like Jagger | Maroon 5 | 2011
I See Fire | Ed Sheeran | 2014
All of Me | John Legend | 2014
Radioactive | Imagine Dragons | 2013
`,
  2020: `
Blinding Lights | The Weeknd | 2020
Layla | DJ Robin & Schürze | 2022
Ordinary | Alex Warren | 2025
Komet | Udo Lindenberg & Apache 207 | 2023
Beautiful Things | Benson Boone | 2024
Wellerman | Nathan Evans, 220 Kid & Billen Ted | 2021
Flowers | Miley Cyrus | 2023
Wackelkontakt | Oimara | 2025
Bad Habits | Ed Sheeran | 2021
Golden | HUNTR/X | 2025
APT. | Rosé & Bruno Mars | 2024
I Like the Way You Kiss Me | Artemas | 2024
As It Was | Harry Styles | 2022
The Emptiness Machine | Linkin Park | 2024
Shivers | Ed Sheeran | 2021
Beautiful Girl | Luciano | 2022
ABCDEFU | Gayle | 2021
Wunder | Ayliva | 2024
Good 4 U | Olivia Rodrigo | 2021
Sie weiß | Ayliva | 2023
Roses | Saint Jhn | 2020
Zukunft Pink | Peter Fox | 2022
Stay | The Kid Laroi & Justin Bieber | 2021
Tau mich auf | Zartmann | 2025
Save Your Tears | The Weeknd | 2021
Wildberry Lillet | Nina Chuba | 2022
I'm Good (Blue) | David Guetta & Bebe Rexha | 2022
9 bis 9 | Sira | 2023
Heat Waves | Glass Animals | 2021
Vois sur ton chemin (Techno Mix) | Bennett | 2024
That's So True | Gracie Abrams | 2024
Akon | Jazeek | 2025
Rockstar | DaBaby | 2020
Prada | Cassö, Raye & D-Block Europe | 2023
Messy | Lola Young | 2024
Emotions | Ufo361 | 2020
Savage Love (Laxed – Siren Beat) | Jawsh 685 & Jason Derulo | 2020
Sehnsucht | Miksu/Macloud & T-Low | 2022
Cold Heart (Pnau remix) | Elton John & Dua Lipa | 2021
Nachts wach | Makko & Miksu/Macloud | 2022
Easy on Me | Adele | 2021
The Business | Tiësto | 2021
Mood | 24kGoldn | 2020
Friday (Dopamine Re-Edit) | Riton & Nightcrawlers | 2021
Stick Season | Noah Kahan | 2023
Fame | Apache 207 | 2020
Espresso | Sabrina Carpenter | 2024
Stumblin' In | Cyril | 2024
Pink Pony Club | Chappell Roan | 2025
Breaking Me | Topic & A7S | 2020
Anti-Hero | Taylor Swift | 2022
Where Are You Now | Lost Frequencies | 2022
Lose Control | Teddy Swims | 2024
Love Tonight | Shouse | 2021
Drivers License | Olivia Rodrigo | 2021
Your Love (9PM) | ATB x Topic x A7S | 2021
Calm Down | Rema | 2022
Show Me Love | WizTheMc & Bees & Honey | 2025
Montero (Call Me by Your Name) | Lil Nas X | 2021
Tabu | Yung Yury | 2023
Too Sweet | Hozier | 2024
Belong Together | Mark Ambor | 2024
A Bar Song (Tipsy) | Shaboozey | 2024
Overdrive | Ofenbach | 2024
Escapism | Raye | 2022
The Fate of Ophelia | Taylor Swift | 2025
Kill Bill | SZA | 2023
Bauch Beine Po | Shirin David | 2024
Please Please Please | Sabrina Carpenter | 2024
Ohne Dich | Kasimir1441 | 2021
Die with a Smile | Lady Gaga & Bruno Mars | 2024
Friesenjung | Ski Aggu | 2023
Good Luck, Babe! | Chappell Roan | 2024
Shabab(e)s im VIP | Pashanim | 2025
Lovin on Me | Jack Harlow | 2023
Bläulich | Apache 207 | 2020
Levitating | Dua Lipa | 2020
Angeklagt | Bonez MC | 2020
Not Like Us | Kendrick Lamar | 2024
Kein Wort | Juju & Loredana | 2020
Cruel Summer | Taylor Swift | 2023
Ich darf das | Shirin David | 2021
Greedy | Tate McRae | 2023
Bamba | Luciano | 2022
Say So | Doja Cat | 2020
Mittelmeer | Pashanim | 2024
Love Me Not | Ravyn Lenae | 2025
Beggin' | Måneskin | 2021
Unholy | Sam Smith & Kim Petras | 2022
Best Friend | Saweetie | 2021
The Box | Roddy Ricch | 2020
Now and Then | The Beatles | 2023
Taste | Sabrina Carpenter | 2024
Baby | Joker Bra & Vize | 2020
Vampire | Olivia Rodrigo | 2023
Angst | Loredana | 2020
About Damn Time | Lizzo | 2022
Du bist mein | Loredana & Zuna | 2020
Kiss Me More | Doja Cat | 2021
Eine Nacht | Ramon Roselly | 2020
I Had Some Help | Post Malone | 2024
90-60-111 | Shirin David | 2020
Sailor Song | Gigi Perez | 2024
Nicht verdient | Capital Bra & Loredana | 2020
Austin | Dasha | 2024
Roadrunner | Bonez MC | 2020
Positions | Ariana Grande | 2020
In meinem Benz | AK Ausserkontrolle & Bonez MC | 2020
We Don't Talk About Bruno | Carolina Gaitán | 2022
Boot | Apache 207 | 2020
`,
};
// { 1980: [[Titel, Künstler, Jahr], …], … }
export const HITS = Object.fromEntries(Object.entries(RAW).map(([d, text]) => [d, text.trim().split('\n').map((l) => { const [title, artist, year] = l.split(' | '); return [title, artist, +year]; })]));
