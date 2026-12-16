"""
MC WATCHES - PREPARER LES PHOTOS
================================

A lancer apres avoir ajoute ou remplace des photos dans images/ :

    python _outils/photos.py

Pour chaque photo JPG du dossier images/, le script :
  1. la remet droite si le telephone l'a enregistree couchee
     (photo prise en portrait mais stockee en paysage avec une
     etiquette « a tourner ») ;
  2. cree a cote deux copies WebP legeres :
       NOIR1.jpg  ->  NOIR1-800.webp   (telephones)
                      NOIR1-1200.webp  (ordinateurs, ecrans fins)

Le site choisit tout seul la bonne copie. Si vous oubliez de lancer
le script, le site affiche la photo JPG : rien ne casse, c'est juste
plus lent pour cette photo.

On peut le relancer autant de fois qu'on veut : il ne refait que ce
qui manque ou ce qui a change.

Besoin de Pillow une seule fois :  pip install pillow
Le dossier _outils n'est pas publie sur le site (GitHub Pages ignore
les dossiers qui commencent par « _ »).
"""

import os
import re
import sys

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow manque. Installez-le une fois avec :  pip install pillow")

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGES = os.path.join(RACINE, "images")
LARGEURS = (800, 1200)
QUALITE_WEBP = 78
QUALITE_JPG = 90  # seulement pour les photos remises droites
ORIENTATION = 0x0112


def chemin_webp(jpg, largeur):
    return os.path.splitext(jpg)[0] + f"-{largeur}.webp"


def redresser(chemin):
    """Remet la photo droite si elle depend d'une etiquette de rotation."""
    with Image.open(chemin) as im:
        if im.getexif().get(ORIENTATION, 1) == 1:
            return False
        icc = im.info.get("icc_profile")
        droite = ImageOps.exif_transpose(im).convert("RGB")
    options = {"quality": QUALITE_JPG, "optimize": True, "progressive": True}
    if icc:
        options["icc_profile"] = icc
    droite.save(chemin, "JPEG", **options)
    return True


def creer_webp(jpg):
    """Cree les copies WebP manquantes ou plus vieilles que la photo."""
    a_faire = [l for l in LARGEURS
               if not os.path.exists(chemin_webp(jpg, l))
               or os.path.getmtime(chemin_webp(jpg, l)) < os.path.getmtime(jpg)]
    if not a_faire:
        return 0
    with Image.open(jpg) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        for largeur in a_faire:
            copie = im
            if im.width > largeur:
                hauteur = round(im.height * largeur / im.width)
                copie = im.resize((largeur, hauteur), Image.LANCZOS)
            copie.save(chemin_webp(jpg, largeur), "WEBP", quality=QUALITE_WEBP, method=6)
    return len(a_faire)


def photos_du_site():
    """Les photos citees dans data.js et dans les pages."""
    citees = set()
    for nom in os.listdir(RACINE):
        if nom.endswith((".js", ".html")):
            with open(os.path.join(RACINE, nom), encoding="utf-8") as f:
                citees.update(re.findall(r"images/[\w./-]+?\.jpe?g", f.read(), re.I))
    return citees


def main():
    jpgs = sorted(
        os.path.join(dossier, nom)
        for dossier, _, noms in os.walk(IMAGES)
        for nom in noms
        if nom.lower().endswith((".jpg", ".jpeg"))
    )
    redressees = creees = 0
    for jpg in jpgs:
        nom = os.path.relpath(jpg, RACINE).replace(os.sep, "/")
        if redresser(jpg):
            redressees += 1
            print("remise droite :", nom)
        n = creer_webp(jpg)
        if n:
            creees += n
            print("webp cree     :", nom)

    print()
    print(f"{len(jpgs)} photos JPG, {redressees} remises droites, {creees} copies WebP creees.")

    problemes = []
    for p in sorted(photos_du_site()):
        jpg = os.path.join(RACINE, p)
        if not os.path.exists(jpg):
            problemes.append(f"  photo introuvable (verifiez data.js) : {p}")
        elif not all(os.path.exists(chemin_webp(jpg, l)) for l in LARGEURS):
            problemes.append(f"  copie WebP manquante : {p}")
    if problemes:
        print("\nA VERIFIER :")
        print("\n".join(problemes))
        sys.exit(1)
    print("Toutes les photos du site ont leurs copies WebP.")


if __name__ == "__main__":
    main()
