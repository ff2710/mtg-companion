#!/usr/bin/env python3
"""Macht aus Cardmarkets täglicher Preisdatei (rund 27 MB) eine kleine für die App.

Aufruf: preise.py ZIEL.json [QUELLE.json]   ohne Quelle wird die aktuelle Datei geladen

Ausgabe, alles spaltenweise und in Cent:
  at           Stand der Cardmarket-Datei
  id           Produktnummern, jeweils als Abstand zur vorigen
  a7, f7       Durchschnitt der letzten 7 Tage, normal und Foil. Negativ = kein 7-Tage-Wert, dafür 30 Tage oder Trend
  a30, f30     Durchschnitt der letzten 30 Tage
0 heißt: kein Preis."""
import json
import sys
import urllib.request

URL = "https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_1.json"


def cent(x):
    return round((x or 0) * 100)


def week(p, foil):
    return cent(p.get("avg7" + foil)) or -(cent(p.get("avg30" + foil)) or cent(p.get("trend" + foil)))


def main():
    if len(sys.argv) > 2:
        with open(sys.argv[2], "rb") as f:
            guide = json.load(f)
    else:
        with urllib.request.urlopen(URL, timeout=120) as r:
            guide = json.load(r)
    out = {"at": guide["createdAt"], "id": [], "a7": [], "f7": [], "a30": [], "f30": []}
    last = 0
    for p in sorted(guide["priceGuides"], key=lambda p: p["idProduct"]):
        row = {"a7": week(p, ""), "f7": week(p, "-foil"), "a30": cent(p.get("avg30")), "f30": cent(p.get("avg30-foil"))}
        if not any(row.values()):
            continue
        out["id"].append(p["idProduct"] - last)
        last = p["idProduct"]
        for k, v in row.items():
            out[k].append(v)
    good = sum(v > 0 for v in out["a7"])
    if good < 50000:  # Format geändert oder Datei unvollständig: lieber den alten Stand behalten
        sys.exit(f"Nur {good} Karten mit 7-Tage-Preis, breche ab")
    with open(sys.argv[1], "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"{len(out['id'])} Produkte, {good} mit 7-Tage-Preis, Stand {out['at']}")


main()
