"""
MC WATCHES - PHOTOS DES PORTEFEUILLES ET DES COFFRETS
====================================================

Lance tout seul par GitHub (.github/workflows/photos.yml) des qu'une photo
est ajoutee, remplacee ou supprimee dans _photos/. A la main :

    python _outils/complements.py

Pour chaque dossier de _photos/, le script cree des copies legeres dans
images/complements/ et ecrit la liste dans photos-complements.js.
Le site affiche ce que contient cette liste : un dossier dans wallets/ =
une couleur, un dossier dans box/ = un coffret. Dossier vide = rien.
Dans MC-08/, c'est le nom de la photo qui donne la couleur : ROUGE1.jpg.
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
import subprocess
import unicodedata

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
# wallets/<couleur> et box/<coffret> : noms libres.
# Les dossiers « ... + watch » sont les photos des packs (packs.html).
# Tout autre dossier n'est pas montre sur le site.
PACKS = ("box + watch", "wallets + watch", "wallet + box + watch")
# Montres dont les couleurs viennent du nom des photos (_photos/MC-08/ROUGE1.jpg).
MONTRES = ("mc-08",)
# Noms donnes par un telephone : ce ne sont pas des couleurs.
PAS_COULEUR = re.compile(r"(img|image|dsc|dscn|dscf|pxl|photo|vid|wa|whatsapp|screenshot|capture|sans titre|untitled|download)\b")
VIDEOS = [".mp4", ".mov", ".m4v", ".webm"]
Image.MAX_IMAGE_PIXELS = 210_000_000  # photos 200 Mpx des telephones


def ordre(nom):
    """1, 2, 10 et non 1, 10, 2."""
    return [(0, int(m), "") if m.isdigit() else (1, 0, m) for m in re.findall(r"\d+|\D+", nom.lower())]


def cle_de(dossier):
    """« wallets/Bleu Nuit/modele 2 » -> « wallets/bleu nuit » ; None = pas sur le site."""
    parts = [re.sub(r"\s+", " ", p).strip() for p in unicodedata.normalize("NFC", dossier).lower().split("/")]
    if parts[0] in PACKS:  # un sous-dossier = une couleur, comme pour les portefeuilles
        return parts[0] if len(parts) == 1 or parts[1].startswith("all") else "/".join(parts[:2])
    if parts[0] in MONTRES:  # la couleur vient de chaque photo, voir couleur_de
        return parts[0]
    if parts[0] not in ("wallets", "box"):
        return None
    if re.match(r"vid[eé]os?$", parts[-1]):
        return parts[0] + "/videos"
    if parts[0] == "wallets" and (len(parts) == 1 or parts[1].startswith("all")):
        return "wallets/all colours"
    return "/".join(parts[:2])


def couleur_de(fichier):
    """« ROUGE1.jpg », « rouge (2).heic », « Bleu_marine-3.png » -> « rouge », « rouge », « bleu marine »."""
    nom = unicodedata.normalize("NFC", os.path.splitext(fichier)[0]).lower()
    nom = re.sub(r"[\s_.-]+", " ", nom).strip()
    nom = re.sub(r"[\s(]*\d+[\s)]*$", "", nom).strip()
    if not re.fullmatch(r"[^\W\d_]+( [^\W\d_]+)*", nom) or PAS_COULEUR.match(nom):
        raise ValueError("le nom doit etre une couleur et un numero, par exemple ROUGE1.jpg")
    return nom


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


def preparer_video(chemin, prefixe):
    """MP4 leger (720 px, sans son, sans lieu ni date) et son image."""
    with open(chemin, "rb") as f:
        nom = f"{prefixe}-video-{hashlib.sha256(f.read()).hexdigest()[:10]}"
    mp4, image = (os.path.join(SORTIE, nom + e) for e in (".mp4", ".webp"))
    if not (os.path.exists(mp4) and os.path.exists(image)):
        infos = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_transfer",
                                "-of", "csv=p=0", chemin], capture_output=True, text=True, check=True).stdout
        filtre = "scale='if(gt(iw,ih),-2,min(720,iw))':'if(gt(iw,ih),min(720,ih),-2)',scale=trunc(iw/2)*2:trunc(ih/2)*2"
        if "arib-std-b67" in infos or "smpte2084" in infos:  # video HDR d'un telephone : couleurs normales
            filtre = ("zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,"
                      "zscale=t=bt709:m=bt709:r=tv," + filtre)
        provisoire = mp4 + ".tmp.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", chemin, "-map", "0:v:0", "-map_metadata", "-1", "-vf", filtre + ",format=yuv420p",
                        "-r", "30", "-c:v", "libx264", "-crf", "27", "-preset", "slow", "-movflags", "+faststart", provisoire], check=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", provisoire, "-frames:v", "1", mp4 + ".tmp.png"], check=True)
        with Image.open(mp4 + ".tmp.png") as im:
            im.save(image, "WEBP", quality=80)
        os.remove(mp4 + ".tmp.png")
        os.replace(provisoire, mp4)
    with Image.open(image) as im:
        return {"nom": nom, "l": im.width, "h": im.height}


def main():
    os.makedirs(SORTIE, exist_ok=True)
    liste, videos, ignorees = {}, {}, []
    for racine, sous, fichiers in os.walk(SOURCE):
        sous.sort()
        dossier = os.path.relpath(racine, SOURCE).replace(os.sep, "/")
        cle = cle_de(dossier)
        noms = liste.get(cle, [])
        prefixe = re.sub(r"[^a-z0-9]+", "-", cle or "").strip("-")
        for fichier in sorted(fichiers, key=ordre):
            ext = os.path.splitext(fichier)[1].lower()
            if fichier.startswith(".") or ext in (".txt", ".md"):
                continue
            try:
                if not cle:
                    raise ValueError("dossier non montre sur le site")
                if ext in VIDEOS and (cle in PACKS or cle in MONTRES):
                    raise ValueError("pas de video dans ce dossier")
                if ext in VIDEOS:  # aussi acceptees dans le dossier d'une couleur
                    rayon = cle.split("/")[0]
                    v = preparer_video(os.path.join(racine, fichier), rayon)
                    if v not in videos.setdefault(rayon, []):
                        videos[rayon].append(v)
                    continue
                if cle.endswith("/videos"):
                    raise ValueError("ce dossier est pour les videos")
                if ext not in FORMATS:
                    raise ValueError("format non accepte")
                if cle in MONTRES:
                    couleur = couleur_de(fichier)
                    nom = preparer(os.path.join(racine, fichier), prefixe + "-" + re.sub(r"[^a-z0-9]+", "-", couleur).strip("-"))
                    photos = liste.setdefault(f"{cle}/{couleur}", [])
                    if nom not in photos:
                        photos.append(nom)
                    continue
                nom = preparer(os.path.join(racine, fichier), prefixe)
                if nom not in noms:
                    noms.append(nom)
            except Exception as erreur:  # une photo illisible ne bloque pas les autres
                ignorees.append(f"{dossier}/{fichier} : {erreur}")
        if noms:
            liste[cle] = noms

    gardes = {os.path.splitext(n)[0] for noms in liste.values() for n in noms}
    gardes |= {v["nom"] for l in videos.values() for v in l}
    for nom in os.listdir(SORTIE):
        base = re.sub(r"(-(800|1200)\.webp|\.webp|\.jpg|\.mp4|\.mp4\.tmp\.\w+)$", "", nom)
        if base != nom and base not in gardes:
            os.remove(os.path.join(SORTIE, nom))

    with open(LISTE, "w", encoding="utf-8", newline="\n") as f:
        f.write("/* Ecrit par _outils/complements.py : ne pas modifier a la main. */\n"
                "window.MC_PHOTOS = " + json.dumps(liste, indent=2, sort_keys=True, ensure_ascii=False) + ";\n"
                "window.MC_VIDEOS = " + json.dumps(videos, indent=2, sort_keys=True) + ";\n")

    lignes = [f"{len(n)} photo(s) : {d}" for d, n in liste.items()] or ["Aucune photo."]
    lignes += [f"{len(v)} video(s) : {d}" for d, v in videos.items()]
    lignes += ["IGNOREE  " + x for x in ignorees]
    print("\n".join(lignes))
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write("\n".join("- " + x for x in lignes) + "\n")


if __name__ == "__main__":
    main()
