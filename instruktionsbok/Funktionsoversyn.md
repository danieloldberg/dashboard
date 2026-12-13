# Funktionsöversyn – Aura 3.19.0

Jämförelse mellan originalet i `5620b41` och `3.19.0-standalone.2`.
Originalmotorn som hämtades från HA-servern var byteidentisk med referensen.

## Orsak och rättningar

Den första installationen använde standardkonfigurationens 28 inställningar.
Originalets verkliga `mitt_hem` hade 99. De uteblivna kopplingarna dolde bland annat
Energi och Väder och tappade egna rum, inköpslistor och elbil.
Hela blocket har importerats oförändrat från den installerade Aura-dashboarden.
Personlig `config.json` ligger utanför Git.

Översynen återställde också administrationslänkar, Manrope, originalets moderna CSS
och streckkodsläsning utan `BarcodeDetector`. Enhetsdialogerna kompletterades med
bild-/kartvisning, MJPEG, driftläge, sugkraft, position, volym och sensorhistorik.

## Genomgångna sidor

| Sida | Återanvänt innehåll och funktioner |
|---|---|
| Hem | Rum, klimat, enheter, scener, närvaro, väder, elpris, välkomst- och godnattfunktioner |
| Ljus | Rumsval, dimring, färg, scener, ljuseffekter och partyläge |
| Värme | Termostater, temperatur, driftlägen och gemensamma lägen |
| Media | Spelare, uppspelning, volym, bibliotek, kö, TV och Music Assistant |
| Energi | Timpriser idag/imorgon, billigaste tider, apparatkostnader, förbrukning, sol/batteri och elbil |
| Bil | Elbilen i bred form, laddboxens nyckeltal och Smart laddning (samma kort som på Energi, i större format) |
| Säkerhet | Larm, kodpanel, dörrar, lås, sensorer, kameror, loggbok och Frigate |
| Utomhus | Nuvarande väder, prognoser, radar, pollen, varningar, måne och
|  | norrsken – samt markiser, gardiner, rullgardiner, garage och deras lägen
|  | (Garage- och Väder-sidorna sammanslagna; gamla `portar` i `_sidor` mappas hit) |
| Hushåll | Inköp/erbjudanden, skanning, att göra, kalender, dammsugare/karta, kaffe, buss, växter och spa |
| System | Teman, diagnos, hälsa, server, batterier och administrationslänkar |

Alla tio siddefinitioner, synlighetsregler, den normaliserade konfigurationen och
49 ursprungliga kortfunktioner jämförs automatiskt med originalmotorn på samma testdata.
De tre tillagda kortfunktionerna (smart, vitvaror, matsedel) tillåts utöver de 49.
Representativa styrkommandon jämförs också.

Webbläsartester använder både en komplett testkonfiguration och den importerade
hemkonfigurationen med **simulerade enhetsvärden**. De kontrollerar navigation,
48 timprisstaplar, elbil, dialogkommandon, historik, kartbilder och en faktiskt
avkodad EAN-13 utan native-läsare eller extern nätåtkomst.

## Tillagt från Desktop Dashboard (standalone.3, 2026-12-12)

Funktioner som fanns i hemmets **Desktop Dashboard** (`mushroom-dashboard`, Mushroom-baserad)
men saknades i Aura har lagts in som valfria tillägg där de hör hemma i systemet.
Utan nya nycklar i `config.json` är inställningar, sidstruktur, kortinnehåll och
styrkommandon fortfarande exakt som i originalet (paritetstestet ovan).
De tre nya kortfunktionerna **smart** (smartladdning), **vitvaror** och **matsedel**
testas i `tests/desktop-features.test.mjs`.

| Desktop Dashboard | I Aura |
|---|---|
| Garo laddbox-kort (status, effekt, ström, dag/session, start/stopp) | Elbilskortet: laddboxrad via `_elbil.box_prefix` + `laddbox` (på **Bil**-sidan och kompakt på Energi); laddboxens nyckeltal på Bil-sidan |
| EV6-service (km kvar) | Elbilskortet: rad via `_elbil.service` |
| Laddläge + schemalagda tider (laddläges-väljare + på/av-tider) | Smartladdningskortets inställningar, via `_elbil.laddlage`, `laddlage_pa`, `laddlage_av` |
| Smart laddning (EV Smart Charging: status, 48 h-plan, prisgräns, SoC, tider, start/stopp) | Eget kort **Smart laddning** på den nya **Bil**-sidan (och kompakt på Energi), via `_elbil.smart_prefix`. Planen visas som 48 timstaplar (höjden = andel av timmen som planeras, 1/4–4/4) med tidaxel och nu-pil vid aktuell timme; detaljer under *Inställningar* |
| Kupévärmare (timer, 30 min) | Hem-ruta via `_enheter` (timer-stöd även i enhetsdialogen: starta/pausa/avbryt) |
| TV Plug, TV-volymstak, Blockera barnsurf | Hem-rutor via `_enheter` (växla på rutan; volymtakets värde visas och ändras via ikonknappen) |
| Energy Mode + Super Saver-tid | **Värme**, i lägeskortet: `_huslage` + `_huslage_slut` |
| Tvätt/tork/disk/ugn-status | **Hushåll**, kortet Vitvaror via `_vitvaror` |
| Skolmat (Skogsgläntan, Gånghesterskolan) | **Hushåll**, kortet Matsedel via `_matsedel` (rätterna läses ur sensorns `courses`/`meals`) |
| Kontorslampa/-temp, fläktljus/-ström, utomhusgrupp, sänggrupp, varmvatten, Apple TV, barnens dörrar | Rummen/`_varme`/`_mediaspelare`/`_dorrar` i den egna `config.json` – behövde ingen ny kod |

**Medvetet utelämnat:** Desktop Dashboards första charger-kort är en Easee-mall
kopierad till Garo vars entiteter och `easee.*`-tjänster inte finns i Home Assistant
(22 av 28 interna referenser saknas). Allt fungerande på det kortet (status, effekt,
ström, session, dagens energi) täcks av laddboxraderna ovan. De gamla
`skolmat.*`-entiteterna finns inte längre och är ersatta av matsedel-sensorerna
(samma ompekning som i Desktop v2.0). Det dubbla EV-batteri-kortet behövs inte:
SoC:n visas i elbilskortets mätare.

## Avgränsningar i verifieringen

- Originalets Aura-motor och backendanrop återanvänds. Testerna verifierar inte
  varje extern integration mot en verklig backend.
- Home Assistants egna mer-info- och WebRTC-dialoger ersätts av fristående
  dialoger. Godtyckliga Lovelace-/Bubble-kort körs inte. Den granskade installerade
  dashboarden innehöll enbart `aura_app`, inga sådana extrakort.
- Lättläge och äldre webbläsares CSS-reserver förenklar visuella effekter.
  Korta surfplattor får rullning för att kontrollerna ska vara åtkomliga.
- Livevärden, verkliga enhetskommandon och den fysiska äldre surfplattan behöver
  fortfarande verifieras med en giltig HA-session.
