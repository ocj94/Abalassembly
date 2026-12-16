/* ═══════════════════════════════════════════
   ANALYSE INTERACTIVE — bifurcation depuis le replay
   Permet, depuis n'importe quelle position du replay, de jouer un coup
   DIFFÉRENT de celui réellement joué et de voir l'IA y répondre — sans
   jamais toucher à la vraie partie ni à l'historique de replay. L'état réel
   est sauvegardé dans _variantStash et restauré exactement à la sortie,
   quel que soit ce qui s'est passé pendant l'exploration (victoire comprise).
═══════════════════════════════════════════ */
function startVariant() {
  if (!replayMode || replayCurrentIdx < 0 || !boardSnapshots[replayCurrentIdx]) {
    showToast('Ouvrez le replay et placez-vous sur un coup avant d\'essayer une variante');
    return;
  }
  const snap = boardSnapshots[replayCurrentIdx];
  _variantStash = {
    board: JSON.parse(JSON.stringify(board)),
    capturedByBlack: CapturedByBlack.get(), capturedByWhite: CapturedByWhite.get(),
    currentTurn: CurrentTurn.get(), gameMode: GameMode.get(), humanColor: HumanColor.get(), gameOver: GameOver.get(),
    fromLive: false
  };
  variantMode = true;
  board = JSON.parse(JSON.stringify(snap.board));
  CapturedByBlack.set(snap.capturedByBlack);
  CapturedByWhite.set(snap.capturedByWhite);
  CurrentTurn.set((snap.color === 'black') ? 'white' : 'black');
  HumanColor.set(CurrentTurn.get());   // on explore en jouant le prochain coup, quel que soit le camp
  GameMode.set('ai');            // pour que l'IA réponde automatiquement au coup exploratoire
  GameOver.set(false);
  selected = [];
  drawBoard();
  updateCaptures();
  const btn = document.getElementById('variant-btn');
  if (btn) btn.textContent = '✕ Quitter la variante';
  showToast('🔀 Mode variante — jouez un coup différent, l\'IA répondra');
}

/* Même mécanisme que startVariant(), mais lancé DEPUIS une partie en direct
   plutôt que depuis le replay — répond directement à la demande "calculer
   plusieurs coups à l'avance PENDANT qu'on joue", pas seulement après coup.
   Le plateau n'est pas remplacé (on explore déjà depuis la position réelle
   actuelle) — seul l'état est sauvegardé pour un retour exact garanti. */
function startLiveVariant() {
  if (replayMode || variantMode) return;
  if (GameOver.get()) { showToast('La partie est terminée — rien à essayer'); return; }
  if (GameMode.get() === 'ai' && CurrentTurn.get() !== HumanColor.get()) { showToast('Attends ton tour pour essayer un coup'); return; }
  _variantStash = {
    board: JSON.parse(JSON.stringify(board)),
    capturedByBlack: CapturedByBlack.get(), capturedByWhite: CapturedByWhite.get(),
    currentTurn: CurrentTurn.get(), gameMode: GameMode.get(), humanColor: HumanColor.get(), gameOver: GameOver.get(),
    fromLive: true
  };
  variantMode = true;
  selected = [];
  drawBoard();
  const btn = document.getElementById('live-variant-btn');
  if (btn) btn.textContent = '✕ Revenir à ma vraie partie';
  showToast('🔮 Tu essaies un coup — il ne compte pas pour de vrai !');
}

function exitVariant() {
  if (!variantMode || !_variantStash) return;
  const wasFromLive = !!_variantStash.fromLive;
  board = _variantStash.board;
  CapturedByBlack.set(_variantStash.capturedByBlack);
  CapturedByWhite.set(_variantStash.capturedByWhite);
  CurrentTurn.set(_variantStash.currentTurn);
  GameMode.set(_variantStash.gameMode);
  HumanColor.set(_variantStash.humanColor);
  GameOver.set(_variantStash.gameOver);
  variantMode = false;
  _variantStash = null;
  selected = [];
  const btn = document.getElementById('variant-btn');
  if (btn) btn.textContent = '🔀 Essayer une variante';
  const liveBtn = document.getElementById('live-variant-btn');
  if (liveBtn) liveBtn.textContent = '🔮 Et si...?';
  if (wasFromLive) {
    drawBoard();
    updateCaptures();
    showToast('◀ Retour à ta vraie partie');
  } else if (replayMode && replayCurrentIdx >= 0) {
    loadSnapshot(replayCurrentIdx);
    showToast('◀ Retour au replay');
  } else {
    drawBoard();
  }
}

function _variantConclude(winner) {
  showToast('🏁 Cette variante mène à une victoire de ' + (winner==='black'?'Noir':'Blanc') + ' !');
  setTimeout(exitVariant, 1500);
}

function toggleVariant() {
  if (variantMode) exitVariant(); else startVariant();
}

function toggleLiveVariant() {
  if (variantMode) exitVariant(); else startLiveVariant();
}

/* ─── DRAW BOARD with theme ─── */
/* Override drawMarble to use boardTheme colors */

/* DOMContentLoaded extras */
/* DOMContentLoaded — voir version principale ci-dessous */


/* ═══════════════════════════════════════════
   SIDEBAR — chess.com style
═══════════════════════════════════════════ */
let sidebarState = 'auto'; // 'compact' | 'expanded' | 'auto'

function initSidebar() {
  // Restore user preference
  const saved = localStorage.getItem('abalone_sidebar');
  if (saved) sidebarState = saved;
  applySidebarState();
}

function applySidebarState() {
  const sb = document.getElementById('sidebar');
  const body = document.body;
  const w = window.innerWidth;
  const rtl = (typeof isRTL === 'function') && isRTL();
  function setPad(val) {
    // padding JS = style inline, prioritaire sur le CSS [dir="rtl"] — donc on doit
    // choisir le bon côté ici même, pas seulement dans la feuille de style.
    if (rtl) { body.style.paddingLeft = '0'; body.style.paddingRight = val; }
    else { body.style.paddingRight = '0'; body.style.paddingLeft = val; }
  }

  if (w >= 1200) {
    // Large: expanded unless user forced compact
    const expand = sidebarState !== 'compact';
    sb.className = 'sidebar ' + (expand ? 'sidebar-expanded' : 'sidebar-compact');
    setPad(expand ? '220px' : '52px');
    updateExpandBtn(expand);
  } else if (w >= 600) {
    // Medium: compact icons only unless user forced expanded
    const expand = sidebarState === 'expanded';
    sb.className = 'sidebar ' + (expand ? 'sidebar-expanded' : 'sidebar-compact');
    setPad(expand ? '220px' : '52px');
    updateExpandBtn(expand);
  } else {
    // Mobile: hidden by default
    sb.className = 'sidebar sidebar-hidden';
    setPad('0');
  }
}

function updateExpandBtn(expanded) {
  const btn = document.getElementById('sidebar-expand-btn');
  if (btn) btn.title = expanded ? 'Réduire' : 'Agrandir';
}

/* ═══════════════════════════════════════════
   SÉLECTEUR DE LANGUE
═══════════════════════════════════════════ */
// currentLang() est dans le petit bloc <script> lu avant le reste de la page (05b-script-i18n-en.js).
// Seule langue RTL du sélecteur pour l'instant. Centralisé ici pour que tout
// le reste (CSS via [dir="rtl"], JS via cette fonction) parte d'une source unique.
function isRTL() { return currentLang() === 'HE'; }

// La langue choisie est appliquee des que le dictionnaire est charge (fin de la section i18n, plus bas).

function renderLangMenu() {
  const menu = document.getElementById('lang-menu');
  if (!menu) return;
  const cur = currentLang();
  menu.innerHTML = LANGUAGES.map(function(l){
    return '<button class="lang-option'+(l.code===cur?' active':'')+'" data-click="setLanguage(\''+l.code+'\')">'+
      '<span class="lang-flag">'+l.flag+'</span><span>'+l.name+'</span></button>';
  }).join('');
  // bouton principal
  const sel = LANGUAGES.find(function(l){ return l.code===cur; }) || LANGUAGES[0];
  const fEl = document.getElementById('lang-flag');
  const cEl = document.getElementById('lang-code');
  if (fEl) fEl.textContent = sel.flag;
  if (cEl) cEl.textContent = sel.code;
}

function toggleLangMenu(ev) {
  if (ev) ev.stopPropagation();
  const menu = document.getElementById('lang-menu');
  if (menu) menu.classList.toggle('open');
}

/* ═══════════════════════════════════════════
   SYSTÈME DE TRADUCTION (i18n)
   Chaque élément à traduire porte un attribut data-i18n="clé".
   applyTranslations() remplace son texte selon la langue choisie.
   Pour étendre : ajouter les clés dans TRANSLATIONS et les data-i18n dans le HTML.
═══════════════════════════════════════════ */
const TRANSLATIONS = {
  EN: {
    'nav.home': 'Home',
    'nav.play': 'Play',
    'nav.puzzles': 'Puzzles',
    'nav.editor': 'Editor',
    'nav.analysis': 'Analysis',
    'nav.rules': 'Game rules',
    'nav.academy': 'Abalone Academy',
    'nav.variants': 'Variants',
    'nav.github': 'GitHub insights',
    'nav.leaderboard': 'Leaderboard',
    'nav.observe': 'Watch',
    'nav.community': 'Community',
    'nav.tournament': 'Tournament',
    'nav.trombi': 'Members',
    'nav.museum': 'Museum',
    'nav.pioneers': 'Pioneers',
    'nav.camera': 'Photo / board detection',
    'nav.stats': 'My statistics',
    'nav.compare': 'Compare',
    'nav.friends': 'Friends',
    'nav.profile': 'Profile',
    'nav.settings': 'Settings',
    'header.login': 'Sign in',
    'header.signup': 'Sign up',
    'learn.le': 'The',
  },
  HE: {
    'nav.home': 'בית',
    'nav.play': 'שחק',
    'nav.puzzles': 'חידות',
    'nav.editor': 'עורך',
    'nav.analysis': 'ניתוח',
    'nav.rules': 'חוקי המשחק',
    'nav.academy': 'אקדמיית אבלון',
    'nav.variants': 'גרסאות',
    'nav.github': 'תובנות GitHub',
    'nav.leaderboard': 'לוח מובילים',
    'nav.observe': 'צפייה',
    'nav.community': 'קהילה',
    'nav.tournament': 'טורניר',
    'nav.trombi': 'חברי הקהילה',
    'nav.museum': 'מוזיאון',
    'nav.pioneers': 'חלוצים',
    'nav.camera': 'זיהוי בבינה מלאכותית',
    'nav.stats': 'סטטיסטיקות',
    'nav.compare': 'השוואה',
    'nav.friends': 'ידידים',
    'nav.profile': 'פרופיל',
    'nav.settings': 'הגדרות',
    'header.login': 'התחברות',
    'header.signup': 'הרשמה',
  },
};

// Version anglaise (dictionnaire, motifs, observateur) : dans 05b-script-i18n-en.js, execute avant ce script.

// Applique la traduction à tous les éléments [data-i18n] selon la langue courante.
// La langue FR utilise le texte original déjà présent dans le HTML.
function applyTranslations() {
  const lang = currentLang();
  _i18nObserver(false);   // pendant qu'on remet les textes, l'observateur ne doit pas les retraduire
  document.documentElement.dir = isRTL() ? 'rtl' : 'ltr';
  const dict = TRANSLATIONS[lang];
  // Éléments texte simple
  // Une langue sans traduction pour une cle (allemand, espagnol... traduits par le navigateur) remet le
  // francais d'origine : sinon un libelle reste dans la langue precedente (« Home » apres l'anglais).
  document.querySelectorAll('[data-i18n]').forEach(function(el) {
    const key = el.getAttribute('data-i18n');
    if (lang === 'FR' || !dict || dict[key] === undefined) {
      if (el.hasAttribute('data-i18n-fr')) el.textContent = el.getAttribute('data-i18n-fr');
      return;
    }
    if (dict && dict[key] !== undefined) {
      if (!el.hasAttribute('data-i18n-fr')) el.setAttribute('data-i18n-fr', _i18nTexteOrigine(el));   // le francais, meme deja traduit
      el.textContent = dict[key];
    }
  });
  // Éléments avec HTML interne (balises <br>, <span>, etc.)
  document.querySelectorAll('[data-i18n-html]').forEach(function(el) {
    const key = el.getAttribute('data-i18n-html');
    if (lang === 'FR' || !dict || dict[key] === undefined) {
      if (el.hasAttribute('data-i18n-fr-html')) el.innerHTML = el.getAttribute('data-i18n-fr-html');
      return;
    }
    if (dict && dict[key] !== undefined) {
      if (!el.hasAttribute('data-i18n-fr-html')) el.setAttribute('data-i18n-fr-html', el.innerHTML);
      el.innerHTML = dict[key];
    }
  });
  // Attributs placeholder
  document.querySelectorAll('[data-i18n-ph]').forEach(function(el) {
    const key = el.getAttribute('data-i18n-ph');
    if (lang === 'FR' || !dict || dict[key] === undefined) {
      if (el.hasAttribute('data-i18n-fr-ph')) el.setAttribute('placeholder', el.getAttribute('data-i18n-fr-ph'));
      return;
    }
    if (dict && dict[key] !== undefined) {
      if (!el.hasAttribute('data-i18n-fr-ph')) el.setAttribute('data-i18n-fr-ph', (el.__i18nFr_placeholder !== undefined ? el.__i18nFr_placeholder : el.getAttribute('placeholder')) || '');
      el.setAttribute('placeholder', dict[key]);
    }
  });
  _i18nAppliquerTout(lang);   // version anglaise : dictionnaire, motifs et observateur
}
// Langue choisie appliquee aussi ici (libelles data-i18n, hebreu compris) ; l'anglais, lui, est deja
// en place depuis le bloc anticipe (05b-script-i18n-en.js).
if (currentLang() !== 'FR') { try { applyTranslations(); } catch (e) {} }

function setLanguage(code) {
  try { localStorage.setItem('abalone_lang', code); } catch(e) {}
  renderLangMenu();
  const menu = document.getElementById('lang-menu');
  if (menu) menu.classList.remove('open');
  const sel = LANGUAGES.find(function(l){ return l.code===code; });
  if (!sel) return;
  // Applique le dictionnaire intégré (navigation) : instantané, sans navigateur.
  // currentLang() lit le localStorage qu'on vient d'écrire.
  if (typeof applyTranslations === 'function') applyTranslations();
  // Re-applique la sidebar : le padding du <body> est un style inline (JS), pas
  // seulement du CSS, donc un simple [dir="rtl"] ne suffit pas à le faire basculer
  // — sans cet appel, passer HE↔LTR ne bascule le bon côté qu'après un resize.
  if (typeof applySidebarState === 'function') applySidebarState();
  // Le français est la langue native du site, l'anglais est traduit par le site lui-même
  if (typeof renderEngageBar === 'function') renderEngageBar();   // initiales des jours de la serie
  if (typeof _majCarteJoueur === 'function') _majCarteJoueur();
  if (typeof filtrerAide === 'function') { const q = document.getElementById('aide-recherche'); filtrerAide(q ? q.value : ''); }
  // page ecrite par le code (v2.61) : redessinee dans la nouvelle langue si elle est affichee
  { const pp = document.getElementById('page-plateau'); if (pp && pp.classList.contains('active') && typeof renderPlateauPage === 'function') renderPlateauPage(); }
  { const pa = document.getElementById('page-archi'); if (pa && pa.classList.contains('active') && typeof renderArchiPage === 'function') renderArchiPage(); }   // v2.66
  // v2.74 : Statistiques du jeu et Mes statistiques, ecrites par le code (_tr) : sans ce rappel, elles restaient dans l'ancienne langue
  { const pc = document.getElementById('page-corpusstats'); if (pc && pc.classList.contains('active') && typeof renderCorpusStatsPage === 'function') renderCorpusStatsPage(); }
  { const ps = document.getElementById('page-stats'); if (ps && ps.classList.contains('active') && typeof renderStats === 'function') renderStats(); }
  if (code === 'FR' || code === 'EN') {
    if (typeof showToast === 'function') showToast(sel.flag + ' ' + sel.name);
    return;
  }
  // Pour les autres langues, on s'appuie sur la traduction intégrée du navigateur
  // (gratuite, complète, dans toutes les langues). On guide le visiteur.
  showBrowserTranslateHint(sel);
}

// Affiche une aide expliquant comment activer la traduction du navigateur.
// Langues autres que le francais et l'anglais : la page reste en francais et le navigateur la traduit.
// Consignes en anglais : quelqu'un qui demande l'allemand ou le japonais lit plus souvent l'anglais que le francais.
function showBrowserTranslateHint(lang) {
  // détecte le navigateur pour donner la bonne instruction
  const ua = navigator.userAgent;
  let instruction;
  if (/Edg\//.test(ua)) {
    instruction = 'Click the translate icon 🌐 in the address bar, or right-click → “Translate”.';
  } else if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) {
    instruction = 'Right-click anywhere on the page → “Translate to ' + lang.name + '”, or click the 🌐 icon in the address bar.';
  } else if (/Firefox\//.test(ua)) {
    instruction = 'Firefox translates pages through the translate icon in the address bar.';
  } else if (/Safari\//.test(ua)) {
    instruction = 'Click the translate icon 🅰 in Safari’s address bar → “Translate to ' + lang.name + '”.';
  } else {
    instruction = 'Use your browser’s “Translate page” feature (usually a right-click, or an icon in the address bar).';
  }

  const overlay = document.getElementById('translate-hint-overlay');
  if (!overlay) return;
  document.getElementById('translate-hint-flag').textContent = lang.flag;
  document.getElementById('translate-hint-lang').textContent = lang.name;
  document.getElementById('translate-hint-text').textContent = instruction;
  overlay.style.display = 'flex';
}

function closeTranslateHint() {
  const o = document.getElementById('translate-hint-overlay');
  if (o) o.style.display = 'none';
}

// Ferme le menu si on clique ailleurs
document.addEventListener('click', function(e){
  const sel = document.getElementById('lang-select');
  const menu = document.getElementById('lang-menu');
  if (sel && menu && !sel.contains(e.target)) menu.classList.remove('open');
  const hsel = document.getElementById('help-select');
  const hmenu = document.getElementById('help-menu');
  if (hsel && hmenu && !hsel.contains(e.target)) hmenu.classList.remove('open');
});

/* ─── Menu d'aide ─── */

/* Aide : recherche dans les rubriques, accents ignores ; ouvre celles qui contiennent le mot. */
function _sansAccents(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function filtrerAide(q) {
  const m = _sansAccents(q).trim(), rubs = document.querySelectorAll((currentLang() === 'EN' ? '#aide-rubriques-en' : '#aide-rubriques') + ' .aide-rub');
  let n = 0;
  rubs.forEach(function(r){
    const ok = !m || _sansAccents(r.textContent).indexOf(m) >= 0;
    r.style.display = ok ? '' : 'none'; if (ok) n++;
    if (m) r.open = ok;
  });
  const vide = document.getElementById('aide-vide'); if (vide) vide.style.display = n ? 'none' : 'block';
  return n;
}
function toggleHelpMenu(ev) {
  if (ev) ev.stopPropagation();
  const menu = document.getElementById('help-menu');
  if (menu) menu.classList.toggle('open');
}
function openHelp(type) {
  const menu = document.getElementById('help-menu');
  if (menu) menu.classList.remove('open');
  const titles = { question:'Question', suggestion:'Suggestion', bug:'Bug', abuse:'Signalement' };
  const t = titles[type] || 'Aide';
  try { window.open('https://github.com/ocj94/Abalassembly/issues/new?title='+encodeURIComponent('['+t+'] '), '_blank'); } catch(e) {}
  if (typeof showToast === 'function') showToast('\ud83d\udc19 Ouverture de GitHub Issues \u2014 merci pour ton retour !');
}

/* ─── Bannière de langue ─── */
function dismissLangBanner() {
  const b = document.getElementById('lang-banner');
  if (b) b.style.display = 'none';
  try { localStorage.setItem('abalone_lang_banner_dismissed', '1'); } catch(e) {}
}
function maybeShowLangBanner() {
  try {
    if (localStorage.getItem('abalone_lang_banner_dismissed')) return;
  } catch(e) {}
  // Langue du navigateur vs langue choisie sur le site
  const cur = currentLang();
  const nav = (navigator.language || 'fr').slice(0,2).toUpperCase();
  if (nav === cur) return;  // déjà cohérent
  const navLang = LANGUAGES.find(function(l){ return l.code === nav; });
  if (!navLang) return;  // langue non supportée
  const banner = document.getElementById('lang-banner');
  const flag = document.getElementById('lang-banner-flag');
  const text = document.getElementById('lang-banner-text');
  const action = document.getElementById('lang-banner-action');
  if (!banner) return;
  flag.textContent = navLang.flag;
  // le message s'adresse a quelqu'un qui ne lit peut-etre pas la langue affichee : en francais pour un
  // navigateur francais, en anglais pour tous les autres
  text.textContent = nav === 'FR' ? 'Consulter Abalassembly en français ?' : 'View Abalassembly in ' + navLang.name + '?';
  action.textContent = nav === 'FR' ? 'Changer' : 'Switch';
  action.onclick = function(){ setLanguage(nav); dismissLangBanner(); };
  banner.style.display = 'flex';
}

function toggleSidebarExpand() {
  const sb = document.getElementById('sidebar');
  const isExpanded = sb.classList.contains('sidebar-expanded');
  sidebarState = isExpanded ? 'compact' : 'expanded';
  localStorage.setItem('abalone_sidebar', sidebarState);
  applySidebarState();
}

function toggleSidebar() {
  // Mobile: show/hide
  const sb = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const w = window.innerWidth;
  if (w < 600) {
    const isOpen = sb.classList.contains('sidebar-mobile-open');
    if (isOpen) {
      sb.classList.remove('sidebar-mobile-open', 'sidebar-expanded');
      sb.classList.add('sidebar-hidden');
      if (overlay) overlay.classList.remove('visible');
    } else {
      sb.className = 'sidebar sidebar-mobile-open sidebar-expanded';
      if (overlay) overlay.classList.add('visible');
    }
  } else {
    // Medium/large: toggle expand
    toggleSidebarExpand();
  }
}

function closeSidebarMobile() {
  const sb = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  sb.className = 'sidebar sidebar-hidden';
  if (overlay) overlay.classList.remove('visible');
}

/* ═══════════════════════════════════════════════════════════════
   GESTES DE BALAYAGE SUR TELEPHONE
   Balayer vers la droite ouvre le menu, vers la gauche le ferme.
   En mode droite-a-gauche (arabe, hebreu), le menu est a DROITE :
   les deux sens s'inversent.

   Le vrai risque n'est pas d'ouvrir le menu, c'est de l'ouvrir au mauvais
   moment -- en plein recadrage d'une photo, en faisant pivoter le plateau
   3D. Un balayage n'est donc reconnu que s'il part d'une zone qui ne gere
   pas deja ses propres glissements :
     - aucun <canvas> (plateau 3D, realite augmentee, calibration photo,
       puzzles : tous utilisent le doigt pour autre chose) ;
     - aucun element en touch-action:none ;
     - aucun champ de saisie (y compris les curseurs) ;
     - aucune zone qui defile horizontalement (tableaux larges...) ;
     - aucune boite de dialogue ;
     - aucun element marque data-no-swipe. CONVENTION : tout nouvel
       element deplacable au doigt doit porter cet attribut.

   Seuils : un balayage parcourt au moins SWIPE_DIST_MIN pixels, nettement
   plus a l'horizontale qu'a la verticale, en moins de SWIPE_DUREE_MAX ms.
   Un defilement vertical, un tap, un appui long pour selectionner du texte
   ne declenchent donc rien. Les ecouteurs sont passifs : le defilement de
   la page n'est jamais bloque.

   Uniquement sous 600 px de large, comme toggleSidebar() : au-dela, le
   menu est toujours visible et le geste n'aurait pas de sens.

   Limite : sur Android en navigation par gestes, un balayage parti du bord
   exact de l'ecran est capte par le systeme (retour arriere) avant d'arriver
   a la page. Il suffit de commencer le geste un peu plus loin du bord. */
const SWIPE_DIST_MIN = 60;
const SWIPE_RAPPORT = 1.5;
const SWIPE_DUREE_MAX = 600;

/* Decision pure, sans DOM : 'ouvrir', 'fermer' ou null. */
function swipeDecision(dx, dy, dt, menuOuvert, rtl) {
  if (dt > SWIPE_DUREE_MAX) return null;
  if (Math.abs(dx) < SWIPE_DIST_MIN) return null;
  if (Math.abs(dx) < SWIPE_RAPPORT * Math.abs(dy)) return null;
  const versOuverture = rtl ? dx < 0 : dx > 0;
  if (versOuverture && !menuOuvert) return 'ouvrir';
  if (!versOuverture && menuOuvert) return 'fermer';
  return null;
}

/* Vrai si le geste part d'une zone qui gere deja ses propres glissements. */
function swipeCibleExclue(el) {
  for (let n = el; n && n.tagName; n = n.parentElement) {
    const tag = String(n.tagName).toUpperCase();
    if (tag === 'CANVAS' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (n.isContentEditable) return true;
    if (typeof n.hasAttribute === 'function' &&
        (n.hasAttribute('data-no-swipe') || n.getAttribute('role') === 'dialog' ||
         n.getAttribute('aria-modal') === 'true')) return true;
    if (typeof getComputedStyle === 'function') {
      const s = getComputedStyle(n);
      if (s) {
        if (s.touchAction === 'none') return true;
        if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 1) return true;
      }
    }
    if (tag === 'BODY' || tag === 'HTML') break;
  }
  return false;
}

(function(){
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (!(('ontouchstart' in window) || (navigator.maxTouchPoints > 0))) return;
  let debut = null;
  document.addEventListener('touchstart', function(e){
    debut = null;
    if (!e.touches || e.touches.length !== 1) return;   // deux doigts = zoom, jamais un balayage
    if (window.innerWidth >= 600) return;
    if (swipeCibleExclue(e.target)) return;
    const t = e.touches[0];
    debut = { x: t.clientX, y: t.clientY, t: Date.now() };
  }, { passive: true });
  document.addEventListener('touchend', function(e){
    if (!debut || !e.changedTouches || !e.changedTouches.length) { debut = null; return; }
    const t = e.changedTouches[0];
    const sb = document.getElementById('sidebar');
    const d = swipeDecision(t.clientX - debut.x, t.clientY - debut.y, Date.now() - debut.t,
      !!(sb && sb.classList.contains('sidebar-mobile-open')),
      document.documentElement.getAttribute('dir') === 'rtl');
    debut = null;
    if (d === 'ouvrir') toggleSidebar();
    else if (d === 'fermer') closeSidebarMobile();
  }, { passive: true });
  document.addEventListener('touchcancel', function(){ debut = null; }, { passive: true });
})();

function sidebarNav(page, btn) {
  if (typeof page === 'string' && page === 'openings' && typeof opRenderRoot === 'function') { setTimeout(opRenderRoot, 30); setTimeout(opExploreReset, 30); }
  // Highlight
  document.querySelectorAll('.sidebar-item').forEach(function(b) { b.classList.remove('active'); });
  if (btn) btn.classList.add('active');
  // Navigate
  showPage(page);
  // Close mobile sidebar
  if (window.innerWidth < 600) closeSidebarMobile();
}

// Sync sidebar highlight with showPage
const _origShowPageSidebar = showPage;
showPage = function(name) {
  _origShowPageSidebar(name);
  document.querySelectorAll('.sidebar-item').forEach(function(b) { b.classList.remove('active'); });
  const sid = document.getElementById('sid-' + name);
  if (sid) sid.classList.add('active');
};

// Resize handler
window.addEventListener('resize', function() {
  if (sidebarState !== 'compact' && sidebarState !== 'expanded') {
    applySidebarState();
  } else {
    applySidebarState();
  }
});


/* ═══════════════════════════════════════════
   NAVIGATION — showPage + sync bottom nav
═══════════════════════════════════════════ */





// Sync bottom nav highlight with showPage
const _origShowPageRef = showPage;
function showPage(name) {
  if (name === 'settings' && typeof kidsMode !== 'undefined' && kidsMode) {
    showToast('🧒 Les réglages ne sont pas disponibles en mode Enfant');
    name = 'game';
  }
  document.querySelectorAll('.page').forEach(function(p){ p.classList.remove('active'); });
  document.querySelectorAll('.nav-links a').forEach(function(a){ a.classList.remove('active'); });
  const pg = document.getElementById('page-'+name);
  if (!pg) { console.warn('Page not found: page-'+name); return; }
  pg.classList.add('active');
  const navEl = document.getElementById('nav-'+name);
  if (navEl) navEl.classList.add('active');
  // Sync bottom nav
  const bnav = document.getElementById('bnav-'+name);
  if (bnav) bnav.classList.add('active');
  window.scrollTo(0,0);
  // Page-specific init
  const inits = {
    home:       function(){ renderEngageBar(); },
    setup:      function(){
      if (typeof setupRenderLayoutThumb === 'function' && typeof _setupCfg !== 'undefined') {
        const sel = document.getElementById('setup-layout-select');
        const opt = sel ? sel.options[sel.selectedIndex] : null;
        setupRenderLayoutThumb(_setupCfg.layout, opt ? (opt.getAttribute('title') || opt.textContent.trim()) : '');
      }
    },
    game:       function(){ if(!tournamentGame && typeof exitTournamentMode==='function') exitTournamentMode();
      // un puzzle s'ouvre sur ce plateau (defi du jour, probleme du mois) : pas de nouvelle partie
      if (typeof _puzzleOuverture !== 'undefined' && _puzzleOuverture) return;
      initGame();
      // Pluie de billes : uniquement quand une NOUVELLE partie demarre,
      // pas au retour sur une partie deja engagee.
      if (typeof playMarbleRainTransition === 'function'
          && (typeof MoveCount === 'undefined' || MoveCount.get() === 0)
          && !(typeof replayMode !== 'undefined' && replayMode)) { playMarbleRainTransition(); } setTimeout(function(){ if(typeof maybeAskHintsPreference==='function') maybeAskHintsPreference(); }, 400);
      setTimeout(function(){ if (typeof _a11yBuildOverlay === 'function') _a11yBuildOverlay(); }, 100); },
    leaderboard:function(){ renderLeaderboard(); },
    profile:    function(){ renderProfile(); renderStreak(); },
    camera:     function(){ setupDragDrop(); },
    variants:   function(){ renderVariants(); },
    biblio:     function(){ renderBiblio(); },
    // renderMuseum() n'existe pas encore : garde pour éviter un plantage de la
    // page (ReferenceError) et afficher un état vide honnête à la place.
    museum:     function(){
      if (typeof renderMuseum === 'function') renderMuseum();
      const g = document.getElementById('museum-grid');
      if (g && !g.innerHTML.trim()) g.innerHTML = '<div style="padding:24px;color:var(--muted);grid-column:1/-1">Contenu du musée en cours de préparation.</div>';
      // v3.23 : les filtres ne s'affichent que s'il y a des pieces a filtrer (avant : sept
      // boutons qui ne faisaient rien, au-dessus d'une page vide)
      const f = document.getElementById('museum-filter-btns');
      if (f) f.style.display = (g && g.querySelector('[data-cat]')) ? 'flex' : 'none';
    },
    tournament: function(){ renderTournament(); },
    trombi:     function(){ renderTrombi(); },
    settings:   function(){ if(typeof voixRendreReglages==='function') voixRendreReglages(); renderProfile(); if(typeof syncRadarToggle==='function') syncRadarToggle(); if(typeof syncDisplayToggles==='function') syncDisplayToggles(); if(typeof syncViewAVFXToggles==='function') syncViewAVFXToggles(); },
    stats:      function(){ renderStats(); },
    gym:        function(){ if (typeof renderGymCerveau === 'function') renderGymCerveau(); },
    formateurs: function(){ if (typeof renderFormateurs === 'function') renderFormateurs(); },
    historique: function(){ if (typeof renderHistoriquePage === 'function') renderHistoriquePage(); },
    corpusstats:function(){ if (typeof renderCorpusStatsPage === 'function') renderCorpusStatsPage(); },
    campagne:   function(){ if (typeof renderCampagnePage === 'function') renderCampagnePage(); },
    calendrier: function(){ if (typeof renderCalendrierPage === 'function') renderCalendrierPage(); },
    lecons:     function(){ if (typeof renderLeconsPage === 'function') renderLeconsPage(); },
    nouveautes: function(){ if (typeof renderNouveautesPage === 'function') renderNouveautesPage(); },
    chiffres:   function(){ if (typeof renderChiffresPage === 'function') renderChiffresPage(); },
    plateau:    function(){ if (typeof renderPlateauPage === 'function') renderPlateauPage(); },
    archi:      function(){ if (typeof renderArchiPage === 'function') renderArchiPage(); },
    compare:    function(){ renderCompare(); },
    friends:    function(){ renderFriends(); },
    editor:     function(){ if(Object.keys(editorBoard).length===0) loadEditorPreset('standard'); else drawEditorBoard(); setEditorTool('black'); },
    analysis:   function(){ if(analysisHistory.length===0) analysisFromStandard(); else drawAnalysisBoard(); },
    puzzles:    function(){
      // Certifie une seule fois (mise en cache localStorage) -- rapide (verification
      // directe, pas de recherche recursive), donc sans impact sensible au premier
      // affichage de la page.
      if (typeof isPuzzleCertified === 'function') {
        let hasCache = false;
        try { hasCache = Object.keys(JSON.parse(localStorage.getItem('abaPuzzleCertified')||'{}')).length > 0; } catch(e){}
        if (!hasCache && typeof certifyAllPuzzles === 'function') certifyAllPuzzles();
      }
      renderPuzzles();
      if (typeof renderMonthlyCard === 'function') renderMonthlyCard();
      if (typeof renderDailyCard === 'function') renderDailyCard();
      if (typeof renderSrsReviewCard === 'function') renderSrsReviewCard();
      setTimeout(function(){
        if(typeof buildPuzzleBoard==='function') buildPuzzleBoard(currentPuzzleIdx||0);
        if(typeof drawPuzzleBoardInteractive==='function') drawPuzzleBoardInteractive();
        if(typeof initPuzzleInteraction==='function') initPuzzleInteraction();
      }, 80);
    },
  };
  if (inits[name]) inits[name]();
}

/* ═══════════════════════════════════════════
   MOBILE TOP BAR SYNC
═══════════════════════════════════════════ */
function updateTopBar() {
  const u = currentUser;
  const streakEl = document.getElementById('top-streak');
  const avatarEl = document.getElementById('top-avatar');
  if (streakEl) streakEl.textContent = '🔥 ' + serieActuelle();
  if (avatarEl) {
    avatarEl.textContent = u ? (u.username||'?')[0].toUpperCase() : '?';
    avatarEl.style.background = u ? (u.color||'#2d5a3d') : '#2d5a3d';
  }
}

/* v3.23 : filtre du Musée. Chaque pièce de #museum-grid porte data-cat="luxe" (ou bois,
   voyage, couleur, special, pirate) ; « all » les montre toutes. Les boutons appelaient
   cette fonction depuis le début, mais elle n'existait pas. */
function filterMuseum(cat, btn) {
  document.querySelectorAll('#museum-filter-btns .filter-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
  document.querySelectorAll('#museum-grid [data-cat]').forEach(function (c) {
    const cats = String(c.getAttribute('data-cat')).split(/\s+/);
    c.style.display = (cat === 'all' || cats.indexOf(cat) >= 0) ? '' : 'none';
  });
}
