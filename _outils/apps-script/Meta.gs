/**
 * MC Watches — commandes du site avec accusé de réception + Meta Conversions API
 * ==============================================================================
 * Fichier à AJOUTER au projet Apps Script (à côté de Code.gs, qui ne change pas).
 *
 * Ce que fait ce fichier :
 *   1. doPost : le site envoie la commande ici. Le script la dépose dans le
 *      formulaire Google habituel (FormApp) : la ligne arrive dans
 *      « Form Responses 1 » exactement comme avant (mêmes colonnes, même
 *      numéro de ligne = numéro CMD). Le script répond {ok:true} : le site sait
 *      que la commande est arrivée, et seulement alors il déclenche le pixel.
 *   2. Même numéro de commande envoyé deux fois = une seule ligne (anti-doublon).
 *   3. Il envoie à Meta un évènement « Purchase » (Conversions API) avec le même
 *      event_id que le pixel du navigateur : Meta ne compte la commande qu'une fois.
 *      Téléphone, prénom, nom, ville et pays sont hachés (SHA-256) avant l'envoi.
 *
 * Réglages (Paramètres du projet > Propriétés du script). AUCUNE clé dans le code.
 *   META_PIXEL_ID        1923341795704210
 *   META_CAPI_TOKEN      le jeton créé dans le Gestionnaire d'évènements
 *   META_CAPI_MODE       off | test | live      (défaut : off = rien ne part chez Meta)
 *   META_TEST_CODE       code « TEST12345 » de l'onglet « Tester les évènements »
 *                        (obligatoire en mode test)
 *   META_API_VERSION     v26.0 (défaut)
 *   MC_FORM_ID           (facultatif) id du formulaire de TEST. Vide = le
 *                        formulaire relié à la feuille.
 *   MC_SHEET_ID          (facultatif, script autonome de test) id de la feuille
 *                        où écrire l'onglet « Suivi Meta ».
 *
 * Onglet créé : « Suivi Meta » (une ligne par commande reçue par ce script) :
 *   numéro de commande, date, téléphone, ville, montant, fbp, fbc, navigateur,
 *   page, résultat Meta. Sert d'anti-doublon et, plus tard, à l'évènement
 *   « commande confirmée ».
 */

var META_ONGLET = 'Suivi Meta';
var META_ENTETES = ['Numéro commande', 'Reçue le', 'Réponse formulaire', 'Téléphone', 'Ville',
  'Montant', 'Articles', 'fbp', 'fbc', 'Navigateur', 'Page', 'Meta (Purchase)', 'Meta (confirmée)'];

/* Questions du formulaire Google -> champs envoyés par le site.
   Comparaison sans accents, sans majuscules, sans espaces autour. */
var META_QUESTIONS = {
  'reference du produit': 'reference',
  'couleur': 'couleur',
  'prix': 'prix',
  'nom': 'nom',
  'prenom': 'prenom',
  'ville': 'ville',
  'telephone': 'tel',
  'adresse': 'adresse',
  'quantite': 'quantite'
};

function metaProp_(nom, defaut) {
  var v = PropertiesService.getScriptProperties().getProperty(nom);
  return (v === null || v === '') ? (defaut === undefined ? '' : defaut) : String(v).trim();
}

function metaJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function metaClasseur_() {
  var id = metaProp_('MC_SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function metaFormulaire_(ss) {
  var id = metaProp_('MC_FORM_ID');
  if (id) return FormApp.openById(id);
  var url = ss.getFormUrl();
  if (!url) throw new Error('Aucun formulaire relié à la feuille');
  return FormApp.openByUrl(url);
}

function metaOnglet_(ss) {
  var sh = ss.getSheetByName(META_ONGLET);
  if (!sh) {
    sh = ss.insertSheet(META_ONGLET);
    sh.getRange(1, 1, 1, META_ENTETES.length).setValues([META_ENTETES]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
    sh.getRange('D:D').setNumberFormat('@');
    sh.hideSheet();
  }
  return sh;
}

function metaSansAccents_(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function metaCleQuestion_(titre) {
  return metaSansAccents_(titre).toLowerCase().replace(/\s+/g, ' ').trim();
}

/* ---------------- Réception d'une commande ---------------- */

function doPost(e) {
  var cmd;
  try {
    cmd = JSON.parse(e && e.postData && e.postData.contents || '{}');
  } catch (err) {
    return metaJson_({ ok: false, erreur: 'json' });
  }
  try {
    return metaJson_(recevoirCommande_(cmd));
  } catch (err) {
    console.error('doPost', err && err.stack || err);
    return metaJson_({ ok: false, erreur: String(err && err.message || err) });
  }
}

/* Petit test « le script répond-il ? » (ouvrir l'adresse /exec dans le navigateur). */
function doGet() {
  return metaJson_({ ok: true, service: 'MC Watches commandes', mode: metaProp_('META_CAPI_MODE', 'off') });
}

function metaVerifier_(cmd) {
  if (!cmd || typeof cmd !== 'object') throw new Error('commande vide');
  if (!/^MC-\d{6}-[A-Z0-9]{4,12}$/.test(String(cmd.id || ''))) throw new Error('numéro de commande invalide');
  ['reference', 'prix', 'tel', 'ville', 'adresse'].forEach(function (k) {
    if (String(cmd[k] === undefined ? '' : cmd[k]).trim() === '') throw new Error('champ manquant : ' + k);
  });
  /* limites simples contre les abus */
  Object.keys(cmd).forEach(function (k) {
    if (typeof cmd[k] === 'string' && cmd[k].length > 2000) cmd[k] = cmd[k].slice(0, 2000);
  });
}

function recevoirCommande_(cmd) {
  metaVerifier_(cmd);
  var ss = metaClasseur_();
  var verrou = LockService.getScriptLock();
  verrou.waitLock(25000);
  var ligneSuivi, reponseId;
  try {
    var sh = metaOnglet_(ss);
    /* Anti-doublon : même numéro déjà reçu = on répond ok sans rien refaire. */
    var dernier = sh.getLastRow();
    if (dernier > 1) {
      var trouve = sh.getRange(2, 1, dernier - 1, 1).createTextFinder(cmd.id).matchEntireCell(true).findNext();
      if (trouve) return { ok: true, id: cmd.id, doublon: true };
    }
    reponseId = metaDeposerDansFormulaire_(metaFormulaire_(ss), cmd);
    sh.appendRow([
      cmd.id, new Date(), reponseId, String(cmd.tel || ''), String(cmd.ville || ''),
      Number(cmd.prix) || 0, JSON.stringify(cmd.contents || []),
      String(cmd.fbp || ''), String(cmd.fbc || ''), String(cmd.ua || '').slice(0, 300),
      String(cmd.page || '').slice(0, 300), '', ''
    ]);
    ligneSuivi = sh.getLastRow();
    SpreadsheetApp.flush();
  } finally {
    verrou.releaseLock();
  }

  /* Meta : après l'enregistrement. Un échec Meta ne fait jamais échouer la commande. */
  var resultat = 'off';
  try {
    resultat = envoyerEvenementMeta_('Purchase', cmd, Math.floor(Date.now() / 1000), cmd.id);
  } catch (err) {
    resultat = 'erreur : ' + String(err && err.message || err).slice(0, 200);
  }
  try { metaOnglet_(ss).getRange(ligneSuivi, 12).setValue(resultat); } catch (err) { /* rien */ }
  return { ok: true, id: cmd.id };
}

/* Dépose la commande dans le formulaire Google. Renvoie l'id de la réponse. */
function metaDeposerDansFormulaire_(form, cmd) {
  var rep = form.createResponse();
  var vus = {};
  form.getItems().forEach(function (item) {
    var champ = META_QUESTIONS[metaCleQuestion_(item.getTitle())];
    if (!champ) return;
    var v = String(cmd[champ] === undefined || cmd[champ] === null ? '' : cmd[champ]).trim();
    if (v === '') return;
    var r = metaReponseItem_(item, v);
    if (r) { rep.withItemResponse(r); vus[champ] = true; }
  });
  ['reference', 'tel', 'ville', 'adresse', 'prix'].forEach(function (k) {
    if (!vus[k]) throw new Error('question introuvable dans le formulaire : ' + k);
  });
  return rep.submit().getId();
}

function metaReponseItem_(item, v) {
  var T = FormApp.ItemType;
  switch (item.getType()) {
    case T.TEXT: return item.asTextItem().createResponse(v);
    case T.PARAGRAPH_TEXT: return item.asParagraphTextItem().createResponse(v);
    case T.MULTIPLE_CHOICE: return item.asMultipleChoiceItem().createResponse(v);
    case T.LIST: return item.asListItem().createResponse(v);
    case T.CHECKBOX: return item.asCheckboxItem().createResponse([v]);
    case T.SCALE: return item.asScaleItem().createResponse(Number(v));
    default: throw new Error('type de question non géré : ' + item.getTitle());
  }
}

/* ---------------- Meta Conversions API ---------------- */

function metaSha256_(s) {
  var octets = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return octets.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

/* Normalisations demandées par Meta avant hachage. */
function metaNormTel_(t) {
  var n = String(t || '').replace(/[^\d]/g, '').replace(/^00/, '');
  if (/^0[5-7]\d{8}$/.test(n)) n = '212' + n.slice(1);   /* 06… marocain sans indicatif */
  return n;
}
function metaNormTexte_(s) {
  return String(s || '').trim().toLowerCase();
}
function metaNormVille_(s) {
  /* minuscules, sans accents, sans espaces ni ponctuation (« Fès » -> « fes », « Sidi Bennour » -> « sidibennour ») */
  return metaSansAccents_(s).toLowerCase().replace(/[^a-z\u0600-\u06ff]/g, '');
}

function metaDonneesClient_(cmd) {
  var u = {};
  var tel = metaNormTel_(cmd.tel);
  if (tel) { u.ph = [metaSha256_(tel)]; u.external_id = [metaSha256_(tel)]; }
  var fn = metaNormTexte_(cmd.prenom);
  if (fn) u.fn = [metaSha256_(fn)];
  var ln = metaNormTexte_(cmd.nom);
  if (ln && ln !== '-') u.ln = [metaSha256_(ln)];
  var ct = metaNormVille_(cmd.ville);
  if (ct) u.ct = [metaSha256_(ct)];
  if (!tel || tel.indexOf('212') === 0) u.country = [metaSha256_('ma')];
  if (cmd.fbp) u.fbp = String(cmd.fbp);
  if (cmd.fbc) u.fbc = String(cmd.fbc);
  if (cmd.ua) u.client_user_agent = String(cmd.ua);
  return u;
}

/* Construit l'évènement (sans l'envoyer). Exposé pour les tests. */
function metaConstruireEvenement_(nomEvenement, cmd, quand, eventId) {
  var contenus = Array.isArray(cmd.contents) ? cmd.contents : [];
  var ev = {
    event_name: nomEvenement,
    event_time: quand,
    event_id: eventId,
    action_source: 'website',
    user_data: metaDonneesClient_(cmd),
    custom_data: {
      currency: 'MAD',
      value: Number(cmd.prix) || 0,
      order_id: cmd.id,
      content_type: 'product',
      content_ids: contenus.map(function (c) { return String(c.id); }),
      contents: contenus.map(function (c) { return { id: String(c.id), quantity: Number(c.quantity) || 1 }; }),
      num_items: Number(cmd.quantite) || contenus.reduce(function (a, c) { return a + (Number(c.quantity) || 1); }, 0)
    }
  };
  if (cmd.page) ev.event_source_url = String(cmd.page);
  return ev;
}

/* Envoie un évènement à Meta selon META_CAPI_MODE. Renvoie un texte court pour l'onglet. */
function envoyerEvenementMeta_(nomEvenement, cmd, quand, eventId) {
  var mode = metaProp_('META_CAPI_MODE', 'off').toLowerCase();
  if (mode !== 'test' && mode !== 'live') return 'off';
  var jeton = metaProp_('META_CAPI_TOKEN');
  var pixelId = metaProp_('META_PIXEL_ID', '1923341795704210');
  if (!jeton) return 'pas de jeton';
  var corps = { data: [metaConstruireEvenement_(nomEvenement, cmd, quand, eventId)] };
  if (mode === 'test') {
    var code = metaProp_('META_TEST_CODE');
    if (!code) return 'mode test sans META_TEST_CODE : rien envoyé';
    corps.test_event_code = code;
  }
  var url = 'https://graph.facebook.com/' + metaProp_('META_API_VERSION', 'v26.0') + '/' + pixelId + '/events';
  var r = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + jeton },
    payload: JSON.stringify(corps),
    muteHttpExceptions: true
  });
  var code = r.getResponseCode();
  var txt = r.getContentText().slice(0, 300);
  return (mode === 'test' ? 'TEST ' : '') + code + ' ' + txt;
}

/* ---------------- Outils de test (menu Exécuter de l'éditeur) ---------------- */

/* Envoie à Meta un Purchase de test (mode test obligatoire), sans rien écrire
   dans le formulaire. Sert à vérifier le jeton et le code de test. */
function testMetaSeul() {
  if (metaProp_('META_CAPI_MODE', 'off').toLowerCase() !== 'test') throw new Error('Mettre META_CAPI_MODE = test');
  var id = 'MC-' + Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyMMdd') + '-TEST' + Math.floor(Math.random() * 90 + 10);
  var res = envoyerEvenementMeta_('Purchase', {
    id: id, prix: 249, quantite: 1, tel: '+212600000000', prenom: 'Test', nom: 'Test', ville: 'Casablanca',
    contents: [{ id: 'MC-08', quantity: 1 }], page: 'https://www.mc-watches.com/produit.html?ref=MC-08',
    ua: 'Mozilla/5.0 (test Apps Script)'
  }, Math.floor(Date.now() / 1000), id);
  console.log(id, res);
  return res;
}
