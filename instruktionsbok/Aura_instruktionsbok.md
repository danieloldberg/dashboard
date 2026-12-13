# Konfigurera Aura som fristående webbapp

Installationen beskrivs i [README](../README.md). Alla hem-inställningar ligger i
`/config/www/aura/config.json → mitt_hem`. Ladda om appen efter ändringar.

## JSON i stället för dashboard-YAML

- Nycklar och text har dubbla citattecken.
- Använd komma mellan egenskaper, men inget komma efter den sista.
- `true`, `false`, tal och `[]` skrivs utan citattecken.
- JSON tillåter inte kommentarer.
- Använd `npm run import-config -- min-dashboard.yaml` för befintliga YAML-inställningar.
- Samma kommando läser HA:s JSON-fil `.storage/lovelace.dashboard_aura`.

`config.example.json` innehåller neutrala standardvärden. `config.json` ingår
inte i versionshanteringen och ändras inte när appen byggs.

## Vanliga inställningar

### Välj sidor och ordning

Ange `_sidor` under `mitt_hem` i `config.json`:

```json
"_sidor": ["hem", "ljus", "varme", "energi", "bil", "vader", "hushall"]
```

Listan styr navigationens ordning och vilka sidor som byggs. Exemplet utelämnar
Media, Säkerhet och System. Alla tillåtna ID:n är `hem`, `ljus`,
`varme`, `media`, `energi`, `bil`, `sakerhet`, `vader`, `hushall`, `system`.
Sidan `vader` heter **Utomhus** i menyerna och innehåller även garage,
gardiner och markiser. Det gamla ID:t `portar` i listan ger samma
Utomhus-sida (en gång, på `portar`-postens plats om den kommer först).
Valda sidor visas även om deras enheter ännu inte har konfigurerats.
Utan `_sidor` gäller originalets automatiska sidval.
Dubbletter och okända ID:n ignoreras; om inga giltiga sidor återstår visas Hem.
Listan påverkar sidorna, inte enhetskort på exempelvis Hem.

| Nyckel under `mitt_hem` | Innehåll |
|---|---|
| `_hem_namn`, `_plats` | Hemmets namn och ort |
| `_tema` | `ljus`, `mork`, `noir`, `linne`, `glas` eller `aurora` |
| `_accent` | Valfri egen accentfärg, exempelvis `#7568FF` |
| `_bakgrundsbild` | Filnamn i `bilder/`, eller en fullständig URL |
| `_rum` | Rum med `namn`, `bild`, `temp`, `fukt`, `lampor`. `[]` ger automatisk upptäckt |
| `_scener` | Scen-ID:n eller objekt med `entity`, `namn`, `ikon`, `farg` |
| `_mediaspelare` | Lista med `media_player.…`. `[]` hittar spelarna automatiskt |
| `_vader` | Väderentitet, exempelvis `weather.hem` |
| `_elpris` | Tibber-/Nordpool-sensor |
| `_varme` | Klimatentiteter; `[]` hittar dem automatiskt |
| `_markiser`, `_gardiner`, `_rullgardiner`, `_garage` | Cover-entiteter; `[]` hittar dem automatiskt |
| `_larm` | `alarm_control_panel.…` |
| `_dorrar`, `_fonster`, `_las`, `_rorelse`, `_larmgivare` | Listor med relevanta entiteter |
| `_kameror` | Kameralista; `[]` hittar kamerorna automatiskt |
| `_att_gora` | En vanlig `todo.…`-lista |
| `_handla` | Inköpslista, exempelvis `todo.ica_att_handla` |
| `_enheter` | Extra rutor på Hem: `{entity, namn, ikon, varde, enhet, varaktighet}` – switchar, timers (t.ex. kupévärmaren), hjälpare |
| `_vitvaror` | Statusrader i Hushåll: `{entity, namn, ikon}` för tvätt/tork/disk/ugn |
| `_matsedel` | Skolans matsedel i Hushåll: `{entity, namn}` – sensorer med rätter i `courses`/`meals` |
| `_huslage`, `_huslage_slut` | Husets energiläge (select + sluttid) i Värme, t.ex. Normal/Super Saver |
| `_kalendrar` | Lista med `calendar.…`; `[]` hittar dem automatiskt |
| `_vilo` | Minuter till viloskärm, eller `false` |
| `_norrsken`, `_radar` | Aktiverar externa prognos-/karttjänster |

Inställningarna är i huvudsak samma som originalets. Den
[detaljerade referensen](../legacy/instruktionsbok/Aura_instruktionsbok.md)
beskriver även solceller, batteri, elbil, spabad, kaffe, växter och bussar.
Dess YAML-exempel kan konverteras; dess Lovelace-installation används inte.

### Rum och lampor

```json
{
  "homeAssistantUrl": "",
  "lite": true,
  "mitt_hem": {
    "_hem_namn": "Mitt hem",
    "_rum": [
      {
        "namn": "Vardagsrum",
        "bild": "vardagsrum.webp",
        "temp": "sensor.vardagsrum_temperatur",
        "lampor": [
          {
            "entity": "light.sofflampan",
            "namn": "Sofflampan",
            "typ": "golv",
            "ikon": "mdi:floor-lamp"
          },
          "light.taklampa"
        ]
      }
    ],
    "_vader": "weather.hem"
  }
}
```

`typ` väljer originalets ritade lampa, exempelvis `tak`, `pendel`, `golv`, `bord`,
`klot`, `krona`, `led` eller ett eget bildfilnamn.
Ikoner som används i originalet följer med. Om du använder ytterligare
`mdi:…`-ikoner: lägg dem i din lokala `config.json` och kör `npm run build`
innan du kopierar appen. Okända ikoner får en frågeteckenikon som reserv.

### Flera inköpslistor

```json
{
  "_handla": [
    { "lista": "todo.ica_att_handla" },
    { "lista": "todo.annan_butik", "butik": "Annan butik" }
  ]
}
```

Detta är ett utdrag som läggs under `mitt_hem`, inte en komplett `config.json`.

### Laddbox, smartladdning, vitvaror, matsedel och extra enheter

Tillval från hemmets Desktop Dashboard. Alla är frivilliga; utan dem ser
sidorna ut som i originalet. Fullständig genomgång finns i
[Funktionsöversikten](Funktionsoversyn.md).

**Elbilens laddbox och smartladdning** läggs i `_elbil`-blocket:

```json
"_elbil": {
  "box_prefix": "garo_wallbox",
  "smart_prefix": "ev_smart_charging",
  "service": "sensor.bil_service_km",
  "laddlage": "input_select.laddlage",
  "laddlage_pa": "input_datetime.laddlage_pa",
  "laddlage_av": "input_datetime.laddlage_av"
}
```

- `box_prefix` hittar laddboxens sensorer (`status`, `charging_power`,
  `charging_current`, `daily_energy`, `session_energy`, `temperature`,
  `current_limit`). Statusraden *Laddboxen* visas på elbilskortet och
  dag/session/temp/maxström som nyckeltal på Bil-sidan (se nedan).
- `smart_prefix` hittar smartladdningens status-, plan- och
  inställningsentiteter (t.ex. EV Smart Charging). Kortet **Smart laddning**
  på Bil-sidan visar status på svenska, planerat pass, 48 timstaplar över två dygn (höjden = andel av timmen som planeras) med tidaxel och nu-pil vid aktuell timme,
  *Starta nu/Stoppa* och – under *Inställningar* – prisgräns, minsta SoC,
  tider och flaggorna.
- `laddlage` med tiderna hör till samma kort (*Laddläge & schema*).
- `service` visar *Service om … km* på elbilskortet.

**Bil-sidan** dyker upp i menyerna när `_elbil` är inställt (eller när
`bil` står i `_sidor`). Där samlas elbilen i bred form (med mätarrutorna
*TILL %*, kostnad och lås), Smart laddning-kortet och laddboxens nyckeltal.
Energi-sidan innehåller bara elpris, förbrukning och sol/batteri – allt
om bilen bor på Bil-sidan. Hem-rutan för elbilen och förslaget om att
sätta i laddkabeln länkar dit. Utan `bil` i `_sidor` (och utan `_elbil`
i autoläget) finns ingen bilöversikt alls, så behåll `bil` i listan om
du vill ha sidan.

**Extra enheter på Hem** (`_enheter`), t.ex. kupévärmarens timer, TV-pluggen
och ett volymtak:

```json
"_enheter": [
  { "entity": "timer.kupevarmare", "namn": "Kupévärmare", "ikon": "mdi:car-defrost-front", "varaktighet": "00:30:00" },
  { "entity": "switch.tv_uttag", "namn": "TV Plug", "ikon": "mdi:power-plug-outline" },
  { "entity": "input_boolean.volymtak", "namn": "TV-volymstak", "ikon": "mdi:volume-high", "varde": "input_number.maxvolym", "enhet": "%" }
]
```

Reglaget på rutan växlar/startar. Timern visar *Klar om …* när den går;
`varde` är en extra hjälpare vars värde visas på rutan och redigeras via
ikonknappen. Tryck på rutan för enhetens dialog (timerns dialog kan starta,
pausa och avbryta).

**Vitvaror och matsedel** i Hushåll:

```json
"_vitvaror": [
  { "entity": "binary_sensor.washing_machine_status", "namn": "Tvättmaskin", "ikon": "mdi:washing-machine" },
  { "entity": "sensor.dishwasher_operation_state", "namn": "Diskmaskin", "ikon": "mdi:dishwasher" }
],
"_matsedel": [
  { "entity": "sensor.skola_lunch", "namn": "Skogsgläntan" }
]
```

Vitvaror visar status (*Kör*, *Klar*, *Står still* …) och sedan när läget
ändrades. Matsedelns rätter läses ur sensorns attribut `courses` eller
`meals`; utan rätter står *Ingen meny idag*.

**Husets läge** i Värme (`_huslage` + `_huslage_slut`): valda läget visas som
chips (t.ex. *Normal / Super Saver*) och sluttiden som *Slut 19:00*.
Tryck på chippen för att byta, på tiden för att ändra den.

## Felsökning

| Symtom | Kontrollera |
|---|---|
| 404 på appen | Filen ska ligga i `/config/www/aura/index.html`, adressen är `/local/aura/index.html` |
| Fel i `config.json` | Korrekt JSON, ett objekt under `mitt_hem`, inga kommentarer eller avslutande komman |
| Token nekas | Skapa en ny långlivad token i HA och klistra in den på anslutningssidan |
| Anslutning bryts | HA-adress, nätverk, HTTPS-certifikat och eventuell proxies WebSocket-stöd |
| Ingen anslutning från HTTPS | Använd en HTTPS-adress till HA så att WebSocket går via WSS |
| Värden finns men rum saknas | Ange `_rum` manuellt eller använd ett konto som kan läsa registren |
| En funktion saknas | Kontrollera entitets-ID och att backendintegrationen finns i HA |
| Energi eller Väder saknas | Importera gamla `mitt_hem`; kontrollera `_elpris` respektive `_vader`. Standardexemplet saknar dessa kopplingar |
| Okänd gammal WebView | Kontrollera versionen i webbläsarens inställningar. Målnivån är 57+ |
| Seg rendering | Lägg till `&lite=1` i tokenlänken. `&lite=0` stänger av lättläget; annars används `lite` i `config.json` |
| Fel eller saknade entiteter | **System → Utseende → Diagnos** listar konfigurerade ID:n som inte finns |
| Gammal Bubble-popup fungerar inte | Ta bort dess `popup`-inställning; använd Auras enhetskontroller |

Token kan anges på anslutningssidan eller med `index.html?token=ey...` för
automatisk anslutning. Lägg den aldrig i en fil under `/config/www`.
