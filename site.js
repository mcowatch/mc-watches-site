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

  /* ---------- Envoi d'une commande, avec accusé de réception ----------
     Avant : la commande partait vers le formulaire Google en mode
     « no-cors » : le site ne pouvait pas savoir si elle était arrivée,
     et le pixel comptait un « Purchase » même quand la ligne n'arrivait
     jamais dans la feuille.

     Maintenant (dès que MC.commandes.webapp est rempli dans data.js) :
     - chaque commande reçoit un numéro unique (ex. MC-261219-K3F9QZ) ;
     - elle part vers le script de la feuille, qui la dépose dans le même
       formulaire Google (mêmes colonnes, même numéro de ligne) et répond
       « reçue » ;
     - le pixel « Purchase » ne part QUE sur cette réponse, avec le même
       numéro (eventID) que l'évènement serveur : Meta ne compte qu'une
       commande ;
     - sans réponse : la commande est quand même postée à l'ancienne
       (copie de secours, sans pixel) et le client voit le bouton
       « Commander sur WhatsApp » avec sa commande déjà écrite.

     MC.commandes.webapp vide = exactement l'ancien fonctionnement.     */

  const nouvelIdCommande = () => {
    const d = new Date();
    const p2 = (n) => String(n).padStart(2, "0");
    const lettres = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    const alea = (window.crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint8Array(6)) : null;
    for (let i = 0; i < 6; i++) s += lettres[(alea ? alea[i] : Math.floor(Math.random() * 256)) % lettres.length];
    return "MC-" + String(d.getFullYear()).slice(2) + p2(d.getMonth() + 1) + p2(d.getDate()) + "-" + s;
  };

  const lireCookie = (nom) => {
    const m = document.cookie.match(new RegExp("(?:^|; )" + nom + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  };

  /* fbclid de la publicité : gardé dès l'arrivée sur le site, pour le
     cas où le cookie _fbc du pixel n'existe pas (bloqueur, Safari).   */
  const CLE_FBC = "mc-fbc";
  (function garderFbclid() {
    try {
      const id = new URLSearchParams(window.location.search).get("fbclid");
      if (id) localStorage.setItem(CLE_FBC, "fb.1." + Date.now() + "." + id);
    } catch (e) { /* stockage bloqué : tant pis */ }
  })();
  const valeurFbc = () => {
    const c = lireCookie("_fbc");
    if (c) return c;
    try { return localStorage.getItem(CLE_FBC) || ""; } catch (e) { return ""; }
  };

  /* Ancien envoi, inchangé : formulaire Google, sans réponse lisible. */
  const posterFormulaireGoogle = (cmd) => {
    const f = MC.formulaire;
    const corps = new URLSearchParams();
    [
      [f.reference, cmd.reference],
      [f.couleur, cmd.couleur],
      [f.prix, cmd.prix],
      [f.prenom, cmd.prenom],
      [f.nom, cmd.nom],
      [f.telephone, cmd.tel],
      [f.ville, cmd.ville],
      [f.adresse, cmd.adresse],
      [f.quantite, cmd.quantite]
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

  /* Un essai vers le script de la feuille. Réussit seulement si le
     script répond {ok:true}. Corps en texte simple : pas de « preflight »,
     le script Google y répond sans réglage particulier.               */
  const essaiScript = (url, cmd, delai) => {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const minuteur = setTimeout(() => ctrl && ctrl.abort(), delai);
    return fetch(url, {
      method: "POST",
      body: JSON.stringify(cmd),
      redirect: "follow",
      signal: ctrl ? ctrl.signal : undefined
    })
      .then((r) => r.json())
      .then((rep) => {
        if (!rep || rep.ok !== true) throw new Error((rep && rep.erreur) || "refusée");
        return rep;
      })
      .finally(() => clearTimeout(minuteur));
  };

  /* cmd : { id, reference, couleur, prix, prenom, nom, tel, ville,
             adresse, quantite, contents:[{id, quantity}] }
     Résout { confirme: true } quand la feuille a la commande,
     { confirme: false } si on n'a pu faire que l'ancien envoi (sans
     savoir s'il est arrivé : comme avant, sans pixel).
     Rejette si rien n'a pu partir (pas de réseau).                    */
  const envoyerCommandeConfirmee = (cmd) => {
    const url = String((MC.commandes && MC.commandes.webapp) || "").trim();
    if (!url) {
      return posterFormulaireGoogle(cmd).then(() => ({ confirme: true, ancien: true }));
    }
    const donnees = Object.assign({}, cmd, {
      fbp: lireCookie("_fbp"),
      fbc: valeurFbc(),
      ua: navigator.userAgent,
      page: window.location.href.split("#")[0],
      langue: document.documentElement.lang || ""
    });
    /* Deux essais avec le MÊME numéro : le script ignore un doublon. */
    return essaiScript(url, donnees, 20000)
      .catch(() => essaiScript(url, donnees, 20000))
      .then(() => ({ confirme: true }))
      .catch(() => posterFormulaireGoogle(cmd).then(() => ({ confirme: false })));
  };

  /* Purchase du navigateur, avec le numéro de commande comme eventID :
     l'évènement serveur porte le même, Meta n'en garde qu'un.        */
  const pixelAchat = (idCmd, donnees) => {
    if (typeof window.fbq === "function") window.fbq("track", "Purchase", donnees, { eventID: idCmd });
  };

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

  const economie = (p, qte) => p.prix * Math.max(1, Number(qte) || 1) - prixTotal(p, qte);

  /* ---------- Photos légères ----------
     _outils/photos.py crée à côté de chaque photo JPG deux copies WebP
     (NOIR1-800.webp et NOIR1-1200.webp). On les propose au navigateur,
     qui prend la plus petite suffisante pour l'écran : la largeur
     affichée lui est donnée par l'attribut sizes de chaque image.
     Si une copie manque (script oublié), on retombe sur la photo JPG.  */

  const TAILLE = {
    carte: "(max-width: 640px) calc(100vw - 32px), (max-width: 1000px) 50vw, 380px",
    fiche: "(max-width: 820px) 100vw, 580px",
    autre: "(max-width: 640px) 50vw, 280px",
    mini: "120px"
  };

  const versionsWebp = (src) => {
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
          { reference: p.reference, couleur: T(couleur), prix: p.prix })
      : TPL("Bonjour MC Watches, je commande {produit} à {prix} DH. Je vous envoie mon nom, mon téléphone, ma ville et mon adresse.",
          { produit: T(p.nom), prix: p.prix });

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

  const messageDetaille = (p, couleur, qte, f) =>
    [
      T("Bonjour MC Watches, je souhaite passer commande :"),
      "",
      TPL("Produit : {produit}", { produit: T(p.nom) }),
      couleur ? TPL("Couleur : {couleur}", { couleur: T(couleur) }) : null,
      TPL("Quantité : {qte}", { qte: qte }),
      TPL("Prix : {prix} DH (livraison gratuite)", { prix: p.prix }),
      TPL("Total : {total} DH", { total: prixTotal(p, qte) }),
      "",
      TPL("Nom : {client}", { client: f.client }),
      TPL("Téléphone : {tel}", { tel: f.tel }),
      TPL("Ville : {ville}", { ville: f.ville }),
      TPL("Adresse : {adresse}", { adresse: f.adresse }),
      "",
      T("Merci de confirmer ma commande.")
    ].filter((l) => l !== null).join("\n");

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
    { id: "ville", label: "Ville", auto: "address-level2", cap: "words", erreur: "Indiquez votre ville." },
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
          : `<input id="${pfx}-${c.id}" name="${c.id}" type="${c.type || "text"}" autocomplete="${c.auto}" enterkeyhint="next"${c.cap ? ` autocapitalize="${c.cap}"` : ""} ${c.type === "tel" ? 'inputmode="tel"' : ""} required aria-describedby="${pfx}-${c.id}-aide ${pfx}-${c.id}-err">`}
        <p class="field-help" id="${pfx}-${c.id}-aide"><span data-aide-txt>${c.aide || ""}</span>${c.pays ? ` <button type="button" class="lien-pays" data-autre-pays>Numéro étranger ?</button>` : ""}</p>
        <p class="field-error" id="${pfx}-${c.id}-err" role="alert"></p>
      </div>`).join("");
  }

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

          <!-- Le bouton reste collé en bas de la fenêtre : sur téléphone
               le client le voit pendant toute la saisie.             -->
          <div class="order-pied">
            <p class="field-error order-send-error" role="alert"></p>
            <button type="submit" class="btn btn-solid btn-achat order-submit">Commander</button>
          </div>
          <p class="order-fine">Prix final, rien à payer maintenant. Nous vous envoyons un message WhatsApp pour confirmer, puis vous payez au livreur.</p>
          <p class="order-alt" hidden><a data-alt-wa target="_blank" rel="noopener">Commander sur WhatsApp à la place</a></p>
        </form>

        <div class="order-done" hidden>
          <div class="order-head">
            <h2 id="order-done-title">Commande envoyée</h2>
            <button type="button" class="order-close" aria-label="Fermer">${ICON_CLOSE}</button>
          </div>
          <div class="order-recap"></div>
          <p>Merci, votre commande est enregistrée.</p>
          <p>Nous vous envoyons très vite un message WhatsApp pour la confirmer. Vous payez au livreur à la réception.</p>
          <p class="order-fine order-fine-tight">Notre numéro WhatsApp : <span dir="ltr" data-pas-de-traduction>${esc(MC.whatsappAffiche)}</span></p>
          <button type="button" class="btn btn-solid order-close-2">Fermer</button>
          <p class="order-fine order-fine-tight">Pas de nouvelles de notre part ?</p>
          <a class="btn btn-ghost" data-open-wa target="_blank" rel="noopener">Nous écrire sur WhatsApp</a>
        </div>
      </dialog>`);

    document.body.appendChild(el);
    const form = el.querySelector("form");
    const done = el.querySelector(".order-done");
    const resume = el.querySelector(".order-summary");
    const etat = { p: null, couleur: "", panier: false };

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
             <div class="oc-photo" data-coul-photo>${cDe(couleur) ? `<img ${attrsPhoto(cDe(couleur).vignette || cDe(couleur).photos[0], "96px")} width="160" height="160" decoding="async" alt="${esc(p.nom)} ${esc(couleur)}">` : "<span>?</span>"}</div>
             <div class="oc-choix">
               <label for="of-coul">Couleur</label>
               <div class="oc-select">
                 <i class="coul-rond" data-coul-rond${cDe(couleur) ? ` style="${style(cDe(couleur))}"` : ""}></i>
                 <select id="of-coul" name="coul" required>
                   <option value=""${couleur ? "" : " selected"}>Choisir</option>
                   ${p.couleurs.map((c) => `<option value="${esc(c.nom)}"${dispo(c) ? "" : " disabled"}${c.nom === couleur ? " selected" : ""}>${esc(c.nom)}${dispo(c) ? "" : " (épuisé)"}</option>`).join("")}
                 </select>
               </div>
             </div>
           </div>`
        : "";
      resume.innerHTML = `
        <p class="order-product"><strong>${esc(p.nom)}</strong>${couleur && !choixCouleur ? `<span>${esc(couleur)}</span>` : ""}</p>
        ${choixCouleur}
        ${choixCouleur ? '<p class="field-error" id="of-coul-err" role="alert"></p>' : ""}
        <div class="order-choix sans-coul">
          <div class="oc-qte">
            <label for="of-qte">Quantité</label>
            <select id="of-qte" name="qte">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">${n}</option>`).join("")}</select>
          </div>
        </div>
        ${offreLot(p) ? `<p data-offre hidden style="margin:6px 0 0;font-weight:600"></p>` : ""}
        <div class="order-line-tot order-tot-fiche">
          <span>Livraison gratuite. Paiement à la livraison.</span>
          <strong data-total>${prix(p.prix)}</strong>
        </div>`;

      const majTotal = (qte) => {
        resume.querySelector("[data-total]").textContent = prix(prixTotal(p, qte));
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
        cadre.innerHTML = c ? `<img ${attrsPhoto(c.vignette || c.photos[0], "96px")} width="160" height="160" decoding="async" alt="${esc(p.nom)} ${esc(nom)}">` : "<span>?</span>";
        const rond = resume.querySelector("[data-coul-rond]");
        rond.setAttribute("style", c ? style(c) : "");
        selCoul.removeAttribute("aria-invalid");
        resume.querySelector(".oc-coul").classList.remove("is-erreur");
        resume.querySelector("#of-coul-err").textContent = "";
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
          return "• " + l.ref + (l.couleur ? " " + T(l.couleur) : "") + " x" + l.qte;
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
      return lienWhatsApp(complet ? messageDetaille(p, couleur, c.qte, c) : messageCommande(p, couleur));
    };

    // Le lien WhatsApp (option « je préfère ») est recalculé juste avant
    // l'ouverture, avec les dernières informations saisies.
    const lienAlt = el.querySelector("[data-alt-wa]");
    ["pointerdown", "focus", "click"].forEach((ev) =>
      lienAlt.addEventListener(ev, () => { lienAlt.href = lienWa(); })
    );

    const boutonEnvoi = form.querySelector(".order-submit");
    const erreurEnvoi = form.querySelector(".order-send-error");

    /* Prépare la commande et l'envoie (voir envoyerCommandeConfirmee).
       Le numéro de commande reste le même tant que la fenêtre est
       ouverte : un deuxième clic sur Commander ne fait pas de doublon. */
    const envoyerCommande = (c) => {
      /* En mode test (?notrack=1) la commande n'est envoyée nulle part :
         ni au formulaire Google, ni au pixel. Vous pouvez essayer tout le
         parcours sans salir votre feuille de commandes.                 */
      if (modeTest) return Promise.resolve({ confirme: true, test: true });

      const { p, couleur } = etat;

      /* Un panier tient dans les mêmes champs : la référence porte le
         détail lisible, le prix porte le total, la quantité le nombre
         d'articles. Rien à changer dans le formulaire Google.        */
      let ref, coul, montant, nb, contenus;
      if (etat.panier) {
        const k = Panier.calcul();
        ref = Panier.resume(); coul = Panier.couleurs();
        montant = k.total; nb = Panier.nbArticles();
        contenus = Panier.lignes.map(function (l) { return { id: l.ref, quantity: l.qte }; });
      } else {
        ref = p.reference; coul = couleur || p.couleur || "";
        montant = prixTotal(p, c.qte); nb = c.qte;
        contenus = [{ id: refProduit(p), quantity: c.qte }];
      }
      if (!etat.idCommande) etat.idCommande = nouvelIdCommande();
      return envoyerCommandeConfirmee({
        id: etat.idCommande,
        reference: ref, couleur: coul, prix: montant,
        prenom: c.prenom, nom: c.nom, tel: c.tel,
        ville: c.ville, adresse: c.adresse, quantite: nb,
        contents: contenus
      });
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
      const liste = [...form.querySelectorAll("input, textarea")].filter((x) => !x.hidden && x.type !== "hidden");
      const i = liste.indexOf(e.target);
      if (i >= 0 && i < liste.length - 1) {
        e.preventDefault();
        liste[i + 1].focus();
      }
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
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
        premier.focus();
        return;
      }

      const c = saisie();
      valeurs.client = c.client;
      const recap = done.querySelector(".order-recap");
      if (etat.panier) {
        const k = Panier.calcul();
        recap.innerHTML = '<ul class="order-panier">' + Panier.lignes.map(function (l) {
          return "<li><span>" + esc(l.nom) + (l.couleur ? " · " + esc(l.couleur) : "") + " <b>&times;" + l.qte + "</b></span></li>";
        }).join("") + '</ul><div class="order-line order-line-tot"><span>Total</span><strong>' + prix(k.total) + "</strong></div>";
      } else {
        recap.innerHTML = `<ul class="order-panier"><li><span>${esc(etat.p.nom)}${etat.couleur ? " · " + esc(etat.couleur) : ""} <b>&times;${c.qte}</b></span></li></ul>
          <div class="order-line order-line-tot"><span>Total</span><strong>${prix(prixTotal(etat.p, c.qte))}</strong></div>`;
      }
      done.querySelector("[data-open-wa]").href = etat.panier
        ? lienWa()
        : lienWhatsApp(messageDetaille(etat.p, etat.couleur, c.qte, valeurs));
      erreurEnvoi.textContent = "";
      boutonEnvoi.disabled = true;
      boutonEnvoi.textContent = "Envoi en cours…";

      envoyerCommande(c)
        .then((r) => {
          if (!r.confirme) {
            /* Le script de la feuille n'a pas répondu : copie de secours
               partie à l'ancienne, mais rien ne prouve qu'elle est
               arrivée. Pas de pixel ; le client peut assurer sur WhatsApp. */
            pixelPerso("CommandeNonConfirmee", { id: etat.idCommande });
            erreurEnvoi.textContent =
              "Nous n'avons pas pu confirmer la réception de votre commande. Pour être sûr, envoyez-la aussi sur WhatsApp (elle est déjà écrite) :";
            lienAlt.href = lienWa();
            const alt0 = lienAlt.closest(".order-alt");
            if (alt0) alt0.hidden = false;
            return;
          }
          const idCmd = etat.idCommande || nouvelIdCommande();
          if (etat.panier) {
            const k = Panier.calcul();
            pixelAchat(idCmd, {
              value: k.total,
              currency: "MAD",
              content_type: "product",
              content_ids: Panier.lignes.map(function (l) { return l.ref; }),
              contents: Panier.lignes.map(function (l) { return { id: l.ref, quantity: l.qte }; }),
              num_items: Panier.nbArticles(),
              order_id: idCmd
            });
            Panier.vider();
          } else {
            pixelAchat(idCmd, {
              value: prixTotal(etat.p, c.qte),
              currency: "MAD",
              content_type: "product",
              content_ids: [refProduit(etat.p)],
              contents: [{ id: refProduit(etat.p), quantity: c.qte }],
              order_id: idCmd
            });
          }
          etat.idCommande = "";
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
          done.querySelector(".btn").focus();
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
      dessiner();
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
      etat.idCommande = "";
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
      ouvrir(p, couleur, surCouleur) {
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
     la couleur choisie dans le formulaire à la page.               */
  function ouvrirCommande(p, couleur, surCouleur) {
    if (!dlg) dlg = creerDialogue();
    if (!dlg.supporte) {
      window.open(lienWhatsApp(messageCommande(p, couleur)), "_blank", "noopener");
      return;
    }
    dlg.ouvrir(p, couleur, surCouleur);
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

  /* ---------- Carrousel (partagé par les cartes et la fiche) ----------
     Gère : flèches, balayage tactile, flèches clavier, compteur.      */

  function carrousel({ media, image, compteur, photos, alt, onChange }) {
    let index = 0;

    const afficher = () => {
      const liste = photos();
      if (!liste.length) return;
      if (index >= liste.length) index = 0;
      poserPhoto(image, liste[index]);
      image.alt = `${alt()} - photo ${index + 1} sur ${liste.length}`;
      compteur.textContent = `${index + 1} / ${liste.length}`;
      if (onChange) onChange(index);
    };

    const aller = (delta) => {
      const n = photos().length;
      if (!n) return;
      index = (index + delta + n) % n;
      afficher();
    };

    const allerA = (i) => {
      index = i;
      afficher();
    };

    media.querySelector(".car-prev").addEventListener("click", () => aller(-1));
    media.querySelector(".car-next").addEventListener("click", () => aller(1));

    media.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { aller(-1); e.preventDefault(); }
      if (e.key === "ArrowRight") { aller(1); e.preventDefault(); }
    });

    let x0 = 0;
    media.addEventListener("touchstart", (e) => { x0 = e.changedTouches[0].clientX; }, { passive: true });
    media.addEventListener("touchend", (e) => {
      const ecart = e.changedTouches[0].clientX - x0;
      if (Math.abs(ecart) >= 45) aller(ecart < 0 ? 1 : -1);
    }, { passive: true });

    return { afficher, reset: () => allerA(0), allerA };
  }

  /* Les photos communes (les coloris ensemble) suivent chaque couleur,
     sauf celle qui dit sansCommunes : elle n'y figure pas.           */
  function communes(p, c) {
    return c && c.sansCommunes ? [] : (p.photosCommunes || []);
  }

  /* ---------- Carte produit (accueil et page produits) ---------- */

  function creerCarte(p) {
    const avecCouleurs = p.type === "montre";
    let ci = 0;
    // Tant que le client n'a pas clique une couleur, on montre les deux coloris d'abord.
    let couleurChoisie = false;

    const photos = () =>
      avecCouleurs ? (couleurChoisie
            ? [...p.couleurs[ci].photos, ...communes(p, p.couleurs[ci])]
            : [...communes(p, p.couleurs[ci]), ...p.couleurs[ci].photos]) : p.photos;
    const alt = () => (avecCouleurs ? `${p.nom}, ${p.couleurs[ci].nom}` : p.nom);

    const pastilles = avecCouleurs
      ? `<div class="swatch-group">
           <p class="swatch-label">Couleur : <strong data-couleur></strong></p>
           <div class="swatches" role="group" aria-label="Choisir une couleur"></div>
         </div>`
      : "";

    /* Le panier passe en premier et en bouton plein : c'est l'action
       qu'on veut voir choisie. Commander reste possible d'un seul clic. */
    /* Trois actions, dans l'ordre où on les choisit : le panier d'abord
       et en bouton plein, « Commander » juste dessous pour qui veut
       cette seule montre tout de suite, puis les détails. Tous de la
       même taille : « Voir les détails » se voyait à peine en petit
       lien. Seul « Commander » est plein et doré : l'or veut dire
       « acheter » partout sur le site (décision de Sabah, 19 déc.).                                          */
    const actions = avecCouleurs
      ? `<button type="button" class="btn btn-solid btn-achat" data-order>Commander</button>
         <button type="button" class="btn btn-ghost" data-panier>Ajouter au panier</button>
         <a class="btn btn-ghost" data-details>Voir les détails</a>`
      : `<button type="button" class="btn btn-solid btn-achat" data-order>Commander</button>
         <button type="button" class="btn btn-ghost" data-panier>Ajouter au panier</button>
         <a class="btn btn-ghost" data-wa target="_blank" rel="noopener">Poser une question</a>`;

    const carte = html(`
      <article class="card">
        <div class="card-media" tabindex="0" role="group" aria-roledescription="carrousel" aria-label="Photos : ${esc(p.nom)}">
          ${p.meilleureVente ? '<span class="badge-vente">Meilleure vente</span>' : ""}
          <img class="card-img" width="1600" height="1200" sizes="${TAILLE.carte}" loading="lazy" decoding="async" alt="">
          <button type="button" class="car-btn car-prev" aria-label="Photo précédente">${ICON_PREV}</button>
          <button type="button" class="car-btn car-next" aria-label="Photo suivante">${ICON_NEXT}</button>
          <span class="count" aria-live="polite"></span>
        </div>
        <div class="card-body">
          <p class="card-ref">${esc(p.motcle || p.categorie || "")}</p>
          <h3 class="card-title">${esc(p.nom)}</h3>
          <p class="card-price">${prix(p.prix)}</p>
          <p class="card-delivery">Livraison gratuite</p>
          ${pastilles}
          <div class="card-actions">${actions}</div>
        </div>
      </article>`);

    const media = carte.querySelector(".card-media");
    const mettreAJourLiens = () => {
      const c = avecCouleurs ? p.couleurs[ci].nom : "";
      if (avecCouleurs) {
        carte.querySelector("[data-details]").href =
          `produit.html?ref=${encodeURIComponent(p.reference)}&couleur=${encodeURIComponent(c)}`;
        carte.querySelector("[data-couleur]").textContent = c;
      } else {
        carte.querySelector("[data-wa]").href = lienWhatsApp(messageQuestion(p, ""));
      }
    };

    const cmdCarte = carte.querySelector("[data-order]");
    if (cmdCarte) cmdCarte.addEventListener("click", () =>
      ouvrirCommande(p, avecCouleurs ? (couleurChoisie ? p.couleurs[ci].nom : "") : p.couleur || "")
    );

    carte.querySelector("[data-panier]").addEventListener("click", function () {
      const c = avecCouleurs ? p.couleurs[ci].nom : p.couleur || "";
      Panier.ajouter(p, c, 1);
      confirmerAjout(carte.querySelector(".card-actions"));
      pixel("AddToCart", {
        value: p.prix, currency: "MAD",
        content_type: "product", content_ids: [refProduit(p)]
      });
    });

    const car = carrousel({
      media,
      image: carte.querySelector(".card-img"),
      compteur: carte.querySelector(".count"),
      photos,
      alt
    });

    if (avecCouleurs) {
      const zone = carte.querySelector(".swatches");
      ci = Math.max(0, p.couleurs.findIndex(dispo));
      p.couleurs.forEach((c, i) => {
        const b = html(
          `<button type="button" class="swatch${dispo(c) ? "" : " is-epuise"}" style="${style(c)}" aria-label="${esc(c.nom)}${dispo(c) ? "" : " (épuisé)"}" title="${esc(c.nom)}${dispo(c) ? "" : " (épuisé)"}" aria-pressed="${i === ci}"${dispo(c) ? "" : " disabled"}></button>`
        );
        if (dispo(c)) b.addEventListener("click", () => {
          ci = i;
          couleurChoisie = true;
          zone.querySelectorAll(".swatch").forEach((s) => s.setAttribute("aria-pressed", "false"));
          b.setAttribute("aria-pressed", "true");
          mettreAJourLiens();
          car.reset();
        });
        zone.appendChild(b);
      });
    }

    mettreAJourLiens();
    car.afficher();
    return carte;
  }

  function initCatalogue() {
    document.querySelectorAll("[data-produits]").forEach((zone) => {
      const type = zone.getAttribute("data-produits");
      /* Les meilleures ventes d'abord, puis l'ordre de data.js. */
      const liste = MC.produits.filter((p) => p.type === type)
        .map((p, i) => [p, i])
        .sort((a, b) => (b[0].meilleureVente ? 1 : 0) - (a[0].meilleureVente ? 1 : 0) || a[1] - b[1])
        .map((x) => x[0]);
      liste.forEach((p) => zone.appendChild(creerCarte(p)));
    });
  }

  /* ---------- Fiche produit ---------- */

  function initFiche() {
    const racine = document.getElementById("fiche-produit");
    if (!racine) return;

    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    const p = MC.produits.find((x) => x.type === "montre" && x.reference === ref);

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

    const couleurDemandee = p.couleurs.findIndex((c) => c.nom === params.get("couleur") && dispo(c));
    const premiereDispo = Math.max(0, p.couleurs.findIndex(dispo));
    let ci = couleurDemandee >= 0 ? couleurDemandee : premiereDispo;
    // Une couleur dans l'adresse = le client a deja choisi. Sinon, les deux d'abord.
    let couleurChoisie = couleurDemandee >= 0;
    const photos = () => (couleurChoisie
            ? [...p.couleurs[ci].photos, ...communes(p, p.couleurs[ci])]
            : [...communes(p, p.couleurs[ci]), ...p.couleurs[ci].photos]);

    /* Titre, description, JSON-LD */
    document.title = `${p.motcle || "Montre homme"} ${p.reference}, ${prix(p.prix)} au Maroc | MC Watches`;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) {
      desc.content = `${p.motcle ? p.motcle + " " + p.reference : p.nom} : ${p.couleurs.map((c) => c.nom.toLowerCase()).join(", ")}. ${prix(p.prix)}, livraison gratuite partout au Maroc, paiement à la livraison.`;
    }
    /* Une adresse propre par modele, pour Google et les partages :
       canonical, versions FR / AR et balises Open Graph. */
    const urlFiche = `${MC.domaine}/produit.html?ref=${encodeURIComponent(p.reference)}`;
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
      name: p.motcle ? `${p.motcle} ${p.reference}` : p.nom,
      sku: p.reference,
      description: `${p.description ? p.description + " " : ""}${p.categorie || "Montre pour homme"} ${p.reference}, disponible en ${p.couleurs.map((c) => c.nom.toLowerCase()).join(", ")}. Livraison gratuite partout au Maroc, paiement à la livraison, échange ou retour sous 7 jours.`,
      image: p.couleurs.map((c) => `${MC.domaine}/${c.photos[0]}`),
      brand: { "@type": "Brand", name: "MC Watches" },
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
        { "@type": "ListItem", position: 3, name: p.reference, item: urlFiche }
      ]
    });
    document.head.appendChild(fil);

    /* Les autres modèles */
    const autres = MC.produits
      .filter((x) => x.type === "montre" && x.reference !== p.reference)
      .map((x) => `
        <a class="mini" href="produit.html?ref=${encodeURIComponent(x.reference)}">
          <img ${attrsPhoto(x.couleurs[0].photos[0], TAILLE.autre)} width="1600" height="1200" loading="lazy" decoding="async" alt="${esc(x.nom)}">
          <span class="mini-name">${esc(x.nom)}</span>
          <span class="mini-price">${prix(x.prix)}</span>
        </a>`)
      .join("");

    racine.innerHTML = `
      <nav class="crumbs" aria-label="Fil d'Ariane">
        <a href="./">Accueil</a>
        <span aria-hidden="true">/</span>
        <a href="produits.html#montres">Montres</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${esc(p.reference)}</span>
      </nav>

      <div class="detail">
        <div class="detail-gallery">
          <div class="detail-media" tabindex="0" role="group" aria-roledescription="carrousel" aria-label="Photos : ${esc(p.nom)}">
            <img class="detail-img" width="1600" height="1200" sizes="${TAILLE.fiche}" decoding="async" alt="">
            <button type="button" class="car-btn car-prev" aria-label="Photo précédente">${ICON_PREV}</button>
            <button type="button" class="car-btn car-next" aria-label="Photo suivante">${ICON_NEXT}</button>
            <span class="count" aria-live="polite"></span>
          </div>
          <div class="thumbs" role="group" aria-label="Choisir une photo"></div>
          <p class="photo-note">Toutes les photos sont les nôtres : chaque montre est photographiée ici, telle que vous la recevrez.</p>
        </div>

        <div class="detail-info">
          <!-- Sur téléphone, ce bloc passe AU-DESSUS des photos (styles.css,
               « Fiche : prix d'abord ») : le visiteur d'une pub voit le
               prix et les conditions dès le premier écran.            -->
          <div class="fiche-tete">
            ${p.meilleureVente ? '<p class="badge-vente badge-fiche">Meilleure vente</p>' : ""}
            <p class="card-ref">${esc(p.motcle || p.categorie || "")}</p>
            <h1>${esc(p.nom)}</h1>
            <p class="detail-price">${prix(p.prix)}</p>
            <p class="card-delivery">Livraison gratuite partout au Maroc · Paiement à la livraison</p>
            <ul class="tete-garanties">
              <li>Livraison gratuite</li>
              <li>Paiement à la livraison</li>
              <li>Échange 7 jours</li>
            </ul>
          </div>
          ${offreLot(p) ? `<p class="card-delivery" style="font-weight:600">2 montres : ${prix(prixTotal(p, 2))} au lieu de ${prix(p.prix * 2)}. Chaque montre en plus coûte ${REMISE_SUPP} DH de moins.</p>` : ""}

          <!-- Prix, couleur et bouton d'abord : la description passe
               dessous, pour que « Commander » se voie sans chercher. -->
          <div class="swatch-group">
            <p class="swatch-label">Couleur : <strong data-couleur></strong></p>
            <div class="chips" role="group" aria-label="Choisir une couleur"></div>
            <p class="field-error" data-coul-err role="alert"></p>
          </div>

          <div class="detail-actions">
            <button type="button" class="btn btn-solid btn-achat" data-order>Commander</button>
            <button type="button" class="btn btn-ghost" data-panier>Ajouter au panier</button>
            <a class="btn btn-ghost btn-wa" data-wa target="_blank" rel="noopener">Poser une question sur WhatsApp</a>
          </div>

          <!-- Les trois raisons de commander, juste sous le bouton. -->
          <ul class="garanties">
            <li><strong>Rien à payer en ligne</strong><span>Vous payez au livreur</span></li>
            <li><strong>Livraison gratuite</strong><span>Partout au Maroc</span></li>
            <li><strong>Échange 7 jours</strong><span>Sans motif</span></li>
          </ul>

          <div class="service">
            <p class="service-title">Livraison et retours</p>
            <dl class="service-list">
              <div><dt>Casablanca, Rabat et environs</dt><dd>24 à 48 h</dd></div>
              <div><dt>Autres villes du Maroc</dt><dd>3 jours</dd></div>
              <div><dt>Paiement</dt><dd>À la livraison</dd></div>
              <div><dt>Échange ou retour</dt><dd>Sans motif, sous 7 jours</dd></div>
            </dl>
            <p class="service-note">Prix final. Vous payez à la livraison, rien à l'avance. <a href="livraison.html">Voir toutes les conditions</a></p>
          </div>

          ${p.description ? `<p class="detail-desc">${esc(p.description)}</p>` : ""}
        </div>
      </div>

      ${p.video ? `
      <section class="video-fiche" aria-labelledby="video-titre">
        <h2 id="video-titre">La montre en vidéo</h2>
        <video controls playsinline muted preload="metadata" src="${esc(p.video)}"${p.videoImage ? ` poster="${esc(p.videoImage)}"` : ""}></video>
      </section>` : ""}

      <!-- Barre du bas, sur téléphone seulement : le prix et
           « Commander » restent toujours à portée de pouce. -->
      <div class="barre-cmd" data-barre hidden>
        <div class="barre-txt">
          <strong>${prix(p.prix)}</strong>
          <span>Livraison gratuite · Paiement à la livraison</span>
        </div>
        <button type="button" class="btn btn-solid btn-achat" data-order-barre>Commander</button>
      </div>

      <section class="others" aria-labelledby="autres-titre">
        <h2 id="autres-titre">Autres modèles</h2>
        <div class="others-grid">${autres}</div>
      </section>`;

    const media = racine.querySelector(".detail-media");
    const thumbs = racine.querySelector(".thumbs");
    const wa = racine.querySelector("[data-wa]");
    const zone = racine.querySelector(".chips");

    const dessinerMiniatures = () => {
      thumbs.innerHTML = "";
      photos().forEach((src, i) => {
        const b = html(
          `<button type="button" class="thumb" aria-label="Voir la photo ${i + 1}"><img ${attrsPhoto(src, TAILLE.mini)} width="160" height="120" loading="lazy" decoding="async" alt="${esc(`Montre homme ${p.reference} ${p.couleurs[ci].nom.toLowerCase()} - photo ${i + 1}`)}"></button>`
        );
        b.addEventListener("click", () => car.allerA(i));
        thumbs.appendChild(b);
      });
    };

    const car = carrousel({
      media,
      image: racine.querySelector(".detail-img"),
      compteur: racine.querySelector(".count"),
      photos,
      alt: () => `${p.nom}, ${p.couleurs[ci].nom}`,
      onChange: (i) => {
        thumbs.querySelectorAll(".thumb").forEach((t, k) => {
          t.classList.toggle("is-active", k === i);
          if (k === i) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current");
        });
      }
    });

    const erreurCoul = racine.querySelector("[data-coul-err]");

    const majCouleur = () => {
      const c = p.couleurs[ci].nom;
      /* Tant que le client n'a touché à aucune couleur, aucune n'est
         marquée comme choisie : il la choisit ici ou dans le formulaire. */
      racine.querySelector("[data-couleur]").textContent = couleurChoisie ? c : "à choisir";
      wa.href = lienWhatsApp(messageQuestion(p, couleurChoisie ? c : ""));
      zone.querySelectorAll(".chip").forEach((s, i) => s.setAttribute("aria-pressed", String(couleurChoisie && i === ci)));
      if (couleurChoisie) {
        erreurCoul.textContent = "";
        const url = new URL(window.location.href);
        url.searchParams.set("couleur", c);
        window.history.replaceState(null, "", url);
      }
      dessinerMiniatures();
      car.reset();
    };

    p.couleurs.forEach((c, i) => {
      const b = html(
        `<button type="button" class="chip${dispo(c) ? "" : " is-epuise"}" aria-pressed="false"${dispo(c) ? "" : " disabled"}><span class="chip-dot" style="${style(c)}"></span><span>${esc(c.nom)}</span>${dispo(c) ? "" : "<small>épuisé</small>"}</button>`
      );
      if (dispo(c)) b.addEventListener("click", () => { ci = i; couleurChoisie = true; majCouleur(); });
      zone.appendChild(b);
    });

    /* Couleur choisie dans le formulaire : la page suit (photos, puces). */
    const depuisFormulaire = (nom) => {
      const i = p.couleurs.findIndex((c) => c.nom === nom);
      if (i < 0 || (couleurChoisie && i === ci)) return;
      ci = i; couleurChoisie = true; majCouleur();
    };
    const commander = () =>
      ouvrirCommande(p, couleurChoisie ? p.couleurs[ci].nom : "", depuisFormulaire);
    racine.querySelector("[data-order]").addEventListener("click", commander);

    /* Barre du bas : visible quand les boutons de la fiche sont
       hors de l'écran (et jamais en même temps qu'eux).            */
    const barre = racine.querySelector("[data-barre]");
    barre.querySelector("[data-order-barre]").addEventListener("click", commander);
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
      Panier.ajouter(p, p.couleurs[ci].nom, 1);
      confirmerAjout(racine.querySelector(".detail-actions"));
      pixel("AddToCart", {
        value: p.prix, currency: "MAD",
        content_type: "product", content_ids: [refProduit(p)]
      });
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
      return this.lignes;
    },

    enregistrer: function () {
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

  function produitDe(ref) {
    var liste = MC.produits || [];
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
    var p = produitDe(ref);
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

    /* Les photos de toutes les couleurs MC-08 défilent dans le cadran
       (fondu toutes les 7 s). Même recadrage pour toutes : montre au
       centre, bracelet horizontal, donc toutes suivent la trotteuse. */
    var premiere = document.querySelector(".dial-photo");
    var photos = premiere ? [premiere] : [];
    var COULEURS = [
      ["MARRON", "marron"], ["BLEU", "bleu"], ["VERT", "verte"],
      ["GRIS", "grise"], ["NOIRNOIR", "noir, cadran noir"]
    ];
    var calmeDefile = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (premiere && !calmeDefile) {
      window.addEventListener("load", function () {
        COULEURS.forEach(function (c) {
          var im = document.createElement("img");
          im.className = "dial-photo dial-photo-suite";
          im.src = "images/mc08/ACCUEIL-" + c[0] + "-800.webp?v=2";
          im.srcset = "images/mc08/ACCUEIL-" + c[0] + "-800.webp?v=2 800w, images/mc08/ACCUEIL-" + c[0] + "-1200.webp?v=2 1200w";
          im.sizes = premiere.sizes;
          im.alt = "";
          im.setAttribute("aria-hidden", "true");
          im.width = 1200; im.height = 1200;
          premiere.parentNode.insertBefore(im, premiere.nextSibling);
          photos.push(im);
        });
        var ordre = [premiere].concat(photos.slice(1));
        var n = 0;
        setInterval(function () {
          var suivant = ordre[(n + 1) % ordre.length];
          if (!suivant.complete || !suivant.naturalWidth) return;
          ordre[n].classList.remove("visible");
          n = (n + 1) % ordre.length;
          suivant.classList.add("visible");
        }, 7000);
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

  function envoiPanier(c, idCmd) {
    if (modeTest) return Promise.resolve({ confirme: true, test: true });
    var k = Panier.calcul();
    return envoyerCommandeConfirmee({
      id: idCmd,
      reference: Panier.resume(), couleur: Panier.couleurs(), prix: k.total,
      prenom: c.prenom, nom: c.nom, tel: c.tel,
      ville: c.ville, adresse: c.adresse, quantite: Panier.nbArticles(),
      contents: Panier.lignes.map(function (l) { return { id: l.ref, quantity: l.qte }; })
    });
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
      '<p class="field-error order-send-error" role="alert"></p>' +
      '<button type="submit" class="btn btn-solid btn-achat pg-envoyer">Commander</button>' +
      '<p class="order-fine">Prix final, rien à payer maintenant. Nous vous envoyons un message WhatsApp pour confirmer, puis vous payez au livreur.</p>';

    var err = formEl.querySelector(".order-send-error"),
        bouton = formEl.querySelector(".pg-envoyer"),
        envoye = false,
        idPanier = "";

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
              : "") +
            '<div class="pan-qte">' +
              '<button type="button" data-moins="' + i + '" aria-label="Retirer un">&minus;</button>' +
              "<span>" + l.qte + "</span>" +
              '<button type="button" data-plus="' + i + '" aria-label="Ajouter un">+</button>' +
              '<button type="button" class="pan-sup" data-sup="' + i + '">Retirer</button>' +
            "</div>" +
          "</div>" +
          '<strong class="pg-total">' + prix(l.prix * l.qte) + "</strong>" +
        "</div>";
      }).join("");

      /* scope sur la page : le tiroir porte les memes marqueurs */
      var k = Panier.calcul();
      page.querySelector("[data-sous]").textContent = prix(k.sousTotal);
      page.querySelector("[data-tot]").textContent = prix(k.total);
      var eco = page.querySelector("[data-eco-l]");
      eco.hidden = k.remise <= 0;
      if (k.remise > 0) {
        page.querySelector("[data-eco]").textContent = "− " + prix(k.remise);
        page.querySelector("[data-eco-txt]").textContent =
          "Offre lot · " + k.nbMontres + " montres";
      }
    }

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
          return "• " + l.ref + (l.couleur ? " " + T(l.couleur) : "") + " x" + l.qte;
        }).join("\n") +
        "\n" + TPL("Total : {total} DH", { total: k.total }) +
        "\n\n" + TPL("Nom : {client}", { client: c.client }) +
        "\n" + TPL("Téléphone : {tel}", { tel: c.tel }) +
        "\n" + TPL("Ville : {ville}", { ville: c.ville }) +
        "\n" + TPL("Adresse : {adresse}", { adresse: c.adresse }));

      err.textContent = "";
      bouton.disabled = true;
      bouton.textContent = "Envoi en cours…";

      if (!idPanier) idPanier = nouvelIdCommande();
      envoiPanier(c, idPanier).then(function (r) {
        if (!r.confirme) {
          /* Pas d'accusé de réception : copie de secours partie à
             l'ancienne, sans pixel. Le client assure sur WhatsApp. */
          pixelPerso("CommandeNonConfirmee", { id: idPanier });
          err.innerHTML = "";
          err.appendChild(document.createTextNode(
            "Nous n'avons pas pu confirmer la réception de votre commande. Pour être sûr, envoyez-la aussi sur WhatsApp (elle est déjà écrite) : "));
          var aWa = document.createElement("a");
          aWa.href = lienMerci; aWa.target = "_blank"; aWa.rel = "noopener";
          aWa.className = "btn btn-ghost";
          aWa.textContent = "Commander sur WhatsApp";
          err.appendChild(aWa);
          return;
        }
        pixelAchat(idPanier, {
          value: k.total, currency: "MAD", content_type: "product",
          content_ids: refs, contents: contenus, num_items: nb, order_id: idPanier
        });
        idPanier = "";
        var wa = merci.querySelector("[data-merci-wa]");
        if (wa) wa.href = lienMerci;
        if (modeTest && !merci.querySelector("[data-test-note]")) {
          var note = document.createElement("p");
          note.setAttribute("data-test-note", "");
          note.textContent = "Mode test : rien n'a été envoyé. Aucune ligne dans vos commandes, aucun évènement chez Meta.";
          note.style.cssText = "background:#1d1d1d;color:#fff;padding:9px 12px;border-radius:4px;font-size:13px";
          merci.insertBefore(note, merci.children[1] || null);
        }
        envoye = true;
        Panier.vider();
        page.hidden = true; cmd.hidden = true; vide.hidden = true;
        merci.hidden = false;
        merci.scrollIntoView({ behavior: "smooth", block: "start" });
      }).catch(function () {
        err.innerHTML = "";
        err.appendChild(document.createTextNode("L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez, ou commandez sur WhatsApp : "));
        var aW = document.createElement("a");
        aW.href = lienMerci; aW.target = "_blank"; aW.rel = "noopener";
        aW.textContent = "Commander sur WhatsApp";
        err.appendChild(aW);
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
  initFiche();
})();
