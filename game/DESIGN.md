# Design

## Vad en typisk bana i Ratchet & Clank 1–3 har

Det här är vad Nilo & Dot lånar idéer från. Ingenting kopieras: inga figurer, namn, banor eller
bilder.

- **En planet är en bana.** Varje bana börjar vid skeppet på en landningsplatta och har en egen
  miljö, med egna färger och egen musik: öken, djungel, stad, is, fabrik.
- **Nya saker lärs ut på de första planeterna.** De första banorna lär ut grunderna med banans
  form, och nya prylar kommer en i taget.
- **Vägen är mest rak, med sidostigar.** Huvudvägen leder framåt. Korta sidostigar leder till
  något gömt, en guldskruv i originalen.
- **Lådor överallt.** Trälådor med skruvar är vanligast. Det finns också explosiva, röda lådor och
  lådor med ammunition och hälsa. Att slå sönder allt är en stor del av känslan.
- **Rörelse.** Dubbelhopp, glidning, räls att glida på (från tvåan), krokar att svinga sig i och
  plattor som rör sig.
- **Kontrollpunkter.** Faller man börjar man om vid den senaste, utan straff.
- **Stora vyer.** Banorna svävar ofta högt upp, med stora städer, berg eller planeter i bakgrunden.

## Vad Nilo & Dot gör av det

- **Tio planeter**, var och en med egen himmel, ljus, färgpalett, natur, partiklar och musik.
- **Varje bana är ett kort manus** i `js/levels.js`, till exempel
  `ground(14, 8).crates('w3').gap(3).ground(10, 7)`. Byggaren i `js/builder.js` går framåt som en
  sköldpadda och lägger ut mark, luckor, ramper, trappor, rörliga plattor, hissar, snurrande
  skivor, räls, ringar och studsplattor. Sedan klär den kanterna med planetens natur och bygger
  bakgrunden runt vägen.
- **Långa banor.** Efter det handskrivna början lägger `js/generator.js` till tre akter av delar
  som planeten har: löpsträckor, hoppserier, räls, ringar, hissar och så vidare. Byggaren håller
  reda på utrymmet varje del tar, och generatorn svänger när vägen framåt skulle krocka med något
  som redan finns. Varje akt slutar med en lådgård och en kontrollpunkt.
- **Ett landskap, inte en korridor.** `js/terrain.js` lägger ett höjdfält under hela planeten.
  Bredvid vägen finns en plan kant i vägens höjd, sedan antingen en klippa upp till en platå eller
  ett stup ner i en ravin. Under varje lucka, räls, ring och rörlig platta är marken bortskuren, så
  att hoppen förblir hopp. Längre bort blir det öppet land med kullar, platåer, dalar och sjöar.
  Natur och landmärken (väderkvarnar, byar, fyrar, torn, skorstenar, kupoler) står på platåerna.
  Branta sluttningar fungerar som väggar, och den som faller långt ner i en ravin börjar om vid
  senaste kontrollpunkten.
- **Städer.** Aurelia och Neonia har ingen terräng. I stället står hundratals skyskrapor på ett
  rutnät av kvarter runt vägen (`js/city.js`), med fönsterfasader, neonskyltar med påhittade namn,
  takdetaljer, sökarljus och filer av flygande bilar mellan tornen. Tornen håller nio meters
  avstånd från vägen, så vägen går som gångbroar och tak genom stadens gator, och gatorna lyser
  långt där nere.
- **Ratchet & Clank 2-detaljer.** Metallbroar med räcken över raviner på naturplaneterna, räcken
  längs gångvägarna i städerna och en automat vid skeppet på varje planet.
- **Inga omöjliga hopp.** Byggaren varnar för varje hopp som är längre än hjältens räckvidd, och
  botten i testerna spelar varje hopp och åktur med den riktiga fysiken.
- **Allt är kod.** Figurerna består av enkla former med material. Natur och byggnader slås ihop
  till ett fåtal meshar per bana, så att även en detaljerad bana går snabbt att rita på en mobil.

## Figurerna

- **Nilo** är en rosa axolotl med frilliga gälar, stora ögon, skyddsglasögon på pannan, en orange
  flygdräkt med verktygsbälte och en kugghammare. Svansen viftar och gälarna rör sig.
- **Dot** är en liten vit robot med ett turkost band, ett stort linsöga och en antenn. Dot svävar
  bredvid Nilo. När Nilo glider fäller Dot ut en propeller och lyfter.

Båda är egna figurer. Ratchet och Clank tillhör Insomniac Games och finns inte med.

## Rörelse

| | Värde |
|---|---|
| Springfart | 9 enheter per sekund |
| Hopp | cirka 2,2 enheter upp, cirka 6,7 framåt i full fart |
| Dubbelhopp | cirka 4 enheter upp, cirka 10 framåt |
| Glidning | faller 3 enheter per sekund |
| Räls | 15 enheter per sekund |
| Gravitation | 32, och 72 procent av det på Stjärnstationen |

Banornas luckor är högst 8,5 enheter (mindre när det går uppåt), och kanter är högst 2,9 enheter
högre än där man hoppar.
