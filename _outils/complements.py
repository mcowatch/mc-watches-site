"""
MC WATCHES - PHOTOS DES PORTEFEUILLES ET DU COFFRET
================================================

Lance tout seul par GitHub (.github/workflows/photos.yml) des qu'une photo
est ajoutee, remplacee ou supprimee dans _photos/. A la main :

    python _outils/complements.py

Pour chaque dossier de _photos/, le script cree des copies legeres dans
images/complements/ et ecrit la liste dans photos-complements.js.
Les photos d'origine ne sont jamais modifiees, et ne sont pas publiees
(GitHub Pages ignore les dossiers qui commencent par « _ »).
Le nom des copies change avec la photo : un telephone ne garde jamais
une ancienne version.

Besoin une seule fois de :  pip install pillow pillow-heif
"""

import hashlib
import json
import os
import re

from photos import LARGEURS, RACINE, Image, ImageOps, chemin_webp, creer_webp

FORMATS = [".jpg", ".jpeg", ".png", ".webp"]
try:
    import pillow_heif
    pillow_heif.options.DISABLE_SECURITY_LIMITS = True  # sinon les photos 200 Mpx des telephones sont refusees
    pillow_heif.register_heif_opener()
    FORMATS += [".heic", ".heif"]
except ImportError:
    pass

SOURCE = os.path.join(RACINE, "_photos")
SORTIE = os.path.join(RACINE, "images", "complements")
LISTE = os.path.join(RACINE, "photos-complements.js")
# Les seuls dossiers lus par le site (site.js utilise les memes noms).
# Majuscules ou minuscules : aucune importance.
DOSSIERS = ["box", "wallets/BLACK", "wallets/BROWN", "wallets/ALL COLOURS"] + [
    f"{d}/{c}" for d in ("wallets + watch", "box + watch", "wallet + box + watch") for c in ("BLACK", "BROWN")]
CLES = [d.lower() for d in DOSSIERS]
Image.MAX_IMAGE_PIXELS = 210_000_000  # photos 200 Mpx des telephones


def ordre(nom):
    """1, 2, 10 et non 1, 10, 2."""
    return [(0, int(m), "") if m.isdigit() else (1, 0, m) for m in re.findall(r"\d+|\D+", nom.lower())]


def preparer(chemin, dossier):
    with open(chemin, "rb") as f:
        empreinte = hashlib.sha256(f.read()).hexdigest()[:10]
    jpg = os.path.join(SORTIE, f"{dossier}-{empreinte}.jpg")
    if not os.path.exists(jpg):
        with Image.open(chemin) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((1600, 2000), Image.LANCZOS)
            im.save(jpg, "JPEG", quality=85, optimize=True, progressive=True)
    if not all(os.path.exists(chemin_webp(jpg, l)) for l in LARGEURS):
        creer_webp(jpg)
    return os.path.basename(jpg)


def main():
    os.makedirs(SORTIE, exist_ok=True)
    liste, ignorees = {}, []
    for racine, sous, fichiers in os.walk(SOURCE):
        sous.sort()
        dossier = os.path.relpath(racine, SOURCE).replace(os.sep, "/")
        cle = re.sub(r"^wallets/all.*", "wallets/all colours", dossier.lower())
        noms = liste.get(cle, [])
        prefixe = re.sub(r"[^a-z0-9]+", "-", cle)
        for fichier in sorted(fichiers, key=ordre):
            ext = os.path.splitext(fichier)[1].lower()
            if fichier.startswith(".") or ext in (".txt", ".md"):
                continue
            try:
                if cle not in CLES:
                    raise ValueError("mauvais dossier, utilisez : " + ", ".join(DOSSIERS))
                if ext not in FORMATS:
                    raise ValueError("format non accepte")
                nom = preparer(os.path.join(racine, fichier), prefixe)
                if nom not in noms:
                    noms.append(nom)
            except Exception as erreur:  # une photo illisible ne bloque pas les autres
                ignorees.append(f"{dossier}/{fichier} : {erreur}")
        if noms:
            liste[cle] = noms

    gardes = {os.path.splitext(n)[0] for noms in liste.values() for n in noms}
    for nom in os.listdir(SORTIE):
        base = re.sub(r"(-(800|1200)\.webp|\.jpg)$", "", nom)
        if base != nom and base not in gardes:
            os.remove(os.path.join(SORTIE, nom))

    with open(LISTE, "w", encoding="utf-8", newline="\n") as f:
        f.write("/* Ecrit par _outils/complements.py : ne pas modifier a la main. */\n"
                "window.MC_PHOTOS = " + json.dumps(liste, indent=2, sort_keys=True) + ";\n")

    lignes = [f"{len(n)} photo(s) : {d}" for d, n in liste.items()] or ["Aucune photo."]
    lignes += ["IGNOREE  " + x for x in ignorees]
    print("\n".join(lignes))
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write("\n".join("- " + x for x in lignes) + "\n")


if __name__ == "__main__":
    main()
