/* ═══════════════════════════════════════════
   LES CHIFFRES, EN MOUVEMENT  (v3.52)
   Demande d'ocj94, après une vidéo qui explique treize modèles d'apprentissage
   automatique en soixante secondes : « possible de faire ça avec les stats du
   corpus et du labo ? ». Le format marche parce qu'il tient une idée par plan,
   un chiffre par idée, et qu'il ne s'arrête jamais pour expliquer.

   Huit plans d'environ sept secondes. Aucun chiffre n'est écrit ici : chacun est
   lu dans le site au moment du rendu — _sbBanques() pour le corpus,
   ARCHI_CHIFFRES pour les empreintes et les tables, LAB_CFG_DEFAULT pour le
   Labo, APP_POIDS pour le fichier. Le jour où le corpus grossit, la page le dit
   d'elle-même ; elle ne peut pas rester en arrière comme le ferait une vidéo.

   Un plan dont la source manque est sauté plutôt que montré faux : les données
   lourdes du site se chargent à la demande, et cette page peut s'ouvrir avant.

   « prefers-reduced-motion » coupe le défilement et l'animation : tout s'affiche
   d'un coup, et la liste reste lisible au clavier.
═══════════════════════════════════════════ */

const CHIF_DUREE = 7000;          // un plan
let _chifPlan = 0, _chifTimer = null, _chifEnCours = false;

function _chifT(fr, en) { return (typeof _tr === 'function') ? _tr(fr, en) : fr; }
function _chifE(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function _chifNb(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
function _chifSobre() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

/* Les sources du site, chacune protégée : la page peut s'ouvrir avant que les
   grosses données soient décodées, et un plan sans source est écarté. */
function chifSources() {
  const s = {};
  try { if (typeof _sbBanques === 'function') s.banques = _sbBanques().map(function (b) { return b.length; }); } catch (e) {}
  try { if (typeof ARCHI_CHIFFRES === 'object') s.archi = ARCHI_CHIFFRES; } catch (e) {}
  try { if (typeof LAB_CFG_DEFAULT === 'object') s.labo = LAB_CFG_DEFAULT; } catch (e) {}
  try { if (typeof APP_POIDS === 'number') s.poids = APP_POIDS; } catch (e) {}
  try { if (typeof LAYOUTS === 'object') s.departs = Object.keys(LAYOUTS).length; } catch (e) {}
  try { if (typeof NOUV_VERSIONS !== 'undefined') s.versions = NOUV_VERSIONS.length + NOUV_MUETTES.length; } catch (e) {}
  try { if (typeof BADGES !== 'undefined') s.badges = BADGES.length; } catch (e) {}
  try { if (typeof LECONS !== 'undefined') s.lecons = LECONS.length; } catch (e) {}
  try { if (typeof CAMPAGNE !== 'undefined') s.campagne = CAMPAGNE.length; } catch (e) {}
  return s;
}

/* Un plan = { cle, chiffre, unite, titre, dessous, barres?, dessin? }.
   Chaque plan se construit depuis les sources ; il renvoie null s'il lui en manque. */
function chifPlans() {
  const s = chifSources(), p = [];
  const total = s.banques ? s.banques.reduce(function (a, b) { return a + b; }, 0) : 0;

  if (total) p.push({
    cle: 'corpus', chiffre: total, unite: _chifT('parties réelles', 'real games'),
    titre: _chifT('Tout part de vraies parties', 'It all starts with real games'),
    dessous: _chifT('Pas une seule position inventée pour gonfler le chiffre : chacune a été jouée par quelqu’un.',
                    'Not one invented position to pad the number: every single one was played by someone.')
  });

  if (s.banques) p.push({
    cle: 'sources', chiffre: s.banques.length, unite: _chifT('sources', 'sources'),
    titre: _chifT('Quatre fonds, réunis', 'Four archives, brought together'),
    dessous: _chifT('MIGS et AbalOnline pour l’histoire du jeu, PlayStrategy pour le championnat du monde, et huit parties de référence.',
                    'MIGS and AbalOnline for the game’s history, PlayStrategy for the world championship, and eight reference games.'),
    barres: [['MIGS', s.banques[0]], ['AbalOnline', s.banques[1]], ['PlayStrategy', s.banques[2]], [_chifT('Référence', 'Reference'), s.banques[3]]]
  });

  if (s.archi && s.archi.empreintes) p.push({
    cle: 'empreintes', chiffre: s.archi.empreintes, unite: _chifT('empreintes', 'fingerprints'),
    titre: _chifT('Chaque position, mesurée sur douze axes', 'Every position, measured on twelve axes'),
    dessous: _chifT('Cohésion, centralité, menaces, lignes de poussée… douze façons de décrire une position en un nombre.',
                    'Cohesion, centrality, threats, push lines… twelve ways to describe a position as a number.'),
    dessin: 'nuage'
  });

  if (s.archi && s.archi.positions4v2) p.push({
    cle: 'tables', chiffre: s.archi.positions4v2, unite: _chifT('positions résolues', 'solved positions'),
    titre: _chifT('Les finales, sues par cœur', 'Endgames, known by heart'),
    dessous: _chifT('Quatre billes contre deux : toutes les positions, et le nombre exact de coups jusqu’au résultat — ' + s.archi.demiCoups4v2 + ' demi-coups au pire.',
                    'Four marbles against two: every position, and the exact number of moves to the result — ' + s.archi.demiCoups4v2 + ' plies at worst.')
  });

  if (s.departs) p.push({
    cle: 'departs', chiffre: s.departs, unite: _chifT('dispositions de départ', 'starting layouts'),
    titre: _chifT('Bien plus que la Marguerite belge', 'Far more than the Belgian daisy'),
    dessous: _chifT('Les classiques, celles des joueurs, et celles qu’un modèle a inventées puis qu’on a mesurées une par une.',
                    'The classics, the players’ own, and those a model invented and that were then measured one by one.'),
    dessin: 'plateau'
  });

  if (s.labo && typeof s.labo.elo1 === 'number') p.push({
    cle: 'labo', chiffre: s.labo.elo1, unite: _chifT('Elo à démontrer', 'Elo to prove'),
    titre: _chifT('Le Labo ne croit rien sur parole', 'The Lab takes nothing on trust'),
    dessous: _chifT('Un réglage n’est adopté que si un test séquentiel le sépare de l’ancien — risque de se tromper : '
                    + (s.labo.alpha * 100) + ' % de chaque côté.',
                    'A setting is adopted only if a sequential test separates it from the old one — chance of being wrong: '
                    + (s.labo.alpha * 100) + ' % either way.'),
    barres: [[_chifT('Criblage', 'Screening'), s.labo.screenPlies], [_chifT('Confirmation', 'Confirmation'), s.labo.confPlies],
             [_chifT('SPSA, itérations', 'SPSA, iterations'), s.labo.spsaIters]]
  });

  if (s.versions) p.push({
    cle: 'versions', chiffre: s.versions, unite: _chifT('versions publiées', 'published versions'),
    titre: _chifT('Et tout est écrit', 'And all of it is written down'),
    dessous: _chifT('Chaque version a son entrée dans le journal, relevée telle quelle sur la page Nouveautés.',
                    'Every version has its entry in the log, read as-is onto the What’s new page.')
  });

  if (s.poids) p.push({
    cle: 'poids', chiffre: Math.round(s.poids / 104857.6) / 10, unite: _chifT('Mo, un seul fichier', 'MB, a single file'),
    titre: _chifT('Tout ça tient dans une page', 'All of it fits in one page'),
    dessous: _chifT('Le moteur, les parties, les tables de finale et les statistiques : un fichier, qui marche sans réseau.',
                    'The engine, the games, the endgame tables and the statistics: one file, that works with no network.')
  });

  return p;
}

/* ── Les deux petits dessins ── */
function _chifNuage() {
  let d = '';
  for (let i = 0; i < 90; i++) {
    const a = (i * 2.399963), r = 6 + Math.sqrt(i) * 10.2;
    const x = 150 + Math.cos(a) * r, y = 90 + Math.sin(a) * r * 0.62;
    d += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.6" style="animation-delay:' + (i * 16) + 'ms"/>';
  }
  return '<svg class="chif-nuage" viewBox="0 0 300 180" aria-hidden="true">' + d + '</svg>';
}

function _chifPlateau() {
  const lignes = [5, 6, 7, 8, 9, 8, 7, 6, 5];
  let d = '', i = 0;
  lignes.forEach(function (n, r) {
    for (let c = 0; c < n; c++, i++) {
      const x = 150 + (c - (n - 1) / 2) * 20, y = 90 + (r - 4) * 17.3;
      d += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="7.4" style="animation-delay:' + (i * 13) + 'ms"/>';
    }
  });
  return '<svg class="chif-nuage chif-plateau" viewBox="0 0 300 180" aria-hidden="true">' + d + '</svg>';
}

/* ── Le rendu ── */
function chifHtml() {
  const plans = chifPlans();
  if (!plans.length) return '<p class="chif-vide">' + _chifT('Les données du site ne sont pas encore chargées. Reviens dans un instant.',
                                                             'The site data is not loaded yet. Come back in a moment.') + '</p>';
  if (_chifPlan >= plans.length) _chifPlan = 0;
  const sobre = _chifSobre();
  const montres = sobre ? plans : [plans[_chifPlan]];

  let h = '<div class="chif-scene' + (sobre ? ' chif-sobre' : '') + '">';
  montres.forEach(function (p) {
    h += '<figure class="chif-plan" data-cle="' + _chifE(p.cle) + '">';
    h += '<div class="chif-nombre"><span class="chif-valeur">' + _chifE(_chifNb(p.chiffre)) + '</span>'
      + '<span class="chif-unite">' + _chifE(p.unite) + '</span></div>';
    h += '<figcaption><h3>' + _chifE(p.titre) + '</h3><p>' + _chifE(p.dessous) + '</p></figcaption>';
    if (p.barres) {
      const max = Math.max.apply(null, p.barres.map(function (b) { return b[1]; }));
      h += '<div class="chif-barres">';
      p.barres.forEach(function (b, i) {
        h += '<div class="chif-barre"><span class="chif-nom">' + _chifE(b[0]) + '</span>'
          + '<span class="chif-jauge"><i style="width:' + Math.max(2, Math.round(b[1] * 100 / max)) + '%;animation-delay:' + (i * 140) + 'ms"></i></span>'
          + '<span class="chif-val">' + _chifE(_chifNb(b[1])) + '</span></div>';
      });
      h += '</div>';
    }
    if (p.dessin === 'nuage') h += _chifNuage();
    if (p.dessin === 'plateau') h += _chifPlateau();
    h += '</figure>';
  });
  h += '</div>';

  if (!sobre) {
    h += '<div class="chif-barre-outils">';
    h += '<button class="chif-bouton" data-click="chifBasculer()" aria-label="' + _chifT('Lecture ou pause', 'Play or pause') + '">'
      + (_chifEnCours ? '⏸' : '▶') + '</button>';
    h += '<div class="chif-points" role="tablist">';
    plans.forEach(function (p, i) {
      h += '<button class="chif-point' + (i === _chifPlan ? ' chif-ici' : '') + '" role="tab"'
        + ' aria-selected="' + (i === _chifPlan ? 'true' : 'false') + '"'
        + ' aria-label="' + _chifE(p.titre) + '" data-click="chifAller(' + i + ')"></button>';
    });
    h += '</div>';
    h += '<span class="chif-pos">' + (_chifPlan + 1) + ' / ' + plans.length + '</span>';
    h += '</div>';
  }
  return h;
}

function chifAfficher() {
  const hote = document.getElementById('chif-corps');
  if (hote) hote.innerHTML = chifHtml();
}

function chifAller(i) { _chifPlan = i; chifAfficher(); if (_chifEnCours) chifRelancer(); }

function chifSuivant() {
  const n = chifPlans().length;
  if (!n) return;
  _chifPlan = (_chifPlan + 1) % n;
  chifAfficher();
}

function chifRelancer() {
  if (_chifTimer) clearInterval(_chifTimer);
  _chifTimer = setInterval(chifSuivant, CHIF_DUREE);
}

function chifBasculer() {
  _chifEnCours = !_chifEnCours;
  if (_chifEnCours) chifRelancer();
  else if (_chifTimer) { clearInterval(_chifTimer); _chifTimer = null; }
  chifAfficher();
}

function chifArreter() {
  _chifEnCours = false;
  if (_chifTimer) { clearInterval(_chifTimer); _chifTimer = null; }
}

function renderChiffresPage() {
  _chifPlan = 0;
  _chifEnCours = !_chifSobre();
  chifAfficher();
  if (_chifEnCours) chifRelancer();
}
