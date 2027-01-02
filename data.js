/* ==========================================================
   MC WATCHES - DONNEES DU SITE
   Pour changer un prix, un numéro ou ajouter une photo :
   modifiez uniquement ce fichier.
   ========================================================== */

window.MC = {
  boutique: "MC Watches",
  domaine: "https://www.mc-watches.com",

  // Numéro WhatsApp au format international, sans + ni espaces.
  whatsapp: "212708275864",
  whatsappAffiche: "+212 708 275 864",
  email: "mcowatches@gmail.com",
  instagram: "https://www.instagram.com/mcowatches/",
  instagramNom: "@mcowatches",

  // Pixel Meta. Collez ici l'identifiant trouvé dans
  // Gestionnaire d'évènements > Sources de données (une suite de chiffres).
  // Tant que c'est vide, aucun script Meta n'est chargé sur le site.
  pixel: "1923341795704210",

  // Offre lot : chaque montre SUPPLÉMENTAIRE de la même commande est
  // remisée de ce montant, en DH. 49 => 2 x MC-01 = 449 au lieu de 498.
  // Mettre 0 pour désactiver l'offre. Ne touche pas les boîtes.
  remiseMontreSupp: 49,

  // Portefeuilles et coffret cadeau :
  //   "test"  visibles en mode test seulement (?notrack=1)
  //   "page"  les portefeuilles et le coffret se commandent seuls, sans options
  //   "tout"  la même chose, plus les deux options dans le formulaire des montres
  // Leurs photos viennent des dossiers _photos/ (voir _photos/README.md).
  // Un produit sans photo reste toujours invisible pour les clients.
  accessoires: "page",

  // Une montre dans le panier : un portefeuille et un coffret par montre
  // passent au prix « prixAvecMontre ». false = toujours le prix normal.
  prixAvecMontreAuPanier: true,

  // Avis clients : la même liste sur l'accueil et sous chaque montre.
  // SEULEMENT de vrais avis, avec l'accord du client, sur des captures où
  // nom, numéro et adresse sont cachés. Liste vide = rien ne s'affiche.
  // Le premier de la liste est vu en premier. Pour retirer un avis,
  // effacez son bloc ; pour en ajouter un, copiez un bloc.
  //   image   la capture (images/avis/x.webp) + sa copie légère x-petit.webp
  //   l, h    largeur et hauteur de la capture en pixels
  //   titre   notre légende ; texte = les mots du client (facultatif)
  // Pour l'arabe, ajoutez les phrases dans i18n.js.
  avis: [
    { image: "images/avis/livraison-rapide.webp", l: 589, h: 1280,
      titre: "Livraison rapide, et encore plus belle en vrai.",
      texte: "« J'ai reçu la commande, tout s'est bien passé. La livraison a été rapide et le produit m'a beaucoup plu : en vrai, il est mieux que sur les photos. »",
      source: "WhatsApp, traduit de la darija" },
    { image: "images/avis/design-elegant.webp", l: 1100, h: 1280,
      titre: "Un design épuré, qui va avec presque tout.",
      texte: "« Le design est épuré et élégant, et elle va avec à peu près toutes les tenues. »",
      source: "Instagram, traduit de l'anglais" },
    { image: "images/avis/lui-va-bien.webp", l: 1100, h: 679,
      titre: "Une belle montre, un joli merci.",
      texte: "« Sinon, la montre lui va très bien 😍 merci »",
      source: "WhatsApp, traduit de la darija" },
    { image: "images/avis/cadeau.webp", l: 589, h: 1280,
      titre: "Une montre au poignet, et déjà un cadeau en tête.",
      texte: "« Un autre modèle qui en jette, et un modèle femme aussi, ce serait parfait : c'est un projet de cadeau pour le Nouvel An. »",
      source: "WhatsApp, traduit de la darija" },
    { image: "images/avis/deuxieme-commande.webp", l: 1015, h: 1600,
      titre: "Une deuxième commande, une confiance renouvelée.",
      texte: "",
      source: "WhatsApp" },
    { image: "images/avis/tbarkellah.webp", l: 589, h: 1280,
      titre: "Trois 👌 et un grand « Tbarkellah ».",
      texte: "",
      source: "WhatsApp" },
    { image: "images/avis/colis-arrive.webp", l: 589, h: 1280,
      titre: "Colis bien arrivé, client content.",
      texte: "« Merci mon frère. Le colis est bien arrivé. Merci 🤍 »",
      source: "WhatsApp, traduit de la darija" },
    { image: "images/avis/salutations.webp", l: 589, h: 1280,
      titre: "Un merci, et déjà envie d'en voir d'autres.",
      texte: "« Oui, merci à vous mon frère. Mes salutations à vous. Si vous avez d'autres belles marques, j'aimerais bien les voir. »",
      source: "WhatsApp, traduit de la darija" },
    { image: "images/avis/montre-recue.webp", l: 1100, h: 1204,
      titre: "Montre reçue, et un merci qui fait plaisir.",
      texte: "« Merci, que Dieu vous bénisse. »",
      source: "WhatsApp, traduit de l'arabe" },
    { image: "images/avis/autre-modele.webp", l: 1100, h: 1544,
      titre: "Déjà envie de voir un autre modèle.",
      texte: "« Envoyez-moi un autre article, que je voie. »",
      source: "WhatsApp, traduit de la darija" },
    { image: "images/avis/sur-la-route.webp", l: 949, h: 1280,
      titre: "Sur la route, la montre au poignet.",
      texte: "",
      source: "Photo reçue sur Instagram" }
  ],

  // Formulaire Google : identifiants des champs préremplis.
  formulaire: {
    base: "https://docs.google.com/forms/d/e/1FAIpQLSerO_SjWbLOsfbOhFkFcDC0gSQHaS_0Ss3w8ePUO94eo3wCzQ/viewform",
    reference: "entry.1548138927",
    couleur: "entry.549343203",
    prix: "entry.1447288487",
    nom: "entry.663554986",
    prenom: "entry.443864583",
    ville: "entry.2138251804",
    telephone: "entry.1484696432",
    adresse: "entry.573979871",
    quantite: "entry.792405374"
  },

  /* type "montre" : plusieurs couleurs (couleurs) + photos communes
     type "boite"  : une seule liste de photos (photos)
     meilleureVente: true = badge « Meilleure vente », modèle affiché en premier
     video: "videos/xxx.mp4" = vidéo sur la fiche (rien tant qu'elle est absente)
     code2 = deuxième teinte pour les pastilles bicolores
     rang = place dans les listes (1 = en premier). L'accueil montre
       les 6 premiers. Ordre actuel : ventes du 7 nov. au 17 déc.
     couverture = LA photo de la carte : toutes les couleurs ensemble, 3:4.
     forme ("ronde" / "carree") et bracelet ("maillons" / "autre") =
       les filtres de la page produits.
     photosCommunes = les couleurs ensemble. La PREMIÈRE est celle que
       le client voit en ouvrant la fiche, avant de choisir une couleur.
     epuise: true = couleur en rupture : marquée « épuisé », le client
       peut la choisir mais seulement nous écrire sur WhatsApp. Exemple :
         { nom: "Marron", code: "#7A4B2B", epuise: true, photos: [...] }
       Retirez la ligne (ou mettez false) quand le stock revient.    */
  produits: [
    {
      type: "montre",
      categorie: "Montre pour homme",
      reference: "MC-01",
      rang: 7, forme: "ronde", bracelet: "maillons", couverture: "images/couvertures/MC-01-TOUTES.jpg",
      nom: "Collection MC-01",
      motcle: "Montre homme sport chic",
      description: "Un cadran rond à trois compteurs, dans un boîtier argenté qui se prolonge jusqu'au bracelet à maillons. Elle se porte aussi bien avec une chemise qu'avec un t-shirt. En noir, en blanc, ou en blanc avec des compteurs bleus.",
      prix: 249,
      couleurs: [
        { nom: "Noir", code: "#171717",
          photos: ["images/mc01/NOIRT1.jpg", "images/mc01/NOIRT2.jpg", "images/mc01/NOIRT3.jpg", "images/mc01/NOIRT4.jpg"] },
        { nom: "Blanc", code: "#F4F1E8",
          photos: ["images/mc01/BLANCT1.jpg", "images/mc01/BLANCT2.jpg", "images/mc01/BLANCT3.jpg", "images/mc01/BLANCT4.jpg", "images/mc01/BLANCT5.jpg"] },
        { nom: "Blanc et bleu", code: "#F4F1E8", code2: "#315A8C",
          photos: ["images/mc01/blancbleu2.jpg", "images/mc01/blancbleu3.jpg", "images/mc01/blancbleu4.jpg", "images/mc01/blancbleu5.jpg", "images/mc01/blancbleu6.jpg", "images/mc01/blancbleu7.jpg"] }
      ],
      photosCommunes: ["images/mc01/20261029_213002.jpg", "images/mc01/20261029_212605.jpg", "images/mc01/20261029_212717.jpg", "images/mc01/20261029_213034.jpg"]
    },
    {
      type: "montre",
      categorie: "Montre pour homme",
      reference: "MC-02",
      rang: 8, forme: "ronde", bracelet: "maillons", couverture: "images/couvertures/MC-02-TOUTES.jpg",
      nom: "Collection MC-02",
      motcle: "Montre homme vintage",
      description: "Un cadran strié, une fenêtre jour et date, et un bracelet argenté à maillons fins qui lui donne un air rétro, sans en faire trop. En vert, en blanc ou en noir.",
      prix: 229,
      couleurs: [
        { nom: "Vert", code: "#3E7560",
          photos: ["images/mc02/VERT1.jpg", "images/mc02/VERT2.jpg", "images/mc02/VERT3.jpg", "images/mc02/VERT4.jpg", "images/mc02/VERT5.jpg"] },
        { nom: "Blanc", code: "#F4F1E8",
          photos: ["images/mc02/blanc1.jpg", "images/mc02/blanc2.jpg", "images/mc02/blanc4.jpg", "images/mc02/blanc5.jpg"] },
        { nom: "Noir", code: "#171717",
          photos: ["images/mc02/NOIR1.jpg", "images/mc02/NOIR2.jpg", "images/mc02/NOIR3.jpg", "images/mc02/NOIR4.jpg"] }
      ],
      photosCommunes: ["images/mc02/CASIO2.jpg", "images/mc02/CASIO3.jpg", "images/mc02/CASIO5.jpg", "images/mc02/CASIO6.jpg"]
    },
    {
      type: "montre",
      categorie: "Montre pour homme",
      reference: "MC-03",
      rang: 3, forme: "carree", bracelet: "autre", couverture: "images/couvertures/MC-03-TOUTES.jpg",
      nom: "Collection MC-03",
      motcle: "Montre carrée homme",
      description: "Un boîtier carré aux vis apparentes et des chiffres romains, sur un bracelet effet croco. Une montre habillée qui reste simple à porter tous les jours. En gris, en bleu avec cadran blanc, en bleu ou en marron.",
      prix: 249,
      couleurs: [
        { nom: "Gris", code: "#9A9A8F",
          photos: ["images/mc03/GRIS1.jpg", "images/mc03/GRIS2.jpg", "images/mc03/GRIS3.jpg", "images/mc03/GRIS4.jpg", "images/mc03/GRIS5.jpg", "images/mc03/GRIS6.jpg", "images/mc03/GRIS7.jpg", "images/mc03/GRIS8.jpg"] },
        { nom: "Bleu avec cadran blanc", code: "#EDE9DC", code2: "#243D68",
          photos: ["images/mc03/BLEUBLANC1.jpg", "images/mc03/BLEUBLANC2.jpg", "images/mc03/BLEUBLANC3.jpg", "images/mc03/BLEUBLANC4.jpg", "images/mc03/BLEUBLANC5.jpg"] },
        { nom: "Bleu", code: "#243D68",
          photos: ["images/mc03/BLEU1.jpg", "images/mc03/BLEU2.jpg", "images/mc03/BLEU3.jpg", "images/mc03/BLEU4.jpg", "images/mc03/BLEU5.jpg", "images/mc03/BLEU6.jpg", "images/mc03/BLEU7.jpg"] },
        { nom: "Marron", code: "#7A4B2B", sansCommunes: true,
          photos: ["images/mc03/MARRON1.jpg", "images/mc03/MARRON2.jpg", "images/mc03/MARRON3.jpg", "images/mc03/MARRON4.jpg", "images/mc03/MARRON5.jpg", "images/mc03/MARRON6.jpg"] }
      ],
      photosCommunes: ["images/mc03/20261101_122552.jpg", "images/mc03/20261101_122644.jpg", "images/mc03/20261101_122757.jpg", "images/mc03/20261101_122911.jpg", "images/mc03/20261101_122917.jpg", "images/mc03/20261101_122936.jpg"]
    },
    {
      type: "montre",
      categorie: "Montre automatique pour homme",
      reference: "MC-04",
      rang: 5, forme: "ronde", bracelet: "maillons", couverture: "images/couvertures/MC-04-TOUTES.jpg",
      nom: "Collection MC-04",
      motcle: "Montre squelette automatique homme",
      description: "Un cadran ajouré qui laisse voir le mécanisme, entouré de chiffres romains, sur un bracelet argenté à maillons. Une montre automatique qui attire le regard. En noir ou en blanc.",
      prix: 299,
      couleurs: [
        { nom: "Noir", code: "#171717",
          photos: ["images/mc04/NOIR1.jpg", "images/mc04/NOIR2.jpg", "images/mc04/NOIR3.jpg", "images/mc04/NOIR4.jpg", "images/mc04/NOIR5.jpg"] },
        { nom: "Blanc", code: "#F4F1E8",
          photos: ["images/mc04/BLANC1.jpg", "images/mc04/BLANC2.jpg", "images/mc04/BLANC3.jpg", "images/mc04/BLANC4.jpg", "images/mc04/BLANC5.jpg", "images/mc04/BLANC6.jpg", "images/mc04/BLANC7.jpg"] }
      ],
      photosCommunes: ["images/mc04/DUO1.jpg", "images/mc04/DUO2.jpg", "images/mc04/DUO3.jpg", "images/mc04/DUO4.jpg", "images/mc04/DUO5.jpg"]
    },
    {
      type: "montre",
      categorie: "Montre automatique pour homme",
      reference: "MC-05",
      rang: 6, forme: "ronde", bracelet: "maillons", couverture: "images/couvertures/MC-05-TOUTES.jpg",
      nom: "Collection MC-05",
      motcle: "Montre automatique homme",
      description: "Une ouverture dans le cadran laisse voir le mécanisme, dans un boîtier rond sur un bracelet argenté à maillons. Une montre automatique au dessin moderne. En noir ou en blanc.",
      prix: 299,
      couleurs: [
        { nom: "Noir", code: "#171717",
          photos: ["images/mc05/NOIR1.jpg", "images/mc05/NOIR2.jpg", "images/mc05/NOIR3.jpg"] },
        { nom: "Blanc", code: "#F4F1E8",
          photos: ["images/mc05/BLANC1.jpg", "images/mc05/BLANC2.jpg", "images/mc05/BLANC3.jpg", "images/mc05/BLANC4.jpg"] }
      ],
      photosCommunes: ["images/mc05/DUO1.jpg", "images/mc05/DUO2.jpg", "images/mc05/DUO3.jpg", "images/mc05/DUO4.jpg", "images/mc05/DUO5.jpg"]
    },
    {
      type: "montre",
      categorie: "Montre pour homme",
      reference: "MC-06",
      rang: 9, forme: "carree", bracelet: "autre", couverture: "images/couvertures/MC-06-TOUTES.jpg",
      nom: "Collection MC-06",
      motcle: "Montre carrée homme dorée ou noire",
      description: "Un boîtier carré aux vis apparentes, des chiffres romains et un bracelet noir texturé. La version noir et or porte une lunette dorée, la version noire reste toute en sobriété. Les deux se portent du matin au soir.",
      prix: 249,
      couleurs: [
        { nom: "Noir et or", code: "#171717", code2: "#C9A227",
          photos: ["images/mc06/OR1.jpg", "images/mc06/OR2.jpg", "images/mc06/OR3.jpg", "images/mc06/OR4.jpg"] },
        { nom: "Noir", code: "#171717",
          photos: ["images/mc06/NOIR1.jpg", "images/mc06/NOIR2.jpg", "images/mc06/NOIR3.jpg", "images/mc06/NOIR4.jpg"] }
      ],
      photosCommunes: ["images/mc06/DUO1.jpg", "images/mc06/DUO2.jpg"]
    },
    {
      type: "montre",
      categorie: "Montre pour homme",
      reference: "MC-07",
      rang: 10, forme: "carree", bracelet: "autre", couverture: "images/couvertures/MC-07.jpg",
      nom: "Collection MC-07",
      motcle: "Montre carrée homme grise",
      description: "Un boîtier carré aux angles adoucis, un cadran gris avec des chiffres romains et des aiguilles bleues, sur un bracelet noir. Une montre discrète, qui se remarque quand vous levez le bras.",
      prix: 249,
      couleurs: [
        { nom: "Gris", code: "#6E7276",
          photos: ["images/mc07/GRIS1.jpg", "images/mc07/GRIS2.jpg", "images/mc07/GRIS3.jpg", "images/mc07/GRIS4.jpg"] }
      ],
      photosCommunes: []
    },
         {
      type: "montre",
      categorie: "Montre pour homme",
      reference: "MC-08",
      // Portefeuille et coffret proposés avec cette montre, sous
      // « Commander » et dans le formulaire. Enlever la ligne = plus proposés.
      complements: true,
      rang: 1, forme: "ronde", bracelet: "autre", couverture: "images/couvertures/MC-08-TOUTES.jpg",
      nom: "Collection MC-08",
      // Meilleure vente : badge sur le site, et le modèle passe en premier.
      meilleureVente: true,
      // Vidéo avant « Comment ça se passe » : MP4 vertical (9:16), 2 à 3 Mo.
      // videoImage = l'image affichée avant de toucher « lecture ».
      video: "videos/mc08.mp4", videoImage: "videos/mc08.webp",
      motcle: "Montre classique homme",
      description: "Un boîtier rond, des chiffres romains, des aiguilles bleues et une couronne protégée par un arceau sur le côté. Sur un bracelet effet croco, en gris, en marron, en noir, en bleu ou en vert, avec un cadran clair, ou tout en noir avec un cadran noir.",
      prix: 249,
      // Nouvelle couleur : rien à écrire ici. Ajoutez ses photos dans
      // _photos/MC-08/, nommées d'après la couleur (ROUGE1.jpg, ROUGE2.jpg).
      couleurs: [
        {
          nom: "Marron", ensemble: "brown", vignette: "images/mc08/ACCUEIL-MARRON.jpg",
          code: "#7A4B2B",
          photos: [
            "images/mc08/MARRON1.jpg",
            "images/mc08/MARRON2.jpg",
            "images/mc08/MARRON3.jpg",
            "images/mc08/MARRON4.jpg",
            "images/mc08/MARRON5.jpg",
            "images/mc08/MARRON6.jpg",
            "images/mc08/MARRON7.jpg"
          ]
        },
        {
          nom: "Noir cadran blanc", nomPhoto: "noir", ensemble: "black", vignette: "images/mc08/ACCUEIL-NOIR.jpg",
          code: "#171717",
          code2: "#F4F1E8",
          photos: [
            "images/mc08/NOIR2.jpg",
            "images/mc08/NOIR1.jpg",
            "images/mc08/NOIR3.jpg",
            "images/mc08/NOIR4.jpg",
            "images/mc08/NOIR5.jpg",
            "images/mc08/NOIR6.jpg",
            "images/mc08/NOIR7.jpg",
            "images/mc08/NOIR8.jpg"
          ]
        },
        {
          nom: "Gris", vignette: "images/mc08/ACCUEIL-GRIS.jpg",
          code: "#6E7276",
          photos: [
            "images/mc08/gris1.jpg",
            "images/mc08/gris2.jpg",
            "images/mc08/gris3.jpg",
            "images/mc08/gris4.jpg",
            "images/mc08/gris5.jpg"
          ]
        },
        {
          nom: "Bleu", vignette: "images/mc08/ACCUEIL-BLEU.jpg",
          code: "#243D68",
          photos: [
            "images/mc08/BLEU1.jpg",
            "images/mc08/BLEU2.jpg",
            "images/mc08/BLEU3.jpg"
          ]
        },
        {
          nom: "Vert", vignette: "images/mc08/ACCUEIL-VERT.jpg",
          code: "#2F5E48",
          photos: [
            "images/mc08/VERT1.jpg",
            "images/mc08/VERT2.jpg",
            "images/mc08/VERT3.jpg",
            "images/mc08/VERT4.jpg",
            "images/mc08/VERT5.jpg"
          ]
        },
        {
          nom: "Noir cadran noir", nomPhoto: "noirnoir", vignette: "images/mc08/ACCUEIL-NOIRNOIR.jpg",
          code: "#171717",
          code2: "#3A3D42",
          photos: [
            "images/mc08/NOIRNOIR1.jpg",
            "images/mc08/NOIRNOIR2.jpg",
            "images/mc08/NOIRNOIR3.jpg",
            "images/mc08/NOIRNOIR4.jpg",
            "images/mc08/NOIRNOIR5.jpg"
          ]
        }
      ],
      photosCommunes: [
        "images/mc08/COMMUN3.jpg",
        "images/mc08/COMMUN1.jpg",
        "images/mc08/COMMUN2.jpg"
      ]
    },
    {
      type: "montre",
      categorie: "Montre pour homme",
      reference: "MC-09",
      rang: 4, forme: "carree", bracelet: "maillons", couverture: "images/couvertures/MC-09-TOUTES.jpg",
      nom: "Collection MC-09",
      motcle: "Montre carrée homme bracelet argenté",
      description: "Un boîtier carré aux vis apparentes, des chiffres romains et un bracelet argenté à maillons vissés. Une montre élégante qui se porte au bureau comme le week-end. En blanc, en noir ou en vert.",
      prix: 249,
      couleurs: [
        { nom: "Blanc", code: "#F4F1E8",
          photos: ["images/mc09/BLANC1.jpg", "images/mc09/BLANC2.jpg", "images/mc09/BLANC3.jpg", "images/mc09/BLANC4.jpg"] },
        { nom: "Noir", code: "#171717",
          photos: ["images/mc09/NOIR1.jpg", "images/mc09/NOIR2.jpg", "images/mc09/NOIR3.jpg", "images/mc09/NOIR4.jpg", "images/mc09/NOIR5.jpg", "images/mc09/NOIR6.jpg"] },
        { nom: "Vert", code: "#3E7560",
          photos: ["images/mc09/VERT1.jpg", "images/mc09/VERT2.jpg", "images/mc09/VERT3.jpg", "images/mc09/VERT4.jpg", "images/mc09/VERT5.jpg", "images/mc09/VERT6.jpg", "images/mc09/VERT7.jpg"] }
      ],
      photosCommunes: ["images/mc09/ALL1.jpg", "images/mc09/ALL2.jpg", "images/mc09/ALL3.jpg"]
    },

    {
      type: "montre",
      categorie: "Montre pour homme",
      reference: "MC-10",
      // marque = la marque indiquée à Google pour cette montre.
      // Marron : une seule pièce. Dès qu'elle est vendue, ajoutez epuise: true à la couleur.
      marque: "Benyar", qteMax: 1,
      rang: 2, forme: "ronde", bracelet: "autre", couverture: "images/couvertures/MC-10.jpg",
      // titre = le nom montré au client à la place de MC-10.
      nom: "Benyar Chronograph", titre: "Benyar Chronograph",
      motcle: "Montre chronographe homme",
      description: "Un chronographe à trois compteurs, dont un décoré d'une lune sur fond bleu, avec la date. Le boîtier argenté mesure 42 mm, le bracelet est en cuir effet croco, le mouvement à quartz. Une montre Benyar, livrée dans sa boîte, qui va avec une chemise comme avec un jean. En marron avec cadran clair, en noir ou en bleu.",
      // Tableau « Caractéristiques » de la fiche (facultatif). Arabe : i18n.js.
      caracteristiques: [
        ["Marque", "Benyar"],
        ["Mouvement", "Quartz (PE903)"],
        ["Fonctions", "Chronographe, trois compteurs, date"],
        ["Boîtier", "Acier inoxydable argenté, 42 mm, épaisseur 13 mm"],
        ["Verre", "Hardlex (verre minéral renforcé)"],
        ["Bracelet", "Cuir effet croco, 22 mm de large, 220 mm de long"],
        ["Poids", "65,5 g environ"]
      ],
      // Bloc « Livré avec la montre » de la fiche (facultatif). Arabe : i18n.js.
      livreAvec: {
        photo: "images/mc10/COFFRET1.jpg",
        liste: ["Le coffret Benyar", "Le sac cadeau Benyar", "Le chiffon de nettoyage", "La carte de garantie", "Le manuel d'utilisation"]
      },
      prix: 399,
      prixBarre: 449, // affiché barré ; enlever la ligne = plus de prix barré
      couleurs: [
        // Couleur vendue : ajoutez epuise: true juste après son code.
        { nom: "Marron", code: "#7A4B2B", sansCommunes: true,
          photos: ["images/mc10/MARRON13.jpg", "images/mc10/STUDIO1.jpg", "images/mc10/MARRON4.jpg", "images/mc10/STUDIO5.jpg", "images/mc10/MARRON8.jpg", "images/mc10/STUDIO2.jpg", "images/mc10/MARRON2.jpg", "images/mc10/STUDIO3.jpg", "images/mc10/MARRON5.jpg", "images/mc10/STUDIO4.jpg", "images/mc10/MARRON9.jpg", "images/mc10/COFFRET1.jpg", "images/mc10/MARRON11.jpg", "images/mc10/MARRON1.jpg", "images/mc10/MARRON6.jpg", "images/mc10/MARRON14.jpg", "images/mc10/MARRON15.jpg"] },
        { nom: "Noir", code: "#171717", sansCommunes: true,
          photos: ["images/mc10/NOIR1.jpg", "images/mc10/NOIR2.jpg", "images/mc10/NOIR3.jpg", "images/mc10/NOIR4.jpg", "images/mc10/NOIR5.jpg", "images/mc10/NOIR6.jpg", "images/mc10/NOIR7.jpg", "images/mc10/COFFRET1.jpg"] },
        { nom: "Bleu", code: "#243D68", sansCommunes: true,
          photos: ["images/mc10/BLEU1.jpg", "images/mc10/BLEU2.jpg", "images/mc10/BLEU3.jpg", "images/mc10/BLEU4.jpg", "images/mc10/BLEU5.jpg", "images/mc10/COFFRET1.jpg"] }
      ],
      photosCommunes: ["images/mc10/MARRON13.jpg", "images/mc10/MARRON4.jpg", "images/mc10/STUDIO1.jpg", "images/mc10/MARRON8.jpg", "images/mc10/STUDIO5.jpg", "images/mc10/MARRON2.jpg", "images/mc10/STUDIO2.jpg", "images/mc10/MARRON5.jpg", "images/mc10/STUDIO3.jpg", "images/mc10/MARRON9.jpg", "images/mc10/COFFRET1.jpg"]
    },

    /* PORTEFEUILLES ET COFFRET
         prix            prix quand il est commandé seul
         prixAvecMontre  prix quand il est ajouté à une montre
         ensemble        sous-dossier de _photos/ (black ou brown) pour cette
                         couleur. Sur une montre : ses photos avec portefeuille
                         ou coffret, montrées dans le formulaire
         qteMax          nombre maximum par commande (1 = une pièce)
         epuise: true    sur une couleur (ou sur le coffret) = « épuisé »
         cache: true     le produit disparaît du site
       Les noms « Portefeuille » et « Coffret cadeau » sont ceux de la
       feuille de commandes : ne les changez pas d'un seul côté.       */
    {
      /* Le client choisit la couleur ; le modèle exact se confirme sur WhatsApp.
         Les couleurs viennent des dossiers _photos/wallets/ : cette liste ne sert
         qu'à régler l'une d'elles (epuise: true, montre assortie).             */
      type: "portefeuille", reference: "Portefeuille", nom: "Portefeuille", rang: 1,
      prix: 169, prixAvecMontre: 119, qteMax: 1,
      note: "Même forme, même qualité : seul l'aspect peut varier. Nous vous le confirmons par WhatsApp ou par téléphone avant l'envoi.",
      couleurs: [
        { nom: "Noir", code: "#1E1E1E", ensemble: "black" },
        { nom: "Marron", code: "#7A4B2B", ensemble: "brown" }
      ]
    },
    {
      type: "coffret", reference: "Coffret cadeau", nom: "Coffret cadeau", motcle: "Pour une montre", prix: 120, prixAvecMontre: 79, qteMax: 1
    },
    {
      type: "boite",
      categorie: "Accessoire",
      reference: "Boîte de rangement - 6 montres",
      nom: "Boîte de rangement - 6 montres",
      nomCourt: "Boîte 6 montres",
      prix: 219,
      couleur: "Noir",
      photos: ["images/boite-6/BOITEPETIT1.jpg", "images/boite-6/BOITEPETIT2.jpg", "images/boite-6/BOITEPETIT3.jpg", "images/boite-6/BOITEPETIT4.jpg"]
    },
    {
      type: "boite",
      categorie: "Accessoire",
      reference: "Boîte de rangement - 12 montres",
      nom: "Boîte de rangement - 12 montres",
      nomCourt: "Boîte 12 montres",
      prix: 299,
      couleur: "Noir",
      photos: ["images/boite-12/BG1.jpg", "images/boite-12/BG2.jpg", "images/boite-12/BG3.jpg"]
    }
  ]
};
