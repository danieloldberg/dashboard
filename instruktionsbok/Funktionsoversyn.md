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
| Gardiner/Garage | Markiser, gardiner, rullgardiner, garage och lägen |
| Värme | Termostater, temperatur, driftlägen och gemensamma lägen |
| Media | Spelare, uppspelning, volym, bibliotek, kö, TV och Music Assistant |
| Energi | Timpriser idag/imorgon, billigaste tider, apparatkostnader, förbrukning, sol/batteri och elbil |
| Säkerhet | Larm, kodpanel, dörrar, lås, sensorer, kameror, loggbok och Frigate |
| Väder | Nuvarande väder, prognoser, radar, pollen, varningar, måne och norrsken |
| Hushåll | Inköp/erbjudanden, skanning, att göra, kalender, dammsugare/karta, kaffe, buss, växter och spa |
| System | Teman, diagnos, hälsa, server, batterier och administrationslänkar |

Alla tio siddefinitioner, synlighetsregler, den normaliserade konfigurationen och
49 kortfunktioner jämförs automatiskt med originalmotorn på samma testdata.
Representativa styrkommandon jämförs också.

Webbläsartester använder både en komplett testkonfiguration och den importerade
hemkonfigurationen med **simulerade enhetsvärden**. De kontrollerar navigation,
48 timprisstaplar, elbil, dialogkommandon, historik, kartbilder och en faktiskt
avkodad EAN-13 utan native-läsare eller extern nätåtkomst.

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
