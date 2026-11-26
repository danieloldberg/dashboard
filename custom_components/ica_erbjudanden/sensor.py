"""ICA erbjudanden – butikens veckoerbjudanden från ICA Handla, för Aura.

Konfiguration i configuration.yaml:

    sensor:
      - platform: ica_erbjudanden
        butik: "1003722"          # siffrorna i adressen handlaprivatkund.ica.se/stores/1003722/...
        # kategorier: [...]       # valfritt – annars hämtas mat och hushåll
        # timmar: 12              # hur ofta (2–48 h)

Sensorn visar antalet erbjudanden. Själva listan hämtas med åtgärden
ica_erbjudanden.lista (som svarar med data), så att databasen inte fylls av stora attribut.
"""
from __future__ import annotations

import asyncio
import logging
from datetime import timedelta

import aiohttp
import voluptuous as vol

from homeassistant.components.sensor import PLATFORM_SCHEMA, SensorEntity
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import CoordinatorEntity, DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from . import ica_sida as sida

_LOGGER = logging.getLogger(__name__)
DOMAIN = "ica_erbjudanden"
PAUS = 1.5  # sekunder mellan sidorna – skonsamt mot ICA
STANDARD = ["Frukt & Grönt", "Kött, Chark & Fågel", "Fisk & Skaldjur", "Mejeri & Ost", "Bröd & Kakor", "Vegetariskt", "Färdigmat & Såser",
            "Glass, Godis & Snacks", "Dryck", "Skafferi", "Fryst", "Städ, Tvätt & Papper", "Djur", "Apotek"]
HUVUD = {"User-Agent": "Mozilla/5.0 (compatible; HomeAssistant ICA-erbjudanden)", "Accept": "text/html", "Accept-Language": "sv-SE,sv;q=0.9"}

PLATFORM_SCHEMA = PLATFORM_SCHEMA.extend({
    vol.Required("butik"): cv.string,
    vol.Optional("namn", default="ICA erbjudanden"): cv.string,
    vol.Optional("kategorier", default=STANDARD): vol.All(cv.ensure_list, [cv.string]),
    vol.Optional("timmar", default=12): vol.All(vol.Coerce(int), vol.Range(min=2, max=48)),
})


class IcaErbjudanden(DataUpdateCoordinator):
    def __init__(self, hass: HomeAssistant, butik: str, kategorier: list[str], timmar: int) -> None:
        super().__init__(hass, _LOGGER, name=f"ICA erbjudanden {butik}", update_interval=timedelta(hours=timmar))
        self.butik, self.kategorier = butik, [k.lower() for k in kategorier]

    async def _sida(self, url: str) -> str:
        sess = async_get_clientsession(self.hass)
        async with sess.get(url, headers=HUVUD, timeout=aiohttp.ClientTimeout(total=30)) as r:
            if r.status != 200:
                raise UpdateFailed(f"ICA svarade {r.status} för {url}")
            return await r.text()

    async def _async_update_data(self) -> dict:
        start = await self._sida(f"{sida.BAS.format(butik=self.butik)}/promotions")
        st = sida.tillstand(start)
        alla: dict[str, dict] = {}
        for k in sida.kategorier(st):
            if k["namn"].lower() not in self.kategorier:
                continue
            await asyncio.sleep(PAUS)
            try:
                st2 = sida.tillstand(await self._sida(sida.kategori_url(self.butik, k)))
            except Exception as e:  # en trasig sida ska inte stoppa resten
                _LOGGER.warning("ICA erbjudanden: %s gick inte att läsa: %s", k["namn"], e)
                continue
            for x in sida.erbjudanden(st2):
                alla.setdefault(x["id"], x)
            # Visar sidan bara de första 50 hämtas underkategorierna också
            if not sida.ar_komplett(st2):
                for u in sida.kategorier(st2):
                    await asyncio.sleep(PAUS)
                    try:
                        for x in sida.erbjudanden(sida.tillstand(await self._sida(sida.kategori_url(self.butik, u)))):
                            alla.setdefault(x["id"], x)
                    except Exception as e:
                        _LOGGER.debug("ICA erbjudanden: %s/%s: %s", k["namn"], u["namn"], e)
        if not alla:
            raise UpdateFailed("Hittade inga erbjudanden")
        return {"butik": sida.butiksnamn(start), "butik_id": self.butik, "uppdaterad": dt_util.now().isoformat(),
                "url": f"{sida.BAS.format(butik=self.butik)}/promotions", "erbjudanden": sorted(alla.values(), key=lambda x: (x["kat"], x["namn"]))}


async def async_setup_platform(hass: HomeAssistant, config, async_add_entities, discovery_info=None) -> None:
    koord = IcaErbjudanden(hass, config["butik"], config["kategorier"], config["timmar"])
    hass.data.setdefault(DOMAIN, {})[config["butik"]] = koord
    async_add_entities([IcaSensor(koord, config["namn"])])
    # Första hämtningen tar ungefär en minut (en sida i taget) – kör den i bakgrunden så att HA startar direkt
    hass.async_create_background_task(koord.async_refresh(), "ica_erbjudanden_forsta")

    if not hass.services.has_service(DOMAIN, "lista"):
        async def lista(call: ServiceCall) -> ServiceResponse:
            alla = hass.data.get(DOMAIN, {})
            k = alla.get(str(call.data.get("butik") or "")) or next(iter(alla.values()), None)
            d = (k.data if k else None) or {}
            l = d.get("erbjudanden") or []
            sok = str(call.data.get("sok") or "").lower().strip()
            if sok:
                l = [x for x in l if sok in x["namn"].lower() or sok in x["marke"].lower()]
            if call.data.get("kategori"):
                l = [x for x in l if x["kat"] == call.data["kategori"]]
            return {**{n: d.get(n) for n in ("butik", "butik_id", "uppdaterad", "url")}, "antal": len(l), "erbjudanden": l[: int(call.data.get("max") or 2000)]}

        async def uppdatera(call: ServiceCall) -> None:
            for k in hass.data.get(DOMAIN, {}).values():
                await k.async_request_refresh()

        hass.services.async_register(DOMAIN, "lista", lista, schema=vol.Schema({vol.Optional("butik"): cv.string, vol.Optional("sok"): cv.string,
            vol.Optional("kategori"): cv.string, vol.Optional("max"): vol.Coerce(int)}), supports_response=SupportsResponse.ONLY)
        hass.services.async_register(DOMAIN, "uppdatera", uppdatera)


class IcaSensor(CoordinatorEntity, SensorEntity):
    _attr_icon = "mdi:tag-heart-outline"
    _attr_native_unit_of_measurement = "erbjudanden"

    def __init__(self, koord: IcaErbjudanden, namn: str) -> None:
        super().__init__(koord)
        self._attr_name = namn
        self._attr_unique_id = f"ica_erbjudanden_{koord.butik}"

    @property
    def native_value(self):
        return len((self.coordinator.data or {}).get("erbjudanden") or []) if self.coordinator.data else None

    @property
    def extra_state_attributes(self):
        d = self.coordinator.data or {}
        kat: dict[str, int] = {}
        for x in d.get("erbjudanden") or []:
            kat[x["kat"]] = kat.get(x["kat"], 0) + 1
        return {"butik": d.get("butik"), "butik_id": d.get("butik_id"), "uppdaterad": d.get("uppdaterad"), "url": d.get("url"), "kategorier": kat}
