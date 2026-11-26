"""Läser ICA Handlas erbjudandesidor (samma sidor som en vanlig besökare ser).

Varje sida har sitt innehåll inbakat som JSON i window.__INITIAL_STATE__.
Här finns bara rena funktioner – ingen nätverkskod – så att de går att testa fristående.
"""
from __future__ import annotations

import json
import re
from urllib.parse import quote

BAS = "https://handlaprivatkund.ica.se/stores/{butik}"
MARKOR = "window.__INITIAL_STATE__="
ENHET = {"fop.price.per.kg": "kg", "fop.price.per.litre": "l", "fop.price.per.each": "st", "fop.price.per.meter": "m"}


def tillstand(html: str) -> dict:
    """Plockar ut JSON-objektet efter window.__INITIAL_STATE__=."""
    i = html.find(MARKOR)
    if i < 0:
        raise ValueError("Hittade inte sidans data (__INITIAL_STATE__)")
    data, _ = json.JSONDecoder().raw_decode(html, i + len(MARKOR))
    return data


def butiksnamn(html: str) -> str:
    m = re.search(r'"regionName":"([^"]+)"', html)
    return m.group(1) if m else ""


def katalog(state: dict) -> dict:
    return ((state.get("data") or {}).get("products") or {}).get("catalogue", {}).get("data") or {}


def entiteter(state: dict) -> dict:
    return ((state.get("data") or {}).get("products") or {}).get("productEntities") or {}


def kategorier(state: dict) -> list[dict]:
    """Kategorierna i sidomenyn: namn, id och adress till respektive erbjudandesida."""
    ut = []
    for c in katalog(state).get("categories") or []:
        if not c.get("id"):
            continue
        slug = str(c.get("fullURLPath") or c.get("name") or "").split("/")[-1].lower()
        ut.append({"id": c["id"], "namn": c.get("name") or "", "slug": slug})
    return ut


def kategori_url(butik: str, kat: dict) -> str:
    return f"{BAS.format(butik=butik)}/promotions/{quote(kat['slug'])}/{kat['id']}?sortBy=relevance"


def alla_ids(state: dict) -> list[str]:
    return [p for g in katalog(state).get("productGroups") or [] for p in g.get("products") or []]


def _tal(v):
    try:
        return round(float(v), 2)
    except (TypeError, ValueError):
        return None


def erbjudande(e: dict) -> dict | None:
    """Gör om en produkt från sidan till ett kompakt erbjudande."""
    off = e.get("offer") or next(iter(e.get("offers") or []), None)
    if not off or not e.get("name"):
        return None
    pris = e.get("price") or {}
    nu, ord_ = _tal((pris.get("current") or {}).get("amount")), _tal((pris.get("original") or {}).get("amount"))
    unit = pris.get("unit") or {}
    jmf = _tal((unit.get("current") or {}).get("amount"))
    enhet = ENHET.get(unit.get("label", ""), str(unit.get("label", "")).split(".")[-1])
    kat = e.get("categoryPath") or []
    bild = str((e.get("image") or {}).get("src") or "").replace("/300x300.jpg", "/200x200.jpg")
    return {
        "id": str(e.get("retailerProductId") or e.get("productId")),
        "namn": e.get("name"),
        "marke": e.get("brand") or "",
        "text": re.sub(r"\s*--\s*", " · ", off.get("description") or "").strip(),
        "pris": nu,
        "ord": ord_ if ord_ and nu and ord_ > nu else None,
        "jmf": f"{jmf:g} kr/{enhet}".replace(".", ",") if jmf else "",
        "bild": bild,
        "kat": kat[0] if kat else "",
        "under": kat[1] if len(kat) > 1 else "",
        "storlek": (e.get("size") or {}).get("value") or "",
        "ursprung": e.get("countryOfOrigin") or "",
    }


def erbjudanden(state: dict) -> list[dict]:
    ut = []
    for e in entiteter(state).values():
        x = erbjudande(e)
        if x:
            ut.append(x)
    return ut


def ar_komplett(state: dict) -> bool:
    """Visar sidan alla sina erbjudanden, eller bara de första (då behövs underkategorierna)?"""
    k = katalog(state)
    return len(entiteter(state)) >= (k.get("totalProducts") or len(alla_ids(state)))
