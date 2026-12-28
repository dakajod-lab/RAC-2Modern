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

## Miljöerna i Ratchet & Clank 1–3

En genomgång av hur planeterna i de tre första spelen ser ut och är byggda, och vad Nilo & Dot tar
med sig därifrån. Allt nedan är egna ord. Inga bilder, banor eller figurer kopieras.

### Formerna

- **Rundad retrofuturism.** Byggnaderna är kupoler, kapslar, tunnor, ringar och tunna spiror,
  sällan raka lådor. Konceptkonsten från första spelet beskrev stilen som främmande växtlighet,
  kratrar och rundade, strömlinjeformade framtidsbyggnader.
- **Teknik ute i naturen.** Rör, slangar, antenner, parabolantenner, tankar och maskiner står i
  landskapet. Byggnader klumpar ihop sig till små bosättningar, utposter och landningsplattor.
- **Mycket upprepad detalj.** Motorn kunde återanvända delar (balkar, räcken, rör) många gånger,
  och småsaker som gräs, buskar och stenar ritades med en egen snabb metod. Därför är banorna
  fulla av små saker.

### Landskapet

- **En tydlig typ per planet:** ökenkanjoner med skiktade klippväggar (Veldin, Aridia, Barlow,
  Tabora), gröna platåer med klippor, vattenfall och hängbroar (Novalis), träsk och regnskog i
  regn (Oozla, Batalia, Umbris), is (Hoven, Siberius, Grelbin), lava och fabriker (Gaspar,
  Orxon, Smolg), tropiska öar (Pokitaru), och rymdstationer.
- **Kantiga klippor med avsatser**, och mark med målade mönster (gräs, sand, sten). Ljus och
  skugga är inbakade, mörkare i skrevor och vid klippfoten.
- **Vägen går högt.** Längs kanter, över broar och mellan platåer, med stup ner mot dalar, vatten
  eller dis.

### Städerna

- **Metropolis och Megapolis** har väldiga skyskrapor som försvinner ner i dis. Där finns
  flygande bilar i fasta filer på flera höjder, grav-tåg, landningsplattor, broar mellan tornen,
  och växter och mossa på byggnaderna.
- **Tornen** har rundade sektioner, kragar och kronor (kupoler, tefat, spiror), band av fönster och
  färgade detaljer. Stadens botten syns nästan aldrig.
- **Ljuset skiftar:** klar dag, skymning med röd himmel, eller natt med upplysta fönster.

### Himmel, ljus och luft

- **Starka himlar** med två huvudfärger (blått och orange, lila och guld, en gul eller röd himmel),
  moln och ofta en stor planet eller måne.
- **Djup genom luften.** Det som är långt bort bleknar mot himlens färg, och dis ligger lågt i
  dalar och mellan tornen. Berg och stadssiluetter står i flera lager bakom varandra.
- **Liv.** Trafik, skepp, rök, vatten, väder (regn, snö, sand) och blinkande lampor.

### Vad vi ändrade efter analysen

- **Ytmönster på allt** (`js/detail.js`): gräs, sand, snö, mossa, skiktad sten, plåtpaneler med
  nitar och plattor, ritade i början av spelet och lagda i världskoordinater. Platt mark får
  markens mönster, branta ytor får stenens, så inget sträcks ut i en sluttning. Terrängen väljer
  gräs eller sten för varje pixel efter lutningen, så klippkanterna blir skarpa.
- **Klippor med avsatser.** Branta sluttningar bryts upp i hyllor, så kanjonväggar och platåer får
  lager. Skrevor och klippfötter är mörkare.
- **Dis och himmel** (`js/atmos.js`): ett dis som är tjockt längst ner och tunnare högre upp, som
  börjar en bit bort så att det nära förblir klart. En himmel med drivande moln, långa molnband
  vid horisonten eller en nebulosa i rymden, planeter med band eller kratrar och en ljus kant.
  Berg i två lager runt kanten av kartan, blekare ju längre bort.
- **Städer i R&C-anda** (`js/city.js`): torn av staplade trummor med kragar, rundade skivor med
  avsatser, och torn av kapslar, med kupoler, tefat, spiror, takträdgårdar och antenner. Växter på
  kragar och avsatser, landningsplattor, broar mellan tornen, reklamskyltar med påhittade märken,
  ett grav-tåg, flygande bilar nära vägen och en ring av jättetorn i diset runt staden.
  Gångvägarna står på pelare som försvinner ner i diset.
- **Neonia i skymning** i stället för mörk natt: lila och orange himmel, varmt dis under staden
  och tänd fönster.
- **Bosättningar längs vägen:** var hundrade meter eller så står kupolhus, utposter av plåt,
  vattentorn, radiomaster, maskiner och landningsplattor med skepp, i varje planets färger.
- **Väder och liv:** regn med blixtar på Mossmyr, rök från skorstenarna på Glödverket.
- **Hängbroar** av plank och rep på Vindhem, Mossmyr och Korallrev, metallbroar på de andra.
- **Bara ljus lyser.** Glöden i bilden kommer bara från lampor och neon, så solbelyst mark är skarp.

Källor: Insomniacs konceptkonst från första spelet (beskriven på
[Gameranx](https://gameranx.com/updates/id/8766/article/insomniac-games-celebrates-ratchet-clank-s-10th-anniversary-with-vintage-concept-art/)),
en intervju med Insomniacs Chad Dezern om upprepad geometri på PS2 ([MCV](https://mcvuk.com/?p=62653)),
Game Developers postmortem för första spelet, wikisidorna om planeterna i Solana- och
Bogongalaxerna, och anteckningar om spelens grafikformat från modderingsprojekt.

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
- **Städer.** Aurelia och Neonia har ingen terräng. I stället står hundratals torn på ett rutnät
  av kvarter runt vägen (`js/city.js`, se ovan). Tornen håller tio meters avstånd från vägen, så
  vägen går som gångbroar och tak genom stadens gator.
- **Ratchet & Clank 2-detaljer.** Broar över raviner på naturplaneterna, räcken längs
  gångvägarna i städerna och en automat vid skeppet på varje planet.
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
