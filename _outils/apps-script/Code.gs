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
      if (!r[0]) return;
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
    if (col && !groupe[c.row]) liens[col.code] = (nom === FR ? c.reference : 'Coller ici L' + c.row);
    var heures = (col && c.ts && col.created) ? Math.round((col.created - c.ts) / 36e5) : '';
    var ligne = [c.code || (col ? col.code : ''), c.villeSendit || '', c.probleme || 'OK',
                 col ? col.status : '', col ? (ISSUE[col.status] || col.status) : '', col ? col.last : '',
                 heures, alerte.join(' · ')];
    sortie[c.row - 2] = ligne.slice(0, largeur);
  });
  sh.getRange(2, col0, nLignes, largeur).setValues(sortie);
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

if (typeof module !== 'undefined') module.exports = { normTel: normTel, norm: norm, trouverVille: trouverVille, produits_: produits_, chercherColis: chercherColis };
