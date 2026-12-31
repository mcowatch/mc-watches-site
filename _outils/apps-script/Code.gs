/**
 * MC WATCHES – Système commandes ↔ Sendit (Phase 1)
 * Fichier : Google Sheet « Commandes MC Watches » → Extensions → Apps Script.
 *
 * Ce que fait ce script :
 *  1. Toutes les 10 min : lit Sendit (lecture) et écrit l'état de chaque colis
 *     à côté de chaque commande (colonnes P à W de « Form Responses 1 »).
 *  2. Vérifie et corrige la ville (liste officielle Sendit) et le téléphone.
 *  3. Si « Création auto Sendit » = Oui dans l'onglet « ⚙ Système » :
 *     crée le colis Sendit de chaque commande « Confirmé » (une seule fois),
 *     écrit le code Sendit, met le Statut à « Envoyé ».
 *
 * Ce qu'il ne fait JAMAIS : modifier ou annuler un colis, demander un
 * ramassage, changer un réglage Sendit, supprimer ou trier des lignes.
 * Clés Sendit : Paramètres du projet → Propriétés du script
 * SENDIT_PUBLIC_KEY et SENDIT_SECRET_KEY (jamais écrites dans la feuille).
 */

var API = 'https://app.sendit.ma/api/v1';
var FR = 'Form Responses 1';
var COLLER = 'Coller ici';
var T_SENDIT = 'Sendit (auto)';
var T_VILLES = 'Villes Sendit';
var T_SYS = '⚙ Système';
var T_JOURNAL = 'Journal';

// Colonnes ajoutées à droite de « Form Responses 1 » (P = 16)
var NOUV = ['Code Sendit', 'Ville Sendit (auto)', 'Contrôle', 'Statut Sendit', 'Issue',
            'Dernière action Sendit', 'Heures commande → colis', 'Alerte'];
var C_CODE = 16; // P
// Colonnes ajoutées à droite de « Coller ici » (L = 12)
var NOUV_C = ['Code Sendit', 'Ville Sendit (auto)', 'Contrôle', 'Statut Sendit', 'Issue'];
var CC_CODE = 12; // L

var ISSUE = {
  DELIVERED: 'Livré', REJECTED: 'Refusé', CANCELED: 'Annulé', PENDING: 'Créé, pas ramassé',
  TOPICKUP: 'Ramassage en cours', PICKEDUP: 'Ramassé', WAREHOUSE: 'En route', TRANSIT: 'En route',
  DISTRIBUTED: 'En livraison', DELIVERING: 'En livraison', UNREACHABLE: 'Client injoignable',
  POSTPONED: 'Reporté', RETURNED: 'Retourné'
};

/* ============================ MENU ============================ */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MC Watches')
    .addItem('1. Installer / mettre à jour', 'installer')
    .addItem('Synchroniser maintenant', 'tourner')
    .addItem('Vérifier la ligne sélectionnée', 'verifierLigne')
    .addItem('TEST : créer le colis de la ligne sélectionnée', 'creerLigneSelectionnee')
    .addItem('Installer la phase 2 (stock, coûts, tableau)', 'installerPhase2')
    .addToUi();
}

/** Installe les onglets, colonnes et le déclencheur 10 min. Ne touche pas aux données existantes. */
function installer() {
  var ss = SpreadsheetApp.getActive();
  cles_(); // échoue clairement si les clés manquent
  var fr = ss.getSheetByName(FR);
  fr.getRange(1, C_CODE, 1, NOUV.length).setValues([NOUV]).setFontWeight('bold').setBackground('#e8f0fe');
  var co = ss.getSheetByName(COLLER);
  if (co) co.getRange(1, CC_CODE, 1, NOUV_C.length).setValues([NOUV_C]).setFontWeight('bold').setBackground('#e8f0fe');

  var sys = ss.getSheetByName(T_SYS) || ss.insertSheet(T_SYS);
  if (sys.getLastRow() < 2) {
    sys.getRange(1, 1, 6, 3).setValues([
      ['Réglage', 'Valeur', 'Explication'],
      ['Création auto Sendit', 'Non', 'Oui = chaque commande Confirmé devient un colis Sendit (une seule fois). Non = rien n\'est créé.'],
      ['ID district de ramassage', 46, '46 = Casablanca (seul district de ramassage Casablanca chez Sendit). À confirmer au premier test.'],
      ['Alerte non confirmée (heures)', 3, 'Commande sans statut depuis plus de X heures → alerte.'],
      ['Alerte colis pas ramassé (jours)', 1, 'Colis créé mais pas ramassé depuis plus de X jours → alerte.'],
      ['Dernière synchro', '', 'Rempli automatiquement.']
    ]);
    sys.getRange('A1:C1').setFontWeight('bold');
    sys.getRange('B2').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Oui', 'Non']).build());
    sys.setColumnWidth(3, 520);
  }
  majVilles();
  installerPhase2_();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['tourner', 'majVilles'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('tourner').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('majVilles').timeBased().everyDays(1).atHour(5).create();
  tourner();
  SpreadsheetApp.getActive().toast('Installé. Synchro toutes les 10 min. Création auto : ' + reglage_('Création auto Sendit'), 'MC Watches', 10);
}

/* ======================= TÂCHE 10 MIN ======================= */

function tourner() {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) return;
  try {
    var dist = lireVilles_();
    var colis = lireColisSendit_();
    var auto = reglage_('Création auto Sendit') === 'Oui';
    var liens = {};
    traiterFeuille_(FR, dist, colis, auto, null, liens);
    traiterFeuille_(COLLER, dist, colis, auto, null, liens);
    ecrireOngletSendit_(colis, liens);
    try { majPhase2_(colis); } catch (e) { journal_('Tableau', '', '', 'ERREUR', String(e).slice(0, 400)); }
    try { majSuivi_(colis); } catch (e) { journal_('Suivi', '', '', 'ERREUR', String(e).slice(0, 400)); }
    setReglage_('Dernière synchro', new Date());
  } finally { lock.releaseLock(); }
}

/** TEST : crée le colis de la ligne sélectionnée seulement, même si la création auto est sur Non. */
function creerLigneSelectionnee() {
  var ui = SpreadsheetApp.getUi();
  var sh = SpreadsheetApp.getActiveSheet();
  var row = sh.getActiveRange().getRow();
  if ([FR, COLLER].indexOf(sh.getName()) < 0 || row < 2) { ui.alert('Sélectionnez une ligne de commande dans Form Responses 1 ou Coller ici.'); return; }
  var dist = lireVilles_();
  var colis = lireColisSendit_();
  var cmd = lireCommandes_(sh.getName(), dist).filter(function (c) { return c.row === row; })[0];
  if (!cmd) { ui.alert('Ligne vide.'); return; }
  if (cmd.statut !== 'Confirmé') { ui.alert('La ligne ' + row + ' n\'est pas « Confirmé ». Rien n\'est créé.'); return; }
  if (cmd.code) { ui.alert('Cette ligne a déjà un code Sendit : ' + cmd.code); return; }
  if (cmd.problemeSansM) { ui.alert('Impossible : ' + cmd.problemeSansM); ecrireControle_(sh, cmd); return; }
  var p = payload_(cmd);
  var ok = ui.alert('Créer ce colis dans Sendit ?' + (cmd.aVerifier ? '  (ATTENTION : ⚠ ' + cmd.aVerifier + ')' : ''),
    p.name + '\n' + p.phone + '\n' + cmd.villeSendit + ' (id ' + p.district_id + ')\n' + p.address + '\n' +
    p.products + '\nMontant : ' + p.amount + ' DH\nRéférence : ' + p.reference, ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) { ui.alert('Synchro en cours, réessayez dans une minute.'); return; }
  try { traiterFeuille_(sh.getName(), dist, colis, true, row, {}, true); } finally { lock.releaseLock(); }
  ui.alert('Résultat : ' + sh.getRange(row, sh.getName() === FR ? C_CODE : CC_CODE).getValue() + '\nVérifiez le colis dans app.sendit.ma. Détail dans l\'onglet Journal.');
}

function verifierLigne() {
  var sh = SpreadsheetApp.getActiveSheet();
  var row = sh.getActiveRange().getRow();
  var cmd = lireCommandes_(sh.getName(), lireVilles_()).filter(function (c) { return c.row === row; })[0];
  if (!cmd) return;
  SpreadsheetApp.getUi().alert('Ligne ' + row + '\nVille : ' + cmd.villeTapee + ' → ' + (cmd.villeSendit || '?') +
    ' (' + cmd.villeMethode + ')\nTéléphone : ' + cmd.telTape + ' → ' + (cmd.tel || '?') + '\nProduit : ' + cmd.produits +
    '\nMontant : ' + cmd.montant + '\nContrôle : ' + (cmd.probleme || 'OK'));
}

/* ======================= COMMANDES ======================= */

function lireCommandes_(nom, dist) {
  var sh = SpreadsheetApp.getActive().getSheetByName(nom);
  if (!sh || sh.getLastRow() < 2) return [];
  var n = sh.getLastRow() - 1;
  var corr = corrections_();
  var frais = Number(reglageLivraison_(6)) || 0;
  var out = [];
  if (nom === FR) {
    var v = sh.getRange(2, 1, n, C_CODE + NOUV.length - 1).getValues();
    v.forEach(function (r, i) {
      if (!r[0]) return;
      var cmd = {
        feuille: FR, row: i + 2, ts: r[0] instanceof Date ? r[0] : new Date(r[0]),
        ref: String(r[1]).trim(), couleur: String(r[2]).trim(), prix: r[3],
        nom: (String(r[5]).trim() + ' ' + (String(r[4]).trim() === '-' ? '' : String(r[4]).trim())).trim(),
        villeTapee: String(r[6]).trim(), telTape: String(r[7]), adresse: String(r[8]).trim(), qte: r[9],
        statut: String(r[11]).trim(), aVerifier: String(r[12]).trim(), code: String(r[C_CODE - 1]).trim(),
        reference: 'CMD-' + ('00' + (i + 1)).slice(-3)
      };
      cmd.produits = produits_(cmd.ref, cmd.couleur, cmd.qte);
      completer_(cmd, dist, corr, frais);
      out.push(cmd);
    });
  } else {
    var w = sh.getRange(2, 1, n, CC_CODE + NOUV_C.length - 1).getValues();
    w.forEach(function (r, i) {
      if (!r[0] && !String(r[4]).trim()) return; // ligne collée (A) ou tapée à la main (E…)
      var cmd = {
        feuille: COLLER, row: i + 2, ts: null, prix: r[1], statut: String(r[2]).trim(), nom: String(r[4]).trim(),
        villeTapee: String(r[5]).trim(), adresse: String(r[6]).trim(), telTape: String(r[7]),
        produits: String(r[8]).trim(), reference: String(r[9]).trim() || ('WA-' + (i + 2)),
        code: String(r[CC_CODE - 1]).trim()
      };
      completer_(cmd, dist, corr, frais);
      out.push(cmd);
    });
  }
  return out;
}

function completer_(cmd, dist, corr, frais) {
  cmd.tel = normTel(cmd.telTape);
  var m = trouverVille(cmd.villeTapee, cmd.adresse, dist, corr);
  cmd.districtId = m.id; cmd.villeSendit = m.name; cmd.villeMethode = m.methode;
  cmd.montant = (parseFloat(String(cmd.prix).replace(',', '.')) || 0) + frais;
  var p = [];
  if (!cmd.nom) p.push('NOM manquant');
  if (!cmd.tel) p.push('TÉLÉPHONE invalide');
  if (!m.id) p.push('VILLE ? ' + (m.suggestion ? '(peut-être ' + m.suggestion + ')' : ''));
  if (!cmd.adresse || cmd.adresse.length < 3) p.push('ADRESSE manquante');
  if (!cmd.produits) p.push('PRODUIT manquant');
  if (!(cmd.montant > 0)) p.push('MONTANT manquant');
  cmd.problemeSansM = p.join(' · ').trim();
  if (cmd.aVerifier) p.push('⚠ À vérifier : ' + cmd.aVerifier);
  cmd.probleme = p.join(' · ').trim();
}

function produits_(ref, coul, qte) {
  if (/ x[0-9]/.test(ref)) return ref.trim();
  var q = parseInt(qte, 10) || 1;
  return (ref + (coul ? ' - ' + coul : '') + (q > 1 ? ' x' + q : '')).trim();
}

function payload_(cmd) {
  var pickup = parseInt(reglage_('ID district de ramassage'), 10);
  if (!pickup) throw new Error('Mettez l\'ID du district de ramassage dans l\'onglet ⚙ Système (B3).');
  return {
    reference: cmd.reference,
    name: cmd.nom,
    amount: cmd.montant,
    phone: cmd.tel,
    address: cmd.adresse,
    pickup_district_id: pickup,
    district_id: cmd.districtId,
    comment: '',
    allow_open: ouiNon_(reglageLivraison_(3)),
    allow_try: ouiNon_(reglageLivraison_(5)),
    products: cmd.produits
  };
}

/* ======================= TRAITEMENT ======================= */

function traiterFeuille_(nom, dist, colis, creer, seuleLigne, liens, forcer) {
  var sh = SpreadsheetApp.getActive().getSheetByName(nom);
  if (!sh) return;
  liens = liens || {};
  var cmds = lireCommandes_(nom, dist);
  if (!cmds.length) return;
  var now = new Date();
  var hNonConf = Number(reglage_('Alerte non confirmée (heures)')) || 3;
  var jPending = Number(reglage_('Alerte colis pas ramassé (jours)')) || 1;
  var pickupOk = !!parseInt(reglage_('ID district de ramassage'), 10);
  var largeur = nom === FR ? NOUV.length : NOUV_C.length;
  var col0 = nom === FR ? C_CODE : CC_CODE;
  var nLignes = sh.getLastRow() - 1;
  var sortie = sh.getRange(2, col0, nLignes, largeur).getValues();

  // codes déjà écrits sur une ligne = déjà pris
  var pris = {};
  cmds.forEach(function (c) { if (colis.byCode[c.code]) pris[c.code] = true; });
  // rattachement par téléphone : d'abord les commandes non annulées, puis les annulées
  var colDe = {};
  [false, true].forEach(function (annulees) {
    cmds.forEach(function (c) {
      if ((c.statut === 'Annulé') !== annulees) return;
      if (c.code) { colDe[c.row] = colis.byCode[c.code] || null; return; }
      if (!c.tel) return;
      var col = chercherColis(c, colis.liste, pris);
      if (col) { pris[col.code] = true; colDe[c.row] = col; }
    });
  });

  // une commande passée en 2 fois par le même client (< 6 h) peut partir dans UN seul colis
  var groupe = {};
  cmds.forEach(function (c) {
    if (colDe[c.row] || c.code || c.statut !== 'Envoyé' || !c.tel || !c.ts) return;
    var autre = cmds.filter(function (o) { return o.row !== c.row && o.tel === c.tel && colDe[o.row] && o.ts && Math.abs(o.ts - c.ts) < 6 * 36e5; })[0];
    if (autre) { colDe[c.row] = colDe[autre.row]; groupe[c.row] = autre.reference; }
  });

  cmds.forEach(function (c) {
    var col = colDe[c.row] || null;
    var alerte = [];
    if (groupe[c.row]) alerte.push('Colis groupé avec ' + groupe[c.row]);
    // historique du client chez MC Watches (même numéro) : seulement tant que la commande n'est pas partie
    var hist = !col && !c.code ? historiqueClient_(c, colis.liste, cmds) : '';
    if (hist) alerte.push(hist);
    // création (une seule fois, seulement Confirmé, seulement si tout est bon)
    if (creer && !col && !c.code && c.statut === 'Confirmé' && (!seuleLigne || seuleLigne === c.row)) {
      var bloque = c.problemeSansM; // Sabah corrige avant de confirmer : l'alerte « À vérifier » ne bloque pas (18 Dec)
      if (bloque) alerte.push('PAS CRÉÉ : corriger le contrôle');
      else if (!pickupOk) alerte.push('PAS CRÉÉ : ID de ramassage manquant (⚙ Système)');
      else {
        var res = creerColis_(c);
        c.code = res.code;
        journal_(nom, c.row, c.reference, res.code, res.message);
        // le code est écrit tout de suite : aucune 2e création possible même si la suite échoue
        sh.getRange(c.row, col0).setValue(res.code);
        if (res.cree) {
          col = { code: res.code, status: 'PENDING', last: new Date(), created: new Date() };
          if (nom === FR) sh.getRange(c.row, 12, 1, 1).setValue('Envoyé'), sh.getRange(c.row, 14).setValue(new Date());
          else sh.getRange(c.row, 3).setValue('Envoyé'), sh.getRange(c.row, 11).setValue(new Date());
          c.statut = 'Envoyé';
        }
      }
    }
    if (nom === FR && !c.statut && c.ts && (now - c.ts) / 36e5 > hNonConf)
      alerte.push((now - c.ts) / 36e5 > 24 ? 'NON CONFIRMÉE > 24 h' : 'NON CONFIRMÉE > ' + hNonConf + ' h');
    if (col && col.status === 'PENDING' && col.created && (now - col.created) / 864e5 > jPending) alerte.push('PAS RAMASSÉ > ' + jPending + ' j');
    if (c.statut === 'Envoyé' && !col && !c.code) alerte.push('ENVOYÉ MAIS PAS DANS SENDIT');
    if (c.statut === 'Confirmé' && !col && !c.code && !creer) alerte.push('CONFIRMÉE, COLIS À CRÉER');
    // annulée dans la feuille mais colis encore actif chez Sendit → à annuler / bloquer dans Sendit (le script n'annule jamais)
    if (/^annul/i.test(c.statut) && col && !/^(CANCELED|DELIVERED|REJECTED|RETURNED)$/.test(col.status))
      alerte.push(col.status === 'PENDING' ? 'ANNULÉE : ANNULER LE COLIS DANS SENDIT' : 'ANNULÉE MAIS COLIS EN ROUTE');
    if (col && !groupe[c.row]) liens[col.code] = (nom === FR ? c.reference : 'Coller ici L' + c.row);
    var heures = (col && c.ts && col.created) ? Math.round((col.created - c.ts) / 36e5) : '';
    var ctrl = c.probleme || 'OK';
    if (nom !== FR && hist) ctrl += ' · ' + hist; // « Coller ici » n'a pas de colonne Alerte
    var ligne = [c.code || (col ? col.code : ''), c.villeSendit || '', ctrl,
                 col ? col.status : '', col ? (ISSUE[col.status] || col.status) : '', col ? col.last : '',
                 heures, alerte.join(' · ')];
    sortie[c.row - 2] = ligne.slice(0, largeur);
  });
  sh.getRange(2, col0, nLignes, largeur).setValues(sortie);
}

/** Passé du même numéro chez MC Watches (vos colis Sendit + commandes annulées avant envoi).
 *  Ne connaît QUE vos clients : l'avertissement Sendit (tous vendeurs) n'est pas dans l'API. */
function historiqueClient_(cmd, liste, cmds) {
  if (!cmd.tel) return '';
  var t9 = cmd.tel.slice(-9), n = { REJECTED: 0, CANCELED: 0, UNREACHABLE: 0, POSTPONED: 0, DELIVERED: 0 }, avant = 0;
  liste.forEach(function (p) { if (!p.exclu && p.tel9 === t9 && n.hasOwnProperty(p.status)) n[p.status]++; });
  cmds.forEach(function (o) {
    if (o === cmd || !o.tel || o.tel.slice(-9) !== t9 || o.code) return;
    if (/^annul/i.test(o.statut) && (!cmd.ts || !o.ts || o.ts < cmd.ts)) avant++;
  });
  var mal = [];
  if (n.REJECTED) mal.push(n.REJECTED + ' refusé');
  if (n.CANCELED) mal.push(n.CANCELED + ' annulé');
  if (n.UNREACHABLE) mal.push(n.UNREACHABLE + ' injoignable');
  if (n.POSTPONED) mal.push(n.POSTPONED + ' reporté');
  if (avant) mal.push(avant + ' annulé avant envoi');
  if (!mal.length) return n.DELIVERED ? '✅ CLIENT DÉJÀ LIVRÉ ×' + n.DELIVERED : '';
  return '⚠ CLIENT : ' + mal.join(', ') + (n.DELIVERED ? ' (livré ×' + n.DELIVERED + ')' : '') + ' chez vous';
}

/** Premier colis Sendit avec les mêmes 9 derniers chiffres, créé après la commande (−1 h), pas déjà pris. */
function chercherColis(cmd, liste, pris) {
  var t9 = cmd.tel.slice(-9);
  var depuis = cmd.ts ? cmd.ts.getTime() - 36e5 : 0;
  var c = liste.filter(function (p) {
    return !p.exclu && !pris[p.code] && p.tel9 === t9 && p.created.getTime() >= depuis;
  }).sort(function (a, b) { return a.created - b.created; });
  return c[0] || null;
}

function creerColis_(cmd) {
  try {
    var t = token_();
    var p = payload_(cmd);
    var r = UrlFetchApp.fetch(API + '/deliveries', {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(p),
      headers: { Authorization: 'Bearer ' + t, Accept: 'application/json' }, muteHttpExceptions: true
    });
    var code = r.getResponseCode(), body = {};
    try { body = JSON.parse(r.getContentText()); } catch (e) {}
    if (code === 200 && body.success && body.data && typeof body.data.code === 'string')
      return { cree: true, code: body.data.code, message: 'Colis créé' };
    if (code === 200 && body.success === false)
      return { cree: false, code: 'REFUSÉ PAR SENDIT', message: JSON.stringify(body).slice(0, 400) };
    if (code >= 400 && code < 500 && code !== 429)
      return { cree: false, code: 'REFUSÉ PAR SENDIT', message: code + ' ' + r.getContentText().slice(0, 400) };
    return { cree: false, code: 'À VÉRIFIER DANS SENDIT', message: code + ' ' + r.getContentText().slice(0, 400) };
  } catch (e) {
    return { cree: false, code: 'À VÉRIFIER DANS SENDIT', message: String(e).slice(0, 400) };
  }
}

/* ======================= SENDIT (LECTURE) ======================= */

function cles_() {
  var pr = PropertiesService.getScriptProperties();
  var pk = pr.getProperty('SENDIT_PUBLIC_KEY'), sk = pr.getProperty('SENDIT_SECRET_KEY');
  if (!pk || !sk) throw new Error('Ajoutez SENDIT_PUBLIC_KEY et SENDIT_SECRET_KEY dans Paramètres du projet → Propriétés du script.');
  return { pk: pk, sk: sk };
}

function token_() {
  var cache = CacheService.getScriptCache();
  var t = cache.get('sendit_token');
  if (t) return t;
  var k = cles_();
  var r = UrlFetchApp.fetch(API + '/login', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ public_key: k.pk, secret_key: k.sk }), headers: { Accept: 'application/json' }
  });
  if (r.getResponseCode() !== 200) throw new Error('Connexion Sendit refusée (' + r.getResponseCode() + ') : ' + r.getContentText().slice(0, 300));
  t = JSON.parse(r.getContentText()).data.token;
  cache.put('sendit_token', t, 3000);
  return t;
}

function get_(path) {
  var r = UrlFetchApp.fetch(API + path, { headers: { Authorization: 'Bearer ' + token_(), Accept: 'application/json' }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Sendit GET ' + path + ' : ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText());
}

function lignes_(payload) {
  var d = payload.data;
  if (Array.isArray(d)) return d;
  if (d && Array.isArray(d.data)) return d.data;
  if (d && typeof d === 'object') return Object.keys(d).filter(function (k) { return /^\d+$/.test(k); }).map(function (k) { return d[k]; });
  return [];
}

function lireColisSendit_() {
  var all = [], page = 1, last = 1;
  do {
    var p = get_('/deliveries?page=' + page);
    all = all.concat(lignes_(p));
    last = Number(p.last_page || (p.data && p.data.last_page) || 1);
    page++;
  } while (page <= last && page <= 100);
  var liste = all.map(function (x) {
    return {
      code: x.code, status: x.status, statusReturn: x.status_return || '', name: x.name, tel: x.phone,
      tel9: String(x.phone || '').replace(/\D/g, '').slice(-9), amount: Number(x.amount) || 0, fee: Number(x.fee) || 0,
      ville: x.district ? x.district.name : '', products: x.products || '', reference: x.reference || '',
      created: dateSendit_(x.created_at), last: dateSendit_(x.last_action_at),
      exclu: /^DYH/i.test(String(x.code || '')) // colis système DYH : exclus des comptes
    };
  });
  var byCode = {};
  liste.forEach(function (c) { byCode[c.code] = c; });
  return { liste: liste, byCode: byCode };
}

function dateSendit_(s) {
  if (!s) return '';
  var m = String(s).match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : new Date(s);
}

function ecrireOngletSendit_(colis, liens) {
  liens = liens || {};
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(T_SENDIT) || ss.insertSheet(T_SENDIT);
  var head = ['Code', 'Créé le', 'Statut', 'Issue', 'Retour', 'Nom', 'Téléphone', 'Ville', 'Produits', 'Montant (DH)',
              'Frais Sendit (DH)', 'Dernière action', 'Référence', 'Exclu (DYH)', 'Commande liée'];
  var rows = colis.liste.slice().sort(function (a, b) { return b.created - a.created; }).map(function (c) {
    return [c.code, c.created, c.status, ISSUE[c.status] || c.status, c.statusReturn, c.name, c.tel, c.ville, c.products,
            c.amount, c.fee, c.last, c.reference, c.exclu ? 'Oui' : '', c.exclu ? '' : (liens[c.code] || 'HORS SITE / pas trouvée')];
  });
  sh.clearContents();
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  sh.getRange('G:G').setNumberFormat('@'); // garder le 0 du téléphone
  if (rows.length) sh.getRange(2, 1, rows.length, head.length).setValues(rows);
  sh.setFrozenRows(1);
}

function majVilles() {
  var all = [], page = 1, last = 1;
  do {
    var p = get_('/districts?page=' + page);
    all = all.concat(lignes_(p));
    last = Number(p.last_page || 1); page++;
  } while (page <= last && page <= 20);
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(T_VILLES) || ss.insertSheet(T_VILLES);
  sh.clearContents();
  var rows = all.map(function (d) { return [d.id, d.name, d.ville, d.arabic_name || '', Number(d.price) || '', d.delais || '', d.pickup_district ? 'Oui' : '']; });
  sh.getRange(1, 1, 1, 7).setValues([['ID', 'Nom Sendit', 'Ville', 'Nom arabe', 'Prix livraison (DH)', 'Délai', 'Ramassage']]).setFontWeight('bold');
  sh.getRange(2, 1, rows.length, 7).setValues(rows);
  sh.setFrozenRows(1);
}

function lireVilles_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(T_VILLES);
  if (!sh || sh.getLastRow() < 2) { majVilles(); sh = SpreadsheetApp.getActive().getSheetByName(T_VILLES); }
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().map(function (r) {
    return { id: r[0], name: String(r[1]), ville: String(r[2]), arabic_name: String(r[3]) };
  });
}

/* ======================= RÉGLAGES ======================= */

function reglage_(nom) {
  var sh = SpreadsheetApp.getActive().getSheetByName(T_SYS);
  if (!sh) return '';
  var v = sh.getRange(1, 1, sh.getLastRow(), 2).getValues();
  for (var i = 0; i < v.length; i++) if (v[i][0] === nom) return v[i][1];
  return '';
}
function setReglage_(nom, val) {
  var sh = SpreadsheetApp.getActive().getSheetByName(T_SYS);
  var v = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (var i = 0; i < v.length; i++) if (v[i][0] === nom) { sh.getRange(i + 1, 2).setValue(val); return; }
}
/** Onglet « Réglages » existant, colonne B (2 ramassage, 3 ouverture, 4 stock, 5 essayage, 6 frais). Lecture seule. */
function reglageLivraison_(ligne) {
  var sh = SpreadsheetApp.getActive().getSheetByName('Réglages');
  return sh ? sh.getRange(ligne, 2).getValue() : '';
}
function ouiNon_(v) { return /^\s*oui\s*$/i.test(String(v)) ? 1 : 0; }

/** Table « Ville tapée par le client → Ville officielle Sendit » de l'onglet Réglages (A10:B). */
function corrections_() {
  var sh = SpreadsheetApp.getActive().getSheetByName('Réglages');
  var out = {};
  if (!sh) return out;
  sh.getRange(10, 1, Math.max(1, sh.getLastRow() - 9), 2).getValues().forEach(function (r) {
    if (r[0] && r[1]) out[norm(r[0])] = String(r[1]).trim();
  });
  return out;
}

function ecrireControle_(sh, cmd) {
  if (sh.getName() === FR) sh.getRange(cmd.row, C_CODE + 1, 1, 2).setValues([[cmd.villeSendit || '', cmd.probleme || 'OK']]);
  else sh.getRange(cmd.row, CC_CODE + 1, 1, 2).setValues([[cmd.villeSendit || '', cmd.probleme || 'OK']]);
}

function journal_(feuille, row, ref, code, msg) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(T_JOURNAL) || ss.insertSheet(T_JOURNAL);
  if (sh.getLastRow() === 0) sh.appendRow(['Quand', 'Onglet', 'Ligne', 'Référence', 'Résultat', 'Détail']);
  sh.appendRow([new Date(), feuille, row, ref, code, msg]);
}

/* ================ LOGIQUE PURE (testée hors Google) ================ */

/** Téléphone marocain → 0XXXXXXXXX, ou '' si invalide. */
function normTel(v) {
  var d = String(v == null ? '' : v).replace(/\D+/g, '');
  if (d.indexOf('00212') === 0) d = d.slice(2);
  if (d.length === 12 && d.indexOf('212') === 0) d = '0' + d.slice(3);
  else if (d.length === 13 && d.indexOf('2120') === 0) d = d.slice(3);
  else if (d.length === 9 && /^[5-7]/.test(d)) d = '0' + d;
  return /^0[5-7]\d{8}$/.test(d) ? d : '';
}

function norm(s) {
  return String(s == null ? '' : s).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ݣگ]/g, 'ك')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Distance d'édition avec inversion de deux lettres (mekens ↔ meknes = 1). */
function dist2(a, b) {
  var m = a.length, n = b.length, d = [];
  for (var i = 0; i <= m; i++) { d[i] = [i]; }
  for (var j = 0; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
    var c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}

var ALIAS = { 'smara': 'Essemara', 'es smara': 'Essemara', 'semara': 'Essemara', 'السمارة': 'Essemara' };
var MOTS_CASA = ['casablanca', 'casa', 'casa blanca', 'dar el beida', 'dar al baida', 'الدار البيضاء', 'البيضاء', 'كازا'];

/**
 * Trouve le district Sendit d'une ville tapée par le client.
 * Retourne {id, name, methode, suggestion}. id vide = pas sûr → à corriger à la main.
 */
function trouverVille(tapee, adresse, dist, corr) {
  var t = norm(tapee), a = norm(adresse);
  var res = function (d, m) { return { id: d.id, name: d.name, methode: m, suggestion: '' }; };
  if (!t) return { id: '', name: '', methode: 'vide', suggestion: '' };
  var byName = {}, cles = [];
  dist.forEach(function (d) {
    byName[norm(d.name)] = d;
    var casa = /^casablanca - /i.test(d.name);
    cles.push({ k: norm(d.name), d: d, casa: casa });
    if (d.arabic_name) cles.push({ k: norm(d.arabic_name), d: d, casa: casa });
    if (casa) cles.push({ k: norm(d.name.replace(/^casablanca - /i, '')), d: d, casa: true, quartier: true });
  });
  // 0. client à Casablanca : le quartier écrit dans l'adresse passe avant tout
  var tSans = t;
  MOTS_CASA.forEach(function (m) { tSans = (' ' + tSans + ' ').replace(' ' + norm(m) + ' ', ' ').trim(); });
  if (!tSans || (corr && corr[t] && /^casablanca - autres/i.test(corr[t]))) {
    var qa = null;
    cles.forEach(function (c) {
      if (c.quartier && c.k.length >= 3 && (' ' + a + ' ').indexOf(' ' + c.k + ' ') >= 0 && (!qa || c.k.length > qa.k.length)) qa = c;
    });
    if (qa) return res(qa.d, 'quartier trouvé dans l\'adresse');
  }
  if (ALIAS[t] && byName[norm(ALIAS[t])]) return res(byName[norm(ALIAS[t])], 'nom connu');
  // 1. table de corrections de l'onglet Réglages
  if (corr && corr[t] && byName[norm(corr[t])]) return res(byName[norm(corr[t])], 'correction Réglages');
  // 2. nom exact (français ou arabe)
  var ex = cles.filter(function (c) { return c.k === t && !c.quartier; });
  if (ex.length && ex.every(function (c) { return c.d.id === ex[0].d.id; })) return res(ex[0].d, 'exact');
  // 3. ville tapée = un quartier de Casablanca (ex. « Maarif »)
  var q = cles.filter(function (c) { return c.quartier && c.k === t; });
  if (q.length) return res(q[0].d, 'quartier Casablanca');
  // 4. sans les mots « casablanca/casa » (ex. « Tit Mellil Casablanca »)
  var sansCasa = t;
  MOTS_CASA.forEach(function (m) { sansCasa = (' ' + sansCasa + ' ').replace(' ' + norm(m) + ' ', ' ').trim(); });
  var estCasa = sansCasa !== t || MOTS_CASA.some(function (m) { return norm(m) === t; });
  var essai = function (txt) {
    if (!txt) return null;
    var ex2 = cles.filter(function (c) { return c.k === txt && !c.quartier; });
    if (ex2.length) return { d: ex2[0].d, m: 'exact' };
    // préfixe unique (« bouskoura » → « Bouskoura-Centre » s'il existe)
    var pre = cles.filter(function (c) { return !c.quartier && (c.k + ' ').indexOf(txt + ' ') === 0; });
    var ids = {}; pre.forEach(function (c) { ids[c.d.id] = c.d; });
    var u = Object.keys(ids);
    if (u.length === 1) return { d: ids[u[0]], m: 'début du nom' };
    var centre = pre.filter(function (c) { return c.k === txt + ' centre'; })[0];
    if (centre) return { d: centre.d, m: 'ville (centre)' };
    // faute d'orthographe : la plus proche, si nettement la meilleure
    var parId = {};
    cles.forEach(function (c) {
      if (c.quartier && !estCasa) return;
      var dd = dist2(txt, c.k);
      if (!(c.d.id in parId) || dd < parId[c.d.id].dd) parId[c.d.id] = { dd: dd, d: c.d };
    });
    var tri = Object.keys(parId).map(function (k) { return parId[k]; }).sort(function (x, y) { return x.dd - y.dd; });
    var best = tri[0], bd = best ? best.dd : 99, second = tri[1] ? tri[1].dd : 99;
    var tol = txt.length <= 4 ? 0 : txt.length <= 7 ? 1 : 2;
    if (best && bd <= tol && second > bd) return { d: best.d, m: 'orthographe corrigée' };
    return best && bd <= tol + 2 ? { sug: best.d.name } : null;
  };
  if (sansCasa && sansCasa !== t) {
    var r0 = essai(sansCasa);
    if (r0 && r0.d) return res(r0.d, r0.m);
  }
  if (estCasa) {
    // quartier dans l'adresse (le plus long nom trouvé)
    var trouve = null;
    cles.forEach(function (c) {
      if (c.quartier && c.k.length >= 3 && (' ' + a + ' ' + sansCasa + ' ').indexOf(' ' + c.k + ' ') >= 0 && (!trouve || c.k.length > trouve.k.length)) trouve = c;
    });
    if (trouve) return res(trouve.d, 'quartier trouvé dans l\'adresse');
    var autres = dist.filter(function (d) { return /^casablanca - autres quartiers$/i.test(d.name); })[0];
    if (autres) return res(autres, 'Casablanca (autres quartiers)');
  }
  var r1 = essai(t);
  if (r1 && r1.d) return res(r1.d, r1.m);
  return { id: '', name: '', methode: 'introuvable', suggestion: r1 && r1.sug ? r1.sug : '' };
}

function installerPhase2() { installerPhase2_(); tourner(); }

/** UNE FOIS (accord de Sabah) : portefeuille et coffret cadeau NEUTRES (vendus sur le site depuis les dossiers GitHub)
 *  deviennent des produits suivis. Stock : 2 lignes après Boîte 12 (Compté / date VIDES = à donner par Sabah).
 *  Coûts : prix 169 / 120, coût VIDE = INCONNU. Lien WhatsApp (col K) : montre la commande complète + demande de confirmer la photo. */
function migrerExtras() {
  var ss = SpreadsheetApp.getActive(), st = ss.getSheetByName(T_STOCK), co = ss.getSheetByName(T_COUTS);
  if (st.getRange(30, 1).getValue() === 'Portefeuille') return 'déjà fait';
  if (st.getRange(29, 1).getValue() !== 'Boîte 12') throw new Error('Stock pas dans la forme attendue (ligne 29 ≠ Boîte 12)');
  st.insertRowsAfter(29, 2);   // les lignes manuelles (portefeuilles du 26 déc., Benyar, coffret test) descendent, formules suivies
  st.getRange(30, 1, 2, 5).setValues([['Portefeuille', '-', '', '', 0], ['Coffret cadeau', '-', '', '', 0]]);
  st.getRange(30, 3, 2, 3).setBackground('#fff4d6');
  var r = 20; while (co.getRange(r, 1).getValue() !== '') r++;
  co.getRange(r, 1, 2, 4).setValues([
    ['Portefeuille', 169, '', 'INCONNU – coût par pièce à donner par Sabah'],
    ['Coffret cadeau', 120, '', 'INCONNU – coût par pièce à donner par Sabah']]);
  co.getRange(r, 3, 2, 1).setBackground('#fff4d6');
  var fr = ss.getSheetByName(FR);
  var fk = fr.getRange('K1').getFormula(), ancien = '"* اللون: "&C:C';
  if (fk.indexOf(ancien) >= 0) fk = fk.replace(ancien, 'IF(OR(REGEXMATCH(TO_TEXT(B:B)," x[0-9]"),TO_TEXT(C:C)=""),"* الطلب: "&B:B,"* اللون: "&C:C)');
  var fin = '&CHAR(10)&CHAR(10)&"واش كلشي صحيح؟ 😊"';
  if (fk.indexOf(fin) >= 0 && fk.indexOf('portefeuille') < 0) fk = fk.replace(fin,
    '&IF(REGEXMATCH(LOWER(TO_TEXT(B:B)),"portefeuille|coffret"),CHAR(10)&CHAR(10)&"📸 غادي نصيفطو ليك دابا تصويرة ديال المنتج بالضبط، عافاك أكد لينا واش هو هذا اللي بغيتي.","")' + fin);
  fr.getRange('K1').setFormula(fk);
  tourner();
  return 'ok';
}

if (typeof module !== 'undefined') module.exports = { trouverCouleur_: trouverCouleur_, lireArticles: lireArticles, normTel: normTel, norm: norm, trouverVille: trouverVille, produits_: produits_, chercherColis: chercherColis };

/* =====================================================================
 * PHASE 2 : Coûts, Stock, Tableau de bord, Pub, raison d'annulation
 * Onglets à remplir par Sabah : Coûts (rarement), Stock (comptage +
 * arrivées), Pub (dépense par semaine). Le reste est calculé à chaque synchro.
 * ===================================================================== */

var T_COUTS = 'Coûts', T_STOCK = 'Stock', T_TDB = 'Tableau de bord', T_PUB = 'Pub';
var C_RAISON = C_CODE + NOUV.length; // X : raison annulation / refus (saisie)
var RAISONS = ['Pas de réponse', 'A changé d\'avis', 'Prix', 'Fausse commande', 'Absent / injoignable', 'Doublon', 'Test', 'Autre'];

var CATALOGUE = [
  ['MC-01', ['Noir', 'Blanc', 'Blanc et bleu']],
  ['MC-02', ['Vert', 'Blanc', 'Noir']],
  ['MC-03', ['Gris', 'Bleu avec cadran blanc', 'Bleu', 'Marron']],
  ['MC-04', ['Noir', 'Blanc']],
  ['MC-05', ['Noir', 'Blanc']],
  ['MC-06', ['Noir et or', 'Noir']],
  ['MC-07', ['Gris']],
  ['MC-08', ['Marron', 'Noir cadran blanc', 'Gris', 'Bleu', 'Vert', 'Noir cadran noir']],
  ['MC-09', ['Blanc', 'Noir', 'Vert']],
  ['Boîte 6', ['-']],
  ['Boîte 12', ['-']],
  // portefeuille et coffret : la couleur / le modèle vient des dossiers GitHub (nom libre), confirmé sur WhatsApp ;
  // suivis comme UN produit chacun (stock, coût), la couleur reste écrite dans la commande
  ['Portefeuille', ['-']],
  ['Coffret cadeau', ['-']]
];

/** Texte produit (commande ou Sendit) → [{modele, couleur, qte}] ; couleur '?' si inconnue. */
function lireArticles(texte, couleurCol) {
  var out = [];
  // le site sépare les articles par « | » ; dans chaque morceau, découper à chaque « MC-0x » / « boîte »
  // (« montre MC08 noir MC05 BLANC » = 2 articles). Un morceau portefeuille / coffret = 1 article,
  // même si le nom du dossier contient « boîte » ou « MC ».
  var segs = [];
  String(texte || '').split('|').forEach(function (t) {
    var tp = norm(t).replace(/^[^a-z0-9]+/, '');
    var mx = t.search(/portefeuille|coffret/i);
    if (mx >= 0 && !/^(mc\s*-?\s*0?\d|bo)/.test(tp)) { segs.push(t.slice(mx)); return; }
    var re = /(mc\s*-?\s*0?\d|bo[iî]te|portefeuille|coffret)/ig, pos = [], m;
    while ((m = re.exec(t)) !== null) pos.push(m.index);
    pos.forEach(function (p0, j) { segs.push(t.slice(p0, j + 1 < pos.length ? pos[j + 1] : t.length)); });
  });
  segs.forEach(function (seg) {
    var n = norm(seg), modele;
    if (/^portefeuille/.test(n)) modele = 'Portefeuille';
    else if (/^coffret/.test(n)) modele = 'Coffret cadeau';
    else if (/^bo/.test(n)) modele = /12/.test(n) ? 'Boîte 12' : 'Boîte 6';
    else modele = 'MC-0' + n.match(/mc\s*-?\s*0?(\d)/)[1];
    var q = 1, mq = seg.match(/x\s*(\d+)/i) || seg.match(/[a-z](\d)\s*[|,-]?\s*$/i);
    if (mq) q = parseInt(mq[1], 10) || 1;
    out.push({ modele: modele, couleur: trouverCouleur_(modele, n), qte: q });
  });
  if (couleurCol && out.length === 1 && out[0].couleur === '?') out[0].couleur = trouverCouleur_(out[0].modele, norm(couleurCol));
  if (couleurCol && out.length > 1) {
    var cs = String(couleurCol).split(',');
    out.forEach(function (a, i) { if (a.couleur === '?' && cs[i]) a.couleur = trouverCouleur_(a.modele, norm(cs[i])); });
  }
  return out;
}

function trouverCouleur_(modele, n) {
  var cat = CATALOGUE.filter(function (c) { return c[0] === modele; })[0];
  if (!cat) return '?';
  if (cat[1].length === 1) return cat[1][0];
  if (modele === 'MC-08') { // « Noir » seul = ancien nom de « Noir cadran blanc » (avant le 2 déc.)
    if (/noir cadran noir|noir noir|nn\b/.test(n)) return 'Noir cadran noir';
    if (/noir/.test(n)) return 'Noir cadran blanc';
  }
  var best = '?', lg = 0;
  cat[1].forEach(function (c) {
    var k = norm(c);
    if ((' ' + n + ' ').indexOf(' ' + k + ' ') >= 0 || (k.length > 3 && n.indexOf(k) >= 0)) if (k.length > lg) { best = c; lg = k.length; }
  });
  if (best === '?' && modele === 'MC-03' && /bleu.*blanc/.test(n)) best = 'Bleu avec cadran blanc';
  return best;
}

/* ---------- installation des onglets de saisie (une seule fois) ---------- */
function installerPhase2_() {
  var ss = SpreadsheetApp.getActive();
  var fr = ss.getSheetByName(FR);
  fr.getRange(1, C_RAISON).setValue('Raison (annulé / refusé)').setFontWeight('bold').setBackground('#fff4d6');
  fr.getRange(2, C_RAISON, Math.max(1, fr.getMaxRows() - 1), 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(RAISONS).setAllowInvalid(true).build());

  if (!ss.getSheetByName(T_COUTS)) {
    var c = ss.insertSheet(T_COUTS);
    c.getRange(1, 1, 12, 4).setValues([
      ['Produit', 'Prix de vente (DH)', 'Coût unitaire (DH)', 'Statut du coût'],
      ['MC-01', 249, 120, 'CONFIRMÉ'], ['MC-02', 229, 80, 'CONFIRMÉ'], ['MC-03', 249, 120, 'CONFIRMÉ'],
      ['MC-04', 299, '', 'INCONNU'], ['MC-05', 299, '', 'INCONNU'], ['MC-06', 249, '', 'INCONNU'],
      ['MC-07', 249, '', 'INCONNU'], ['MC-08', 249, 90, 'ESTIMATION (Sabah 17 déc.)'], ['MC-09', 249, '', 'INCONNU'],
      ['Boîte 6', 219, 120, 'CONFIRMÉ'], ['Boîte 12', 299, 150, 'CONFIRMÉ']
    ]);
    c.getRange(1, 6, 8, 3).setValues([
      ['Paramètre', 'Valeur', 'Statut'],
      ['Emballage outils par commande (sachet, stickers, scotch)', 1, 'CONFIRMÉ (Sabah 18 déc.)'],
      ['Carton 1M (DH)', 2, 'CONFIRMÉ'],
      ['Carton 2M (DH)', 2.5, 'CONFIRMÉ'],
      ['Boîte M (DH)', 5, 'CONFIRMÉ'],
      ['Frais Sendit par virement (DH)', 5, 'CONFIRMÉ (factures Sendit)'],
      ['DH pour 1 $ (pub)', 10, 'APPROX.'],
      ['Règle emballage', '1 montre = outils + carton 1M + boîte M ; 2 montres et + = outils + carton 2M + 1 boîte M par montre', 'ESTIMATION']
    ]);
    c.getRange('A1:D1').setFontWeight('bold'); c.getRange('F1:H1').setFontWeight('bold');
    c.getRange('C2:C12').setBackground('#fff4d6'); c.getRange('G2:G7').setBackground('#fff4d6');
    c.setColumnWidth(6, 360); c.setColumnWidth(8, 220);
    c.getRange('A14').setValue('Cases jaunes = vous tapez. Coût vide = INCONNU : le profit de ce produit n\'est pas calculé.');
  }

  if (!ss.getSheetByName(T_STOCK)) {
    var s = ss.insertSheet(T_STOCK);
    var head = ['Modèle', 'Couleur', 'Compté (pièces)', 'Date du comptage', 'Arrivées depuis comptage',
      'Partis (ramassés)', 'Revenus (retours)', 'Réservés (colis pas ramassés)', 'Stock actuel', 'Disponible',
      'Commandes 7 j', 'Commandes 14 j', 'Commandes 30 j', 'Signal', 'Fournisseur', 'Délai (jours)', 'Notes'];
    s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    var rows = [], d = new Date(2026, 11, 18, 1, 50);
    CATALOGUE.forEach(function (c) { c[1].forEach(function (col) {
      var n = '';
      if (c[0] === 'MC-08' && col === 'Marron') n = 15;
      if (c[0] === 'MC-08' && col === 'Noir cadran blanc') n = 20;
      if (c[0] === 'MC-08' && col === 'Gris') n = 5;
      rows.push([c[0], col, n, n === '' ? '' : d, 0, '', '', '', '', '', '', '', '', '', '', '', n === '' ? '' : 'Tableau 18 déc. (Marron et Noir avec « ? »)']);
    }); });
    s.getRange(2, 1, rows.length, head.length).setValues(rows);
    s.getRange(2, 3, rows.length, 3).setBackground('#fff4d6');
    s.getRange(2, 15, rows.length, 3).setBackground('#fff4d6');
    s.setFrozenRows(1); s.setFrozenColumns(2);
    var r0 = rows.length + 4;
    s.getRange(r0, 1, 4, 6).setValues([
      ['Emballage', 'Compté', 'Date du comptage', 'Arrivées depuis', 'Utilisés depuis', 'Reste'],
      ['Carton 1M', 22, d, 0, '', ''], ['Carton 2M', 9, d, 0, '', ''], ['Boîte M', 62, d, 0, '', '']
    ]);
    s.getRange(r0, 1, 1, 6).setFontWeight('bold');
    s.getRange(r0 + 1, 2, 3, 3).setBackground('#fff4d6');
    s.getRange(r0 + 5, 1).setValue('Cases jaunes = vous tapez. Comptez tout le stock une fois par mois : mettez le nombre et la date, remettez « Arrivées » à 0.');
  }

  if (!ss.getSheetByName(T_PUB)) {
    var p = ss.insertSheet(T_PUB);
    p.getRange(1, 1, 1, 3).setValues([['Semaine (lundi)', 'Dépense pub ($)', 'Notes']]).setFontWeight('bold');
    p.getRange('A2').setValue('Une ligne par semaine. Rempli par l\'équipe (lecture Meta) ou par vous.');
  }
  if (!ss.getSheetByName(T_TDB)) ss.insertSheet(T_TDB, 0);
  var sys = ss.getSheetByName(T_SYS);
  if (!reglageExiste_('Restock : stock sous')) sys.appendRow(['Restock : stock sous', 5, 'Règle de Sabah : moins de 5 pièces ET commandes qui continuent.']);
  if (!reglageExiste_('Santé : à partir du')) sys.appendRow(['Santé : à partir du', new Date(2026, 11, 17), 'Onglet Santé commence à cette date (relance du 17 déc.). Avant = onglet « Santé – historique ».']);
  if (!reglageExiste_('Dû à Meta ($)')) sys.appendRow(['Dû à Meta ($)', 0, 'Facture Meta non payée. Affiché dans Santé comme dette, pas comme coût (la pub est déjà comptée par jour dans Pub).']);
  if (!reglageExiste_('Voyant vert : $ pub par commande ≤')) sys.appendRow(['Voyant vert : $ pub par commande ≤', 5.5, 'Règle « ça marche » MC-08 (Ads Manager).']);
  if (!reglageExiste_('Voyant rouge : $ pub par commande >')) sys.appendRow(['Voyant rouge : $ pub par commande >', 7.08, 'Seuil de rentabilité MC-08 (Finance, 18 déc., emballage 8 DH ESTIMATION).']);
  if (!reglageExiste_('Restock : commandes min sur 7 j')) sys.appendRow(['Restock : commandes min sur 7 j', 1, '« Les commandes continuent » = au moins X commandes de cette couleur sur 7 jours (à confirmer par Sabah).']);
}

function reglageExiste_(nom) {
  var sh = SpreadsheetApp.getActive().getSheetByName(T_SYS);
  return sh.getRange(1, 1, sh.getLastRow(), 1).getValues().some(function (r) { return r[0] === nom; });
}

/* ---------- calculs à chaque synchro ---------- */
function majPhase2_(colis) {
  var ss = SpreadsheetApp.getActive();
  if (!ss.getSheetByName(T_STOCK) || !ss.getSheetByName(T_COUTS)) return;
  var dist = lireVilles_();
  var cmds = lireCommandes_(FR, dist);
  var raisons = {};
  var fr = ss.getSheetByName(FR);
  fr.getRange(2, C_RAISON, Math.max(1, fr.getLastRow() - 1), 1).getValues().forEach(function (r, i) { raisons[i + 2] = String(r[0] || ''); });
  // articles par colis : commande liée d'abord, sinon texte Sendit
  var artCmd = {};
  cmds.forEach(function (c) {
    c.articles = lireArticles(c.produits, c.couleur);
    if (c.code && colis.byCode[c.code]) artCmd[c.code] = (artCmd[c.code] || []).concat(c.articles);
  });
  var liesCodes = {};
  cmds.forEach(function (c) { if (c.code) liesCodes[c.code] = true; });
  colis.liste.forEach(function (p) {
    p.horsSite = !liesCodes[p.code];
    p.articles = artCmd[p.code] || lireArticles(p.products, '');
  });
  // Livraison en main propre (Sabah livre lui-même) : Statut « Livré main propre », sans colis Sendit.
  // Comptée comme un colis LIVRÉ fictif : CA = prix de la ligne, 0 DH Sendit, emballage compté, sort du stock.
  // N'apparaît pas dans l'onglet Sendit (écrit avant), aucun colis n'est créé (seul « Confirmé » en crée).
  cmds.forEach(function (c) {
    if (!/^livr[ée] main propre/i.test(c.statut) || c.code || !c.ts) return;
    colis.liste.push({
      code: 'MAIN-' + c.reference, status: 'DELIVERED', statusReturn: '', name: c.nom, tel: c.tel, tel9: String(c.tel || '').slice(-9),
      amount: parseFloat(String(c.prix).replace(',', '.')) || 0, fee: 0, ville: c.villeSendit || c.villeTapee, products: c.produits,
      reference: c.reference, created: c.ts, last: c.ts, exclu: false, horsSite: false, mainPropre: true, articles: c.articles
    });
  });
  var couts = lireCouts_();
  var factures = [];
  try { factures = lireFactures_(couts); } catch (e) { factures = []; journal_('Virements', '', '', 'ERREUR', String(e).slice(0, 300)); }
  majStock_(cmds, colis);
  majTableau_(cmds, colis, couts, factures, raisons);
  try { installerLectureVrac_(); lireCollerVrac_(); } catch (e) { journal_('Lecture WA', '', '', 'ERREUR', String(e).slice(0, 300)); }
  var autres = lireColler_(colis);
  try { majToutes_(cmds, autres, colis); } catch (e) { journal_('Toutes', '', '', 'ERREUR', String(e).slice(0, 300)); }
  majSante_(cmds, colis, couts, factures, autres);
}

/** Toutes les factures (virements) Sendit, toutes pages. Ajoute les nouvelles à l'onglet « Virements Sendit » et met à jour le Statut des anciennes (rien d'autre). */
var T_VIR = 'Virements Sendit';
function lireFactures_(k) {
  var all = [], page = 1, last = 1;
  do {
    var j = get_('/invoices?page=' + page);
    all = all.concat(lignes_(j));
    last = Number(j.last_page || (j.data && j.data.last_page)) || 1;
    page++;
  } while (page <= last && page <= 50);
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(T_VIR);
  if (!sh) { sh = ss.insertSheet(T_VIR); sh.getRange(1, 1, 1, 5).setValues([['Facture', 'Date', 'Versé par Sendit (DH)', 'Frais virement (DH)', 'Statut']]).setFontWeight('bold'); }
  var n = sh.getLastRow(), vus = {};
  if (n > 1) sh.getRange(2, 1, n - 1, 1).getValues().forEach(function (r) { vus[String(r[0]).trim()] = true; });
  var nouv = all.filter(function (f) { return f.code && !vus[f.code]; })
    .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); })
    .map(function (f) { return [f.code, String(f.date), Number(f.amount) || 0, k.virement, f.status || '']; });
  // statut des factures déjà listées (PENDING → PAID…) : seule la colonne Statut est mise à jour
  if (n > 1) {
    var st = {}; all.forEach(function (f) { if (f.code) st[f.code] = f.status || ''; });
    var rg = sh.getRange(2, 1, n - 1, 5), vv = rg.getValues(), chg = false;
    var col = vv.map(function (r) { var nv = st[String(r[0]).trim()]; if (nv && nv !== r[4]) { chg = true; return [nv]; } return [r[4]]; });
    if (chg) sh.getRange(2, 5, n - 1, 1).setValues(col);
  }
  if (nouv.length) {
    sh.getRange(n + 1, 2, nouv.length, 1).setNumberFormat('@');
    sh.getRange(n + 1, 1, nouv.length, 5).setValues(nouv);
  }
  return all;
}

function lireCouts_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(T_COUTS);
  var v = sh.getRange(2, 1, 29, 4).getValues().filter(function (r) { return r[0] !== '' && r[2] !== '' || /^(MC-|Bo)/.test(r[0]); }), p = sh.getRange(2, 6, 6, 2).getValues();
  var prod = {};
  v.forEach(function (r) { prod[r[0]] = { prix: Number(r[1]) || 0, cout: r[2] === '' ? null : Number(r[2]), statut: r[3] }; });
  return { prod: prod, outils: Number(p[0][1]) || 0, carton1: Number(p[1][1]) || 0, carton2: Number(p[2][1]) || 0,
           boite: Number(p[3][1]) || 0, virement: Number(p[4][1]) || 0, taux: Number(p[5][1]) || 10,
           fraisCmd: Number(String(sh.getRange('G10').getValue()).replace(',', '.')) || 0 };
}

function emballage_(articles, k) {
  var n = articles.reduce(function (s, a) { return s + (/^MC/.test(a.modele) ? a.qte : 0); }, 0) || 1;
  return { dh: k.outils + (n > 1 ? k.carton2 : k.carton1) + k.boite * n, c1: n > 1 ? 0 : 1, c2: n > 1 ? 1 : 0, b: n };
}

function majStock_(cmds, colis) {
  var sh = SpreadsheetApp.getActive().getSheetByName(T_STOCK);
  var nCat = CATALOGUE.reduce(function (s, c) { return s + c[1].length; }, 0);
  var v = sh.getRange(2, 1, nCat, 17).getValues();
  var seuil = Number(reglage_('Restock : stock sous')) || 5, minCmd = Number(reglage_('Restock : commandes min sur 7 j')) || 1;
  var now = new Date();
  var cle = function (m, c) { return m + '|' + c; };
  var dem = {}, inconnus = {};
  var ajouterDem = function (arts, quand) {
    arts.forEach(function (a) {
      var k = cle(a.modele, a.couleur), j = (now - quand) / 864e5;
      if (!dem[k]) dem[k] = [0, 0, 0];
      if (j <= 7) dem[k][0] += a.qte; if (j <= 14) dem[k][1] += a.qte; if (j <= 30) dem[k][2] += a.qte;
    });
  };
  cmds.forEach(function (c) { if (c.statut !== 'Annulé' && c.ts) ajouterDem(c.articles, c.ts); });
  colis.liste.forEach(function (p) { if (p.horsSite && !p.exclu && p.created) ajouterDem(p.articles, p.created); });
  var out = v.map(function (r) {
    var k = cle(r[0], r[1]);
    var compte = r[2] === '' ? null : Number(r[2]);
    var dc = r[3] instanceof Date ? r[3] : null, arr = Number(r[4]) || 0;
    var partis = 0, revenus = 0, reserves = 0;
    if (dc) colis.liste.forEach(function (p) {
      if (p.exclu || !p.created || p.created < dc) return;
      p.articles.forEach(function (a) {
        if (cle(a.modele, a.couleur) !== k) return;
        if (p.status === 'PENDING') reserves += a.qte; else partis += a.qte;
        if (p.statusReturn === 'RETURN_SELLER') revenus += a.qte;
      });
    });
    var actuel = compte === null ? '' : compte + arr - partis + revenus;
    var dispo = actuel === '' ? '' : actuel - reserves;
    var d = dem[k] || [0, 0, 0];
    var sig;
    if (actuel === '') sig = d[2] > 0 ? 'À COMPTER (se vend)' : 'À COMPTER';
    else if (dispo <= 0 && d[1] > 0) sig = 'ÉPUISÉ – commandes en cours';
    else if (dispo <= 0) sig = 'ÉPUISÉ';
    else if (dispo < seuil && d[0] >= minCmd) sig = 'RESTOCK';
    else if (dispo === 1 && d[2] === 0) sig = 'TEST';
    else if (d[2] === 0) sig = 'DORMANT (0 commande 30 j)';
    else sig = 'OK';
    return [dc ? partis : '', dc ? revenus : '', dc ? reserves : '', actuel, dispo, d[0], d[1], d[2], sig];
  });
  sh.getRange(2, 6, nCat, 9).setValues(out);
  // Stock actuel, Disponible et Signal en formules : ils changent dès que vous tapez Compté / Arrivées
  var fI = [], fJ = [], fN = [];
  for (var i = 0; i < nCat; i++) {
    fI.push(['=IF(RC3="","",RC3+N(RC5)-N(RC6)+N(RC7))']);
    fJ.push(['=IF(RC9="","",RC9-N(RC8))']);
    fN.push(['=IF(RC9="",IF(RC13>0,"À COMPTER (se vend)","À COMPTER"),IF(RC10<=0,IF(RC12>0,"ÉPUISÉ – commandes en cours","ÉPUISÉ"),' +
      'IF(AND(RC10<' + seuil + ',RC11>=' + minCmd + '),"RESTOCK",IF(AND(RC10=1,RC13=0),"TEST",IF(RC13=0,"DORMANT (0 commande 30 j)","OK")))))']);
  }
  sh.getRange(2, 9, nCat, 1).setFormulasR1C1(fI);
  sh.getRange(2, 10, nCat, 1).setFormulasR1C1(fJ);
  sh.getRange(2, 14, nCat, 1).setFormulasR1C1(fN);
  // couleur inconnue : à part, pour le comptage du mois
  var r0 = nCat + 4;
  var emb = sh.getRange(r0 + 1, 1, 3, 4).getValues(), k = lireCouts_();
  var used = [0, 0, 0];
  emb.forEach(function (e, i) {
    var dc = e[2] instanceof Date ? e[2] : null; if (!dc) return;
    colis.liste.forEach(function (p) {
      if (p.exclu || !p.created || p.created < dc || p.status === 'PENDING') return;
      var x = emballage_(p.articles, k); used[i] += [x.c1, x.c2, x.b][i];
    });
  });
  sh.getRange(r0 + 1, 5, 3, 1).setValues(emb.map(function (e, i) { return [e[1] === '' ? '' : used[i]]; }));
  sh.getRange(r0 + 1, 6, 3, 1).setFormulasR1C1([0, 1, 2].map(function () { return ['=IF(RC2="","",RC2+N(RC4)-N(RC5))']; }));
}

function majTableau_(cmds, colis, k, factures, raisons) {
  var sh = SpreadsheetApp.getActive().getSheetByName(T_TDB);
  var now = new Date();
  var lundi = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  var debutMois = new Date(now.getFullYear(), now.getMonth(), 1);
  // Nouveau départ (⚙ Système « Santé : à partir du ») : tout avant = colonne Historique.
  var d0 = reglage_('Santé : à partir du');
  var depart = d0 instanceof Date ? new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()) : new Date(2000, 0, 1);
  var apres = function (d) { return d < depart ? depart : d; };
  var jj = Utilities.formatDate(depart, Session.getScriptTimeZone(), 'dd/MM');
  var periodes = [
    ['Depuis le nouveau départ (' + jj + ')', depart, now],
    ['Cette semaine', apres(lundi), now],
    ['Semaine dernière', apres(new Date(lundi.getTime() - 7 * 864e5)), lundi],
    ['Ce mois', apres(debutMois), now],
    ['Historique (avant le ' + jj + ')', new Date(2000, 0, 1), depart]
  ];
  var pub = lirePub_();
  var dans = function (d, p) { return d && d >= p[1] && d < p[2]; };
  var lignes = [
    'Commandes site reçues', 'dont annulées avant envoi', 'Commandes hors site (vues dans Sendit)', 'Colis créés',
    'Livrés', 'Refusés à la porte', 'Annulés chez Sendit', 'En cours / pas encore ramassés',
    'Taux de livraison (livrés ÷ colis terminés)', 'Refus à la porte (refusés ÷ arrivés chez le client)',
    'Chiffre d\'affaires livré (DH)', 'Coût des produits livrés (DH)', 'Frais de livraison Sendit (DH)',
    'Emballage (DH, tous colis partis)', 'Frais de virement Sendit (DH)', 'Pub (DH)', 'Frais par commande livrée (DH, Coûts G10 × livrés)',
    'PROFIT (DH)', 'Profit par commande livrée (DH)', 'Argent reçu de Sendit (DH)', 'Coûts inconnus (pièces livrées sans coût)'
  ];
  var cols = periodes.map(function (p) {
    var site = cmds.filter(function (c) { return dans(c.ts, p) && !/test/i.test(c.nom); });
    var annAv = site.filter(function (c) { return c.statut === 'Annulé' && !c.code; }).length;
    var pc = colis.liste.filter(function (x) { return !x.exclu && dans(x.created, p); });
    var hors = pc.filter(function (x) { return x.horsSite; }).length;
    var st = function (s) { return pc.filter(function (x) { return x.status === s; }); };
    var liv = st('DELIVERED'), ref = st('REJECTED'), ann = st('CANCELED');
    var enCours = pc.length - liv.length - ref.length - ann.length;
    var fin = liv.length + ref.length + ann.length;
    var ca = 0, cp = 0, frais = 0, inconnu = 0;
    ref.concat(ann).forEach(function (x) { frais += x.fee; }); // 10 DH si annulé après ramassage
    liv.forEach(function (x) {
      ca += x.amount; frais += x.fee;
      if (!x.articles.length) inconnu += 1;
      x.articles.forEach(function (a) { var c = k.prod[a.modele]; if (c && c.cout !== null && !isNaN(c.cout)) cp += c.cout * a.qte; else inconnu += a.qte; });
    });
    var emb = 0;
    pc.forEach(function (x) { if (x.status !== 'PENDING') emb += emballage_(x.articles, k).dh; });
    var fac = factures.filter(function (f) { return dans(dateSendit_(f.date + ' 12:00:00'), p); });
    var vir = fac.length * k.virement, recu = fac.reduce(function (s, f) { return s + (Number(f.amount) || 0); }, 0);
    var pubDh = pub.filter(function (w) { return dans(w[0], p); }).reduce(function (s, w) { return s + w[1]; }, 0) * k.taux;
    var fCmd = liv.length * k.fraisCmd;
    var profit = ca - cp - frais - emb - vir - pubDh - fCmd;
    return [site.length, annAv, hors, pc.length, liv.length, ref.length, ann.length, enCours,
      fin ? liv.length / fin : '', (liv.length + ref.length) ? ref.length / (liv.length + ref.length) : '',
      ca, cp, frais, emb, vir, pubDh, fCmd, profit, liv.length ? profit / liv.length : '', recu, inconnu];
  });
  var tab = [['MC WATCHES – TABLEAU DE BORD', '', '', '', '', ''],
             ['Mis à jour : ' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') + ' (toutes les 10 min). Colis comptés à leur date de création. Pub = onglet Pub.', '', '', '', '', ''],
             [''].concat(periodes.map(function (p) { return p[0]; }))];
  lignes.forEach(function (l, i) { tab.push([l].concat(cols.map(function (c) { return c[i]; }))); });

  // par produit (depuis le début)
  tab.push(['', '', '', '', '', '']);
  tab.push(['PAR PRODUIT (depuis le ' + jj + ')', 'Livrés', 'Refusés', 'Annulés', 'En cours', 'Marge avant pub par livré (DH)']);
  var parP = {};
  colis.liste.forEach(function (x) {
    if (x.exclu || !dans(x.created, periodes[0])) return;
    x.articles.forEach(function (a) {
      var key = a.modele + (a.couleur === '?' ? ' (couleur ?)' : a.couleur !== '-' ? ' ' + a.couleur : '');
      if (!parP[key]) parP[key] = { m: a.modele, l: 0, r: 0, a: 0, e: 0 };
      var o = parP[key];
      if (x.status === 'DELIVERED') o.l += a.qte; else if (x.status === 'REJECTED') o.r += a.qte; else if (x.status === 'CANCELED') o.a += a.qte; else o.e += a.qte;
    });
  });
  Object.keys(parP).sort(function (a, b) { return parP[b].l - parP[a].l; }).forEach(function (key) {
    var o = parP[key], c = k.prod[o.m];
    var marge = (c && c.cout !== null) ? c.prix - c.cout - 35.3 - (k.outils + k.carton1 + k.boite) : 'coût inconnu';
    tab.push([key, o.l, o.r, o.a, o.e, marge]);
  });

  // raisons d'annulation / refus (ce mois)
  tab.push(['', '', '', '', '', '']);
  tab.push(['RAISONS ANNULÉ / REFUSÉ (depuis le ' + jj + ')', 'Nombre', '', '', '', '']);
  var rc = {};
  cmds.forEach(function (c) { var r = raisons[c.row]; if (r && dans(c.ts, periodes[0])) rc[r] = (rc[r] || 0) + 1; });
  var rk = Object.keys(rc);
  if (!rk.length) tab.push(['(remplir la colonne X « Raison » dans Form Responses 1)', '', '', '', '', '']);
  rk.sort(function (a, b) { return rc[b] - rc[a]; }).forEach(function (r) { tab.push([r, rc[r], '', '', '', '']); });

  // alertes
  tab.push(['', '', '', '', '', '']);
  tab.push(['À FAIRE / ALERTES', 'Nombre', 'Détail', '', '', '']);
  var al = SpreadsheetApp.getActive().getSheetByName(FR).getRange(2, C_CODE, Math.max(1, cmds.length + 5), NOUV.length).getValues();
  var tsLigne = {}; cmds.forEach(function (c) { tsLigne[c.row] = c.ts; });
  var compte = function (re, nouv) { var n = 0, l = []; al.forEach(function (r, i) { if (re.test(String(r[7])) && (!nouv || (tsLigne[i + 2] && tsLigne[i + 2] >= depart))) { n++; l.push('L' + (i + 2)); } }); return [n, l.slice(0, 15).join(', ')]; };
  var pend = colis.liste.filter(function (x) { return !x.exclu && x.status === 'PENDING' && (now - x.created) > 864e5; });
  var fini = { DELIVERED: 1, REJECTED: 1, CANCELED: 1 };
  var anciens = colis.liste.filter(function (x) { return !x.exclu && x.created && x.created < depart && !fini[x.status]; });
  [['Commandes pas confirmées', compte(/NON CONFIRM/)],
   ['Colis pas ramassés depuis + 1 jour', [pend.length, pend.reduce(function (s, x) { return s + x.amount; }, 0) + ' DH bloqués']],
   ['Colis d\'avant le ' + jj + ' encore en route (à suivre : argent à venir, profit dans l\'historique)', [anciens.length,
     anciens.reduce(function (s, x) { return s + x.amount; }, 0) + ' DH · ' + anciens.map(function (x) { return x.code + ' ' + x.ville + ' (' + (ISSUE[x.status] || x.status) + ')'; }).join(' · ')]],
   ['Envoyé dans la feuille mais pas dans Sendit (depuis le ' + jj + ')', compte(/ENVOYÉ MAIS PAS/, true)],
   ['Confirmé mais colis pas créé (voir colonne R)', compte(/PAS CRÉÉ/)]
  ].forEach(function (a) { tab.push([a[0], a[1][0], a[1][1], '', '', '']); });
  var st = SpreadsheetApp.getActive().getSheetByName(T_STOCK).getRange(2, 1, 28, 14).getValues();
  var sig = st.filter(function (r) { return /RESTOCK|ÉPUISÉ/.test(r[13]); }).map(function (r) { return r[0] + ' ' + r[1] + ' : ' + r[13]; });
  tab.push(['Stock à surveiller', sig.length, sig.join(' · '), '', '', '']);

  sh.clear();
  var w = 6;
  tab = tab.map(function (r) { r = r.slice(0, w); while (r.length < w) r.push(''); return r; });
  sh.getRange(1, 1, tab.length, w).setValues(tab);
  sh.getRange('A1').setFontSize(14).setFontWeight('bold');
  sh.getRange('A2').setFontColor('#666666');
  sh.getRange(3, 1, 1, w).setFontWeight('bold').setBackground('#e8f0fe');
  sh.getRange(4, 2, lignes.length, 5).setNumberFormat('#,##0');
  sh.getRange(12, 2, 2, 5).setNumberFormat('0%');
  sh.getRange(21, 1, 1, w).setFontWeight('bold').setBackground('#e6f4ea');
  sh.getRange(22, 2, 1, 5).setNumberFormat('#,##0');
  for (var i = 1; i <= tab.length; i++) if (/^(PAR PRODUIT|RAISONS|À FAIRE)/.test(tab[i - 1][0])) sh.getRange(i, 1, 1, w).setFontWeight('bold').setBackground('#e8f0fe');
  sh.setColumnWidth(1, 330); sh.setFrozenRows(3);
}

function lirePub_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(T_PUB);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues()
    .map(function (r) {
      var d = r[0] instanceof Date ? r[0] : null, m = String(r[0]).match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (!d && m) d = new Date(+m[1], +m[2] - 1, +m[3]);
      return [d, Number(String(r[1]).replace(',', '.'))];
    })
    .filter(function (r) { return r[0] && r[1] > 0; });
}

/* =====================================================================
 * SANTÉ : jour par jour, semaine, mois (pub + commandes + colis + profit)
 * Pub = onglet « Pub » (une ligne par jour, Meta). Colis comptés à leur
 * date de création, commandes à leur date, virements à leur date.
 * Voyant : $ de pub par commande site vs seuils de ⚙ Système.
 * ===================================================================== */
var T_SANTE = 'Santé';

function majSante_(cmds, colis, k, factures, autres) {
  var d0 = reglage_('Santé : à partir du');
  var depart = d0 instanceof Date ? d0 : new Date(2026, 11, 17);
  depart = new Date(depart.getFullYear(), depart.getMonth(), depart.getDate());
  var tous = cmds.concat((autres || []).map(function (c) { return { ts: c.ts, nom: c.nom }; }));
  majSanteOnglet_(T_SANTE, 2, depart, null, tous, colis, k, factures);
  majSanteOnglet_('Santé – historique', null, new Date(2026, 10, 1), depart, tous, colis, k, factures);
}

function majSanteOnglet_(nom, pos, debut, finMax, cmds, colis, k, factures) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(nom) || (pos === null ? ss.insertSheet(nom) : ss.insertSheet(nom, pos));
  var vert = Number(reglage_('Voyant vert : $ pub par commande ≤')) || 5.5;
  var rouge = Number(reglage_('Voyant rouge : $ pub par commande >')) || 7.08;
  var pub = lirePubJour_();
  var now = finMax ? new Date(finMax.getTime() - 1) : new Date();
  var jour0 = function (d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  var lundi = function (d) { var x = jour0(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  var borne = function (a, b) { return [a < debut ? debut : a, finMax && b > finMax ? finMax : b]; };

  var ligne = function (label, a0, b0) {
    var ab = borne(a0, b0), a = ab[0], b = ab[1];
    var dans = function (d) { return d && d >= a && d < b; };
    var pubUsd = 0, achats = 0;
    pub.forEach(function (p) { if (dans(p[0])) { pubUsd += p[1]; achats += p[2]; } });
    var site = cmds.filter(function (c) { return dans(c.ts) && !/test/i.test(c.nom); }).length;
    var pc = colis.liste.filter(function (x) { return !x.exclu && dans(x.created); });
    var liv = 0, ref = 0, ann = 0, cours = 0, ca = 0, cMontres = 0, cLiv = 0, cEmb = 0, aEnc = 0, inconnu = 0;
    pc.forEach(function (x) {
      if (x.status === 'DELIVERED') {
        liv++; ca += x.amount; cLiv += x.fee;
        if (!x.articles.length) inconnu++;
        x.articles.forEach(function (a2) { var c = k.prod[a2.modele]; if (c && c.cout !== null && !isNaN(c.cout)) cMontres += c.cout * a2.qte; else inconnu += a2.qte; });
      } else if (x.status === 'REJECTED') { ref++; cLiv += x.fee; }
      else if (x.status === 'CANCELED') { ann++; cLiv += x.fee; } // 10 DH si annulé après ramassage (Sendit, déc. 2026)
      else { cours++; aEnc += x.amount; }
      if (x.status !== 'PENDING') cEmb += emballage_(x.articles, k).dh;
    });
    var cVir = factures.filter(function (f) { return dans(dateSendit_(f.date + ' 12:00:00')); }).length * k.virement;
    var fCmd = liv * k.fraisCmd;
    var pubDh = pubUsd * k.taux, profit = ca - cMontres - cLiv - cEmb - cVir - pubDh - fCmd;
    var fin = liv + ref + ann;
    var parCmd = site ? pubUsd / site : (pubUsd > 0 ? 999 : '');
    var voyant;
    if (!pubUsd && !pc.length && !site) voyant = '';
    else if (pubUsd > 0 && site === 0) voyant = '🔴 pub sans commande';
    else if (pubUsd === 0) voyant = profit >= 0 ? '🟢' : '🟠';
    else voyant = parCmd <= vert ? '🟢' : parCmd <= rouge ? '🟠' : '🔴';
    if (voyant && cours > fin) voyant += ' ⏳';
    return [label, pubUsd, achats, site, parCmd === 999 ? '' : parCmd, pc.length, liv, ref, ann, cours,
      fin ? liv / fin : '', site ? liv / site : '', ca, -cMontres, -cLiv, -cEmb, -cVir, -pubDh, -fCmd, profit, liv ? profit / liv : '', aEnc, inconnu ? inconnu : '', voyant];
  };

  var head = ['Période', 'Pub ($)', 'Achats Meta', 'Commandes (site + IG + WhatsApp)', '$ pub / commande', 'Colis créés',
    'Livrés', 'Refusés', 'Annulés', 'En cours', 'Taux livraison (livrés ÷ colis terminés)', 'Livrés ÷ commandes reçues', 'CA livré (DH)',
    '− Coût des montres (Coûts col. C)', '− Livraison Sendit (frais réels)', '− Emballage (Coûts G2:G5)', '− Frais virement Sendit (Coûts G6)', '− Pub (DH, Pub × Coûts G7)', '− Frais par commande livrée (Coûts G10 × livrés)',
    'PROFIT (DH) = CA − coûts', 'Profit / livré (DH)', 'Argent en route (DH)', 'Pièces sans coût', 'Voyant'];
  var W = head.length, out = [], fmt = [];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var JOURS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
  var dd = function (d) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); };
  var vide = function (r) { return !r[1] && !r[3] && !r[5]; };
  var bloc = function (titre) { out.push([titre].concat(Array(W - 1).fill(''))); fmt.push('titre'); out.push(head.slice()); fmt.push('head'); };

  var periode = 'du ' + dd(debut) + '/' + debut.getFullYear() + (finMax ? ' au ' + dd(new Date(finMax.getTime() - 1)) : ' à aujourd\'hui') + (finMax ? ' (avant la relance)' : ' (changer la date : ⚙ Système « Santé : à partir du »)');
  out.push(['MC WATCHES – SANTÉ DE L\'ENTREPRISE, ' + periode].concat(Array(W - 1).fill(''))); fmt.push('h1');
  out.push(['Mis à jour ' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') +
    '. Voyant = $ de pub par commande : 🟢 ≤ ' + vert + ' $, 🟠 ≤ ' + rouge + ' $ (seuil de rentabilité, TVA comprise), 🔴 au-dessus. ⏳ = la plupart des colis sont encore en route : profit pas encore final.' +
    (function () { var dette = Number(reglage_('Dû à Meta ($)')) || 0; return (!finMax && dette > 0) ? ' ⚠ Dû à Meta : ' + dette + ' $ (déjà compté dans la pub ci-dessous, ce n\'est pas un coût en plus).' : ''; })()].concat(Array(W - 1).fill(''))); fmt.push('note');
  out.push(['Lire de gauche à droite : CA livré − chaque coût = PROFIT. Les coûts viennent de l\'onglet Coûts (montres, emballage, virement, taux $, frais par commande G10), de Sendit (frais de livraison réels) et de l\'onglet Pub. Livraison Sendit = frais réels de chaque colis, y compris 10 DH par colis annulé après ramassage. Montres sans coût dans Coûts = non comptées (colonne « Pièces sans coût »).'].concat(Array(W - 1).fill(''))); fmt.push('note');

  bloc('PAR MOIS');
  for (var m = new Date(now.getFullYear(), now.getMonth(), 1); m >= new Date(debut.getFullYear(), debut.getMonth(), 1); m = new Date(m.getFullYear(), m.getMonth() - 1, 1)) {
    out.push(ligne(MOIS[m.getMonth()] + ' ' + m.getFullYear(), m, new Date(m.getFullYear(), m.getMonth() + 1, 1))); fmt.push('row');
  }
  out.push(ligne('TOTAL de la période', debut, new Date(now.getTime() + 864e5))); fmt.push('total');

  bloc('PAR SEMAINE (lundi → dimanche)');
  for (var w = lundi(now); w >= lundi(debut); w = new Date(w.getFullYear(), w.getMonth(), w.getDate() - 7)) {
    var fin7 = new Date(w.getFullYear(), w.getMonth(), w.getDate() + 7);
    var rw = ligne('Sem. du ' + dd(w), w, fin7);
    if (!vide(rw)) { out.push(rw); fmt.push('row'); }
  }

  bloc('PAR JOUR (60 derniers jours, jours sans activité masqués)');
  for (var i = 0; i < 60; i++) {
    var d = jour0(new Date(now.getTime() - i * 864e5));
    if (d < debut) break;
    var r = ligne(JOURS[d.getDay()] + ' ' + dd(d), d, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
    if (!vide(r)) { out.push(r); fmt.push('row'); }
  }

  sh.clear();
  sh.getRange(1, 1, out.length, 1).setNumberFormat('@'); // « mar 08/12 » reste du texte, pas une date
  sh.getRange(1, 1, out.length, W).setValues(out);
  sh.getRange(1, 1).setFontSize(14).setFontWeight('bold');
  sh.getRange(2, 1, 2, 1).setFontColor('#666666');
  var num = [[2, '#,##0.00'], [3, '0'], [4, '0'], [5, '0.00'], [6, '0'], [7, '0'], [8, '0'], [9, '0'], [10, '0'], [11, '0%'], [12, '0%'], [13, '#,##0'], [14, '#,##0'], [15, '#,##0'], [16, '#,##0'], [17, '#,##0'], [18, '#,##0'], [19, '#,##0'], [20, '#,##0'], [21, '#,##0'], [22, '#,##0']];
  fmt.forEach(function (f, i) {
    var r = i + 1;
    if (f === 'titre') sh.getRange(r, 1, 1, W).setFontWeight('bold').setBackground('#1f3864').setFontColor('#ffffff');
    if (f === 'head') sh.getRange(r, 1, 1, W).setFontWeight('bold').setBackground('#e8f0fe').setWrap(true);
    if (f === 'total') sh.getRange(r, 1, 1, W).setFontWeight('bold').setBackground('#fff4d6');
    if (f === 'row' || f === 'total') {
      num.forEach(function (n) { sh.getRange(r, n[0]).setNumberFormat(n[1]); });
      var p = out[i][19];
      if (p !== '' && p !== 0) sh.getRange(r, 20).setFontColor(p > 0 ? '#137333' : '#c5221f').setFontWeight('bold');
    }
  });
  sh.setColumnWidth(1, 150); sh.setFrozenColumns(1);
  for (var c = 2; c <= W; c++) sh.setColumnWidth(c, 90);
  sh.setColumnWidth(W, 150);
}

/** Pub par jour : onglet « Pub », colonnes Date | Dépense ($) | Achats Meta | Notes */
function lirePubJour_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(T_PUB);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().map(function (r) {
    var d = r[0] instanceof Date ? r[0] : null, m = String(r[0]).match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!d && m) d = new Date(+m[1], +m[2] - 1, +m[3]);
    return [d, Number(String(r[1]).replace(',', '.')) || 0, Number(r[2]) || 0];
  }).filter(function (r) { return r[0]; });
}

/* =====================================================================
 * TOUTES LES COMMANDES : site + Instagram + WhatsApp (Coller ici) + Sendit hors feuille
 * ===================================================================== */
var T_TOUTES = 'Commandes (toutes)';
var CC_RECU = CC_CODE + NOUV_C.length; // Q dans « Coller ici » : date de réception (auto)

function lireColler_(colis) {
  var sh = SpreadsheetApp.getActive().getSheetByName(COLLER);
  if (!sh || sh.getLastRow() < 2) return [];
  var n = sh.getLastRow() - 1;
  if (sh.getMaxColumns() < CC_RECU) sh.insertColumnsAfter(sh.getMaxColumns(), CC_RECU - sh.getMaxColumns());
  sh.getRange(1, CC_RECU).setValue('Reçu le (auto)').setFontWeight('bold');
  var v = sh.getRange(2, 1, n, CC_RECU).getValues(), now = new Date(), stamp = false;
  var out = [];
  v.forEach(function (r, i) {
    if (!r[0] && !String(r[4]).trim()) return;
    if (!(r[CC_RECU - 1] instanceof Date)) {
      var pc = colis && colis.byCode[String(r[CC_CODE - 1]).trim()];
      r[CC_RECU - 1] = (pc && pc.created) || now; stamp = true; // ancienne ligne : date du colis Sendit
    }
    var a = String(r[0]);
    out.push({ row: i + 2, ts: r[CC_RECU - 1], source: /\bIG @|instagram/i.test(a) ? 'Instagram' : 'WhatsApp',
      prix: r[1], statut: String(r[2]).trim(), nom: String(r[4]).trim(), ville: String(r[5]).trim(), tel: String(r[7]).trim(),
      produits: String(r[8]).trim(), reference: String(r[9]).trim() || ('WA-' + (i + 2)), code: String(r[CC_CODE - 1]).trim() });
  });
  if (stamp) sh.getRange(2, CC_RECU, n, 1).setValues(v.map(function (r) { return [r[CC_RECU - 1] || '']; }));
  return out;
}

function majToutes_(cmds, autres, colis) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(T_TOUTES) || ss.insertSheet(T_TOUTES, 1);
  var rows = [], pris = {};
  var info = function (code) { var p = code && colis.byCode[code]; if (p) pris[code] = true; return p; };
  cmds.forEach(function (c) {
    var p = info(c.code);
    rows.push([c.ts, 'Site', c.reference, c.nom, c.tel || c.telTape, c.ville || c.villeTapee, c.produits, Number(c.prix) || '', c.statut,
      c.code, p ? (ISSUE[p.status] || p.status) : '', 'Form Responses 1 L' + c.row]);
  });
  autres.forEach(function (c) {
    var p = info(c.code);
    rows.push([c.ts, c.source, c.reference, c.nom, c.tel, c.ville, c.produits, Number(c.prix) || '', c.statut,
      c.code, p ? (ISSUE[p.status] || p.status) : '', 'Coller ici L' + c.row]);
  });
  colis.liste.forEach(function (p) {
    if (p.exclu || pris[p.code] || p.mainPropre) return; // main propre : déjà la ligne de la commande
    rows.push([p.created, 'Sendit seulement (hors feuille)', p.reference, p.name, p.tel, p.ville, p.products, p.amount, '',
      p.code, ISSUE[p.status] || p.status, 'Sendit (auto)']);
  });
  rows.sort(function (a, b) { return (b[0] || 0) - (a[0] || 0); });
  var head = ['Date', 'Source', 'Réf', 'Nom', 'Téléphone', 'Ville', 'Produit', 'Montant (DH)', 'Statut (feuille)', 'Code Sendit', 'Statut Sendit', 'Où la modifier'];
  sh.clear();
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e8f0fe');
  if (rows.length) {
    sh.getRange(2, 5, rows.length, 1).setNumberFormat('@');
    sh.getRange(2, 1, rows.length, head.length).setValues(rows);
    sh.getRange(2, 1, rows.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  }
  sh.setFrozenRows(1);
  var src = {};
  rows.forEach(function (r) { src[r[1]] = (src[r[1]] || 0) + 1; });
  sh.getRange(1, head.length + 2, 1, 2).setValues([['Total par source', '']]).setFontWeight('bold');
  var k = Object.keys(src);
  if (k.length) sh.getRange(2, head.length + 2, k.length, 2).setValues(k.map(function (s) { return [s, src[s]]; }));
}

/* =====================================================================
 * LECTURE DES MESSAGES WHATSAPP EN VRAC (« Coller ici », colonne A)
 * Le client écrit dans le désordre, sur plusieurs messages ou une seule ligne,
 * en français, darija ou arabe. On cherche chaque info n'importe où.
 * Ce qui n'est pas trouvé avec certitude reste VIDE (le contrôle col. D le signale).
 * ===================================================================== */
var CC_HASH = CC_RECU + 1; // R : empreinte du texte déjà lu (technique)

var MOTS_VIDES = ('salam slm salut bonjour bonsoir merci mrc chokran choukran chkran shukran oui ok okay wakha wkha wa5a safi ' +
  'bghit bghite nbghi bgha bghina abghit commande commander je veux veux stp svp afak 3afak lah ykhlik inchallah nchallah ' +
  'montre montres la le les de du des mon ma prix combien bch7al bchhal livraison bien recu hello hi cv labas ' +
  'السلام عليكم سلام مرحبا شكرا بغيت نبغي واخا الساعة الثمن').split(' ');
var MOTS_ADRESSE = /\b(rue|hay|hy|7ay|quartier|qrt|derb|drb|lot|lotissement|r[ée]sidence|res|imm|immeuble|appt?|app|bloc|n°|no|num|rqm|ra9m|avenue|av|bd|boulevard|douar|zan9a|zanka|zenqa|znqa|cit[ée]|secteur|sect|al massira|massira|gh|groupe|etage|[ée]tage|villa|cartier)\b|حي|زنقة|شارع|رقم|درب|دوار|عمارة|اقامة|إقامة|تجزئة|الطابق/i;
var COULEURS_WA = [
  ['Noir cadran blanc', /(cadran|tableau|cadra|wjeh|wajh)\s*(blanc|blanche|white|byed|bid|bida|bayda|byda)|(noir|black|k7la|kahla|ka7la)\s+(et\s+|w\s*)?(blanc|white|byed|bida|bayda)/i],
  ['Noir', /\b(?:l|el|al)?(noir|noire|black|k7el|k7al|ka7la|k7la|kahla|kahl|ka7l|khal)\b|اسود|أسود|كحلة|كحل/i],
  ['Marron', /\b(?:l|el|al)?(marron|maron|marone|brun|brown|chocolat|9ahwi|qahwi|kahwi|9ahoui|kahoui)\b|بني|قهوي|قهوية|ماروني/i],
  ['Gris', /\b(?:l|el|al)?(gris|grise|grey|gray|rmadi|rmadia|rmadiya)\b|رمادي|رمادية/i],
  ['Bleu', /\b(?:l|el|al)?(bleu|bleue|blue|zr9|zre9|zer9a|zr9a|zerqa|zar9a|azra9)\b|ازرق|أزرق|زرقة|زرقاء/i],
  ['Vert', /\b(?:l|el|al)?(vert|verte|green|khder|5dar|khdar|5der|khadra|5adra)\b|اخضر|أخضر|خضرا|خضراء/i],
  ['Blanc', /\b(?:l|el|al)?(blanc|blanche|white|byed|bid|bida|bayda|byda)\b|ابيض|أبيض|بيضا|بيضاء/i],
  ['or', /\b(?:l|el|al)?(dor[ée]|gold|dhbi|dahabi)\b|ذهبي|دهبي/i]
];
var VILLES_DARIJA = { 'casa': 'Casablanca', 'kaza': 'Casablanca', 'dar lbida': 'Casablanca', 'tanja': 'Tanger', 'tanjah': 'Tanger',
  'fes': 'Fes', 'fass': 'Fes', 'fas': 'Fes', 'mrakch': 'Marrakech', 'marakech': 'Marrakech', 'merrakech': 'Marrakech', '9nitra': 'Kenitra',
  'qnitra': 'Kenitra', 'knitra': 'Kenitra', 'tetwan': 'Tetouan', 'titwan': 'Tetouan', 'mknas': 'Meknes', 'meknas': 'Meknes', 'wjda': 'Oujda',
  'ojda': 'Oujda', 'sla': 'Sale', 'rbat': 'Rabat', 'lâayoune': 'Laayoune', 'l3ayoun': 'Laayoune', 'laayoun': 'Laayoune', 'ljadida': 'El Jadida',
  'jdida': 'El Jadida', 'mhamdia': 'Mohammedia', 'mohamadia': 'Mohammedia', 'bni mellal': 'Beni Mellal', 'khouribga': 'Khouribga', 'sefrou': 'Sefrou' };

/** Texte collé → {nom, ville, adresse, tel, produit, notes[]} */
function extraireWA_(texte, dist) {
  var brut = String(texte || '').replace(/\r/g, '');
  var lignes = [], expediteurs = [];
  brut.split('\n').forEach(function (l) {
    var s = l.trim(), exp = '';
    // [18/12/2026, 14:03:22] Nom: msg   |  [14:03, 18/12/2026] Nom: msg  |  18/12/2026 14:03 - Nom: msg
    var m = s.match(/^\[[^\]]{4,30}\]\s*([^:]{1,40}):\s*(.*)$/) || s.match(/^\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4},?\s+\d{1,2}:\d{2}(?:\s*[ap]m)?\s*[-–]\s*([^:]{1,40}):\s*(.*)$/i);
    if (m) { exp = m[1].trim(); s = m[2].trim(); }
    if (exp && /mc ?watch|men'?s corner|^vous$|^you$|^moi$|^me$|^مول/i.test(exp)) return; // nos propres messages
    if (!s || /m[ée]dias? omis|media omitted|image absente|<attached|message supprimé|deleted/i.test(s)) return;
    if (exp) expediteurs.push(exp);
    lignes.push(s);
  });
  var tout = lignes.join('\n'), notes = [];
  // morceaux : chaque ligne, puis coupée aux virgules, « / », « | », « - » entourés d'espaces
  var morceaux = [];
  lignes.forEach(function (l) { l.split(/\s*[,;|\/]\s*|\s+[-–]\s+|\s{3,}/).forEach(function (p) { if (p.trim()) morceaux.push(p.trim()); }); });

  var lab = function (re) { var m = tout.match(re); return m ? m[1].trim() : ''; };
  var r = {
    nom: lab(/(?:^|\n)\s*(?:nom(?: complet)?|name|prenom|prénom|السمية|الاسم|اسم|إسم|smiya|smia)\s*[:=]\s*([^\n]+)/i),
    ville: lab(/(?:^|\n)\s*(?:ville|city|المدينة|مدينة|mdina|lmdina)\s*[:=]\s*([^\n]+)/i),
    adresse: lab(/(?:^|\n)\s*(?:adresse|adress|address|adr|العنوان|عنوان|3onwan|l3onwan)\s*[:=]\s*([^\n]+)/i),
    tel: '', produit: lab(/(?:^|\n)\s*(?:mod[eè]le|model|produit|article|الموديل|المنتوج)\s*[:=]\s*([^\n]+)/i), notes: notes
  };

  // TÉLÉPHONE : n'importe où ; plusieurs numéros différents → le premier + note
  var tels = [], reT = /(?:\+|00)?(?:212[\s.\-]*\(?0?\)?|0)[\s.\-]*[5-7](?:[\s.\-]*\d){8}/g, mt;
  while ((mt = reT.exec(tout)) !== null) { var n = normTel(mt[0]); if (n && tels.indexOf(n) < 0) tels.push(n); }
  r.tel = tels[0] || '';
  if (tels.length > 1) notes.push('2 numéros : ' + tels.join(' / '));
  var sansTel = function (s) { return String(s).replace(reT, ' ').replace(/\s+/g, ' ').trim(); };

  // VILLE : on cherche les noms Sendit (français, arabe, darija) dans tout le texte
  var cles = {};
  dist.forEach(function (d) {
    if (/^casablanca - /i.test(d.name)) return;
    [d.name, d.arabic_name].forEach(function (x) { var k = norm(x); if (k.length >= 3) (cles[k] = cles[k] || []).push(d.name); });
  });
  MOTS_CASA.forEach(function (m) { cles[norm(m)] = ['Casablanca']; });
  Object.keys(VILLES_DARIJA).forEach(function (k) { cles[norm(k)] = [VILLES_DARIJA[k]]; });
  var trouverVillesDans = function (txt) {
    var mots = norm(sansTel(txt)).split(' '), vus = [], i, l;
    for (i = 0; i < mots.length; i++) for (l = 4; l >= 1; l--) {
      if (i + l > mots.length) continue;
      var k = mots.slice(i, i + l).join(' ');
      if (l === 1 && (k.length < 3 || (k.length === 3 && !VILLES_DARIJA[k] && k !== 'fes') || MOTS_VIDES.indexOf(k) >= 0)) continue;
      if (cles[k]) { var v = cles[k][0]; if (vus.indexOf(v) < 0) vus.push(v); i += l - 1; break; }
    }
    return vus;
  };
  if (!r.ville) {
    var villes = trouverVillesDans(tout);
    if (villes.length === 0) {
      // faute de frappe : un mot isolé proche d'un nom de ville (1 lettre d'écart, mot ≥ 5 lettres)
      morceaux.forEach(function (p) {
        var k = norm(sansTel(p));
        if (r.ville || !k || k.split(' ').length > 2 || k.length < 5 || MOTS_ADRESSE.test(p)) return;
        var res = trouverVille(k, '', dist);
        if (res.id && /orthographe|exact|début/.test(res.methode)) r.ville = res.name;
      });
    } else if (villes.length === 1 || villes.every(function (v) { return v === villes[0]; })) r.ville = villes[0];
    else {
      // Casablanca + un quartier/ville voisine : on garde l'autre (plus précis) ; sinon on ne devine pas
      var hors = villes.filter(function (v) { return v !== 'Casablanca'; });
      if (hors.length === 1 && villes.indexOf('Casablanca') >= 0) r.ville = hors[0];
      else notes.push('plusieurs villes : ' + villes.join(' / '));
    }
  }

  // PRODUIT : MC-0x + couleur (darija/arabe/français) ; sans modèle → couleur seule + « ? »
  if (!r.produit) {
    var arts = [], reM = /mc\s*-?\s*0?(\d)\b/ig, mm, pos = [];
    while ((mm = reM.exec(tout)) !== null) pos.push({ i: mm.index, mod: 'MC-0' + mm[1] });
    var couleurDe = function (seg) { for (var c = 0; c < COULEURS_WA.length; c++) if (COULEURS_WA[c][1].test(seg)) return COULEURS_WA[c][0]; return ''; };
    pos.forEach(function (p, j) {
      var seg = tout.slice(p.i, j + 1 < pos.length ? pos[j + 1].i : Math.min(tout.length, p.i + 60));
      var c = couleurDe(seg) || (pos.length === 1 ? couleurDe(tout) : '');
      var q = (seg.match(/\bx\s*(\d)\b|\b(\d)\s*(?:pi[eè]ces?|montres?)\b/i) || []);
      arts.push(p.mod + (c ? ' ' + c : '') + ((q[1] || q[2]) > 1 ? ' x' + (q[1] || q[2]) : ''));
    });
    if (arts.length) r.produit = arts.join(' + ');
    else { var c0 = couleurDe(tout); if (c0) notes.push('modèle ? couleur « ' + c0 + ' »'); }
  }

  // ADRESSE : le morceau qui contient un mot d'adresse (rue, hay, حي, n°…), sinon la ligne de la ville avec autre chose
  if (!r.adresse) {
    var adr = lignes.filter(function (l) { return MOTS_ADRESSE.test(l); }).map(sansTel);
    if (adr.length) {
      // dans une ligne fourre-tout, ne garder que le morceau d'adresse
      r.adresse = adr.map(function (l) {
        var ps = l.split(/\s*[,;|]\s*/);
        if (ps.length > 1) {
          var g = ps.filter(function (p) { return MOTS_ADRESSE.test(p) || trouverVillesDans(p).length; });
          if (g.length && g.length < ps.length) return g.join(', ');
        }
        // une seule phrase : garder depuis le premier mot d'adresse, couper au modèle / à la couleur
        var i0 = l.search(MOTS_ADRESSE), avant = i0 > 0 ? norm(l.slice(0, i0)).split(' ') : [];
        var bruit = avant.some(function (w) { return MOTS_VIDES.indexOf(w) >= 0 || /^mc\d/.test(w); }) || /mc\s*-?\s*0?\d/i.test(l.slice(0, Math.max(i0, 0)));
        var bout = i0 > 0 && bruit ? l.slice(i0) : l;
        var fin = bout.search(/mc\s*-?\s*0?\d|\b(bghit|commande|montre|الساعة|بغيت)\b/i);
        return (fin > 0 ? bout.slice(0, fin) : bout).replace(/[\s,.-]+$/, '');
      }).join(', ');
    } else if (r.ville) {
      var lv = lignes.filter(function (l) { return trouverVillesDans(l).length && norm(sansTel(l)).split(' ').length >= 3; })[0];
      if (lv) r.adresse = sansTel(lv);
    }
  }

  // NOM : morceau de 2 à 4 mots, lettres seulement, ni ville, ni produit, ni adresse, ni formule de politesse
  if (!r.nom) {
    var cand = morceaux.filter(function (p) {
      var k = norm(p), ws = k.split(' ');
      if (/\d/.test(p) || ws.length < 2 || ws.length > 4 || MOTS_ADRESSE.test(p)) return false;
      if (trouverVillesDans(p).length || /mc\s*-?\s*0?\d/i.test(p)) return false;
      if (COULEURS_WA.some(function (c) { return c[1].test(p); })) return false;
      return ws.filter(function (w) { return MOTS_VIDES.indexOf(w) >= 0; }).length === 0;
    });
    var cand2 = cand.map(function (p) { return p.replace(/^(?:ana|smiti|smiyti|je suis|moi c'?est|mon nom est|اسمي|انا)\s+/i, ''); });
    var pre = '', mk = tout.match(/(?:^|[\s,.])(?:smiti|smiyti|esmi|ismi|je m'?appelle|mon nom est|moi c'?est|nom complet|اسمي|إسمي|سميتي)\s+([^\d,\n:]{3,60})/i);
    if (mk) {
      var ws = mk[1].trim().split(/\s+/), garde = [];
      for (var wi = 0; wi < ws.length && garde.length < 3; wi++) {
        var wn = norm(ws[wi]);
        if (!wn || MOTS_VIDES.indexOf(wn) >= 0 || trouverVillesDans(ws[wi]).length || MOTS_ADRESSE.test(ws[wi]) || /mc\d|^mc$/i.test(wn)) break;
        garde.push(ws[wi]);
      }
      if (garde.length) pre = garde.join(' ');
    }
    // dernier recours : une ligne d'un seul mot (prénom), lettres seulement
    var seul = lignes.filter(function (l) {
      var k = norm(l); return /^[^\d\s]{3,20}$/.test(l.trim()) && MOTS_VIDES.indexOf(k) < 0 && !trouverVillesDans(l).length &&
        !COULEURS_WA.some(function (c) { return c[1].test(l); }) && !MOTS_ADRESSE.test(l);
    })[0];
    r.nom = pre || cand2[0] || seul || '';
    if (!pre && !cand2[0] && seul) notes.push('prénom seul');
    if (!r.nom && expediteurs.length && !/\d{6}/.test(expediteurs[0])) { r.nom = expediteurs[0]; notes.push('nom = contact WhatsApp'); }
  }
  // la ville écrite seule dans l'adresse ne suffit pas
  if (r.adresse && norm(r.adresse) === norm(r.ville)) r.adresse = '';
  return r;
}

/** Remplit E–I de « Coller ici » pour chaque texte nouveau ou modifié. Ne touche pas aux lignes déjà lues. */
function lireCollerVrac_(lignesCibles) {
  var sh = SpreadsheetApp.getActive().getSheetByName(COLLER);
  if (!sh || sh.getLastRow() < 2) return;
  if (sh.getMaxColumns() < CC_HASH) sh.insertColumnsAfter(sh.getMaxColumns(), CC_HASH - sh.getMaxColumns());
  var n = sh.getLastRow() - 1, a = sh.getRange(2, 1, n, 1).getValues(), h = sh.getRange(2, CC_HASH, n, 1).getValues();
  var dist = null;
  for (var i = 0; i < n; i++) {
    var row = i + 2;
    if (lignesCibles && lignesCibles.indexOf(row) < 0) continue;
    var t = String(a[i][0] || ''), emp = t ? String(t.length) + ':' + t.slice(0, 20) + t.slice(-20) : '';
    if (String(h[i][0]) === emp) continue;
    if (!t) { sh.getRange(row, CC_HASH).setValue(''); continue; }
    dist = dist || lireVilles_();
    var r = extraireWA_(t, dist), cur = sh.getRange(row, 5, 1, 5).getValues()[0];
    if (sh.getRange(row, 2).getValue() === '' && r.produit && r.produit.indexOf('?') < 0) {
      try {
        var k = lireCouts_(), tot = 0, ok = true;
        lireArticles(r.produit).forEach(function (x) { var pr = k.prod[x.modele] && k.prod[x.modele].prix; if (pr) tot += pr * x.qte; else ok = false; });
        if (ok && tot) sh.getRange(row, 2).setValue(tot);
      } catch (e) { /* prix laissé vide */ }
    }
    var neuf = [r.nom, r.ville, r.adresse, r.tel, r.produit].map(function (x, j) { return String(cur[j]).trim() ? cur[j] : x; });
    sh.getRange(row, 5, 1, 5).setValues([neuf]);
    sh.getRange(row, 1).setNote(r.notes.length ? 'Lecture auto : ' + r.notes.join(' · ') : null);
    sh.getRange(row, CC_HASH).setValue(emp);
  }
}

/** Une fois : remplace les formules E–I par la lecture du script (les valeurs actuelles sont gardées). */
function installerLectureVrac_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(COLLER);
  if (String(sh.getRange(1, CC_HASH).getValue()) === 'Lu (technique)') return;
  var n = Math.max(sh.getLastRow() - 1, 0);
  if (sh.getMaxColumns() < CC_HASH) sh.insertColumnsAfter(sh.getMaxColumns(), CC_HASH - sh.getMaxColumns());
  var vals = n ? sh.getRange(2, 5, n, 5).getDisplayValues() : [];
  var a = n ? sh.getRange(2, 1, n, 1).getValues() : [];
  sh.getRange(1, 5, 1, 5).setValues([['Nom', 'Ville', 'Adresse', 'Téléphone', 'Produit']]);
  if (n) {
    sh.getRange(2, 9 - 4, n, 5).clearContent();
    sh.getRange(2, 8, n, 1).setNumberFormat('@');
    sh.getRange(2, 5, n, 5).setValues(vals);
    sh.getRange(2, CC_HASH, n, 1).setValues(a.map(function (r) { var t = String(r[0] || ''); return [t ? String(t.length) + ':' + t.slice(0, 20) + t.slice(-20) : '']; }));
  }
  ['D1', 'J1'].forEach(function (c) {
    var f = sh.getRange(c).getFormula();
    if (f) sh.getRange(c).setFormula(f.replace('IF((A:A="")+', 'IF((A:A&E:E="")+').replace('IF(A:A="","",', 'IF(A:A&E:E="","",'));
  });
  sh.getRange(2, 8, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
  sh.getRange(1, CC_HASH).setValue('Lu (technique)');
  sh.hideColumns(CC_HASH);
  sh.getRange(1, 1).setNote('Colle ici la conversation WhatsApp, même en vrac (plusieurs messages, une seule ligne, darija, arabe). ' +
    'Nom, ville, adresse, téléphone et produit se remplissent seuls en quelques secondes. Ce qui manque reste vide et apparaît en colonne D : complète-le à la main.');
}

/** Lecture instantanée quand on colle dans la colonne A. */
function onEdit(e) {
  try {
    var sh = e.range.getSheet();
    if (sh.getName() !== COLLER || e.range.getColumn() > 1) return;
    var rows = [];
    for (var r = e.range.getRow(); r <= e.range.getLastRow(); r++) if (r > 1) rows.push(r);
    lireCollerVrac_(rows);
  } catch (err) { /* la synchro des 10 minutes rattrapera */ }
}

if (typeof module !== 'undefined') { module.exports.extraireWA_ = extraireWA_; }

/** Test sans rien écrire : lit un exemple et affiche le résultat dans le journal d'exécution. */
function testLectureWA() {
  var ex = "[18/12/2026, 14:04] Ahmed: bghit lmontre mc08 lkahla\n[18/12/2026, 14:05] Ahmed: Karim Bennani\n[18/12/2026, 14:05] Ahmed: tanja hay bnimakada zan9a 5 rqm 12\n[18/12/2026, 14:06] Ahmed: 06 61 22 33 44";
  console.log(JSON.stringify(extraireWA_(ex, lireVilles_())));
}

/* =====================================================================
 * LIEN PRIVÉ POUR L'EXTENSION CHROME (avertissement client Sendit)
 * L'extension (Tampermonkey, dans le Chrome de Sabah, onglet Sendit ouvert)
 * demande les numéros pas encore vérifiés, interroge Sendit, puis écrit
 * le résultat. Ce lien ne peut QUE : lister ligne + téléphone des commandes
 * non expédiées sans avertissement, et écrire la colonne Y (Form Responses 1)
 * ou S (Coller ici). Protégé par une clé (seule son empreinte est ici).
 * ===================================================================== */
var ADDON_CLE_SHA256 = '53aac7bdc83a00cbcd17a3cdb4012714cd456f880957fb813fa61f74747f449b';
var C_AVERT_FR = 25; // Y
var C_AVERT_CC = 19; // S

function addonCleOk_(k) {
  if (!k) return false;
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(k), Utilities.Charset.UTF_8);
  var h = d.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
  return h === ADDON_CLE_SHA256;
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  if (!addonCleOk_(p.k)) return out({ ok: false, erreur: 'clé' });
  var ss = SpreadsheetApp.getActive();
  if (p.a === 'liste') {
    var res = [];
    // Sabah 25 déc. : vérifier aussi les commandes Confirmé / Envoyé tant que le colis n'est pas ramassé
    // (statut Sendit PENDING), pour pouvoir encore annuler sans frais. Colonnes : statut, code, statut Sendit, avertissement.
    [[FR, 12, C_CODE, 19, C_AVERT_FR], [COLLER, 3, CC_CODE, 15, C_AVERT_CC]].forEach(function (f) {
      var sh = ss.getSheetByName(f[0]);
      if (!sh || sh.getLastRow() < 2) return;
      var v = sh.getRange(2, 1, sh.getLastRow() - 1, f[4]).getValues();
      v.forEach(function (r, i) {
        var tel = normTel(String(r[7]));
        var statut = String(r[f[1] - 1]).trim();
        var code = String(r[f[2] - 1]).trim();
        var stSendit = String(r[f[3] - 1]).trim().toUpperCase();
        if (!tel || String(r[f[4] - 1]).trim() || /^annul/i.test(statut)) return;
        if (code ? stSendit !== 'PENDING' : /^envoy/i.test(statut)) return;
        res.push({ f: f[0] === FR ? 'FR' : 'CC', l: i + 2, tel: tel });
      });
    });
    return out({ ok: true, liste: res.slice(0, 30) });
  }
  if (p.a === 'ecrire') {
    var nom = p.f === 'FR' ? FR : p.f === 'CC' ? COLLER : null;
    var l = parseInt(p.l, 10);
    if (!nom || !(l >= 2) || !p.v) return out({ ok: false, erreur: 'paramètres' });
    var sh2 = ss.getSheetByName(nom);
    var cell = sh2.getRange(l, nom === FR ? C_AVERT_FR : C_AVERT_CC);
    if (normTel(String(sh2.getRange(l, 8).getValue())) !== normTel(String(p.tel))) return out({ ok: false, erreur: 'ligne changée' });
    cell.setValue(String(p.v).replace(/^[=+\-@]/, "'").slice(0, 300));
    return out({ ok: true });
  }
  return out({ ok: false, erreur: 'action' });
}

/* ============================================================
 * SUIVI CLIENT (Sabah, 31 déc. 2026) : lien WhatsApp « un clic » avec le lien de suivi Sendit
 * à 3 moments : 1 ramassé / en route, 2 en livraison, 3 injoignable ou reporté (1 fois par jour).
 * Rien n'est envoyé : Sabah clique, vérifie, appuie sur Envoyer dans WhatsApp, puis coche « Envoyé ? ».
 * ============================================================ */
var C_SUIVI_FR = 26, C_SUIVI_CC = 20; // Z / T : message à envoyer ; AA / U : case « Envoyé ? »
var SUIVI_LIEN = 'https://app.sendit.ma/deliveries/';
var SUIVI_ETAPES = { PICKEDUP: 1, WAREHOUSE: 1, TRANSIT: 1, DISTRIBUTED: 2, DELIVERING: 2, UNREACHABLE: 3, POSTPONED: 3, DELIVERED: 4 };
var SUIVI_NOMS = { 1: 'Ramassé', 2: 'En livraison', 3: 'Injoignable / reporté', 4: 'Avis client' };

function messageSuivi_(etape, prenom, produit, montant, lien) {
  var p = prenom ? ' ' + prenom : '';
  if (etape === 1) return 'السلام عليكم' + p + ' 👋 الطلبية ديالك ديال MC Watches' + (produit ? ' (' + produit + ')' : '') +
    ' خرجات مع شركة التوصيل Sendit. تقدر تتبعها من هنا: ' + lien + ' . المبلغ: ' + montant + ' درهم عند الاستلام. شكرا على الثقة 🙏';
  if (etape === 2) return 'السلام عليكم' + p + '، الطلبية ديالك غادي توصلك اليوم إن شاء الله 🚚 خلي التيليفون مشعول وجهز ' + montant +
    ' درهم. الليفرور غادي يعيط ليك. تتبع: ' + lien;
  if (etape === 4) return 'مرحبا 👋\nكنتمنّاو تكونو توصلتو بالطلب ديالكم من MC Watches.\nواش دازت عملية التوصيل مزيان؟ وواش عجبكم المنتج؟\nالرأي ديالكم كيساعدنا نحسنو الخدمة ديالنا.'; // texte de Sabah, 31 déc.
  return 'السلام عليكم' + p + '، الليفرور ديال Sendit ما قدرش يتواصل معاك اليوم. شنو هو النهار والوقت اللي يناسبك باش نوصلو ليك الطلبية؟ 🙏 تتبع: ' + lien;
}

/** Calcule l'étape à proposer. envoyes = "1,2,3@2026-12-31" ; jour = "2026-12-31". */
function etapeSuivi_(status, envoyes, jour) {
  var e = SUIVI_ETAPES[status];
  if (!e) return 0;
  var s = ',' + (envoyes || '') + ',';
  if (e === 3) return s.indexOf(',3@' + jour + ',') >= 0 ? 0 : 3;
  if (s.indexOf(',' + e + ',') >= 0) return 0;
  if (e === 1 && s.indexOf(',2,') >= 0) return 0;
  return e;
}

function majSuivi_(colis) {
  if (!reglageExiste_('Suivi client (un clic)')) {
    SpreadsheetApp.getActive().getSheetByName(T_SYS).appendRow(['Suivi client (un clic)', 'Oui', 'Oui = colonnes « Message suivi » / « Envoyé ? » (Sabah, 31 déc.). Non = arrêt.']);
    SpreadsheetApp.getActive().getSheetByName(T_SYS).appendRow(['Suivi client : à partir du', new Date(2026, 11, 30), 'Seuls les colis créés à partir de cette date reçoivent un message de suivi.']);
  }
  if (reglage_('Suivi client (un clic)') !== 'Oui') return;
  var d0 = reglage_('Suivi client : à partir du'), depuis = d0 instanceof Date ? d0 : new Date(2026, 11, 30);
  var props = PropertiesService.getScriptProperties();
  var envoyes = JSON.parse(props.getProperty('SUIVI_ENVOYES') || '{}');
  var affiches = JSON.parse(props.getProperty('SUIVI_AFFICHES') || '{}');
  var jour = Utilities.formatDate(new Date(), 'Africa/Casablanca', 'yyyy-MM-dd');
  var nouveauxAffiches = {};
  [[FR, C_CODE, C_SUIVI_FR], [COLLER, CC_CODE, C_SUIVI_CC]].forEach(function (f) {
    var sh = SpreadsheetApp.getActive().getSheetByName(f[0]);
    if (!sh || sh.getLastRow() < 2) return;
    var n = sh.getLastRow() - 1, col = f[2];
    if (sh.getMaxColumns() < col + 1) sh.insertColumnsAfter(sh.getMaxColumns(), col + 1 - sh.getMaxColumns());
    if (sh.getRange(1, col).getValue() !== 'Message suivi') {
      sh.getRange(1, col, 1, 2).setValues([['Message suivi', 'Envoyé ?']]).setFontWeight('bold');
      sh.getRange(2, col + 1, sh.getMaxRows() - 1, 1).insertCheckboxes();
    }
    var v = sh.getRange(2, 1, n, col + 1).getValues();
    var sortie = [], change = false;
    v.forEach(function (r) {
      var code = String(r[f[1] - 1]).trim(), coche = r[col] === true, ancien = r[col - 1];
      // 1) Sabah a coché : l'étape affichée est notée comme envoyée.
      if (coche && code && affiches[code]) {
        envoyes[code] = (envoyes[code] ? envoyes[code] + ',' : '') + affiches[code];
      }
      var p = code ? colis.byCode[code] : null, cell = '';
      if (p && !p.exclu && p.created instanceof Date && p.created >= depuis) {
        var e = etapeSuivi_(p.status, envoyes[code], jour);
        if (e) {
          var produit = f[0] === FR ? (String(r[1]).trim() + ' ' + String(r[2]).trim()).trim() : String(r[8]).trim();
          produit = produit.replace(/\s*\|\s*/g, ' + ');
          var prenom = String(p.name || '').trim().split(/\s+/)[0] || '';
          var tel = normTel(p.tel);
          if (tel) {
            var txt = messageSuivi_(e, prenom, produit, p.amount, SUIVI_LIEN + code);
            var url = 'https://wa.me/212' + tel.slice(1) + '?text=' + encodeURIComponent(txt);
            cell = '=HYPERLINK("' + url + '","📲 Envoyer ' + e + ' – ' + SUIVI_NOMS[e] + '")';
            nouveauxAffiches[code] = e === 3 ? '3@' + jour : String(e);
          }
        }
      }
      var avant = typeof ancien === 'string' ? ancien : String(ancien);
      if (coche || (cell === '' ? avant !== '' : true)) change = true;
      sortie.push([cell, false]);
    });
    if (change) sh.getRange(2, col, n, 2).setValues(sortie);
  });
  props.setProperty('SUIVI_ENVOYES', JSON.stringify(envoyes));
  props.setProperty('SUIVI_AFFICHES', JSON.stringify(nouveauxAffiches));
}
if (typeof module !== 'undefined') { module.exports.etapeSuivi_ = etapeSuivi_; module.exports.messageSuivi_ = messageSuivi_; }
