# Aura – fristående webbapp

Aura körs direkt i webbläsaren och ansluter till **Home Assistants WebSocket-API**.
Gränssnittet kräver varken Lovelace, button-card, HACS eller Home Assistants frontend.
Home Assistant behövs fortfarande som backend för enheter, data och tjänster.

Originalets vyer, illustrationer, teman och integrationer är återanvända från
[danieloldberg/dashboard](https://github.com/danieloldberg/dashboard), motor 3.19.0.
Appstart, anslutning, inloggning, ikoner och enhetsdialoger är fristående.

## Installera i Home Assistant

1. Kopiera **innehållet i [`www/aura/`](www/aura/)** till **`/config/www/aura/`**.
   Färdigbyggda filer ingår; Node.js behövs inte på Home Assistant eller surfplattan.
2. **Vid flytt från gamla Aura: importera dina befintliga inställningar**
   enligt avsnittet nedan och kopiera din `config.json` till samma katalog.
   Vid nyinstallation kan du börja med `config.example.json`.
   Exemplet hittar bland annat lampor, rum, värme och mediaspelare automatiskt,
   men saknar hemmets kopplingar till exempelvis elpris, väder och inköpslistor.
3. Öppna den här adressen direkt i surfplattans webbläsare eller kioskapp:

   ```text
   http://homeassistant.local:8123/local/aura/index.html
   ```

   Använd din vanliga HA-adress och `https` om din installation använder det.
   **Ta med `index.html`**; Home Assistant behöver inte servera katalogindex.
4. Skapa en **långlivad åtkomsttoken** från din profil → Säkerhet i Home Assistant.
   Använd vid behov en annan dator för detta steg. Klistra in token i Aura.
5. Lättläge styrs med `&lite=1` i tokenlänken. `&lite=0` ger fulla effekter.
   Utan parametern används `lite` i `config.json` (standard: på).

Om du skapar HA-katalogen `www` för första gången kan Home Assistant behöva startas om.
Samma app kan ligga i en annan underkatalog; appfiler och bilder har relativa sökvägar.

### Anslutning

- HA-adressen fylls normalt i från sidans egen adress.
- Status uppdateras live. Vid nätavbrott visas en statusrad, sedan ansluter appen
  igen med nytt tillstånd och återställda prenumerationer.
- Kommandon under avbrott ger ett felmeddelande och köas inte för senare körning.
- Token finns i minnet under sessionen. **Kom ihåg anslutningen** lägger den i
  den aktuella webbläsarens `localStorage`. Webbläsarens rensning av webbplatsdata tar bort den.
- Lägg aldrig token i `config.json`: filer under `/local/` är offentligt läsbara.
- Om appen ligger på en annan server anges `homeAssistantUrl` i konfigurationen.
  HTTPS-sidor måste ansluta till HTTPS/WSS. Bilder och externa integrationer kan
  dessutom ha egna regler för åtkomst mellan olika ursprung.

### Ange token direkt i URL

```text
http://homeassistant.local:8123/local/aura/index.html?token=ey...
```

Appen ansluter automatiskt med token från URL:en till sidans HA-adress, eller
`homeAssistantUrl` om den är inställd i `config.json`. Token används för
WebSocket-autentisering; alla efterföljande HA-anrop går via den anslutningen.
URL-token har företräde framför en tidigare ihågkommen anslutning.

Tokenparametern ligger kvar i adressfältet. Vid omladdning ansluter appen
automatiskt igen med samma token. URL-inloggning lägger inte token i localStorage.
En tom eller nekad token visar anslutningssidan med ett felmeddelande.

## Ställ in ditt hem

Se [konfigurationsguiden](instruktionsbok/Aura_instruktionsbok.md).
Ett litet exempel på `config.json`:

```json
{
  "homeAssistantUrl": "",
  "lite": true,
  "mitt_hem": {
    "_hem_namn": "Mitt hem",
    "_tema": "ljus",
    "_bakgrundsbild": "oversikt.webp",
    "_rum": [
      {
        "namn": "Vardagsrum",
        "temp": "sensor.vardagsrum_temperatur",
        "lampor": [
          { "entity": "light.taklampa", "namn": "Taklampan", "typ": "pendel" }
        ]
      }
    ],
    "_vader": "weather.hem",
    "_vilo": false,
    "_norrsken": false
  }
}
```

Egna bilder läggs i `bilder/`. Tom `_rum: []` hämtar lampor från HA:s områden.
Om användaren inte får läsa områdesregistren kan du ange rummen manuellt;
lamporna visas annars i **Övrigt**.

### Återanvänd gamla inställningar

På din dator, i projektkatalogen:

```sh
npm ci
npm run import-config -- /sökväg/till/min-aura-dashboard.yaml
```

Det läser `button_card_templates.mitt_hem.variables` och skapar
`www/aura/config.json`. En befintlig fil skrivs inte över.
Du kan även konvertera en YAML-fil med bara `mitt_hem` eller dess `_`-inställningar.
HA:s JSON-export från `.storage/lovelace.dashboard_aura` stöds också:

```sh
npm run import-config -- /sökväg/till/lovelace.dashboard_aura
```

Hela inställningsblocket följer med, inklusive listor, egna bilder och avstängda
funktioner. **Energi** visas när elpris, sol/batteri eller elbil är konfigurerat;
**Väder** kräver `_vader`. Samma synlighetsregler gäller som i originalet.
Originalets personliga exempel ligger i `legacy/dashboard/`; välj dina egna entiteter.

## Äldre surfplattor

**Teknisk målnivå: Chrome/Android WebView 57 eller senare**, med JavaScript,
WebSocket, CSS Grid, CSS-variabler och Pointer Events. Android-versionen ensam
avgör inte WebView-versionen.

- JavaScript byggs till **ES5**, inklusive asynkrona funktioner.
- Nödvändiga kompletteringar för nyare standardfunktioner följer med.
- Appen använder vanliga DOM-element och lokala SVG-ikoner, inte HA:s
  webbkomponenter, Shadow DOM eller en modulladdare.
- Originalets CSS används i moderna webbläsare. Äldre motorer får reservlösningar
  för bland annat `inset`, `place-items`, `color-mix`, viewport-enheter och avstånd.
- Lättläge stänger av animationer och bakgrundsoskärpa. Färger och teman finns kvar.
- Originalets Manrope-typsnitt följer med lokalt.

**Verifierat:** ES5-syntax och automatiserade tester i aktuell Chromium, både
surfplatte- och mobilstorlek, inklusive test med flera nyare API:er borttagna.
Fysisk äldre WebView och en riktig HA-installation behöver fortfarande provas.
Versioner före 57 stöds inte av layouten.

### Funktioner med särskilda förutsättningar

- ICA-listor, Music Assistant, Frigate, väder, spabad osv. använder samma
  backendintegrationer som originalet. Installera dem i HA om du behöver dem.
- Kamera och bildentiteter visar bilder via HA. Kameradialogen har även **Live**
  via HA:s MJPEG-proxy. Video/Frigate-klipp beror på webbläsarens formatstöd;
  HA:s egna kamera-/WebRTC-dialoger laddas inte.
- Enheternas **mer info** öppnar Auras egen status- och styrdialog.
  Den har bland annat temperatur/driftläge, position, volym, sugkraft,
  sensorns dygnshistorik och dammsugarkarta.
  Specialbyggda Lovelace-/Bubble-kort används inte. En dammsugares gamla popup-länk
  öppnar enhetsdialogen med kartknapp när `karta` är konfigurerad.
- Streckkodsskanning använder webbläsarens `BarcodeDetector` när den finns.
  Annars används en lokalt paketerad ZXing-läsare, även för foton på äldre WebView.
- Systemsidans administrationslänkar öppnar Home Assistant i en separat flik.
- QR-koder genereras lokalt. Valfria datatjänster som Open Food Facts,
  NOAA, RainViewer och Music Assistant-partyskärm behöver nätåtkomst.
- Nedräkningar som måste fungera när surfplattan sover bör ligga i HA-skripten
  under `skript/`, precis som i originalet.
- Funktioner från hemmets Desktop Dashboard (laddboxstatistik, smartladdning,
  laddläge/schema, extra enheter som kupévärmartimer och TV-volymtak,
  husläge, vitvaror och skolmat) är tillagda som valfria inställningar i
  `mitt_hem`: `_elbil.box_prefix`, `_elbil.smart_prefix`, `_elbil.service`,
  `_elbil.laddlage`/`laddlage_pa`/`laddlage_av`, `_enheter`, `_vitvaror`,
  `_matsedel`, `_huslage` och `_huslage_slut`. Utan dem är appen oförändrad
  jämfört med originalet. Se [konfigurationsguiden](instruktionsbok/Aura_instruktionsbok.md)
  och [funktionsöversikten](instruktionsbok/Funktionsoversyn.md).

## Prova och utveckla lokalt

```sh
npm ci
npm run build
npm run dev
```

Öppna **http://127.0.0.1:4173/aura/index.html?demo=1**.
Demot har lampor, väder, värme, gardin, larm, media och att-göra-lista och styr
inga riktiga enheter. Det kan även öppnas från appens anslutningssida.

Efter källkodsändringar: kör `npm run build` och ladda om webbläsaren.
Den lokala servern bygger inte automatiskt.

### Kontroller

```sh
npx playwright install chromium
npm run check
```

Kontrollerna omfattar byggresultatets ES5-syntax, API-autentisering, svar från
tjänsteanrop, tillståndsändringar under uppstart, återanslutning/prenumerationer,
felhantering och appens vyer, styrning och dialoger. HA-protokollet testas mot
en lokal simulering. Skärmbilder hamnar i `test-results/`.
Paritetstester jämför alla tio siddefinitioner och 49 kortfunktioner mot
originalmotorn. För att också testa dina importerade inställningar med simulerade
enhetsvärden:

```sh
AURA_PARITY_CONFIG=www/aura/config.json npm run check
```

Se [funktionsöversynen](instruktionsbok/Funktionsoversyn.md) för omfattning och
skillnader som följer av fristående drift.

## Uppdatera installationen

Kör `npm ci` och `npm run build` om du har ändrat källkoden.
Kopiera `index.html`, `app.js`, `app.css`, `qrcode.js`, `barcode.js`, `fonts/` och `THIRD-PARTY.txt`
till `/config/www/aura/`, och ladda om sidan. **Behåll din `config.json` och dina bilder.**
Appen lagrar inte en egen kodkopia i webbläsaren. Vid gammal version: rensa
webbläsarens HTTP-cache eller gör en hård omladdning.

## Projektets filer

| Sökväg | Innehåll |
|---|---|
| `www/aura/` | Färdig webbapp att kopiera till HA |
| `src/app.js`, `src/ha-client.js` | Appstart, dialoger, inloggning och API-klient |
| `src/motor.js` | Återanvänd gränssnittsmotor |
| `scripts/` | Bygge, lokal webbserver och YAML-konvertering |
| `tests/` | Protokoll- och webbläsartester |
| `automationer/`, `skript/`, `custom_components/` | Valfria HA-backenddelar från originalet |
| `legacy/` | Originalets Lovelace-konfiguration och detaljerade inställningsreferens |
| `skarmbilder/`, `skisser/` | Originalets bilder och skisser; utseendet kan skilja sig något |

## Licens

[MIT](LICENSE). Ursprunglig Aura av Daniel Oldberg.
Material Design Icons och övriga tredjepartslicenser finns i
[`www/aura/THIRD-PARTY.txt`](www/aura/THIRD-PARTY.txt).
