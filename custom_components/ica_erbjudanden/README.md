# ICA erbjudanden (för Aura)

Hämtar din ICA-butiks veckoerbjudanden från ICA Handla – samma sidor som du ser i webbläsaren,
utan inloggning – och gör dem tillgängliga för Aura. Aura visar dem i handlakortet ("Att handla"),
markerar varor på din ICA-lista som är på erbjudande och låter dig lägga till erbjudanden med ett tryck.

## Installera

1. Kopiera mappen `ica_erbjudanden` till `/config/custom_components/` i Home Assistant.
2. Lägg till i `configuration.yaml`:

   ```yaml
   sensor:
     - platform: ica_erbjudanden
       butik: "1003722"     # siffrorna i adressen handlaprivatkund.ica.se/stores/1003722/...
   ```

3. Starta om Home Assistant. Första hämtningen tar ungefär en minut (en sida i taget).

## Inställningar

| Nyckel | Standard | Vad |
|---|---|---|
| `butik` | – | Butikens nummer från ICA Handla-adressen |
| `namn` | ICA erbjudanden | Sensorns namn |
| `kategorier` | mat och hushåll | Vilka kategorier som hämtas, t.ex. `["Mejeri & Ost", "Dryck"]` |
| `timmar` | 12 | Hur ofta erbjudandena hämtas (2–48) |

## Vad som skapas

- `sensor.ica_erbjudanden` – antal erbjudanden, med butik, uppdateringstid och antal per kategori.
- `ica_erbjudanden.lista` – åtgärd som svarar med listan (fält: `sok`, `kategori`, `max`). Används av Aura.
- `ica_erbjudanden.uppdatera` – hämtar direkt.

## Bra att veta

- Personliga erbjudanden (som kräver inloggning) ingår inte – bara butikens.
- ICA har inget officiellt gränssnitt för detta; ändrar ICA sina sidor kan integrationen behöva uppdateras.
- Hämtningen är skonsam: en sida i taget med paus emellan, två gånger per dygn.
