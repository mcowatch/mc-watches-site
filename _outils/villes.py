#!/usr/bin/env python3
"""Refait villes.js : la liste des villes et quartiers livrés par Sendit.

Lecture seule. Seuls les noms (français et arabe) sont écrits : ni tarif,
ni identifiant. Les clés viennent des variables d'environnement
SENDIT_PUBLIC_KEY et SENDIT_SECRET_KEY ; ne les écrivez jamais ici.

Usage, depuis le dossier du site :   python _outils/villes.py
"""
import json, os, re, urllib.request

BASE = "https://app.sendit.ma/api/v1"


def appel(methode, url, jeton=None, corps=None):
    entetes = {"Accept": "application/json", "User-Agent": "Mozilla/5.0"}
    if jeton:
        entetes["Authorization"] = "Bearer " + jeton
    data = None
    if corps is not None:
        entetes["Content-Type"] = "application/json"
        data = json.dumps(corps).encode()
    req = urllib.request.Request(url, data=data, headers=entetes, method=methode)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def nom_arabe(s):
    """Nettoie l'arabe : étirements, guillemets ; vide si ce n'est pas de l'arabe."""
    s = re.sub(r"[\u0640\u064b-\u0652]", "", (s or "").replace('"', " "))
    s = re.sub(r"\s*[-–]\s*", " - ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s if re.search(r"[\u0600-\u06ff]", s) and not re.search(r"[a-z]", s, re.I) else ""


def main():
    cles = {"public_key": os.environ["SENDIT_PUBLIC_KEY"], "secret_key": os.environ["SENDIT_SECRET_KEY"]}
    jeton = appel("POST", BASE + "/login", corps=cles)["data"]["token"]
    lieux, page, derniere = [], 1, 1
    while page <= derniere and page <= 20:
        r = appel("GET", f"{BASE}/districts?page={page}", jeton)
        lieux += r["data"]
        derniere = int(r.get("last_page") or 1)
        page += 1
    if len(lieux) < 300:
        raise SystemExit(f"Seulement {len(lieux)} lieux reçus : villes.js n'est pas modifié.")
    paires = sorted(([x["name"].strip(), nom_arabe(x.get("arabic_name"))] for x in lieux), key=lambda p: p[0].lower())
    lignes = ",\n".join(json.dumps(p if p[1] else p[:1], ensure_ascii=False, separators=(",", ":")) for p in paires)
    with open("villes.js", "w", encoding="utf-8") as f:
        f.write("/* Villes et quartiers livrés par Sendit : [nom exact Sendit, nom arabe].\n"
                "   Fichier fabriqué par _outils/villes.py, ne pas modifier à la main. */\n"
                "window.MC_VILLES = [\n" + lignes + "\n];\n")
    print(len(paires), "lieux écrits dans villes.js")


main()
