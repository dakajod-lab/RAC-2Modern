# Nilo & Dot: Jakten på stjärnkuggarna

Ett eget 3D-plattformsspel i samma stil som Ratchet & Clank 2, med tio planeter. Det körs i
webbläsaren och behöver ingen skiva, eftersom allt i spelet är gjort från grunden.

![Nilo på Vindhem](../docs/images/nilo-vindhem.jpg)

Du spelar **Nilo**, en axolotl-mekaniker med gälar, skyddsglasögon och en kugghammare. **Dot** är en
liten svävande robot med ett stort linsöga. På varje planet landar ni med skeppet och tar er till
portalen i slutet. Längs vägen finns lådor att slå sönder och muttrar att samla. På varje planet
finns också en gömd **stjärnkugge** på en sidostig.

Spelet har inga fiender och inga vapen än. Det handlar om hopp, plattformar och lådor.

Varje planet ligger i ett eget landskap med kullar, platåer, raviner och sjöar. Vägen slingrar
sig fram som stigar och avsatser längs klippor och över raviner, och runt omkring finns skogar,
byar, torn eller kristaller beroende på planet. Varje huvudväg är ungefär 1,4 km, med sex
kontrollpunkter och 90 till 165 lådor. Testboten spelar en planet från skeppet till portalen på
2,5 till 3,5 minuter, utan att slå sönder lådor och utan sidostigar. En människa som också slår
sönder lådorna behöver längre tid.

![Karta över Vindhem](../docs/images/nilo-map-vindhem.jpg)

## Spela

Öppna `index.html` via en webbserver, till exempel `python -m http.server` i den här mappen, och gå
till `http://localhost:8000`. Filen går inte att öppna direkt från disken, eftersom webbläsare inte
laddar moduler från `file://`.

### Kontroller

| | PS5-kontroll | Tangentbord och mus | Pekskärm |
|---|---|---|---|
| Spring | Vänster spak | WASD | Dra på vänster sida |
| Hoppa, dubbelhopp | ✕, ✕ igen i luften | Mellanslag | Hoppa |
| Glid med Dot | Håll ✕ när du faller | Håll mellanslag | Håll Hoppa |
| Slå sönder lådor | □ (eller R2) | J, F eller klick | Slå |
| Markslag | □ i luften | J i luften | Slå i luften |
| Svinga dig i en ring | R1 (eller ○) | E | Ring |
| Kamera | Höger spak, △ ställer den bakom dig | Piltangenter eller dra med musen, R | Dra på höger sida |
| Paus | Options | Esc eller P | II |

Koppla in PS5-kontrollen med USB eller Bluetooth och tryck på en knapp, så känner spelet igen den.
Chrome och Edge får kontrollen att vibrera när lådor går sönder. Webbläsare startar inte ljud från
en handkontroll, så klicka eller tryck en gång för att få ljud.

## Planeterna

| | Planet | Miljö | Nytt |
|---|---|---|---|
| 1 | Vindhem | Gröna dalar med ljusa klippor, stenbyar med kupoler och hängbroar | Hopp, lådor, dubbelhopp, glidning, en rörlig platta |
| 2 | Sandara | Ljus öken med vita klippor, tältsegel och hyddor | Räls och studsplattor |
| 3 | Mossmyr | Ett mörkt, regnigt träsk med hängande mossa | Plattor i rad, en snurrande skiva, zip-ringar |
| 4 | Frostheim | Blå snö, skifferklippor och norrsken | Ringar och snurrande isskivor |
| 5 | Aurelia | En stad av sten, mässing och hängande trädgårdar, i dagsljus | Gångbroar med räcken, hissar, långa räls mellan tornen |
| 6 | Glödverket | Ett gjuteri i en ockragul öken med lava | Snabba plattor och explosiva lådor |
| 7 | Korallrev | En turkos lagun med klippor och hotelltorn | Långa svingar och flottar |
| 8 | Kristallgrottan | Glödande kristaller i en lila natt | Två snurrande skivor i rad |
| 9 | Neonia | En jättestad av stål och glas i ljusblått dis | Svävande plattor, långa räls och ringar mellan skyskraporna |
| 10 | Stjärnstationen | En rymdstation på en brun asteroid | Låg gravitation, allt på en gång |

Lådor: **trä** går sönder direkt, **metall** tål två slag, **röda** smäller efter en stund och tar
med sig lådorna runt omkring, och **guld** ger guldmuttrar.

## Hur det är byggt

Allt är kod: figurerna, lådorna, öarna, husen, träden, himlen och ljuden. Spelet har inga bild-
eller modellfiler. Det använder [three.js](https://threejs.org) (r170, MIT-licens, i `js/`) för 3D,
med glöd, färgjustering och vinjett ovanpå. I pausmenyn kan grafiken ställas på låg, som är
förvalt på mobiler.

| Fil | Vad |
|---|---|
| `js/levels.js` | De tio planeterna: färger, ljus, natur och ett kort manus för varje bana |
| `js/builder.js` | Lägger ut en bana från manuset och kontrollerar att varje hopp går att klara |
| `js/city.js` | Städerna i två stilar, sten och stål: torn, takterrasser, broar, grav-tåg och filer av flygande bilar |
| `js/kit.js` | Växter, klippor och hus i varje planets stil: stenhus med kupoler, hyddor, träd med mossa, hotelltorn |
| `js/cards.js` | Målade växter på plana ytor: klängväxter, mossa, blad och gräs |
| `js/atmos.js` | Luften och himlen: dis som ligger lågt, moln, planeter och berg runt kanten |
| `js/detail.js` | Ytmönster: gräs, sand, snö, mossa, sten, plåt och plattor, ritade när spelet startar |
| `js/weather.js` | Regn med blixtar och rök från skorstenar |
| `js/terrain.js` | Landskapet: höjder runt vägen, raviner under hoppen, klippor med avsatser, öppet land längre bort |
| `js/generator.js` | Gör banan lång: lägger till tre akter av delar som planeten har, och styr runt det som redan är byggt |
| `js/player.js` | Hur Nilo rör sig: spring, hopp, glidning, slag, räls och ringar |
| `js/world.js` | Kollision mot marken, väggar och plattor som rör sig |
| `js/models.js` | Nilo, Dot, skeppet, lådor, muttrar, stjärnkuggen, kontrollpunkter och portalen |
| `js/props.js` | Natur och byggnader: öar, träd, svampar, kristaller, kupolhus, utposter, master med mera |
| `js/main.js` | Menyer, kameran, lådor och muttrar, och själva spelloopen |
| `js/input.js`, `js/audio.js` | Kontroller och ljud |

Designen och vad den bygger på står i [DESIGN.md](DESIGN.md).

## Tester

`tests/run_tests.py` spelar alla tio planeterna i en Chrome utan fönster. En bot gör varje hopp,
varje räls, varje ring, varje studsplatta och varje rörlig platta med spelets egen fysik. En andra
bot spelar hela huvudvägen från skeppet till portalen och tar tid, och testet kräver minst två
minuter. Sedan testar den lådorna, stjärnkuggen, kontrollpunkterna, fall och målet. Testerna körs på GitHub vid
varje pull request.

```sh
pip install playwright
python game/tests/run_tests.py
```
