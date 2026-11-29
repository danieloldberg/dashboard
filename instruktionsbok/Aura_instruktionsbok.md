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
"_sidor": ["hem", "ljus", "portar", "varme", "energi", "vader", "hushall"]
```

Listan styr navigationens ordning och vilka sidor som byggs. Exemplet utelämnar
Media, Säkerhet och System. Alla tillåtna ID:n är `hem`, `ljus`, `portar`,
`varme`, `media`, `energi`, `sakerhet`, `vader`, `hushall`, `system`.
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
