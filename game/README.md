# Nilo & Dot: Jakten på stjärnkuggarna

Ett eget 3D-plattformsspel i samma stil som Ratchet & Clank 2, med tio planeter. Det körs i
webbläsaren och behöver ingen skiva, eftersom allt i spelet är gjort från grunden.

![Nilo på Vindhem](../docs/images/nilo-vindhem.jpg)

Du spelar **Nilo**, en *fjuning*: ett litet pälsdjur med långa öron, yvig svans, röd halsduk och en
kugghammare. **Dot** är en svävande lyktrobot med ett öga och en paraplyhatt. På varje planet landar ni
med skeppet och tar er till portalen i slutet. Längs vägen finns lådor att slå sönder och muttrar att
samla. På varje planet finns också en gömd **stjärnkugge** på en sidostig.

Det handlar om hopp, plattformar och lådor, med några små fiender på varje planet. Nilo har kugghammaren
och fyra hjärtan. Tar de slut börjar du om vid senaste kontrollpunkten, med alla hjärtan tillbaka.

Varje planet ligger i ett eget landskap med kullar, platåer, raviner och sjöar. Vägen slingrar
sig fram som stigar och avsatser längs klippor och över raviner, och varje planet har
en egen stor idé: en stad av porslin, ett uttorkat hav, en storm som frös. Varje huvudväg är ungefär 1,4 km, med sex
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
| 1 | Vindhem | En blåsig guldäng med husstora maskrosor, vindsnurror och båtar som blivit hem | Hopp, lådor, dubbelhopp, glidning, en rörlig platta |
| 2 | Sandara | Ett hav som torkat ut, med korallträd, jätteskelett och snäckhus | Räls och studsplattor |
| 3 | Mossmyr | Ett nattligt träsk där växterna är lyktor och folk bor i kittlar | Plattor i rad, en snurrande skiva, zip-ringar |
| 4 | Frostheim | En storm som frös mitt i en våg, i rosa morgonljus | Ringar och snurrande isskivor |
| 5 | Aurelia | En stad av porslin, målad i kobolt och lagad med guld | Gångbroar med räcken, hissar, långa räls mellan tornen |
| 6 | Glödverket | En smedja av jättekugghjul, basaltpelare och rinnande metall | Snabba plattor och explosiva lådor |
| 7 | Korallrev | Ett rev ovanför ytan, där maneter och fiskstim simmar i luften | Långa svingar och flottar |
| 8 | Kristallgrottan | Insidan av en jättesten, fodrad med honungsgula kristaller | Två snurrande skivor i rad |
| 9 | Neonia | En stad av radiorör, högtalare och skivspelare som rör sig i takt | Svävande plattor, långa räls och ringar mellan husen |
| 10 | Stjärnstationen | Ett planetarium på en asteroid, med planeter på mässingsarmar | Låg gravitation, allt på en gång |

### Fienderna

De är 7 på första planeten och 16 på sista, i varje planets färger. Slå dem, gör ett markslag eller hoppa på dem.

| Fiende | Vad den gör | När den är lätt att ta |
|---|---|---|
| **Skramlaren**, ett plåtkryp med uppdragsnyckel | Tar sats och rusar rakt fram | När den krockat eller sprungit färdigt och är yr |
| **Studsis**, en kruka på en fjäder (från planet 2, tål två slag) | Hoppar närmare och skickar en ring längs marken när den landar. Hoppa över ringen | När den vilar efter hoppet |
| **Surran**, en flygare med borr (från planet 3) | Siktar och dyker mot dig | När den missat och fastnat i marken |

Besegrade fiender ger muttrar och ibland ett hjärta. Kontrollpunkter ger tillbaka alla hjärtan.

Lådor: **trä** går sönder direkt, **metall** tål två slag, **röda** smäller efter en stund och tar
med sig lådorna runt omkring, och **guld** ger guldmuttrar.

## Hur det är byggt

Allt är kod: figurerna, rörelserna, lådorna, husen, växterna, himlen och ljuden. Spelet har inga bild-
eller modellfiler. Det använder [three.js](https://threejs.org) (r170, MIT-licens, i `js/`) för 3D,
med glöd, färgjustering och vinjett ovanpå. Grafiken anpassar sig efter datorn.

| Fil | Vad |
|---|---|
| `js/levels.js` | De tio planeterna: färger, ljus, natur och ett kort manus för varje bana |
| `js/builder.js` | Lägger ut en bana från manuset och kontrollerar att varje hopp går att klara |
| `js/city.js`, `js/citystyles.js` | Städerna: var tornen, broarna, tågen och bilarna finns, och hur de ser ut i porslin och i radiodelar |
| `js/wonders.js` | Varje planets egna saker: maskrosor, snäckhus, kittlar, isvågor, kugghjul, maneter, planetarier |
| `js/grand.js` | De stora verken och portarna längs vägen |
| `js/enemies.js` | Fienderna: hur de ser ut, rör sig och beter sig |
| `js/graphics.js`, `js/lod.js` | Grafiknivåerna, och enklare material för det som är långt bort |
| `js/nilo.js`, `js/sculpt.js` | Nilo: figuren, pälsen och alla rörelser |
| `js/kit.js` | Klippor, buskar, gräs och lyktor som flera planeter delar |
| `js/cards.js` | Målade växter på plana ytor: klängväxter, mossa, blad och gräs |
| `js/atmos.js` | Luften och himlen: dis som ligger lågt, moln, planeter och berg runt kanten |
| `js/detail.js` | Ytmönster: gräs, sand, snö, mossa, sten, plåt och plattor, ritade när spelet startar |
| `js/weather.js` | Regn med blixtar och rök från skorstenar |
| `js/terrain.js` | Landskapet: höjder runt vägen, raviner under hoppen, klippor med avsatser, öppet land längre bort |
| `js/generator.js` | Gör banan lång: lägger till tre akter av delar som planeten har, och styr runt det som redan är byggt |
| `js/player.js` | Hur Nilo rör sig: spring, hopp, glidning, slag, räls och ringar |
| `js/world.js` | Kollision mot marken, väggar och plattor som rör sig |
| `js/models.js` | Dot, skeppet, lådor, muttrar, stjärnkuggen, kontrollpunkter och portalen |
| `js/props.js` | Natur och byggnader: öar, träd, svampar, kristaller, kupolhus, utposter, master med mera |
| `js/main.js` | Menyer, kameran, lådor och muttrar, och själva spelloopen |
| `js/input.js`, `js/audio.js` | Kontroller och ljud |

Designen och vad den bygger på står i [DESIGN.md](DESIGN.md).

## Om det går tungt

Grafiken har fem nivåer och ställer in sig själv: spelet mäter hur snabbt bilderna kommer och går ner eller
upp tills det flyter. I pausmenyn kan du låsa en nivå, och där står också hur många bilder per sekund du får och
vilket grafikkort som används. Står det på titelskärmen att webbläsaren inte använder grafikkortet: slå på
maskinvaruacceleration i webbläsarens inställningar, under System, och starta om den. På en bärbar dator hjälper
det att ha laddaren i.

## Tester

`tests/run_tests.py` spelar alla tio planeterna i en Chrome utan fönster. En bot gör varje hopp,
varje räls, varje ring, varje studsplatta och varje rörlig platta med spelets egen fysik. En andra
bot spelar hela huvudvägen från skeppet till portalen och tar tid, och testet kräver minst två
minuter. Sedan testar den lådorna, stjärnkuggen, kontrollpunkterna, fall och målet, fienderna på varje planet, och
den automatiska grafiken mot låtsasdatorer. Testerna körs på GitHub vid
varje pull request.

```sh
pip install playwright
python game/tests/run_tests.py
```
