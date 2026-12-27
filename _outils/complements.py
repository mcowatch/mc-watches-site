"""
MC WATCHES - PHOTOS DES PORTEFEUILLES ET DU COFFRET
===================================================

    python _outils/complements.py "C:/chemin/vers/photos-site"

Prend les photos du dossier (JPG, PNG, et HEIC si pillow-heif est installe),
sans jamais les modifier, et :
  1. les copie en JPG leger dans images/complements/ ;
  2. cree leurs copies WebP (meme reglage que photos.py) ;
  3. ecrit la liste « photosComplements » dans data.js.

Noms attendus (majuscules et espaces acceptes, numero a la fin) :
  portefeuille-A-noir-1        portefeuille-A-marron-1     (A, B ou C)
  coffret-ferme-1              coffret-ouvert-1
  pack-montre-portefeuille-noir-1        pack-montre-coffret-1

Un nom non reconnu est signale et ignore. Un produit sans photo reste
invisible pour les clients.
"""

import json
import os
import re
import sys

from photos import RACINE, Image, ImageOps, creer_webp

try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pillow_heif = None

DOSSIER = os.path.join(RACINE, "images", "complements")
NOM = re.compile(r"^(portefeuille-[abc]-(noir|marron)|coffret-(ferme|ouvert)"
                 r"|pack-montre-(portefeuille-(noir|marron)|coffret))-(\d+)$")
Image.MAX_IMAGE_PIXELS = 210_000_000  # photos 200 Mpx des telephones


def main():
    if len(sys.argv) != 2 or not os.path.isdir(sys.argv[1]):
        sys.exit(__doc__)
    source = sys.argv[1]
    ignorees = []
    for fichier in sorted(os.listdir(source)):
        chemin = os.path.join(source, fichier)
        if not os.path.isfile(chemin):
            continue
        base, ext = os.path.splitext(fichier)
        nom = re.sub(r"[\s_]+", "-", base.strip().lower()).replace("é", "e")
        lisible = ext.lower() in (".jpg", ".jpeg", ".png") or (pillow_heif and ext.lower() in (".heic", ".heif"))
        if not NOM.match(nom) or not lisible:
            ignorees.append(fichier)
            continue
        with Image.open(chemin) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((1600, 2000), Image.LANCZOS)
            jpg = os.path.join(DOSSIER, nom + ".jpg")
            im.save(jpg, "JPEG", quality=85, optimize=True, progressive=True)
        creer_webp(jpg)
        print("ajoutee :", nom)

    noms = [os.path.splitext(f)[0] for f in os.listdir(DOSSIER) if f.endswith(".jpg")]
    noms = sorted((n for n in noms if NOM.match(n)), key=lambda n: (n.rsplit("-", 1)[0], int(n.rsplit("-", 1)[1])))
    data = os.path.join(RACINE, "data.js")
    with open(data, encoding="utf-8") as f:
        texte = f.read()
    liste = "photosComplements: " + json.dumps(noms, indent=4).replace("\n]", "\n  ]") + ","
    texte, n = re.subn(r"photosComplements: \[[^\]]*\],", lambda m: liste, texte)
    if n != 1:
        sys.exit("Liste photosComplements introuvable dans data.js.")
    with open(data, "w", encoding="utf-8", newline="") as f:
        f.write(texte)
    print(f"{len(noms)} photos dans data.js.")
    if ignorees:
        print("Ignorees (nom ou format non reconnu) :", ", ".join(ignorees))


if __name__ == "__main__":
    main()
