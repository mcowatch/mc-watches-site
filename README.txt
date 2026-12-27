MC WATCHES - FICHIERS DU SITE
=============================

Site statique (HTML, CSS, JavaScript), hébergé sur GitHub Pages.
Domaine : www.mc-watches.com (fichier CNAME).

PAGES
  index.html      accueil
  produits.html   tous les produits (montres + boîtes)
  produit.html    fiche d'une collection (ex. produit.html?ref=MC-01)
  accessoires.html  portefeuilles et coffret cadeau
  livraison.html  livraison, paiement et questions fréquentes
  404.html        page affichée quand un lien est cassé

FICHIERS À MODIFIER
  data.js         TOUS les produits, prix, photos, numéro WhatsApp, e-mail,
                  Instagram et lien du formulaire. Pour changer un prix ou
                  ajouter une photo, modifiez uniquement ce fichier.
  styles.css      tout le design (couleurs en haut du fichier, section :root)
  site.js         comportement (menu, carrousels, fiche produit)
  i18n.js         la version ARABE : chaque phrase française avec sa
                  traduction en face.

DEUX LANGUES : FRANÇAIS ET ARABE
  Le site est écrit en français. Le bouton « عربي » dans l'en-tête bascule
  tout en arabe, de droite à gauche : pages, boutons, formulaire de commande
  et même le message WhatsApp que le client vous envoie. Le choix du visiteur
  est retenu pour ses prochaines visites, et le bouton « FR » le ramène.
  Liens directs : www.mc-watches.com/?lang=ar et www.mc-watches.com/?lang=fr
  (pratique à mettre dans la bio Instagram ou dans une story).

  POUR CORRIGER UN MOT ARABE
    Ouvrez i18n.js, cherchez la phrase française, changez le texte arabe
    qui est juste en face. Rien d'autre à toucher.

  POUR TRADUIRE UNE PHRASE AJOUTÉE AU SITE
    Dans i18n.js, ajoutez une ligne dans la liste AR :
      "la phrase française exacte": "la phrase en arabe",
    La phrase française doit être copiée EXACTEMENT comme sur le site
    (accents et ponctuation compris). Une phrase sans traduction reste
    simplement en français : rien ne casse.

CE QUE SITE.JS LIT DANS DATA.JS
  rang        ordre des montres. L'accueil montre les 6 premières.
  couverture  photo de la carte (images/couvertures, 900 x 1200 px, avec
              deux copies .webp : -480 et -800). Toutes les couleurs dessus.
  forme, bracelet   filtres de la page produits.
  epuise      couleur en rupture : elle reste visible, marquée « épuisé ».
              Le client peut la choisir ; le bouton Commander devient
              « Écrire sur WhatsApp ». Aucune commande n'est créée.
  avis        captures de vrais avis clients (avec leur accord, infos personnelles
              cachées). Vide = rien ne s'affiche.
  complements portefeuille et coffret proposés dans le formulaire d'une montre
              (false = rien). Prix, « épuisé » (epuise) et « caché » (cache) se
              règlent sur chaque produit, plus bas dans data.js. Le site ne
              compte pas le stock : dernière pièce vendue = mettre epuise.
  photosComplements   photos des portefeuilles et du coffret, reconnues par
              leur nom. Mettez-les dans un dossier (portefeuille-A-noir-1,
              coffret-ouvert-1, pack-montre-coffret-1...), puis lancez :
                python _outils/complements.py "chemin/du/dossier"
              Une couleur sans photo ne s'affiche pas aux clients.
  Les polices sont dans le dossier polices/ (Archivo et Newsreader, licence
  libre SIL OFL) : le site français n'appelle plus Google Fonts.

AJOUTER UNE COLLECTION
  1. Déposez ses photos dans un nouveau dossier : images/mc04
  2. Dans data.js, copiez un bloc "montre" (de { type: "montre" jusqu'à son }),
     collez-le à la suite et changez reference, nom, prix, couleurs, photos.
  Tout le reste se met à jour tout seul : cartes de l'accueil et de la page
  produits, fiche produit, formulaire de commande, "Quatre collections" sur
  l'accueil.
  À faire à la main (pour Google) : ajouter la nouvelle fiche dans sitemap.xml
  (copier une ligne produit.html?ref=...) ; les descriptions des pages
  mentionnent MC-01, MC-02, MC-03 dans produits.html (balise description).

LA LISTE DES VILLES DU FORMULAIRE
  villes.js contient les villes et quartiers livrés par Sendit (noms
  seulement, aucun tarif). Le client peut en choisir un ou écrire sa ville
  librement : la liste n'est jamais obligatoire.
  Pour la mettre à jour :   python _outils/villes.py

AJOUTER UNE COULEUR OU UNE PHOTO
  1. Déposez la photo dans le bon dossier : images/mc01, mc02, mc03...
  2. Ajoutez son chemin dans data.js, dans la liste "photos" de la couleur.
  3. Lancez une fois :   python _outils/photos.py
     (la première fois seulement, avant : pip install pillow)
     Le script remet droites les photos enregistrées couchées par le
     téléphone et crée à côté deux copies WebP légères (NOIR1-800.webp et
     NOIR1-1200.webp). Les téléphones chargent la petite, 4 fois plus
     légère. Si vous oubliez cette étape, le site affiche la photo JPG :
     rien ne casse, c'est juste plus lent. Envoyez les .webp sur GitHub
     avec les photos.
  Format des photos : JPG (sur iPhone : Réglages > Appareil photo >
  Formats > « Le plus compatible », sinon le téléphone fait du HEIC que les
  navigateurs n'affichent pas), en portrait 4:5 (1200 x 1500 px), montre
  bien centrée : les cadres du site sont en 4:5, une photo en paysage
  perd ses deux côtés.

NUMÉRO WHATSAPP
  Il est dans data.js (boutons des cartes et des fiches produits) et aussi
  écrit dans index.html, produits.html, produit.html et 404.html (menu, bouton
  flottant, pied de page). Si vous le changez, remplacez 212708275864 partout.

MISE EN LIGNE (GitHub Pages)
  1. Dézippez, puis envoyez TOUT sur GitHub : les fichiers ET le dossier images
     (un zip ne se décompresse pas tout seul sur GitHub).
     Vérifiez ensuite : www.mc-watches.com/logo-light.png doit afficher le logo.
  2. Settings > Pages : Deploy from a branch, main, /root.

AVANT LE LANCEMENT (à confirmer par vous)
  - Délais de livraison et conditions de retour : pas encore sur le site.
  - Ne pas publier de marque, d'authenticité, de matière, d'étanchéité ni de
    garantie sans les avoir vérifiées.

COMMANDE SUR LE SITE
  Le bouton "Commander" ouvre un formulaire (prénom, nom, téléphone, ville,
  adresse, quantité). Au clic sur "Commander", la commande est envoyée
  directement dans votre formulaire Google (les réponses arrivent dans
  Google Forms / Google Sheets). WhatsApp reste proposé en option dans la
  même fenêtre ("Je préfère commander sur WhatsApp").
  Les identifiants des champs du formulaire Google sont dans data.js
  (bloc "formulaire"). Si vous ajoutez ou renommez une question dans
  Google Forms, mettez à jour ces identifiants.

PAGE LIVRAISON : VALEURS À VÉRIFIER
  Délais (24 à 48 h Casablanca/Rabat, 3 jours ailleurs), échange 45 DH,
  retour 80 DH et délai de 7 jours sont écrits directement dans :
  index.html, produits.html, produit.html, livraison.html, 404.html (bandeau
  du haut) et site.js (fiche produit). Si une règle change, modifiez ces
  fichiers. Dans livraison.html, le même texte existe aussi dans le bloc
  <script type="application/ld+json"> (pour Google).

Vidéo d'une montre : dans data.js, video: "videos/mc08.mp4" et videoImage: "videos/mc08.webp".
Elle s'affiche avant « Comment ça se passe », sans son, et n'est téléchargée que si le client la lance.
MP4 vertical 720 x 1280, 2 à 3 Mo. Nouvelle vidéo = nouveau nom de fichier.
