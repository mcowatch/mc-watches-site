/* ==========================================================
   MC WATCHES - COMPORTEMENT DU SITE
   Menu, cartes produits, carrousels, fiche produit.
   Les données viennent de data.js (window.MC).
   ========================================================== */

(() => {
  "use strict";

  const MC = window.MC;
  if (!MC) return;

  /* ---------- Mode test ----------
     Vos propres commandes de test faussent le pixel et apprennent à Meta
     à chercher des gens qui vous ressemblent, pas des acheteurs.

     Ouvrez le site UNE fois avec ?notrack=1 sur chaque appareil que vous
     utilisez pour tester (téléphone + ordinateur). Le pixel ne partira
     plus jamais depuis cet appareil, et un petit badge vous le confirme.
     Pour réactiver le suivi : ?notrack=0                              */

  const CLE_TEST = "mc-notrack";

  const estModeTest = () => {
    try {
      var p = new URLSearchParams(window.location.search);
      if (p.has("notrack")) {
        if (p.get("notrack") === "0") localStorage.removeItem(CLE_TEST);
        else localStorage.setItem(CLE_TEST, "1");
      }
      return localStorage.getItem(CLE_TEST) === "1";
    } catch (e) {
      return false; /* navigation privée, stockage bloqué : on suit normalement */
    }
  };

  const modeTest = estModeTest();

  const badgeModeTest = () => {
    if (!modeTest || !document.body) return;
    var b = document.createElement("div");
    b.textContent = "mode test · rien n'est envoyé";
    b.style.cssText =
      "position:fixed;left:8px;bottom:8px;z-index:9999;background:#1d1d1d;color:#fff;" +
      "font:600 11px/1 system-ui,-apple-system,sans-serif;letter-spacing:.04em;" +
      "padding:7px 10px;border-radius:4px;opacity:.85;pointer-events:none";
    document.body.appendChild(b);
  };

  /* ---------- Pixel Meta ----------
     L'identifiant se colle dans data.js (MC.pixel).
     Tant qu'il est vide, aucun script Meta n'est chargé et le site
     fonctionne exactement comme avant.                              */

  const initPixel = () => {
    if (modeTest) return; /* vos tests ne partent pas chez Meta */
    const id = String(MC.pixel || "").trim();
    if (!id) return;
    /* extrait officiel Meta */
    !(function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", id);
    window.fbq("track", "PageView");
  };

  /* N'envoie un évènement que si le pixel est réellement chargé. */
  const pixel = (evenement, donnees) => {
    if (typeof window.fbq === "function") window.fbq("track", evenement, donnees || {});
  };

  /* Évènements à nous (pas des évènements standard Meta) : ils servent
     seulement à voir où les clients abandonnent le formulaire, dans
     Gestionnaire d'évènements > Évènements personnalisés.            */
  const pixelPerso = (evenement, donnees) => {
    if (typeof window.fbq === "function") window.fbq("trackCustom", evenement, donnees || {});
  };

  const refProduit = (p) => p.reference || p.nom || "";
  /* Le nom montré au client : « titre » de data.js, sinon la référence.
     La référence reste celle des liens et de la feuille de commandes. */
  const nomClient = (p) => p.titre || p.reference;
  const nomClientRef = (ref) => nomClient(MC.produits.find((p) => p.reference === ref) || { reference: ref });

  /* ---------- Prix d'une commande ----------
     UNE seule fonction calcule le total. Le récapitulatif, le formulaire
     Google, le pixel et WhatsApp s'en servent tous, pour qu'aucun des
     quatre ne puisse afficher un prix différent des autres.           */

  const REMISE_SUPP = Number(MC.remiseMontreSupp) || 0;

  const offreLot = (p) => !!p && p.type === "montre" && REMISE_SUPP > 0;

  const prixTotal = (p, qte) => {
    const q = Math.max(1, Number(qte) || 1);
    const plein = p.prix * q;
    return offreLot(p) ? Math.max(0, plein - REMISE_SUPP * (q - 1)) : plein;
  };

  /* ---------- Compléments ----------
     Portefeuille et coffret, ajoutés à une montre dans le formulaire.
     Rien de coché = la commande part exactement comme avant.        */
  /* Le mode test montre exactement ce que les clients voient, sauf
     quand la vente des accessoires n'est pas encore ouverte.       */
  const niveau = modeTest && MC.accessoires === "test" ? "tout" : MC.accessoires;
  const extrasActifs = niveau === "tout";
  /* Les montres marquées « complements » dans data.js proposent un
     portefeuille et un coffret ; les autres restent sans ajout.    */
  const avecAjouts = (p) => p.type === "montre" && (extrasActifs || (niveau === "page" && !!p.complements));
  const photosDossier = (nom) => ((window.MC_PHOTOS || {})[nom.toLowerCase()] || []).map((n) => "images/complements/" + n);
  /* ----- Les dossiers de GitHub font le catalogue -----
     _photos/wallets/<couleur> = une couleur de portefeuille,
     _photos/box/<nom> = un coffret. Dossier ajouté = il apparaît,
     dossier vidé ou supprimé = il disparaît. Rien à changer ici : une
     couleur absente de cette liste s'affiche avec le nom du dossier.  */
  const TEINTES = [
    ["Noir", "#1E1E1E", "noir black"], ["Marron", "#7A4B2B", "marron brown brun"], ["Marron foncé", "#4A2C1A", "marron foncé|marron fonce|dark brown"],
    ["Marron clair", "#A9744A", "marron clair|light brown"], ["Camel", "#B9854F", "camel cognac tan"], ["Bleu", "#2B4C7E", "bleu blue"],
    ["Bleu marine", "#1F2A44", "bleu marine|bleu nuit|navy|navy blue|dark blue"], ["Gris", "#7D8085", "gris grey gray"], ["Blanc", "#F4F1EA", "blanc white"],
    ["Beige", "#D8C3A0", "beige"], ["Vert", "#3F5B45", "vert green"], ["Rouge", "#A9262B", "rouge red"], ["Bordeaux", "#5E1F2B", "bordeaux burgundy"],
    ["Orange", "#C96A2B", "orange"], ["Jaune", "#D9B23C", "jaune yellow"], ["Rose", "#D49AA5", "rose pink"], ["Violet", "#5D4470", "violet purple"],
    ["Doré", "#C2A15A", "doré dore gold"], ["Argenté", "#B9BCC0", "argenté argente silver"],
    ["Turquoise", "#3FA7A3", "turquoise"], ["Kaki", "#6B6A45", "kaki khaki"]
  ];
  const teinteDe = (dossier) => {
    const i = TEINTES.findIndex((t) => t[2].split(t[2].indexOf("|") < 0 ? " " : "|").indexOf(dossier) >= 0);
    return i < 0 ? { nom: dossier.charAt(0).toUpperCase() + dossier.slice(1), code: "#B8B2A6", rang: 99 }
      : { nom: TEINTES[i][0], code: TEINTES[i][1], rang: i };
  };
  /* [{ cle, nom, code, rang, photos }], deux dossiers du même nom réunis */
  const sousDossiers = (racine) => {
    const r = [];
    Object.keys(window.MC_PHOTOS || {}).forEach((k) => {
      if (k.indexOf(racine + "/") !== 0 || k === "wallets/all colours") return;
      const cle = k.slice(racine.length + 1), t = teinteDe(cle), deja = r.find((x) => x.nom === t.nom);
      if (deja) deja.photos = deja.photos.concat(photosDossier(k));
      else r.push({ cle: cle, nom: t.nom, code: t.code, rang: t.rang, photos: photosDossier(k) });
    });
    return r.filter((x) => x.photos.length).sort((a, b) => a.rang - b.rang || (a.nom < b.nom ? -1 : 1));
  };

  /* une photo de chaque liste à tour de rôle : noir, marron, noir… */
  const melange = (listes) => {
    const r = [];
    for (let i = 0; listes.some((l) => l[i]); i++) listes.forEach((l) => { if (l[i]) r.push(l[i]); });
    return r;
  };

  MC.produits.forEach((p) => {
    if (p.type !== "portefeuille") return;
    /* data.js ne garde que les réglages d'une couleur (épuisé, montre assortie) */
    p.couleurs = sousDossiers("wallets").map((d) => {
      return Object.assign({ code: d.code }, p.couleurs.find((x) => x.nom === d.nom), { nom: d.nom, photos: d.photos });
    });
    /* sans photo « ALL COLOURS » : les photos de chaque couleur à tour de rôle */
    const toutes = photosDossier("wallets/all colours");
    p.photosToutes = toutes.length ? toutes : melange(p.couleurs.map((c) => c.photos));
    if (!extrasActifs && niveau !== "page" || !p.couleurs.length) p.cache = true;
  });
  /* _photos/MC-08/ROUGE1.jpg : le nom de la photo donne la couleur.
     Nouvelle couleur = ajoutée à la montre ; couleur déjà là (même nom,
     ou nomPhoto dans data.js) = ses photos passent après les autres.  */
  MC.produits.forEach((p) => {
    if (p.type !== "montre" || !p.couleurs) return;
    sousDossiers(String(p.reference).toLowerCase()).forEach((d) => {
      const deja = p.couleurs.find((c) => c.nomPhoto && (c.nomPhoto === d.cle || c.nomPhoto === d.nom.toLowerCase())) || p.couleurs.find((c) => c.nom === d.nom);
      if (deja) deja.photos = deja.photos.concat(d.photos);
      else p.couleurs.push({ nom: d.nom, code: d.code, photos: d.photos });
    });
  });
  /* Le coffret de data.js donne le prix ; chaque dossier en fait un article. */
  MC.produits = MC.produits.reduce((liste, p) => {
    if (p.type !== "coffret") return liste.concat(p);
    const coffrets = sousDossiers("box").map((d) => Object.assign({}, p, { couleur: d.nom, photos: d.photos }));
    const seules = photosDossier("box");
    if (seules.length) coffrets.push(Object.assign({}, p, { couleur: "", photos: seules }));
    if (!extrasActifs && niveau !== "page") coffrets.forEach((c) => { c.cache = true; });
    return liste.concat(coffrets);
  }, []);
  /* Portefeuille et coffret au prix « avec montre » quand une montre est dans le panier */
  const prixMontreAuPanier = extrasActifs || !!MC.prixAvecMontreAuPanier;
  const visibles = (type) => MC.produits.filter((p) => p.type === type && !p.cache);
  /* La couleur du portefeuille qui va avec la montre (data.js : ensemble). */
  const accordPort = (p, nomMontre) => {
    const m = p.couleurs.find((c) => c.nom === nomMontre);
    const port = visibles("portefeuille")[0];
    return (m && m.ensemble && port && port.couleurs.find((c) => c.ensemble === m.ensemble && dispo(c))) || null;
  };
  /* Tous les coffrets proposés avec une montre : un par dossier de
     _photos/box. Le premier est pris tant que le client n'en a pas
     choisi un autre. À plusieurs, chaque modèle a son bouton.       */
  const boites = () => visibles("coffret").filter((b) => b.prixAvecMontre && !b.epuise);
  const boiteDe = (nom) => boites().find((b) => nom && b.couleur === nom) || boites()[0];
  const btnsBoites = () => (boites().length < 2 ? "" : `
    <div class="extra-choix choix-boite" role="group" aria-label="Modèle du coffret cadeau">
      <p>Modèle du coffret cadeau</p>
      ${boites().map((b) => `<button type="button" data-boite="${esc(b.couleur)}" aria-pressed="false"><img ${attrsPhoto(b.photos[0], "64px")} width="36" height="48" loading="lazy" decoding="async" alt=""><span>${esc(b.couleur || b.nom)}</span></button>`).join("")}
    </div>`);
  /* le modèle n'est marqué choisi que si le coffret est ajouté */
  const marquerBoite = (zone, mis, nom) => zone.querySelectorAll("[data-boite]").forEach((b) =>
    b.setAttribute("aria-pressed", String(mis && b.dataset.boite === boiteDe(nom).couleur)));
  /* Photos des deux ajouts d'une montre, dans la page et le formulaire :
     6 au plus, le produit seul.                                       */
  const vuesAjout = (cle, coulPort) => {
    if (cle === "coffret") return boiteDe(coulPort).photos.slice(0, 6);
    const p = visibles("portefeuille")[0];
    const c = p.couleurs.find((x) => x.nom === coulPort);
    return (c ? c.photos : p.photosToutes || p.photos).slice(0, 6);
  };
  /* Revenir à toutes les couleurs d'un portefeuille : ce bouton, ou
     toucher une seconde fois la couleur choisie.                   */
  const btnToutes = (p) => (p.couleurs.length > 1
    ? '<button type="button" class="toutes" data-toutes aria-pressed="false"><i></i><span>Toutes les couleurs</span></button>' : "");
  /* La couleur du portefeuille, écrite en toutes lettres au-dessus des
     boutons : assortie à la montre, choisie autrement, ou à choisir.  */
  const poserPhrase = (cadre, montre, coulMontre, coul) => {
    const accord = coul && accordPort(montre, coulMontre);
    cadre.classList.toggle("a-choisir", !coul);
    cadre.innerHTML = coul
      ? `<span>Portefeuille</span> <b>${esc(coul)}</b>${accord && accord.nom === coul ? "<span>, assorti à votre montre</span>" : ""}`
      : "Choisissez la couleur";
  };
  const sommeExtras = (extras) => extras.reduce((s, x) => s + x.prix, 0);

  /* Avec complément, la commande s'écrit comme un panier :
     « MC-08 Marron x1 | Portefeuille A Noir x1 ».                   */
  const lignesCommande = (p, couleur, qte, extras) => {
    const lignes = [{ ref: refProduit(p), couleur: couleur, qte: qte }];
    extras.forEach((x) => lignes.push({ ref: x.ref, couleur: x.couleur, qte: 1 }));
    return lignes;
  };

  const economie = (p, qte) => p.prix * Math.max(1, Number(qte) || 1) - prixTotal(p, qte);

  /* ---------- Photos légères ----------
     _outils/photos.py crée à côté de chaque photo JPG deux copies WebP
     (NOIR1-800.webp et NOIR1-1200.webp). On les propose au navigateur,
     qui prend la plus petite suffisante pour l'écran : la largeur
     affichée lui est donnée par l'attribut sizes de chaque image.
     Si une copie manque (script oublié), on retombe sur la photo JPG.  */

  const TAILLE = {
    carte: "(max-width: 1000px) 46vw, 370px",
    fiche: "(max-width: 820px) 100vw, 580px",
    autre: "(max-width: 640px) 50vw, 280px",
    mini: "120px"
  };

  const versionsWebp = (src) => {
    /* Photos de carte (images/couvertures) : 480 et 800 px suffisent. */
    const c = /^(images\/couvertures\/.+)\.jpg$/i.exec(src || "");
    if (c) return c[1] + "-480.webp 480w, " + c[1] + "-800.webp 800w";
    const m = /^(images\/.+)\.jpe?g$/i.exec(src || "");
    return m ? m[1] + "-800.webp 800w, " + m[1] + "-1200.webp 1200w" : "";
  };

  /* Pour les images écrites en HTML : srcset + sizes + src. */
  const attrsPhoto = (src, taille) => {
    const set = versionsWebp(src);
    return (set ? 'srcset="' + esc(set) + '" sizes="' + taille + '" ' : "") + 'src="' + esc(src) + '"';
  };

  /* Pour une image déjà en place (carrousels) : srcset avant src,
     sinon le navigateur télécharge la JPG pour rien.               */
  const poserPhoto = (img, src) => {
    const set = versionsWebp(src);
    if (set) img.srcset = set;
    else img.removeAttribute("srcset");
    img.src = src;
  };

  /* Copie WebP introuvable : on retire srcset, le navigateur reprend
     la photo JPG de src.                                             */
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img && img.tagName === "IMG" && img.hasAttribute("srcset")) img.removeAttribute("srcset");
  }, true);

  /* ---------- Outils ---------- */

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const html = (str) => {
    const t = document.createElement("template");
    t.innerHTML = str.trim();
    return t.content.firstElementChild;
  };

  const prix = (n) => `${n} DH`;
  /* prixBarre dans data.js : ancien prix, affiché barré à côté du prix */
  const prixRaye = (p) => p.prixBarre > p.prix ? ` <s>${prix(p.prixBarre)}</s>` : "";

  /* ---------- Les phrases envoyées sur WhatsApp ----------
     T() et TPL() viennent de i18n.js. En arabe, c'est la version
     arabe du message qui part sur WhatsApp ; en français, la phrase
     ne change pas du tout. Les {accolades} sont remplacées par le
     produit, la couleur, le prix.                                  */

  const T = (s) => (window.MC_T ? window.MC_T(s) : s);

  const TPL = (s, v) =>
    window.MC_TPL
      ? window.MC_TPL(s, v)
      : s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

  const lienWhatsApp = (message) =>
    `https://wa.me/${MC.whatsapp}?text=${encodeURIComponent(message)}`;

  const messageCommande = (p, couleur) =>
    couleur
      ? TPL("Bonjour MC Watches, je commande {reference}, couleur {couleur}, à {prix} DH. Je vous envoie mon nom, mon téléphone, ma ville et mon adresse.",
          { reference: nomClient(p), couleur: T(couleur), prix: p.prix })
      : TPL("Bonjour MC Watches, je commande {produit} à {prix} DH. Je vous envoie mon nom, mon téléphone, ma ville et mon adresse.",
          { produit: T(p.nom), prix: p.prix });

  /* Couleur épuisée : le client nous écrit, aucune commande n'est créée
     et aucune date de retour n'est promise.                          */
  const lienEpuise = (p, c) => p.type === "portefeuille"
    ? lienWhatsApp(TPL("Bonjour MC Watches, je voudrais le {produit} couleur {couleur}, marqué épuisé sur le site. Sera-t-il de nouveau disponible ?",
      { produit: T(p.nom), couleur: T(c.nom) }))
    : lienWhatsApp(TPL("Bonjour MC Watches, je voudrais la montre {reference} couleur {couleur}, marquée épuisée sur le site. Sera-t-elle de nouveau disponible ?",
    { reference: nomClient(p), couleur: T(c.nom) }));
  /* Le bouton « Commander » cède la place à WhatsApp quand la couleur
     choisie est épuisée, et revient avec une couleur en stock.       */
  const majBoutonEpuise = (bouton, lien, p, c) => {
    const rupture = !!c && !dispo(c);
    bouton.hidden = rupture;
    lien.hidden = !rupture;
    if (!rupture) return;
    lien.href = lienEpuise(p, c);
    lien.dataset.prevenir = c.nom;
    lien.dataset.ref = p.reference;
  };

  const style = (c) =>
    c.code2
      ? `background:linear-gradient(135deg, ${c.code} 0 50%, ${c.code2} 50% 100%)`
      : `background:${c.code}`;

  const ICON_PREV = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_NEXT = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- Fenêtre de commande ----------
     Le client remplit ses coordonnées et clique sur « Commander » : la
     commande (produit, couleur, quantité, total, adresse) est envoyée
     directement dans le formulaire Google. WhatsApp reste proposé en
     option (« Je préfère commander sur WhatsApp »).                   */

  const messageQuestion = (p, couleur) =>
    couleur
      ? TPL("Bonjour MC Watches, j'ai une question sur {produit}, couleur {couleur}.",
          { produit: T(p.nom), couleur: T(couleur) })
      : TPL("Bonjour MC Watches, j'ai une question sur {produit}.", { produit: T(p.nom) });

  const messageDetaille = (p, couleur, qte, f, extras = []) =>
    [
      T("Bonjour MC Watches, je souhaite passer commande :"),
      "",
      TPL("Produit : {produit}", { produit: T(p.nom) }),
      couleur ? TPL("Couleur : {couleur}", { couleur: T(couleur) }) : null,
      TPL("Quantité : {qte}", { qte: qte }),
      TPL("Prix : {prix} DH (livraison gratuite)", { prix: p.prix }),
      ...extras.map((x) => TPL("En plus : {article}, {prix} DH", { article: T(x.nom) + (x.couleur ? " " + T(x.couleur) : ""), prix: x.prix })),
      TPL("Total : {total} DH", { total: prixTotal(p, qte) + sommeExtras(extras) }),
      p.type === "portefeuille" || extras.some((x) => x.ref === "Portefeuille") ? T("Portefeuille : modèle à confirmer avec une photo.") : null,
      "",
      TPL("Nom : {client}", { client: f.client }),
      TPL("Téléphone : {tel}", { tel: f.tel }),
      TPL("Ville : {ville}", { ville: f.ville }),
      TPL("Adresse : {adresse}", { adresse: f.adresse }),
      "",
      T("Merci de confirmer ma commande.")
    ].filter((l) => l !== null).join("\n");

  /* Après la commande : le même message, tourné en confirmation. Le
     client l'envoie lui-même, la conversation WhatsApp est ouverte et
     la commande est confirmée sans attendre notre message.          */
  const enConfirmation = (lien) => {
    try {
      const u = new URL(lien);
      let t = u.searchParams.get("text") || "";
      [T("Bonjour MC Watches, je souhaite passer commande :"), T("Bonjour MC Watches, je commande :")].forEach((d) => {
        if (t.startsWith(d)) t = T("Bonjour MC Watches, je confirme ma commande passée sur le site :") + t.slice(d.length);
      });
      t = t.replace(T("Merci de confirmer ma commande."), "").trim();
      return u.origin + u.pathname + "?text=" + encodeURIComponent(t);
    } catch (e) { return lien; }
  };

  /* Le détail de la commande, juste au-dessus du bouton et sur l'écran
     « commande envoyée » : une ligne par article, la livraison, puis le
     total. Le total n'apparaît jamais sans ses articles.
     lignes = [{ nom, couleur, qte, montant }]                         */
  const recapHTML = (lignes, total, opt = {}) => `
    <p class="recap-titre">Votre commande</p>
    <ul>${lignes.map((l, i) => `
      <li><span class="recap-nom"><span>${esc(l.nom)}</span>${l.couleur ? ` · <span>${esc(l.couleur)}</span>` : ""} <b>&times;${l.qte}</b></span>
        ${opt.retirable ? `<button type="button" class="recap-sup" data-sup="${i}"><span>Retirer</span></button>` : ""}
        <span class="recap-prix">${prix(l.montant)}</span></li>`).join("")}
      ${opt.remise > 0 ? `<li class="recap-eco"><span class="recap-nom">${esc(`Offre lot · ${opt.nbMontres} montres`)}</span><span class="recap-prix">− ${prix(opt.remise)}</span></li>` : ""}
      <li><span class="recap-nom">Livraison</span><span class="recap-prix">Gratuite</span></li>
    </ul>
    <p class="recap-total"><span>Total</span> <strong data-tot>${prix(total)}</strong></p>`;
  const recapPanier = (retirable) => {
    const k = Panier.calcul();
    return recapHTML(Panier.lignes.map((l) => ({ nom: l.nom, couleur: l.couleur, qte: l.qte, montant: l.prix * l.qte })),
      k.total, { retirable, remise: k.remise, nbMontres: k.nbMontres });
  };

  /* L'écran « commande envoyée », le même pour la fenêtre et le panier. */
  const suiteCommande = (attribut) => `
    <ol class="suite">
      <li><strong>Confirmez sur WhatsApp</strong><span>Votre message est déjà écrit, il suffit de l'envoyer.</span>
        <a class="btn btn-solid btn-wa-plein" ${attribut} target="_blank" rel="noopener">Confirmer sur WhatsApp</a></li>
      <li><strong>Nous préparons votre colis</strong><span>24 à 48 h à Casablanca et Rabat, 3 jours ailleurs.</span></li>
      <li><strong>Vous payez au livreur</strong><span>Gardez votre téléphone allumé pour le livreur.</span></li>
    </ol>`;

  /* ---------- Telephone : pays + numero ----------
     Chaque pays donne son indicatif et la longueur du numero national
     (sans le 0 de debut). "debuts" limite les premiers chiffres quand
     le pays a des regles nettes. "garde0" pour l'Italie, qui conserve
     son 0. Le pays par defaut est le premier de la liste : le Maroc.   */

  const PAYS = [
    { code: "MA", nom: "Maroc",            ind: "212", min: 9,  max: 9,  debuts: ["5", "6", "7"] },
    { code: "FR", nom: "France",           ind: "33",  min: 9,  max: 9 },
    { code: "ES", nom: "Espagne",          ind: "34",  min: 9,  max: 9 },
    { code: "BE", nom: "Belgique",         ind: "32",  min: 8,  max: 9 },
    { code: "NL", nom: "Pays-Bas",         ind: "31",  min: 9,  max: 9 },
    { code: "DE", nom: "Allemagne",        ind: "49",  min: 10, max: 11 },
    { code: "IT", nom: "Italie",           ind: "39",  min: 9,  max: 10, garde0: true },
    { code: "GB", nom: "Royaume-Uni",      ind: "44",  min: 10, max: 10 },
    { code: "CH", nom: "Suisse",           ind: "41",  min: 9,  max: 9 },
    { code: "PT", nom: "Portugal",         ind: "351", min: 9,  max: 9 },
    { code: "CA", nom: "Canada / USA",     ind: "1",   min: 10, max: 10 },
    { code: "AE", nom: "Emirats arabes unis", ind: "971", min: 9, max: 9 },
    { code: "SA", nom: "Arabie saoudite",  ind: "966", min: 9,  max: 9 },
    { code: "QA", nom: "Qatar",            ind: "974", min: 8,  max: 8 },
    { code: "XX", nom: "Autre pays",       ind: "",    min: 6,  max: 15 }
  ];

  const paysDe = (code) => PAYS.find((p) => p.code === code) || PAYS[0];

  /* Transforme ce que le client a tape en numero international.
     Renvoie null si le numero ne colle pas au pays choisi.            */
  const numeroInternational = (codePays, saisi) => {
    const p = paysDe(codePays);
    /* Chiffres arabes (٠١٢…) ou persans (۰۱۲…) d'un clavier arabe :
       convertis en 0-9, sinon le numéro était refusé.             */
    let n = String(saisi || "")
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
      .replace(/[^\d+]/g, "");
    n = n.replace(/^\+/, "").replace(/^00/, "");
    if (p.ind && n.startsWith(p.ind) && n.length > p.ind.length) n = n.slice(p.ind.length);
    if (!p.garde0) n = n.replace(/^0+/, "");
    if (n.length < p.min || n.length > p.max) return null;
    if (p.debuts && !p.debuts.some((d) => n.startsWith(d))) return null;
    return p.ind ? "+" + p.ind + n : "+" + n;
  };

  const telValide = (codePays, saisi) => numeroInternational(codePays, saisi) !== null;


  const CHAMPS = [
    /* Un seul champ pour le nom : moins à taper sur téléphone. Il est
       coupé en prénom + nom au moment de l'envoi (separerNom), pour
       remplir les deux questions du formulaire Google comme avant. */
    { id: "client", label: "Nom et prénom", auto: "name", cap: "words", erreur: "Indiquez votre nom et prénom." },
    { id: "tel", label: "Téléphone", auto: "tel", type: "tel", pays: true,
      aide: "Exemple : 06 12 34 56 78",
      erreur: "Numéro marocain : 10 chiffres, par exemple 06 12 34 56 78." },
    { id: "ville", label: "Ville", auto: "address-level2", cap: "words", liste: true, erreur: "Indiquez votre ville." },
    { id: "adresse", label: "Adresse de livraison", auto: "street-address", zone: true,
      aide: "Quartier, rue, numéro, repère.", exemple: "Ex. : Hay Salam, rue 12, n° 5, près de la mosquée",
      erreur: "Indiquez votre adresse de livraison." }
  ];

  /* Le nom complet coupé en deux pour le formulaire Google :
     premier mot = prénom, le reste = nom ("-" si un seul mot).     */
  const separerNom = (s) => {
    const m = String(s || "").trim().split(/\s+/);
    return { prenom: m[0] || "", nom: m.slice(1).join(" ") || "-" };
  };

  /* Erreur du téléphone : simple pour le Maroc, détaillée sinon. */
  const erreurTel = (pays) => pays === "MA"
    ? "Numéro marocain : 10 chiffres, par exemple 06 12 34 56 78."
    : "Ce numéro ne correspond pas au pays choisi. Vérifiez le nombre de chiffres.";

  /* Une couleur marquée epuise: true dans data.js ne peut plus être
     commandée : grisée sur le site, absente des choix.               */
  const dispo = (c) => !!c && !c.epuise;

  const ICON_CLOSE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

  let dlg = null;

  /* Les champs de livraison sont écrits UNE fois et servent aux deux
     endroits : la fenêtre de commande rapide et la page panier.
     Le préfixe évite deux éléments avec le même identifiant. */
  function champsHTML(pfx) {
    pfx = pfx || "of";
    return CHAMPS.map((c) => `
      <div class="field${c.demi ? " field-demi" : ""}">
        <label for="${pfx}-${c.id}">${c.label}</label>
        ${c.pays
          ? `<div style="display:flex;gap:8px;align-items:stretch">
               <select id="${pfx}-pays" name="pays" aria-label="Pays" style="flex:0 1 42%;min-width:0" hidden>
                 ${PAYS.map((p) => `<option value="${p.code}">${p.ind ? `+${p.ind} ` : ""}${esc(p.nom)}</option>`).join("")}
               </select>
               <input id="${pfx}-${c.id}" name="${c.id}" type="tel" autocomplete="${c.auto}" inputmode="tel" enterkeyhint="next" required style="flex:1 1 auto;min-width:0" aria-describedby="${pfx}-${c.id}-aide ${pfx}-${c.id}-err">
             </div>`
          : c.zone
          ? `<textarea id="${pfx}-${c.id}" name="${c.id}" rows="2" autocomplete="${c.auto}" enterkeyhint="done"${c.exemple ? ` placeholder="${esc(c.exemple)}"` : ""} required aria-describedby="${pfx}-${c.id}-aide ${pfx}-${c.id}-err"></textarea>`
          : `<input id="${pfx}-${c.id}" name="${c.id}" type="${c.type || "text"}" autocomplete="${c.auto}" enterkeyhint="next"${c.cap ? ` autocapitalize="${c.cap}"` : ""} ${c.type === "tel" ? 'inputmode="tel"' : ""}${c.liste ? ` role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${pfx}-${c.id}-liste"` : ""} required aria-describedby="${pfx}-${c.id}-aide ${pfx}-${c.id}-err">${c.liste ? `
             <div class="villes" id="${pfx}-${c.id}-liste" role="listbox" aria-label="Villes et quartiers" hidden></div>` : ""}`}
        <p class="field-help" id="${pfx}-${c.id}-aide"><span data-aide-txt>${c.aide || ""}</span>${c.pays ? ` <button type="button" class="lien-pays" data-autre-pays>Numéro étranger ?</button>` : ""}</p>
        <p class="field-error" id="${pfx}-${c.id}-err" role="alert"></p>
      </div>`).join("");
  }

  /* ---------- Liste des villes (facultative) ----------
     Pendant que le client écrit sa ville, on lui propose les noms
     exacts de Sendit (villes.js), quartiers de Casablanca compris.
     S'il en choisit un, ce nom part dans « Ville ». Sinon, ce qu'il a
     écrit part tel quel : la liste ne bloque jamais la commande.
     villes.js ne se charge qu'au premier champ touché.             */

  const GRANDES_VILLES = ["Casablanca", "Rabat", "Marrakech", "Tanger", "Agadir", "Fes", "Meknes",
    "Sale", "Temara", "Kenitra", "Mohammedia", "Tetouan", "Oujda", "El jadida", "Nador", "Beni Mellal", "Safi"];
  const CASA_AR = "الدار البيضاء";
  /* « Autres quartiers » n'est pas proposé : en laissant « Casablanca »,
     la feuille de commandes cherche encore le quartier dans l'adresse. */
  const CASA_AUTRES = "Casablanca - Autres quartiers";

  /* Même texte sans accents, majuscules ni variantes d'écriture arabe. */
  const normVille = (s) => String(s || "").toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f\u064B-\u0655\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[ݣگڭک]/g, "ك")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ").trim();
  /* Mots utiles : les articles (el, al, ال) ne comptent pas. */
  const motsVille = (s) => {
    const m = normVille(s).split(" ").filter(Boolean).map((x) => x.replace(/^ال(?=..)/, ""));
    const utiles = m.filter((x) => !/^(el|al|l|la|le|les|de|du|ال?)$/.test(x));
    return utiles.length ? utiles : m;
  };
  /* Le son d'un mot : « Larrache », « Laarache » et « l3arach » se ressemblent. */
  const sonVille = (m) => m.replace(/sh|ch/g, "x").replace(/ck|[cq]/g, "k").replace(/ph/g, "f")
    .replace(/[aeiouywh0-9]/g, "").replace(/(.)\1+/g, "$1");

  let villes = null, villesDemandees = false;
  const chargerVilles = (pret) => {
    if (villes) { pret(); return; }
    document.addEventListener("villes:pretes", pret, { once: true });
    if (villesDemandees) return;
    villesDemandees = true;
    const s = document.createElement("script");
    const v = (document.querySelector('script[src*="site.js"]') || { src: "" }).src.split("?")[1];
    s.src = "villes.js" + (v ? "?" + v : "");
    s.onload = () => {
      if (!Array.isArray(window.MC_VILLES)) return;
      villes = window.MC_VILLES.filter((x) => x[0] !== CASA_AUTRES).map((x) => ({
        nom: x[0], ar: x[1] || "", casa: x[0].indexOf("Casablanca - ") === 0,
        mots: motsVille(x[0]).concat(motsVille(x[1]))
      }));
      villes.push({ nom: "Casablanca", ar: CASA_AR, casa: false, tout: true, mots: ["casablanca", "casa", "kaza"].concat(motsVille(CASA_AR), ["كازا"]) });
      villes.forEach((x) => { x.sons = x.mots.map(sonVille); });
      document.dispatchEvent(new Event("villes:pretes"));
    };
    /* liste introuvable : le champ reste un champ normal */
    s.onerror = () => { villesDemandees = false; };
    document.head.appendChild(s);
  };

  /* Le client a écrit « Casa », « Casablanca », « الدار البيضاء »... :
     renvoie ce qui suit ("" si rien), ou null si ce n'est pas Casablanca. */
  const suiteCasa = (s) => {
    const m = /^(casablanca|casa blanca|casa|kaza|dar (?:el |al )?b[ae]i?da|dar lbida|الدار البيضاء|دار البيضاء|كازا(?: ?بلانكا)?)(?: (.*))?$/.exec(normVille(s));
    return m ? (m[2] || "") : null;
  };

  const chercherVilles = (saisi) => {
    const parNom = (a, b) => a.nom.localeCompare(b.nom, "fr");
    const casa = suiteCasa(saisi);
    let pool = villes, texte = saisi;
    if (casa !== null) {
      pool = villes.filter((x) => x.casa);
      if (!casa) return { casa: true, liste: pool.sort(parNom) };
      texte = casa;
    }
    const q = motsVille(texte);
    if (!q.length) {
      const g = GRANDES_VILLES.map((n) => villes.find((x) => x.nom === n)).filter(Boolean);
      return { liste: g.concat(villes.filter((x) => g.indexOf(x) < 0 && !x.casa).sort(parNom)) };
    }
    const trouves = [];
    pool.forEach((x) => {
      let score = 0;
      const ok = q.every((m) => {
        let mieux = 0;
        x.mots.forEach((w, i) => {
          let n = w === m ? 4 : w.indexOf(m) === 0 ? 3 : 0;
          const son = !n && m.length > 2 ? sonVille(m) : "";
          if (son.length > 1 && x.sons[i] === son) n = 2;
          else if (son.length > 2 && x.sons[i].indexOf(son) === 0) n = 1;
          mieux = Math.max(mieux, n);
        });
        score += mieux;
        return mieux > 0;
      });
      if (!ok) return;
      if (GRANDES_VILLES.indexOf(x.nom) >= 0) score += 2;
      trouves.push({ x, score: score / q.length });
    });
    const max = Math.max(0, ...trouves.map((t) => t.score));
    /* une vraie correspondance écarte les ressemblances de son */
    const garde = max >= 3 ? trouves.filter((t) => t.score >= 3) : trouves;
    return { casa: casa !== null, liste: garde.sort((a, b) => b.score - a.score || parNom(a.x, b.x)).map((t) => t.x) };
  };

  function initListeVille(form, pfx) {
    const champ = form.elements.ville;
    const boite = form.querySelector(`#${pfx}-ville-liste`);
    const aide = form.querySelector(`#${pfx}-ville-aide [data-aide-txt]`);
    const arabe = document.documentElement.lang === "ar";
    let options = [], actif = -1;

    const fermer = () => {
      boite.hidden = true; actif = -1;
      champ.setAttribute("aria-expanded", "false");
      champ.removeAttribute("aria-activedescendant");
    };
    const titre = (t) => `<p class="villes-titre" role="presentation">${t}</p>`;
    /* sous le titre « Votre quartier à Casablanca », le nom du quartier
       suffit ; ailleurs, « Casablanca - Maarif » en entier */
    const ligne = (court) => (x, i) => {
      const nom = court ? x.nom.replace("Casablanca - ", "") : x.nom;
      const ar = court ? x.ar.replace(/^الدار البيضاء - /, "") : x.ar;
      const grand = arabe && ar ? ar : nom, petit = arabe && ar ? nom : ar;
      return `<button type="button" role="option" tabindex="-1" aria-selected="false" id="${pfx}-v${i}" data-v="${i}"><span dir="auto">${esc(grand)}</span>${petit ? `<small dir="auto">${esc(petit)}</small>` : ""}</button>`;
    };
    const dessiner = () => {
      if (!villes || document.activeElement !== champ) return;
      const r = chercherVilles(champ.value.trim());
      const autre = r.casa ? `<button type="button" role="option" tabindex="-1" aria-selected="false" id="${pfx}-vx" data-v="x">Mon quartier n'est pas dans la liste</button>` : "";
      options = r.liste;
      if (!options.length && !r.casa) { fermer(); return; }
      boite.innerHTML =
        titre(r.casa ? "Votre quartier à Casablanca (facultatif)" : "Choisissez, ou écrivez votre ville") +
        `<div data-pas-de-traduction>${options.map(ligne(r.casa)).join("")}</div>` + autre;
      boite.scrollTop = 0; boite.hidden = false; actif = -1;
      champ.setAttribute("aria-expanded", "true");
      champ.removeAttribute("aria-activedescendant");
    };
    /* sur téléphone, le champ monte en haut pour laisser voir la liste
       au-dessus du clavier */
    const monter = () => {
      if (window.innerWidth <= 820) setTimeout(() => {
        if (document.activeElement === champ && !boite.hidden) champ.closest(".field").scrollIntoView({ block: "start" });
      }, 300);
    };
    const majAide = () => {
      aide.textContent = suiteCasa(champ.value) === "" ? "Pensez à écrire votre quartier dans l'adresse." : "";
    };
    const choisir = (v) => {
      const x = v === "x" ? { nom: "Casablanca" } : options[Number(v)];
      if (!x) return;
      champ.value = x.nom;
      champ.removeAttribute("aria-invalid");
      form.querySelector(`#${pfx}-ville-err`).textContent = "";
      majAide();
      if (x.tout) { champ.focus({ preventScroll: true }); dessiner(); return; }  /* Casablanca : on propose ses quartiers */
      fermer();
      form.elements.adresse.focus();
    };

    form.addEventListener("focusin", (e) => {
      chargerVilles(dessiner);
      if (e.target === champ) { dessiner(); monter(); }
      else if (!boite.contains(e.target)) fermerApres();
    });
    /* toucher ailleurs ferme la liste ; la faire défiler ne la ferme pas.
       On attend la fin du toucher : fermer pendant le geste remonte la page,
       et le doigt posé sur « Adresse » tombe à côté. */
    let ailleurs = false, attente = 0;
    const fermerApres = () => {
      if (ailleurs) return;               /* le doigt est encore posé */
      clearTimeout(attente);
      attente = setTimeout(() => { if (document.activeElement !== champ) fermer(); }, 150);
    };
    document.addEventListener("pointerdown", (e) => {
      ailleurs = !boite.hidden && !boite.contains(e.target) && e.target !== champ;
    });
    ["pointerup", "pointercancel"].forEach((t) => document.addEventListener(t, () => {
      if (!ailleurs) return;
      ailleurs = false;
      clearTimeout(attente);
      attente = setTimeout(fermer, 150);
    }));
    champ.addEventListener("click", () => { if (boite.hidden) dessiner(); });
    champ.addEventListener("input", () => { majAide(); dessiner(); });
    /* le curseur reste dans le champ : le clavier du téléphone ne se
       referme pas quand on touche la liste */
    boite.addEventListener("mousedown", (e) => e.preventDefault());
    boite.addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]");
      if (b) choisir(b.getAttribute("data-v"));
    });
    champ.addEventListener("keydown", (e) => {
      if (boite.hidden) return;
      const b = boite.querySelectorAll("[data-v]");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (b[actif]) b[actif].setAttribute("aria-selected", "false");
        actif = (actif + (e.key === "ArrowDown" ? 1 : actif < 0 ? 0 : -1) + b.length) % b.length;
        b[actif].setAttribute("aria-selected", "true");
        champ.setAttribute("aria-activedescendant", b[actif].id);
        b[actif].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter" && b[actif]) {
        e.preventDefault(); e.stopPropagation();
        choisir(b[actif].getAttribute("data-v"));
      } else if (e.key === "Escape") {
        e.preventDefault(); e.stopPropagation();
        fermer();
      }
    });
    return { fermer, majAide };
  }

  /* la barre « Commander » reste en bas de l'écran : sans cela, elle peut
     cacher le champ à corriger et le client croit que rien ne se passe */
  const montrerErreur = (champ) => {
    champ.focus({ preventScroll: true });
    champ.scrollIntoView({ block: "center" });
  };

  function creerDialogue() {
    const champs = champsHTML("of");

    const el = html(`
      <dialog class="order-dialog" aria-labelledby="order-title">
        <form class="order-form" novalidate>
          <div class="order-head">
            <h2 id="order-title">Passer commande</h2>
            <button type="button" class="order-close" aria-label="Fermer">${ICON_CLOSE}</button>
          </div>

          <div class="order-summary"></div>

          ${champs}

          <div class="recap" data-recap aria-live="polite" hidden></div>
          <div class="recap" data-cmd data-extras-total aria-live="polite" hidden></div>

          <!-- Le bouton reste collé en bas de la fenêtre : sur téléphone
               le client le voit pendant toute la saisie.             -->
          <div class="order-pied">
            <p class="pied-total" data-pied hidden></p>
            <p class="field-error order-send-error" role="alert"></p>
            <button type="submit" class="btn btn-solid btn-achat order-submit">Commander</button>
            <a class="btn btn-ecrire" data-ecrire target="_blank" rel="noopener" hidden>Écrire sur WhatsApp</a>
          </div>
          <p class="order-fine">Prix final, rien à payer maintenant. Nous vous envoyons un message WhatsApp pour confirmer, puis vous payez au livreur.</p>
          <p class="order-alt" hidden><a data-alt-wa target="_blank" rel="noopener">Commander sur WhatsApp à la place</a></p>

          <!-- Les compléments viennent après « Commander » (demande de Sabah).
               Ce qui est choisi se lit dans le détail, au-dessus du bouton. -->
          <div class="extras" data-extras hidden></div>
        </form>

        <div class="order-done" hidden>
          <div class="order-head">
            <h2 id="order-done-title">Commande envoyée</h2>
            <button type="button" class="order-close" aria-label="Fermer">${ICON_CLOSE}</button>
          </div>
          <div class="order-recap"></div>
          ${suiteCommande("data-open-wa")}
          <p class="order-fine order-fine-tight">Pas maintenant ? Nous vous écrivons depuis le <span class="num-tel" dir="ltr" data-pas-de-traduction>${esc(MC.whatsappAffiche)}</span>.</p>
          <button type="button" class="btn btn-ghost order-close-2">Fermer</button>
        </div>
      </dialog>`);

    document.body.appendChild(el);
    const form = el.querySelector("form");
    const done = el.querySelector(".order-done");
    const resume = el.querySelector(".order-summary");
    const etat = { p: null, couleur: "", panier: false, port: false, choixPort: null, coffret: false, boite: "" };
    const zoneExtras = el.querySelector("[data-extras]");
    const listeVille = initListeVille(form, "of");

    /* Couleur épuisée choisie dans le formulaire : WhatsApp à la place
       de l'envoi, aucune commande ne part.                          */
    const couleurFiche = () => (etat.p && etat.p.couleurs ? etat.p.couleurs.find((x) => x.nom === etat.couleur) : null);
    const enRupture = () => { const c = couleurFiche(); return !!c && !dispo(c); };
    const majRupture = () => {
      const c = couleurFiche();
      const note = resume.querySelector("[data-note-epuise]");
      if (note) note.hidden = !c || dispo(c);
      majBoutonEpuise(el.querySelector(".order-submit"), el.querySelector(".order-pied [data-ecrire]"), etat.p, c);
      zoneExtras.hidden = !zoneExtras.children.length || (!!c && !dispo(c));
    };

    /* ----- Compléments facultatifs, juste au-dessus du bouton ----- */
    const extras = () => {
      const liste = [];
      if (etat.port && etat.choixPort) {
        const { p, c } = etat.choixPort;
        liste.push({ ref: refProduit(p), nom: p.nom, couleur: c.nom, prix: p.prixAvecMontre });
      }
      if (etat.coffret) {
        const b = boiteDe(etat.boite);
        liste.push({ ref: refProduit(b), nom: b.nom, couleur: b.couleur || "", prix: b.prixAvecMontre });
      }
      return liste;
    };
    const totalFiche = (qte) => prixTotal(etat.p, qte) + sommeExtras(extras());

    const photo = (src) => `<img ${attrsPhoto(src, "64px")} width="60" height="80" loading="lazy" decoding="async" alt="">`;

    /* Petite photo du formulaire : la toucher ouvre toutes les photos. */
    const poserVignette = (cadre, photos, nom) => {
      cadre.hidden = !photos.length;
      const cle = photos.join("|");
      if (cadre.dataset.photos === cle) return;
      cadre.dataset.photos = cle;
      cadre.innerHTML = photos.length ? `
        <button type="button" class="voir-photos" aria-label="${esc(nom)}">${photo(photos[0])}<span aria-hidden="true">${photos.length > 1 ? "1/" + photos.length : "+"}</span></button>` : "";
      const b = cadre.querySelector("button");
      if (b) b.addEventListener("click", (e) => {
        e.preventDefault(); /* ne coche pas la case autour */
        ouvrirPhotos(photos, nom, b);
      });
    };

    /* Les articles de la commande en cours. Une couleur pas encore
       choisie reste dans la liste, avec son prix.                   */
    const lignesFiche = (qte) => {
      const c = (etat.p.couleurs || []).find((x) => x.nom === etat.couleur);
      const lignes = [{ nom: nomClient(etat.p), couleur: etat.couleur, choix: true, qte, montant: prixTotal(etat.p, qte),
        photo: c ? c.vignette || c.photos[0] : etat.p.couverture }];
      if (etat.port) {
        const coul = etat.choixPort ? etat.choixPort.c.nom : "", w = visibles("portefeuille")[0];
        lignes.push({ cle: "port", nom: w.nom, couleur: coul, choix: true, qte: 1, montant: w.prixAvecMontre, photo: vuesAjout("port", coul)[0] });
      }
      if (etat.coffret) {
        const b = boiteDe(etat.boite);
        lignes.push({ cle: "coffret", nom: b.nom, couleur: b.couleur, qte: 1, montant: b.prixAvecMontre, photo: vuesAjout("coffret", etat.boite)[0] });
      }
      return lignes;
    };
    const commandeHTML = (lignes, total) => `
      <p class="recap-titre">Votre commande</p>
      <ul>${lignes.map((l) => `
        <li class="cmd-ligne">${photo(l.photo)}
          <div><strong>${esc(l.nom)}</strong>
            ${l.choix ? `<span class="cmd-info">Couleur : <b${l.couleur ? "" : ' class="a-choisir"'}>${esc(l.couleur || "à choisir")}</b></span>` : l.couleur ? `<span class="cmd-info">Modèle : <b>${esc(l.couleur)}</b></span>` : ""}
            <span class="cmd-info">Quantité : <b>${l.qte}</b></span></div>
          <div class="cmd-prix"><span class="recap-prix">${prix(l.montant)}</span>
            ${l.cle ? `<button type="button" class="recap-sup" data-oter="${l.cle}" aria-label="${l.cle === "port" ? "Retirer le portefeuille" : "Retirer le coffret cadeau"}"><span>Retirer</span></button>` : ""}</div></li>`).join("")}
        <li><span class="recap-nom">Livraison</span><span class="recap-prix">Gratuite</span></li>
      </ul>
      <p class="recap-total"><span>Total</span> <strong>${prix(total)}</strong></p>`;
    form.addEventListener("click", (e) => {
      const b = e.target.closest("[data-oter]");
      if (!b) return;
      etat[b.dataset.oter] = false;
      majExtras();
    });

    /* Un pack : tous ses articles d'abord, avec leur photo et leur couleur,
       puis le prix, puis les coordonnées (demande de Sabah). Rien n'est
       facultatif ici, la liste des compléments ne s'affiche donc pas.   */
    const choixDe = (id, nom, couleurs, choisie, attrs) => `
      <div class="oc-choix">
        <label for="${id}">${nom}</label>
        <div class="oc-select">
          <i class="coul-rond" data-rond></i>
          <select id="${id}" ${attrs}>
            <option value="">Choisir la couleur</option>
            ${couleurs.map((c) => `<option value="${esc(c.nom)}"${c.nom === choisie ? " selected" : ""}>${esc(c.nom)}${dispo(c) ? "" : " (épuisé)"}</option>`).join("")}
          </select>
        </div>
        <p class="field-error" id="${id}-err" role="alert"></p>
      </div>`;
    const dessinerPack = () => {
      const { p, pack } = etat;
      const w = etat.port && visibles("portefeuille")[0], b = etat.coffret && boiteDe(etat.boite);
      resume.innerHTML = `
        <p class="order-product"><strong>${esc(pack.nom)}</strong></p>
        <div class="oc-coul" data-art="montre"><div data-vue></div>${choixDe("of-coul", `Montre ${esc(nomClient(p))}`, p.couleurs, etat.couleur, 'name="coul" required')}</div>
        <p class="note-epuise" data-note-epuise role="status" hidden>Cette couleur est épuisée. Écrivez-nous, ou choisissez une autre couleur.</p>
        ${w ? `<div class="oc-coul" data-art="port"><div data-vue></div>${choixDe("of-port", esc(w.nom), w.couleurs.filter(dispo), "", "required")}</div>` : ""}
        ${b ? `<div class="oc-coul" data-art="coffret"><div data-vue></div><div class="oc-choix">${boites().length > 1 ? `<label for="of-boite">${esc(b.nom)}</label>
          <div class="oc-select sans-rond"><select id="of-boite">${boites().map((x) => `<option value="${esc(x.couleur)}"${x === b ? " selected" : ""}>${esc(x.couleur || x.nom)}</option>`).join("")}</select></div>` : `<strong>${esc(b.nom)}</strong>`}${b.couleur && boites().length < 2 ? `<span class="cmd-info">Modèle : <b>${esc(b.couleur)}</b></span>` : ""}</div></div>` : ""}
        <input type="hidden" name="qte" value="1">
        <div class="pack-prix"><span>Prix du pack</span><span><s>${prix(pack.separe)}</s> <strong>${prix(pack.prix)}</strong></span></div>
        <p class="pack-eco">Vous économisez ${prix(pack.separe - pack.prix)}</p>
        <p class="order-note">Livraison gratuite. Paiement à la livraison.</p>
        <p class="recap-titre pack-suite">Vos coordonnées</p>`;
      const propre = (sel) => {
        sel.removeAttribute("aria-invalid");
        sel.closest(".oc-coul").classList.remove("is-erreur");
        resume.querySelector(`#${sel.id}-err`).textContent = "";
      };
      const selM = resume.querySelector("#of-coul"), selP = resume.querySelector("#of-port");
      selM.addEventListener("change", () => {
        etat.couleur = selM.value;
        propre(selM);
        majRupture();
        accorder();
        majExtras();
        if (etat.surCouleur && selM.value) etat.surCouleur(selM.value);
      });
      if (selP) selP.addEventListener("change", () => {
        const c = w.couleurs.find((x) => x.nom === selP.value);
        etat.choixPort = c ? { p: w, c: c } : null;
        etat.portAuto = false;
        majExtras();
      });
      const selB = resume.querySelector("#of-boite");
      if (selB) selB.addEventListener("change", () => { etat.boite = selB.value; majExtras(); });
      majExtras();
    };
    const majPack = () => {
      const { p, pack } = etat;
      const poser = (art, c, vues, nom) => {
        const bloc = resume.querySelector(`[data-art="${art}"]`);
        if (!bloc) return;
        poserVignette(bloc.querySelector("[data-vue]"), vues, nom);
        const rond = bloc.querySelector("[data-rond]");
        if (rond) rond.setAttribute("style", c ? style(c) : "");
      };
      const c = p.couleurs.find((x) => x.nom === etat.couleur), port = etat.choixPort && etat.choixPort.c;
      poser("montre", c, c ? c.photos : [p.couverture || p.couleurs[0].photos[0]], "Photos de la montre");
      if (etat.port) poser("port", port, vuesAjout("port", port ? port.nom : ""), "Photos du portefeuille");
      if (etat.coffret) poser("coffret", null, vuesAjout("coffret", etat.boite), "Photos du coffret cadeau");
      const selP = resume.querySelector("#of-port");
      if (selP) {
        selP.value = port ? port.nom : "";
        if (port) {
          selP.removeAttribute("aria-invalid");
          selP.closest(".oc-coul").classList.remove("is-erreur");
          resume.querySelector("#of-port-err").textContent = "";
        }
      }
      const pied = form.querySelector("[data-pied]");
      pied.hidden = false;
      pied.innerHTML = `<span>${esc(pack.nom)}</span> <strong>${prix(pack.prix)}</strong>`;
    };

    const majExtras = () => {
      const coulPort = etat.port && etat.choixPort ? etat.choixPort.c.nom : "";
      ["port", "coffret"].forEach((cle) => {
        const cadre = zoneExtras.querySelector(`[data-photo-${cle}]`);
        if (cadre) poserVignette(cadre, vuesAjout(cle, cle === "port" ? coulPort : etat.boite), cle === "port" ? "Photos du portefeuille" : "Photos du coffret cadeau");
      });
      zoneExtras.querySelectorAll("[data-ex]").forEach((x) => { x.checked = etat[x.dataset.ex]; });
      marquerBoite(zoneExtras, etat.coffret, etat.boite);
      const choix = zoneExtras.querySelector('[data-ex-choix="port"]');
      if (choix) {
        choix.hidden = !etat.port;
        zoneExtras.querySelector("[data-ex-note]").hidden = !etat.port;
        poserPhrase(choix.querySelector("[data-phrase]"), etat.p, etat.couleur, coulPort);
        choix.querySelectorAll("[data-port]").forEach((b) =>
          b.setAttribute("aria-pressed", String(!!etat.choixPort && b.dataset.port === etat.choixPort.c.nom)));
        const toutes = choix.querySelector("[data-toutes]");
        if (toutes) toutes.setAttribute("aria-pressed", String(!etat.choixPort));
      }
      if (etat.ajouts) {
        etat.ajouts.port = etat.port; etat.ajouts.coffret = etat.coffret;
        etat.ajouts.boite = etat.boite;
        etat.ajouts.coul = etat.choixPort ? etat.choixPort.c.nom : "";
        etat.ajouts.auto = etat.portAuto;
        etat.ajouts.maj();
      }
      if (etat.pack) { if (resume.querySelector("[data-art]")) majPack(); return; }
      if (!form.elements.qte) return; /* formulaire pas encore dessiné */
      const qte = Number(form.elements.qte.value) || 1;
      const total = resume.querySelector("[data-total]");
      /* en haut, le prix de l'article ; ses ajouts sont détaillés en bas avec le total */
      if (total) total.textContent = prix(prixTotal(etat.p, qte));
      if (!zoneExtras.children.length) return;
      const lignes = lignesFiche(qte);
      const montre = lignes.length < 2; /* rien d'ajouté : le formulaire reste celui d'une montre seule */
      const montant = lignes.reduce((t, l) => t + l.montant, 0);
      form.classList.toggle("avec-ajouts", !montre);
      form.querySelectorAll("[data-cmd]").forEach((bloc) => {
        bloc.hidden = montre || enRupture();
        bloc.innerHTML = montre ? "" : commandeHTML(lignes, montant);
      });
      const pied = form.querySelector("[data-pied]");
      pied.hidden = montre;
      pied.innerHTML = montre ? "" : `<span>${etat.port ? (etat.coffret ? "Montre + portefeuille + coffret" : "Montre + portefeuille") : "Montre + coffret"}</span> <strong>${prix(montant)}</strong>`;
    };

    /* La couleur du portefeuille suit la montre tant que le client ne
       l'a pas choisie, ou retirée, lui-même.                        */
    const accorder = () => {
      if (!etat.port || !etat.portAuto) return;
      const c = accordPort(etat.p, etat.couleur);
      etat.choixPort = c ? { p: visibles("portefeuille")[0], c: c } : null;
    };

    const dessinerExtras = () => {
      etat.port = false; etat.choixPort = null; etat.portAuto = true; etat.coffret = false; etat.boite = "";
      zoneExtras.innerHTML = "";
      form.classList.remove("avec-ajouts");
      form.querySelectorAll("[data-cmd], [data-pied]").forEach((x) => { x.hidden = true; x.innerHTML = ""; });
      if (etat.panier || !avecAjouts(etat.p)) return;
      const port = visibles("portefeuille").find((p) => p.prixAvecMontre && p.couleurs.some(dispo));
      const coffret = boites()[0];
      if (!port && !coffret) return;
      /* ce qui a déjà été ajouté sur la page de la montre */
      const a = etat.ajouts;
      if (a) {
        etat.port = !!port && a.port; etat.coffret = !!coffret && a.coffret; etat.boite = a.boite || ""; etat.portAuto = a.auto;
        const c = port && port.couleurs.find((x) => x.nom === a.coul && dispo(x));
        if (etat.port && c) etat.choixPort = { p: port, c: c };
      }
      if (etat.pack) { accorder(); return; } /* tout est montré en haut */
      const option = (cle, p) => `
        <label class="extra"><input type="checkbox" data-ex="${cle}"><span data-photo-${cle}></span>
          <span><strong>${esc(p.nom)}</strong><em class="est-ajouter">Ajouter</em><em class="est-ajoute">Ajouté</em></span><span class="extra-prix"><b>+${prix(p.prixAvecMontre)}</b><button type="button" class="ajout-oter" data-oter="${cle}" aria-label="${cle === "port" ? "Retirer le portefeuille" : "Retirer le coffret cadeau"}"><span>Retirer</span></button></span></label>`;
      /* pas de « name » : ces cases ne comptent pas comme des champs du formulaire */
      zoneExtras.innerHTML = `
        <h3>Complétez votre commande <small>facultatif</small></h3>
        ${port ? `${option("port", port)}
        <div class="extra-choix" data-ex-choix="port" role="group" aria-label="Couleur du portefeuille" hidden>
          <p class="choix-phrase" data-phrase aria-live="polite"></p>
          ${btnToutes(port)}${port.couleurs.map((c) => `<button type="button" data-port="${esc(c.nom)}" aria-pressed="false"${dispo(c) ? "" : " disabled"}><i style="${style(c)}"></i><span>${esc(c.nom)}</span>${dispo(c) ? "" : "<em>épuisé</em>"}</button>`).join("")}
        </div>
        <p class="field-error" data-ex-err="port" role="alert"></p>
        <p class="extra-note" data-ex-note hidden>${esc(port.note)}</p>` : ""}
        ${coffret ? option("coffret", coffret) + btnsBoites() : ""}`;
      zoneExtras.querySelectorAll("[data-boite]").forEach((b) => b.addEventListener("click", () => {
        etat.boite = b.dataset.boite; etat.coffret = true; /* toucher un modèle l'ajoute */
        majExtras();
      }));
      zoneExtras.querySelectorAll("[data-ex]").forEach((x) => x.addEventListener("change", () => {
        etat[x.dataset.ex] = x.checked;
        const err = zoneExtras.querySelector(`[data-ex-err="${x.dataset.ex}"]`);
        if (err) err.textContent = "";
        accorder();
        majExtras();
      }));
      zoneExtras.querySelectorAll("[data-port], [data-toutes]").forEach((b) => b.addEventListener("click", () => {
        const c = port.couleurs.find((x) => x.nom === b.dataset.port);
        const retire = !c || (port.couleurs.length > 1 && etat.choixPort && etat.choixPort.c === c);
        etat.choixPort = retire ? null : { p: port, c: c };
        etat.portAuto = false;
        zoneExtras.querySelector('[data-ex-err="port"]').textContent = "";
        majExtras();
      }));
      accorder();
      majExtras();
    };

    const dessiner = () => {
      /* mode panier : on récapitule les lignes, la quantité se règle
         dans le panier lui-même, pas ici. */
      if (etat.panier) {
        const k = Panier.calcul();
        resume.innerHTML =
          '<ul class="order-panier">' +
          Panier.lignes.map(function (l) {
            return '<li><span>' + esc(l.nom) + (l.couleur ? " · " + esc(l.couleur) : "") +
              ' <b>&times;' + l.qte + '</b></span><span>' + prix(l.prix * l.qte) + "</span></li>";
          }).join("") +
          "</ul>" +
          (k.remise > 0
            ? '<p class="order-eco">Offre lot : <s>' + prix(k.sousTotal) + "</s> " + prix(k.total) +
              ", vous économisez " + prix(k.remise) + ".</p>"
            : "") +
          '<div class="order-line order-line-tot"><span>Total</span><strong>' + prix(k.total) + "</strong></div>" +
          '<p class="order-note">Livraison gratuite. Paiement à la livraison.</p>';
        return;
      }

      if (etat.pack) { dessinerPack(); return; }

      const { p, couleur } = etat;
      /* La couleur se choisit (ou se vérifie) ici, dans le formulaire :
         si le client n'a touché à aucune couleur, rien n'est choisi
         à sa place.                                                  */
      /* Couleur et quantité sur UNE ligne, le total juste dessous :
         le formulaire tient en moins de hauteur sur téléphone.     */
      /* Couleur : une liste déroulante, avec à côté la photo de la
         couleur choisie et son rond de couleur (demande de Sabah).
         La photo change à chaque choix.                              */
      const cDe = (nom) => p.couleurs.find((c) => c.nom === nom);
      const choixCouleur = p.couleurs && p.couleurs.length > 1
        ? `<div class="oc-coul">
             <div class="oc-photo" data-coul-photo>${cDe(couleur) ? `<img ${attrsPhoto(cDe(couleur).vignette || cDe(couleur).photos[0], "96px")} width="160" height="160" decoding="async" alt="${esc(p.nom)} ${esc(couleur)}">` : (p.couverture ? `<img ${attrsPhoto(p.couverture, "96px")} width="150" height="200" decoding="async" alt="">` : "<span>?</span>")}</div>
             <div class="oc-choix">
               <label for="of-coul">Couleur</label>
               <div class="oc-select">
                 <i class="coul-rond" data-coul-rond${cDe(couleur) ? ` style="${style(cDe(couleur))}"` : ""}></i>
                 <select id="of-coul" name="coul" required>
                   <option value=""${couleur ? "" : " selected"}>Choisir</option>
                   ${p.couleurs.map((c) => `<option value="${esc(c.nom)}"${c.nom === couleur ? " selected" : ""}>${esc(c.nom)}${dispo(c) ? "" : " (épuisé)"}</option>`).join("")}
                 </select>
               </div>
             </div>
           </div>`
        : "";
      resume.innerHTML = `
        <p class="order-product"><strong>${esc(p.nom)}</strong>${couleur && !choixCouleur ? `<span>${esc(couleur)}</span>` : ""}</p>
        ${choixCouleur}
        ${choixCouleur ? '<p class="field-error" id="of-coul-err" role="alert"></p>' : ""}
        <p class="note-epuise" data-note-epuise role="status" hidden>Cette couleur est épuisée. Écrivez-nous, ou choisissez une autre couleur.</p>
        <div class="order-choix sans-coul"${p.qteMax === 1 ? " hidden" : ""}>
          <div class="oc-qte">
            <label for="of-qte">Quantité</label>
            <select id="of-qte" name="qte">${[1, 2, 3, 4, 5].slice(0, p.qteMax || 5).map((n) => `<option value="${n}">${n}</option>`).join("")}</select>
          </div>
        </div>
        ${p.note ? `<p class="extra-note">${esc(p.note)}</p>` : ""}
        ${offreLot(p) ? `<p data-offre hidden style="margin:6px 0 0;font-weight:600"></p>` : ""}
        <div class="order-line-tot order-tot-fiche">
          <span>Livraison gratuite. Paiement à la livraison.</span>
          <strong data-total>${prix(p.prix)}</strong>
        </div>`;
      /* Portefeuille ou coffret : le prix se lit dans le détail, au-dessus du bouton. */
      resume.querySelector(".order-tot-fiche").hidden = p.type !== "montre";

      const majTotal = (qte) => {
        majExtras();
        const recap = form.querySelector("[data-recap]");
        recap.hidden = p.type === "montre";
        if (!recap.hidden) recap.innerHTML = recapHTML([{ nom: p.nom, couleur: etat.couleur || p.couleur, qte, montant: prixTotal(p, qte) }], prixTotal(p, qte));
        const ligne = resume.querySelector("[data-offre]");
        if (!ligne) return;
        const eco = economie(p, qte);
        ligne.hidden = eco <= 0;
        if (eco > 0) {
          ligne.innerHTML = `Offre lot : <s>${prix(p.prix * qte)}</s> ${prix(prixTotal(p, qte))}, vous économisez ${prix(eco)}.`;
        }
      };

      resume.querySelector("#of-qte").addEventListener("change", (e) => majTotal(Number(e.target.value)));
      const selCoul = resume.querySelector("#of-coul");
      if (selCoul) selCoul.addEventListener("change", () => {
        const nom = selCoul.value;
        const c = cDe(nom);
        etat.couleur = nom;
        const cadre = resume.querySelector("[data-coul-photo]");
        cadre.innerHTML = c ? `<img ${attrsPhoto(c.vignette || c.photos[0], "96px")} width="160" height="160" decoding="async" alt="${esc(p.nom)} ${esc(nom)}">` : (p.couverture ? `<img ${attrsPhoto(p.couverture, "96px")} width="150" height="200" decoding="async" alt="">` : "<span>?</span>");
        const rond = resume.querySelector("[data-coul-rond]");
        rond.setAttribute("style", c ? style(c) : "");
        selCoul.removeAttribute("aria-invalid");
        resume.querySelector(".oc-coul").classList.remove("is-erreur");
        resume.querySelector("#of-coul-err").textContent = "";
        majRupture();
        accorder();
        majTotal(Number(resume.querySelector("#of-qte").value) || 1);
        if (etat.surCouleur) etat.surCouleur(nom);
      });
      majTotal(1);
    };

    /* Lit ce que le client a déjà saisi dans le formulaire du site. */
    const saisie = () => {
      const v = (id) => (form.elements[id] ? form.elements[id].value.trim() : "");
      const pays = form.elements.pays ? form.elements.pays.value : "MA";
      const n = separerNom(v("client"));
      return {
        client: v("client"), prenom: n.prenom, nom: n.nom,
        tel: numeroInternational(pays, v("tel")) || v("tel"),
        ville: v("ville"), adresse: v("adresse"),
        qte: Number(v("qte")) || 1
      };
    };

    /* Message WhatsApp : détaillé si tout est rempli, simple sinon. */
    const lienWa = () => {
      const c = saisie();
      const { p, couleur } = etat;
      if (etat.panier) {
        const k = Panier.calcul();
        const lignes = Panier.lignes.map(function (l) {
          return "• " + nomClientRef(l.ref) + (l.couleur ? " " + T(l.couleur) : "") + " x" + l.qte;
        }).join("\n");
        return lienWhatsApp(
          T("Bonjour MC Watches, je commande :") + "\n" + lignes +
          "\n" + TPL("Total : {total} DH", { total: k.total }) +
          (c.client
            ? "\n\n" + TPL("Nom : {client}", { client: c.client }) +
              "\n" + TPL("Téléphone : {tel}", { tel: c.tel }) +
              "\n" + TPL("Ville : {ville}", { ville: c.ville }) +
              "\n" + TPL("Adresse : {adresse}", { adresse: c.adresse })
            : ""));
      }
      const complet = c.client && c.tel && c.ville && c.adresse;
      return lienWhatsApp(complet ? messageDetaille(p, couleur, c.qte, c, extras()) : messageCommande(p, couleur));
    };

    // Le lien WhatsApp (option « je préfère ») est recalculé juste avant
    // l'ouverture, avec les dernières informations saisies.
    const lienAlt = el.querySelector("[data-alt-wa]");
    ["pointerdown", "focus", "click"].forEach((ev) =>
      lienAlt.addEventListener(ev, () => { lienAlt.href = lienWa(); })
    );

    const boutonEnvoi = form.querySelector(".order-submit");
    const erreurEnvoi = form.querySelector(".order-send-error");

    /* Envoie la commande au formulaire Google, sans quitter le site.
       (mode no-cors : Google ne renvoie pas de réponse lisible, on sait
       seulement si l'envoi a pu partir.)                              */
    const envoyerCommande = (c) => {
      /* En mode test (?notrack=1) la commande n'est envoyée nulle part :
         ni au formulaire Google, ni au pixel. Vous pouvez essayer tout le
         parcours sans salir votre feuille de commandes.                 */
      if (modeTest) return Promise.resolve();

      const f = MC.formulaire;
      const { p, couleur } = etat;

      /* Un panier tient dans les mêmes champs : la référence porte le
         détail lisible, le prix porte le total, la quantité le nombre
         d'articles. Rien à changer dans le formulaire Google.        */
      let ref, coul, montant, nb;
      if (etat.panier) {
        const k = Panier.calcul();
        ref = Panier.resume(); coul = Panier.couleurs();
        montant = k.total; nb = Panier.nbArticles();
      } else {
        ref = p.reference; coul = couleur || p.couleur || "";
        montant = prixTotal(p, c.qte); nb = c.qte;
        const plus = extras();
        if (plus.length) {
          const l = lignesCommande(p, couleur, c.qte, plus);
          ref = l.map((x) => x.ref + (x.couleur ? " " + x.couleur : "") + " x" + x.qte).join(" | ");
          montant = totalFiche(c.qte);
          nb = l.reduce((s, x) => s + x.qte, 0);
          coul = l.map((x) => x.couleur).filter(Boolean).join(", ");
        }
      }

      const corps = new URLSearchParams();
      [
        [f.reference, ref],
        [f.couleur, coul],
        [f.prix, montant],
        [f.prenom, c.prenom],
        [f.nom, c.nom],
        [f.telephone, c.tel],
        [f.ville, c.ville],
        [f.adresse, c.adresse],
        [f.quantite, nb]
      ].forEach(([id, v]) => { if (id && String(v).trim() !== "") corps.append(id, String(v).trim()); });
      corps.append("fvv", "1");
      corps.append("pageHistory", "0");

      const ctrl = typeof AbortController === "function" ? new AbortController() : null;
      const minuteur = setTimeout(() => ctrl && ctrl.abort(), 15000);
      return fetch(f.base.replace(/\/viewform.*$/, "/formResponse"), {
        method: "POST",
        mode: "no-cors",
        body: corps,
        signal: ctrl ? ctrl.signal : undefined
      }).finally(() => clearTimeout(minuteur));
    };

    /* Abandon : la fenêtre se ferme (ou le client quitte l'appli)
       sans avoir envoyé. On note ce qui était rempli et le dernier
       champ touché, pour voir où les clients s'arrêtent.
       Une seule fois par ouverture.                                */
    const noterAbandon = (comment) => {
      if (etat.envoye || etat.abandonNote || !el.open) return;
      etat.abandonNote = true;
      const noms = ["coul", "client", "tel", "ville", "adresse"].filter((n) => form.elements[n]);
      const plein = (n) => form.elements[n].value.trim() !== "";
      pixelPerso("FormulaireAbandon", {
        rempli: noms.filter(plein).join(",") || "rien",
        vide: noms.filter((n) => !plein(n)).join(",") || "rien",
        dernier: etat.dernierChamp || "aucun",
        comment: comment
      });
    };
    const fermer = () => { noterAbandon("ferme"); el.close(); };
    el.querySelectorAll(".order-close, .order-close-2").forEach((b) => b.addEventListener("click", fermer));
    el.addEventListener("click", (e) => { if (e.target === el) fermer(); });
    el.addEventListener("cancel", () => noterAbandon("retour"));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") noterAbandon("quitte");
    });

    /* Chaque champ rempli, une fois par ouverture : l'étape où les
       clients s'arrêtent se lit dans le Gestionnaire d'évènements. */
    form.addEventListener("focusout", (e) => {
      const n = e.target && e.target.name;
      if (!n || n === "pays") return;
      etat.dernierChamp = n;
      if (!e.target.value.trim() || etat.champsVus[n]) return;
      etat.champsVus[n] = true;
      pixelPerso("FormulaireChamp", { champ: n });
    });

    /* Touche « Suivant » du clavier : passe au champ suivant au lieu
       d'envoyer le formulaire à moitié rempli.                    */
    form.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
      const liste = [...form.querySelectorAll("input, textarea")].filter((x) => !x.hidden && x.type !== "hidden" && x.type !== "checkbox");
      const i = liste.indexOf(e.target);
      if (i >= 0 && i < liste.length - 1) {
        e.preventDefault();
        liste[i + 1].focus();
      }
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (form.querySelector(".order-submit").hidden) return; /* couleur épuisée */
      const valeurs = {};
      let premier = null;
      CHAMPS.forEach((c) => {
        const champ = form.elements[c.id];
        const v = champ.value.trim();
        valeurs[c.id] = v;
        const pays = form.elements.pays ? form.elements.pays.value : "MA";
        const ok = c.id === "tel" ? telValide(pays, v) : v.length > 1;
        champ.setAttribute("aria-invalid", String(!ok));
        form.querySelector(`#of-${c.id}-err`).textContent = ok ? "" : (c.id === "tel" ? erreurTel(pays) : c.erreur);
        if (!ok && !premier) premier = champ;
      });
      const selC = form.querySelector("#of-coul");
      if (selC && !selC.value) {
        selC.setAttribute("aria-invalid", "true");
        form.querySelector("#of-coul-err").textContent = "Choisissez une couleur.";
        form.querySelector(".oc-coul").classList.add("is-erreur");
        premier = selC;
      }
      if (premier) {
        pixelPerso("FormulaireErreur", {
          champs: [...form.querySelectorAll('[aria-invalid="true"]')].map((x) => x.name).join(",")
        });
        montrerErreur(premier);
        return;
      }
      if (etat.pack && etat.port && !etat.choixPort) {
        const sel = form.querySelector("#of-port");
        sel.setAttribute("aria-invalid", "true");
        form.querySelector("#of-port-err").textContent = "Choisissez une couleur.";
        sel.closest(".oc-coul").classList.add("is-erreur");
        montrerErreur(sel);
        return;
      }
      if (etat.port && !etat.choixPort) {
        zoneExtras.querySelector('[data-ex-err="port"]').textContent = "Choisissez la couleur du portefeuille, ou décochez la case.";
        const b = zoneExtras.querySelector("[data-port]:not([disabled])");
        b.focus();
        b.scrollIntoView({ block: "center" });
        return;
      }

      const c = saisie();
      const plus = etat.panier ? [] : extras();
      valeurs.client = c.client; valeurs.tel = c.tel;
      const recap = done.querySelector(".order-recap");
      if (etat.panier) {
        const k = Panier.calcul();
        recap.innerHTML = '<ul class="order-panier">' + Panier.lignes.map(function (l) {
          return "<li><span>" + esc(T(l.nom)) + (l.couleur ? " · " + esc(T(l.couleur)) : "") + " <b>&times;" + l.qte + "</b></span></li>";
        }).join("") + '</ul><div class="order-line order-line-tot"><span>Total</span><strong>' + prix(k.total) + "</strong></div>";
      } else if (etat.p.type !== "montre") {
        recap.innerHTML = `<div class="recap">${recapHTML([{ nom: etat.p.nom, couleur: etat.couleur || etat.p.couleur, qte: c.qte, montant: prixTotal(etat.p, c.qte) }], totalFiche(c.qte))}</div>`;
      } else if (plus.length) {
        recap.innerHTML = `<div class="recap">${recapHTML([{ nom: nomClient(etat.p), couleur: etat.couleur, qte: c.qte, montant: prixTotal(etat.p, c.qte) }]
          .concat(plus.map((x) => ({ nom: x.nom, couleur: x.couleur, qte: 1, montant: x.prix }))), totalFiche(c.qte))}</div>`;
      } else {
        recap.innerHTML = `<ul class="order-panier"><li><span>${esc(T(etat.p.nom))}${etat.couleur ? " · " + esc(T(etat.couleur)) : ""} <b>&times;${c.qte}</b></span></li>${plus.map((x) => `<li><span>${esc(T(x.nom))}${x.couleur ? " · " + esc(T(x.couleur)) : ""} <b>&times;1</b></span></li>`).join("")}</ul>
          <div class="order-line order-line-tot"><span>Total</span><strong>${prix(totalFiche(c.qte))}</strong></div>`;
      }
      done.querySelector("[data-open-wa]").href = enConfirmation(etat.panier
        ? lienWa()
        : lienWhatsApp(messageDetaille(etat.p, etat.couleur, c.qte, valeurs, plus)));
      erreurEnvoi.textContent = "";
      boutonEnvoi.disabled = true;
      boutonEnvoi.textContent = "Envoi en cours…";

      envoyerCommande(c)
        .then(() => {
          if (etat.panier) {
            const k = Panier.calcul();
            pixel("Purchase", {
              value: k.total,
              currency: "MAD",
              content_type: "product",
              content_ids: Panier.lignes.map(function (l) { return l.ref; }),
              contents: Panier.lignes.map(function (l) { return { id: l.ref, quantity: l.qte }; }),
              num_items: Panier.nbArticles()
            });
            Panier.vider();
          } else {
            pixel("Purchase", {
              value: totalFiche(c.qte),
              currency: "MAD",
              content_type: "product",
              content_ids: lignesCommande(etat.p, "", c.qte, plus).map((x) => x.ref),
              contents: lignesCommande(etat.p, "", c.qte, plus).map((x) => ({ id: x.ref, quantity: x.qte }))
            });
          }
          etat.envoye = true;
          form.hidden = true;
          done.hidden = false;
          if (modeTest && !done.querySelector("[data-test-note]")) {
            var note = document.createElement("p");
            note.setAttribute("data-test-note", "");
            note.textContent = "Mode test : rien n'a été envoyé. Aucune ligne dans vos commandes, aucun évènement chez Meta.";
            note.style.cssText = "background:#1d1d1d;color:#fff;padding:9px 12px;border-radius:4px;font-size:13px";
            done.insertBefore(note, done.children[1] || null);
          }
          el.setAttribute("aria-labelledby", "order-done-title");
          const titreFait = done.querySelector("#order-done-title");
          titreFait.setAttribute("tabindex", "-1");
          titreFait.focus();
          el.scrollTop = 0;
        })
        .catch(() => {
          erreurEnvoi.textContent =
            "L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez, ou commandez sur WhatsApp ci-dessous.";
          lienAlt.href = lienWa();
          /* WhatsApp n'apparaît qu'ici : quand l'envoi a échoué. */
          const alt = lienAlt.closest(".order-alt");
          if (alt) alt.hidden = false;
        })
        .finally(() => {
          boutonEnvoi.disabled = false;
          boutonEnvoi.textContent = "Commander";
        });
    });

    const preparer = () => {
      resume.innerHTML = ""; /* rien ne reste du formulaire précédent */
      el.querySelector("#order-title").textContent = etat.pack ? "Votre pack" : "Passer commande";
      form.classList.toggle("form-pack", !!etat.pack);
      dessinerExtras();
      dessiner();
      majRupture();
      listeVille.fermer(); listeVille.majAide();
      form.hidden = false;
      done.hidden = true;
      const note = done.querySelector("[data-test-note]");
      if (note) note.remove();
      el.setAttribute("aria-labelledby", "order-title");
      form.querySelectorAll(".field-error").forEach((x) => (x.textContent = ""));
      form.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid"));
      erreurEnvoi.textContent = "";
      lienAlt.href = lienWa();
      const altReset = lienAlt.closest(".order-alt");
      if (altReset) altReset.hidden = true;
      form.dataset.commence = "";
      etat.envoye = false;
      etat.abandonNote = false;
      etat.dernierChamp = "";
      etat.champsVus = {};
      el.showModal();
      /* Pas de curseur dans un champ à l'ouverture : sur téléphone le
         clavier cacherait le prix et la couleur. */
      const titre = el.querySelector("#order-title");
      titre.setAttribute("tabindex", "-1");
      titre.focus();
      form.scrollTop = 0;
    };

    return {
      ouvrir(p, couleur, surCouleur, ajouts, pack) {
        etat.ajouts = ajouts || null;
        etat.pack = pack || null;
        etat.panier = false;
        etat.p = p;
        etat.couleur = couleur || "";
        etat.surCouleur = surCouleur || null;
        preparer();
        pixel("InitiateCheckout", {
          value: p.prix,
          currency: "MAD",
          content_type: "product",
          content_ids: [refProduit(p)]
        });
      },
      ouvrirPanier() {
        etat.ajouts = null;
        etat.pack = null;
        etat.panier = true;
        etat.p = null;
        etat.couleur = "";
        preparer();
        const k = Panier.calcul();
        pixel("InitiateCheckout", {
          value: k.total,
          currency: "MAD",
          content_type: "product",
          content_ids: Panier.lignes.map(function (l) { return l.ref; }),
          num_items: Panier.nbArticles()
        });
      },
      supporte: typeof el.showModal === "function"
    };
  }

  /* couleur = "" quand le client n'a choisi aucune couleur : il la
     choisit alors dans le formulaire. surCouleur (facultatif) renvoie
     la couleur choisie dans le formulaire à la page. ajouts
     (facultatif) : portefeuille et coffret déjà ajoutés sur la page.
     pack (facultatif) : le formulaire montre d'abord tout le pack.  */
  function ouvrirCommande(p, couleur, surCouleur, ajouts, pack) {
    if (!dlg) dlg = creerDialogue();
    if (!dlg.supporte) {
      window.open(lienWhatsApp(messageCommande(p, couleur)), "_blank", "noopener");
      return;
    }
    dlg.ouvrir(p, couleur, surCouleur, ajouts, pack);
  }

  /* Pendant la saisie du téléphone : dès que le numéro est bon, on
     l'affiche tel que nous l'utiliserons. Le client voit une faute de
     frappe avant d'envoyer (sinon : injoignable, commande annulée). */
  const numeroLisible = (pays, saisi) => {
    const n = numeroInternational(pays, saisi);
    if (!n) return "";
    if (pays === "MA") return ("0" + n.slice(4)).replace(/(\d{2})(?=\d)/g, "$1 ").trim();
    return n;
  };
  document.addEventListener("input", (e) => {
    const champ = e.target;
    if (!champ || champ.name !== "tel") return;
    const form = champ.form;
    const aide = champ.closest(".field") && champ.closest(".field").querySelector("[data-aide-txt]");
    if (!form || !aide) return;
    const pays = form.elements.pays ? form.elements.pays.value : "MA";
    const lisible = numeroLisible(pays, champ.value);
    aide.textContent = lisible
      ? TPL("Nous vous écrirons sur WhatsApp au {tel}", { tel: lisible })
      : "Exemple : 06 12 34 56 78";
    aide.classList.toggle("tel-ok", !!lisible);
  });

  /* Premier caractère tapé dans un formulaire de commande : une fois
     par ouverture, pour mesurer combien commencent à remplir.       */
  document.addEventListener("input", (e) => {
    const form = e.target && e.target.closest && e.target.closest(".order-form");
    if (!form || form.dataset.commence === "1") return;
    form.dataset.commence = "1";
    pixelPerso("FormulaireCommence", { champ: e.target.name || "" });
  });

  /* Combien confirment d'eux-mêmes, et quelles couleurs épuisées sont
     demandées : à lire dans les évènements personnalisés du pixel.  */
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("[data-open-wa], [data-merci-wa], [data-prevenir]");
    if (!a) return;
    if (a.hasAttribute("data-prevenir")) pixelPerso("CouleurEpuiseeDemandee", { produit: a.dataset.ref, couleur: a.dataset.prevenir });
    else pixelPerso("ConfirmeWhatsApp");
  });

  /* "Numéro étranger ?" : affiche la liste des pays (Maroc par défaut). */
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-autre-pays]");
    if (!b) return;
    const champ = b.closest(".field");
    const sel = champ && champ.querySelector('select[name="pays"]');
    if (sel) { sel.hidden = false; sel.focus(); }
    b.hidden = true;
  });

  /* Petit message sous les boutons après « Ajouter au panier » :
     sans lui, seul le compteur du panier bougeait.                 */
  function confirmerAjout(zone) {
    let m = zone.querySelector(".ajout-ok");
    if (!m) {
      m = html('<p class="ajout-ok" role="status"><span>Ajouté au panier.</span> <a href="panier.html">Voir le panier et commander</a></p>');
      zone.appendChild(m);
    }
    m.classList.remove("ajout-flash");
    void m.offsetWidth;
    m.classList.add("ajout-flash");
  }

  /* ---------- Menu ---------- */

  function initMenu() {
    const bouton = document.querySelector(".menu-toggle");
    const nav = document.getElementById("main-navigation");
    if (!bouton || !nav) return;

    const fermer = () => {
      nav.classList.remove("is-open");
      bouton.setAttribute("aria-expanded", "false");
    };

    bouton.addEventListener("click", (e) => {
      e.stopPropagation();
      const ouvert = nav.classList.toggle("is-open");
      bouton.setAttribute("aria-expanded", String(ouvert));
    });

    nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", fermer));

    document.addEventListener("click", (e) => {
      if (!nav.contains(e.target) && !bouton.contains(e.target)) fermer();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        fermer();
        bouton.focus();
      }
    });
  }

  /* ---------- Galerie de la fiche ----------
     Une vraie piste qu'on fait glisser du doigt (scroll-snap) : la
     photo suivante suit le doigt. Flèches et miniatures sur ordinateur. */

  /* Vidéo de la fiche : l'image et le bouton restent jusqu'à ce que la
     vidéo joue vraiment, et reviennent à la fin. Elle joue dans la page. */
  function initVideo(cadre) {
    if (!cadre) return;
    const video = cadre.querySelector("video");
    const bouton = cadre.querySelector(".video-lire");
    video.muted = true;
    bouton.addEventListener("click", () => {
      cadre.classList.add("is-chargement");
      const essai = video.play();
      if (essai) essai.catch(() => { cadre.classList.remove("is-chargement"); });
    });
    video.addEventListener("playing", () => {
      cadre.classList.remove("is-chargement");
      video.controls = true;
      bouton.hidden = true;
    });
    video.addEventListener("ended", () => {
      video.controls = false;
      bouton.hidden = false;
    });
  }

  /* Vidéos des dossiers wallets/VIDEOS et box/VIDEOS, sous les produits. */
  function initVideosDossiers() {
    document.querySelectorAll("[data-videos]").forEach((zone) => {
      const liste = (window.MC_VIDEOS || {})[zone.dataset.videos] || [];
      zone.hidden = !liste.length || !visibles(zone.dataset.type).length;
      if (zone.hidden) return;
      zone.innerHTML = `
        <h2>En vidéo</h2>
        <div class="videos-liste">${liste.map((v) => `
          <div class="video-cadre" style="aspect-ratio:${Number(v.l)}/${Number(v.h)}">
            <video playsinline webkit-playsinline muted preload="none" src="images/complements/${esc(v.nom)}.mp4"></video>
            <button type="button" class="video-lire" aria-label="Lire la vidéo">
              <img src="images/complements/${esc(v.nom)}.webp" width="${Number(v.l)}" height="${Number(v.h)}" loading="lazy" decoding="async" alt="">
              <span aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>
            </button>
          </div>`).join("")}
        </div>`;
      zone.querySelectorAll(".video-cadre").forEach(initVideo);
    });
  }

  function galerie({ media, photos, alt, onChange, taille = TAILLE.fiche, urgent = true }) {
    const piste = media.querySelector(".piste");
    const compteur = media.querySelector(".count");
    let index = 0;

    const montrer = (i) => {
      index = i;
      compteur.textContent = `${i + 1} / ${piste.children.length}`;
      if (onChange) onChange(i);
    };
    /* Position calculée à l'écran : marche aussi de droite à gauche. */
    const ecart = (el) => el.getBoundingClientRect().left - piste.getBoundingClientRect().left;
    const allerA = (i, direct) => {
      const el = piste.children[i];
      if (!el) return;
      piste.scrollTo({ left: piste.scrollLeft + ecart(el), behavior: direct ? "instant" : "smooth" });
      montrer(i);
    };
    const aller = (d) => {
      const n = piste.children.length;
      if (n) allerA((index + d + n) % n);
    };

    let attente = 0;
    piste.addEventListener("scroll", () => {
      clearTimeout(attente);
      attente = setTimeout(() => {
        let proche = 0, mini = Infinity;
        [...piste.children].forEach((el, i) => {
          const e = Math.abs(ecart(el));
          if (e < mini) { mini = e; proche = i; }
        });
        if (proche !== index) montrer(proche);
      }, 80);
    }, { passive: true });

    media.querySelector(".car-prev").addEventListener("click", () => aller(-1));
    media.querySelector(".car-next").addEventListener("click", () => aller(1));
    piste.addEventListener("keydown", (e) => {
      const rtl = document.documentElement.dir === "rtl" ? -1 : 1;
      if (e.key === "ArrowLeft") { aller(-1 * rtl); e.preventDefault(); }
      if (e.key === "ArrowRight") { aller(rtl); e.preventDefault(); }
    });

    const reset = () => {
      const liste = photos();
      piste.innerHTML = liste.map((src, i) =>
        `<img class="detail-img" ${attrsPhoto(src, taille)} width="1200" height="1600" ${i || !urgent ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async" alt="${esc(alt())} - photo ${i + 1} sur ${liste.length}">`
      ).join("");
      media.classList.toggle("photo-seule", liste.length < 2);
      allerA(0, true);
    };

    return { reset, allerA };
  }

  /* Les photos communes (les coloris ensemble) suivent chaque couleur,
     sauf celle qui dit sansCommunes : elle n'y figure pas.           */
  function communes(p, c) {
    return c && c.sansCommunes ? [] : (p.photosCommunes || []);
  }

  /* ---------- Carte produit (accueil et page produits) ----------
     Une photo, un prix, un bouton. La photo et le nom ouvrent la fiche ;
     les pastilles changent la photo et la couleur envoyée au formulaire. */

  function creerCarte(p) {
    const montre = p.type === "montre"; 
    const teintes = !!p.couleurs;
    const dispos = teintes ? p.couleurs.filter(dispo) : [];
    let c = null; /* rien tant que le client n'a pas touché une pastille */

    const aFiche = montre || p.type !== "boite"; /* a sa propre page */
    const fiche = () => !montre ? lienAccessoire(p, c ? c.nom : p.couleur) : `produit.html?ref=${encodeURIComponent(p.reference)}` +
      (c ? `&couleur=${encodeURIComponent(c.nom)}${dispo(c) ? "" : "&epuise=1"}` : "");
    /* Toutes les couleurs d'abord ; une couleur choisie ne montre que
       ses propres photos.                                            */
    const vues = () => (montre || p.type === "boite" ? []
      : c ? c.photos : teintes ? p.photosToutes : p.photos);
    const glisse = vues().length > 0; /* portefeuille, coffret : toutes les photos se font glisser */
    const photo = () => (c ? c.photos[0] : p.couverture || (teintes ? p.couleurs[0].photos[0] : p.photos[0]));

    const carte = html(`
      <article class="card${p.type === "boite" ? " card-boite" : ""}">
        <${montre ? "a" : "div"} class="card-media" data-lien ${montre ? 'tabindex="-1" aria-hidden="true"' : ""}>
          ${p.meilleureVente ? '<span class="badge-vente">Meilleure vente</span>' : ""}
          ${glisse ? `
          <div class="piste" tabindex="0"></div>
          <button type="button" class="car-btn car-prev" aria-label="Photo précédente">${ICON_PREV}</button>
          <button type="button" class="car-btn car-next" aria-label="Photo suivante">${ICON_NEXT}</button>
          <span class="count" aria-live="polite"></span>`
            : `<img class="card-img" width="900" height="1200" sizes="${TAILLE.carte}" loading="lazy" decoding="async" alt="${esc(p.nom)}">`}
        </${montre ? "a" : "div"}>
        <div class="card-body">
          <h3 class="card-title">${montre ? `<a data-lien>${esc(nomClient(p))}</a>` : aFiche ? `<a data-lien>${esc(p.nom)}</a>` : esc(p.nomCourt || p.nom)}</h3>
          <p class="card-ref">${esc(p.type === "coffret" && p.couleur || p.motcle || (teintes ? p.couleurs.map((x) => T(x.nom)).join(" · ") : "Couvercle transparent"))}</p>
          <p class="card-price">${prix(p.prix)}${prixRaye(p)}</p>
          ${teintes && p.couleurs.length > 1 ? `<div class="swatches" role="group" aria-label="Choisir une couleur"></div>` : ""}
          ${teintes && p.couleurs.some((x) => !dispo(x)) ? `<p class="card-epuise" aria-live="polite" hidden><span data-nom></span> <span>épuisé</span></p>` : ""}
          <button type="button" class="btn btn-solid btn-achat" data-order>Commander</button>
          <a class="btn btn-ecrire" data-ecrire target="_blank" rel="noopener" hidden>Écrire sur WhatsApp</a>
        </div>
      </article>`);

    const img = carte.querySelector(".card-img");
    const car = glisse && galerie({
      media: carte.querySelector(".card-media"), photos: vues, taille: TAILLE.carte, urgent: false,
      alt: () => (c ? `${p.nom}, ${c.nom}` : p.nom)
    });
    /* toucher la photo ouvre la page ; la faire glisser passe à la suivante */
    if (car) carte.querySelector(".piste").addEventListener("click", () => { window.location.href = fiche(); });
    const maj = () => {
      if (car) car.reset(); else poserPhoto(img, photo());
      if (c && img) img.alt = `${p.nom}, ${c.nom}`;
      carte.querySelectorAll("a[data-lien]").forEach((a) => { a.href = fiche(); });
      if (!teintes) return;
      majBoutonEpuise(carte.querySelector("[data-order]"), carte.querySelector("[data-ecrire]"), p, c);
      const note = carte.querySelector(".card-epuise");
      if (!note) return;
      note.hidden = !c || dispo(c);
      note.querySelector("[data-nom]").textContent = c ? T(c.nom) : "";
    };

    const zone = carte.querySelector(".swatches");
    /* les couleurs en stock d'abord ; les épuisées, barrées, se
       choisissent aussi                                             */
    const peutRetirer = p.type === "portefeuille" && !!zone; /* zone : plusieurs couleurs */
    const choisir = (x) => {
      c = peutRetirer && x === c ? null : x;
      zone.querySelectorAll("button").forEach((s) => s.setAttribute("aria-pressed", String((s.dataset.nom || "") === (c ? c.nom : ""))));
      maj();
    };
    if (peutRetirer) {
      const b = html(btnToutes(p));
      b.setAttribute("aria-pressed", "true");
      b.addEventListener("click", () => choisir(null));
      zone.appendChild(b);
    }
    if (zone) dispos.concat(p.couleurs.filter((x) => !dispo(x))).forEach((x) => {
      const nom = T(x.nom) + (dispo(x) ? "" : " (" + T("épuisé") + ")");
      const b = html(`<button type="button" class="swatch${dispo(x) ? "" : " est-epuisee"}" style="${style(x)}" aria-label="${esc(nom)}" title="${esc(nom)}" aria-pressed="false"></button>`);
      b.dataset.nom = x.nom;
      b.addEventListener("click", () => choisir(x));
      zone.appendChild(b);
    });

    const bouton = carte.querySelector("[data-order]");
    if (teintes ? !dispos.length : p.epuise) { bouton.disabled = true; bouton.textContent = "épuisé"; }
    bouton.addEventListener("click", () => {
      /* une seule couleur : rien à choisir, elle part quand même avec la commande */
      const seule = teintes && p.type !== "montre" && p.couleurs.length === 1 ? p.couleurs[0] : null;
      ouvrirCommande(p, teintes ? ((c || seule || {}).nom || "") : p.couleur || "");
    });

    maj();
    return carte;
  }

  /* Les montres dans l'ordre de « rang » (data.js). */
  const parRang = (types) => types.split(" ").flatMap(visibles)
    .slice().sort((a, b) => (a.rang || 99) - (b.rang || 99));

  /* ---------- Avis clients ----------
     Un seul bloc pour l'accueil et toutes les fiches, rempli par
     MC.avis (data.js). Vide = rien sur le site. Jamais d'avis inventé.
     Ce sont des avis sur la boutique, pas sur la montre affichée.   */
  const insecables = (t) => esc(t).replace(/« /g, "«\u00a0").replace(/ ([»:;!?])/g, "\u00a0$1");

  const legendeAvis = (a) => `
            <strong>${insecables(a.titre)}</strong>
            ${a.texte ? `<span class="avis-texte">${insecables(a.texte)}</span>` : ""}
            <span class="avis-source">${esc(a.source)}</span>`;

  const blocAvis = (liste) => (liste.length ? `
    <section class="avis" aria-labelledby="avis-titre">
      <div class="avis-tete">
        <div>
          <h2 id="avis-titre">Ce que nos clients disent de MC Watches</h2>
          <p>Leurs vrais messages. Touchez une capture pour la lire en grand.</p>
        </div>
        <div class="avis-fleches">
          <button type="button" data-avis-sens="-1" aria-label="Avis précédents">${ICON_PREV}</button>
          <button type="button" data-avis-sens="1" aria-label="Avis suivants">${ICON_NEXT}</button>
        </div>
      </div>
      <div class="avis-liste" tabindex="0" role="group" aria-label="Avis clients">${liste.map((a, i) => `
        <figure class="avis-un">
          <button type="button" class="avis-voir" data-voir="${i}" aria-label="Lire la capture en grand">
            <img data-src="${esc(a.image.replace(/\.webp$/, "-petit.webp"))}" width="${a.l}" height="${a.h}" style="aspect-ratio:${a.l}/${a.h}" decoding="async" alt="">
          </button>
          <figcaption>${legendeAvis(a)}
          </figcaption>
        </figure>`).join("")}
      </div>
      <div class="avis-barre" aria-hidden="true"><span></span></div>
    </section>` : "");

  const enArabe = () => document.documentElement.dir === "rtl";
  const defilement = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

  const poserSrc = (im) => {
    if (!im || !im.dataset.src) return;
    im.src = im.dataset.src;
    im.removeAttribute("data-src");
  };

  function brancherAvis(section, liste) {
    if (!section) return;
    const bande = section.querySelector(".avis-liste");
    const barre = section.querySelector(".avis-barre span");
    const [avant, apres] = section.querySelectorAll("[data-avis-sens]");

    /* Les captures ne partent qu'à l'approche du bloc : le prix, les
       photos et le bouton Commander passent toujours avant.        */
    const charger = () => bande.querySelectorAll("img").forEach(poserSrc);
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => {
        if (es.some((x) => x.isIntersecting)) { io.disconnect(); charger(); }
      }, { rootMargin: "350px 0px" });
      io.observe(section);
    } else charger();

    let attente = 0;
    const maj = () => {
      attente = 0;
      const reste = bande.scrollWidth - bande.clientWidth;
      const x = Math.abs(bande.scrollLeft);
      const part = Math.min(1, bande.clientWidth / bande.scrollWidth);
      barre.style.width = `${part * 100}%`;
      barre.style.marginInlineStart = `${reste > 0 ? (x / reste) * (1 - part) * 100 : 0}%`;
      avant.disabled = x < 4;
      apres.disabled = x > reste - 4;
    };
    const demander = () => { if (!attente) attente = requestAnimationFrame(maj); };
    bande.addEventListener("scroll", demander, { passive: true });
    window.addEventListener("resize", demander);
    demander();

    [avant, apres].forEach((b) => b.addEventListener("click", () => {
      const pas = bande.children[1] ? Math.abs(bande.children[1].offsetLeft - bande.children[0].offsetLeft) : bande.clientWidth;
      const n = Math.max(1, Math.floor(bande.clientWidth / pas));
      bande.scrollBy({ left: Number(b.dataset.avisSens) * n * pas * (enArabe() ? -1 : 1), behavior: defilement() });
    }));

    bande.addEventListener("click", (e) => {
      const b = e.target.closest("[data-voir]");
      if (b) ouvrirAvis(liste, Number(b.dataset.voir), b);
    });
  }

  /* Lecture en plein écran : on glisse d'un avis à l'autre. Le bouton
     « retour » du téléphone ferme la capture sans quitter la page.   */
  const ouvrirAvis = (liste, depart, bouton) => ouvrirGrand({
    nom: "Avis clients", avant: "Avis précédent", apres: "Avis suivant", depart, bouton,
    pages: liste.map((a) => `
          <figure>
            <img data-src="${esc(a.image)}" width="${a.l}" height="${a.h}" style="aspect-ratio:${a.l}/${a.h}" decoding="async" alt="${esc(a.titre)}">
            <figcaption>${legendeAvis(a)}
            </figcaption>
          </figure>`)
  });

  /* Les photos d'un complément, ouvertes par-dessus le formulaire :
     ce que le client a déjà écrit reste en place.                    */
  const ouvrirPhotos = (photos, nom, bouton) => ouvrirGrand({
    nom, avant: "Photo précédente", apres: "Photo suivante", depart: 0, bouton, classe: "grand-photos",
    pages: photos.map((src, i) => `
          <figure>
            <img data-src="${esc(src.replace(/\.jpg$/, "-1200.webp"))}" data-secours="${esc(src)}" width="900" height="1200" decoding="async" alt="">
            ${photos.length > 1 ? `<figcaption>${i + 1} / ${photos.length}</figcaption>` : ""}
          </figure>`)
  });

  function ouvrirGrand({ nom, avant: titreAvant, apres: titreApres, pages: contenu, depart, bouton, classe }) {
    const d = html(`
      <dialog class="avis-grand${classe ? " " + classe : ""}" aria-label="${esc(nom)}">
        <div class="avis-pages">${contenu.join("")}
        </div>
        <button type="button" class="avis-fermer" aria-label="Fermer"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
        <button type="button" class="avis-page-btn est-avant" aria-label="${esc(titreAvant)}">${ICON_PREV}</button>
        <button type="button" class="avis-page-btn est-apres" aria-label="${esc(titreApres)}">${ICON_NEXT}</button>
      </dialog>`);
    d.querySelectorAll("[data-secours]").forEach((im) => im.addEventListener("error", () => { im.src = im.dataset.secours; }, { once: true }));
    if (typeof d.showModal !== "function") { window.open(d.querySelectorAll("img")[depart].dataset.src, "_blank"); return; }
    const pages = d.querySelector(".avis-pages");
    const figures = [...pages.children];
    const avant = d.querySelector(".est-avant");
    const apres = d.querySelector(".est-apres");
    let ici = -1;

    const montrer = (i) => {
      if (i === ici) return;
      ici = i;
      [i, i + 1, i - 1].forEach((k) => figures[k] && poserSrc(figures[k].querySelector("img")));
      avant.disabled = i === 0;
      apres.disabled = i === figures.length - 1;
    };
    const aller = (i, comment) => {
      if (figures[i]) pages.scrollTo({ left: figures[i].offsetLeft, behavior: comment || defilement() });
    };

    document.body.appendChild(d);
    d.showModal();
    aller(depart, "instant");
    montrer(depart);

    pages.addEventListener("scroll", () => {
      montrer(Math.min(figures.length - 1, Math.round(Math.abs(pages.scrollLeft) / pages.clientWidth)));
    }, { passive: true });
    avant.addEventListener("click", () => aller(ici - 1));
    apres.addEventListener("click", () => aller(ici + 1));
    d.addEventListener("keydown", (e) => {
      const sens = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!sens) return;
      e.preventDefault();
      aller(ici + sens * (enArabe() ? -1 : 1));
    });
    d.querySelector(".avis-fermer").addEventListener("click", () => d.close());
    pages.addEventListener("click", (e) => { if (e.target.tagName === "FIGURE") d.close(); });

    let retour = false;
    const surRetour = () => { retour = true; d.close(); };
    try { window.history.pushState({ avis: true }, ""); } catch (e) { retour = true; }
    window.addEventListener("popstate", surRetour);
    d.addEventListener("close", () => {
      window.removeEventListener("popstate", surRetour);
      if (!retour) window.history.back();
      d.remove();
      bouton.focus({ preventScroll: true });
    });
  }

  function initAvis() {
    const zone = document.querySelector("[data-avis]");
    if (!zone) return;
    zone.innerHTML = blocAvis(MC.avis || []);
    brancherAvis(zone.querySelector(".avis"), MC.avis);
  }

  /* ---------- Packs cadeaux ----------
     La montre marquée « complements » dans data.js, avec ses ajouts.
     Prix et économie calculés sur data.js. Le bouton ouvre le
     formulaire de la montre, ajouts déjà mis, sans changer de page
     (demande de Sabah) ; la photo et le nom mènent à la montre. Un
     ajout qui n'est plus en vente retire les packs qui le contiennent. */
  const ajoutsDe = (p) => ({
    port: avecAjouts(p) && visibles("portefeuille").find((x) => x.prixAvecMontre && x.couleurs.some(dispo)),
    coffret: avecAjouts(p) && boites()[0]
  });
  const PACKS = {
    "coffret": { nom: "Montre + coffret", avec: ["coffret"], dossier: "box + watch" },
    "portefeuille": { nom: "Montre + portefeuille", avec: ["port"], dossier: "wallets + watch" },
    "complet": { nom: "Montre + portefeuille + coffret", avec: ["port", "coffret"], dossier: "wallet + box + watch" }
  };
  /* Un sous-dossier = une couleur du pack. « montre » est la couleur de
     la montre qui lui correspond : le même nom, sinon « ensemble » dans
     data.js (BLACK = Noir cadran blanc). Sans correspondance, le client
     voit les photos et choisit la montre à l'étape suivante.           */
  const couleursPack = (dossier, montre) => sousDossiers(dossier).map((d) => {
    const m = montre.couleurs.find((c) => c.nom.toLowerCase() === d.nom.toLowerCase())
      || montre.couleurs.find((c) => c.ensemble && teinteDe(c.ensemble).nom === d.nom) || null;
    return { nom: m ? m.nom : d.nom, code: m ? m.code : d.code, code2: m ? m.code2 : undefined, photos: d.photos, montre: m };
  });
  const packs = () => {
    const montre = MC.produits.find((p) => avecAjouts(p) && p.couleurs.some(dispo));
    if (!montre) return [];
    const a = ajoutsDe(montre);
    return Object.keys(PACKS).filter((k) => PACKS[k].avec.every((x) => a[x])).map((k) => {
      const plus = PACKS[k].avec.map((x) => a[x]);
      return {
        cle: k, nom: PACKS[k].nom, montre: montre, plus: plus, seules: photosDossier(PACKS[k].dossier),
        couleurs: couleursPack(PACKS[k].dossier, montre),
        prix: plus.reduce((s, x) => s + x.prixAvecMontre, montre.prix),
        separe: plus.reduce((s, x) => s + x.prix, montre.prix)
      };
    });
  };
  /* La carte d'un pack. Sur la page des packs, elle mène à la montre ;
     sur la montre elle-même, « choisir » met les ajouts sur place.  */
  const cartePack = (k, choisir) => {
    let c = null; /* couleur du pack ; aucune = les photos de toutes */
    const toutesPhotos = k.seules.concat(melange(k.couleurs.map((x) => x.photos)));
    const epuisee = () => !!c && !!c.montre && !dispo(c.montre);
    /* couleur de montre à reprendre : jamais une couleur épuisée */
    const nomMontre = () => (c && c.montre && dispo(c.montre) ? c.montre.nom : "");
    const lien = () => `produit.html?ref=${encodeURIComponent(k.montre.reference)}&pack=${k.cle}` +
      (nomMontre() ? `&couleur=${encodeURIComponent(nomMontre())}` : "");
    /* sans photo du pack : une photo de chaque article */
    const seules = [k.montre.couverture || k.montre.couleurs[0].photos[0]].concat(k.plus.map((x) => (x.photosToutes || x.photos)[0]));
    const carte = html(`
      <article class="card card-pack">
        <div class="card-media">${toutesPhotos.length ? `
          <div class="piste" tabindex="0"></div>
          <button type="button" class="car-btn car-prev" aria-label="Photo précédente">${ICON_PREV}</button>
          <button type="button" class="car-btn car-next" aria-label="Photo suivante">${ICON_NEXT}</button>
          <span class="count" aria-live="polite"></span>` : `
          <div class="pack-photos pack-${seules.length}">${seules.map((src) => `<img ${attrsPhoto(src, TAILLE.carte)} width="900" height="1200" loading="lazy" decoding="async" alt="">`).join("")}</div>`}
        </div>
        <div class="card-body">
          ${choisir ? `<h3 class="card-title">${esc(k.nom)}</h3>` : `<h2 class="card-title"><a data-lien>${esc(k.nom)}</a></h2>`}
          <ul class="pack-contenu">
            <li>Montre ${esc(nomClient(k.montre))}</li>
            ${k.plus.map((x) => `<li><span>${esc(x.nom)}</span>${x.couleur && boites().length < 2 ? ` · <span>${esc(x.couleur)}</span>` : ""}</li>`).join("")}
          </ul>
          ${k.couleurs.length ? `
          <div class="swatches" role="group" aria-label="Choisir une couleur">${k.couleurs.map((x) => `<button type="button" class="swatch${x.montre && !dispo(x.montre) ? " est-epuisee" : ""}" data-teinte="${esc(x.nom)}" style="${style(x)}" aria-label="${esc(T(x.nom))}" title="${esc(T(x.nom))}" aria-pressed="false"></button>`).join("")}</div>
          <p class="card-epuise" aria-live="polite" hidden><span data-nom></span> <span>épuisé</span></p>` : ""}
          <p class="card-price">${prix(k.prix)} <s>${prix(k.separe)}</s></p>
          <p class="pack-eco">Vous économisez ${prix(k.separe - k.prix)}</p>
          ${choisir ? `<button type="button" class="btn btn-solid btn-achat" data-pack="${k.cle}" aria-pressed="false">Choisir ce pack</button>` : `<button type="button" class="btn btn-solid btn-achat" data-pack="${k.cle}">Choisir ce pack</button>`}
        </div>
      </article>`);
    const car = toutesPhotos.length && galerie({
      media: carte.querySelector(".card-media"), photos: () => (c ? c.photos : toutesPhotos), taille: TAILLE.carte, urgent: false,
      alt: () => T(k.nom) + (c ? ", " + T(c.nom) : "")
    });
    const allerMontre = () => { window.location.href = lien(); };
    const prendre = () => {
      if (choisir) { choisir(k, nomMontre()); return; }
      if (!window.HTMLDialogElement) { allerMontre(); return; } /* navigateur sans fenêtre : la page de la montre */
      const mis = (x) => PACKS[k.cle].avec.includes(x);
      ouvrirCommande(k.montre, nomMontre(), null, { port: mis("port"), coffret: mis("coffret"), boite: "", coul: "", auto: true, maj: () => {} }, k);
    };
    const poser = (x) => {
      c = x;
      if (car) car.reset();
      carte.querySelectorAll("a[data-lien]").forEach((a) => { a.href = lien(); });
      carte.querySelectorAll("[data-teinte]").forEach((b) => b.setAttribute("aria-pressed", String(!!c && b.dataset.teinte === c.nom)));
      const note = carte.querySelector(".card-epuise");
      if (!note) return;
      note.hidden = !epuisee();
      note.querySelector("[data-nom]").textContent = c ? c.nom : "";
    };
    carte.querySelectorAll("[data-teinte]").forEach((b) => b.addEventListener("click", () => {
      const x = k.couleurs.find((y) => y.nom === b.dataset.teinte) || null;
      poser(x === c ? null : x);
    }));
    if (car) carte.querySelector(".piste").addEventListener("click", choisir ? prendre : allerMontre);
    carte.querySelector("[data-pack]").addEventListener("click", prendre);
    if (choisir) {
      /* la page de la montre : la carte montre la couleur de la montre affichée */
      carte.suivre = (nom) => {
        const x = k.couleurs.find((y) => y.montre && y.montre.nom === nom) || null;
        if (x !== c) poser(x);
      };
    }
    poser(null);
    return carte;
  };
  function initPacks() {
    const liste = packs();
    document.querySelectorAll("[data-lien-packs]").forEach((x) => { x.hidden = !liste.length; });
    document.querySelectorAll("[data-packs-prix]").forEach((ul) => {
      ul.innerHTML = liste.map((k) => `<li><span>${esc(k.nom)}</span><strong>${prix(k.prix)}</strong></li>`).join("");
    });
    const zone = document.querySelector("[data-packs]");
    if (!zone) return;
    if (!liste.length) { location.replace("produits.html"); return; }
    liste.forEach((k) => {
      zone.appendChild(cartePack(k));
    });
  }

  function initCatalogue() {
    document.querySelectorAll("[data-produits]").forEach((zone) => {
      const max = Number(zone.getAttribute("data-max")) || Infinity;
      /* accueil (data-avec-packs) : la meilleure vente, la montre de rang 2, les portefeuilles,
         les packs, puis les autres montres (demande de Sabah). 10 cartes
         remplissent la grille à deux colonnes ; à trois, le style retire
         la dixième. Sans packs, 6 cartes.                               */
      const accueil = zone.hasAttribute("data-avec-packs");
      const suite = accueil ? visibles("portefeuille").map(creerCarte).concat(packs().map((k) => cartePack(k))) : [];
      zone.classList.toggle("avec-packs", suite.length >= 3);
      const montres = parRang(zone.getAttribute("data-produits")).slice(0, accueil ? (suite.length >= 3 ? max + 4 : max) - suite.length : max);
      montres.forEach((p, i) => {
        if (i === 2) suite.forEach((x) => zone.appendChild(x));
        const carte = creerCarte(p);
        carte.dataset.forme = p.forme || "";
        carte.dataset.bracelet = p.bracelet || "";
        zone.appendChild(carte);
      });
    });

    /* Filtres de la page produits. */
    const filtres = document.querySelector("[data-filtres]");
    if (!filtres) return;
    const cartes = document.querySelectorAll('[data-produits="montre"] .card');
    filtres.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      filtres.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      const [cle, valeur] = (b.dataset.filtre || "").split(":");
      cartes.forEach((c) => { c.hidden = !!cle && c.dataset[cle] !== valeur; });
    });
  }

  /* ---------- Fiche produit ---------- */

  /* Balises de la page produit, montre ou accessoire */
  const lienHead = (rel, href, hreflang) => {
    const sel = `link[rel="${rel}"]` + (hreflang ? `[hreflang="${hreflang}"]` : "");
    let l = document.head.querySelector(sel);
    if (!l) {
      l = document.createElement("link");
      l.rel = rel;
      if (hreflang) l.hreflang = hreflang;
      document.head.appendChild(l);
    }
    l.href = href;
  };
  const metaOg = (prop, content) => {
    let m = document.head.querySelector(`meta[property="${prop}"]`);
    if (!m) {
      m = document.createElement("meta");
      m.setAttribute("property", prop);
      document.head.appendChild(m);
    }
    m.content = content;
  };

  /* ---------- Page d'un portefeuille ou d'un coffret ----------
     produit.html?ref=Portefeuille (&couleur=Noir)
     produit.html?ref=Coffret cadeau&couleur=<dossier de _photos/box>
     Tout vient des dossiers de GitHub : rien à régler ici.          */
  const lienAccessoire = (p, couleur) => `produit.html?ref=${encodeURIComponent(p.reference)}` +
    (couleur ? `&couleur=${encodeURIComponent(couleur)}` : "");

  function initFicheAccessoire(racine, p, demandee, ar) {
    const teintes = p.couleurs || [];
    const rayon = p.type === "portefeuille" ? ["portefeuilles.html", "Portefeuilles"] : ["produits.html#boites", "Boîtes de rangement"];
    let c = teintes.find((x) => x.nom === demandee) || (teintes.length === 1 ? teintes[0] : null);
    const couleur = () => (c ? c.nom : p.couleur || "");
    const photos = () => (c ? c.photos : p.photosToutes || p.photos);
    const avecMontre = prixMontreAuPanier && p.prixAvecMontre;

    const url = `${MC.domaine}/${lienAccessoire(p, p.type === "coffret" ? p.couleur : "")}`;
    document.title = `${p.nom}${p.couleur ? " " + p.couleur : ""}, ${prix(p.prix)} au Maroc | MC Watches`;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.content = `${p.nom}, ${prix(p.prix)}, livraison gratuite partout au Maroc, paiement à la livraison.`;
    lienHead("canonical", ar ? url + "&lang=ar" : url);
    lienHead("alternate", url + "&lang=fr", "fr");
    lienHead("alternate", url + "&lang=ar", "ar");
    lienHead("alternate", url, "x-default");
    metaOg("og:url", url);
    metaOg("og:title", document.title);
    metaOg("og:image", `${MC.domaine}/${photos()[0]}`);

    racine.innerHTML = `
      <nav class="crumbs" aria-label="Fil d'Ariane">
        <a href="./">Accueil</a>
        <span aria-hidden="true">/</span>
        <a href="${rayon[0]}">${rayon[1]}</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${esc(p.couleur || p.nom)}</span>
      </nav>

      <div class="detail">
        <div class="detail-gallery">
          <div class="detail-media" role="group" aria-roledescription="carrousel" aria-label="Photos : ${esc(p.nom)}">
            <div class="piste" tabindex="0"></div>
            <button type="button" class="car-btn car-prev" aria-label="Photo précédente">${ICON_PREV}</button>
            <button type="button" class="car-btn car-next" aria-label="Photo suivante">${ICON_NEXT}</button>
            <span class="count" aria-live="polite"></span>
          </div>
          <div class="thumbs" role="group" aria-label="Choisir une photo"></div>
        </div>

        <div class="detail-info">
          <div class="fiche-tete">
            <div>
              <h1>${esc(p.nom)}</h1>
              ${p.couleur || p.motcle ? `<p class="card-ref">${esc(p.couleur || p.motcle)}</p>` : ""}
            </div>
            <p class="detail-price">${prix(p.prix)}</p>
            <p class="tete-promesse">Livraison gratuite · Vous payez au livreur</p>
          </div>

          ${teintes.length ? `
          <div class="swatch-group">
            <p class="swatch-label">Couleur : <strong data-couleur></strong> <span class="marque-epuise" data-epuisee hidden>épuisé</span></p>
            <div class="tuiles" role="group" aria-label="Choisir une couleur">${btnToutes(p)}</div>
            <p class="field-error" data-coul-err role="alert"></p>
          </div>` : ""}

          <div class="detail-actions">
            <button type="button" class="btn btn-solid btn-achat" data-order>Commander</button>
            <a class="btn btn-ecrire" data-ecrire target="_blank" rel="noopener" hidden>Écrire sur WhatsApp</a>
            <div class="actions-duo">
              <button type="button" class="btn btn-ghost" data-panier>Ajouter au panier</button>
              <a class="btn btn-ghost" data-wa target="_blank" rel="noopener">Poser une question</a>
            </div>
          </div>
          ${avecMontre ? `<p class="offre-lot">Avec une montre dans le même panier : ${prix(p.prixAvecMontre)} au lieu de ${prix(p.prix)}.</p>` : ""}
          ${p.note ? `<p class="detail-desc">${esc(p.note)}</p>` : ""}

          <section class="deroule" aria-labelledby="deroule-titre">
            <h2 id="deroule-titre">Comment ça se passe</h2>
            <ol>
              <li><strong>Vous commandez ici</strong><span>Nom, téléphone, ville, adresse. Rien à payer en ligne.</span></li>
              <li><strong>Nous confirmons sur WhatsApp</strong><span>Rien ne part sans votre accord.</span></li>
              <li><strong>Vous payez au livreur</strong><span>24 à 48 h à Casablanca et Rabat, 3 jours ailleurs.</span></li>
            </ol>
          </section>
          <p class="more-link"><a href="livraison.html">Livraison et retours</a></p>
        </div>
      </div>`;

    const q = (sel) => racine.querySelector(sel);
    const thumbs = q(".thumbs"), zone = q(".tuiles"), toutes = q("[data-toutes]"), commander = q("[data-order]");
    const car = galerie({
      media: q(".detail-media"), photos,
      alt: () => p.nom + (couleur() ? ", " + couleur() : ""),
      onChange: (i) => {
        thumbs.querySelectorAll(".thumb").forEach((t, k) => {
          t.classList.toggle("is-active", k === i);
          if (k === i) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current");
        });
      }
    });
    const maj = () => {
      thumbs.innerHTML = "";
      photos().forEach((src, i) => {
        const b = html(`<button type="button" class="thumb" aria-label="Voir la photo ${i + 1}"><img ${attrsPhoto(src, TAILLE.mini)} width="160" height="120" loading="lazy" decoding="async" alt=""></button>`);
        b.addEventListener("click", () => car.allerA(i));
        thumbs.appendChild(b);
      });
      car.reset();
      q("[data-wa]").href = lienWhatsApp(messageQuestion(p, couleur()));
      const rupture = c ? !dispo(c) : !!p.epuise;
      q(".actions-duo").hidden = rupture;
      if (teintes.length) {
        q("[data-couleur]").textContent = c ? c.nom : "à choisir";
        q("[data-epuisee]").hidden = !rupture;
        zone.querySelectorAll(".tuile").forEach((t) => t.setAttribute("aria-pressed", String(!!c && t.dataset.nom === c.nom)));
        if (toutes) toutes.setAttribute("aria-pressed", String(!c));
        majBoutonEpuise(commander, q("[data-ecrire]"), p, c);
      } else if (rupture) { commander.disabled = true; commander.textContent = "épuisé"; }
    };
    const poser = (x) => {
      if (x === c) return;
      c = x;
      q("[data-coul-err]").textContent = "";
      const u = new URL(window.location.href);
      if (c) u.searchParams.set("couleur", c.nom); else u.searchParams.delete("couleur");
      window.history.replaceState(null, "", u);
      maj();
    };
    const choisir = (nom) => { const x = teintes.find((t) => t.nom === nom); if (x) poser(x); };
    if (toutes) toutes.addEventListener("click", () => poser(null));
    teintes.forEach((x) => {
      const b = html(`<button type="button" class="tuile${dispo(x) ? "" : " est-epuisee"}" data-nom="${esc(x.nom)}" aria-pressed="false"><img ${attrsPhoto(x.photos[0], "120px")} width="160" height="160" decoding="async" alt=""><span>${esc(x.nom)}</span>${dispo(x) ? "" : "<small>épuisé</small>"}</button>`);
      b.addEventListener("click", () => poser(toutes && x === c ? null : x));
      zone.appendChild(b);
    });
    commander.addEventListener("click", () => ouvrirCommande(p, couleur(), choisir));
    q("[data-panier]").addEventListener("click", () => {
      if (teintes.length && !c) {
        q("[data-coul-err]").textContent = "Choisissez d'abord une couleur.";
        zone.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      Panier.ajouter(p, couleur(), 1);
      confirmerAjout(q(".detail-actions"));
      pixel("AddToCart", { value: p.prix, currency: "MAD", content_type: "product", content_ids: [refProduit(p)] });
    });
    pixel("ViewContent", { value: p.prix, currency: "MAD", content_type: "product", content_ids: [refProduit(p)], content_name: p.nom });
    maj();
  }

  function initFiche() {
    const racine = document.getElementById("fiche-produit");
    if (!racine) return;

    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    const p = MC.produits.find((x) => x.type === "montre" && x.reference === ref);

    const accessoire = !p && visibles("portefeuille").concat(visibles("coffret"))
      .filter((x) => x.reference === ref).sort((a, b) => (b.couleur === params.get("couleur")) - (a.couleur === params.get("couleur")))[0];
    if (accessoire) { initFicheAccessoire(racine, accessoire, params.get("couleur"), params.get("lang") === "ar"); return; }

    if (!p) {
      racine.innerHTML = `
        <div class="notfound">
          <h1>Ce modèle n'existe pas</h1>
          <p>Le lien est peut-être ancien. Choisissez un modèle dans la liste des produits.</p>
          <a class="btn btn-solid" href="produits.html">Voir tous les produits</a>
        </div>`;
      document.title = "Modèle introuvable | MC Watches";
      return;
    }

    /* Un lien de pub vers une couleur épuisée ouvre la photo de toutes les
       couleurs. Avec &epuise=1 (nos propres liens), le client l'a choisie
       en connaissance de cause : on la montre.                      */
    const couleurDemandee = p.couleurs.findIndex((c) => c.nom === params.get("couleur") && (dispo(c) || params.get("epuise") === "1"));
    const premiereDispo = Math.max(0, p.couleurs.findIndex(dispo));
    let ci = couleurDemandee >= 0 ? couleurDemandee : premiereDispo;
    // Une couleur dans l'adresse = le client a deja choisi. Sinon, les deux d'abord.
    let couleurChoisie = couleurDemandee >= 0;
    /* Avant le choix (demande de Sabah) : d'abord la photo où toutes les
       couleurs sont ensemble, puis UNE photo par couleur en stock, puis
       les autres photos de groupe, puis toutes les photos de chaque
       couleur en stock. Choisir une couleur passe à ses photos ; un
       lien avec ?couleur= ouvre directement dessus.                 */
    const groupe = p.photosCommunes || [];
    const apercu = [...new Set([groupe[0] || p.couverture, ...p.couleurs.filter(dispo).map((c) => c.photos[0]), ...groupe,
      ...p.couleurs.filter(dispo).flatMap((c) => c.photos)])].filter(Boolean);
    const photos = () => (couleurChoisie
            ? [...p.couleurs[ci].photos, ...communes(p, p.couleurs[ci])]
            : apercu);

    /* Titre, description, JSON-LD */
    document.title = `${p.motcle || "Montre homme"} ${nomClient(p)}, ${prix(p.prix)} au Maroc | MC Watches`;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) {
      desc.content = `${p.motcle ? p.motcle + " " + nomClient(p) : p.nom} : ${p.couleurs.map((c) => c.nom.toLowerCase()).join(", ")}. ${prix(p.prix)}, livraison gratuite partout au Maroc, paiement à la livraison.`;
    }
    /* Une adresse propre par modele, pour Google et les partages :
       canonical, versions FR / AR et balises Open Graph. */
    const urlFiche = `${MC.domaine}/produit.html?ref=${encodeURIComponent(p.reference)}`;
    /* En arabe (?lang=ar), la fiche est sa propre adresse officielle. */
    const urlPropre = params.get("lang") === "ar" ? `${urlFiche}&lang=ar` : urlFiche;
    lienHead("canonical", urlPropre);
    lienHead("alternate", `${urlFiche}&lang=fr`, "fr");
    lienHead("alternate", `${urlFiche}&lang=ar`, "ar");
    lienHead("alternate", urlFiche, "x-default");
    metaOg("og:url", urlPropre);
    metaOg("og:title", document.title);
    if (desc) metaOg("og:description", desc.content);
    metaOg("og:image", `${MC.domaine}/${p.couleurs[0].photos[0]}`);

    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.motcle ? `${p.motcle} ${nomClient(p)}` : p.nom,
      sku: p.reference,
      description: `${p.description ? p.description + " " : ""}${p.categorie || "Montre pour homme"} ${nomClient(p)}, disponible en ${p.couleurs.map((c) => c.nom.toLowerCase()).join(", ")}. Livraison gratuite partout au Maroc, paiement à la livraison, échange ou retour sous 7 jours.`,
      image: p.couleurs.map((c) => `${MC.domaine}/${c.photos[0]}`),
      brand: { "@type": "Brand", name: p.marque || "MC Watches" },
      offers: {
        "@type": "Offer",
        priceCurrency: "MAD",
        price: String(p.prix),
        url: urlFiche,
        availability: p.couleurs.some(dispo) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        seller: { "@type": "Organization", name: "MC Watches" },
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingRate: { "@type": "MonetaryAmount", value: "0", currency: "MAD" },
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "MA" },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
            transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 3, unitCode: "DAY" }
          }
        },
        // Voir livraison.html : 7 jours, sans motif, frais a la charge du client
        // (45 DH echange, 80 DH retour), gratuit si defaut ou erreur.
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "MA",
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: 7,
          returnMethod: "https://schema.org/ReturnByMail",
          returnFees: "https://schema.org/ReturnFeesCustomerResponsibility"
        }
      }
    });
    document.head.appendChild(ld);

    /* Le fil d'Ariane pour Google : dans les résultats, la fiche
       s'affiche « mc-watches.com › Montres › MC-03 » au lieu d'une
       adresse brute avec ?ref=.                                  */
    const fil = document.createElement("script");
    fil.type = "application/ld+json";
    fil.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: `${MC.domaine}/` },
        { "@type": "ListItem", position: 2, name: "Montres", item: `${MC.domaine}/produits.html` },
        { "@type": "ListItem", position: 3, name: nomClient(p), item: urlFiche }
      ]
    });
    document.head.appendChild(fil);

    /* Les autres modèles, les plus vendus d'abord */
    const autres = parRang("montre")
      .filter((x) => x.reference !== p.reference && x.couleurs.some(dispo))
      .slice(0, 4)
      .map((x) => `
        <a class="mini" href="produit.html?ref=${encodeURIComponent(x.reference)}">
          <img ${attrsPhoto(x.couverture || x.couleurs[0].photos[0], TAILLE.autre)} width="900" height="1200" loading="lazy" decoding="async" alt="">
          <span class="mini-name">${esc(nomClient(x))}</span>
          <span class="mini-price">${prix(x.prix)}</span>
        </a>`)
      .join("");

    const badge = p.meilleureVente ? '<span class="badge-vente">Meilleure vente</span>' : "";

    racine.innerHTML = `
      <nav class="crumbs" aria-label="Fil d'Ariane">
        <a href="./">Accueil</a>
        <span aria-hidden="true">/</span>
        <a href="produits.html#montres">Montres</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${esc(nomClient(p))}</span>
      </nav>

      <div class="detail">
        <div class="detail-gallery">
          <div class="detail-media" role="group" aria-roledescription="carrousel" aria-label="Photos : ${esc(p.nom)}">
            ${badge}
            <div class="piste" tabindex="0"></div>
            <button type="button" class="car-btn car-prev" aria-label="Photo précédente">${ICON_PREV}</button>
            <button type="button" class="car-btn car-next" aria-label="Photo suivante">${ICON_NEXT}</button>
            <span class="count" aria-live="polite"></span>
          </div>
          <div class="thumbs" role="group" aria-label="Choisir une photo"></div>
        </div>

        <div class="detail-info">
          <!-- Sur téléphone, ce bloc passe AU-DESSUS des photos (styles.css) :
               le visiteur d'une pub voit le prix dès le premier écran. -->
          <div class="fiche-tete">
            <div>
              <h1>${esc(p.nom)}</h1>
              <p class="card-ref">${esc(p.motcle || p.categorie || "")}</p>
            </div>
            <p class="detail-price">${prix(p.prix)}${prixRaye(p)}</p>
            <p class="tete-promesse">Livraison gratuite · Vous payez au livreur</p>
          </div>

          <div class="swatch-group">
            <p class="swatch-label">Couleur : <strong data-couleur></strong> <span class="marque-epuise" data-epuisee hidden>épuisé</span></p>
            <div class="tuiles" role="group" aria-label="Choisir une couleur"></div>
            <p class="field-error" data-coul-err role="alert"></p>
          </div>

          <div class="detail-actions">
            <p class="note-epuise" data-epuisee hidden>Cette couleur est épuisée. Écrivez-nous, ou choisissez une autre couleur.</p>
            <button type="button" class="btn btn-solid btn-achat" data-order>Commander</button>
            <a class="btn btn-ecrire" data-ecrire target="_blank" rel="noopener" hidden>Écrire sur WhatsApp</a>
            <section class="completer" data-completer aria-labelledby="completer-titre" hidden></section>
            <div class="actions-duo">
              <button type="button" class="btn btn-ghost" data-panier>Ajouter au panier</button>
              <a class="btn btn-ghost" data-wa target="_blank" rel="noopener">Poser une question</a>
            </div>
          </div>
          ${offreLot(p) && p.qteMax !== 1 ? `<p class="offre-lot">2 montres : ${prix(prixTotal(p, 2))} au lieu de ${prix(p.prix * 2)}. Chaque montre en plus coûte ${REMISE_SUPP} DH de moins.</p>` : ""}

          ${p.video ? `
          <!-- Sans son. Rien n'est téléchargé avant le toucher (preload="none"). -->
          <section class="video-fiche" aria-labelledby="video-titre">
            <h2 id="video-titre">La montre en vidéo</h2>
            <div class="video-cadre" data-video>
              <video playsinline webkit-playsinline muted preload="none" src="${esc(p.video)}"></video>
              <button type="button" class="video-lire" aria-label="Lire la vidéo">
                ${p.videoImage ? `<img src="${esc(p.videoImage)}" width="540" height="960" loading="lazy" decoding="async" alt="">` : ""}
                <span aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>
              </button>
            </div>
          </section>` : ""}

          ${p.livreAvec ? `<section class="livre-avec"><h2>Livré avec la montre</h2>
            <img ${attrsPhoto(p.livreAvec.photo, TAILLE.fiche)} width="1254" height="1254" loading="lazy" decoding="async" alt="">
            <p>Vous recevez avec votre montre :</p>
            <ul>${p.livreAvec.liste.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}

          <!-- Ce que le client se demande avant de laisser son numéro. -->
          <section class="deroule" aria-labelledby="deroule-titre">
            <h2 id="deroule-titre">Comment ça se passe</h2>
            <ol>
              <li><strong>Vous commandez ici</strong><span>Nom, téléphone, ville, adresse. Rien à payer en ligne.</span></li>
              <li><strong>Nous confirmons sur WhatsApp</strong><span>Rien ne part sans votre accord.</span></li>
              <li><strong>Vous payez au livreur</strong><span>24 à 48 h à Casablanca et Rabat, 3 jours ailleurs.</span></li>
            </ol>
          </section>

          ${p.description ? `<p class="detail-desc">${esc(p.description)}</p>` : ""}
          ${p.caracteristiques ? `<section class="specs"><h2>Caractéristiques</h2><dl>${p.caracteristiques.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></section>` : ""}

          <div class="faq faq-fiche">
            <details><summary>Quel est le délai de livraison ?</summary><p>Casablanca, Rabat et environs : 24 à 48 heures. Autres villes du Maroc : 3 jours. Les délais sont comptés en jours ouvrables à partir de la confirmation de votre commande.</p></details>
            <details><summary>Puis-je échanger ou retourner une montre ?</summary><p>Oui, sans avoir à donner de motif, dans un délai de 7 jours après réception. L'échange coûte 45 DH de frais de livraison, le retour 80 DH retenus sur le remboursement. La montre doit être non portée, en parfait état, avec son emballage et ses accessoires d'origine. Contactez-nous sur WhatsApp avant de la renvoyer. Le remboursement est effectué sous 48 heures après réception et vérification. Si la montre est défectueuse ou si nous nous sommes trompés, l'échange ou le retour est gratuit.</p></details>
            <details><summary>Combien coûte la livraison ?</summary><p>Rien : la livraison est gratuite partout au Maroc.</p></details>
          </div>
        </div>

        <!-- Placés plus bas selon la largeur de l'écran (voir « placer »). -->
        ${blocAvis(MC.avis || [])}
      </div>

      <section class="packs-fiche" data-packs-fiche aria-labelledby="packs-fiche-titre" hidden>
        <h2 id="packs-fiche-titre">Packs cadeaux</h2>
        <p>Votre montre avec un portefeuille, un coffret cadeau, ou les deux.</p>
        <div class="grid grid-packs"></div>
        <p class="note-montre">Les autres couleurs de la montre se choisissent en haut de la page.</p>
      </section>
      <section class="others" aria-labelledby="autres-titre">
        <h2 id="autres-titre">Autres modèles</h2>
        <div class="others-grid">${autres}</div>
        <p class="more-link"><a class="btn btn-ghost" href="produits.html">Voir toutes les montres</a></p>
      </section>

      <!-- Barre du bas, sur téléphone seulement : WhatsApp, le prix et
           « Commander » restent toujours à portée de pouce. -->
      <div class="barre-cmd" data-barre hidden>
        <a class="barre-wa" data-wa target="_blank" rel="noopener" aria-label="Poser une question sur WhatsApp"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 4.5h16v11H9.5L5 19.5v-4H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></a>
        <div class="barre-txt">
          <strong data-barre-prix>${prix(p.prix)}</strong>
          <span data-barre-coul>Livraison gratuite</span>
        </div>
        <button type="button" class="btn btn-solid btn-achat" data-order-barre>Commander</button>
        <a class="btn btn-ecrire" data-ecrire-barre target="_blank" rel="noopener" hidden>WhatsApp</a>
      </div>`;

    const thumbs = racine.querySelector(".thumbs");
    const liensWa = racine.querySelectorAll("[data-wa]");
    const zone = racine.querySelector(".tuiles");
    const barreCoul = racine.querySelector("[data-barre-coul]");

    const dessinerMiniatures = () => {
      thumbs.innerHTML = "";
      photos().forEach((src, i) => {
        const b = html(
          `<button type="button" class="thumb" aria-label="Voir la photo ${i + 1}"><img ${attrsPhoto(src, TAILLE.mini)} width="160" height="120" loading="lazy" decoding="async" alt=""></button>`
        );
        b.addEventListener("click", () => car.allerA(i));
        thumbs.appendChild(b);
      });
    };

    initVideo(racine.querySelector("[data-video]"));

    /* Téléphone : les avis après Commander et la vidéo. Ordinateur : en pleine
       largeur SOUS la montre, hors de .detail, sinon la photo collée à
       l'écran passerait par-dessus.                                    */
    const avis = racine.querySelector(".avis");
    if (avis) {
      const detail = racine.querySelector(".detail");
      const large = window.matchMedia("(min-width: 821px)");
      const placer = () => { if (large.matches) detail.after(avis); else detail.append(avis); };
      placer();
      if (large.addEventListener) large.addEventListener("change", placer);
      brancherAvis(avis, MC.avis);
    }

    const car = galerie({
      media: racine.querySelector(".detail-media"),
      photos,
      alt: () => (couleurChoisie ? `${p.nom}, ${p.couleurs[ci].nom}` : p.nom),
      onChange: (i) => {
        thumbs.querySelectorAll(".thumb").forEach((t, k) => {
          t.classList.toggle("is-active", k === i);
          if (k === i) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current");
        });
      }
    });

    const erreurCoul = racine.querySelector("[data-coul-err]");

    /* ----- Portefeuille et coffret, sous « Commander » -----
       Rien n'est ajouté d'avance. Le choix passe dans le formulaire,
       et revient ici s'il y est changé.                             */
    const { port: portefeuille, coffret } = ajoutsDe(p);
    const completer = racine.querySelector("[data-completer]");
    const ajouts = { port: false, coffret: false, boite: "", coul: "", auto: true, maj: () => majAjouts() };
    /* venu de la page des packs : les ajouts du pack sont déjà mis */
    const packDemande = packs().find((k) => k.montre === p && k.cle === params.get("pack"));
    if (packDemande) PACKS[packDemande.cle].avec.forEach((x) => { ajouts[x] = true; });
    const nomMontre = () => (couleurChoisie ? p.couleurs[ci].nom : "");
    const vues = (cle) => vuesAjout(cle, cle === "coffret" ? ajouts.boite : ajouts.port ? ajouts.coul : "");
    const zonePacks = racine.querySelector("[data-packs-fiche]");
    const majAjouts = () => {
      zonePacks.querySelectorAll("[data-pack]").forEach((b) => {
        const mis = ["port", "coffret"].every((x) => ajouts[x] === PACKS[b.dataset.pack].avec.includes(x));
        b.setAttribute("aria-pressed", String(mis));
        b.closest(".card").classList.toggle("est-choisi", mis);
        b.textContent = mis ? "Pack choisi" : "Choisir ce pack";
      });
      if (packDemande && ["port", "coffret"].some((x) => ajouts[x] !== PACKS[packDemande.cle].avec.includes(x))) {
        /* le client a changé le pack : recharger la page ne le remet pas */
        const u = new URL(window.location.href);
        u.searchParams.delete("pack");
        window.history.replaceState(null, "", u);
      }
      completer.querySelectorAll("[data-voir]").forEach((b) => {
        const v = vues(b.dataset.voir);
        poserPhoto(b.querySelector("img"), v[0]);
        b.querySelector("span").textContent = v.length > 1 ? "1/" + v.length : "+";
      });
      const plus = (ajouts.port ? portefeuille.prixAvecMontre : 0) + (ajouts.coffret ? coffret.prixAvecMontre : 0);
      const texte = plus ? `Commander · ${prix(p.prix + plus)}` : "Commander";
      racine.querySelector("[data-order]").textContent = texte;
      racine.querySelector("[data-barre-prix]").textContent = prix(p.prix + plus);
      barreCoul.textContent = plus ? (ajouts.port ? (ajouts.coffret ? "Montre + portefeuille + coffret" : "Montre + portefeuille") : "Montre + coffret")
        : couleurChoisie ? p.couleurs[ci].nom : "Livraison gratuite";
      const detail = completer.querySelector("[data-detail]");
      if (detail) {
        detail.hidden = !plus;
        const ligne = (nom, coul, montant) => `<li><span><span>${esc(nom)}</span>${coul ? ` · <span>${esc(coul)}</span>` : ""}</span><span>${prix(montant)}</span></li>`;
        detail.innerHTML = plus ? `<ul>${ligne(nomClient(p), nomMontre(), p.prix)}${ajouts.port ? ligne(portefeuille.nom, ajouts.coul, portefeuille.prixAvecMontre) : ""}${ajouts.coffret ? ligne(coffret.nom, boiteDe(ajouts.boite).couleur, coffret.prixAvecMontre) : ""}</ul>
          <p><span>Total, livraison gratuite</span> <strong>${prix(p.prix + plus)}</strong></p>` : "";
      }
      completer.querySelectorAll("[data-ajout]").forEach((b) => {
        const mis = ajouts[b.dataset.ajout];
        b.setAttribute("aria-pressed", String(mis));
        b.querySelector("[data-etat]").textContent = mis ? "Ajouté" : "Ajouter";
      });
      marquerBoite(completer, ajouts.coffret, ajouts.boite);
      const choix = completer.querySelector("[data-choix]");
      if (choix) {
        choix.hidden = !ajouts.port;
        choix.querySelector("[data-ajout-err]").textContent = "";
        poserPhrase(choix.querySelector("[data-phrase]"), p, nomMontre(), ajouts.coul);
        choix.querySelectorAll("[data-coul]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.coul === ajouts.coul)));
        const toutes = choix.querySelector("[data-toutes]");
        if (toutes) toutes.setAttribute("aria-pressed", String(!ajouts.coul));
      }
    };
    /* même règle que dans le formulaire : la couleur suit la montre
       tant que le client ne l'a pas choisie                         */
    const accorderAjout = () => {
      if (!ajouts.port || !ajouts.auto) return;
      const c = accordPort(p, nomMontre());
      ajouts.coul = c ? c.nom : "";
    };
    if (portefeuille || coffret) {
      const carteAjout = (cle, x, photos) => `
        <div class="ajout">
          <button type="button" class="voir-photos" data-voir="${cle}" aria-label="${cle === "port" ? "Photos du portefeuille" : "Photos du coffret cadeau"}"><img ${attrsPhoto(photos[0], "64px")} width="60" height="80" loading="lazy" decoding="async" alt=""><span aria-hidden="true">${photos.length > 1 ? "1/" + photos.length : "+"}</span></button>
          <button type="button" class="ajout-btn" data-ajout="${cle}" aria-pressed="false">
            <span><strong>${esc(x.nom)}</strong>
              <span class="ajout-prix"><b>+${prix(x.prixAvecMontre)}</b> <s>${prix(x.prix)}</s></span>
              <small>${x.prix - x.prixAvecMontre} DH de moins avec la montre</small></span>
            <em data-etat>Ajouter</em>
          </button>
          <button type="button" class="ajout-oter" data-ajout-oter="${cle}" aria-label="${cle === "port" ? "Retirer le portefeuille" : "Retirer le coffret cadeau"}"><span>Retirer</span></button>
        </div>`;
      completer.innerHTML = `
        <h2 id="completer-titre">Complétez votre montre</h2>
        <p>Dans le même colis, livraison gratuite.</p>
        ${portefeuille ? carteAjout("port", portefeuille, vues("port")) + `
        <div class="ajout-choix" data-choix role="group" aria-label="Couleur du portefeuille" hidden>
          <div class="extra-choix"><p class="choix-phrase" data-phrase aria-live="polite"></p>${btnToutes(portefeuille)}${portefeuille.couleurs.map((c) => `<button type="button" data-coul="${esc(c.nom)}" aria-pressed="false"${dispo(c) ? "" : " disabled"}><i style="${style(c)}"></i><span>${esc(c.nom)}</span></button>`).join("")}</div>
          <p class="field-error" data-ajout-err role="alert"></p>
          <p class="extra-note">${esc(portefeuille.note)}</p>
        </div>` : ""}
        ${coffret ? carteAjout("coffret", coffret, vues("coffret")) + btnsBoites() : ""}
        <div class="extras-total" data-detail aria-live="polite" hidden></div>`;
      completer.querySelectorAll("[data-voir]").forEach((b) => b.addEventListener("click", () =>
        ouvrirPhotos(vues(b.dataset.voir), b.getAttribute("aria-label"), b)));
      completer.querySelectorAll("[data-ajout]").forEach((b) => b.addEventListener("click", () => {
        ajouts[b.dataset.ajout] = !ajouts[b.dataset.ajout];
        accorderAjout();
        majAjouts();
      }));
      completer.querySelectorAll("[data-ajout-oter]").forEach((b) => b.addEventListener("click", () => {
        ajouts[b.dataset.ajoutOter] = false;
        majAjouts();
        completer.querySelector(`[data-ajout="${b.dataset.ajoutOter}"]`).focus(); /* le lien touché vient de disparaître */
      }));
      completer.querySelectorAll("[data-boite]").forEach((b) => b.addEventListener("click", () => {
        ajouts.boite = b.dataset.boite; ajouts.coffret = true; /* toucher un modèle l'ajoute */
        majAjouts();
      }));
      completer.querySelectorAll("[data-coul], [data-toutes]").forEach((b) => b.addEventListener("click", () => {
        const nom = b.dataset.coul || "";
        ajouts.coul = nom === ajouts.coul && portefeuille.couleurs.length > 1 ? "" : nom;
        ajouts.auto = false;
        majAjouts();
      }));
    }

    /* Les packs, plus bas : un toucher met les ajouts du pack à la montre
       affichée, garde sa couleur (ou prend celle du pack), et ouvre le
       formulaire. Fermé, la page garde le pack choisi.              */
    const choisirPack = (k, nom) => {
      const i = p.couleurs.findIndex((c) => c.nom === nom);
      if (i >= 0 && !(couleurChoisie && i === ci)) { ci = i; couleurChoisie = true; majCouleur(); }
      ["port", "coffret"].forEach((x) => { ajouts[x] = PACKS[k.cle].avec.includes(x); });
      accorderAjout();
      majAjouts();
      commander(k);
    };
    packs().filter((k) => k.montre === p).forEach((k) => zonePacks.querySelector(".grid").appendChild(cartePack(k, choisirPack)));

    const majCouleur = () => {
      const c = p.couleurs[ci].nom;
      /* Tant que le client n'a touché à aucune couleur, aucune n'est
         marquée comme choisie : il la choisit ici ou dans le formulaire. */
      racine.querySelector("[data-couleur]").textContent = couleurChoisie ? c : "à choisir";
      liensWa.forEach((a) => { a.href = lienWhatsApp(messageQuestion(p, couleurChoisie ? c : "")); });
      zone.querySelectorAll(".tuile").forEach((s) => s.setAttribute("aria-pressed", String(couleurChoisie && s.dataset.nom === c)));
      const choisie = couleurChoisie ? p.couleurs[ci] : null;
      const rupture = !!choisie && !dispo(choisie);
      majBoutonEpuise(racine.querySelector("[data-order]"), racine.querySelector("[data-ecrire]"), p, choisie);
      majBoutonEpuise(racine.querySelector("[data-order-barre]"), racine.querySelector("[data-ecrire-barre]"), p, choisie);
      racine.querySelectorAll("[data-epuisee]").forEach((x) => { x.hidden = !rupture; });
      racine.querySelector(".actions-duo").hidden = rupture;
      completer.hidden = rupture || !completer.children.length;
      zonePacks.querySelectorAll(".card").forEach((x) => x.suivre(couleurChoisie ? c : ""));
      zonePacks.hidden = rupture || !zonePacks.querySelector(".card");
      accorderAjout();
      majAjouts();
      racine.querySelector(".barre-wa").hidden = rupture;
      if (couleurChoisie) {
        erreurCoul.textContent = "";
        const url = new URL(window.location.href);
        url.searchParams.set("couleur", c);
        if (rupture) url.searchParams.set("epuise", "1"); else url.searchParams.delete("epuise");
        window.history.replaceState(null, "", url);
      }
      dessinerMiniatures();
      car.reset();
    };

    /* Chaque couleur montre la montre elle-même, les épuisées à la fin
       et signalées : elles se choisissent aussi (demande de Sabah). */
    const ordre = p.couleurs.map((c, i) => i).sort((a, b) => dispo(p.couleurs[b]) - dispo(p.couleurs[a]));
    ordre.forEach((i) => {
      const c = p.couleurs[i];
      const b = html(
        `<button type="button" class="tuile${dispo(c) ? "" : " est-epuisee"}${p.couleurs.some((x) => x.vignette) ? " tuile-carree" : ""}" data-nom="${esc(c.nom)}" aria-pressed="false"><img ${attrsPhoto(c.vignette || c.photos[0], "120px")} width="160" height="160" decoding="async" alt=""><span>${esc(c.nom)}</span>${dispo(c) ? "" : "<small>épuisé</small>"}</button>`
      );
      b.addEventListener("click", () => { ci = i; couleurChoisie = true; majCouleur(); });
      zone.appendChild(b);
    });

    /* Couleur choisie dans le formulaire : la page suit (photos, puces). */
    const depuisFormulaire = (nom) => {
      const i = p.couleurs.findIndex((c) => c.nom === nom);
      if (i < 0 || (couleurChoisie && i === ci)) return;
      ci = i; couleurChoisie = true; majCouleur();
    };
    const commander = (pack) =>
      ouvrirCommande(p, couleurChoisie ? p.couleurs[ci].nom : "", depuisFormulaire, ajouts, pack);
    racine.querySelector("[data-order]").addEventListener("click", () => commander());

    /* Barre du bas : visible quand les boutons de la fiche sont
       hors de l'écran (et jamais en même temps qu'eux).            */
    const barre = racine.querySelector("[data-barre]");
    barre.querySelector("[data-order-barre]").addEventListener("click", () => commander());
    barre.hidden = false;
    document.body.classList.add("a-barre-cmd");
    if ("IntersectionObserver" in window) {
      const actions = racine.querySelector(".detail-actions");
      const pied = document.querySelector(".site-footer");
      const vus = new Set();
      const obs = new IntersectionObserver((entrees) => {
        entrees.forEach((e) => (e.isIntersecting ? vus.add(e.target) : vus.delete(e.target)));
        barre.classList.toggle("is-cachee", vus.size > 0);
      });
      obs.observe(actions);
      if (pied) obs.observe(pied);
    }

    const btnPan = racine.querySelector("[data-panier]");
    if (btnPan) btnPan.addEventListener("click", function () {
      if (!couleurChoisie) {
        erreurCoul.textContent = "Choisissez d'abord une couleur.";
        zone.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (ajouts.port && !ajouts.coul) {
        completer.querySelector("[data-ajout-err]").textContent = "Choisissez la couleur du portefeuille.";
        completer.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      const mis = [p];
      Panier.ajouter(p, p.couleurs[ci].nom, 1);
      if (ajouts.port) { Panier.ajouter(portefeuille, ajouts.coul, 1); mis.push(portefeuille); }
      if (ajouts.coffret) { const b = boiteDe(ajouts.boite); Panier.ajouter(b, b.couleur, 1); mis.push(coffret); }
      confirmerAjout(racine.querySelector(".detail-actions"));
      pixel("AddToCart", {
        value: mis.reduce((s, x) => s + (x === p ? x.prix : x.prixAvecMontre), 0), currency: "MAD",
        content_type: "product", content_ids: mis.map(refProduit)
      });
      /* c'est dans le panier : la page repart sans ajout */
      ajouts.port = false; ajouts.coffret = false; ajouts.boite = ""; ajouts.coul = ""; ajouts.auto = true;
      majAjouts();
    });

    pixel("ViewContent", {
      value: p.prix,
      currency: "MAD",
      content_type: "product",
      content_ids: [refProduit(p)],
      content_name: p.nom || refProduit(p)
    });

    majCouleur();
  }

  /* ---------- Textes qui suivent data.js ----------
     Nombre de collections et prix des boîtes :
     ils se mettent à jour tout seuls quand vous modifiez data.js. */

  /* ---------- Panier ----------
     Plusieurs montres, plusieurs couleurs, une seule commande.
     L'offre porte sur TOUT le panier : chaque montre après la première
     coûte REMISE_SUPP de moins, même si ce sont des modèles différents.
     Les boîtes de rangement n'entrent pas dans le calcul.             */

  var PANIER_CLE = "mc-panier-v1";

  var Panier = {
    lignes: [],

    charger: function () {
      try {
        var brut = JSON.parse(localStorage.getItem(PANIER_CLE) || "[]");
        this.lignes = Array.isArray(brut) ? brut.filter(function (l) {
          return l && l.ref && Number(l.qte) > 0;
        }) : [];
      } catch (e) { this.lignes = []; }
      this.regler();
      return this.lignes;
    },

    /* Portefeuille et coffret : le prix « avec montre » vaut pour un de
       chaque par montre du panier. Montre retirée = prix normal.    */
    maxQte: function (l) {
      if (l.type === "portefeuille" || l.type === "coffret") return Math.max(1, this.nbMontres());
      var p = produitDe(l.ref); /* qteMax dans data.js : 1 = une seule pièce */
      return (p && p.qteMax) || 20;
    },
    nbMontres: function () {
      return this.lignes.reduce(function (s, l) { return s + (l.type === "montre" ? l.qte : 0); }, 0);
    },
    regler: function () {
      this.lignes.forEach(function (l) { if (l.type === "montre") l.qte = Math.min(l.qte, Panier.maxQte(l)); });
      var reste = { portefeuille: this.nbMontres(), coffret: this.nbMontres() };
      this.lignes.forEach(function (l) {
        if (!(l.type in reste)) return;
        var p = produitDe(l.ref);
        if (!p) return;
        l.qte = Math.min(l.qte, Panier.maxQte(l));
        var avec = prixMontreAuPanier && p.prixAvecMontre && l.qte <= reste[l.type];
        l.prix = avec ? p.prixAvecMontre : p.prix;
        if (avec) reste[l.type] -= l.qte;
      });
    },

    enregistrer: function () {
      this.regler();
      try { localStorage.setItem(PANIER_CLE, JSON.stringify(this.lignes)); } catch (e) {}
      document.dispatchEvent(new CustomEvent("panier:maj"));
    },

    ajouter: function (p, couleur, qte) {
      var n = Math.max(1, Number(qte) || 1);
      var ref = refProduit(p), coul = couleur || "";
      var trouve = null;
      for (var i=0;i<this.lignes.length;i++){
        if (this.lignes[i].ref === ref && this.lignes[i].couleur === coul) { trouve = this.lignes[i]; break; }
      }
      if (trouve) trouve.qte = Math.min(20, trouve.qte + n);
      else this.lignes.push({
        ref: ref, nom: p.nom || ref, couleur: coul,
        prix: p.prix, type: p.type || "montre", qte: n
      });
      this.enregistrer();
    },

    definirQte: function (i, qte) {
      var n = Number(qte);
      if (!this.lignes[i]) return;
      if (n <= 0) this.lignes.splice(i, 1);
      else this.lignes[i].qte = Math.min(20, n);
      this.enregistrer();
    },

    definirCouleur: function (i, couleur) {
      if (!this.lignes[i]) return;
      /* si la même montre existe déjà dans cette couleur, on fusionne */
      var l = this.lignes[i], autre = -1;
      for (var k=0;k<this.lignes.length;k++){
        if (k !== i && this.lignes[k].ref === l.ref && this.lignes[k].couleur === couleur) { autre = k; break; }
      }
      if (autre > -1){
        this.lignes[autre].qte = Math.min(20, this.lignes[autre].qte + l.qte);
        this.lignes.splice(i,1);
      } else l.couleur = couleur;
      this.enregistrer();
    },

    retirer: function (i) { this.lignes.splice(i, 1); this.enregistrer(); },
    vider: function () { this.lignes = []; this.enregistrer(); },

    nbArticles: function () {
      return this.lignes.reduce(function (s, l) { return s + l.qte; }, 0);
    },

    calcul: function () {
      var sousTotal = this.lignes.reduce(function (s, l) { return s + l.prix * l.qte; }, 0);
      var nbMontres = this.lignes.reduce(function (s, l) { return s + (l.type === "montre" ? l.qte : 0); }, 0);
      var remise = REMISE_SUPP > 0 ? REMISE_SUPP * Math.max(0, nbMontres - 1) : 0;
      return { sousTotal: sousTotal, nbMontres: nbMontres, remise: remise,
               total: Math.max(0, sousTotal - remise) };
    },

    /* une ligne lisible pour la feuille de commandes */
    resume: function () {
      return this.lignes.map(function (l) {
        return l.ref + (l.couleur ? " " + l.couleur : "") + " x" + l.qte;
      }).join(" | ");
    },

    couleurs: function () {
      return this.lignes.map(function (l) { return l.couleur; })
        .filter(Boolean).join(", ");
    }
  };

  function produitDe(ref, couleur) {
    var liste = MC.produits || [];
    /* plusieurs coffrets portent le même nom : la couleur les distingue */
    for (var k=0;k<liste.length;k++) if (liste[k].type === "coffret" && refProduit(liste[k]) === ref && liste[k].couleur === couleur) return liste[k];
    for (var i=0;i<liste.length;i++) if (refProduit(liste[i]) === ref) return liste[i];
    return null;
  }
  function couleursDe(ref) {
    var p = produitDe(ref);
    return (p && p.couleurs) ? p.couleurs.map(function (c) { return c.nom; }) : [];
  }
  function estEpuise(ref, couleur) {
    var p = produitDe(ref);
    if (!p || !p.couleurs) return false;
    for (var i=0;i<p.couleurs.length;i++) if (p.couleurs[i].nom === couleur) return !!p.couleurs[i].epuise;
    return false;
  }
  function photoDe(ref, couleur) {
    var p = produitDe(ref, couleur);
    if (!p) return "";
    if (p.couleurs) {
      for (var i=0;i<p.couleurs.length;i++){
        if (p.couleurs[i].nom === couleur && p.couleurs[i].photos && p.couleurs[i].photos.length)
          return p.couleurs[i].photos[0];
      }
      if (p.couleurs[0] && p.couleurs[0].photos) return p.couleurs[0].photos[0];
    }
    return (p.photos && p.photos[0]) || "";
  }

  /* ---------- Acces au panier ----------
     Deux portes vers la page panier : le bouton de l'en-tete, toujours
     visible meme sur telephone, et une pastille flottante qui saute
     quand on vient d'ajouter quelque chose. Pas de tiroir qui
     s'ouvre par-dessus : l'ajout se confirme, il ne detourne pas. */

  function initPanier() {
    Panier.charger();

    var ICONE_PANIER =
      '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">' +
      '<path d="M6 7h12l-1.2 11.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 7Z" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
      '<path d="M9 7a3 3 0 0 1 6 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
      "</svg>";

    /* dans l'en-tete lui-meme, pas dans la navigation : sur telephone
       la navigation est repliee et le panier y devenait invisible */
    var wrap = document.querySelector(".site-header .wrap");
    var btn = html('<a class="nav-panier" href="panier.html" aria-label="Voir le panier">' +
      ICONE_PANIER + "<span>Panier</span><b data-compte hidden>0</b></a>");
    if (wrap) {
      var bascule = wrap.querySelector(".menu-toggle");
      if (bascule) wrap.insertBefore(btn, bascule);
      else wrap.appendChild(btn);
    }

    var flot = html('<a class="pan-flot" href="panier.html" hidden aria-label="Aller au panier">' +
      ICONE_PANIER + '<span class="pan-flot-txt">Aller au panier</span>' +
      "<b data-compte2>0</b></a>");
    document.body.appendChild(flot);

    var premierRendu = true;
    function majBadge() {
      var n = Panier.nbArticles();
      [btn.querySelector("[data-compte]"), flot.querySelector("[data-compte2]")].forEach(function (b) {
        if (!b) return;
        b.textContent = String(n);
        b.hidden = n === 0;
      });
      btn.classList.toggle("a-des-articles", n > 0);
      flot.hidden = n === 0;
      if (!premierRendu && n > 0) {
        flot.classList.remove("saute");
        void flot.offsetWidth; /* relance l'animation */
        flot.classList.add("saute");
      }
      premierRendu = false;
    }

    document.addEventListener("panier:maj", majBadge);
    majBadge();
  }

  function initCadran() {
    var svg = document.querySelector(".dial-ring");
    var g = svg && svg.querySelector(".ticks");
    if (!g) return;

    var NS = "http://www.w3.org/2000/svg";
    var N = 60, R = 95;
    var LONG = { base: 7, maj: 11, min: 15, hr: 19, sec: 15 };
    var ticks = [];

    for (var i = 0; i < N; i++) {
      var a = (i / N) * Math.PI * 2 - Math.PI / 2;
      var ln = document.createElementNS(NS, "line");
      ln.setAttribute("x1", (100 + Math.cos(a) * R).toFixed(2));
      ln.setAttribute("y1", (100 + Math.sin(a) * R).toFixed(2));
      g.appendChild(ln);
      ticks.push({ el: ln, a: a, maj: i % 5 === 0 });
      poser(ticks[i], null);
    }

    /* Ce sont les graduations elles-mêmes qui donnent l'heure.
       Même couleur que les autres, simplement plus longues et plus
       épaisses : la plus grosse est l'heure, la moyenne la minute,
       et celle qui avance chaque seconde est la seconde. */
    function poser(t, role) {
      var len = role === "hr"  ? LONG.hr
              : role === "min" ? LONG.min
              : role === "sec" ? LONG.sec
              : t.maj ? LONG.maj : LONG.base;
      t.el.setAttribute("x2", (100 + Math.cos(t.a) * (R - len)).toFixed(2));
      t.el.setAttribute("y2", (100 + Math.sin(t.a) * (R - len)).toFixed(2));
      t.el.setAttribute("class", "tk" + (t.maj ? " tk-maj" : "") + (role ? " tk-" + role : ""));
    }

    var dernier = { hr: -1, min: -1, sec: -1 };

    function lire() {
      var d = new Date();
      var s = d.getSeconds();
      var m = d.getMinutes();
      var h = (d.getHours() % 12) * 5 + Math.floor(m / 12);

      if (h === dernier.hr && m === dernier.min && s === dernier.sec) return;

      /* on ne redessine que ce qui change, pas les soixante */
      [dernier.hr, dernier.min, dernier.sec].forEach(function (i) {
        if (i > -1 && ticks[i]) poser(ticks[i], null);
      });

      poser(ticks[h], "hr");
      if (m !== h) poser(ticks[m], "min");
      /* la seconde n'est plus une graduation qui saute : c'est la
         trotteuse dorée qui glisse (voir plus bas) */

      dernier.hr = h; dernier.min = m; dernier.sec = -1;
    }

    /* Chiffres autour de la lunette : les heures 1 à 12 en clair,
       l'heure en cours bien visible, et le chiffre de la minute en
       cours à côté de sa graduation (il prend la place du chiffre
       d'heure quand les deux tombent au même endroit).              */
    var RN = 106;
    var chiffres = [];
    function texte(cls, i, contenu) {
      var a = (i / N) * Math.PI * 2 - Math.PI / 2;
      var t = document.createElementNS(NS, "text");
      t.setAttribute("x", (100 + Math.cos(a) * RN).toFixed(2));
      t.setAttribute("y", (100 + Math.sin(a) * RN).toFixed(2));
      t.setAttribute("class", cls);
      t.textContent = contenu;
      g.appendChild(t);
      return t;
    }
    var ROMAINS = ["I","II","III","IIII","V","VI","VII","VIII","IX","X","XI","XII"];
    for (var hN = 1; hN <= 12; hN++) chiffres[(hN * 5) % 60] = texte("num", (hN * 5) % 60, ROMAINS[hN - 1]);
    var numMin = texte("num num-min", 0, "");
    var majChiffres = function () {
      var d = new Date(), m = d.getMinutes(), hh = d.getHours() % 12 || 12;
      var a = (m / N) * Math.PI * 2 - Math.PI / 2;
      numMin.setAttribute("x", (100 + Math.cos(a) * RN).toFixed(2));
      numMin.setAttribute("y", (100 + Math.sin(a) * RN).toFixed(2));
      numMin.textContent = (m < 10 ? "0" : "") + m;
      chiffres.forEach(function (c, i) {
        if (!c) return;
        c.setAttribute("class", "num" + ((i / 5 || 12) === hh ? " num-hr" : ""));
        c.style.visibility = i === m ? "hidden" : "";
      });
    };

    lire();
    majChiffres();
    setInterval(function () { lire(); majChiffres(); }, 250);

    /* Trotteuse dorée sur la lunette, et photo qui tourne avec elle,
       en balayage continu comme une montre automatique. Les deux
       sont calculées dans la même image, avec le même angle : le
       bracelet reste pile sur la trotteuse. AXE = angle du bracelet
       sur la photo (ACCUEIL-NOIR : bracelet horizontal, montre au
       centre). Sans transition CSS, le passage de 59 à 0 s ne se
       voit pas (360° = 0°). Visiteur qui demande moins d'animation :
       un cran par seconde.                                          */
    var trotteuse = document.createElementNS(NS, "line");
    trotteuse.setAttribute("x1", "100");
    trotteuse.setAttribute("y1", String(100 - R));
    trotteuse.setAttribute("x2", "100");
    trotteuse.setAttribute("y2", String(100 - R + LONG.sec));
    trotteuse.setAttribute("class", "tk tk-sec trotteuse");
    g.appendChild(trotteuse);

    /* Le cadran montre TOUTES les couleurs de la meilleure vente
       (data.js : vignette). Elles défilent en fondu, sans bouton
       dessous (demande de Sabah, 24 déc.).
       Même recadrage pour toutes : montre au centre, bracelet
       horizontal, donc toutes suivent la trotteuse.                */
    var premiere = document.querySelector(".dial-photo");
    var photos = premiere ? [premiere] : [];
    var calmeDefile = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var vedette = MC.produits.find(function (x) { return x.type === "montre" && x.meilleureVente; });
    var coloris = vedette ? vedette.couleurs.filter(function (c) { return c.vignette; }) : [];
    if (premiere && coloris.length) {
      var nomFichier = function (src) { return src.split("/").pop(); };
      /* la photo écrite dans la page d'abord */
      coloris.sort(function (a, b) {
        var f = nomFichier(premiere.getAttribute("src"));
        return (nomFichier(b.vignette) === f) - (nomFichier(a.vignette) === f);
      });
      if (nomFichier(coloris[0].vignette) !== nomFichier(premiere.getAttribute("src"))) poserPhoto(premiere, coloris[0].vignette);
      var n = 0;
      var montrerCoul = function (i) {
        var im = photos[i];
        if (!im) return;
        photos.forEach(function (x, k) { x.classList.toggle("visible", k === i); });
        n = i;
      };
      coloris.forEach(function (c, i) {
        if (i) {
          var im = document.createElement("img");
          im.className = "dial-photo";
          im.alt = ""; im.setAttribute("aria-hidden", "true");
          im.width = 1200; im.height = 1200; im.decoding = "async";
          premiere.parentNode.insertBefore(im, photos[photos.length - 1].nextSibling);
          photos.push(im);
        }
      });
      /* les autres couleurs ne se chargent qu'une fois la page prête */
      var charge = false;
      var charger = function () {
        if (charge) return;
        charge = true;
        photos.forEach(function (im, i) { if (i) { im.sizes = premiere.sizes; poserPhoto(im, coloris[i].vignette); } });
      };
      premiere.classList.add("dial-fondu");
      photos.forEach(function (im) { im.classList.add("dial-fondu"); });
      montrerCoul(0);
      window.addEventListener("load", function () {
        charger();
        if (calmeDefile || coloris.length < 2) return;
        setInterval(function () {
          var k = (n + 1) % coloris.length;
          if (photos[k].complete && photos[k].naturalWidth) montrerCoul(k);
        }, 5000);
      });
    }
    var AXE = 90;
    var calme = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var balayer = function () {
      var d = new Date();
      var deg = (d.getSeconds() + (calme ? 0 : d.getMilliseconds() / 1000)) * 6;
      trotteuse.setAttribute("transform", "rotate(" + deg.toFixed(2) + " 100 100)");
      var rot = "rotate(" + (deg - AXE).toFixed(2) + "deg)";
      for (var k = 0; k < photos.length; k++) photos[k].style.transform = rot;
    };
    balayer();
    if (calme) setInterval(balayer, 250);
    else (function boucle() { balayer(); requestAnimationFrame(boucle); })();
  }


  /* ---------- Page panier ----------
     Le parcours complet sur une vraie page : les articles, le
     récapitulatif, puis les coordonnées de livraison. Pas de fenêtre. */

  function envoiPanier(c) {
    if (modeTest) return Promise.resolve();
    var f = MC.formulaire, k = Panier.calcul();
    var corps = new URLSearchParams();
    [
      [f.reference, Panier.resume()],
      [f.couleur, Panier.couleurs()],
      [f.prix, k.total],
      [f.prenom, c.prenom],
      [f.nom, c.nom],
      [f.telephone, c.tel],
      [f.ville, c.ville],
      [f.adresse, c.adresse],
      [f.quantite, Panier.nbArticles()]
    ].forEach(function (p) {
      if (p[0] && String(p[1]).trim() !== "") corps.append(p[0], String(p[1]).trim());
    });
    corps.append("fvv", "1");
    corps.append("pageHistory", "0");
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var t = setTimeout(function () { ctrl && ctrl.abort(); }, 15000);
    return fetch(f.base.replace(/\/viewform.*$/, "/formResponse"), {
      method: "POST", mode: "no-cors", body: corps,
      signal: ctrl ? ctrl.signal : undefined
    }).finally(function () { clearTimeout(t); });
  }

  function initPagePanier() {
    var page = document.querySelector("[data-pg]");
    if (!page) return;
    Panier.charger();

    var vide = document.querySelector("[data-vide]"),
        lignesEl = document.querySelector("[data-lignes]"),
        cmd = document.querySelector("[data-commande]"),
        merci = document.querySelector("[data-merci]"),
        formEl = document.querySelector("[data-form]");

    formEl.innerHTML = champsHTML("pg") +
      '<div class="recap" data-recap aria-live="polite"></div>' +
      '<p class="field-error order-send-error" role="alert"></p>' +
      '<button type="submit" class="btn btn-solid btn-achat pg-envoyer">Commander</button>' +
      '<p class="order-fine">Prix final, rien à payer maintenant. Nous vous envoyons un message WhatsApp pour confirmer, puis vous payez au livreur.</p>';

    initListeVille(formEl, "pg");

    var suite = merci && merci.querySelector("[data-suite]");
    if (suite) suite.innerHTML = suiteCommande("data-merci-wa");

    var err = formEl.querySelector(".order-send-error"),
        bouton = formEl.querySelector(".pg-envoyer"),
        envoye = false;

    function dessiner() {
      if (envoye) return;
      var n = Panier.lignes.length;
      vide.hidden = n > 0;
      page.hidden = n === 0;
      cmd.hidden = n === 0;
      if (!n) return;

      lignesEl.innerHTML = Panier.lignes.map(function (l, i) {
        var cols = couleursDe(l.ref), ph = photoDe(l.ref, l.couleur);
        return '<div class="pg-art">' +
          (ph ? '<img class="pg-img" ' + attrsPhoto(ph, TAILLE.mini) + ' alt="" loading="lazy">' : '<span class="pg-img"></span>') +
          '<div class="pg-info">' +
            "<h3>" + esc(l.nom) + "</h3>" +
            '<p class="pg-prix">' + prix(l.prix) + " l'unité</p>" +
            (cols.length
              ? '<label class="pan-coul"><span>Couleur</span><select data-coul="' + i + '">' +
                cols.map(function (c) {
                  var ep = estEpuise(l.ref, c);
                  return '<option value="' + esc(c) + '"' + (c === l.couleur ? " selected" : "") + (ep && c !== l.couleur ? " disabled" : "") + ">" + esc(c) + (ep ? " (épuisé)" : "") + "</option>";
                }).join("") + "</select></label>"
              : l.couleur ? '<p class="pg-prix">' + esc(l.couleur) + "</p>" : "") +
            '<div class="pan-qte">' +
              '<button type="button" data-moins="' + i + '" aria-label="Retirer un">&minus;</button>' +
              "<span>" + l.qte + "</span>" +
              '<button type="button" data-plus="' + i + '" aria-label="Ajouter un"' + (l.qte >= Panier.maxQte(l) ? " disabled" : "") + '>+</button>' +
              '<button type="button" class="pan-sup" data-sup="' + i + '">Retirer</button>' +
            "</div>" +
          "</div>" +
          '<strong class="pg-total">' + prix(l.prix * l.qte) + "</strong>" +
        "</div>";
      }).join("");

      formEl.querySelector("[data-recap]").innerHTML = recapPanier(true);
    }

    formEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sup]");
      if (b) Panier.retirer(+b.getAttribute("data-sup"));
    });

    lignesEl.addEventListener("click", function (e) {
      var t = e.target.closest("[data-moins],[data-plus],[data-sup]");
      if (!t) return;
      var i;
      if (t.hasAttribute("data-moins")) { i = +t.getAttribute("data-moins"); Panier.definirQte(i, Panier.lignes[i].qte - 1); }
      else if (t.hasAttribute("data-plus")) { i = +t.getAttribute("data-plus"); Panier.definirQte(i, Panier.lignes[i].qte + 1); }
      else Panier.retirer(+t.getAttribute("data-sup"));
    });
    lignesEl.addEventListener("change", function (e) {
      var s = e.target.closest("[data-coul]");
      if (s) Panier.definirCouleur(+s.getAttribute("data-coul"), s.value);
    });

    document.addEventListener("panier:maj", dessiner);
    dessiner();

    if (Panier.lignes.length) {
      var kk = Panier.calcul();
      pixel("InitiateCheckout", {
        value: kk.total, currency: "MAD", content_type: "product",
        content_ids: Panier.lignes.map(function (l) { return l.ref; }),
        num_items: Panier.nbArticles()
      });
    }

    formEl.addEventListener("submit", function (e) {
      e.preventDefault();
      var pays = formEl.elements.pays ? formEl.elements.pays.value : "MA";
      var vals = {}, premier = null;
      CHAMPS.forEach(function (c) {
        var champ = formEl.elements[c.id], val = champ.value.trim();
        vals[c.id] = val;
        var ok = c.id === "tel" ? telValide(pays, val) : val.length > 1;
        champ.setAttribute("aria-invalid", String(!ok));
        formEl.querySelector("#pg-" + c.id + "-err").textContent = ok ? "" : (c.id === "tel" ? erreurTel(pays) : c.erreur);
        if (!ok && !premier) premier = champ;
      });
      if (premier) {
        pixelPerso("FormulaireErreur", {
          champs: [].slice.call(formEl.querySelectorAll('[aria-invalid="true"]')).map(function (x) { return x.name; }).join(",")
        });
        premier.focus();
        return;
      }

      var nomC = separerNom(vals.client);
      var c = {
        client: vals.client, prenom: nomC.prenom, nom: nomC.nom,
        tel: numeroInternational(pays, vals.tel) || vals.tel,
        ville: vals.ville, adresse: vals.adresse
      };
      var k = Panier.calcul();
      var refs = Panier.lignes.map(function (l) { return l.ref; });
      var contenus = Panier.lignes.map(function (l) { return { id: l.ref, quantity: l.qte }; });
      var nb = Panier.nbArticles();
      var lienMerci = lienWhatsApp(
        T("Bonjour MC Watches, je commande :") + "\n" +
        Panier.lignes.map(function (l) {
          return "• " + (l.type === "montre" ? nomClientRef(l.ref) : T(l.nom)) + (l.couleur ? " " + T(l.couleur) : "") + " x" + l.qte + " : " + TPL("{prix} DH", { prix: l.prix * l.qte });
        }).join("\n") +
        (k.remise > 0 ? "\n" + TPL("Offre lot : -{prix} DH", { prix: k.remise }) : "") +
        "\n" + T("Livraison gratuite") +
        "\n" + TPL("Total : {total} DH", { total: k.total }) +
        "\n\n" + TPL("Nom : {client}", { client: c.client }) +
        "\n" + TPL("Téléphone : {tel}", { tel: c.tel }) +
        "\n" + TPL("Ville : {ville}", { ville: c.ville }) +
        "\n" + TPL("Adresse : {adresse}", { adresse: c.adresse }));

      err.textContent = "";
      bouton.disabled = true;
      bouton.textContent = "Envoi en cours…";

      envoiPanier(c).then(function () {
        pixel("Purchase", {
          value: k.total, currency: "MAD", content_type: "product",
          content_ids: refs, contents: contenus, num_items: nb
        });
        var wa = merci.querySelector("[data-merci-wa]");
        if (wa) wa.href = enConfirmation(lienMerci);
        if (modeTest && !merci.querySelector("[data-test-note]")) {
          var note = document.createElement("p");
          note.setAttribute("data-test-note", "");
          note.textContent = "Mode test : rien n'a été envoyé. Aucune ligne dans vos commandes, aucun évènement chez Meta.";
          note.style.cssText = "background:#1d1d1d;color:#fff;padding:9px 12px;border-radius:4px;font-size:13px";
          merci.insertBefore(note, merci.children[1] || null);
        }
        envoye = true;
        merci.querySelector("[data-merci-recap]").innerHTML = recapPanier(false);
        Panier.vider();
        page.hidden = true; cmd.hidden = true; vide.hidden = true;
        merci.hidden = false;
        merci.scrollIntoView({ behavior: "smooth", block: "start" });
      }).catch(function () {
        err.textContent = "L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez.";
      }).finally(function () {
        bouton.disabled = false;
        bouton.textContent = "Commander";
      });
    });
  }

  function initMeilleureVente() {
    const p = MC.produits.find((x) => x.type === "montre" && x.meilleureVente);
    document.querySelectorAll("[data-meilleure-vente]").forEach((a) => {
      if (!p) { a.remove(); return; }
      a.href = `produit.html?ref=${encodeURIComponent(p.reference)}`;
      a.textContent = "Meilleure vente";
    });
  }

  function initAuto() {
    const montres = MC.produits.filter((p) => p.type === "montre");
    const boites = MC.produits.filter((p) => p.type === "boite");
    /* Aucun portefeuille à vendre : le lien disparaît des menus. */
    const ports = visibles("portefeuille");
    const enVente = ports.length > 0;
    document.querySelectorAll("[data-lien-portefeuilles]").forEach((a) => { a.hidden = !enVente; });
    document.querySelectorAll("[data-si]").forEach((s) => { s.hidden = !visibles(s.dataset.si).length; });
    /* Page pas encore en vente : le visiteur va vers les montres. */
    if (!enVente && document.querySelector('[data-si="portefeuille"]')) location.replace("produits.html");
    initVideosDossiers();
    initPacks();
    document.querySelectorAll('[data-auto="portefeuille-avec-montre"]').forEach((e) => {
      const p = ports.find((x) => x.prixAvecMontre);
      e.hidden = !p || !extrasActifs;
      if (p) e.textContent = `Avec une montre, le portefeuille est à ${prix(p.prixAvecMontre)} au lieu de ${prix(p.prix)} : cochez-le dans le formulaire de la montre.`;
    });
    document.querySelectorAll('[data-auto="coffret-avec-montre"]').forEach((e) => {
      const p = visibles("coffret").find((x) => x.prixAvecMontre && !x.epuise);
      e.hidden = !p || !extrasActifs;
      if (p) e.textContent = `Avec une montre, le coffret cadeau est à ${prix(p.prixAvecMontre)} au lieu de ${prix(p.prix)} : cochez-le dans le formulaire de la montre.`;
    });
    const mots = ["zéro", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];

    document.querySelectorAll('[data-auto="nb-collections"]').forEach((e) => {
      let t = mots[montres.length] || String(montres.length);
      if (e.hasAttribute("data-cap")) t = t.charAt(0).toUpperCase() + t.slice(1);
      e.textContent = t;
    });

    document.querySelectorAll('[data-auto="boites-prix"]').forEach((ul) => {
      if (!boites.length) return;
      ul.innerHTML = boites
        .map((p) => `<li><span>${esc(p.nomCourt || p.nom)}</span><strong>${prix(p.prix)}</strong></li>`)
        .join("");
    });
  }

  /* ---------- Bouton WhatsApp flottant ----------
     Il se masque quand l'en-tête d'accueil, le contact ou le pied de page est visible. */

  function initFloat() {
    const bouton = document.querySelector(".wa-float");
    const cibles = document.querySelectorAll(".hero, #contact, .site-footer");
    if (!bouton || !cibles.length || !("IntersectionObserver" in window)) return;
    const visibles = new Set();
    const obs = new IntersectionObserver((entrees) => {
      entrees.forEach((e) => (e.isIntersecting ? visibles.add(e.target) : visibles.delete(e.target)));
      bouton.classList.toggle("is-hidden", visibles.size > 0);
    });
    cibles.forEach((c) => obs.observe(c));
  }

  /* ---------- Bandeau d'infos défilant ----------
     Les infos du bandeau défilent lentement, en boucle. Le défilement
     s'arrête au survol, et n'existe pas du tout si le visiteur a demandé
     « réduire les animations » (le bandeau reste alors fixe).
     Pour changer la vitesse : modifiez VITESSE (pixels par seconde).   */

  function initBandeau() {
    const VITESSE = 28;
    const bandeau = document.querySelector(".promo");
    const liste = bandeau && bandeau.querySelector(".promo-list");
    if (!liste) return;
    const calme = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    if (calme && calme.matches) return;

    const original = liste.cloneNode(true);
    let piste = null;

    const construire = () => {
      if (piste) piste.remove();
      bandeau.classList.remove("is-marquee");
      liste.style.display = "";

      // Largeur d'un groupe d'infos, puis nombre de copies pour remplir l'écran.
      bandeau.classList.add("is-marquee");
      const probe = original.cloneNode(true);
      probe.classList.add("promo-measure");
      bandeau.appendChild(probe);
      const largeur = probe.getBoundingClientRect().width;
      probe.remove();
      if (!largeur) { bandeau.classList.remove("is-marquee"); return; }

      const copies = Math.ceil(bandeau.clientWidth / largeur) + 1;
      piste = document.createElement("div");
      piste.className = "promo-track";
      piste.style.setProperty("--shift", `${largeur}px`);
      piste.style.setProperty("--duree", `${(largeur / VITESSE).toFixed(1)}s`);
      for (let i = 0; i < copies; i++) {
        const c = original.cloneNode(true);
        if (i > 0) c.setAttribute("aria-hidden", "true");
        piste.appendChild(c);
      }
      liste.style.display = "none";
      bandeau.appendChild(piste);
    };

    construire();
    let t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(construire, 200); });
  }

  /* ---------- Démarrage ---------- */

  initPixel();
  badgeModeTest();
  initPanier();
  initPagePanier();
  initCadran();
  initAuto();
  initMeilleureVente();
  initFloat();
  initBandeau();
  initMenu();
  initCatalogue();
  initAvis();
  initFiche();
})();
