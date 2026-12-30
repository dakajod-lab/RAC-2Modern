# Nilo & Dot: Jakten på stjärnkuggarna

Ett eget 3D-plattformsspel i samma stil som Ratchet & Clank 2, med tio planeter. Det körs i
webbläsaren och behöver ingen skiva, eftersom allt i spelet är gjort från grunden.

![Nilo på Vindhem](../docs/images/nilo-vindhem.jpg)

Du spelar **Nilo**, en *fjuning*: ett litet pälsdjur med långa öron, yvig svans, röd halsduk och en
kugghammare. **Dot** är en svävande lyktrobot med ett öga och en paraplyhatt. Varje planet är en plats där
något har stannat: en hamn utan vind, en robotfabrik som löpt amok, en fyr som slocknat. Ni tar er igenom fyra
delar av platsen till dess **hjärta**, och slår igång det med hammaren. Då händer något stort, och portalen öppnas. Längs vägen finns lådor att slå sönder och muttrar att
samla. På varje planet finns också en gömd **stjärnkugge** på en sidostig.

Det handlar om hopp, plattformar och lådor, med några små fiender på varje planet. Nilo har kugghammaren,
fem vapen och fyra hjärtan. Tar de slut börjar du om vid senaste kontrollpunkten, med alla hjärtan tillbaka.

Varje planet ligger i ett eget landskap med kullar, platåer, raviner och sjöar. Vägen slingrar
sig fram som stigar och avsatser längs klippor och över raviner, och varje planet har
en egen stor idé: en stad av porslin, ett uttorkat hav, en storm som frös. Varje huvudväg är ungefär 1,2 km, med fyra
kontrollpunkter och 91 till 111 lådor. Testboten spelar en planet från skeppet till portalen på
knappt 3 till 3,5 minuter, utan att slå sönder lådor och utan sidostigar. En människa som också slår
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
| Slå sönder lådor, tryck på knappar | □ | J, F eller klick | Slå |
| Markslag | □ i luften | J i luften | Slå i luften |
| Skjut | ○ eller R2 | L eller högerklick | Skjut |
| Välj vapen | Håll △, peka med vänster spak, släpp | Håll Q och peka med mus eller WASD, eller 1–5 | Vapen |
| Förra vapnet | Tryck snabbt på △ | Tryck snabbt på Q, eller mushjulet | |
| Svinga dig i en ring | R1 | E | Ring |
| Kamera | Höger spak, tryck in den för att ställa kameran bakom dig | Piltangenter eller dra med musen, R | Dra på höger sida |
| Paus | Options | Esc eller P | II |

Koppla in PS5-kontrollen med USB eller Bluetooth och tryck på en knapp, så känner spelet igen den.
Chrome och Edge får kontrollen att vibrera när lådor går sönder. Webbläsare startar inte ljud från
en handkontroll, så klicka eller tryck en gång för att få ljud.

![Vapenhjulet](../docs/images/nilo-vapenhjul.jpg)

## Planeterna

| | Planet | Platsen | Uppdraget | De fyra delarna |
|---|---|---|---|---|
| 1 | Vindhem | Fröhamnen, på en guldäng med husstora maskrosor | Starta Storkvarnen, så att luftbåtarna kan lyfta | Ankomstbryggan, Magasinen, Fröfälten, Storkvarnen |
| 2 | Sandara | Utgrävningen, ett rymdskepp under ett uttorkat hav | Hitta kommandobryggan och väck skeppet | Lägret, Genom skrovet, Maskindäcket, Kommandobryggan |
| 3 | Mossmyr | Ljusbryggeriet, där ljuset till lyktorna kokas | Tänd elden under Stora kitteln | Lyktodlingen, Bryggsalen, Ångrören, Stora kitteln |
| 4 | Frostheim | Väderstationen, som frös stormen av misstag | Vrid på värmen i vädermaskinen | Baslägret, Vågtunnlarna, Linbanan, Vädermaskinen |
| 5 | Aurelia | Tefabriken i staden av porslin | Få igång den stora samovaren | Torget, Målarverkstan, Tekanalen, Stora samovaren |
| 6 | Glödverket | Robotfabriken, där de galna plåtkrypen byggs | Nå kontrollrummet och stäng av produktionen | Skrotgården, Smältverket, Löpande bandet, Kontrollrummet |
| 7 | Korallrev | Manetstationen, där forskare sköter maneter | Tänd fyren, så att valen hittar hem | Båthuset, Laboratoriet, Bubbeltrappan, Fyren |
| 8 | Kristallgrottan | Gruvan, som borrat för djupt | Väck kristallhjärtat | Nedfarten, Gruvjärnvägen, Krossen, Hjärtkammaren |
| 9 | Neonia | Radiohuset i staden av hemelektronik | Klättra upp i masten och få igång sändningen | Skivgatan, Studio ett, Mixerbordet, Sändarmasten |
| 10 | Stjärnstationen | Rymdhamnen, där alla skepp väntar | Skjut upp raketen med den sista stjärnkuggen | Ankomsthallen, Hangaren, Dockningsarmarna, Startrampen |

### Det som finns på platserna

- **Dörrar** öppnas när du slår på den röda knappen med hammaren.
- **Löpande band** bär dig framåt, eller håller emot.
- **Pressar** skakar och lyser rött innan de faller. En träff kostar ett hjärta.
- **Fläktar** i golvet: hoppa och håll in ✕, så lyfter Dot dig till nästa avsats.
- **Farkoster** väntar på dig och åker när du kliver på: luftbåt, släde, kittel, linbana, tekopp, gruvvagn med flera.
- **Hjärtat** tål tre slag innan det startar. Först då öppnas portalen.

### Vapnen

Alla fem finns med från början. Spelet står stilla medan vapenhjulet är öppet. Skotten kommer tillbaka av sig själva
när vapnet får vila, och ett sikte visar vad Nilo skjuter på.

| Vapen | Vad det gör |
|---|---|
| **Skrällan** | Hagelgevär. En bred kon som är starkast på nära håll och knuffar Nilo bakåt |
| **Nitspruten** | Snabbskjutare. Håll in knappen |
| **Dundraren** | Bombkastare. Bomben flyger i en båge och tar allt i närheten |
| **Platsbytaren** | Nilo och fienden byter plats. Gör det i luften över ett stup, så är det fienden som faller |
| **Bubblaren** | Fienden fastnar i en bubbla och svävar en stund. Du kan studsa högt på bubblorna, även på tomma |

Vapnen slår också sönder lådor och trycker på dörrknappar, utom Platsbytaren och Bubblaren. Platsens hjärta startar bara med hammaren.

### Fienderna

De är 10 på första planeten och 23 på sista, i varje planets färger. Skjut dem, slå dem, gör ett markslag eller hoppa på dem.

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
| `js/levels.js` | De tio planeterna: färger, ljus, natur och musik |
| `js/stories.js` | Berättelserna: varje plats uppdrag, fyra delar, Dots repliker, farkoster, hallarnas inredning och slutet |
| `js/places.js` | Det folk har byggt: portar med skyltar, hallar, band, pressar, dörrar, fläktar, farkoster, torn och hjärtat |
| `js/works.js` | De stora byggena: kvarnen, bryggeriet, vädermaskinen, robotarna, fyren, valen, masten, raketen med flera |
| `js/builder.js` | Lägger ut banans delar och kontrollerar att varje hopp går att klara |
| `js/city.js`, `js/citystyles.js` | Städerna: var tornen, broarna, tågen och bilarna finns, och hur de ser ut i porslin och i radiodelar |
| `js/wonders.js` | Varje planets egna saker: maskrosor, snäckhus, kittlar, isvågor, kugghjul, maneter, planetarier |
| `js/grand.js` | De stora verken och portarna längs vägen |
| `js/weapons.js`, `js/wheel.js` | De fem vapnen: hur de ser ut och vad de gör, och hjulet man väljer med |
| `js/enemies.js` | Fienderna: hur de ser ut, rör sig och beter sig |
| `js/graphics.js`, `js/lod.js` | Grafiknivåerna, och enklare material för det som är långt bort |
| `js/nilo.js`, `js/sculpt.js` | Nilo: figuren, pälsen och alla rörelser |
| `js/kit.js` | Klippor, buskar, gräs och lyktor som flera planeter delar |
| `js/cards.js` | Målade växter på plana ytor: klängväxter, mossa, blad och gräs |
| `js/atmos.js` | Luften och himlen: dis som ligger lågt, moln, planeter och berg runt kanten |
| `js/detail.js` | Ytmönster: gräs, sand, snö, mossa, sten, plåt och plattor, ritade när spelet startar |
| `js/weather.js` | Regn med blixtar och rök från skorstenar |
| `js/terrain.js` | Landskapet: höjder runt vägen, raviner under hoppen, klippor med avsatser, öppet land längre bort |
| `js/generator.js` | Gör berättelsen till en bana: lägger ut de fyra delarnas planer och svänger runt det som redan är byggt |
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
varje räls, varje ring, varje studsplatta, varje rörlig platta, varje fläkt, varje farkost och varje dörr med
spelets egen fysik. En andra bot spelar hela huvudvägen från skeppet, genom de fyra delarna och hjärtat, till
portalen och tar tid, och testet kräver minst två minuter. Sedan testar den lådorna, stjärnkuggen, kontrollpunkterna,
fall, hjärtat och målet, knappar, dörrar, band och pressar, fienderna på varje planet, vapnen och vapenhjulet, och
den automatiska grafiken mot låtsasdatorer. Testerna körs på GitHub vid
varje pull request.

```sh
pip install playwright
python game/tests/run_tests.py
```
