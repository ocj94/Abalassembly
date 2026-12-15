/* ═══════════════════════════════════════════
   NOUVEAUTÉS  (v3.52)
   Demande d'ocj94 : « peux-tu créer un changelog pour mon site ».
   Le journal existait déjà — CHANGELOG.md, 186 Ko, tenu depuis la v2.43 — mais
   aucune des quarante pages ne le montrait. Tout cet historique ne vivait que
   dans le dépôt, lisible seulement par qui sait ouvrir GitHub.

   La page n'est pas écrite à la main : src/main/67-nouveautes-liste.js est
   relevé dans les deux journaux par tools/nouveautes.js, et un test refait le
   relevé pour comparer. C'est la leçon de la v3.49, où le poids du fichier
   annoncé sur le blueprint n'était plus le bon depuis des mois : un chiffre
   recopié dérive, un chiffre relevé ne peut pas.

   Deux colonnes, parce que les deux publics ne sont pas les mêmes :
   « Ce qui change pour toi » pour qui joue, « Sous le capot » pour la sécurité,
   les tests et l'outillage. Le tri vit dans le générateur, pas ici.
═══════════════════════════════════════════ */

const NOUV_PAR_PAGE = 24;          // on en montre deux douzaines, le reste au bouton
let _nouvFiltre = 'toi';           // 'toi' | 'capot' | 'tout'
let _nouvVues = NOUV_PAR_PAGE;

function _nouvT(fr, en) { return (typeof _tr === 'function') ? _tr(fr, en) : fr; }
function _nouvE(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

/* Le lien vers le détail : l'ancre que GitHub fabrique pour « ## [v3.51] ».
   Il met en minuscules, enlève les crochets et remplace le point par rien. */
function nouvAncre(version) {
  return 'https://github.com/ocj94/Abalassembly/blob/main/CHANGELOG.md#'
    + String(version).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function nouvListe() {
  if (_nouvFiltre === 'tout') return NOUV_VERSIONS;
  const veut = _nouvFiltre === 'toi' ? 1 : 0;
  return NOUV_VERSIONS.filter(function (v) { return v[4] === veut; });
}

/* « v3.51 » → « 3.5 », pour regrouper les versions d'une même série. */
function nouvSerie(version) {
  const m = String(version).match(/^v?(\d+)\.(\d)/);
  return m ? m[1] + '.' + m[2] : '';
}

const _NOUV_ETIQ = {
  ajout:       ['ajout', 'added'],
  correction:  ['correction', 'fixed'],
  changement:  ['changement', 'changed']
};

function nouvHtml() {
  const liste = nouvListe();
  const montrees = liste.slice(0, _nouvVues);
  const nToi = NOUV_VERSIONS.filter(function (v) { return v[4] === 1; }).length;
  const nCapot = NOUV_VERSIONS.length - nToi;

  let h = '<div class="nouv-tete">';
  h += '<p class="nouv-intro">' + _nouvT(
    'Tout ce qui a changé depuis la première version, de la plus récente à la plus ancienne. Chaque ligne renvoie au détail complet sur GitHub.',
    'Everything that has changed since the first version, newest first. Each line links to the full detail on GitHub.') + '</p>';

  h += '<div class="nouv-filtres" role="tablist">';
  [['toi', _nouvT('Ce qui change pour toi', 'What changes for you'), nToi],
   ['capot', _nouvT('Sous le capot', 'Under the hood'), nCapot],
   ['tout', _nouvT('Tout', 'Everything'), NOUV_VERSIONS.length]].forEach(function (f) {
    h += '<button class="nouv-filtre' + (_nouvFiltre === f[0] ? ' nouv-actif' : '') + '"'
      + ' role="tab" aria-selected="' + (_nouvFiltre === f[0] ? 'true' : 'false') + '"'
      + ' data-click="nouvFiltrer(\'' + f[0] + '\')">' + _nouvE(f[1])
      + ' <span class="nouv-compte">' + f[2] + '</span></button>';
  });
  h += '</div></div>';

  h += '<ol class="nouv-liste">';
  let serie = '';
  montrees.forEach(function (v) {
    const s = nouvSerie(v[0]);
    if (s !== serie) { serie = s; h += '<li class="nouv-serie"><span>v' + _nouvE(s) + '</span></li>'; }
    const etiq = _NOUV_ETIQ[v[3]];
    h += '<li class="nouv-ligne' + (v[4] ? '' : ' nouv-capot') + '">';
    h += '<a class="nouv-version" href="' + nouvAncre(v[0]) + '" target="_blank" rel="noopener noreferrer">' + _nouvE(v[0]) + '</a>';
    h += '<span class="nouv-titre">';
    if (etiq) h += '<span class="nouv-etiq nouv-etiq-' + v[3] + '">' + _nouvE(_nouvT(etiq[0], etiq[1])) + '</span> ';
    h += _nouvE(_nouvT(v[1], v[2])) + '</span></li>';
  });
  h += '</ol>';

  if (_nouvVues < liste.length) {
    h += '<button class="btn-xl outline nouv-plus" data-click="nouvPlus()">'
      + _nouvT('Voir les ', 'Show the next ') + Math.min(NOUV_PAR_PAGE, liste.length - _nouvVues)
      + _nouvT(' versions suivantes', ' versions') + '</button>';
  }

  h += '<p class="nouv-pied">' + _nouvT(
      'Les ' + NOUV_MUETTES.length + ' premières versions du journal, de ' + NOUV_MUETTES[NOUV_MUETTES.length - 1] + ' à ' + NOUV_MUETTES[0] + ', n’ont pas de titre de section : elles sont dans le journal complet.',
      'The first ' + NOUV_MUETTES.length + ' versions, from ' + NOUV_MUETTES[NOUV_MUETTES.length - 1] + ' to ' + NOUV_MUETTES[0] + ', carry no section title: they are in the full changelog.')
    + ' <a href="https://github.com/ocj94/Abalassembly/blob/main/CHANGELOG.md" target="_blank" rel="noopener noreferrer">'
    + _nouvT('Lire le journal complet', 'Read the full changelog') + '</a>.</p>';
  return h;
}

function nouvFiltrer(f) { _nouvFiltre = f; _nouvVues = NOUV_PAR_PAGE; renderNouveautesPage(); }
function nouvPlus() { _nouvVues += NOUV_PAR_PAGE; renderNouveautesPage(); }

function renderNouveautesPage() {
  const hote = document.getElementById('nouv-corps');
  if (hote) hote.innerHTML = nouvHtml();
}
