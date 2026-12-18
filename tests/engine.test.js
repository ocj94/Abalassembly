/* ═══════════════════════════════════════════════════════════════
   TESTS UNITAIRES DU MOTEUR

   Ce que ces tests couvrent, et pourquoi ceux-la :

   1. Geometrie      — le plateau hexagonal et son voisinage reciproque.
   2. Regles         — sumito legaux et illegaux, ejection. Le coeur du jeu.
   3. Camps          — monCamp()/estMonTour() pour les DEUX couleurs. C'est la
                       famille de bugs "noir = moi" : le code suppose parfois
                       que le joueur tient les noirs, ce qui casse tout pour un
                       joueur blanc. Plusieurs bugs reels de cette famille ont
                       ete trouves a la main faute de tests ; ceux-ci existent
                       pour que ca n'arrive plus en silence.
   4. Non-regression — le bug d'annulation en blanc (requestUndo comparait a
                       'black' en dur : un joueur blanc ne pouvait JAMAIS
                       annuler contre l'IA).
   5. Interfaces     — AbaTB et AbaSolve, figees d'apres l'objet charge.

   Executer : node --test "tests/*.test.js"
   ═══════════════════════════════════════════════════════════════ */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { chargerMoteur, poserCases } = require('./harness');

const ctx = chargerMoteur();

/* ─── 1. Geometrie ─── */

test('le plateau compte 61 cases', () => {
  let n = 0;
  for (let r = 0; r < 9; r++) n += ctx.ROWS[r];
  assert.strictEqual(n, 61);
});

test('les rangees suivent la forme hexagonale 5-6-7-8-9-8-7-6-5', () => {
  assert.deepStrictEqual(Array.from(ctx.ROWS), [5, 6, 7, 8, 9, 8, 7, 6, 5]);
});

test('le voisinage est reciproque : si A voit B, B voit A', () => {
  let verifies = 0;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < ctx.ROWS[r]; c++) {
      const ax = ctx.rcToAxial(r, c);
      for (const d of ctx.AX_DIRS) {
        const v = ctx.axialToRc(ax.q + d.q, ax.r + d.r);
        if (!v) continue;
        const vax = ctx.rcToAxial(v.r, v.c);
        const retour = ctx.axialToRc(vax.q - d.q, vax.r - d.r);
        assert.ok(retour && retour.r === r && retour.c === c,
          `voisinage non reciproque depuis ${r},${c}`);
        verifies++;
      }
    }
  }
  assert.ok(verifies > 250, 'trop peu de paires verifiees : ' + verifies);
});

/* ─── 2. Regles ─── */

test('un deplacement simple vers une case vide est legal', () => {
  poserCases(ctx, [[4, 4]], []);
  const coups = ctx.getAllMovesForColor('black');
  assert.ok(coups.length > 0, 'une bille isolee doit pouvoir bouger');
  const info = ctx.validateMove(coups[0].cells, coups[0].dir, 'black');
  assert.ok(info && info.valid);
});

test('sumito 2 contre 1 : legal', () => {
  poserCases(ctx, [[4, 2], [4, 3]], [[4, 4]]);
  const info = ctx.validateMove([{ r: 4, c: 2 }, { r: 4, c: 3 }], { q: 1, r: 0 }, 'black');
  assert.ok(info && info.valid, 'le sumito 2v1 doit etre accepte');
  assert.strictEqual(info.type, 'push');
});

test('sumito 1 contre 1 : illegal (pas de superiorite)', () => {
  poserCases(ctx, [[4, 3]], [[4, 4]]);
  const info = ctx.validateMove([{ r: 4, c: 3 }], { q: 1, r: 0 }, 'black');
  assert.ok(!info || !info.valid, 'pousser a egalite doit etre refuse');
});

test('sumito 2 contre 2 : illegal (pas de superiorite)', () => {
  poserCases(ctx, [[4, 1], [4, 2]], [[4, 3], [4, 4]]);
  const info = ctx.validateMove([{ r: 4, c: 1 }, { r: 4, c: 2 }], { q: 1, r: 0 }, 'black');
  assert.ok(!info || !info.valid, 'pousser 2 contre 2 doit etre refuse');
});

test('sumito 3 contre 2 : legal', () => {
  poserCases(ctx, [[4, 0], [4, 1], [4, 2]], [[4, 3], [4, 4]]);
  const info = ctx.validateMove(
    [{ r: 4, c: 0 }, { r: 4, c: 1 }, { r: 4, c: 2 }], { q: 1, r: 0 }, 'black');
  assert.ok(info && info.valid, 'le sumito 3v2 doit etre accepte');
});

test('un groupe de 4 billes ne peut pas se deplacer en ligne', () => {
  poserCases(ctx, [[4, 0], [4, 1], [4, 2], [4, 3]], []);
  const info = ctx.validateMove(
    [{ r: 4, c: 0 }, { r: 4, c: 1 }, { r: 4, c: 2 }, { r: 4, c: 3 }], { q: 1, r: 0 }, 'black');
  assert.ok(!info || !info.valid, 'un groupe de 4 doit etre refuse');
});

test('les 162 motifs de mat au bord sont tous des ejections valides', () => {
  // Engendres par geometrie (54 directions sortantes x 3 formes de sumito),
  // puis valides un a un par le moteur : aucun n'est ecrit a la main.
  const motifs = ctx.gymBuildMatPatterns();
  assert.strictEqual(motifs.length, 162, 'le generateur doit produire 162 motifs');
  for (const p of motifs) {
    poserCases(ctx, p.noirs.map(k => p.ligne[k]), p.blancs.map(k => p.ligne[k]));
    const cells = p.noirs.map(k => ({ r: p.ligne[k][0], c: p.ligne[k][1] }));
    const info = ctx.validateMove(cells, p.dir, 'black');
    assert.ok(info && info.valid && info.ejection,
      'motif de mat non reconnu comme ejection en ' + JSON.stringify(p.ligne[0]));
  }
});

test('une ejection incremente le bon compteur', () => {
  const p = ctx.gymBuildMatPatterns()[0];
  poserCases(ctx, p.noirs.map(k => p.ligne[k]), p.blancs.map(k => p.ligne[k]));
  const cells = p.noirs.map(k => ({ r: p.ligne[k][0], c: p.ligne[k][1] }));
  const info = ctx.validateMove(cells, p.dir, 'black');
  ctx.applyMove({ cells, dir: p.dir, info }, 'black');
  assert.strictEqual(ctx.CapturedByBlack.get(), 1, 'noir doit avoir capture 1 bille');
  assert.strictEqual(ctx.CapturedByWhite.get(), 0, 'blanc ne doit rien avoir capture');
});

/* ─── 3. Camps : la famille de bugs "noir = moi" ─── */

test('monCamp() suit HumanColor en mode IA, pour les deux couleurs', () => {
  ctx.GameMode.set('ai');
  ctx.HumanColor.set('black');
  assert.strictEqual(ctx.monCamp(), 'black');
  ctx.HumanColor.set('white');
  assert.strictEqual(ctx.monCamp(), 'white', 'un joueur blanc ne doit pas etre ramene aux noirs');
});

test('aiColor() est toujours l oppose du joueur', () => {
  ctx.GameMode.set('ai');
  ctx.HumanColor.set('black');
  assert.strictEqual(ctx.aiColor(), 'white');
  ctx.HumanColor.set('white');
  assert.strictEqual(ctx.aiColor(), 'black');
});

test('estMonTour() est correct pour un joueur NOIR', () => {
  ctx.GameMode.set('ai'); ctx.HumanColor.set('black');
  ctx.CurrentTurn.set('black');
  assert.strictEqual(ctx.estMonTour(), true);
  ctx.CurrentTurn.set('white');
  assert.strictEqual(ctx.estMonTour(), false);
});

test('estMonTour() est correct pour un joueur BLANC', () => {
  ctx.GameMode.set('ai'); ctx.HumanColor.set('white');
  ctx.CurrentTurn.set('white');
  assert.strictEqual(ctx.estMonTour(), true, 'le joueur blanc doit reconnaitre son tour');
  ctx.CurrentTurn.set('black');
  assert.strictEqual(ctx.estMonTour(), false);
});

/* ─── 4. Non-regression : bug d'annulation en blanc ─── */

test('NON-REGRESSION : un joueur BLANC peut demander une annulation', () => {
  // Bug reel : requestUndo() testait `requester !== 'black'` en dur. Un humain
  // tenant les blancs recevait "Seul vous pouvez demander une annulation"
  // alors qu'il EST le joueur -- la fonction lui etait inaccessible.
  const messages = [];
  ctx.showToast = m => messages.push(String(m));
  ctx.confirm = () => true;
  ctx.drawBoard = () => {}; ctx.updateStatus = () => {};
  ctx.tournamentGame = null; ctx.tournamentActiveRules = null;

  function demander(humain, trait) {
    messages.length = 0;
    ctx.GameMode.set('ai');
    ctx.HumanColor.set(humain);
    ctx.CurrentTurn.set(trait);
    ctx.GameOver.set(false);
    ctx.undoStack = [{ board: {}, capturedByBlack: 0, capturedByWhite: 0,
                       moveCount: 1, currentTurn: trait, player: trait }];
    ctx.requestUndo();
    return messages.join(' | ');
  }

  // l'humain vient de jouer : c'est a l'adversaire, il peut donc demander
  const blanc = demander('white', 'black');
  assert.ok(!/Seul vous pouvez/.test(blanc),
    'le joueur blanc ne doit pas etre refuse : ' + blanc);

  const noir = demander('black', 'white');
  assert.ok(!/Seul vous pouvez/.test(noir),
    'le joueur noir ne doit pas regresser : ' + noir);
});

/* ─── 5. Interfaces publiques ─── */

test('la tablebase expose bien son interface publique', () => {
  // Interface REELLE, relevee dans l'objet charge et non supposee :
  //   probe(...)    fonction  — le point d'entree de consultation
  //   loadFrom(...) fonction  — decodage des tables embarquees
  //   ready         BOOLEEN   — un drapeau, pas une fonction
  //   _internals    objet     — expose pour les outils, pas pour le jeu
  // Deux premieres versions de ce test se sont trompees (un .lookup()
  // inexistant, puis ready() traite comme une fonction). D'ou ce rappel :
  // verifier l'objet, pas sa reputation.
  assert.ok(ctx.AbaTB, 'AbaTB doit exister');
  assert.strictEqual(typeof ctx.AbaTB.probe, 'function', 'probe() est le point d entree');
  assert.strictEqual(typeof ctx.AbaTB.loadFrom, 'function');
  assert.strictEqual(typeof ctx.AbaTB.ready, 'boolean', 'ready est un drapeau, pas une fonction');
  assert.ok(ctx.AbaTB._internals && typeof ctx.AbaTB._internals === 'object');
});

test('le solveur de preuves expose son interface complete', () => {
  // Piege de methode, vecu : chercher /AbaSolve\.[a-z]+/ dans index.html ne
  // donne QUE les points d'appel. threat() y est absent — non parce qu'il
  // n'existe pas, mais parce que rien ne l'appelle encore. Conclure de cette
  // absence qu'il n'existe pas est faux. Lire l'objet charge.
  assert.ok(ctx.AbaSolve, 'AbaSolve doit exister');
  for (const nom of ['win', 'gain', 'threat', 'describe', 'ready']) {
    assert.strictEqual(typeof ctx.AbaSolve[nom], 'function',
      'AbaSolve.' + nom + ' doit etre une fonction');
  }
});

/* ─── 6. Integrite des dispositions ─── */

test('les dispositions de depart ont toutes le meme nombre de billes par camp', () => {
  const cles = Object.keys(ctx.LAYOUTS);
  assert.ok(cles.length >= 20, 'au moins 20 dispositions attendues, trouve ' + cles.length);
  for (const k of cles) {
    const L = ctx.LAYOUTS[k];
    // v2.94 : une seule exception, nommee -- The Arrow, 14 noires contre 13 blanches dans ses DEUX sources
    // (releve gym-abalone et image « Abalone arrow » de Wikipedia, identiques case par case)
    if (k === 'the_arrow') { assert.strictEqual(L.black.length, 14); assert.strictEqual(L.white.length, 13); continue; }
    assert.strictEqual(L.black.length, L.white.length,
      'disposition desequilibree : ' + k + ' (' + L.black.length + ' vs ' + L.white.length + ')');
  }
});

test('aucune disposition ne place deux billes sur la meme case', () => {
  for (const k of Object.keys(ctx.LAYOUTS)) {
    const vues = new Set();
    for (const p of ctx.LAYOUTS[k].black.concat(ctx.LAYOUTS[k].white)) {
      const cle = p[0] + ',' + p[1];
      assert.ok(!vues.has(cle), 'case dupliquee dans ' + k + ' : ' + cle);
      vues.add(cle);
    }
  }
});

/* ─── 7. Non-regression : selection pendant le tour de l'IA ─── */

test('NON-REGRESSION : on ne peut pas selectionner les billes adverses pendant que l IA reflechit', () => {
  // Bug reel signale en partie : pendant le calcul de l'IA, le joueur pouvait
  // selectionner ET deplacer les billes ADVERSES. handleClick comparait la
  // case au camp AU TRAIT (`piece === CurrentTurn.get()`), or pendant le tour
  // de l'IA ce camp est le sien. La garde existait sur le clic canevas et le
  // glisser-deposer, mais pas sur les autres entrees (clavier/ARIA, vue 1D,
  // plateau du commentateur) : elle est desormais dans handleClick lui-meme.
  ctx.drawBoard = () => {}; ctx.updateStatus = () => {}; ctx.showToast = () => {};
  ctx.soundSelect = () => {};
  const poser = () => { poserCases(ctx, [[6,2],[6,3]], [[2,2],[2,3]]); ctx.selected = []; };

  poser();
  ctx.GameMode.set('ai'); ctx.HumanColor.set('black'); ctx.CurrentTurn.set('white');
  ctx.handleClick(2, 2);
  assert.strictEqual(ctx.selected.length, 0, 'aucune bille adverse selectionnable pendant le tour de l IA');

  poser();
  ctx.CurrentTurn.set('black');
  ctx.handleClick(6, 2);
  assert.strictEqual(ctx.selected.length, 1, 'le joueur doit pouvoir selectionner les siennes a son tour');
});

test('NON-REGRESSION : la garde vaut aussi pour un joueur BLANC', () => {
  ctx.drawBoard = () => {}; ctx.updateStatus = () => {}; ctx.soundSelect = () => {};
  poserCases(ctx, [[6,2],[6,3]], [[2,2],[2,3]]); ctx.selected = [];
  ctx.GameMode.set('ai'); ctx.HumanColor.set('white'); ctx.CurrentTurn.set('black');
  ctx.handleClick(6, 2);
  assert.strictEqual(ctx.selected.length, 0, 'pas de selection pendant le tour de l IA');
  ctx.CurrentTurn.set('white');
  ctx.handleClick(2, 2);
  assert.strictEqual(ctx.selected.length, 1, 'le joueur blanc selectionne bien les siennes');
});

test('le mode 2 joueurs sur le meme ecran n est PAS bloque par la garde', () => {
  // La garde ne s'applique qu'au mode IA : a deux sur un ecran, les deux
  // camps jouent a tour de role et doivent rester selectionnables.
  ctx.drawBoard = () => {}; ctx.updateStatus = () => {}; ctx.soundSelect = () => {};
  poserCases(ctx, [[6,2],[6,3]], [[2,2],[2,3]]); ctx.selected = [];
  ctx.GameMode.set('local');
  ctx.CurrentTurn.set('black');
  ctx.handleClick(6, 2);
  assert.strictEqual(ctx.selected.length, 1, 'noir joue');
  ctx.selected = [];
  ctx.CurrentTurn.set('white');
  ctx.handleClick(2, 2);
  assert.strictEqual(ctx.selected.length, 1, 'blanc joue aussi');
});

/* ─── 8. Notifications locales ─── */

test('les preferences de notification persistent vraiment', () => {
  // Avant : les trois interrupteurs ne sauvegardaient RIEN -- le bouton
  // "Enregistrer" se contentait d'afficher un message de confirmation.
  ctx.showToast = () => {};
  ctx.localStorage.removeItem('aba_notif_prefs');
  assert.strictEqual(ctx.notifPrefsCharger().monTour, true, 'actif par defaut');
  ctx.notifPrefsEnregistrer({ monTour: false, finPartie: true });
  const r = ctx.notifPrefsCharger();
  assert.strictEqual(r.monTour, false, 'le choix doit survivre a la relecture');
  assert.strictEqual(r.finPartie, true);
});

test('aucune notification si l onglet est au premier plan', () => {
  // Prevenir quelqu'un qui regarde deja l'ecran serait du bruit pur.
  ctx.showToast = () => {};
  ctx.notifPrefsEnregistrer({ monTour: true, finPartie: true });
  const envoyees = [];
  ctx.Notification = function (t, o) { envoyees.push({ t, o }); };
  ctx.Notification.permission = 'granted';
  ctx.document.hidden = false;
  assert.strictEqual(ctx.notifierSiAbsent('monTour', 'T', 'C'), false);
  assert.strictEqual(envoyees.length, 0);
  ctx.document.hidden = true;
  assert.strictEqual(ctx.notifierSiAbsent('monTour', 'T', 'C'), true);
  assert.strictEqual(envoyees.length, 1, 'mais bien envoyee en arriere-plan');
});

test('rien sans permission, rien si la preference est coupee', () => {
  ctx.showToast = () => {};
  const envoyees = [];
  ctx.Notification = function (t, o) { envoyees.push({ t, o }); };
  ctx.document.hidden = true;

  ctx.Notification.permission = 'denied';
  ctx.notifPrefsEnregistrer({ monTour: true, finPartie: true });
  assert.strictEqual(ctx.notifierSiAbsent('monTour', 'T', 'C'), false, 'permission refusee');

  ctx.Notification.permission = 'granted';
  ctx.notifPrefsEnregistrer({ monTour: false, finPartie: true });
  assert.strictEqual(ctx.notifierSiAbsent('monTour', 'T', 'C'), false, 'preference coupee');
  assert.strictEqual(ctx.notifierSiAbsent('finPartie', 'T', 'C'), true, 'l autre reste active');
});

test('aucune exception sur un navigateur sans API Notification', () => {
  ctx.showToast = () => {};
  ctx.notifPrefsEnregistrer({ monTour: true, finPartie: true });
  ctx.Notification = undefined;
  assert.doesNotThrow(() => ctx.notifierSiAbsent('monTour', 'T', 'C'));
  assert.strictEqual(ctx.notifierSiAbsent('monTour', 'T', 'C'), false);
});

test("NON-REGRESSION : l evenement public s appelle bien 'gameOver'", () => {
  // L'encapsulation de gameOver avait remplace le nom DANS le litteral :
  // _emitAbaEvent('GameOver.get()', ...) au lieu de 'gameOver'. L'evenement
  // public documente etait donc emis sous un nom errone.
  const src = ctx.triggerWin.toString();
  assert.ok(src.indexOf("_emitAbaEvent('gameOver'") !== -1, 'nom d evenement abime');
  assert.ok(src.indexOf("GameOver.get()'") === -1, 'aucun accesseur ne doit trainer dans un litteral');
});

/* ─── 10. Detection de plateau par photo : separation plateau/bille ─── */

test("NON-REGRESSION : bille isolee vue sur plateau gris (l'Abalone standard)", () => {
  // L'ancienne version separait plateau et bille par la CHALEUR de teinte
  // (r-b), qui suppose un plateau chaud comme le bois. Simule sur du
  // plastique gris -- le plateau Abalone standard -- la bille reelle etait
  // manquee a quasiment chaque photo (0 a 2/20 essais dans la simulation
  // qui a motive ce correctif).
  let seed = 54321;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const bruit = (v, a) => Math.max(0, Math.min(255, v + (rnd()*2-1)*a));
  const GRIS = { r:125, g:125, b:130 }, NOIR = { r:30, g:30, b:32 }, BLANC = { r:230, g:228, b:220 };
  function genere(billes) {
    const s = [];
    for (let k = 0; k < 61; k++) {
      const vrai = billes[k] || 'empty';
      const base = vrai === 'black' ? NOIR : vrai === 'white' ? BLANC : GRIS;
      const r = bruit(base.r,12), g = bruit(base.g,12), b = bruit(base.b,12);
      s.push({ key:'k'+k, r, g, b, lum:0.299*r+0.587*g+0.114*b, vrai });
    }
    return s;
  }
  function parfait(billes, essais) {
    let ok = 0;
    for (let t = 0; t < essais; t++) {
      const s = genere(billes);
      const lab = ctx.detClassify(s);
      if (s.every(x => lab[x.key] === x.vrai)) ok++;
    }
    return ok;
  }
  assert.strictEqual(parfait({ 30:'black' }, 30), 30, 'bille isolee, 30 essais');
  assert.strictEqual(parfait({ 10:'black',11:'black',40:'white',41:'white' }, 30), 30,
    'noir ET blanc ensemble : un seuil unique engloutissait le groupe le moins contraste');
  const depart = {}; for (let i=0;i<14;i++) depart[i]='black'; for (let i=47;i<61;i++) depart[i]='white';
  assert.strictEqual(parfait(depart, 30), 30, 'position de depart complete, 14v14');
  assert.strictEqual(parfait({}, 30), 30, 'plateau vide : aucune bille fantome');
});

/* ─── 11. Balayage du menu sur telephone ─── */

test('balayage : ouverture, fermeture, et rien dans le mauvais sens', () => {
  const D = ctx.swipeDecision;
  assert.strictEqual(D(120, 10, 250, false, false), 'ouvrir');
  assert.strictEqual(D(-120, 10, 250, true, false), 'fermer');
  assert.strictEqual(D(120, 0, 250, true, false), null, 'menu deja ouvert');
  assert.strictEqual(D(-120, 0, 250, false, false), null, 'menu deja ferme');
});

test('balayage : un tap, un defilement vertical ou un glisse lent ne declenchent rien', () => {
  const D = ctx.swipeDecision;
  assert.strictEqual(D(40, 0, 150, false, false), null, 'trop court');
  assert.strictEqual(D(70, 200, 300, false, false), null, 'defilement vertical');
  assert.strictEqual(D(150, 0, 900, false, false), null, 'trop lent (selection de texte)');
});

test('balayage : en droite-a-gauche le menu est a droite, les sens s inversent', () => {
  const D = ctx.swipeDecision;
  assert.strictEqual(D(-120, 0, 250, false, true), 'ouvrir');
  assert.strictEqual(D(120, 0, 250, true, true), 'fermer');
});

test('balayage : jamais depuis une zone qui gere deja ses propres glissements', () => {
  // Le vrai risque : ouvrir le menu en plein recadrage photo ou en faisant
  // pivoter le plateau 3D. Elements factices, style calcule simule.
  const el = (tag, o = {}) => {
    const a = o.attrs || {};
    return { tagName: tag, parentElement: o.parent || null, scrollWidth: o.sw || 100,
      clientWidth: o.cw || 100, _style: o.style || {},
      hasAttribute: n => n in a, getAttribute: n => (n in a ? a[n] : null) };
  };
  ctx.getComputedStyle = n => n._style || {};
  const E = ctx.swipeCibleExclue, body = el('BODY');
  assert.strictEqual(E(el('DIV', { parent: body })), false, 'zone ordinaire autorisee');
  assert.strictEqual(E(el('CANVAS', { parent: body })), true, 'canvas (3D, AR, puzzles)');
  assert.strictEqual(E(el('INPUT', { parent: body })), true, 'champ de saisie');
  const cadre = el('DIV', { parent: body, attrs: { 'data-no-swipe': '' } });
  assert.strictEqual(E(el('DIV', { parent: cadre })), true, 'cadre de recadrage et sa poignee');
  assert.strictEqual(E(el('DIV', { parent: el('DIV', { parent: body, style: { touchAction: 'none' } }) })), true, 'touch-action:none');
  assert.strictEqual(E(el('TD', { parent: el('DIV', { parent: body, style: { overflowX: 'auto' }, sw: 900, cw: 360 }) })), true, 'defilement horizontal');
});

/* ─── 12. Import d'un tournoi dans l'historique : ton cote, et tes statistiques ─── */

// Trois parties reelles du Yearly Abalone Arena (PlayStrategy, 18/09/2026),
// converties et verifiees coup par coup : ocj94 en blanc, ocj94 en noir, et
// une partie entre deux autres joueurs.
const ECHANTILLON_TOURNOI = "# 2026-09-18 \u00b7 Belgian Daisy \u00b7 Blanc gagne (6 \u00e9jections) \u00b7 PST-Greedy-Tom vs ocj94\n1. i9h8 i5h5 2. i8h7 h5g5 3. h9h8 h4g4 4. f6g6 g4f4 5. i6h6 f4e4 6. f6f7 f5f6 7. h8h7 h4g4 8. h6g6 g4g5f4 9. g8f8 d4e5c4 10. b3c3 f5e5 11. a1b1 a4b4 12. a2b2 b4c5 13. g6h7g5 d6d5 14. d2c2 f4e4f3 15. h6g6 f3e3 16. c1d1 e6e5 17. e1f2 d3e3 18. h5h6 d5e5 19. a2b3 c3d4 20. c4b4 b6c6 21. g7h8h7 d5d4 22. b1c2c1 a5b5 23. d2e2 c6d6 24. f7e7 d6e6 25. h6g5 e4f5 26. i8h8 d5e5 27. b3b4 b6c6 28. b4a4 c5c6d5 29. c1d1 f5g5 30. i5h4 f6g6 31. a4b4 g6h6 32. h4g4 d3e4 33. d1e2c1 d5c4 34. e1f2d1 c4d4 35. g4g3 g5f4 36. c1c2 e3f3 37. h4i5 e5e4 38. c2c3 f4e3 39. d1e2e1 e4e3 40. e1d1 h7h6 41. b2c2 c1d2 42. c2c3 d2e2 43. h8i9 f2g3\n\n# 2026-09-18 \u00b7 Belgian Daisy \u00b7 Noir gagne (6 \u00e9jections) \u00b7 ocj94 vs SOLFAREMI\n1. a1b2 a5b5 2. a2b3 b5c5 3. b2c3 c5d5 4. i8h7 b6c6 5. g8g7 g3g4f3 6. c4d4 d5d6e6 7. d4e4 h5g4 8. c3b3d4 e7e6 9. b1c2 g4g3 10. c4c3 f3e2 11. d4d3 e2f2 12. d3d2 e6e5 13. c2d2 g3i5f3 14. g7g6 g3f3 15. h9h8 f6e5 16. h8h7 e5d4 17. h7h6 a4b4 18. f2g3 e4e3 19. e1f2 f3e2 20. g3f3 e2e3 21. f2e2 d1c1 22. b2c2 c6c5 23. i9i8 c1b1 24. i8h7 b1b2 25. d2c2 a2b3 26. g6h6 c5c4 27. c1d1 b4b3 28. b1c1 c3c2 29. h6g5 c1c2 30. e2e3 b3c3 31. h4h5 c4c3 32. h7g6 b2b1 33. g4f4 e5d5 34. h5g5 d5c4 35. f3f4 c4b3 36. d1e2 a2b3a1 37. g5f5 a1b1 38. h6g6 c3b2 39. g3f3 e3d3 40. e2e3 d1d2 41. f4e4 a1b1 42. i6h6 c4b3 43. h6g5 b3a2 44. g5f4 a2b3 45. e6d5 b3c3 46. e5e4 b2c3 47. g3f3 b1c2a1 48. f3e3 b3a3b4 49. g6g5 d2e2 50. e5e4 e1f2 51. f4g5f3 g3h4 52. f3e2\n\n# 2026-09-18 \u00b7 Belgian Daisy \u00b7 Noir gagne (6 \u00e9jections) \u00b7 SOLFAREMI vs PST-Greedy-Tom\n1. a1b2 i5h5 2. a2b3 i6h6 3. c2c3 a5b5 4. b1c2 h6g5 5. g7g8f6 h4g4 6. f6f7e5 e4f5 7. i8h8 f4g5 8. h9g8 c5c7d6 9. b3c3 g4g5 10. c4d4 h6h7 11. g8h9f8 g7h8 12. f8f7 g5f5g4 13. g9f8 i9i8 14. f8f7 h8h7 15. f7f6 f3g4f2 16. d5e5 b4b5c5 17. c3d3 d8d7 18. b2c2 f2e1 19. g5f5 d6c5 20. d3d4 b4c5 21. f5e5 a5b6 22. c2d3 b6c7 23. f4e4 b5b6 24. e3d3 c7d7 25. c3c4 c7b6 26. e4e5 a4a3 27. e5d5 h7i8g7 28. d5c5 a3a2 29. a5b5 e8e9 30. f7e7 e1e2 31. c4c5 g3f2 32. b5c6 f2e2f3 33. e7e8 f3f4 34. e9e8 h6g6g5 35. d3d4e4 g7g6 36. d2d3 e3f4 37. d3d4 f4g4 38. c7d7 h8h7 39. f7f6 h5h4 40. d5e5 h5g4 41. d7e7 f3f4e2 42. f7f6 g4g3 43. e6e5 e1e2d1 44. d4e4 h4h5 45. e5f5 a2b2 46. e3f4 i7h7i8 47. f5g5 g3f2 48. i5h5 g6g7 49. h6g5 d1d2c1 50. f6f5 f2e1 51. h5g4 c1d2 52. g5f4 c1c2 53. e4e3 g7h8g6 54. g4f4 c2c3 55. f3e3 b2b3 56. e7d7 c4b4 57. c6c5 c3b2 58. f4e4 b2a2 59. e3d3 a2b3 60. e1e2 b3c4 61. e2e3 g6h6 62. d7e7 d8d7 63. e6e8f6 h6g6 64. e3e4 g6i8g7 65. f6e6 h8i9h7 66. f8f7 c6b5 67. d6c5 a3a4 68. f6e6 d7c6 69. f7f6 c6d7 70. f6e6 b6a5 71. d3c3 d5c4 72. a2a3 d7e8 73. f5e5 g7g6 74. e5d5";

function _importerEchantillon(pseudo) {
  const els = {};
  const faux = () => ({ value: '', style: {}, textContent: '', innerHTML: '',
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    appendChild(){}, remove(){}, querySelectorAll(){ return []; } });
  const origine = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] || (els[id] = faux()));
  els['bulk-history-text'] = Object.assign(faux(), { value: ECHANTILLON_TOURNOI });
  els['bulk-history-pseudo'] = Object.assign(faux(), { value: pseudo });
  ctx._renderHistoryList = () => {};
  ctx.localStorage.setItem('abaGameHistory', '[]');
  ctx._doBulkHistoryImport();
  ctx.document.getElementById = origine;
  return ctx.getGameHistory();
}

test('import avec pseudo : tes parties de TON cote, meme quand tu jouais blanc', () => {
  // Avant : humanColor 'black' code en dur -- une victoire en blanc etait
  // enregistree comme une defaite en noir.
  const h = _importerEchantillon('ocj94');
  const miennes = h.filter(e => !e.spectateur);
  assert.strictEqual(miennes.length, 2);
  assert.ok(miennes.some(e => e.humanColor === 'white'), 'la partie jouee en blanc');
  assert.ok(miennes.some(e => e.humanColor === 'black'), 'la partie jouee en noir');
  assert.ok(miennes.every(e => e.winner === e.humanColor), 'deux victoires, de ton point de vue');
});

test("import avec pseudo : la partie d'autres joueurs est consultee, hors statistiques", () => {
  const h = _importerEchantillon('ocj94');
  assert.strictEqual(h.filter(e => e.spectateur).length, 1);
  assert.strictEqual(ctx.getMesParties().length, 2);
  const s = ctx.computeColorStats();
  assert.strictEqual(s.black.games + s.white.games, 2, 'les stats ne comptent que tes parties');
});

test('import sans pseudo : comportement historique conserve', () => {
  const h = _importerEchantillon('');
  assert.strictEqual(h.filter(e => e.spectateur).length, 0);
  assert.strictEqual(h.length, 3);
});

/* ─── 13. Import PlayStrategy : conversion de notation verifiee ─── */

// Deux parties REELLES du Yearly Abalone Arena, en notation PlayStrategy brute.
const PS_BRUTES = ["a1d4 i5f5 a2c4 i6g6 c2c7 a5d5 b1c2 h6f4 g8f6 h4e4 f7e5 e4i8 i8g8 f4h6 h9f7 c5d8 b3d3 g4g7 c4e4 h6h9 h9f8 g7i9 f8f6 f5g4 g9f8 i9i8 f8f5 h8h6 f7f3 g4f2 d5g5 b4c6 c3e3 d8d5 b2d2 f2e1 g5b5 d6b4 d3d6 b4e7 f5a5 a5c7 c2d3 b6d8 f4c4 b5b6 e3c3 c7f7 c3c7 c7a5 e4e8 a4a3 e5b5 i8g7 d5a5 a3a2 a5d5 e8e9 f7c7 e1e2 c4c7 g3f2 b5e8 f2e3 e7e9 f3f4 e9e7 h6f5 d3e5 g7g6 d2d3 e3h6 d3d4 f4g4 c7f7 h8h7 f7f4 h5h4 d5h5 h5f3 d7f7 f4e2 f7f4 g4g3 e6e1 e1d2 d4g4 h4h5 e5i5 a2b2 e3i7 i7h8 f5i5 g3f2 i5f5 g6g7 h6e3 d1c2 f6f3 f2e1 h5e2 c1d2 g5c1 c1c3 e4e1 h8g6 g4e4 c2c4 f3d3 b2b3 e7d7 c4b4 c6c4 c3b2 f4d4 b2a2 e3c3 a2d5 e1e3 b3e6 e2e5 g6h6 d7e7 d8d7 e8f6 h6g6 e3e6 g6i9 f6c6 i9h7 f8f6 c6b5 d6a3 a3a4 f6d6 d7c6 f7f6 c6d7 f6c6 b6a5 d3b3 d5a2 a2a3 d7e8 f5d5 g7g6 e5a5", "i9f6 i5f5 i8g6 h4f4 a1c1 a4c4 a2d5 f4e5 h9h4 h4f4 g8g3 g3f3 h8h4 g4d4 f6i6 h4g4 c2c7 b6d6 c3c7 c7d7 b1b6 f4a4 b2b6 e4a4 c5a5 d6c5 b5e8 e5b5 g7g3 g3e3 c6f9 f9f8 b3b2 d4a4 e8d6 f8f7 h6f4 f3d3 d6d7 e3d4 f4f5 f7e6 d7e8 d5a5 e8e5 a5d5 i6h6 c4f7 e7g8 a4c4 b2b1 b6b3 b1d1 e5c3 h6f6 b5e5 h7h6 c3g7 g8h7 b4d6 f8g9 c4f7 h6f4 d6e7 h7h6 e7f8 g4f3 b3c4 g9h9 c4b4 h9h7 b4d6 g6g4 d6g6 h7h4 d4d3 h6e3 g6d6 f5f2 d3f5 h8h7 d5i5 e3h6 h6g6 h7i7 c5d5 i7i6 g6d3 g5g3 d6d4 i5i7 f7c4 d1e2 e6e3 i6g5 d5d2 c1b1 d2c2 b1a1 c4c3 g5d2 d2d5 h4c4 f5c5 f2f5 f6e6 i7g6 d3b3 f5d3 b3b4 h7f6 c2b2 a1b1 c3b3 b1c2 b2c3 c2d2 c3h8 g7g8 f8e7 g3g5 b4d6 d3f5 c5h5 d2f2 c4f7 g8i9 d4g7 g5d2 d6g6 d2d3 d5g8 h9i8 e5i9 i8i7 e6h6 e3g5 e7h7 h5e5 g8g3 g3e3 g5i7 g4g5 i7i8 f2g4 f7g8 f4f7 h6e6 e6d6 f6i9 e3c3 e5f6 g3f4 b3c4 c3d4 c4d5 g5e3 d5e5 f3f8 f8g9 d6c5 e5e6 e2e5 e6h9 e3e6 g6h6 e6g6 g9g5 f6c3 h6f6 g5d5 i8f8 f5c2 f8f5 c5g5 i9i8 c2c4 i8f8 c4c5 f8f3 c5h5 h5h6 d5h5 h5i6 d3i8 i8i9 e4g4 i9g9 f3f8 h7e7 f4i7 i7h7 f6i6 h7i8 h6f6 i8i9 i6h5 h9f9 f6c4 f9f6 c4h9 h9f9 c3c4 g8i8 f5h7 i8i7 h5h6 h8g8 g5i7"];

function _rejouerJetons(seq) {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser',
   'resetGutterPositions','closePSImportModal','showPage'].forEach(n => { ctx[n] = () => {}; });
  const b = {};
  ctx.LAYOUTS.belgian.black.forEach(p => { b[p[0]+','+p[1]] = 'black'; });
  ctx.LAYOUTS.belgian.white.forEach(p => { b[p[0]+','+p[1]] = 'white'; });
  ctx.board = b; ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0); ctx.GameOver.set(false);
  ctx._replaySeqToSnapshots(seq, 'test');
  return ctx.boardSnapshots.length;
}

test("NON-REGRESSION : la notation PlayStrategy brute ne se rejoue PAS telle quelle", () => {
  // L'ancien import stockait les coups PlayStrategy tels quels, en croyant la
  // notation identique. Mesure : 3 demi-coups rejoues sur 7 705. Ce test fige
  // le constat, pour que personne ne "simplifie" la conversion.
  const n = PS_BRUTES[0].split(' ').length;
  assert.ok(_rejouerJetons(PS_BRUTES[0]) < n, 'la chaine brute doit echouer');
});

test('conversion PlayStrategy : parties reelles converties et rejouees en entier', () => {
  for (const brute of PS_BRUTES) {
    const conv = ctx.psConvertirSequence(brute);
    assert.strictEqual(conv.complet, true);
    assert.strictEqual(_rejouerJetons(conv.jetons.join(' ')), brute.split(' ').length);
  }
});

test('conversion PlayStrategy : coup impossible = arret net, jamais une suite fausse', () => {
  const coups = PS_BRUTES[1].split(' ').slice(0, 20);
  coups[10] = 'a9a8';   // a9 n'existe pas
  const conv = ctx.psConvertirSequence(coups.join(' '));
  assert.strictEqual(conv.complet, false);
  assert.strictEqual(conv.jetons.length, 10);
});

test('conversion PlayStrategy : la partie en cours reste intacte', () => {
  ctx.board = { '6,2': 'black', '2,2': 'white' };
  ctx.CapturedByBlack.set(3); ctx.CapturedByWhite.set(1);
  const ref = JSON.stringify(ctx.board);
  ctx.psConvertirSequence(PS_BRUTES[0]);
  assert.strictEqual(JSON.stringify(ctx.board), ref);
  assert.strictEqual(ctx.CapturedByBlack.get(), 3);
});

test('tournoi embarque : les 93 parties, dont 90 rejouables jusqu au dernier coup', () => {
  // 3 parties ont ete abandonnees avant le premier coup : coups vides, rien a
  // rejouer (0 == 0 ci-dessous), mais elles comptent dans le corpus.
  const banque = ctx.PS_TOURNOI_YEARLY_2026;
  assert.strictEqual(banque.length, 93);
  assert.strictEqual(banque.filter(e => ctx._migsMoveCount(e[5]) > 0).length, 90);
  for (const e of banque) assert.strictEqual(_rejouerJetons(e[5]), ctx._migsMoveCount(e[5]), e[0]);
});

/* ─── 14. Suivi en direct d'une partie PlayStrategy : decodeur de FEN ─── */

test('FEN de depart PlayStrategy = exactement le Belgian Daisy Abalassembly', () => {
  const FEN = "ss1SS/sssSSS/1ss1SS1/8/9/8/1SS1ss1/SSSsss/SS1ss b";
  const pos = ctx._psDecoderFen(FEN);
  assert.ok(pos, 'decodage reussi');
  assert.strictEqual(pos.trait, 'black');
  const sig = b => Object.keys(b).filter(k => b[k]).sort().map(k => k + b[k]).join('|');
  const bel = {};
  ctx.LAYOUTS.belgian.black.forEach(p2 => bel[p2[0]+','+p2[1]] = 'black');
  ctx.LAYOUTS.belgian.white.forEach(p2 => bel[p2[0]+','+p2[1]] = 'white');
  assert.strictEqual(sig(pos.board), sig(bel));
});

test('FEN : trait blanc correctement lu', () => {
  assert.strictEqual(ctx._psDecoderFen("ss1SS/sssSSS/1ss1SS1/8/9/8/1SS1ss1/SSSsss/SS1ss w").trait, 'white');
});

test('FEN : rejette un decompte de cases incorrect plutot que de planter', () => {
  assert.strictEqual(ctx._psDecoderFen("ss1SS/sssSSS/1ss1SS1/8/9/8/1SS1ss1/SSSsss/SS1s b"), null);
});

test("FEN : rejette une chaine vide ou un format etranger (echecs 8x8) sans exception", () => {
  assert.strictEqual(ctx._psDecoderFen(''), null);
  assert.strictEqual(ctx._psDecoderFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w'), null);
});

test("suivi en direct : ne se connecte jamais tout seul au chargement de la page", () => {
  assert.strictEqual(ctx._psLiveActive, false);
});

/* ─── 15. Tournois Abalone a venir sur PlayStrategy ─── */

const _T_ABALONE_1 = { id: 'aaaaaaaa', fullName: 'Weekly Abalone', variant: { key: 'abalone' }, startsAt: '2026-10-01T18:00:00Z' };
const _T_ABALONE_2 = { id: 'bbbbbbbb', fullName: 'Daily Abalone', variant: { key: 'abalone' }, startsAt: '2026-09-27T12:00:00Z' };
const _T_ECHECS   = { id: 'cccccccc', fullName: 'Blitz Battle', variant: { key: 'chess' }, startsAt: '2026-09-26T10:00:00Z' };
function _armerReponseTournois(json) { ctx.fetch = async () => ({ ok: true, json: async () => json }); }

test('tournois : seuls ceux en Abalone sont retenus, tries par date, les termines ignores', async () => {
  _armerReponseTournois({
    created: [_T_ABALONE_1, _T_ECHECS],
    started: [_T_ABALONE_2],
    finished: [{ ..._T_ABALONE_1, id: 'ffffffff' }]
  });
  const r = await ctx.psTournoisAbaloneAVenir();
  assert.strictEqual(r.enCours.length, 1); assert.strictEqual(r.enCours[0].id, 'bbbbbbbb');
  assert.strictEqual(r.aVenir.length, 1); assert.strictEqual(r.aVenir[0].id, 'aaaaaaaa');
  assert.ok(!r.enCours.concat(r.aVenir).some(t => t.id === 'ffffffff'), 'un tournoi termine ne doit jamais apparaitre');
});

test('tournois : reseau indisponible ou reponse en erreur renvoie null, jamais une exception', async () => {
  ctx.fetch = async () => { throw new Error('offline'); };
  assert.strictEqual(await ctx.psTournoisAbaloneAVenir(), null);
  ctx.fetch = async () => ({ ok: false });
  assert.strictEqual(await ctx.psTournoisAbaloneAVenir(), null);
});

test("tournois : l'affichage distingue bien 'en cours' de la date programmee", () => {
  assert.match(ctx._psTournoiLigne(_T_ABALONE_2, true), /en cours/);
  const ligne = ctx._psTournoiLigne(_T_ABALONE_1, false);
  assert.doesNotMatch(ligne, /en cours/);
  assert.match(ligne, /playstrategy\.org\/tournament\/aaaaaaaa/);
});

/* ─── 16. Import d'un tournoi par son lien, suivi en direct par pseudo ─── */

const _fauxEl = () => ({ value: '', style: {}, textContent: '', innerHTML: '', focus(){},
  classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
  appendChild(){}, remove(){}, querySelectorAll(){ return []; } });

test('import : lien de tournoi arena ou suisse -> route du tournoi ; pseudo -> route joueur', () => {
  assert.strictEqual(ctx._psUrlImport('https://playstrategy.org/tournament/rshUi5eV'),
    'https://playstrategy.org/api/tournament/rshUi5eV/games?moves=true&tags=false&opening=false');
  assert.match(ctx._psUrlImport('playstrategy.org/swiss/AbCd1234'), /\/api\/swiss\/AbCd1234\/games/);
  assert.match(ctx._psUrlImport('vincent'), /\/api\/games\/user\/vincent\?perfType=abalone/);
});

test('import par lien de tournoi : les parties Abalone entrent, le Grand Abalone est ecarte', async () => {
  const els = {};
  const origine = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] || (els[id] = _fauxEl()));
  els['ps-import-usernames'] = Object.assign(_fauxEl(), { value: 'https://playstrategy.org/tournament/rshUi5eV' });
  const rec = (id, variant) => JSON.stringify({ id, variant, createdAt: Date.UTC(2026,8,18), winner: 'p1',
    status: 'mate', players: { p1: { user: { name: 'A' } }, p2: { user: { name: 'B' } } }, moves: 'a1d4 i5f5 a2c4 i6g6' });
  ctx.fetch = async () => ({ ok: true, text: async () => rec('abal0001', 'abalone') + '\n' + rec('gran0001', 'grandabalone') + '\n' });
  const rendreAvant = ctx.renderPSGamesList;
  ctx.renderPSGamesList = () => {};
  await ctx.fetchPSGames();
  ctx.document.getElementById = origine; ctx.renderPSGamesList = rendreAvant;
  const ids = ctx.PS_GAMES.map(g => g[0]);
  assert.ok(ids.includes('abal0001'));
  assert.ok(!ids.includes('gran0001'), 'plateau incompatible, jamais importe');
  // v3.34 : la partie Abalone, convertie en entier, entre dans le corpus de cet appareil
  const aj = require('vm').runInContext('psAjoutsLire()', ctx).map(g => g[0]);
  assert.deepStrictEqual(Array.from(aj), ['abal0001']);
  ctx.localStorage.removeItem('abaPSAjouts'); ctx.PS_GAMES = require('vm').runInContext('PS_CORPUS.slice()', ctx);
});

test("PIEGE : sans partie en cours, current-game renvoie la DERNIERE partie -- elle ne passe pas pour du direct", async () => {
  ctx.fetch = async () => ({ ok: true, json: async () => ({ id: 'fini0001', status: 'mate', variant: 'abalone' }) });
  assert.strictEqual((await ctx._psPartieEnCours('vincent')).enCours, false);
  ctx.fetch = async () => ({ ok: true, json: async () => ({ id: 'live0001', status: 'started', variant: 'abalone' }) });
  assert.strictEqual((await ctx._psPartieEnCours('vincent')).enCours, true);
  ctx.fetch = async () => { throw new Error('offline'); };
  assert.strictEqual(await ctx._psPartieEnCours('vincent'), null);
});

test('suivi par pseudo : partie terminee -> message clair et AUCUN flux ouvert', async () => {
  const els = {};
  const origine = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] || (els[id] = _fauxEl()));
  els['ps-live-id'] = Object.assign(_fauxEl(), { value: 'vincent' });
  const appels = [];
  ctx.fetch = async (url) => { appels.push(url); return { ok: true, json: async () => ({ id: 'fini0001', status: 'mate', variant: 'abalone' }) }; };
  await ctx.psLiveDemarrer();
  ctx.document.getElementById = origine;
  assert.match(els['ps-live-statut'].textContent, /n'a pas de partie en cours/);
  assert.ok(!appels.some(u => /\/api\/stream\/game\//.test(u)));
});

/* ─── 17. Communaute Abalone : equipes, directs, et securite des textes ─── */

const _PIEGE_HTML = '<img src=x onerror=alert(1)>';

test('SECURITE : noms de tournoi, d equipe et titres de direct echappes -- jamais executes', () => {
  // Textes ecrits par des utilisateurs de PlayStrategy. Le premier jet de
  // l'encart des tournois les inserait tels quels (faille XSS) : corrige.
  const t = ctx._psTournoiLigne({ id: 'aaaaaaaa', fullName: _PIEGE_HTML, startsAt: '2026-10-01T18:00:00Z' }, false);
  assert.ok(!t.includes('<img') && t.includes('&lt;img'));
  assert.ok(!ctx._psEquipeLigne({ id: 'abc', name: _PIEGE_HTML, nbMembers: 3 }).includes('<img'));
  assert.ok(!ctx._psDirectLigne({ url: 'https://playstrategy.org/streamer/x', status: _PIEGE_HTML, user: { name: _PIEGE_HTML } }).includes('<img'));
});

test('SECURITE : un direct dont le lien sort de playstrategy.org est ecarte', async () => {
  ctx.fetch = async () => ({ ok: true, json: async () => ([
    { url: 'https://playstrategy.org/streamer/bon', status: 'Abalone ce soir', user: { name: 'A' } },
    { url: 'javascript:alert(1)', status: 'Abalone', user: { name: 'B' } },
    { url: 'https://site-pirate.example/', status: 'Abalone', user: { name: 'C' } }
  ]) });
  const d = await ctx.psDirectsAbalone();
  assert.deepStrictEqual(d.map(x => x.user.name), ['A']);
});

test('equipes : triees par membres, 8 au plus ; reseau coupe -> null sans exception', async () => {
  const eq = Array.from({ length: 12 }, (_, i) => ({ id: 't' + i, name: 'T' + i, nbMembers: i }));
  ctx.fetch = async () => ({ ok: true, json: async () => ({ currentPageResults: eq }) });
  const r = await ctx.psEquipesAbalone();
  assert.strictEqual(r.length, 8); assert.strictEqual(r[0].nbMembers, 11);
  ctx.fetch = async () => { throw new Error('offline'); };
  assert.strictEqual(await ctx.psEquipesAbalone(), null);
});

/* ─── 18. Stats du corpus : le tournoi PlayStrategy compte, toutes parties ─── */

test('corpus : MIGS + AbalOnline + 93 parties du tournoi + 11 du championnat du monde + 15 amicales PlayStrategy + 8 de reference = 4 606', async () => {
  assert.ok(await ctx.ensureGameBanks());
  const s = await ctx.computeCorpusStats(() => {});
  assert.strictEqual(s.nMigs, 2589); assert.strictEqual(s.nAo, 1890);
  assert.strictEqual(s.nPs, 119); assert.strictEqual(s.nPsSansCoup, 3);
  assert.strictEqual(s.totalGames, 4606);
  // la duree ne compte que les parties jouees : pas de partie "a 0 coup"
  assert.strictEqual(s.nLens, 2589 + 90 + 11 + 15 + 8);
  assert.ok(s.lenMin > 0);
  const bel = s.topVariants.find(v => v[0] === 'belgian');
  assert.ok(bel && bel[1] === 125, 'Belgian Daisy : les 93 parties du tournoi + les 11 du championnat du monde + les 15 amicales + les 6 parties KAAH');
});

test("corpus : une partie seulement affichee n'y entre pas ; v3.34 : une partie ajoutee (psAjouterAuCorpus) y entre, sur cet appareil", async () => {
  const vm = require('vm'), lire = c => vm.runInContext(c, ctx);
  ctx.PS_GAMES.push(['vol00001', '2026-09-01', 'X', 'Y', 'X gagne', 'a1b2 i5h5']);
  let s = await ctx.computeCorpusStats(() => {});
  ctx.PS_GAMES.pop();
  assert.strictEqual(s.totalGames, 4606); assert.strictEqual(s.nPsAjouts, 0);
  try {
    // refusees : partielle, coups illisibles, deja dans le corpus commun, identifiant invalide
    assert.strictEqual(ctx.psAjouterAuCorpus([
      ['vol00002', '2026-09-01', 'X', 'Y', 'X gagne (partielle : 2/5 coups)', 'a1b2 i5h5'],
      ['vol00003', '2026-09-01', 'X', 'Y', 'X gagne', 'a1b2 zz'],
      lire('PS_CORPUS[0]').slice(), ['court', '2026-09-01', 'X', 'Y', 'X gagne', 'a1b2']]), 0);
    // acceptees, une seule fois
    assert.strictEqual(ctx.psAjouterAuCorpus([['vol00001', '2026-09-01', 'Alex', 'Bob', 'Alex gagne', 'a1b2 i5h5 a2b3']]), 1);
    assert.strictEqual(ctx.psAjouterAuCorpus([['vol00001', '2026-09-01', 'Alex', 'Bob', 'Alex gagne', 'a1b2 i5h5 a2b3']]), 0);
    s = await ctx.computeCorpusStats(() => {});
    assert.strictEqual(s.totalGames, 4607); assert.strictEqual(s.nPs, 120); assert.strictEqual(s.nPsAjouts, 1);
    // le corpus commun et ses donnees precalculees ne bougent pas
    assert.strictEqual(lire('_sbBanques()[2].length'), 119);
    assert.ok(/^2589-1890-119-8-/.test(lire('_sbSignature()')));
    // la bibliotheque le dit, et « Retirer » les enleve
    const el = { innerHTML: '' }, avant = ctx.document.getElementById;
    ctx.document.getElementById = id => id === 'ps-import-list' ? el : avant(id);
    try {
      ctx.PS_GAMES = lire('psCorpusEtendu()'); ctx.renderPSGamesList();
      assert.match(el.innerHTML, /📥 1 partie ajoutée par toi, comptée dans le corpus de cet appareil/);
      assert.match(el.innerHTML, /data-click="psAjoutsVider\(\)"/);
      ctx.showToast = () => {}; ctx.psAjoutsVider();
      assert.doesNotMatch(el.innerHTML, /📥/);
    } finally { ctx.document.getElementById = avant; }
    s = await ctx.computeCorpusStats(() => {});
    assert.strictEqual(s.totalGames, 4606); assert.strictEqual(lire('PS_GAMES.length'), 119);
  } finally { ctx.localStorage.removeItem('abaPSAjouts'); ctx.PS_GAMES = lire('PS_CORPUS.slice()'); }
});

test('v3.34 : une partie suivie en direct, une fois finie, entre en entier dans le corpus de cet appareil', async () => {
  const vm = require('vm'), lire = c => vm.runInContext(c, ctx);
  const fetchAvant = ctx.fetch, appels = [];
  const rec = { id: 'Live0001', variant: 'abalone', status: 'resign', winner: 'p2', createdAt: Date.UTC(2026, 10, 12),
    players: { p1: { user: { name: 'Alex' } }, p2: { user: { name: 'Bob' } } }, moves: 'a1d4 a5d5 a2c4 i5f5' };
  const rep = (corps, type) => Promise.resolve({ ok: true, json: () => Promise.resolve(corps), text: () => Promise.resolve(type === 'nd' ? corps.map(x => JSON.stringify(x)).join('\n') : JSON.stringify(corps)) });
  ctx.fetch = (url) => {
    appels.push(url);
    if (/\/api\/game\/Live0001$/.test(url)) return rep({ id: 'Live0001', variant: 'abalone', status: 'resign', players: { p1: { userId: 'alex' }, p2: { userId: 'bob' } } });
    if (/\/api\/games\/user\/alex\?/.test(url)) return rep([{ id: 'Autre001', variant: 'abalone' }, rec], 'nd');
    return Promise.resolve({ ok: false });
  };
  try {
    const r = await ctx._psAjouterPartieSuivie('Live0001');
    assert.strictEqual(r, 'ajoutée au corpus (sur cet appareil).');
    assert.ok(appels[0].indexOf('https://playstrategy.org/api/game/Live0001') === 0);
    const g = lire('psAjoutsLire()').find(x => x[0] === 'Live0001');
    assert.ok(g); assert.strictEqual(g[2], 'Alex'); assert.strictEqual(g[4], 'Bob gagne'); assert.strictEqual(g[5].split(' ').length, 4);
    assert.ok(lire('PS_GAMES.some(x => x[0] === "Live0001")'));
    assert.strictEqual(await ctx._psAjouterPartieSuivie('Live0001'), 'déjà dans le corpus.');
    // une partie encore en cours n'entre pas
    ctx.fetch = () => rep({ id: 'Live0002', variant: 'abalone', status: 'started', players: {} });
    assert.strictEqual(await ctx._psAjouterPartieSuivie('Live0002'), null);
    // une autre variante non plus
    ctx.fetch = () => rep({ id: 'Live0003', variant: 'grandabalone', status: 'mate', players: {} });
    assert.strictEqual(await ctx._psAjouterPartieSuivie('Live0003'), null);
  } finally { ctx.fetch = fetchAvant; ctx.localStorage.removeItem('abaPSAjouts'); ctx.PS_GAMES = lire('PS_CORPUS.slice()'); }
});

test('bibliotheque : une partie sans coup est annoncee, jamais chargee comme une partie jouee', () => {
  let msg = null, page = null;
  ctx.showToast = m => { msg = m; }; ctx.showPage = p => { page = p; };
  const idx = ctx.PS_GAMES.findIndex(g => g[0] === 'KUDSzpMa');
  ctx.loadPSGame(idx);
  assert.match(msg, /abandonnée avant le premier coup/);
  assert.strictEqual(page, null);
});

/* ─── 19. Variante Pyramide : position et partie de reference ─── */

// Partie publiee avec la variante (onlineabalone.wordpress.com, 25/02/2018) :
// FightClub (Noirs) contre Aba-Pro 8. Elle a servi a VERIFIER la position
// lue sur l'image avant integration : elle doit se rejouer en entier.
const PARTIE_PYRAMIDE = `1.b5c5 h4h5 2.d7d6 g4f4 3.c6d6 f3f4 4.a5c7b5 g3f2g4 5.d7d6 g4f4 6.d8e8c7 g5f4 7.c5d5 d3e4 8.b5c5 d2e2 9.d7d6 d3e4 10.h7g7 f2f3g3 11.g7f7 e2f2 12.d4e5 f2e1f3 13.d6e7 g4h4 14.d7e7 e4f4 15.c6c7d6 h7g6 16.e9e8 g4g5 17.d6e6 e4f5 18.b4c5 e2e3 19.e7e6 g6f5 20.d6e6 i6h5 21.e5f6 h5g5 22.e8f8 i8i7 23.e6f6 h4h5 24.f6g6 f3g4 25.h8g7 i6h5 26.c5d5d6 g3f3 27.g8g7 d3e4 28.g7h7 e4f5 29.i7h6 d2d3 30.h6g5 g6h7 31.f6f8g6 g3h4 32.g7g6 h5h6 33.d6e6e7 d3e4 34.d7e7 g3f3 35.f4g5 i7i6 36.e7f7 e5f5 37.h7h6 d2e3 38.f7g7 i6i7 39.g6h7 e2e3 40.g7h7 i9h8 41.h6i6 h8i9 42.i7i6`;

test('Pyramide : disposition conforme a l image source', () => {
  const noms = l => l.map(([r, c]) => String(ctx.coordToABAPRO(r, c))).sort().join(' ');
  assert.strictEqual(noms(ctx.LAYOUTS.pyramide.white), 'e1 e2 e3 e4 f2 f3 f4 f5 g3 g4 g5 h4 h5 i5');
  assert.strictEqual(noms(ctx.LAYOUTS.pyramide.black), 'a5 b5 b6 c5 c6 c7 d5 d6 d7 d8 e6 e7 e8 e9');
});

test('Pyramide : la partie de reference se rejoue en entier, une seule lecture par coup, 6e ejection au dernier', () => {
  const toks = PARTIE_PYRAMIDE.replace(/\d+\./g, ' ').trim().split(/\s+/);
  assert.strictEqual(toks.length, 83);
  ctx.board = {};
  ctx.LAYOUTS.pyramide.black.forEach(p => { ctx.board[p[0]+','+p[1]] = 'black'; });
  ctx.LAYOUTS.pyramide.white.forEach(p => { ctx.board[p[0]+','+p[1]] = 'white'; });
  ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0); ctx.GameOver.set(false);
  let col = 'black';
  toks.forEach((tk, k) => {
    assert.ok(ctx.CapturedByBlack.get() < 6 && ctx.CapturedByWhite.get() < 6, 'partie finie avant le coup ' + (k + 1));
    const c = ctx.getAllMovesForColor(col).filter(m => (ctx.abaproOfficialLabels(m) || []).includes(tk));
    assert.strictEqual(c.length, 1, 'coup ' + (k + 1) + ' ' + tk);
    ctx.applyMove({ cells: c[0].cells, dir: c[0].dir, info: ctx.validateMove(c[0].cells, c[0].dir, col) }, col);
    col = col === 'black' ? 'white' : 'black';
  });
  assert.strictEqual(ctx.CapturedByBlack.get(), 6);
  assert.strictEqual(ctx.CapturedByWhite.get(), 3);
});

/* ─── 20. Parties de reference des variantes : bibliotheque et corpus ─── */

const _stubsAffichage = () => ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot',
  'closeMigsBrowser','resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });

test('bibliotheque : la partie Pyramide s ouvre et se rejoue jusqu au dernier coup, 6 a 3', () => {
  _stubsAffichage();
  ctx.loadRefGame(0);
  assert.strictEqual(ctx.boardSnapshots.length, 83);
  assert.strictEqual(ctx.CapturedByBlack.get(), 6);
  assert.strictEqual(ctx.CapturedByWhite.get(), 3);
});

test('bibliotheque : listee avec sa source, filtrable, et en-tete calcule (4 487 parties, 21 variantes)', async () => {
  assert.ok(await ctx.ensureGameBanks());
  const els = {}, opts = [{ value: '' }];
  const origine = ctx.document.getElementById, origineCreate = ctx.document.createElement;
  els['migs-search'] = { value: '' }; els['migs-filter-length'] = { value: '' };
  els['migs-filter-variant'] = { value: 'pyramide', options: opts, appendChild(o){ opts.push(o); } };
  els['migs-list'] = { innerHTML: '' }; els['migs-entete'] = { textContent: '' };
  ctx.document.getElementById = id => els[id] || null;
  ctx.document.createElement = () => ({});
  ctx.renderMigsList();
  ctx.document.getElementById = origine; ctx.document.createElement = origineCreate;
  assert.match(els['migs-list'].innerHTML, /loadRefGame\(0\)/);
  assert.match(els['migs-list'].innerHTML, /onlineabalone\.wordpress\.com/, 'la source est indiquee');
  assert.doesNotMatch(els['migs-list'].innerHTML, /loadAOGame|loadMigsGame/, 'jamais presentee comme AbalOnline ou MIGS');
  assert.ok(opts.some(o => o.value === 'pyramide'));
  assert.match(els['migs-entete'].textContent, /^4\u202f?487 parties · 21 variantes/);
});

/* ─── 21. Marguerite francaise : variante desequilibree ─── */

test('Marguerite francaise : disposition conforme a l image source', () => {
  const noms = l => l.map(([r, c]) => String(ctx.coordToABAPRO(r, c))).sort().join(' ');
  assert.strictEqual(noms(ctx.LAYOUTS.french.black), 'b3 b4 c3 c4 c5 d4 d5 f5 f6 g5 g6 g7 h6 h7');
  assert.strictEqual(noms(ctx.LAYOUTS.french.white), 'd2 d3 d6 d7 e2 e3 e4 e6 e7 e8 f3 f4 f7 f8');
});

test('Marguerite francaise : la partie MiGs 31299 se rejoue en entier depuis la bibliotheque, 6 a 5', () => {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser',
   'resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  const i = ctx.PARTIES_REFERENCE.findIndex(g => g[4] === 'french');
  ctx.loadRefGame(i);
  assert.strictEqual(ctx.boardSnapshots.length, 31);
  assert.strictEqual(ctx.CapturedByBlack.get(), 6);
  assert.strictEqual(ctx.CapturedByWhite.get(), 5);
});

test("Marguerite francaise : desequilibree -- aucune symetrie n'echange Noirs et Blancs, 4 contre 2 au centre", () => {
  // Verifie ce que la fiche affirme. Domination partage cette propriete (voir
  // le test "exactement 2 dispositions sur 23") -- le premier jet de ce
  // commentaire la disait unique, c'etait faux.
  const L = ctx.LAYOUTS.french, pos = {};
  L.black.forEach(p => { pos[p[0]+','+p[1]] = 'black'; }); L.white.forEach(p => { pos[p[0]+','+p[1]] = 'white'; });
  const cube = k => { const [r, c] = k.split(',').map(Number); const a = ctx.rcToAxial(r, c); return [a.q, -a.q - a.r, a.r]; };
  const cle = ([x, , z]) => { const rc = ctx.axialToRc(x, z); return rc ? rc.r + ',' + rc.c : null; };
  const rot = ([x, y, z]) => [-z, -x, -y], refl = ([x, y, z]) => [x, z, y];
  const inv = { black: 'white', white: 'black' };
  let f = p => p, echange = 0, meme = 0;
  for (let i = 0; i < 6; i++) {
    for (const t of [f, p => refl(f(p))]) {
      let m = true, e = true;
      for (const [k, v] of Object.entries(pos)) { const k2 = cle(t(cube(k))); if (pos[k2] !== v) m = false; if (pos[k2] !== inv[v]) e = false; }
      if (m) meme++; if (e) echange++;
    }
    const g = f; f = p => rot(g(p));
  }
  assert.strictEqual(meme, 4, 'identite + 3 symetries (centrale, horizontale, verticale)');
  assert.strictEqual(echange, 0, 'aucune symetrie equitable');
  const n2 = n => { for (let r = 0; r < 9; r++) for (let c = 0; c < ctx.ROWS[r]; c++) if (String(ctx.coordToABAPRO(r, c)) === n) return r + ',' + c; };
  const autour = col => ['e4','e6','d4','d5','f5','f6'].filter(n => pos[n2(n)] === col).length;
  assert.strictEqual(autour('black'), 4); assert.strictEqual(autour('white'), 2);
});

/* ─── 22. Galerie des variantes : detail sous la fiche, plateau, bouton Jouer ─── */

const _SRC_INDEX = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
// v2.88 : le vrai nom de l'auteur, qui ne doit apparaitre nulle part -- sur le site il signe ocj94.
// Encode ici pour ne pas l'ecrire en clair dans les tests non plus.
const _NOMS_AUTEUR = ['T2xpdmllcg==', 'Q2hhcmxlcy1Kb3NlcGg='].map(b => Buffer.from(b, 'base64').toString('utf8'));
// v2.99 : le nom que le site donnait a FightClub, et son ancien numero (jamais en clair, ni ici ni sur le site) :
// le nom de famille, le nom complet sans accent, et les chiffres du numero
const _NOMS_PRIVES = ['R2Fybmllcg==', 'RnJlZGVyaWMgR2Fybmllcg==', 'NjYxODg2OTg1'].map(b => Buffer.from(b, 'base64').toString('utf8'));
const _PRIVE_NOM = new RegExp(_NOMS_PRIVES[0], 'i');
const _PRIVE_TEL = (d => new RegExp('(\\+33 ?|\\b0)' + d[0] + '[ .-]?' + d.slice(1, 3) + '[ .-]?' + d.slice(3, 5) + '[ .-]?' + d.slice(5, 7) + '[ .-]?' + d.slice(7, 9)))(_NOMS_PRIVES[2]);


test('correspondance : 189 fiches jouables, chacune reliee a une disposition du moteur ET du menu Jouer', () => {
  const m = ctx.VARIANTE_DISPOSITION;
  assert.strictEqual(Object.keys(m).length, 189);   // v3.01 : + les 60 departs inventes ; v3.02 : + les 20 Blancs en avance ; v3.04 : + 49
  assert.deepStrictEqual([...new Set(Object.values(m))].sort(), Object.keys(ctx.LAYOUTS).sort(), 'TOUTES les dispositions ont une fiche');
  for (const [id, lay] of Object.entries(m)) {
    assert.ok(ctx.variantsData.some(v => v.id === id), 'fiche ' + id);
    assert.ok(ctx.LAYOUTS[lay], 'disposition ' + lay);
    assert.ok(_SRC_INDEX.includes('<option value="' + lay + '"'), 'menu Jouer : ' + lay);
  }
});

test("miniature de la page Jouer : rendu STRICTEMENT identique a l'ancien, pour les 23 dispositions", () => {
  const ancien = key => {   // copie exacte de l'ancien code
    const lay = ctx.LAYOUTS[key], posMap = {};
    lay.black.forEach(p => posMap[p[0]+','+p[1]] = 'black'); lay.white.forEach(p => posMap[p[0]+','+p[1]] = 'white');
    const cell = 10; let html = '<div style="display:flex;flex-direction:column;align-items:center;gap:1px">';
    for (let r = 0; r < 9; r++) { html += '<div style="display:flex;gap:1px;justify-content:center">';
      for (let c = 0; c < ctx.ROWS[r]; c++) { const piece = posMap[r+','+c];
        const bg = piece ? (typeof ctx.gymMarbleGradient === 'function' ? ctx.gymMarbleGradient(piece) : (piece === 'black' ? '#1a1a1a' : '#e8e0d0')) : 'var(--border)';
        html += '<div style="width:'+cell+'px;height:'+cell+'px;border-radius:50%;background:'+bg+';opacity:'+(piece?1:0.3)+'"></div>'; }
      html += '</div>'; }
    return html + '</div>';
  };
  for (const k of Object.keys(ctx.LAYOUTS)) assert.strictEqual(ctx._miniDispositionHTML(k, 10), ancien(k), k);
});

// ── faux DOM : une grille de 3 colonnes
function monterGalerie() {
  const cartes = ctx.variantsData.map(v => ({ id: v.id, style: {}, apres: null,
    insertAdjacentElement(pos, el) { el._placeApres = this.id; } }));
  const detail = { style: { display: 'none' }, dataset: {}, scrollIntoView(){} };
  const contenu = { innerHTML: '' };
  const grid = {
    querySelector: s => cartes.find(c => s.includes('"' + c.id + '"')) || null,
    querySelectorAll: () => cartes
  };
  ctx.document.getElementById = id => ({ 'variant-detail': detail, 'variant-detail-content': contenu, 'variants-grid': grid })[id] || null;
  ctx.getComputedStyle = () => ({ gridTemplateColumns: '200px 200px 200px' });
  return { detail, contenu, cartes };
}

test('clic sur une variante jouable : explications, plateau et bouton "Jouer cette variante"', () => {
  const g = monterGalerie();
  ctx.showVariantDetail('pyramide');
  assert.strictEqual(g.detail.style.display, 'block');
  assert.match(g.contenu.innerHTML, /Jouer cette variante/);
  assert.match(g.contenu.innerHTML, /jouerVariante\('pyramide'\)/);
  const billes = (g.contenu.innerHTML.match(/opacity:1"/g) || []).length;
  assert.strictEqual(billes, 28, 'le plateau montre les 28 billes');
  assert.match(g.contenu.innerHTML, /une vraie partie/, 'les explications de la fiche');
});

test('le detail se place au bout de la rangee de la fiche cliquee (grille a 3 colonnes)', () => {
  const g = monterGalerie();
  const i = ctx.variantsData.findIndex(v => v.id === 'german-daisy');   // 3e fiche -> fin de la 1re rangee
  ctx.showVariantDetail('german-daisy');
  assert.strictEqual(g.detail._placeApres, ctx.variantsData[Math.floor(i / 3) * 3 + 2].id);
  assert.strictEqual(g.detail.style.gridColumn, '1 / -1', 'sur toute la largeur');
});

test('un second clic sur la meme fiche referme le detail', () => {
  const g = monterGalerie();
  ctx.showVariantDetail('french-daisy'); assert.strictEqual(g.detail.style.display, 'block');
  ctx.showVariantDetail('french-daisy'); assert.strictEqual(g.detail.style.display, 'none');
});

test('variante sans position jouable : pas de bouton, et c est dit', () => {
  const g = monterGalerie();
  ctx.showVariantDetail('the-pillar');
  assert.doesNotMatch(g.contenu.innerHTML, /Jouer cette variante/);
  assert.match(g.contenu.innerHTML, /reste documentée/);
});

test('"Jouer cette variante" ouvre la configuration avec la variante deja choisie', () => {
  const options = Object.keys(ctx.LAYOUTS).map(k => ({ value: k, getAttribute: () => 'titre', textContent: k }));
  const sel = { value: 'standard', options, get selectedIndex() { return options.findIndex(o => o.value === this.value); } };
  let page = null;
  const faux = () => ({ innerHTML: '', textContent: '', style: {}, value: '', classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } }, appendChild(){}, remove(){}, querySelectorAll(){ return []; } });
  ctx.document.getElementById = id => (id === 'setup-layout-select' ? sel : faux());
  ctx.sidebarNav = p => { page = p; };
  assert.strictEqual(ctx.jouerVariante('french'), true);
  assert.strictEqual(sel.value, 'french');
  assert.strictEqual(ctx._setupCfg.layout, 'french', 'la partie lancee utilisera bien cette disposition');
  assert.strictEqual(page, 'setup');
  assert.strictEqual(ctx.jouerVariante('inexistante'), false, 'disposition inconnue : aucun effet');
});

/* ─── 23. Les dix fiches ajoutees : chaque chiffre ecrit est verifie ─── */

const _AO_FICHES = { star:'star', alliances:'alliances', domination:'domination', atomouche:'atomouche', centrifuge:'centrifugeuse', snakes_variant:'snakes_variant', corners:'corners', duel:'duel' };
const _cubeF = k => { const [r, c] = k.split(',').map(Number); const a = ctx.rcToAxial(r, c); return [a.q, -a.q - a.r, a.r]; };
const _cleF = ([x, , z]) => { const rc = ctx.axialToRc(x, z); return rc ? rc.r + ',' + rc.c : null; };
const _rotF = ([x, y, z]) => [-z, -x, -y], _reflF = ([x, y, z]) => [x, z, y];
function _echanges(k) {
  const L = ctx.LAYOUTS[k], pos = {}, inv = { black: 'white', white: 'black' };
  L.black.forEach(p => pos[p[0]+','+p[1]] = 'black'); L.white.forEach(p => pos[p[0]+','+p[1]] = 'white');
  let f = p => p, n = 0;
  for (let i = 0; i < 6; i++) { for (const t of [f, p => _reflF(f(p))]) { let e = true;
    for (const [q, v] of Object.entries(pos)) if (pos[_cleF(t(_cubeF(q)))] !== inv[v]) { e = false; break; } if (e) n++; }
    const g = f; f = p => _rotF(g(p)); }
  return n;
}
const _carte = id => ctx.variantsData.find(v => v.id === id);

test('les chiffres du corpus ecrits dans les fiches sont EXACTS (parties, victoires, mediane)', async () => {
  assert.ok(await ctx.ensureGameBanks());
  for (const [lay, aoKey] of Object.entries(_AO_FICHES)) {
    const id = Object.keys(ctx.VARIANTE_DISPOSITION).find(k => ctx.VARIANTE_DISPOSITION[k] === lay);
    const gs = ctx.AO_GAMES.filter(g => g[4] === aoKey);
    const nb = gs.filter(g => g[3] === g[1]).length, bl = gs.filter(g => g[3] === g[2]).length;
    const lens = gs.map(g => (g[6] || '').replace(/\d+\./g, ' ').trim().split(/\s+/).filter(Boolean).length).filter(Boolean).sort((a, b) => a - b);
    const med = lens[Math.floor(lens.length / 2)];
    const d = _carte(id).desc;
    assert.ok(d.includes(gs.length + ' parties'), id + ' : ' + gs.length + ' parties');
    assert.ok(d.includes(nb + ' ') && d.includes(bl + ' '), id + ' : ' + nb + '/' + bl);
    assert.ok(d.includes(med + ' coups en médiane'), id + ' : mediane ' + med);
    assert.strictEqual(_carte(id).duration, med + ' coups (médiane)');
  }
});

test('les symetries annoncees dans les fiches sont celles que le calcul trouve', () => {
  for (const [id, lay] of Object.entries(ctx.VARIANTE_DISPOSITION)) {
    const d = _carte(id).desc, n = _echanges(lay);
    if (/Deux symétries échangent/.test(d)) assert.strictEqual(n, 2, id);
    if (/Une symétrie échange/.test(d)) assert.strictEqual(n, 1, id);
    if (/aucune symétrie n.échange|aucune qui échange les couleurs/.test(d)) assert.strictEqual(n, 0, id);
  }
});

test('exactement 10 dispositions sur 189 sans symetrie echangeant les camps (hors les 29 departs ou les Blancs ont un coup d avance, qui n en ont aucune) : Domination, Marguerite francaise et 8 de gym-abalone', () => {
  const avance = k => k.startsWith('av_') || /^(sr|ce)_\d\d_av$/.test(k);   // v3.04 : + les 9 versions reequilibrees
  assert.strictEqual(Object.keys(ctx.LAYOUTS).filter(avance).length, 29);
  Object.keys(ctx.LAYOUTS).filter(avance).forEach(k => assert.strictEqual(_echanges(k), 0, k));
  const sans = Object.keys(ctx.LAYOUTS).filter(k => !avance(k) && _echanges(k) === 0).sort();
  assert.deepStrictEqual(sans, ['def_or_attack', 'domination', 'domination_vs_daisy', 'french', 'horseshoes', 'irish_daisy', 'mquorric', 'robot', 'the_arrow', 'true_daisy']);
});

test('nombres de billes annonces : Atomouche 12, Decouverte 7, coins de Decouverte a1 et i5', () => {
  assert.strictEqual(ctx.LAYOUTS.atomouche.black.length, 12); assert.strictEqual(ctx.LAYOUTS.atomouche.white.length, 12);
  assert.strictEqual(ctx.LAYOUTS.decouverte.black.length, 7);
  const noms = l => l.map(([r, c]) => String(ctx.coordToABAPRO(r, c)));
  assert.ok(noms(ctx.LAYOUTS.decouverte.black).includes('a1')); assert.ok(noms(ctx.LAYOUTS.decouverte.white).includes('i5'));
});

test('aucune difficulte inventee : "Non evaluee" (badge neutre) sauf Decouverte', () => {
  for (const id of ['69','star','alliances','domination','atomouche','centrifugeuse','snakes-variant','korean-daisy','anglattack'])
    assert.strictEqual(_carte(id).diff, 'Non évaluée', id);
  assert.strictEqual(_carte('decouverte').diff, 'Débutant');
});

/* ─── 24. Theme sombre declare au navigateur ─── */

test('le site DECLARE son theme sombre (sinon les navigateurs a mode sombre force re-assombrissent ses couleurs)', () => {
  // Constate sur Samsung Internet : sans cette declaration, son mode sombre
  // retouchait la page -- billes blanches grises, tuiles de l'accueil ternes.
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(src, /<meta name="color-scheme" content="dark">/);
  assert.match(src, /:root \{ color-scheme: dark; \}/);
  assert.doesNotMatch(src, /data-theme="light"|prefers-color-scheme:\s*light/, 'si un theme clair apparait un jour, la declaration devra devenir "dark light"');
});

/* ─── 25. Icones de l'application ─── */

test("icones : chaque fichier declare par le manifeste et la page existe ; l'icone masquable a son propre fichier", () => {
  const fs = require('fs'), path = require('path'), racine = path.join(__dirname, '..');
  const m = JSON.parse(fs.readFileSync(path.join(racine, 'manifest.json'), 'utf8'));
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(racine, i.src)), 'manquant : ' + i.src);
  // Une icone "maskable" doit tenir dans la zone sure (cercle de 40 %) : les
  // sommets de l'hexagone de l'icone normale en sortent, d'ou un fichier a part.
  const mask = m.icons.find(i => /maskable/.test(i.purpose));
  assert.ok(mask && !m.icons.some(i => i !== mask && i.src === mask.src), 'icone masquable distincte');
  const src = fs.readFileSync(path.join(racine, 'index.html'), 'utf8');
  for (const f of ['favicon-32.png', 'favicon-16.png', 'favicon.ico', 'apple-touch-icon.png'])
    assert.ok(src.includes('href="' + f + '"') && fs.existsSync(path.join(racine, f)), f);
});

/* ─── 26. Dernier coup : chevrons sur les billes deplacees (modele du site de Saab) ─── */

const _n2rcCh = {}; for (let r = 0; r < 9; r++) for (let c = 0; c < ctx.ROWS[r]; c++) _n2rcCh[String(ctx.coordToABAPRO(r, c))] = { r, c };
const _Kch = n => _n2rcCh[n].r + ',' + _n2rcCh[n].c;
// projection ecran simple et deterministe pour les tests
const _hexOrigine = ctx.hexCoord;
ctx.hexCoord = (r, c) => { const a = ctx.rcToAxial(r, c); return { x: 40 * (a.q + a.r / 2), y: 35 * a.r }; };
function _jouerCh(noirs, blancs, groupe, versCase, couleur, avecAvant) {
  const b = {}; noirs.forEach(n => b[_Kch(n)] = 'black'); blancs.forEach(n => b[_Kch(n)] = 'white');
  const avant = JSON.parse(JSON.stringify(b));
  ctx.board = b; ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0); ctx.GameOver.set(false);
  const cells = groupe.map(n => _n2rcCh[n]);
  const tete = groupe[groupe.length - 1], A = ctx.rcToAxial(_n2rcCh[tete].r, _n2rcCh[tete].c), B = ctx.rcToAxial(_n2rcCh[versCase].r, _n2rcCh[versCase].c);
  const dir = { q: B.q - A.q, r: B.r - A.r };
  const info = ctx.validateMove(cells, dir, couleur); assert.ok(info && info.valid, 'coup legal');
  ctx.applyMove({ cells, dir, info }, couleur);
  const snap = { board: JSON.parse(JSON.stringify(ctx.board)), moveInfo: { cells, dir, type: info.type, ejection: !!info.ejection } };
  ctx.boardSnapshots = avecAvant ? [{ board: avant }, snap] : [snap];
  ctx._replayStartBoard = null;
  // les tests precedents peuvent laisser le jeu en mode rejeu (bibliotheque) :
  // on se place explicitement en partie en direct, reglage active
  ctx.replayMode = false; ctx.showLastMoveArrow = true;
}
function _dessinerCh() {
  const traits = []; let cur = null;
  const f = { save(){}, restore(){}, beginPath(){ cur = []; }, moveTo(x, y){ cur.push([x, y]); }, lineTo(x, y){ cur.push([x, y]); },
    stroke(){ traits.push({ pts: cur, couleur: f.strokeStyle }); } };
  ctx.drawLastMoveArrow(f); return traits;
}
const _clairCh = t => /255,255,255/.test(t.couleur), _sombreCh = t => /18,18,18/.test(t.couleur);

test('coup en ligne de 3 billes noires : 3 chevrons clairs', () => {
  _jouerCh(['e1','e2','e3'], [], ['e1','e2','e3'], 'e4', 'black', true);
  const t = _dessinerCh(); assert.strictEqual(t.length, 3); assert.ok(t.every(_clairCh));
});
test('poussee 3 contre 2 : 5 chevrons, 3 clairs sur les noires, 2 sombres sur les blanches poussees', () => {
  _jouerCh(['e1','e2','e3'], ['e4','e5'], ['e1','e2','e3'], 'e4', 'black', true);
  const t = _dessinerCh(); assert.strictEqual(t.length, 5);
  assert.strictEqual(t.filter(_clairCh).length, 3); assert.strictEqual(t.filter(_sombreCh).length, 2);
});
test('PIEGE : une bille blanche immobile juste derriere la ligne poussee ne recoit PAS de chevron', () => {
  _jouerCh(['e1','e2','e3'], ['e4','e5','e7'], ['e1','e2','e3'], 'e4', 'black', true);
  const t = _dessinerCh(); assert.strictEqual(t.length, 5, 'e7 n a pas bouge');
});
test('ejection : la bille sortie du plateau n a pas de chevron', () => {
  _jouerCh(['e7','e8'], ['e9'], ['e7','e8'], 'e9', 'black', true);
  const t = _dessinerCh(); assert.strictEqual(t.length, 2); assert.ok(t.every(_clairCh));
});
test('premier coup d une partie en direct (position d avant inconnue) : seules les billes du joueur sont marquees', () => {
  _jouerCh(['e1','e2','e3'], ['e4','e5'], ['e1','e2','e3'], 'e4', 'black', false);
  const t = _dessinerCh(); assert.strictEqual(t.length, 3); assert.ok(t.every(_clairCh));
});
test('coup lateral de 2 billes blanches : 2 chevrons sombres', () => {
  _jouerCh([], ['e4','e5'], ['e4','e5'], 'f5', 'white', true);   // tete e5 -> f5 : glissement lateral
  const t = _dessinerCh(); assert.strictEqual(t.length, 2); assert.ok(t.every(_sombreCh));
});
test('la pointe de chaque chevron est tournee dans le sens du deplacement', () => {
  _jouerCh(['e1','e2','e3'], [], ['e1','e2','e3'], 'e4', 'black', true);
  const u = (() => { const a = ctx.hexCoord(_n2rcCh.e3.r, _n2rcCh.e3.c), b = ctx.hexCoord(_n2rcCh.e4.r, _n2rcCh.e4.c); const n = Math.hypot(b.x - a.x, b.y - a.y); return [(b.x - a.x) / n, (b.y - a.y) / n]; })();
  for (const [t, dest] of _dessinerCh().map((t, i) => [t, ['e2','e3','e4'][i]])) {
    const c = ctx.hexCoord(_n2rcCh[dest].r, _n2rcCh[dest].c), pointe = t.pts[1];
    const bras = [t.pts[0], t.pts[2]].map(p => (p[0] - c.x) * u[0] + (p[1] - c.y) * u[1]);
    const av = (pointe[0] - c.x) * u[0] + (pointe[1] - c.y) * u[1];
    assert.ok(av > 0 && bras.every(b => b < av), 'pointe en avant, branches en retrait');
  }
});
test('reglage desactive ou position initiale en replay : aucun chevron', () => {
  _jouerCh(['e1','e2','e3'], [], ['e1','e2','e3'], 'e4', 'black', true);
  ctx.showLastMoveArrow = false; assert.strictEqual(_dessinerCh().length, 0); ctx.showLastMoveArrow = true;
  ctx.replayMode = true; ctx.replayCurrentIdx = -1; assert.strictEqual(_dessinerCh().length, 0); ctx.replayMode = false;
});

test('chevrons : projection d ecran d origine restauree', () => { ctx.hexCoord = _hexOrigine; assert.ok(true); });

/* ─── 27. Partie jouee sur KAAH, l'application de Saab ─── */

test('KAAH : la partie s ouvre depuis la bibliotheque et se rejoue en entier (204 demi-coups), Blancs 6 a 5', () => {
  // Fournie en Aba-Pro ET en Nacre ; les deux notations ont ete rejouees
  // separement avant integration et donnent les 204 memes positions.
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser',
   'resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  const i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-09-28');
  assert.ok(i >= 0);
  ctx.loadRefGame(i);
  assert.strictEqual(ctx.boardSnapshots.length, 204);
  assert.strictEqual(ctx.CapturedByWhite.get(), 6);
  assert.strictEqual(ctx.CapturedByBlack.get(), 5);
});

test('KAAH : les positions affichees par KAAH lui-meme (tours 21 a 24) sont identiques a notre rejeu', () => {
  // Codes de position releves sur les captures d'ecran de KAAH (28/09/2026) :
  // '0' = billes noires, '1' = blanches, puis rangee et numeros. Troisieme
  // source independante, apres les notations Aba-Pro et Nacre.
  const KAAH = { 41: '0c256d357e34f4g56h78i7_1c34d46e56f567h56i56', 43: '0c2356d357e34g56h78i7_1b3c4d46e56f456h56i56',
                 45: '0b3c2356d357e4g56h78i7_1a3c4d4e567f456h56i56', 47: '0b3c2356d356e4g56h78i7_1b4c4d4e567f456h56i56' };
  const decode = code => { const o = {}; for (const part of code.split('_')) { const coul = part[0] === '0' ? 'black' : 'white'; let rg = null;
    for (const ch of part.slice(1)) { if (/[a-i]/.test(ch)) rg = ch; else o[rg + ch] = coul; } } return o; };
  const i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-09-28');
  ctx.loadRefGame(i);
  for (const [ply, code] of Object.entries(KAAH)) {
    const nous = {};
    for (const [k, v] of Object.entries(ctx.boardSnapshots[ply - 1].board)) if (v) { const [r, cc] = k.split(',').map(Number); nous[String(ctx.coordToABAPRO(r, cc))] = v; }
    assert.deepStrictEqual(Object.keys(nous).sort().map(k => k + nous[k]), Object.entries(decode(code)).map(([k, v]) => k + v).sort(), 'demi-coup ' + ply);
  }
});

/* ─── 29. Table 4 contre 2 (mode Decouverte) : lecture et branchements dans le jeu ─── */
// Les morceaux sont lus sur disque (tablebase/4v2/) au lieu d'etre telecharges.
const _tb42Rep = require('path').join(__dirname, '..', 'tablebase', '4v2');
const _tb42L = [5, 6, 7, 8, 9, 8, 7, 6, 5], _tb42RC = [];
for (let r = 0; r < 9; r++) for (let c = 0; c < _tb42L[r]; c++) _tb42RC.push(r + ',' + c);
const _tb42Plateau = (A, B, fort) => { const b = {}; const f = fort || 'black', f2 = f === 'black' ? 'white' : 'black';
  A.forEach(x => b[_tb42RC[x]] = f); B.forEach(x => b[_tb42RC[x]] = f2); return b; };
const _tb42Place = (A, B, trait) => {   // position de Decouverte : 4 noires (fort), 2 blanches ; compteurs conformes
  ctx.board = _tb42Plateau(A, B); ctx.CapturedByBlack.set(5); ctx.CapturedByWhite.set(3); ctx.GameOver.set(false);
  ctx.CurrentTurn.set(trait);
};
ctx.AbaTB42.configurer({ chargeur: async nom => new Uint8Array(require('fs').readFileSync(require('path').join(_tb42Rep, nom))) });

test('4v2 : carte des orbites chargee et verifiee (44 040 representants, comme le solveur)', async () => {
  await ctx.AbaTB42.preparer();
  assert.strictEqual(ctx.AbaTB42.nOrbites, 44040);
});

test('4v2 : valeurs identiques au solveur C sur des positions de reference (gains, pertes, nulles)', async () => {
  // [cases fortes, cases faibles, trait (0 = fort), attendu (1 gain / 2 perte / 0 nulle du trait), profondeur]
  const REF = [[[52, 38, 45, 30], [46, 59], 0, 1, 47], [[55, 28, 32, 9], [19, 24], 0, 1, 61], [[35, 45, 44, 41], [27, 19], 0, 1, 63], [[13, 26, 20, 14], [11, 33], 0, 1, 13], [[16, 9, 8, 42], [31, 47], 1, 2, 66], [[17, 53, 49, 1], [30, 44], 1, 2, 76], [[44, 25, 11, 4], [40, 7], 1, 2, 76], [[44, 7, 33, 13], [29, 12], 1, 2, 64], [[0, 12, 9, 44], [1, 2], 1, 0, 0], [[48, 60, 27, 58], [55, 49], 1, 0, 0]];
  for (const [A, B, t, v, d] of REF) {
    const b = _tb42Plateau(A, B), tour = t === 0 ? 'black' : 'white';
    await ctx.AbaTB42.charger(ctx.AbaTB42.morceauDe(b, tour, 5, 3));
    const r = ctx.AbaTB42.valeur(b, tour, 5, 3);
    assert.strictEqual(r.wdl, v === 1 ? 'WIN' : v === 2 ? 'LOSS' : 'DRAW', JSON.stringify([A, B, t]));
    assert.strictEqual(r.dtw, d);
  }
});

test('4v2 : garde-fous -- position d editeur aux compteurs non conformes, ou pas un 4 contre 2', () => {
  const b = _tb42Plateau([0, 4, 26, 60], [47, 54]);
  assert.strictEqual(ctx.AbaTB42.valeur(b, 'black', 0, 0), null);
  assert.strictEqual(ctx.AbaTB42.lire({ '0,0': 'black' }, null, null), null);
});

test('4v2 : le jeu rejoue lui-meme la victoire la plus longue -- 97 demi-coups, chaque coup choisi par la table', async () => {
  _tb42Place([0, 4, 26, 60], [47, 54], 'black');
  let couleur = 'black', n = 0;
  for (;;) {
    await ctx._tb42Charger(couleur);
    const m = ctx._tb42MeilleurCoup(couleur);
    assert.ok(m, 'coup au demi-coup ' + (n + 1));
    ctx.applyMove(m, couleur); n++;
    const blanches = Object.values(ctx.board).filter(v => v === 'white').length;
    if (blanches <= 1) break;
    assert.ok(n < 120, 'la partie aurait du finir');
    couleur = couleur === 'black' ? 'white' : 'black';
  }
  assert.strictEqual(n, 97);
});

test('4v2 : verdict affiche -- consultation, puis "les Noirs gagnent en 97 demi-coups"', async () => {
  _tb42Place([0, 4, 26, 60], [47, 54], 'black');
  ctx.AbaTB42.oublier(); await ctx.AbaTB42.preparer();
  assert.match(ctx._tb42Verdict(), /consultation/);
  await ctx._tb42Charger('black');
  assert.strictEqual(ctx._tb42Verdict(), 'Finale 4 contre 2 : les Noirs gagnent en 97 demi-coups');
  ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0);           // compteurs d'editeur
  assert.strictEqual(ctx._tb42Verdict(), null);
});

test('4v2 : l IA joue le coup parfait (hors niveau facile), et l IA habituelle si la table est indisponible', async () => {
  _tb42Place([0, 4, 26, 60], [47, 54], 'black');
  await ctx._tb42Charger('black');
  const attendu = ctx._tb42MeilleurCoup('black');
  let joue = null; const sauve = { a: ctx.aiColor, e: ctx.executeAIMove };
  ctx.aiColor = () => 'black'; ctx.executeAIMove = m => { joue = m; };
  ctx.aiDifficulty = 'medium'; ctx._tb42Indispo = false;
  ctx.aiMove();
  assert.ok(joue && JSON.stringify(joue.cells) === JSON.stringify(attendu.cells) && joue.dir.q === attendu.dir.q && joue.dir.r === attendu.dir.r);
  ctx.aiColor = sauve.a; ctx.executeAIMove = sauve.e;
});

test('4v2 : adresse -> position -> adresse (tirage des positions du Trainer)', async () => {
  await ctx.AbaTB42.preparer();
  let seed = 5150; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let n = 0; n < 500; n++) {
    const s = new Set(); while (s.size < 6) s.add(Math.floor(rnd() * 61));
    const a = [...s], t = rnd() < 0.5 ? 0 : 1, ad = ctx.AbaTB42.adresse(a.slice(0, 4), a.slice(4), t);
    const p = ctx.AbaTB42.positionDe(ad.morceau, ad.decalage);
    assert.ok(p && p.trait === t);
    assert.strictEqual(ctx.AbaTB42.adresse(p.A, p.B, p.trait).index, ad.index);
  }
});

test('Trainer 4v2 : position tiree (gain en 9 a 25), coup optimal salue, defense parfaite', async () => {
  ['drawPuzzleBoardInteractive', 'initPuzzleInteraction', 'showToast', 'animatePuzzleEjection', 'showPuzzleResult'].forEach(n => { ctx[n] = () => {}; });
  for (let essai = 0; essai < 3; essai++) {
    await ctx.loadTablebase42Puzzle();
    assert.strictEqual(ctx.currentPuzzleIdx, -4);
    const d0 = ctx._tb42PuzzleDtw;
    assert.ok(d0 >= 9 && d0 <= 25 && (d0 & 1));
    const vals = Object.values(ctx.puzzleBoard);
    assert.strictEqual(vals.filter(v => v === 'black').length, 4); assert.strictEqual(vals.filter(v => v === 'white').length, 2);
    assert.strictEqual(ctx.AbaTB42.valeur(ctx.puzzleBoard, 'black', 5, 3).dtw, d0);
    const m = ctx._tb42MeilleurCoup('black', ctx.puzzleBoard, 5, 3);
    const avant = JSON.parse(JSON.stringify(ctx.puzzleBoard));
    ctx._tb42Avec(ctx.puzzleBoard, 5, 3, () => ctx.applyMove(m, 'black'));
    await ctx.tb42SeqHandleMove(avant, { valid: true, ejected: false });
    if (ctx.currentPuzzleIdx === -4) assert.strictEqual(ctx._tb42PuzzleDtw, d0 - 2);   // optimal, puis defense parfaite
    else assert.strictEqual(ctx.currentPuzzleIdx, -3);                                // la defense a ejecte : 3 contre 2
  }
});

test('Trainer 4v2 : un coup qui laisse echapper le gain est refuse, la position rendue', async () => {
  // Position trouvee par le solveur (mode "perdant") : gain en 17, mais un coup noir
  // laisse aux Blancs une ejection vers un 3 contre 2 nul.
  const pb = _tb42Plateau([0, 1, 2, 6], [5, 11]);
  ctx.puzzleBoard = pb; ctx.currentPuzzleIdx = -4; ctx._tb42PuzzleDtw = 17;
  await ctx._tb42Charger('black', pb, 5, 3);
  assert.strictEqual(ctx.AbaTB42.valeur(pb, 'black', 5, 3).dtw, 17);
  const suites = ctx._tb42Avec(pb, 5, 3, () => ctx._tb42Suites('black'));
  const mauvais = suites.find(s => { const v = ctx.AbaTB42.valeur(s.apres, 'white', 5, 3); return v && v.wdl !== 'LOSS'; });
  assert.ok(mauvais, 'le coup perdant existe');
  const avant = JSON.parse(JSON.stringify(pb)); ctx.puzzleBoard = mauvais.apres; ctx.puzzleMovesMade = 1;
  await ctx.tb42SeqHandleMove(avant, { valid: true, ejected: false });
  assert.deepStrictEqual(ctx.puzzleBoard, avant);
  assert.strictEqual(ctx.puzzleMovesMade, 0);
  assert.strictEqual(ctx.currentPuzzleIdx, -4);
});

/* ─── 30. Deuxieme partie KAAH (01/10/2026), et carte de chaleur des parties importees ─── */

test('KAAH 01/10/2026 : se rejoue en entier (84 demi-coups), Blancs 6 a 3, position finale = code affiche par KAAH', () => {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser','resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  const i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-10-01');
  assert.ok(i >= 0);
  ctx.loadRefGame(i);
  assert.strictEqual(ctx.boardSnapshots.length, 84);
  assert.strictEqual(ctx.CapturedByWhite.get(), 6); assert.strictEqual(ctx.CapturedByBlack.get(), 3);
  // code KAAH de la position finale : 1re moitie = noires, chiffre de tete = billes ejectees
  const code = '6a2b3e7f57g8h89_3c2d235e12f3g456h4', attendu = [];
  code.split('_').forEach((m, k) => { let r = null; for (const ch of m.replace(/^\d+/, '')) { if (/[a-i]/.test(ch)) r = ch; else attendu.push(r + ch + (k ? 'w' : 'b')); } });
  const nous = [];
  for (const [kk, v] of Object.entries(ctx.boardSnapshots[83].board)) if (v) { const [r, cc] = kk.split(',').map(Number); nous.push(String(ctx.coordToABAPRO(r, cc)) + (v === 'white' ? 'w' : 'b')); }
  assert.deepStrictEqual(nous.sort(), attendu.sort());
});

const _texteKaah2 = '# 2026-10-01 · Belgian Daisy · Blanc gagne (6 éjections) · KAI++ niveau 8 (agressif v2, 30 s) vs ocj94\n1.i9h8 a5b5 2.i8h7 a4b4 3.h7g6 i5h4 4.h8g7 b4c4 5.a1b1 g3g5f2 6.c1c3d1 b5c5 7.f5g5 i5h4 8.g6g5 c5d5 9.g5g4 i6h6 10.d1e2 b6c6 11.d2e2 f4f3 12.a2b2 f2f3 13.b3c3 c6d6 14.b1d3c1 d5e5 15.e2d2 f3f4 16.g7f7 d6d5 17.h5g4 f6e5 18.b2b1 d4e4 19.f3e3 e5e4 20.d2d3 h6g6 21.d3d4 e3d3 22.d5d4 d6d5 23.d4d3 h4h5 24.d3d2 c3c4d3 25.d2e3 f5e4 26.b1a1b2 g5f4 27.d1e2 h5g5 28.d2e2 e4f5 29.f2e1 f6f5 30.e1e2 f5f4 31.g3g4h4 f2f3 32.c1d2 f5g5 33.i5i6 e4f4 34.i6h6 f4g4 35.d2e3 d4d5e4 36.h6h7 e6e5 37.e1e2d1 e4e5d4 38.d1e1 h5g4 39.b2b3 d4d3 40.d1c1 e3d2 41.h7h8 c1d2 42.f4f5 e3e2\n';
const _somme = hm => Object.values(hm || {}).reduce((a, b) => a + b, 0);
function _preparerImport(texte, pseudo) {
  const els = {}, origine = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] || (els[id] = { value: '', textContent: '', style: {} }));
  els['bulk-history-text'] = { value: texte, style: {} }; els['bulk-history-pseudo'] = { value: pseudo, style: {} };
  els['bulk-history-status'] = { textContent: '', style: {} };
  return { els, restaurer: () => { ctx.document.getElementById = origine; } };
}

test('carte de chaleur : une partie importee (la tienne) l alimente comme une partie jouee, une seule fois', () => {
  ctx._renderHistoryList = () => {};
  ctx.localStorage.removeItem(ctx.GAME_HISTORY_KEY);
  ctx.progress.heatmaps = {};
  const r = ctx._parseBulkHistoryText(_texteKaah2, 'ocj94'), e = r[0].entry;
  // attendu : les cases de depart des billes deplacees par les Blancs, coup par coup
  const g = ctx.gameCodeParse(e.code);
  const attendu = g.moves.filter((m, k) => k % 2 === 1).reduce((a, m) => a + m.cells.length, 0);
  const io = _preparerImport(_texteKaah2, 'ocj94');
  try {
    ctx._doBulkHistoryImport();
    assert.match(io.els['bulk-history-status'].textContent, /1 partie importée.*1 ajoutée à ta carte de chaleur/);
    assert.strictEqual(_somme(ctx.progress.heatmaps['me_white']), attendu);
    assert.strictEqual(_somme(ctx.progress.heatmaps['me_white@belgian']), attendu);
    assert.strictEqual(_somme(ctx.progress.heatmaps['me_black']), 0, 'les coups noirs (l IA) ne sont pas les tiens');
    // reimport : doublon, rien n'est recompte
    ctx._doBulkHistoryImport();
    assert.match(io.els['bulk-history-status'].textContent, /déjà présente/);
    assert.doesNotMatch(io.els['bulk-history-status'].textContent, /carte de chaleur/);
    assert.strictEqual(_somme(ctx.progress.heatmaps['me_white']), attendu);
  } finally { io.restaurer(); }
});

test('carte de chaleur : une partie importee AVANT ce changement est rattrapee une fois au reimport ; une partie consultee jamais', () => {
  ctx._renderHistoryList = () => {};
  ctx.progress.heatmaps = {};
  const e = ctx._parseBulkHistoryText(_texteKaah2, 'ocj94')[0].entry;   // importee "a l'ancienne" : sans marque chaleur
  ctx.localStorage.setItem(ctx.GAME_HISTORY_KEY, JSON.stringify([e]));
  const io = _preparerImport(_texteKaah2, 'ocj94');
  try {
    ctx._doBulkHistoryImport();
    assert.match(io.els['bulk-history-status'].textContent, /1 ajoutée à ta carte de chaleur/);
    const apres1 = _somme(ctx.progress.heatmaps['me_white']); assert.ok(apres1 > 0);
    ctx._doBulkHistoryImport();
    assert.strictEqual(_somme(ctx.progress.heatmaps['me_white']), apres1, 'pas une seconde fois');
  } finally { io.restaurer(); }
  // partie consultee (ton pseudo n'y figure pas) : jamais dans ta carte
  ctx.progress.heatmaps = {};
  const consultee = ctx._parseBulkHistoryText(_texteKaah2, 'quelqu_un')[0].entry;
  assert.ok(consultee.spectateur);
  assert.strictEqual(ctx._chaleurDepuisImport(consultee), 0);
  assert.strictEqual(_somme(ctx.progress.heatmaps['me_white']) + _somme(ctx.progress.heatmaps['me_black']), 0);
});

/* ─── 31. Niveaux de l'IA numerotes de 1 a 10 ─── */

test('niveaux : 10 niveaux de plus en plus forts ; les 6 anciens conserves a l identique sous leur numero', () => {
  const C = ctx.AI_DIFFICULTY_CONFIG;
  const prof = [], temps = [];
  for (let n = 1; n <= 10; n++) { const c = C[String(n)]; assert.ok(c && c.label, 'niveau ' + n); prof.push(c.depth); temps.push(c.time); }
  for (let n = 1; n < 10; n++) {
    assert.ok(prof[n] >= prof[n - 1] && temps[n] > temps[n - 1], 'niveau ' + (n + 1) + ' au moins aussi fort que ' + n);
  }
  // anciens niveaux : exactement les memes reglages (profondeur, temps), simplement renumerotes
  const anciens = { easy: [1, 200, 1], medium: [2, 600, 3], advanced: [3, 1200, 4], hard: [4, 2500, 5], master: [6, 5000, 7], minimax: [8, 3600000, 10] };
  for (const [k, [d, ms, n]] of Object.entries(anciens)) {
    assert.strictEqual(C[k], C[String(n)], k + ' -> niveau ' + n);
    assert.deepStrictEqual([C[k].depth, C[k].time], [d, ms], k);
    assert.strictEqual(ctx._niveauIA(k), n);
  }
  assert.ok(C['1'].hasard && !C['2'].hasard, 'seul le niveau 1 joue avec du hasard');
  assert.strictEqual(ctx._niveauIA('7'), 7); assert.strictEqual(ctx._niveauIA('n\'importe'), null);
});

test('niveaux : ecran de configuration a 10 boutons numerotes, plus aucun ancien nom de niveau', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  const bloc = src.slice(src.indexOf('id="setup-diff"'), src.indexOf('id="setup-diff-info"'));
  const valeurs = [...bloc.matchAll(/setupPick\('diff','(\w+)'/g)].map(m => m[1]);
  assert.deepStrictEqual(valeurs, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  assert.doesNotMatch(bloc, /Facile|Moyen|Avancé|Expert|Maître|Minimax/);
});

test('niveaux : l historique affiche le numero, y compris pour les anciennes parties (« Expert » -> Niveau 5)', () => {
  assert.match(ctx._historyOpponentLabel({ mode: 'ai', aiStyle: 'auto', aiDiff: 'hard' }), /— Niveau 5$/);
  assert.match(ctx._historyOpponentLabel({ mode: 'ai', aiStyle: 'auto', aiDiff: 'minimax' }), /— Niveau 10$/);
  assert.match(ctx._historyOpponentLabel({ mode: 'ai', aiStyle: 'auto', aiDiff: '9' }), /— Niveau 9$/);
});

test('niveaux : le niveau 1 (comme l ancien « Facile ») joue tout de suite, au hasard parmi les 4 premiers coups', () => {
  ctx.initBoardState(); ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0); ctx.GameOver.set(false);
  // hors des livres d'ouvertures (20 demi-coups deja joues, sans position) et sans l'historique
  // laisse par les tests precedents : seul le tirage du niveau 1 decide
  const sauve = { a: ctx.aiColor, e: ctx.executeAIMove, s: ctx.boardSnapshots, r: ctx._coupRetourEnArriere };
  ctx.boardSnapshots = Array.from({ length: 20 }, () => ({}));
  require('vm').runInContext('_bookNode = null', ctx);
  try {
    const cle = m => JSON.stringify([m.cells, m.dir]);
    const tries = () => ctx.getAllMovesForColor('white').sort((a, b) => (a.code || 9) - (b.code || 9)).map(cle);
    for (const niv of ['1', 'easy']) {
      let joue = null; ctx.aiColor = () => 'white'; ctx.executeAIMove = m => { joue = m; };
      ctx.aiDifficulty = niv; ctx.aiMove();
      assert.ok(joue, niv + ' : coup joue immediatement');
      assert.ok(tries().slice(0, 4).includes(cle(joue)), niv + ' : parmi les 4 premiers');
    }
    // v2.60 : jamais un coup qui revient en arriere -- les 4 premiers qui ne le font pas
    const T = tries(), retours = new Set(T.slice(0, 3));
    ctx._coupRetourEnArriere = m => retours.has(cle(m));
    for (let k = 0; k < 20; k++) {
      let joue = null; ctx.executeAIMove = m => { joue = m; };
      ctx.aiDifficulty = '1'; ctx.aiMove();
      assert.ok(T.slice(3, 7).includes(cle(joue)), 'parmi les 4 premiers qui ne reviennent pas en arriere');
    }
  } finally {
    ctx.aiColor = sauve.a; ctx.executeAIMove = sauve.e; ctx.boardSnapshots = sauve.s; ctx._coupRetourEnArriere = sauve.r; ctx.aiDifficulty = '3';
  }
});

/* ─── 32. Nulle : proposition reelle (IA, meme ecran, a distance) et triple repetition ─── */
function _nulleReset(mode) {
  ctx.currentLayout = 'standard'; ctx._replayStartBoard = null;   // disposition fixe : les tests precedents en changent
  ctx.initBoardState(); ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0); ctx.GameOver.set(false);
  ctx.boardSnapshots = []; ctx.MoveCount.set(0); ctx.CurrentTurn.set('black'); ctx.GameMode.set(mode || 'ai');
  ctx._nulleRefuseeAuCoup = -99; ctx.localStorage.removeItem(ctx.GAME_HISTORY_KEY);
  ctx.replayMode = false; ctx.variantMode = false; ctx.botDuelMode = false;   // une vraie partie en cours
  ['showToast', 'drawBoard', 'renderStyleCard', 'renderHeatmapCard', 'updateHeroStats', 'notifierSiAbsent', 'onGamePlayed'].forEach(n => { ctx[n] = () => {}; });
}
// joue un coup sur le vrai plateau et l'enregistre comme le jeu (instantane + compteur)
function _nulleJouer(m, couleur) {
  ctx.applyMove(m, couleur);
  ctx.boardSnapshots.push({ board: JSON.parse(JSON.stringify(ctx.board)), moveInfo: { cells: m.cells.slice(), dir: m.dir, type: m.info.type, ejection: !!m.info.ejection } });
  ctx.MoveCount.inc(); ctx.CurrentTurn.set(couleur === 'black' ? 'white' : 'black');
}
// coup designe par sa case et sa direction, cherche sur la position COURANTE
function _coup(couleur, rc, dir) {
  return ctx.getAllMovesForColor(couleur).find(x => x.cells.length === 1 && x.cells[0].r === rc.r && x.cells[0].c === rc.c && x.dir.q === dir.q && x.dir.r === dir.r);
}
function _allerRetour(couleur) {   // une bille qui avance d'un pas puis revient
  const m = ctx.getAllMovesForColor(couleur).find(x => x.cells.length === 1 && x.info.type === 'move');
  const a = ctx.rcToAxial(m.cells[0].r, m.cells[0].c), dest = ctx.axialToRc(a.q + m.dir.q, a.r + m.dir.r);
  return { depart: m.cells[0], dest: dest, dir: m.dir, inverse: { q: -m.dir.q, r: -m.dir.r } };
}

test('nulle : le bouton propose vraiment la nulle (plus de faux message)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert.doesNotMatch(src, /showToast\('🤝 Demande de nulle envoyée'\)/);
  assert.match(src, /data-click="proposerNulle\(\)"/);
});

test('nulle : triple repetition jouee coup par coup -- 3e retour de la meme position, meme camp au trait', () => {
  _nulleReset('local'); ctx._replayStartBoard = null;
  const n = _allerRetour('black'), b = _allerRetour('white');
  let nulle = false, plis = 0;
  for (let tour = 0; tour < 4 && !nulle; tour++) {
    for (const [c, rc, dir] of [['black', n.depart, n.dir], ['white', b.depart, b.dir], ['black', n.dest, n.inverse], ['white', b.dest, b.inverse]]) {
      const m = _coup(c, rc, dir); assert.ok(m, 'coup ' + (plis + 1));
      _nulleJouer(m, c); plis++;
      if (ctx._verifierRepetition()) { nulle = true; break; }
    }
  }
  assert.ok(nulle, 'nulle constatee');
  // la position de depart revient aux demi-coups 4 et 8 : avec le depart lui-meme, 3 fois
  // au 8e demi-coup -- avant la position qui suit le 1er coup noir (1, 5 et 9)
  assert.strictEqual(plis, 8, 'au 3e retour, position de depart comprise');
  assert.ok(ctx.GameOver.get());
  const h = ctx.getGameHistory()[0];
  assert.strictEqual(h.winner, null); assert.strictEqual(h.reason, 'repetition');
  assert.match(ctx._historyResultBadge({ mode: 'ai', winner: null }), /Nulle/);
});

test('nulle : une position revenue avec l AUTRE camp au trait ne compte pas', () => {
  _nulleReset('local');
  const cle = ctx._repKeyOf(ctx.board), autre = JSON.parse(JSON.stringify(ctx.board));
  // meme plateau aux instantanes 0, 2, 4... (camp au trait different de l'instantane courant)
  for (let k = 0; k < 9; k++) ctx.boardSnapshots.push({ board: k % 2 === 0 ? JSON.parse(JSON.stringify(ctx.board)) : autre });
  ctx.board = autre; ctx.boardSnapshots[8] = { board: autre };
  const comptes = [];
  for (let k = 8; k >= 0; k -= 2) comptes.push(ctx._repKeyOf(ctx.boardSnapshots[k].board) === ctx._repKeyOf(ctx.board));
  assert.ok(comptes.length >= 3);
  ctx.boardSnapshots = [];
  for (let k = 0; k < 9; k++) ctx.boardSnapshots.push({ board: { '0,0': k % 2 ? 'white' : 'black' } });   // la position "A" revient 5 fois, mais aux indices pairs
  ctx.board = { '0,0': 'white' };  ctx.boardSnapshots.push({ board: { '0,0': 'white' } });                // courant : indice 9 (impair) -> 'white' aux indices impairs : 1,3,5,7,9
  assert.strictEqual(ctx._verifierRepetition(), true, 'meme parite : nulle');
  _nulleReset('local');
  for (let k = 0; k < 9; k++) ctx.boardSnapshots.push({ board: { '0,0': k % 2 ? 'white' : 'black' } });
  ctx.board = { '0,0': 'black' }; ctx.boardSnapshots.push({ board: { '0,1': 'black' } });             // courant different : aucune repetition
  assert.strictEqual(ctx._verifierRepetition(), false);
  assert.ok(!ctx.GameOver.get());
});

test('nulle contre l IA : trop tot, refus quand elle mene, acceptation quand elle est derriere', () => {
  _nulleReset('ai'); const sauve = ctx.aiColor; ctx.aiColor = () => 'white';
  let msg = ''; ctx.showToast = m => { msg = m; };
  ctx.MoveCount.set(5); ctx.proposerNulle();
  assert.match(msg, /refuse la nulle : trop tôt/); assert.ok(!ctx.GameOver.get());
  ctx.MoveCount.set(30); ctx._nulleRefuseeAuCoup = -99; ctx.CapturedByWhite.set(2); ctx.CapturedByBlack.set(0);   // l'IA (Blancs) mene
  ctx.proposerNulle(); assert.match(msg, /elle mène aux éjections/); assert.ok(!ctx.GameOver.get());
  ctx.MoveCount.set(33); ctx.proposerNulle(); assert.match(msg, /vient de refuser/);                           // anti-harcelement
  ctx.MoveCount.set(40); ctx.CapturedByWhite.set(0); ctx.CapturedByBlack.set(2);                                // l'IA est derriere
  _nulleJouer(ctx.getAllMovesForColor('black').find(x => x.info.type === 'move'), 'black');                    // un coup, pour l'historique
  ctx.MoveCount.set(41); ctx.proposerNulle();
  assert.ok(ctx.GameOver.get(), 'l IA accepte');
  assert.strictEqual(ctx.getGameHistory()[0].reason, 'accord');
  ctx.aiColor = sauve;
});

test('nulle a deux sur le meme ecran : l autre joueur accepte ou refuse', () => {
  _nulleReset('local'); _nulleJouer(ctx.getAllMovesForColor('black').find(x => x.info.type === 'move'), 'black');
  let question = ''; ctx.confirm = q => { question = q; return false; };
  ctx.proposerNulle();
  assert.match(question, /Les Blancs proposent la nulle[\s\S]*Les Noirs acceptent-ils/); assert.ok(!ctx.GameOver.get());
  ctx.confirm = () => true; ctx.proposerNulle(); assert.ok(ctx.GameOver.get());
});

test('nulle a distance : la proposition part chez l adversaire, qui repond', () => {
  _nulleReset('local'); _nulleJouer(ctx.getAllMovesForColor('black').find(x => x.info.type === 'move'), 'black');
  const envoyes = []; ctx._rtcChannel = { readyState: 'open', send: m => envoyes.push(m) };
  try {
    ctx.proposerNulle(); assert.deepStrictEqual(envoyes, ['NULLE:offre']); assert.ok(!ctx.GameOver.get(), 'pas de decision locale');
    ctx._rtcMessageNulle('NULLE:refuse'); assert.ok(!ctx.GameOver.get());
    ctx.confirm = () => true; ctx._rtcMessageNulle('NULLE:offre');                 // proposition recue, acceptee
    assert.strictEqual(envoyes[envoyes.length - 1], 'NULLE:accepte'); assert.ok(ctx.GameOver.get());
    ctx.GameOver.set(false); ctx._rtcMessageNulle('NULLE:accepte'); assert.ok(ctx.GameOver.get());
  } finally { ctx._rtcChannel = null; }
});

/* ─── 33. Fin de partie : le camp REEL du joueur (une victoire avec les Blancs comptait comme une defaite) ─── */
function _finPartie(opts) {
  const els = {}; const origine = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] || (els[id] = { textContent: '', classList: { add(){}, remove(){} }, style: {} }));
  // fonctions remplacees le temps du test, puis RETABLIES (sinon les tests suivants
  // heriteraient, par exemple, d'un historique qui n'enregistre plus rien)
  const _noms = ['showToast', 'soundWin', 'renderStyleCard', 'renderHeatmapCard', 'updateHeroStats', 'notifierSiAbsent', 'stopGameTimer', 'clearSavedGame', '_recordGameHistory', 'winIntegrityOK'];
  const _orig = {}; _noms.forEach(n => { _orig[n] = ctx[n]; ctx[n] = () => {}; });
  ctx.winIntegrityOK = () => true;
  let joue = null, badge = null;
  const sauveO = ctx.onGamePlayed, sauveB = ctx.awardBadge;
  ctx.onGamePlayed = r => { joue = r; }; ctx.awardBadge = b => { badge = b; };
  ctx.GameMode.set(opts.mode || 'ai'); ctx.HumanColor.set(opts.humain || 'black'); ctx.kidsMode = !!opts.enfant;
  ctx.MoveCount.set(40); ctx.GameOver.set(false);
  ctx.CapturedByBlack.set(opts.cN || 0); ctx.CapturedByWhite.set(opts.cB || 0);
  try { ctx.triggerWin(opts.gagnant, opts.raison); }
  finally { ctx.document.getElementById = origine; ctx.onGamePlayed = sauveO; ctx.awardBadge = sauveB; ctx.kidsMode = false; _noms.forEach(n => { ctx[n] = _orig[n]; }); }
  return { titre: els['win-title'].textContent, texte: els['win-sub'].textContent, victoire: joue, badge };
}

test('fin de partie : tu gagnes AVEC LES BLANCS -> « Victoire ! », comptee comme une victoire', () => {
  const r = _finPartie({ humain: 'white', gagnant: 'white', cB: 6, cN: 2 });
  assert.strictEqual(r.titre, 'Victoire !'); assert.match(r.texte, /Vous avez éjecté 6 billes adverses/);
  assert.strictEqual(r.victoire, true, 'ELO / XP / serie : une victoire');
});

test('fin de partie : tu perds avec les Blancs -> « Défaite… », comptee comme une defaite', () => {
  const r = _finPartie({ humain: 'white', gagnant: 'black', cN: 6, cB: 1 });
  assert.strictEqual(r.titre, 'Défaite…'); assert.strictEqual(r.victoire, false);
});

test('fin de partie : avec les Noirs, rien ne change (non-regression)', () => {
  assert.strictEqual(_finPartie({ humain: 'black', gagnant: 'black', cN: 6 }).titre, 'Victoire !');
  const p = _finPartie({ humain: 'black', gagnant: 'white', cB: 6 });
  assert.strictEqual(p.titre, 'Défaite…'); assert.strictEqual(p.victoire, false);
});

test('fin de partie : un abandon n est plus decrit comme « 6 billes ejectees »', () => {
  const r = _finPartie({ humain: 'black', gagnant: 'white', raison: 'resign', cN: 1, cB: 2 });
  assert.strictEqual(r.titre, 'Défaite…'); assert.strictEqual(r.texte, 'Vous avez abandonné.');
  assert.strictEqual(_finPartie({ humain: 'white', gagnant: 'white', raison: 'resign', cB: 2 }).texte, 'Votre adversaire a abandonné.');
});

test('fin de partie : a deux sur le meme ecran, le camp gagnant (ni victoire ni defaite)', () => {
  const r = _finPartie({ mode: 'local', gagnant: 'white', cB: 6 });
  assert.strictEqual(r.titre, 'Les Blancs gagnent !'); assert.match(r.texte, /Les Blancs ont éjecté 6 billes/);
});

test('fin de partie : mode Enfant et badge Blanchissage suivent aussi le camp reel', () => {
  assert.strictEqual(_finPartie({ humain: 'white', gagnant: 'white', cB: 6, enfant: true }).titre, 'Bravo, tu as gagné ! 🎉');
  assert.strictEqual(_finPartie({ humain: 'white', gagnant: 'white', cB: 6, cN: 0 }).badge, 'shutout', '6-0 avec les Blancs');
  assert.strictEqual(_finPartie({ humain: 'white', gagnant: 'white', cB: 6, cN: 1 }).badge, null);
});

test('nulle : comptee dans la progression (partie jouee, nulle), ELO neutre', () => {
  ctx.initBoardState(); ctx.GameOver.set(false); ctx.MoveCount.set(30); ctx.GameMode.set('local');
  const _noms = ['showToast', 'drawBoard', 'renderStyleCard', 'renderHeatmapCard', 'updateHeroStats', 'notifierSiAbsent', '_recordGameHistory', 'clearSavedGame', 'stopGameTimer'];
  const _orig = {}; _noms.forEach(n => { _orig[n] = ctx[n]; ctx[n] = () => {}; });
  let joue = null; const sauve = ctx.onGamePlayed; ctx.onGamePlayed = r => { joue = r; };
  try { ctx._declarerNulle('accord'); } finally { ctx.onGamePlayed = sauve; _noms.forEach(n => { ctx[n] = _orig[n]; }); }
  assert.strictEqual(joue, 'draw');
});

/* ─── 34. Pendules : Chrono, Bonus, Delai, bonus par ejection, duree de chaque coup ─── */
function _pendule(code) {
  ctx.GameMode.set('ai'); ctx.HumanColor.set('black'); ctx.GameOver.set(false); ctx.timerPaused = false;
  ctx.replayMode = false; ctx.botDuelMode = false; ctx._tourneyMatch = null;
  ['playSfx', 'showToast'].forEach(n => { ctx[n] = () => {}; });
  const k = ctx._appliquerCadence(code);
  ctx.myTime = k.base; ctx.oppTime = k.base; ctx.CurrentTurn.set('black');
  return k;
}

test('pendules : lecture des codes -- les anciennes cadences inchangees, les nouveaux modes reconnus', () => {
  const L = v => { const k = ctx._lireCadence(v); return [k.mode, k.base, k.inc, k.delai, k.ej]; };
  assert.deepStrictEqual(L(''), ['libre', 0, 0, 0, 0]);
  assert.deepStrictEqual(L('300+3'), ['bonus', 300, 3, 0, 0], 'ancienne cadence : meme sens');
  assert.deepStrictEqual(L('1200+10'), ['bonus', 1200, 10, 0, 0]);
  assert.deepStrictEqual(L('C'), ['chrono', 0, 0, 0, 0]);
  assert.deepStrictEqual(L('D300+5'), ['delai', 300, 0, 5, 0]);
  assert.deepStrictEqual(L('D300+5e10'), ['delai', 300, 0, 5, 10]);
  assert.deepStrictEqual(L('600+5e15'), ['bonus', 600, 5, 0, 15]);
  assert.deepStrictEqual(L('n importe quoi'), ['libre', 0, 0, 0, 0]);
  assert.strictEqual(ctx._decrireCadence('D300+5e10'), '5 min, délai de 5 s par coup, + 10 s par éjection');
});

test('pendules : Bonus (comportement historique) -- decompte et +bonus apres le coup', () => {
  _pendule('60+5');
  for (let i = 0; i < 3; i++) ctx.tickTimers();
  assert.strictEqual(ctx.myTime, 57);
  ctx.boardSnapshots = [{ moveInfo: { ejection: false } }]; ctx._clockInc('black');
  assert.strictEqual(ctx.myTime, 62);
});

test('pendules : Delai -- les secondes offertes ne sont pas decomptees, a chaque coup', () => {
  _pendule('D60+3');
  for (let i = 0; i < 3; i++) ctx.tickTimers();
  assert.strictEqual(ctx.myTime, 60, 'les 3 premieres secondes sont offertes');
  ctx.tickTimers(); ctx.tickTimers();
  assert.strictEqual(ctx.myTime, 58, 'puis le temps est decompte');
  ctx.boardSnapshots = [{ moveInfo: { ejection: false } }]; ctx._clockInc('black'); ctx.CurrentTurn.set('white');
  assert.strictEqual(ctx.myTime, 58, 'le delai n ajoute pas de temps');
  for (let i = 0; i < 4; i++) ctx.tickTimers();
  assert.strictEqual(ctx.oppTime, 59, 'l adversaire a lui aussi ses 3 secondes offertes');
});

test('pendules : bonus par ejection, en Bonus comme en Delai', () => {
  _pendule('D60+3e10');
  ctx.boardSnapshots = [{ moveInfo: { ejection: true } }]; ctx._clockInc('black');
  assert.strictEqual(ctx.myTime, 70);
  _pendule('60+2e10');
  ctx.boardSnapshots = [{ moveInfo: { ejection: true } }]; ctx._clockInc('white');
  assert.strictEqual(ctx.oppTime, 72, 'bonus par coup + bonus par ejection');
});

test('pendules : Chrono -- le temps de chaque joueur monte, jamais de drapeau', () => {
  _pendule('C'); let tombe = false; const sauve = ctx._flagFall; ctx._flagFall = () => { tombe = true; };
  for (let i = 0; i < 4; i++) ctx.tickTimers();
  ctx.CurrentTurn.set('white'); ctx.tickTimers(); ctx.tickTimers();
  assert.deepStrictEqual([ctx.myTime, ctx.oppTime], [4, 2]); assert.ok(!tombe);
  ctx._flagFall = sauve;
});

test('pendules : en Delai, le drapeau tombe quand le temps est epuise apres le delai', () => {
  _pendule('D60+2'); ctx.myTime = 1; ctx._delaiRestant = 0;
  let perdant = null; const sauve = ctx._flagFall; ctx._flagFall = c => { perdant = c; };
  ctx.tickTimers();
  assert.strictEqual(perdant, 'black'); ctx._flagFall = sauve;
});

test('pendules : la duree de chaque coup joue en direct est gardee et affichee', () => {
  _pendule('300+3');
  const els = {}; const origine = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] || (els[id] = { innerHTML: '', textContent: '', classList: { add(){}, remove(){}, toggle(){} }, style: {} }));
  try {
    ctx.boardSnapshots = [{ moveInfo: { ejection: false } }];
    ctx._debutCoupMs = Date.now() - 12000; ctx._clockInc('black');
    assert.strictEqual(ctx.boardSnapshots[0].duree, 12);
    assert.strictEqual(ctx._dureeDernierCoup.black, 12);
    assert.match(els['clock-bottom-who'].innerHTML, /⏱ 12 s/);
  } finally { ctx.document.getElementById = origine; }
});

test('pendules : le formulaire « Personnaliser » construit le bon code', () => {
  const els = { 'cad-mode': { value: 'delai' }, 'cad-base': { value: '10' }, 'cad-x': { value: '5' }, 'cad-ej': { value: '10' } };
  const origine = ctx.document.getElementById;
  ctx.document.getElementById = id => els[id] || null;
  try {
    assert.strictEqual(ctx._cadencePersoCode(), 'D600+5e10');
    els['cad-mode'].value = 'bonus'; els['cad-ej'].value = '0';
    assert.strictEqual(ctx._cadencePersoCode(), '600+5');
  } finally { ctx.document.getElementById = origine; }
});

/* ─── 35. Troisieme partie KAAH (02/10/2026) ─── */
test('KAAH 02/10/2026 : se rejoue en entier (216 demi-coups), Blancs 6 a 5, position finale = code affiche par KAAH', () => {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser','resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  const i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-10-02');
  assert.ok(i >= 0);
  ctx.loadRefGame(i);
  assert.strictEqual(ctx.boardSnapshots.length, 216);
  assert.strictEqual(ctx.CapturedByWhite.get(), 6); assert.strictEqual(ctx.CapturedByBlack.get(), 5);
  const code = '6b5d2e3458f56_5b34c67d34567', attendu = [];
  code.split('_').forEach((m, k) => { let r = null; for (const ch of m.replace(/^\d+/, '')) { if (/[a-i]/.test(ch)) r = ch; else attendu.push(r + ch + (k ? 'w' : 'b')); } });
  const nous = [];
  for (const [kk, v] of Object.entries(ctx.boardSnapshots[215].board)) if (v) { const [r, cc] = kk.split(',').map(Number); nous.push(String(ctx.coordToABAPRO(r, cc)) + (v === 'white' ? 'w' : 'b')); }
  assert.deepStrictEqual(nous.sort(), attendu.sort());
});

/* ─── 36. Fichiers partages vers Abalassembly (Android : « Partager » ; ordinateur : « Ouvrir avec ») ─── */
test('manifeste : cible de partage (POST, fichiers .txt / .json) et gestion de fichiers, dans le perimetre de l app', () => {
  const m = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'manifest.json'), 'utf8'));
  const s = m.share_target;
  assert.ok(s && s.method === 'POST' && s.enctype === 'multipart/form-data');
  assert.strictEqual(s.action, 'partage');                 // relatif au manifeste : ./partage, dans le perimetre "."
  const f = s.params.files[0];
  assert.strictEqual(f.name, 'fichiers');
  assert.ok(f.accept.includes('text/plain') && f.accept.includes('.txt'));
  assert.ok(m.file_handlers && m.file_handlers[0].accept['text/plain'].includes('.txt'));
});

// sw.js execute dans un environnement simule (caches, fetch, evenements)
function _swSimule(enLigne) {
  const vm = require('vm'), fs = require('fs'), path = require('path');
  const magasins = new Map(), cles = u => new URL(typeof u === 'string' ? u : u.url, 'https://ocj94.github.io/Abalassembly/sw.js').href;
  const cache = nom => { if (!magasins.has(nom)) magasins.set(nom, new Map()); const m = magasins.get(nom);
    return { add: async u => { m.set(cles(u), new Response('page')); }, put: async (u, r) => { m.set(cles(u), r); },
             match: async u => (m.get(cles(u)) || undefined), delete: async u => m.delete(cles(u)) }; };
  const ecouteurs = {}, appelsReseau = [];
  const env = { self: null, caches: { open: async n => cache(n), keys: async () => [...magasins.keys()], delete: async n => magasins.delete(n),
                                      match: async u => { for (const m of magasins.values()) { const r = m.get(cles(u)); if (r) return r; } } },
    fetch: async req => { appelsReseau.push(req.url); if (!enLigne) throw new Error('hors ligne'); return new Response('frais : ' + req.url, { status: 200 }); },
    URL, Response, Request, FormData, File, Blob, console, Promise, String, JSON, setTimeout };
  env.self = { location: new URL('https://ocj94.github.io/Abalassembly/sw.js'), addEventListener: (t, f) => { ecouteurs[t] = f; }, skipWaiting() {}, clients: { claim: async () => {} } };
  vm.createContext(env); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), env);
  const lancer = async req => { let rep = null; ecouteurs.fetch({ request: req, respondWith: p => { rep = p; } }); return rep ? await rep : null; };
  return { lancer, magasins, appelsReseau, cache };
}

test('sw.js : un fichier partage est mis de cote, puis la page s ouvre sur ./?partage=1', async () => {
  const sw = _swSimule(true);
  const fd = new FormData(); fd.append('fichiers', new File(['# 2026-10-02 · Belgian Daisy · Blanc gagne\n1.i9h8 a5b5'], 'partie-kaah.txt', { type: 'text/plain' }));
  const rep = await sw.lancer(new Request('https://ocj94.github.io/Abalassembly/partage', { method: 'POST', body: fd }));
  assert.strictEqual(rep.status, 303);
  assert.strictEqual(rep.headers.get('location'), 'https://ocj94.github.io/Abalassembly/?partage=1');
  const enAttente = await (await sw.cache('abalassembly-partage').match('partage-en-attente')).json();
  assert.deepStrictEqual(enAttente.map(x => x.nom), ['partie-kaah.txt']);
  assert.match(enAttente[0].texte, /Blanc gagne/);
});

test('sw.js : reseau d abord pour le site, repli sur le cache hors ligne, autres domaines jamais interceptes', async () => {
  const sw = _swSimule(true);
  const r1 = await sw.lancer(new Request('https://ocj94.github.io/Abalassembly/tablebase/4v2/s000.bin.gz'));
  assert.match(await r1.text(), /^frais/);
  await new Promise(r => setTimeout(r, 0));
  const ps = await sw.lancer(new Request('https://playstrategy.org/api/stream/game/abc'));
  assert.strictEqual(ps, null, 'les flux PlayStrategy ne sont pas interceptes');
  // meme environnement, reseau coupe : le morceau deja vu vient du cache
  const horsLigne = _swSimule(false); horsLigne.magasins.set('abalassembly-v3', sw.magasins.get('abalassembly-v3'));
  const r2 = await horsLigne.lancer(new Request('https://ocj94.github.io/Abalassembly/tablebase/4v2/s000.bin.gz'));
  assert.match(await r2.text(), /^frais/, 'servi depuis le cache');
});

test('page : le fichier partage remplit la fenetre « Importer un historique » (rien n est importe sans confirmation)', async () => {
  const els = {}; const origine = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] || (els[id] = { value: '', textContent: '', style: {} }));
  let ouverte = 0, importe = 0; const sO = ctx.openBulkHistoryImportModal, sI = ctx._doBulkHistoryImport;
  ctx.openBulkHistoryImportModal = () => { ouverte++; }; ctx._doBulkHistoryImport = () => { importe++; };
  ctx.skipIntro = () => {};
  try {
    assert.ok(ctx._ouvrirImportAvecTextes([{ nom: 'partie-kaah.txt', texte: '# 2026-10-02 · Belgian Daisy\n1.i9h8 a5b5' }]));
    assert.strictEqual(ouverte, 1); assert.strictEqual(importe, 0, 'l utilisateur confirme lui-meme');
    assert.match(els['bulk-history-text'].value, /^# 2026-10-02/);
    assert.match(els['bulk-history-status'].textContent, /Reçu : partie-kaah\.txt/);
    // reprise depuis le cache, a l'ouverture sur ./?partage=1
    const stock = new Map([['partage-en-attente', new Response(JSON.stringify([{ nom: 'a.txt', texte: '# x\n1.i9h8' }]))]]);
    ctx.caches = { open: async () => ({ match: async k => stock.get(k), delete: async k => stock.delete(k) }) };
    ctx.location = { search: '?partage=1', pathname: '/Abalassembly/' }; let nettoye = null; ctx.history = { replaceState: (a, b, u) => { nettoye = u; } };
    assert.ok(await ctx._recupererPartageEnAttente());
    assert.strictEqual(nettoye, '/Abalassembly/'); assert.ok(!stock.has('partage-en-attente'), 'pris une seule fois');
    assert.strictEqual(ouverte, 2);
  } finally { ctx.document.getElementById = origine; ctx.openBulkHistoryImportModal = sO; ctx._doBulkHistoryImport = sI; }
});

/* ─── 37. Reflexion max de l'IA, reglable (vide = sans limite) ─── */
test('reflexion : le champ prend le temps habituel du niveau ; vide = sans limite ; grise au niveau 1', () => {
  const els = {}; const origine = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] || (els[id] = { value: '', textContent: '', disabled: false, style: {} }));
  try {
    ctx._setupCfg.diff = '5'; ctx._setupReflexionDefaut('5');
    assert.strictEqual(els['setup-reflexion'].value, '2.5'); assert.strictEqual(ctx._setupCfg.reflexion, 2.5);
    assert.doesNotMatch(els['setup-diff-info'].textContent, /Réflexion réglée/, 'inchange par defaut');
    els['setup-reflexion'].value = ''; ctx._setupReflexionMaj();
    assert.strictEqual(ctx._setupCfg.reflexion, ''); assert.match(els['setup-diff-info'].textContent, /sans limite/);
    els['setup-reflexion'].value = '7,5'; ctx._setupReflexionMaj();
    assert.strictEqual(ctx._setupCfg.reflexion, 7.5); assert.match(els['setup-diff-info'].textContent, /7,5 s au plus/);
    els['setup-reflexion'].value = '99999'; ctx._setupReflexionMaj(); assert.strictEqual(ctx._setupCfg.reflexion, 3600);
    ctx._setupCfg.diff = '10'; ctx._setupReflexionDefaut('10'); assert.strictEqual(els['setup-reflexion'].value, '', 'niveau 10 : deja sans limite');
    ctx._setupCfg.diff = '1'; ctx._setupReflexionDefaut('1'); assert.ok(els['setup-reflexion'].disabled, 'niveau 1 : coup immediat');
  } finally { ctx.document.getElementById = origine; }
});

test('reflexion : l IA recoit le temps choisi -- par defaut celui du niveau, vide = sans limite, hors tournoi', () => {
  // position sans livre d'ouvertures ni table de finale : 6 billes de chaque camp
  ctx.currentLayout = 'standard'; ctx.board = {};
  ['4,0','4,1','4,2','3,0','3,1','3,2'].forEach(k => ctx.board[k] = 'black');
  ['4,6','4,7','4,8','5,5','5,6','5,7'].forEach(k => ctx.board[k] = 'white');
  ctx.CapturedByBlack.set(8); ctx.CapturedByWhite.set(8); ctx.GameOver.set(false); ctx.GameMode.set('ai');
  ctx.MoveCount.set(40); ctx.replayMode = false; ctx._tourneyMatch = null;
  const sauve = { a: ctx.aiColor, r: ctx.requestAIMovePooled, s: ctx.showAIThinking };
  let params = null; ctx.aiColor = () => 'white'; ctx.showAIThinking = () => {};
  ctx.requestAIMovePooled = (p) => { params = p; return true; };
  const temps = (reflexion, niveau) => { params = null; ctx.aiDifficulty = niveau || '5'; ctx.aiReflexionMax = reflexion; ctx.aiMove(); return params && params.time; };
  try {
    assert.strictEqual(temps(null), 2500, 'niveau 5, temps habituel');
    assert.strictEqual(temps(''), 3600000, 'sans limite (plafond de securite 1 h)');
    assert.strictEqual(temps(7.5), 7500, '7,5 s au plus');
    assert.strictEqual(temps(0.5, '8'), 500, 'aussi aux niveaux eleves');
    ctx._tourneyMatch = { cfg: { depth: 3, time: 1200 } };
    assert.strictEqual(temps(30), 1200, 'les tournois gardent leurs propres reglages');
  } finally { ctx._tourneyMatch = null; ctx.aiReflexionMax = null; ctx.aiDifficulty = '3'; ctx.aiColor = sauve.a; ctx.requestAIMovePooled = sauve.r; ctx.showAIThinking = sauve.s; }
});

test('reflexion : les robots adversaires gardent le temps de leur niveau', () => {
  ctx.aiReflexionMax = 12; ctx.showToast = () => {};
  ctx.setBotDifficulty('3', { parentElement: { querySelectorAll: () => [] }, classList: { add(){} } });
  assert.strictEqual(ctx.aiReflexionMax, null);
});

/* ─── 38. Reflexion de l'IA : releve en partie et mesure sur le corpus ─── */
test('reflexion (releve) : chaque coup de l IA contre toi est note ; jamais en tournoi ni a deux', () => {
  ctx.localStorage.removeItem(ctx.STATS_REFLEXION_KEY);
  ctx.initBoardState(); ctx.GameMode.set('ai'); ctx._tourneyMatch = null; ctx.aiDifficulty = '6'; ctx.MoveCount.set(30);
  ctx._releverReflexion({ depth: 5, time: 3400, nodes: 170000 }, { time: 3500 });
  const l = JSON.parse(ctx.localStorage.getItem(ctx.STATS_REFLEXION_KEY));
  assert.strictEqual(l.length, 1);
  assert.deepStrictEqual([l[0].n, l[0].b, l[0].t, l[0].p, l[0].k, l[0].ph], [6, 3500, 3400, 5, 170000, 'milieu']);
  ctx._tourneyMatch = { cfg: {} }; ctx._releverReflexion({ depth: 3, time: 10 }, { time: 10 }); ctx._tourneyMatch = null;
  ctx.GameMode.set('local'); ctx._releverReflexion({ depth: 3, time: 10 }, { time: 10 }); ctx.GameMode.set('ai');
  assert.strictEqual(JSON.parse(ctx.localStorage.getItem(ctx.STATS_REFLEXION_KEY)).length, 1);
});

test('reflexion (releve) : resume par niveau -- medianes, profondeur max, positions par seconde', () => {
  const r = ctx._statsReflexionResume([
    { n: 5, t: 2000, p: 4, k: 100000 }, { n: 5, t: 2500, p: 5, k: 150000 }, { n: 5, t: 2400, p: 4, k: 120000 },
    { n: 8, t: 10000, p: 7, k: 900000 }]);
  assert.strictEqual(r.length, 2);
  assert.deepStrictEqual([r[0].niveau, r[0].coups, r[0].tempsMed, r[0].profMed, r[0].profMax], [5, 3, 2400, 4, 5]);
  assert.strictEqual(r[0].parSeconde, Math.round(370000 / 6900 * 1000));
  assert.strictEqual(r[1].profMax, 7);
});

test('reflexion (mesure) : positions de vraies parties, 2 par phase, tirage reproductible', async () => {
  await ctx.ensureGameBanks();
  const a = ctx._positionsMesure(), b = ctx._positionsMesure();
  for (const ph of ['ouverture', 'milieu', 'finale']) {
    assert.strictEqual(a[ph].length, 2, ph);
    a[ph].forEach(p => { assert.strictEqual(ctx._phaseJeu(p.board, p.ply), ph); const n = Object.values(p.board).filter(Boolean).length; assert.strictEqual(n, 28 - p.cB - p.cW); });
  }
  assert.deepStrictEqual(a.milieu.map(p => [p.partie, p.ply]), b.milieu.map(p => [p.partie, p.ply]), 'meme corpus, memes positions');
});

test('reflexion (mesure) : 5 temps x 6 positions, enregistree, tableau par phase', async () => {
  const appels = [];
  const res = await ctx.mesurerProfondeurCorpus({ chercher: async (p, ms) => { appels.push(ms); return { depth: ms >= 5000 ? 7 : ms >= 1000 ? 5 : 4, nodes: ms * 50, time: ms }; } });
  assert.strictEqual(appels.length, 30);
  assert.deepStrictEqual([...new Set(appels)], [500, 1000, 2500, 5000, 10000]);
  assert.strictEqual(JSON.parse(ctx.localStorage.getItem(ctx.MESURE_CORPUS_KEY)).lignes.length, 30);
  const html = ctx._tableauMesure(res);
  assert.match(html, /<td>10 s<\/td><td>7<\/td><td>7<\/td><td>7<\/td>/);
  assert.match(html, /<td>0,5 s<\/td><td>4<\/td>/);
  assert.match(html, /6 positions de vraies parties/);
});

test('reflexion (releve) : branche dans aiMove -- les mesures du calcul sont notees au coup joue', () => {
  ctx.localStorage.removeItem(ctx.STATS_REFLEXION_KEY);
  ctx.currentLayout = 'standard'; ctx.board = {};
  ['4,0','4,1','4,2','3,0','3,1','3,2'].forEach(k => ctx.board[k] = 'black');
  ['4,6','4,7','4,8','5,5','5,6','5,7'].forEach(k => ctx.board[k] = 'white');
  ctx.CapturedByBlack.set(8); ctx.CapturedByWhite.set(8); ctx.GameOver.set(false); ctx.GameMode.set('ai'); ctx.MoveCount.set(40);
  ctx.replayMode = false; ctx._tourneyMatch = null; ctx.aiDifficulty = '4'; ctx.aiReflexionMax = null;
  const sauve = { a: ctx.aiColor, r: ctx.requestAIMovePooled, s: ctx.showAIThinking, e: ctx.executeAIMove, u: ctx.updateAIMetrics };
  ctx.aiColor = () => 'white'; ctx.showAIThinking = () => {}; ctx.executeAIMove = () => {}; ctx.updateAIMetrics = () => {};
  ctx.requestAIMovePooled = (p, fin) => { fin({ cells: [], dir: {} }, { depth: 3, time: 1100, nodes: 42000 }); return true; };
  try {
    ctx.aiMove();
    const l = JSON.parse(ctx.localStorage.getItem(ctx.STATS_REFLEXION_KEY) || '[]');
    assert.strictEqual(l.length, 1); assert.deepStrictEqual([l[0].n, l[0].b, l[0].p], [4, 1200, 3]);
  } finally { Object.assign(ctx, { aiColor: sauve.a, requestAIMovePooled: sauve.r, showAIThinking: sauve.s, executeAIMove: sauve.e, updateAIMetrics: sauve.u }); }
});

test('reflexion (mesure) : la partie a la priorite -- l IA attend la fin de la recherche de mesure, puis joue', async () => {
  ctx.currentLayout = 'standard'; ctx.board = {};
  ['4,0','4,1','4,2','3,0','3,1','3,2'].forEach(k => ctx.board[k] = 'black');
  ['4,6','4,7','4,8','5,5','5,6','5,7'].forEach(k => ctx.board[k] = 'white');
  ctx.CapturedByBlack.set(8); ctx.CapturedByWhite.set(8); ctx.GameOver.set(false); ctx.GameMode.set('ai'); ctx.MoveCount.set(40);
  ctx.replayMode = false; ctx._tourneyMatch = null; ctx.aiDifficulty = '4';
  const sauve = { a: ctx.aiColor, r: ctx.requestAIMovePooled, s: ctx.showAIThinking, t: ctx.showToast };
  let lancees = 0, liberer; ctx.aiColor = () => 'white'; ctx.showAIThinking = () => {}; ctx.showToast = () => {};
  ctx.requestAIMovePooled = () => { lancees++; return true; };
  ctx._mesureRechercheActive = new Promise(r => { liberer = r; }); ctx._mesureEnCours = {};
  try {
    ctx.aiMove();
    assert.strictEqual(lancees, 0, 'pas de calcul de partie pendant la recherche de mesure');
    assert.strictEqual(ctx._mesureEnCours, null, 'la mesure s arrete');
    ctx._mesureRechercheActive = null; liberer(); await new Promise(r => setTimeout(r, 0));
    assert.strictEqual(lancees, 1, 'puis l IA calcule son coup');
  } finally { Object.assign(ctx, { aiColor: sauve.a, requestAIMovePooled: sauve.r, showAIThinking: sauve.s, showToast: sauve.t }); }
});

/* ─── 39. Position (code KAAH) et evaluation de l'IA, coup par coup ─── */
test('code de position : identique, au caractere pres, aux codes affiches par KAAH', () => {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser','resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  const b = {}; ctx.LAYOUTS.belgian.black.forEach(p => b[p[0] + ',' + p[1]] = 'black'); ctx.LAYOUTS.belgian.white.forEach(p => b[p[0] + ',' + p[1]] = 'white');
  assert.strictEqual(ctx.codePosition(b, 0, 0), '0a12b123c23g78h789i89_0a45b456c56g45h456i56', 'depart Marguerite belge (fichier temoin de KAAH)');
  let i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-09-28'); ctx.loadRefGame(i);
  let s = ctx.boardSnapshots[40];
  assert.strictEqual(ctx.codePosition(s.board, s.capturedByWhite, s.capturedByBlack), '0c256d357e34f4g56h78i7_1c34d46e56f567h56i56', 'tour 21 du 28/09');
  i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-10-02'); ctx.loadRefGame(i);
  s = ctx.boardSnapshots[215];
  assert.strictEqual(ctx.codePosition(s.board, s.capturedByWhite, s.capturedByBlack), '6b5d2e3458f56_5b34c67d34567', 'fin de partie du 02/10');
});

test('evaluation : format proche de KAAH (phase, score, profondeur, temps), gain force lisible', () => {
  assert.strictEqual(ctx._formatEvalIA({ e: 1090, p: 8, t: 19000, ph: 'milieu' }), 'Mil. +1090 · prof. 8 · 19,0 s');
  assert.strictEqual(ctx._formatEvalIA({ e: -70, p: 7, t: 850, ph: 'finale' }), 'Fin -70 · prof. 7 · 850 ms');
  assert.strictEqual(ctx._formatEvalIA({ e: 99996, p: 4, t: 120, ph: 'finale' }), 'Fin gain forcé · prof. 4 · 120 ms');
});

test('evaluation : rattachee au coup de l IA, jamais a un autre coup', () => {
  const origine = ctx.document.getElementById; ctx.document.getElementById = () => null;   // pas de liste a l'ecran
  try {
    ctx.initBoardState(); ctx.boardSnapshots = []; ctx.MoveCount.set(30); ctx.GameMode.set('ai');
    ctx._noterMesuresCoupIA({ bestScore: 1090.4, depth: 8, time: 19000 }, 'white');
    ctx.addMoveToHistory('a1b1', 'white', { cells: [{ r: 8, c: 0 }], dir: { q: 1, r: 0 }, type: 'move' });
    assert.strictEqual(JSON.stringify(ctx.boardSnapshots[0].ia), JSON.stringify({ e: 1090, p: 8, t: 19000, ph: 'milieu' }));
    ctx._noterMesuresCoupIA({ bestScore: 50, depth: 6, time: 900 }, 'white');
    ctx.addMoveToHistory('i5h5', 'black', { cells: [{ r: 0, c: 0 }], dir: { q: 0, r: 1 }, type: 'move' });   // coup humain : abandonnee
    assert.strictEqual(ctx.boardSnapshots[1].ia, undefined);
    ctx.addMoveToHistory('a2b2', 'white', { cells: [{ r: 8, c: 1 }], dir: { q: 1, r: 0 }, type: 'move' });
    assert.strictEqual(ctx.boardSnapshots[2].ia, undefined, 'plus rien en attente');
  } finally { ctx.document.getElementById = origine; }
});

test('evaluation : affichee sous le coup de l IA dans la liste des coups', () => {
  const lignes = []; const liste = { querySelector: () => null, appendChild: r => lignes.push(r) };
  const sauve = ctx.document.createElement; ctx.document.createElement = () => ({ dataset: {}, style: {}, classList: { remove(){} } });
  try {
    ctx.boardSnapshots = [{ ia: { e: 1090, p: 8, t: 19000, ph: 'milieu' } }, {}];
    ctx.appendMoveRow(liste, null, 'd2b2', 'white', 1);
    ctx.appendMoveRow(liste, null, 'a2a3', 'black', 2);
    assert.match(lignes[0].innerHTML, /class="move-eval"[^>]*>Mil\. \+1090 · prof\. 8 · 19,0 s</);
    assert.doesNotMatch(lignes[1].innerHTML, /move-eval/);
  } finally { ctx.document.createElement = sauve; }
});

test('historique : les evaluations sont gardees avec la partie et retrouvees en la revoyant', () => {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser','resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  const i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-10-01'); ctx.loadRefGame(i);
  ctx.replayMode = false; ctx.GameMode.set('ai');
  ctx.boardSnapshots[1].ia = { e: 35, p: 7, t: 30000, ph: 'ouverture' };
  ctx.boardSnapshots[83].ia = { e: -99996, p: 2, t: 10, ph: 'finale' };
  ctx.localStorage.removeItem(ctx.GAME_HISTORY_KEY);
  ctx._recordGameHistory('white', null);
  const e = ctx.getGameHistory()[0];
  assert.strictEqual(JSON.stringify([e.evals[0], e.evals[1], e.evals[83]]), JSON.stringify([0, [35, 7, 30000, 'o'], [-99996, 2, 10, 'f']]));
  ctx.boardSnapshots = [];
  const _gid = ctx.document.getElementById; ctx.document.getElementById = id => (id === 'move-list' ? null : _gid(id));   // pas de liste a l'ecran
  try { assert.ok(ctx._replayHistoryGame(e.code)); } finally { ctx.document.getElementById = _gid; }
  assert.strictEqual(JSON.stringify(ctx.boardSnapshots[1].ia), JSON.stringify({ e: 35, p: 7, t: 30000, ph: 'ouverture' }));
  assert.strictEqual(ctx._formatEvalIA(ctx.boardSnapshots[83].ia), 'Fin perte forcée · prof. 2 · 10 ms');
  assert.strictEqual(ctx.boardSnapshots[2].ia, undefined);
});

/* ─── 40. Permutations d'une position (numerotation de KAAH) ─── */
test('permutations : identiques, numero par numero, a celles affichees par KAAH', () => {
  const KAAH = {
    0: '2b23c23d7e468f56g56_3a2b46c4d345e35f8g7', 1: '2b45c56d4e34f456g8h8_3b6c34d567e56f9g5h7', 2: '2c3d3457e478f58h56_3c5d6e356f679g48i8',
    3: '2c45d45e246f3g78h78_3c3d2e57f567g6h46i8', 4: '2b2c2d456e67f6g45h56_3b3c5d1e45f345g67h4', 5: '2b45d25e236f3567g7_3a2c26d134e457f4g5',
    10: '2b23c23d5e67f567g4h5_3b1c45d234e45f2g7h6', 11: '2b45c56d2e246f56g67_3a4b13c4d456e57f3g5', 12: '2b23d47e478f4568g5_3a4c26d568e356f7g7',
    13: '2b5c6d345e34f5g78h78_3b4c3d8e56f678g56h9', 14: '2c34d45e468f8g45h56_3c5d7e35f456g6h79i6',
    100: '3a2b46c4d345e35f8g7_2b23c23d7e468f56g56', 101: '3b6c34d567e56f9g5h7_2b45c56d4e34f456g8h8', 110: '3b1c45d234e45f2g7h6_2b23c23d5e67f567g4h5' };
  // relit le code 0 en plateau
  const n2rc = {}; for (let r = 0; r < 9; r++) for (let c = 0; c < ctx.ROWS[r]; c++) n2rc[String(ctx.coordToABAPRO(r, c))] = r + ',' + c;
  const b = {}; KAAH[0].split('_').forEach((m, i) => { let rg = null; for (const ch of m.replace(/^\d+/, '')) { if (/[a-i]/.test(ch)) rg = ch; else b[n2rc[rg + ch]] = i ? 'white' : 'black'; } });
  const P = ctx.permutationsPosition(b, 2, 3);
  const tous = {}; P.permut.concat(P.camp).forEach(x => { tous[x.num] = x.code; });
  for (const [n, code] of Object.entries(KAAH)) assert.strictEqual(tous[n], code, 'permutation ' + n);
  assert.strictEqual(P.posRef, KAAH[10], 'posRef = celle que KAAH surligne'); assert.strictEqual(P.canonique, P.posRef);
  assert.strictEqual(P.permut.length, 12); assert.strictEqual(P.camp.length, 12);
});

test('permutations : la fenetre affiche les deux colonnes et copie tout', () => {
  ctx.initBoardState(); ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0);
  const ajoutes = []; const sB = ctx.document.body, sC = ctx.document.createElement, sG = ctx.document.getElementById;
  ctx.document.getElementById = () => null;
  ctx.document.createElement = () => ({ style: {}, dataset: {}, remove(){} });
  ctx.document.body = { appendChild: el => ajoutes.push(el) };
  try {
    const P = ctx.ouvrirPermutations();
    assert.strictEqual(ajoutes.length, 1);
    assert.match(ajoutes[0].innerHTML, /Permut<\/div>[\s\S]*Camp_Permut/);
    // v2.98 : « Copier tout » ecrit le texte de KAAH (posOrig, les 12 paires, la posRef et son code)
    const tout = ajoutes[0].dataset.tout.split('\n');
    assert.match(tout[0], /^posOrig = /);
    assert.strictEqual(tout.length, 16, 'posOrig, 12 paires, PosRef');
    assert.match(tout[2], /^0 : \S+    100 : \S+$/);
    assert.strictEqual(tout[15], 'PosRef = ' + P.posRef + '    code_permut_Ref_Orig = ' + P.codePermut);
    assert.ok(ajoutes[0].innerHTML.includes(P.posRef + ' ★'));
    assert.match(ajoutes[0].innerHTML, /id="permut-code"[^>]*data-change="_permutMaj\(this\.value\)"/);
    assert.match(ajoutes[0].innerHTML, /jouerDepuisCode\(document\.getElementById\('permut-code'\)\.value\)/);
  } finally { ctx.document.body = sB; ctx.document.createElement = sC; ctx.document.getElementById = sG; }
});

/* ─── 41. Quatrieme partie KAAH (05/10/2026) ─── */
test('KAAH 05/10/2026 : se rejoue en entier (66 demi-coups), Blancs 6 a 3, codes de depart et de fin = ceux de KAAH', () => {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser','resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  const i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-10-05');
  assert.ok(i >= 0);
  ctx.loadRefGame(i);
  assert.strictEqual(ctx.boardSnapshots.length, 66);
  assert.strictEqual(ctx.CapturedByWhite.get(), 6); assert.strictEqual(ctx.CapturedByBlack.get(), 3);
  assert.strictEqual(ctx.codePosition(ctx._replayStartBoard, 0, 0), '0a12b123c23g78h789i89_0a45b456c56g45h456i56');
  const s = ctx.boardSnapshots[65];
  assert.strictEqual(ctx.codePosition(s.board, s.capturedByWhite, s.capturedByBlack), '6a4c5d345e45f6_3f578g58h5789i89');
});

/* ─── 42. Intro : embleme, puis titre, puis sous-titre ─── */
test('intro : l embleme disparait avant le titre, le titre avant le sous-titre, puis le fondu de sortie', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  const html = src.slice(src.indexOf('<div id="intro-splash"'), src.indexOf('<button id="intro-skip"'));
  assert.ok(html.indexOf('class="intro-emblem"') < html.indexOf('class="intro-title"'), 'embleme avant le titre');
  assert.match(html, /<polygon points="188,100 144,176\.2 56,176\.2 12,100 56,23\.8 144,23\.8"/, 'hexagone a faces planes en haut et en bas');
  const sec = re => { const m = src.match(re); assert.ok(m, String(re)); return parseFloat(m[1]); };
  const dureeEmbleme = sec(/\.ie-hex\s*\{ animation: ieHex ([\d.]+)s /), finEmbleme = sec(/\.ie-hex\s*\{ animation: ieHex [\d.]+s [^)]*\) ([\d.]+)s/) + dureeEmbleme;
  assert.ok(dureeEmbleme >= 2.5, 'disparition allongee a la demande d ocj94');
  const titre = sec(/\.intro-title \{[^}]*introTitleIn \.9s ease-out ([\d.]+)s/);
  const sousTitre = sec(/animation: introTaglineIn \.8s ease-out ([\d.]+)s forwards;/);
  const sortie = sec(/animation: introFadeOut \.6s ease-in ([\d.]+)s forwards;/);
  const total = sec(/\}, reduced \? 1300 : (\d+)\);/) / 1000;
  assert.ok(finEmbleme < titre && titre + 0.9 < sousTitre && sousTitre + 0.8 < sortie && sortie + 0.6 <= total,
    [finEmbleme, titre, sousTitre, sortie, total].join(' < '));
  assert.match(src, /@keyframes ieHex\s*\{ from \{ transform: rotate\(0deg\) scale\(1\)[^}]*\} to \{ transform: rotate\(360deg\) scale\(0\); opacity: 0; \} \}/, 'l hexagone tourne et disparait');
  assert.match(src, /\.intro-emblem \{ display: none; \}/, 'mouvement reduit : pas d animation de l embleme');
});

/* ─── 43. Tableau « Reflexion IA » (comme KAAH) et Academie ─── */
function vm_eval(w, code) { require('vm').runInContext(code, w); }
// le VRAI code du fil de calcul, execute a part comme dans le navigateur
function _filDeCalcul(avecContexte) {
  const vm = require('vm'); let recu = null;
  const w = { console, Date, Math, JSON, Map, Set, Object, Array, Number, String, Infinity, isFinite, parseInt, Uint8Array, Int8Array, Float32Array, Int32Array, Uint32Array, DataView, ArrayBuffer,
              navigator: { deviceMemory: 4 }, atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64') };
  w.self = w; vm.createContext(w); vm.runInContext(ctx.AI_WORKER_CODE, w);
  w.self.postMessage = m => { recu = m; };
  const f = params => { recu = null; w.self.onmessage({ data: params }); return recu; };
  return avecContexte ? { chercher: f, w } : f;
}
function _positionKaah05(ply) {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser','resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  ctx.loadRefGame(ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-10-05'));
  return ctx.boardSnapshots[ply - 1];
}
const _POIDS_DEFAUT = { center: 6, cohesion: 4, edge: 8, mob: 2, iso: 18, dng: 14, chain: 10, fortress: 20 };

/* Table de transposition : sa cle ne contenait que les billes. La meme disposition atteinte
   avec l'autre camp au trait (une bille deplacee en deux coups au lieu d'un) relisait la valeur
   calculee pour l'autre camp : notes des coups racine fausses, et a la profondeur 4 un autre
   coup que celui du minimax exact. La reference est le meme moteur SANS table : chaque coup
   racine y est cherche a fenetre pleine, sa note est donc exacte. */
test('Table de transposition : la cle contient le camp au trait (notes des coups racine = recherche sans table)', () => {
  const vm = require('vm');
  const A = _filDeCalcul(true).w, R = _filDeCalcul(true).w;
  vm.runInContext('search=' + R.search.toString().replace('const tt=TT.get(h);', 'const tt=undefined;').replace('if(TT.size<TT_MAX)TT.set(', 'if(false)TT.set(') + ';', R);
  assert.ok(/const h=hashPos\(mc\);const tt=TT\.get\(h\);/.test(A.search.toString()), 'la recherche lit la table avec le camp au trait');
  const bd = {};
  [[3, 2], [3, 3], [4, 3], [4, 4], [5, 3], [2, 2]].forEach(p => { bd[p[0] + ',' + p[1]] = 'black'; });
  [[3, 5], [4, 5], [4, 6], [5, 4], [5, 5], [6, 4]].forEach(p => { bd[p[0] + ',' + p[1]] = 'white'; });
  const notes = w => { vm.runInContext('board=' + JSON.stringify(bd) + ';capturedByBlack=0;capturedByWhite=0;EVAL_W=' + JSON.stringify(_POIDS_DEFAUT) + ';', w);
    const m = w.searchBestMove('black', 3, 1e9, []), o = {}; vm.runInContext('_metrics', w).rootsByDepth[3].forEach(r => { o[r.key] = r.score; }); return { coup: w.moveKey(m), o }; };
  const a = notes(A), r = notes(R);
  assert.notStrictEqual(A.hashPos('black'), A.hashPos('white'), 'meme disposition, autre camp au trait : autre cle');
  assert.deepStrictEqual(Object.keys(a.o).sort(), Object.keys(r.o).sort());
  for (const k in r.o) assert.ok(Math.abs(a.o[k] - r.o[k]) < 0.5, k + ' : ' + a.o[k] + ' au lieu de ' + r.o[k]);
  assert.strictEqual(a.coup, r.coup);
});

test('reflexion IA (moteur) : chiffres coherents -- positions additionnees, criteres = score, suites legales', () => {
  const s = _positionKaah05(40), fil = _filDeCalcul(true), chercher = fil.chercher, w = fil.w;
  const r = chercher({ board: s.board, capturedByWhite: s.capturedByWhite, capturedByBlack: s.capturedByBlack, color: 'black', depth: 2, time: 60000, weights: _POIDS_DEFAUT, hist: [] });
  const m = r.metrics, somme = o => Object.values(o).reduce((a, b) => a + b, 0);
  // les criteres affiches = EXACTEMENT l'evaluation du moteur, sur des positions reelles
  [10, 40, 66].forEach(ply => { const p = _positionKaah05(ply); w.board = JSON.parse(JSON.stringify(p.board));
    w.capturedByWhite = p.capturedByWhite; w.capturedByBlack = p.capturedByBlack;
    vm_eval(w, 'board=' + JSON.stringify(p.board) + ';capturedByWhite=' + p.capturedByWhite + ';capturedByBlack=' + p.capturedByBlack + ';');
    ['black', 'white'].forEach(col => assert.strictEqual(somme(w.evalDetail(col)), w.evaluateBoard(col), 'demi-coup ' + ply + ', ' + col)); });
  assert.strictEqual(m.depth, 2);
  assert.deepStrictEqual(Object.keys(m.depthInfo).sort(), ['1', '2']);
  for (const d of [1, 2]) {
    const racines = m.rootsByDepth[d];
    assert.strictEqual(racines.reduce((a, x) => a + x.k, 0), m.depthInfo[d].nodes, 'prof. ' + d + ' : positions additionnees');
    const top = racines.slice().sort((a, b) => b.score - a.score).slice(0, 10);
    top.forEach(x => {
      assert.ok(x.terms && Array.isArray(x.pv), 'suite et criteres pour les 10 meilleurs');
      assert.strictEqual(x.pv.length, d - 1, 'suite complete');
    });
  }
  assert.ok(m.posTerms && somme(m.posTerms) !== 0);
  assert.strictEqual(JSON.stringify(m.poids), JSON.stringify(_POIDS_DEFAUT));
});

test('reflexion IA (page) : fusion de plusieurs fils de calcul, profondeurs communes, la plus profonde en tete', () => {
  ctx.initBoardState(); ctx.aiDifficulty = '6';
  const fil = (scores, extra) => ({ rootsByDepth: { 1: scores.map((s, i) => ({ cells: [{ r: 0, c: i }], dir: { q: 1, r: 0 }, score: s, k: 10, ms: 1 })), 2: scores.map((s, i) => ({ cells: [{ r: 0, c: i }], dir: { q: 1, r: 0 }, score: s - 5, k: 100, ms: 2 })), ...(extra || {}) },
    depthInfo: { 1: { nodes: 10 * scores.length, ms: 3, fin: 3 }, 2: { nodes: 100 * scores.length, ms: 40, fin: 45 }, 3: { nodes: 1, ms: 1, fin: 99 } }, posTerms: { mat: 0 }, poids: _POIDS_DEFAUT });
  const a = fil([50, 20, 10, 5, 1, 0]), b = fil([60, 30, -4, -9, -20, -30], { 3: [{ cells: [], dir: {}, score: 1, k: 1, ms: 1 }] });
  const det = ctx._detailReflexion({ parFil: [a, b] }, 'black', { time: 60000 });
  assert.strictEqual(JSON.stringify(det.prof.map(p => p.d)), '[2,1]', 'prof. 3 non terminee par tous les fils : ecartee');
  const p2 = det.prof[0];
  assert.strictEqual(p2.total, 12); assert.strictEqual(p2.lignes.length, 10); assert.strictEqual(p2.noeuds, 1200); assert.strictEqual(p2.fin, 45);
  assert.strictEqual(JSON.stringify(p2.lignes.slice(0, 3).map(l => l.s)), '[55,45,25]', 'classes ensemble, tous fils confondus');
  assert.strictEqual(det.budget, 60000); assert.strictEqual(det.niveau, 6);
});

test('reflexion IA (fenetre) : notations, suite prevue, criteres, petit plateau -- et partie intacte', () => {
  const s = _positionKaah05(40), chercher = _filDeCalcul();
  const r = chercher({ board: s.board, capturedByWhite: s.capturedByWhite, capturedByBlack: s.capturedByBlack, color: 'black', depth: 2, time: 60000, weights: _POIDS_DEFAUT, hist: [] });
  ctx.board = JSON.parse(JSON.stringify(s.board)); ctx.CapturedByBlack.set(s.capturedByBlack); ctx.CapturedByWhite.set(s.capturedByWhite);
  const det = ctx._detailReflexion(r.metrics, 'black', { time: 30000 });
  const avant = JSON.stringify(ctx.board);
  ctx.boardSnapshots = [{ ia: { e: 1, p: 2, t: 3, ph: 'milieu', detail: det } }];
  const ajoutes = [], els = {}; const sB = ctx.document.body, sC = ctx.document.createElement, sG = ctx.document.getElementById;
  ctx.document.createElement = () => ({ style: {}, dataset: {}, remove(){} });
  ctx.document.body = { appendChild: el => { ajoutes.push(el); } };
  ctx.document.getElementById = id => id === 'reflexion-ia-plateau' ? (els[id] = els[id] || { innerHTML: '' }) : null;
  try {
    ctx.ouvrirReflexionIA(0);
    assert.strictEqual(JSON.stringify(ctx.board), avant, 'la position de la partie n est pas touchee');
    const h = ajoutes[0].innerHTML;
    assert.match(h, /Réflexion de l\u2019IA/); assert.match(h, /Prof\. 2 : 10 premiers coups sur \d+/); assert.match(h, /Prof\. 1 :/);
    assert.ok(h.indexOf('Prof. 2') < h.indexOf('Prof. 1'), 'la plus profonde en tete');
    assert.match(h, /Centre<br>\(6\)/); assert.match(h, /Temps<br>\(30,0 s\)/); assert.match(h, /Sous lui/);
    assert.match(h, /prises au-delà de la suite/);
    det.prof.forEach(p => p.lignes.forEach(l => { assert.notStrictEqual(l.n, '?'); assert.strictEqual(l.suite.length, p.d - 1, 'suite rejouee en entier : legale'); }));
    ctx._plateauReflexion(0, 0, 0);
    assert.match(els['reflexion-ia-plateau'].innerHTML, /<svg[\s\S]*>1<\/text>[\s\S]*>2<\/text>/, 'le coup de l IA (1) et la reponse (2) sur le plateau');
  } finally { ctx.document.body = sB; ctx.document.createElement = sC; ctx.document.getElementById = sG; }
});

test('academie : plus aucun code JavaScript affiche dans la page (10 Commandements)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  const scripts = [...src.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/g)].map(m => [m.index, m.index + m[0].length]);
  const commentaires = [...src.matchAll(/<!--[\s\S]*?-->/g)].map(m => [m.index, m.index + m[0].length]);
  const dedans = (i, z) => z.some(([a, b]) => a <= i && i < b);
  const egares = [...src.matchAll(/\$\{/g)].map(m => m.index).filter(i => !dedans(i, scripts) && !dedans(i, commentaires));
  assert.strictEqual(egares.length, 0);
  ['Vise le centre', 'Joue et rejoue'].forEach(t => assert.match(src, new RegExp('min-width:32px">[IVX]+</div><div style="font-size:14px;color:var\\(--text\\);line-height:1.6">' + t + '<')));
});

/* ─── 44. Criteres de KAAH dans le moteur, colonnes, panneau, test au Labo ─── */
function _filKaah() {
  const vm = require('vm');
  const w = { console, Date, Math, JSON, Map, Set, Object, Array, Number, String, Infinity, isFinite, parseInt, Uint8Array, Int8Array, Float32Array, Int32Array, Uint32Array, DataView, ArrayBuffer,
              navigator: { deviceMemory: 4 }, atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64') };
  w.self = w; vm.createContext(w); vm.runInContext(ctx.AI_WORKER_CODE, w);
  const n2k = {}; for (let r = 0; r < 9; r++) for (let c = 0; c < ctx.ROWS[r]; c++) n2k[String(ctx.coordToABAPRO(r, c))] = r + ',' + c;
  const ev = code => vm.runInContext(code, w);
  const poser = (noirs, blancs, cb, cw) => { const b = {}; noirs.forEach(n => b[n2k[n]] = 'black'); blancs.forEach(n => b[n2k[n]] = 'white');
    ev('board=' + JSON.stringify(b) + ';capturedByBlack=' + (cb || 0) + ';capturedByWhite=' + (cw || 0) + ';'); };
  return { w, ev, poser };
}
const _BASE = '{center:6,cohesion:4,edge:8,mob:2,iso:18,dng:14,chain:10,fortress:20}';

test('criteres KAAH : avec les poids habituels, l evaluation est EXACTEMENT celle de l ancien moteur', () => {
  // valeurs calculees par le moteur AVANT l'ajout des criteres, sur la partie KAAH du 05/10
  const ref = { 10: [140, -140], 40: [1890, -1890], 66: [-6064, 6064] };
  const F = _filKaah();
  for (const ply of [10, 40, 66]) { const s = _positionKaah05(ply);
    F.ev('board=' + JSON.stringify(s.board) + ';capturedByWhite=' + s.capturedByWhite + ';capturedByBlack=' + s.capturedByBlack + ';EVAL_W=' + _BASE + ';');
    assert.strictEqual(F.w.evaluateBoard('black'), ref[ply][0], 'demi-coup ' + ply);
    assert.strictEqual(F.w.evaluateBoard('white'), ref[ply][1], 'demi-coup ' + ply);
    assert.strictEqual(F.ev('_kaahActif()'), false, 'criteres eteints : rien n est calcule'); }
});

test('criteres KAAH : sumito, menace, fourchette, piege (exemple de Saab), compacite -- selon leurs definitions', () => {
  const F = _filKaah(), S = c => JSON.parse(JSON.stringify(F.ev('_sumitosKaah("' + c + '")')));
  F.poser(['c5'], ['c3', 'c4']);              assert.deepStrictEqual(S('white'), { n: 1, ej: 0 }, 'poussee 2 contre 1');
  F.poser(['a5'], ['a3', 'a4']);              assert.deepStrictEqual(S('white'), { n: 1, ej: 1 }, 'poussee qui ejecte');
  F.poser(['c5', 'e5'], ['c3', 'c4', 'e3', 'e4']); assert.deepStrictEqual(S('white'), { n: 2, ej: 0 }, 'deux poussees : fourchette');
  F.poser(['c5', 'c6'], ['c3', 'c4']);        assert.deepStrictEqual(S('white'), { n: 0, ej: 0 }, '2 contre 2 interdit');
  F.poser(['c5'], ['c3', 'c4', 'c6']);        assert.deepStrictEqual(S('white'), { n: 0, ej: 0 }, 'cible calee par une bille derriere');
  F.poser(['a3'], ['b3', 'b4', 'c4']);        assert.strictEqual(F.ev('_bloqueesKaah("black")'), 1, 'a3_b34c4 : a3 ne peut plus bouger (Saab)');
  assert.strictEqual(F.ev('_bloqueesKaah("white")'), 0);
  F.poser(['a3'], []);                         assert.strictEqual(F.ev('_bloqueesKaah("black")'), 0, 'a3 seule : libre');
  F.poser(['e5', 'e6', 'd5'], ['a1', 'i9', 'e1']);
  assert.strictEqual(F.ev('_compacKaah("black")'), 1); assert.ok(F.ev('_compacKaah("white")') > 6);
});

test('criteres KAAH : avec leurs poids, le detail additionne = l evaluation du moteur ; sc. Gain selon le score', () => {
  const F = _filKaah();
  F.ev('EVAL_W=' + _BASE.replace('}', ',scGain:200,scPerte:200,cases:1,compac:20,sumito:20,menace:120,fourch:60,piege:40}') + ';');
  F.poser(['a3', 'c5', 'e5', 'd5'], ['b3', 'b4', 'c4', 'c3', 'e3', 'e4'], 1, 3);
  const d = F.ev('evalDetail("white")'), somme = Object.values(d).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(somme - F.w.evaluateBoard('white')) < 1e-9);
  assert.strictEqual(d.scGain, 600, '3 ejections : 200 x (0+1+2)'); assert.strictEqual(d.piege, 40); assert.strictEqual(d.menace, 120);
  assert.strictEqual(d.gain, 6000); assert.strictEqual(d.perte, -2000);
  // duel du Labo : le camp sans ces cles ne les herite jamais de l'autre
  F.ev('EVAL_W=' + _BASE + ';'); assert.strictEqual(F.ev('_kaahActif()'), false);
});

test('tableau : seules les colonnes des criteres utilises, dans l ordre de KAAH', () => {
  const noms = p => ctx._criteresUtilises(p).map(k => k[1]).join(',');
  assert.strictEqual(noms(ctx.AI_WEIGHT_PRESETS ? ctx.AI_WEIGHT_PRESETS.balanced : JSON.parse('{"center":6,"cohesion":4,"edge":8,"mob":2,"iso":18,"dng":14,"chain":10,"fortress":20}')),
    'Gain,Perte,Centre,Cohés.,Bord m.,Bord a.,Mobilité,Isolées,En danger,Chaînes,Forteresses');
  assert.strictEqual(noms({ center: 6, cohesion: 4, edge: 8, mob: 2, iso: 18, dng: 14, chain: 10, fortress: 20, scGain: 200, scPerte: 200, cases: 1, compac: 20, sumito: 20, menace: 120, fourch: 60, piege: 40 }),
    'Gain,sc. Gain,Perte,sc. Perte,Centre,Cases,Cohés.,Compac.,Bord m.,Bord a.,Sumito,Menace,Fourch.,Piège,Mobilité,Isolées,En danger,Chaînes,Forteresses');
});

test('panneau de la partie : le tableau du dernier coup de l IA, ouvert ou ferme', () => {
  const els = {}; const sG = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] = els[id] || { innerHTML: '', textContent: '', style: {} });
  try {
    ctx.boardSnapshots = [{}, { ia: { e: 1, p: 1, t: 1, ph: 'milieu', detail: { racine: { board: {}, cB: 0, cW: 0 }, couleur: 'black', date: Date.now(), poids: { center: 6, edge: 8 }, pos: { gain: 0, centre: 0 }, prof: [], _notes: true } } }];
    ctx.localStorage.setItem('abaReflexionPanneau', '0'); ctx._majPanneauReflexion();
    assert.strictEqual(els['reflexion-panneau-corps'].style.display, 'none'); assert.match(els['reflexion-panneau-btn'].textContent, /^▸/);
    ctx.basculerPanneauReflexion();
    assert.strictEqual(els['reflexion-panneau-corps'].style.display, 'block'); assert.match(els['reflexion-panneau-corps'].innerHTML, /Coup 2 de l\u2019IA/);
  } finally { ctx.document.getElementById = sG; ctx.localStorage.setItem('abaReflexionPanneau', '0'); }
});

test('test au Labo : paires sur la meme ouverture (KAAH joue Noirs puis Blancs), plusieurs a la fois, resultats au bon camp, verdict par paires', () => _laboBac(({ fils, envois, vider, repondre }) => {
  ctx.LAB_CFG.threads = 2;
  ctx.lancerTestKaah();
  assert.strictEqual(fils.length, 2, 'deux fils de calcul');
  assert.strictEqual(envois.length, 2, 'deux parties lancees en meme temps');
  const [m0, m1] = envois.map(e => e.m);
  assert.strictEqual(m0.seed, m1.seed, 'meme ouverture pour la paire');
  assert.deepStrictEqual([m0.colorA, m1.colorA], ['black', 'white'], 'la version avec KAAH joue Noirs puis Blancs');
  assert.ok(m0.wA.sumito === 20 && m1.wA.sumito === 20, 'la version avec KAAH est toujours A');
  assert.strictEqual(m0.wB.sumito, 0, 'l IA actuelle seule : critere de KAAH a 0');
  // la version avec KAAH gagne tout : verdict apres 8 paires au moins
  let s, garde = 0;
  do { repondre(envois.find(e => !e.fini), 'A'); vider(); s = JSON.parse(ctx.localStorage.getItem('abaTestKaah')); } while (!s.fini && ++garde < 400);
  assert.strictEqual(s.fini, 'plus fort');
  assert.ok(ctx._labPentaN(s.penta) >= 8, 'verdict apres 8 paires au moins (' + ctx._labPentaN(s.penta) + ')');
  assert.strictEqual(s.W, s.n, 'victoires attribuees a la version avec KAAH');
  assert.strictEqual(ctx._testKaahEnCours, false); assert.strictEqual(ctx._labFils.length, 0, 'fils arretes a la fin');
}));

/* ─── 45. Cinquieme partie KAAH (08/10/2026) ─── */
test('KAAH 08/10/2026 : se rejoue en entier (172 demi-coups), Blancs 6 a 2, codes apres le 1er coup et en fin = ceux de KAAH', () => {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser','resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  const i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-10-08');
  assert.ok(i >= 0);
  ctx.loadRefGame(i);
  assert.strictEqual(ctx.boardSnapshots.length, 172);
  assert.strictEqual(ctx.CapturedByWhite.get(), 6); assert.strictEqual(ctx.CapturedByBlack.get(), 2);
  const code = s => ctx.codePosition(s.board, s.capturedByWhite, s.capturedByBlack);
  assert.strictEqual(code(ctx.boardSnapshots[0]), '0a2b123c23d4g78h789i89_0a45b456c56g45h456i56');
  assert.strictEqual(code(ctx.boardSnapshots[171]), '6a5b3c67d678h7_2a1b24c125d345e467');
});

/* ─── 45 bis. Sixieme partie KAAH (22/10/2026, v2.67) ─── */
test('KAAH 22/10/2026 : se rejoue en entier (116 demi-coups), Blancs 6 a 2, les cinq codes affiches par KAAH = ceux d’Abalassembly', () => {
  ['drawBoard','updateStatus','showToast','rebuildMoveListLabels','loadSnapshot','closeMigsBrowser','resetGutterPositions','showPage'].forEach(n => { ctx[n] = () => {}; });
  const i = ctx.PARTIES_REFERENCE.findIndex(g => /KAAH/.test(g[5]) && g[0] === '2026-10-22');
  assert.ok(i >= 0);
  ctx.loadRefGame(i);
  assert.strictEqual(ctx.boardSnapshots.length, 116);
  assert.strictEqual(ctx.CapturedByWhite.get(), 6); assert.strictEqual(ctx.CapturedByBlack.get(), 2);
  const code = s => ctx.codePosition(s.board, s.capturedByWhite, s.capturedByBlack);
  // codes lus sur les captures d'ecran de KAAH : depart (tour 1), coups 26, 55 et 82, fin
  assert.strictEqual(ctx.codePosition(require('vm').runInContext('_replayStartBoard', ctx), 0, 0), '0a12b123c23g78h789i89_0a45b456c56g45h456i56');
  assert.strictEqual(code(ctx.boardSnapshots[25]), '0b234c345d47e78f789i8_0b6c67d568e456f456g45');
  assert.strictEqual(code(ctx.boardSnapshots[54]), '0b346c37d3478e9f5h89i8_2b5c456d56e567f78g5');
  assert.strictEqual(code(ctx.boardSnapshots[81]), '4a4b2c23d3e3f4h7i78_2c4d56e46789f578g6');
  assert.strictEqual(code(ctx.boardSnapshots[115]), '6a1b125g3h56i8_2c3d126e2346f245g6');
  // une seule lecture possible a chaque demi-coup (des lectures differentes donneraient des positions differentes)
  const toks = ctx.PARTIES_REFERENCE[i][6].replace(/\d+\./g, ' ').trim().split(/\s+/);
  require('vm').runInContext("currentLayout = 'belgian'", ctx); ctx.initBoardState(); ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0);
  let couleur = 'black';
  toks.forEach((t, k) => {
    const ok = ctx.getAllMovesForColor(couleur).filter(m => ctx.abaproOfficialLabels(m).indexOf(t) >= 0);
    const issues = new Set(ok.map(m => { const u = ctx.applyMove(m, couleur); const c = ctx.codePosition(require('vm').runInContext('board', ctx), 0, 0); ctx.undoMove(u); return c; }));
    assert.strictEqual(issues.size, 1, 'demi-coup ' + (k + 1) + ' (' + t + ')');
    ctx.applyMove(ok.sort((x, y) => y.cells.length - x.cells.length)[0], couleur);
    couleur = couleur === 'black' ? 'white' : 'black';
  });
});

/* ─── 46. Page Aide : comment utiliser le site ─── */
test('aide : chaque libelle cite existe vraiment ailleurs dans le site (aucun bouton invente)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  const i = src.indexOf('<div class="page" id="page-aide">'), j = src.indexOf('<div class="page" id="page-mentions">');
  assert.ok(i > 0 && j > i);
  const hors = src.slice(0, i) + src.slice(j), aide = src.slice(i, j);
  const cites = ['Configurer avant de jouer', 'Disposition de départ', 'Qui commence ?', 'Réflexion max (s)', 'Personnaliser…', 'Commencer la partie',
    '↩️ Annuler le dernier coup', '💡 Suggérer un coup', '🧠 Pourquoi ce coup ?', '🤝 Proposer nulle', 'Abandonner', '🔄 Inverser', 'Permutations',
    '▸ Réflexion de l’IA', '🔍 Analyser la partie', '⚠️ Revoir mes erreurs', '▶ Rejouer la partie', '⟨ Précédent', 'Suivant ⟩', '📤 Partager',
    '📋 Exporter la partie', '📤 Exporter tout', 'Créer une partie', 'Rejoindre', 'Partie par code', '📦 Exporter mes données (JSON)',
    '📥 Importer mes données (JSON)', 'Mode Enfant', 'Règles du jeu', 'Sur un vrai plateau', 'Abalone Academy', 'Problèmes', 'Ouvertures', 'Mes statistiques', 'Gym Cerveau',
    'Formation Formateurs', 'Bibliothèque de parties', 'Stats du corpus', 'Tables de finale', 'Labo IA', 'Détection photo / plateau', 'Observer',
    'Tournoi', 'Variantes', 'Éditeur', 'Historique', 'Paramètres', 'Belgian Daisy', 'Découverte', 'Même appareil', 'En direct'];
  const absents = cites.filter(s => aide.indexOf(s) < 0 && aide.indexOf(s.replace(/^\S+ /, '')) < 0);
  assert.deepStrictEqual(absents, [], 'libelles annonces mais absents de l aide (liste du test a revoir)');
  const inventes = cites.filter(s => hors.indexOf(s) < 0);
  assert.deepStrictEqual(inventes, [], 'libelles cites par l aide mais introuvables dans le site');
  // 11 rubriques en francais, et les memes 11 en anglais (v2.56)
  const fr = aide.slice(aide.indexOf('id="aide-rubriques"'), aide.indexOf('id="aide-rubriques-en"')), en = aide.slice(aide.indexOf('id="aide-rubriques-en"'));
  assert.strictEqual((fr.match(/<details class="aide-rub"/g) || []).length, 11);
  assert.strictEqual((en.match(/<details class="aide-rub"/g) || []).length, 11);
});

test('aide : accessible par le menu et par le menu Aide du haut', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(src, /id="sid-aide" data-click="sidebarNav\('aide',this\)"/);
  assert.match(src, /data-click="toggleHelpMenu\(\); showPage\('aide'\)"><span>📖<\/span> Comment utiliser le site/);
});

test('aide : recherche sans accents, ouvre les rubriques trouvees, signale l absence de resultat', () => {
  const rubs = [{ textContent: 'Pendant la partie : 🤝 Proposer nulle', style: {}, open: false },
                { textContent: 'Installer l application, jouer hors ligne', style: {}, open: false },
                { textContent: 'La réflexion de l IA', style: {}, open: false }];
  const vide = { style: {} }; const sQ = ctx.document.querySelectorAll, sG = ctx.document.getElementById;
  ctx.document.querySelectorAll = () => rubs; ctx.document.getElementById = id => id === 'aide-vide' ? vide : null;
  try {
    assert.strictEqual(ctx.filtrerAide('HORS LIGNE'), 1);
    assert.deepStrictEqual(rubs.map(r => r.style.display), ['none', '', 'none']); assert.ok(rubs[1].open);
    assert.strictEqual(ctx.filtrerAide('reflexion'), 1, 'sans accent, trouve « réflexion »');
    assert.strictEqual(ctx.filtrerAide('zzzz'), 0); assert.strictEqual(vide.style.display, 'block');
    assert.strictEqual(ctx.filtrerAide(''), 3); assert.strictEqual(vide.style.display, 'none');
  } finally { ctx.document.querySelectorAll = sQ; ctx.document.getElementById = sG; }
});

/* ─── 47. Plus de fausse double authentification ─── */
test('securite : aucune double authentification simulee (interrupteurs, fenetre, code, YubiKey) ; explication honnete', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  ['toggle2FAMethod', 'verify2FACode', 'launch2FA', 'simulateYubiKey', 'drawFakeQR', '_fakeOTP', 'id="modal-2fa"', 'success-2fa-method',
   'Simuler la détection', 'Email OTP', 'YubiKey FIDO2'].forEach(s => assert.strictEqual(src.indexOf(s), -1, 'encore present : ' + s));
  assert.match(src, /id="stab-twofa">Sécurité<\/button>/);
  assert.match(src, /Pas de double authentification, et pourquoi/);
  assert.match(src, /Profil enregistré dans ce navigateur/);
});

test('securite : le score ne compte que ce qui existe (100 points sur 3 lignes, plus rien pour une « double authentification »)', async () => {
  const els = {}; const sG = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] = els[id] || { textContent: '', innerHTML: '', style: {} });
  const sU = ctx.currentUser, sT = ctx._testEncryptionWorks;
  try {
    ctx._testEncryptionWorks = async () => true;
    ctx.currentUser = { passwordHash: 'x', _token: null, twofa: ['email', 'yubikey'] };   // ancienne sauvegarde avec « 2FA »
    await ctx.computeSecurityScore();
    assert.doesNotMatch(els['sec-score-items'].innerHTML, /authentification|YubiKey/);
    assert.strictEqual((els['sec-score-items'].innerHTML.match(/<span>(✅|⬜)<\/span>/g) || []).length, 3);
    assert.match(els['sec-score-val'].textContent, /^67\/100/, 'mot de passe (34) + chiffrement (33) ; les anciens interrupteurs ne rapportent plus rien');
  } finally { ctx.document.getElementById = sG; ctx.currentUser = sU; ctx._testEncryptionWorks = sT; }
});


/* ─── 48. Duel Cerveau : exercices de vitesse contre un ami, en direct ─── */
function _duelBac(fn){
  const els = {}, sG = ctx.document.getElementById, sT = ctx.setTimeout, sP = ctx._duelPlanifier, sC = ctx._rtcChannel, sD = ctx._duel;
  ctx.document.getElementById = id => (els[id] = els[id] || sG.call(ctx.document, id) || { textContent: '', innerHTML: '', style: {} });
  const sPg = ctx.showPage, sTo = ctx.showToast; ctx.showPage = () => {}; ctx.showToast = () => {};
  ctx.setTimeout = () => 0;                                   // pas de vrais minuteurs pendant le test
  const file = [], envoyes = [];
  ctx._duelPlanifier = (f, ms) => { if (ms < ctx.DUEL_LIMITE_MS) file.push(f); return 0; };   // le minuteur de 30 s ne part pas
  ctx._rtcChannel = { readyState: 'open', send: s => envoyes.push(s), close: () => {} };
  ctx._duel = null; ctx.localStorage.removeItem('abaDuelsCerveau');
  const vider = () => { while (file.length) file.shift()(); };
  try { return fn({ els, envoyes, vider }); }
  finally { ctx.document.getElementById = sG; ctx.showPage = sPg; ctx.showToast = sTo; ctx.setTimeout = sT; ctx._duelPlanifier = sP; ctx._rtcChannel = sC; ctx._duel = sD; }
}

test('duel cerveau : la graine commune donne exactement le meme exercice aux deux joueurs', () => _duelBac(({ els }) => {
  const a = ctx._duelAlea(42), b = ctx._duelAlea(42);
  for (let i = 0; i < 5; i++) assert.strictEqual(a(), b());
  ctx.DUEL_EXERCICES.forEach(id => {
    ctx._duelLancerExercice(id, 123456); const p1 = els['gym-exercise-board'].innerHTML;
    ctx._duelLancerExercice(id, 123456); const p2 = els['gym-exercise-board'].innerHTML;
    assert.ok(p1.length > 100, id + ' : plateau dessine'); assert.strictEqual(p1, p2, id + ' : meme graine, meme position');
  });
  const r = Math.random; ctx._duelLancerExercice('acuity', 1); assert.strictEqual(Math.random, r, 'le vrai hasard est rendu');
}));

test('duel cerveau : defi, acceptation, 3 manches, score puis vitesse, bilan enregistre', () => _duelBac(({ els, envoyes, vider }) => {
  ctx._rtcHandleMessage('DUEL:defi:' + JSON.stringify({ graine: 99, ex: ['acuity', 'reflex', 'mat'], lvl: 3, nom: 'Laurent' }));
  assert.strictEqual(ctx._duel.etat, 'invite'); assert.match(els['duel-cerveau'].innerHTML, /Laurent te défie/);
  ctx.accepterDuelCerveau(true);
  assert.match(envoyes.pop(), /^DUEL:ok:/);
  vider();                                                   // decompte -> manche 1 lancee
  assert.strictEqual(ctx._duel.encours, 0); assert.strictEqual(ctx._gymLevel !== undefined, true);
  // manche 1 : 100 pour moi, 0 pour lui
  ctx.gymFinish('acuity', 100, 'trouvée');
  const res = JSON.parse(envoyes.pop().slice('DUEL:res:'.length)); assert.strictEqual(res.m, 0); assert.strictEqual(res.s, 100);
  ctx.gymFinish('acuity', 0, 'temps écoulé');                // l'ancien minuteur ne recompte pas la manche
  assert.strictEqual(ctx._duel.moi[0].s, 100);
  ctx._rtcHandleMessage('DUEL:res:' + JSON.stringify({ m: 0, s: 0, ms: 900 }));
  assert.match(els['duel-cerveau'].innerHTML, /Manche gagnée/);
  vider();
  // manche 2 : egalite de score, il est plus rapide
  ctx.gymFinish('reflex', 100, 'ok'); ctx._duel.moi[1].ms = 2500;
  ctx._rtcHandleMessage('DUEL:res:' + JSON.stringify({ m: 1, s: 100, ms: 1200 }));
  assert.match(els['duel-cerveau'].innerHTML, /Manche perdue/);
  vider();
  // manche 3 : son resultat arrive AVANT ma reponse
  ctx._rtcHandleMessage('DUEL:res:' + JSON.stringify({ m: 2, s: 0, ms: 30000 }));
  ctx.gymFinish('mat', 100, 'ok');
  vider();
  assert.strictEqual(ctx._duel.etat, 'fini');
  assert.match(els['duel-cerveau'].innerHTML, /Duel gagné/); assert.match(els['duel-cerveau'].innerHTML, /Revanche/);
  assert.strictEqual(JSON.parse(ctx.localStorage.getItem('abaDuelsCerveau')).g, 1);
}));

test('duel cerveau : celui qui defie tire 3 exercices distincts ; refus, occupation et deconnexion geres', () => _duelBac(({ els, envoyes }) => {
  assert.strictEqual(ctx.lancerDuelCerveau(), true);
  const d = JSON.parse(envoyes.pop().slice('DUEL:defi:'.length));
  assert.strictEqual(d.ex.length, 3); assert.strictEqual(new Set(d.ex).size, 3);
  d.ex.forEach(e => assert.ok(ctx.DUEL_EXERCICES.includes(e)));
  assert.strictEqual(ctx.lancerDuelCerveau(), false, 'pas deux duels a la fois');
  ctx._rtcHandleMessage('DUEL:defi:' + JSON.stringify(d));   // defi croise pendant l'attente
  assert.match(envoyes.pop(), /^DUEL:occupe:/);
  ctx._rtcHandleMessage('DUEL:refus:{}');
  assert.strictEqual(ctx._duel, null); assert.match(els['duel-cerveau'].innerHTML, /Défi refusé/);
  ctx.lancerDuelCerveau(); ctx._rtcHandleMessage('DUEL:ok:{"nom":"Saab"}');
  assert.strictEqual(ctx._duel.etat, 'jeu'); assert.strictEqual(ctx._duel.adv, 'Saab');
  ctx._duelSurDeconnexion();
  assert.strictEqual(ctx._duel, null); assert.match(els['duel-cerveau'].innerHTML, /Connexion perdue/);
  ctx._rtcChannel = null; assert.strictEqual(ctx.lancerDuelCerveau(), false, 'sans connexion, pas de duel');
  ctx._rtcHandleMessage('DUEL:defi:{"graine":1,"ex":["acuity","acuity","pirate"]}');
  assert.strictEqual(ctx._duel, null, 'defi mal forme ignore');
}));

test('duel cerveau : barre face a face aux couleurs du theme de chacun, billes du sumito au front, « a déjà répondu »', () => _duelBac(({ els, envoyes, vider }) => {
  ctx._rtcHandleMessage('DUEL:defi:' + JSON.stringify({ graine: 5, ex: ['acuity', 'reflex', 'mat'], lvl: 2, nom: 'Saab', coul: '#5a8aa8' }));
  ctx.accepterDuelCerveau(true);
  const ok = JSON.parse(envoyes.pop().slice('DUEL:ok:'.length));
  assert.match(ok.coul, /^#[0-9a-f]{3,8}$/i, 'ma couleur de theme part avec l’acceptation');
  vider();
  const b = () => els['duel-barres'], P = () => ctx._duelPoussee(ctx._duel);
  assert.strictEqual(b().style.display, 'block');
  assert.match(b().innerHTML, /background:#5a8aa8/, 'son camp a la couleur de SON theme');
  assert.match(b().innerHTML, new RegExp('background:' + ok.coul), 'mon camp a la couleur de mon theme');
  assert.deepStrictEqual([P().pct, P().billesMoi, P().billesAdv], [50, 1, 1], '0 a 0 : front au milieu, 1 bille contre 1');
  ctx._rtcHandleMessage('DUEL:res:' + JSON.stringify({ m: 0, s: 100, ms: 800 }));
  assert.match(b().innerHTML, /title="a déjà répondu"/, 'il a repondu avant moi : pression');
  assert.ok(P().advEnAvance && !P().moiEnAvance);
  assert.deepStrictEqual([P().pct, P().billesMoi, P().billesAdv], [16, 1, 3], 'il mene largement : 3 billes contre 1, front pres de mon bord');
  ctx.gymFinish('acuity', 60, 'ok');
  assert.doesNotMatch(b().innerHTML, /a déjà répondu/);
  assert.deepStrictEqual([P().pct, P().billesMoi, P().billesAdv], [38, 1, 2], '60 contre 100 : 2 billes contre 1');
  vider(); ctx.gymFinish('reflex', 100, 'ok'); ctx._rtcHandleMessage('DUEL:res:' + JSON.stringify({ m: 1, s: 0, ms: 900 }));
  assert.deepStrictEqual([P().pct, P().billesMoi, P().billesAdv], [62, 2, 1], '160 contre 100 : je pousse a 2 contre 1');
  assert.ok(P().pct >= 16 && P().pct <= 84);
  ctx._duel = null; ctx._rtcHandleMessage('DUEL:defi:' + JSON.stringify({ graine: 5, ex: ['acuity', 'reflex', 'mat'], coul: 'red;background:url(x)' }));
  assert.strictEqual(ctx._duel.coulAdv, '#8a8a90', 'couleur non conforme remplacee');
}));

/* ─── 49. Labo v4 : paires, verdict fiable, fils paralleles, criteres de KAAH ─── */
// Bac a sable du Labo : faux fils de calcul (chaque partie attend qu'on lui reponde),
// minuteurs courts executes a la demande, minuteurs longs (chien de garde) gardes a part.
function _laboBac(fn){
  const els = {}, sG = ctx.document.getElementById, sTo = ctx.showToast, sCf = ctx.confirm;
  ctx.document.getElementById = id => (els[id] = els[id] || sG.call(ctx.document, id) || { textContent: '', innerHTML: '', style: {} });
  ctx.showToast = () => {}; ctx.confirm = () => true;
  const sCreer = ctx._labCreerFil, sPlan = ctx._labPlanifier, sTk = ctx._testKaahPlanifier, sCfg = Object.assign({}, ctx.LAB_CFG), sBal = Object.assign({}, ctx.AI_WEIGHT_PRESETS.balanced);
  const fils = [], envois = [], file = [], longs = [];
  ctx._labCreerFil = () => { const w = { postMessage: m => { if (!m.ping) envois.push({ w, m, fini: false }); }, terminate: () => { w.mort = true; } }; fils.push(w); return { w }; };
  ctx._labPlanifier = (f, ms) => { (ms < 1000 ? file : longs).push(f); return 0; };
  ctx._testKaahPlanifier = (f, ms) => { if (ms < 1000) file.push(f); return 0; };
  ['abaLabState', 'abaLabChampion', 'abaLabChampionBase', 'abaLabCfg', 'abaLabAutoRun', 'abaLabUse', 'abaTestKaah', 'abaLabDataLog', 'abaLabBookLearned'].forEach(k => ctx.localStorage.removeItem(k));
  ctx.LAB_CFG = Object.assign({}, ctx.LAB_CFG_DEFAULT, { depart: 'hasard' });   // v2.70 : depart des vraies positions teste a part (section 63)
  ctx._labRunning = false; ctx._labPingOk = false; ctx._labFils = []; ctx._labEnVol = {}; ctx._spsaVol = []; ctx._testKaahEnCours = false; ctx._testKaahEnVol = {};
  const vider = () => { let n = 0; while (file.length && n++ < 10000) file.shift()(); };
  // repond a une partie en attente : r = 'A' (A gagne), 'B' ou 'D', ou un objet resultat complet
  const repondre = (e, r) => { e.fini = true; e.w.onmessage({ data: { duelGame: true, result: typeof r === 'string' ? { winner: r, why: r === 'D' ? 'draw' : '6capt', plies: 40 } : r, moves: [] } }); };
  const attente = () => envois.filter(e => !e.fini && !e.w.mort);
  const demarrer = () => { ctx.startLab(); longs.length = 0; fils[0].onmessage({ data: { pong: 1 } }); vider(); };   // (le minuteur de 4 s du test des fils est ecarte)
  const nettoyer = () => {
    try { ctx._testKaahEnCours = false; ctx._labRunning = false; ctx._labFils = []; ctx._labEnVol = {}; ctx._spsaVol = []; } catch (e) {}
    ctx.document.getElementById = sG; ctx.showToast = sTo; ctx.confirm = sCf;
    ctx._labCreerFil = sCreer; ctx._labPlanifier = sPlan; ctx._testKaahPlanifier = sTk; ctx.LAB_CFG = sCfg;
    Object.keys(ctx.AI_WEIGHT_PRESETS.balanced).forEach(k => { delete ctx.AI_WEIGHT_PRESETS.balanced[k]; }); Object.assign(ctx.AI_WEIGHT_PRESETS.balanced, sBal);
    delete ctx.AI_WEIGHT_PRESETS.labo;
    ['abaLabState', 'abaLabChampion', 'abaLabChampionBase', 'abaLabCfg', 'abaLabAutoRun', 'abaLabUse', 'abaTestKaah', 'abaLabDataLog', 'abaLabBookLearned'].forEach(k => ctx.localStorage.removeItem(k));
  };
  // v2.70 : les tests asynchrones (positions du corpus a charger) gardent le bac jusqu'a leur fin
  let r;
  try { r = fn({ els, fils, envois, file, longs, vider, repondre, attente, demarrer }); }
  catch (e) { nettoyer(); throw e; }
  if (r && typeof r.then === 'function') return r.finally(nettoyer);
  nettoyer(); return r;
}

test('labo : verdict par paires -- pas de conclusion sur une courte serie chanceuse, marge jamais nulle', () => {
  const B = ctx._labBounds();
  assert.ok(ctx._labLLRp([0, 0, 0, 0, 8], 0, 35) < B.up, '8 paires gagnees 2-0 (16 victoires) ne suffisent pas');
  assert.ok(ctx._labLLRp([0, 0, 0, 0, 11], 0, 35) >= B.up, '11 paires gagnees 2-0 suffisent');
  assert.ok(ctx._labLLRp([3, 10, 25, 10, 3], 0, 35) < 0, 'egalite parfaite : le LLR penche vers le rejet');
  assert.ok(ctx._labLLRp([3, 10, 25, 10, 3], 0, 35) > B.lo, '... sans conclure apres 51 paires');
  const e = ctx._labEloP([0, 0, 0, 0, 5]);
  assert.ok(e.ci > 50, 'marge non nulle meme sur des paires toutes gagnees (' + Math.round(e.ci) + ')');
  assert.match(ctx._labEloStrP([3, 10, 25, 10, 3]), /^\+0 Elo ± \d+$/);
  assert.strictEqual(ctx._labPoints([1, 2, 3, 4, 5]), 0 + 1 + 3 + 6 + 10);
  // une paire : les deux parties de la meme ouverture
  const job = { penta: ctx._labPentaVide(), half: {}, fait: {} };
  assert.strictEqual(ctx._labPaireAjouter(job, 0, 1, 1), false);
  assert.strictEqual(ctx._labPaireAjouter(job, 0, 1, 0), false, 'un doublon ne compte pas');
  assert.strictEqual(ctx._labPaireAjouter(job, 0, 0, 0.5), true);
  assert.strictEqual(JSON.stringify(job.penta), '[0,0,0,1,0]', 'nulle + victoire = 1½ point');
});

test('labo : plusieurs parties a la fois ; tri par paires sur les memes ouvertures pour tous les mutants', () => _laboBac(({ fils, envois, attente, demarrer }) => {
  ctx.LAB_CFG.threads = 3;
  demarrer();
  assert.strictEqual(fils.length, 3, 'trois fils de calcul');
  const a = attente(); assert.strictEqual(a.length, 3, 'trois parties en cours');
  const st = ctx.labLoad();
  assert.strictEqual(JSON.stringify(a.map(e => e.m.wA)), JSON.stringify(st.cands.map(c => c.w)), 'un mutant par fil');
  assert.strictEqual(new Set(a.map(e => e.m.seed)).size, 1, 'les mutants jouent la meme ouverture');
  assert.ok(a.every(e => e.m.colorA === 'black' && JSON.stringify(e.m.wB) === JSON.stringify(st.champion)), 'mutant = A, Noirs ; champion = B');
  assert.ok(a.every(e => e.m.msPerMove === 350 && e.m.maxPlies === 60 && e.m.ouverture === 6 && e.m.equilibre === 600), 'regime du tri, reglages d ouverture transmis');
  assert.strictEqual(ctx._labNbFils(), 3);
  ctx.LAB_CFG.threads = 0; const sN = ctx.navigator.hardwareConcurrency;
  ctx.navigator.hardwareConcurrency = 8; assert.strictEqual(ctx._labNbFils(), 4, 'auto : la moitie des coeurs, 4 au plus');
  ctx.navigator.hardwareConcurrency = 2; assert.strictEqual(ctx._labNbFils(), 1);
  ctx.navigator.hardwareConcurrency = sN;
}));

test('labo : tri -> confirmation (nouvelles ouvertures) -> adoption -> bilan contre les poids de depart (Texel) -> generation suivante', () => _laboBac(({ envois, attente, vider, repondre, demarrer }) => {
  ctx.LAB_CFG.threads = 2;
  demarrer();
  const st0 = ctx.labLoad(), gagnant = st0.cands[1].name;
  // tri : le 2e mutant gagne tout, les autres perdent tout
  let garde = 0;
  while (ctx.labLoad().phase === 'screen' && garde++ < 100) { const e = attente()[0]; repondre(e, e.m.wA === undefined ? 'B' : (JSON.stringify(e.m.wA) === JSON.stringify(st0.cands[1].w) ? 'A' : 'B')); vider(); }
  let st = ctx.labLoad();
  assert.strictEqual(st.phase, 'confirm'); assert.strictEqual(st.confirm.name, gagnant);
  assert.strictEqual(st0.cands.filter((c, i) => i !== 1).length, 2);
  const triSeeds = new Set(envois.filter(e => e.m.maxPlies === 60).map(e => e.m.seed));
  const enAttente = attente().filter(e => e.m.msPerMove === 600);
  assert.ok(enAttente.length >= 1 && enAttente.every(e => !triSeeds.has(e.m.seed) && e.m.maxPlies === 80), 'confirmation : regime long, ouvertures neuves');
  // confirmation : le finaliste gagne tout -> adoption apres 11 paires (pas avant)
  const avant = JSON.stringify(ctx.AI_WEIGHT_PRESETS.balanced);
  garde = 0;
  while (ctx.labLoad().phase === 'confirm' && garde++ < 200) {
    const n = ctx._labPentaN(ctx.labLoad().confirm.penta);
    assert.ok(n < 11, 'pas de verdict avant 11 paires');
    repondre(attente()[0], 'A'); vider();
  }
  st = ctx.labLoad();
  assert.strictEqual(st.phase, 'bilan', 'apres adoption : mesure du gain reel');
  assert.match(st.history[0].type, /adopt/); assert.strictEqual(st.history[0].name, gagnant);
  assert.deepStrictEqual(st.champion, st0.cands[1].w);
  // v2.76 : le champion adopte remplace les poids Texel a partir du niveau 4 ; les niveaux 1 a 3 gardent les leurs
  assert.strictEqual(JSON.stringify(ctx.AI_WEIGHT_PRESETS.balanced), avant, 'niveaux 1 a 3 : poids d origine');
  ctx.SPSA_KEYS.forEach(k => assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo[k], st.champion[k]));
  assert.strictEqual(ctx.localStorage.getItem('abaLabChampionBase'), 'texel');
  assert.strictEqual(ctx._aiPoidsNiveau(4), ctx.AI_WEIGHT_PRESETS.labo); assert.strictEqual(ctx._aiPoidsNiveau(3), ctx.AI_WEIGHT_PRESETS.balanced);
  // les parties de la confirmation encore en cours reviennent : ignorees
  const base = JSON.stringify(ctx._labBasePoids(st));
  assert.strictEqual(base, JSON.stringify(ctx._labComplet(ctx.AI_WEIGHT_PRESETS.texel)));
  const bilanAvant = JSON.stringify(st.bilan.penta);
  attente().filter(e => e.m.msPerMove === 600 && JSON.stringify(e.m.wB) !== base).forEach(e => repondre(e, 'A')); vider();
  assert.strictEqual(JSON.stringify(ctx.labLoad().bilan.penta), bilanAvant, 'resultat d une phase deja tranchee ignore');
  // bilan : champion contre les poids de depart (Texel), 25 paires
  assert.match(st.bilan.name, /contre les poids Texel$/);
  assert.ok(attente().every(e => JSON.stringify(e.m.wB) === base));
  garde = 0; let k = 0;
  while (ctx.labLoad().phase === 'bilan' && garde++ < 200) { repondre(attente()[0], (k++ % 3) ? 'A' : 'B'); vider(); }
  st = ctx.labLoad();
  assert.strictEqual(st.phase, 'screen'); assert.strictEqual(st.gen, st0.gen + 1);
  assert.strictEqual(st.mesures.length, 1); assert.strictEqual(st.mesures[0].paires, 25);
  assert.ok(st.mesures[0].elo > 0 && st.mesures[0].ci > 0, 'gain reel mesure, avec sa marge');
  assert.match(st.history[0].type, /bilan/);
}));

test('labo : un mutant qui ne gagne pas est rejete ; aucun mutant a 50 % au tri -> pas de confirmation', () => _laboBac(({ attente, vider, repondre, demarrer }) => {
  ctx.LAB_CFG.threads = 4;
  demarrer();
  const gen0 = ctx.labLoad().gen; let garde = 0;
  while (ctx.labLoad().gen === gen0 && garde++ < 200) { repondre(attente()[0], 'B'); vider(); }
  const st = ctx.labLoad();
  assert.strictEqual(st.phase, 'screen'); assert.match(st.history[0].type, /tri/);
  assert.match(st.history[0].name, /aucun mutant à 50 %/);
  assert.ok(st.cands.length && st.candsGen === gen0 + 1, 'nouveaux mutants');
  // futilite : apres 2 paires perdues 0-2 sur 3, le mutant est arrete
  const job = { penta: [2, 0, 0, 0, 0], half: {}, fait: {}, stop: false };
  const s2 = ctx.labLoad(); s2.cands = [job]; ctx._labVerifierPhase(s2);
  assert.strictEqual(job.stop, true);
}));

test('labo SPSA : les poids de l IA ne changent pas pendant les iterations ; theta verifie par SPRT avant adoption', () => _laboBac(({ attente, vider, repondre, demarrer }) => {
  ctx.LAB_CFG.mode = 'spsa'; ctx.LAB_CFG.spsaVerif = 3; ctx.LAB_CFG.threads = 2;
  const ia0 = JSON.stringify(ctx.AI_WEIGHT_PRESETS.balanced);
  demarrer();
  let st = ctx.labLoad(); assert.strictEqual(st.phase, 'spsa');
  assert.strictEqual(st.spsa.theta.sumito, ctx.AI_WEIGHT_PRESETS.texel.sumito, 'v2.76 : SPSA part des poids Texel');
  assert.strictEqual(st.spsa.theta.menace, ctx.LAB_KAAH_REF.menace / 2, 'critere de KAAH eteint : depart a la moitie de la valeur de KAAH');
  const a = attente(); assert.strictEqual(a.length, 2);
  assert.strictEqual(a[0].m.seed, a[1].m.seed, 'iteration = une paire (meme ouverture)');
  assert.deepStrictEqual([a[0].m.colorA, a[1].m.colorA], ['black', 'white']);
  const champ0 = JSON.stringify(st.champion);
  let garde = 0;
  while (ctx.labLoad().phase === 'spsa' && garde++ < 100) {
    repondre(attente()[0], 'A'); vider();
    assert.strictEqual(JSON.stringify(ctx.AI_WEIGHT_PRESETS.balanced), ia0, 'l IA garde ses poids pendant SPSA');
    assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo, undefined);
    assert.strictEqual(ctx.localStorage.getItem('abaLabChampion'), null);
  }
  st = ctx.labLoad();
  assert.strictEqual(st.phase, 'confirm'); assert.strictEqual(st.confirm.source, 'spsa');
  assert.match(st.confirm.name, /3 itérations/); assert.strictEqual(st.spsa.iter, 3);
  assert.strictEqual(JSON.stringify(st.champion), champ0);
  assert.deepStrictEqual(st.confirm.w, ctx._labComplet(st.spsa.theta));
  // theta perd la verification : rejete, SPSA reprend
  garde = 0;
  while (ctx.labLoad().phase === 'confirm' && garde++ < 300) { repondre(attente()[0], 'B'); vider(); }
  st = ctx.labLoad();
  assert.strictEqual(st.phase, 'spsa'); assert.match(st.history[0].type, /rejet/);
  assert.strictEqual(st.spsa.prochVerif, 6); assert.strictEqual(JSON.stringify(st.champion), champ0);
  assert.strictEqual(JSON.stringify(ctx.AI_WEIGHT_PRESETS.balanced), ia0);
}));

test('labo : criteres de KAAH dans les mutants (16 poids), case pour les exclure, case « utiliser » qui allume et eteint le champion', () => _laboBac(() => {
  const ch = ctx._labComplet(ctx.LAB_ORIGINE);
  const tous = []; for (let g = 2; g < 12; g++) ctx.labMutants(ch, g, null).forEach(m => tous.push(m));
  assert.ok(tous.some(m => ctx.LAB_CLES_KAAH.indexOf(m.key) >= 0), 'des mutants allument des criteres de KAAH');
  const sum = tous.find(m => m.key === 'sumito'); assert.strictEqual(sum.w.sumito, 20); assert.match(sum.name, /^sumito 0→20$/);
  assert.ok(tous.every(m => Object.keys(m.w).length === 16), 'poids complets (16 cles)');
  ctx.LAB_CFG.kaah = 0;
  const sans = []; for (let g = 2; g < 12; g++) ctx.labMutants(ch, g, null).forEach(m => sans.push(m));
  assert.ok(sans.length && sans.every(m => ctx.LAB_CLES_KAAH.indexOf(m.key) < 0), 'case decochee : plus de mutant KAAH');
  ctx.LAB_CFG.kaah = 1;
  // v2.76 : un champion issu des anciens poids (sans lignee Texel) ne s'applique plus
  ctx.localStorage.setItem('abaLabChampion', JSON.stringify(Object.assign({}, ch, { sumito: 20 })));
  assert.strictEqual(ctx.applyLabChampion(), false); assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo, undefined);
  // champion de la lignee Texel : le preset « labo » (niveaux 4+), jamais les poids d'origine (niveaux 1 a 3)
  ctx.localStorage.setItem('abaLabChampionBase', 'texel');
  assert.strictEqual(ctx.applyLabChampion(), true); assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo.sumito, 20);
  assert.ok(!ctx.AI_WEIGHT_PRESETS.balanced.sumito, 'niveaux 1 a 3 : pas touches');
  ctx.labToggleUse({ checked: false }); assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo, undefined, 'case decochee : poids Texel');
  assert.strictEqual(ctx.AI_WEIGHT_PRESETS.balanced.label, 'équilibré');
  ctx.labToggleUse({ checked: true }); assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo.sumito, 20);
  ctx.resetLab(); assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo, undefined);
  assert.strictEqual(ctx.localStorage.getItem('abaLabChampionBase'), null);
  // poids incomplets ou invalides : completes
  const c2 = ctx._labComplet({ center: 7, mob: -3, sumito: 'x' });
  assert.deepStrictEqual([c2.center, c2.mob, c2.sumito, c2.piege], [7, 2, 0, 0]);
}));

test('labo : un etat de l ancien Labo (v3) est repris -- historique, compteurs, ancien Elo cumule ; puis repart des poids Texel (v2.76)', () => _laboBac(() => {
  ctx.localStorage.setItem('abaLabState', JSON.stringify({ v: 3, gen: 7, champion: { center: 6, cohesion: 6, edge: 8, mob: 2, iso: 18, dng: 14, chain: 10, fortress: 20 },
    phase: 'confirm', cands: [{ name: 'x', done: 3, target: 6, score: 2, W: 2, D: 0, L: 1 }], confirm: { name: 'edge 8→10', done: 12, target: 60, score: 9, W: 9, D: 0, L: 3, llr: 1.2 },
    totalGames: 321, eloCurve: [{ gen: 1, elo: 0 }, { gen: 5, elo: 88 }], cumElo: 88, gameLog: [], lastGood: 'cohesion',
    history: [{ gen: 5, type: '✅ adopté (SPRT)', name: 'cohesion 4→6', score: 7, games: 8, elo: '+240 Elo ± 0' }],
    spsa: { iter: 12, k: 12, theta: { center: 6.5, cohesion: 5, edge: 8, mob: 2, iso: 18, dng: 14, chain: 10, fortress: 20 }, thetaHist: [], wins: 5, draws: 1, losses: 6 } }));
  const st = ctx.labLoad();
  assert.strictEqual(st.v, 6, 'v3 -> v4 -> v5 (v2.70) -> v6 (v2.76)'); assert.strictEqual(st.base, 'texel');
  assert.strictEqual(st.gen, 7); assert.strictEqual(st.totalGames, 321);
  assert.deepStrictEqual(st.champion, ctx._labComplet(ctx.AI_WEIGHT_PRESETS.texel), 'le champion : les poids Texel');
  assert.strictEqual(st.phase, 'screen', 'le test en cours repart sur les nouvelles regles');
  assert.ok(st.cands.length && st.cands.every(c => Array.isArray(c.penta)));
  assert.strictEqual(st.ancienCumul, 88);
  assert.match(st.history[0].type, /v6/); assert.match(st.history[0].name, /l’ancien champion, issu des poids d’origine, reste dans l’historique/);
  assert.match(st.history[1].type, /v5/); assert.match(st.history[2].type, /v4/); assert.strictEqual(st.history[3].name, 'cohesion 4→6');
  // l'ancien champion reste dans l'historique des champions, entre les poids d'origine et le nouveau depart
  assert.deepStrictEqual(Array.from(st.champions, c => c.nom), ['poids d’origine', 'champion avant la v2.71', 'nouveau départ : poids Texel']);
  assert.strictEqual(st.champions[1].w[ctx.SPSA_KEYS.indexOf('cohesion')], 6);
  assert.strictEqual(st.spsa.iter, 0); assert.strictEqual(st.spsa.theta.center, ctx.AI_WEIGHT_PRESETS.texel.center);
  assert.strictEqual(st.genDepart, 5, 'le plafond de generations repart de zero');
  assert.strictEqual(JSON.parse(ctx.localStorage.getItem('abaLabState')).v, 6, 'migration enregistree');
}));

test('labo : partie trop longue -> fil remplace, partie relancee ; 3 fois de suite -> pause', () => _laboBac(({ fils, longs, attente, demarrer, vider }) => {
  ctx.LAB_CFG.threads = 1;
  demarrer();
  const e0 = attente()[0]; assert.ok(e0);
  assert.strictEqual(longs.length, 1, 'chien de garde arme');
  longs.shift()(); vider();
  assert.strictEqual(e0.w.mort, true, 'le fil bloque est arrete');
  assert.strictEqual(fils.length, 2, 'un fil neuf le remplace');
  const e1 = attente()[0];
  assert.strictEqual(e1.m.seed, e0.m.seed); assert.deepStrictEqual(e1.m.wA, e0.m.wA); assert.strictEqual(e1.m.colorA, e0.m.colorA);
  longs.shift()(); vider(); longs.shift()(); vider();
  assert.strictEqual(ctx._labRunning, false, 'en pause apres 3 parties trop longues');
}));

test('labo, cote moteur : arbitrage par CONSENSUS des deux evaluations (avant : celle du mutant seul)', () => {
  const { w, ev } = _filKaah();
  // position : Noirs au centre, Blancs au bord, autant de billes ; aucune ouverture, aucune partie : arbitrage direct
  ev(`_duelSetup=function(){ board={'4,4':'black','4,3':'black','4,5':'black','0,0':'white','0,4':'white','8,0':'white'}; capturedByBlack=0; capturedByWhite=0; };`);
  const zero = { center: 0, cohesion: 0, edge: 0, mob: 0, iso: 0, dng: 0, chain: 0, fortress: 0 };
  const gonfle = Object.assign({}, zero, { center: 400 }), neutre = zero;
  const r1 = w.playDuelGame(gonfle, neutre, 'black', 1, 30, 0, 300, 0, 1e9);
  assert.strictEqual(r1.winner, 'D', 'A se voit gagnant, B non : nulle (avant : victoire de A)');
  const r2 = w.playDuelGame(gonfle, gonfle, 'black', 1, 30, 0, 300, 0, 1e9);
  assert.deepStrictEqual([r2.winner, r2.why], ['A', 'adjEval'], 'les deux d accord : victoire');
  const r3 = w.playDuelGame(gonfle, gonfle, 'white', 1, 30, 0, 300, 0, 1e9);
  assert.strictEqual(r3.winner, 'B', 'A a les Blancs : les deux evaluations donnent les Noirs (B) gagnants');
});

test('labo, cote moteur : le rejeu (« revoir ») redonne exactement la partie jouee, ouverture comprise', () => {
  const { w, ev } = _filKaah();
  let msg = null; w.postMessage = m => { msg = m; };
  const base = { center: 6, cohesion: 4, edge: 8, mob: 2, iso: 18, dng: 14, chain: 10, fortress: 20 };
  w.self.onmessage({ data: { duelGame: true, wA: Object.assign({}, base, { mob: 4 }), wB: base, colorA: 'black', seed: 4242, msPerMove: 25, maxPlies: 14, drawWin: 300, ouverture: 4, equilibre: 600, id: 1 } });
  const r = msg.result, coups = msg.moves;
  assert.strictEqual(coups.length, r.plies, 'coups enregistres = ouverture (4) + partie');
  assert.ok(r.plies <= 18);
  const fin = ev('JSON.stringify(Object.keys(board).sort().map(function(k){ return k + board[k]; }))');
  w.self.onmessage({ data: { replayGame: true, colorA: 'black', seed: 4242, moves: coups, id: 2 } });
  const frames = msg.frames, der = frames[frames.length - 1];
  assert.strictEqual(frames.length, coups.length + 1, 'une position par coup, plus la position de depart');
  assert.strictEqual(Object.keys(frames[0].b).length, 28, 'la 1re image est la position de depart (14 contre 14)');
  assert.strictEqual(JSON.stringify(Object.keys(der.b).sort().map(k => k + (der.b[k] === 'b' ? 'black' : 'white'))), fin, 'position finale identique a la partie');
  assert.deepStrictEqual([der.cb, der.cw], [r.cb, r.cw]);
});

test('labo SPSA : une partie abandonnee (trop longue) est rejouee, l iteration se termine', () => _laboBac(({ fils, longs, attente, vider, repondre, demarrer }) => {
  ctx.LAB_CFG.mode = 'spsa'; ctx.LAB_CFG.spsaVerif = 2; ctx.LAB_CFG.threads = 2;
  demarrer();
  const [a, b] = attente(); assert.ok(a && b);
  repondre(b, 'A'); vider();                       // la partie en Blancs revient
  // la partie en Noirs ne revient jamais : chien de garde
  const chien = longs.shift(); chien(); vider();
  const relance = attente().find(e => e.m.seed === a.m.seed && e.m.colorA === 'black');
  assert.ok(relance, 'la partie abandonnee est relancee (meme ouverture, meme couleur)');
  repondre(relance, 'A'); vider();
  assert.strictEqual(ctx.labLoad().spsa.iter >= 1, true, 'l iteration se termine');
  let garde = 0;
  while (ctx.labLoad().phase === 'spsa' && garde++ < 50) { const e = attente()[0]; if (!e) break; repondre(e, 'B'); vider(); }
  assert.strictEqual(ctx.labLoad().phase, 'confirm', 'verification atteinte : rien n est reste bloque');
  // le journal ne stocke pas les poids nuls
  const ligne = JSON.parse(ctx.localStorage.getItem('abaLabDataLog'))[0];
  assert.ok(ligne.wA.center > 0 && !('piege' in ligne.wB && ligne.wB.piege === 0));
}));

/* ─── 50. Honnetete : rien d'invente sur le site ─── */
const _SRC = () => require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
test('honnetete : les chiffres de l accueil sont ceux du code (parties, puzzles), plus les chiffres BGA non dates', async () => {
  const src = _SRC();
  const nb = id => { const m = src.match(new RegExp('id="' + id + '">([^<]+)<')); return m ? parseInt(m[1].replace(/\s/g, ''), 10) : null; };
  assert.strictEqual(nb('hero-nb-puzzles'), ctx.PUZZLES.length, 'puzzles annonces = puzzles du jeu');
  assert.ok(ctx.PUZZLES.every(p => / vs /.test(p.src || '')), 'chaque puzzle vient d une vraie partie');
  assert.ok(await ctx.ensureGameBanks());
  const s = await ctx.computeCorpusStats(() => {});
  assert.strictEqual(nb('hero-nb-parties'), s.totalGames, 'parties annoncees = corpus reel');
  ['>48K<', '>2.3M<', '>127<', 'chiffres communauté (source : BGA)'].forEach(x => assert.strictEqual(src.indexOf(x), -1, 'encore present : ' + x));
});

test('honnetete : la page Ouvertures annonce le vrai nombre de parties (2 126 a la racine, pas 16 819)', () => {
  const LAY = { black: [[8,0],[8,1],[7,0],[7,1],[7,2],[6,1],[6,2],[0,3],[0,4],[1,3],[1,4],[1,5],[2,4],[2,5]],
                white: [[8,3],[8,4],[7,3],[7,4],[7,5],[6,4],[6,5],[0,0],[0,1],[1,0],[1,1],[1,2],[2,1],[2,2]] };
  const b = {}; LAY.black.forEach(p => b[p[0] + ',' + p[1]] = 'black'); LAY.white.forEach(p => b[p[0] + ',' + p[1]] = 'white');
  const r = ctx.AbaOpening.probe(b, 'black');
  const racine = r.moves.reduce((s, m) => s + m.games, 0);
  assert.strictEqual(racine, 2126);
  const src = _SRC();
  assert.ok(src.indexOf('Ce que 2 126 parties de tournoi') > 0);
  assert.strictEqual(src.indexOf('16 819 parties de tournoi'), -1);
  assert.strictEqual(src.indexOf('dans les 16819 parties'), -1);
});

test('honnetete : aucun numero de telephone ; demonstrations sous des noms clairement fictifs (plus de vrais joueurs)', () => {
  const src = _SRC();
  assert.doesNotMatch(src, /\+33\s?[1-9](\s?\d{2}){4}/, 'numero de telephone');
  assert.doesNotMatch(src, /\b0[67](\s?\d{2}){4}\b/, 'numero de portable');
  const reels = ['Gramgroum', 'Vincent_F', 'Vincent F', 'SaaBalone', 'Chriscool', 'Claudie_ABA', 'GerardN', 'Gerard Ngan', 'MarbleKing_FR', 'BoulePower', 'KosmicKnight', 'AbaloneMaster'];
  const amis = JSON.stringify(ctx.friendsData), profils = JSON.stringify(Object.keys(ctx.compareProfiles));
  reels.forEach(n => { assert.strictEqual(amis.indexOf(n), -1, 'page Amis : ' + n); assert.strictEqual(profils.indexOf(n), -1, 'page Comparer : ' + n); });
  ['online', 'offline', 'suggestions'].forEach(k => ctx.friendsData[k].forEach(f => assert.match(f.name, /\(démo\)$/)));
  const chatGeneral = src.slice(src.indexOf('id="gchat-messages"'), src.indexOf('id="gchat-input"'));
  reels.forEach(n => assert.strictEqual(chatGeneral.indexOf('>' + n + '<'), -1, 'chat general : ' + n));
  assert.ok(src.indexOf('FightClub, handle') < 0 && src.indexOf("status:'En partie vs Gramgroum'") < 0);
});

test('honnetete : le chat ne fait plus parler le joueur ; plus d actualites ni de dates inventees', () => {
  const src = _SRC();
  const chat = src.slice(src.indexOf('id="chat-messages"'), src.indexOf('id="chat-quick"'));
  assert.strictEqual(chat.indexOf('chat-msg me'), -1, 'aucun message « Vous » ecrit d avance');
  assert.strictEqual(chat.indexOf('Merci, à toi aussi'), -1);
  assert.strictEqual(src.indexOf('MSO 2026 — Résultats Ronde 1'), -1);
  assert.doesNotMatch(src.replace(/<!--[\s\S]*?-->/g, ''), /[Ii]l y a (\d+ (jours?|semaines?)|1 semaine)</, 'date relative figee dans le HTML');
});

test('honnetete : classement sans donnees -> etat vide honnete, et plus aucun chiffre simule par filtre', () => {
  const els = {}, sG = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] = els[id] || { style: {}, innerHTML: '' });
  try {
    ctx.renderLeaderboard();
    assert.strictEqual(els['lb-vide'].style.display, 'block'); assert.strictEqual(els['lb-donnees'].style.display, 'none');
    const p = { name: 'X', elo: 1500, w: 10, l: 5, d: 1, games: 16 };
    assert.strictEqual(JSON.stringify(ctx.lbVariant(p, 'blitz', 'week')), JSON.stringify(p), 'un filtre ne fabrique plus de chiffres');
  } finally { ctx.document.getElementById = sG; }
});

/* ─── 51. Version anglaise (v2.56) ─── */
const _faux = (tag, attrs, enfants) => {
  const el = { nodeType: 1, tagName: tag.toUpperCase(), _a: Object.assign({}, attrs || {}), childNodes: [], parentNode: null,
    get firstChild() { return this.childNodes[0] || null; },
    getAttribute(n) { return n in this._a ? this._a[n] : null; }, setAttribute(n, v) { this._a[n] = String(v); }, hasAttribute(n) { return n in this._a; },
    closest(sel) { assert.strictEqual(sel, '[translate="no"]'); for (let e = this; e && e.nodeType === 1; e = e.parentNode) if (e._a.translate === 'no') return e; return null; } };
  (enfants || []).forEach(c => { c.parentNode = el; el.childNodes.push(c); });
  return el;
};
const _texte = v => ({ nodeType: 3, nodeValue: v, parentNode: null });
// parcours en ordre du document, sous-arbre saute quand le filtre le rejette (2), comme un vrai TreeWalker
const _marcheur = (racine, quoi, filtre) => {
  const l = [];
  (function f(n) { n.childNodes.forEach(c => { if (c.nodeType === 1) { if (filtre && filtre.acceptNode(c) === 2) return; l.push(c); f(c); } else l.push(c); }); })(racine);
  let i = 0; return { nextNode: () => (i < l.length ? l[i++] : null) };
};

test('anglais : dictionnaire et motifs -- textes exacts, espaces conserves, nombres et noms repris, inconnu = rien', () => {
  assert.strictEqual(ctx._i18nEN('  Abandonner\n  '), '  Resign\n  ');
  assert.strictEqual(ctx._i18nEN('Commencer   la\npartie'), 'Start the game', 'espaces interieurs normalises');
  assert.strictEqual(ctx._i18nEN('À votre tour — Coup 14'), 'Your turn — Move 14');
  assert.strictEqual(ctx._i18nEN('À votre tour — Coup 40 — gain en 9'), 'Your turn — Move 40 — gain en 9', 'seul le debut connu est traduit');
  assert.strictEqual(ctx._i18nEN('Joueur Blanc : sélectionnez vos billes'), 'White player: select your marbles');
  assert.strictEqual(ctx._i18nEN('Case E5, bille noire, sélectionnée'), 'Cell E5, black marble, selected');
  assert.strictEqual(ctx._i18nEN('⛔ Poussée bloquée'), '⛔ Push blocked');
  assert.strictEqual(ctx._i18nEN('⛔ Poussée bloquée — réessaie'), '⛔ Push blocked — try again');
  assert.strictEqual(ctx._i18nEN('⛔ Raison inconnue'), null, 'motif sans traduction du reste : rien');
  assert.strictEqual(ctx._i18nEN('🛡️ Puzzle 64/138 · ⭐⭐ — Blancs jouent et parent la menace !'), '🛡️ Puzzle 64/138 · ⭐⭐ — White to play and stop the threat!');
  assert.strictEqual(ctx._i18nEN('+20 XP · Puzzle résolu'), '+20 XP · Puzzle solved');
  assert.strictEqual(ctx._i18nEN('Bille éjectée — résolu en 1 coup !'), 'Marble ejected — solved in 1 move!');
  assert.strictEqual(ctx._i18nEN('Variante communautaire reelle, 76 parties enregistrees sur AbalOnline -- seulement 12 billes par camp'),
    'Real community variant, 76 games recorded on AbalOnline — only 12 marbles per side');
  assert.strictEqual(ctx._i18nEN('Un texte que personne n a traduit'), null);
  assert.strictEqual(ctx._i18nEN('   '), null);
  // chaque motif a son mot-cle (essaye avant l'expression reguliere : la page compte des milliers de textes sans motif)
  ctx.I18N_EN_MOTIFS.forEach(m => assert.ok(typeof m[2] === 'string' ? m[2].length > 0 : Array.isArray(m[2]) && m[2].length > 0, 'motif sans mot-cle : ' + m[0]));
  assert.strictEqual(ctx._i18nEN('· TRAIT :'), '· TO MOVE:');
  assert.strictEqual(ctx._i18nEN('Prof. 8 : 10 premiers coups sur 44, 1 234 positions, 3,2 s (finie à 4,1 s)'), 'Depth 8: 10 first moves out of 44, 1 234 positions, 3,2 s (done at 4,1 s)');
});

test('anglais : chaque cle du dictionnaire existe vraiment dans le site (aucune traduction morte)', () => {
  const src = _SRC();
  const debut = src.indexOf('const I18N_EN = {'), fin = src.indexOf('function _i18nCle(');
  assert.ok(debut > 0 && fin > debut);
  const norm = x => x.replace(/\\u2019/g, '’').replace(/\\u2014/g, '—').replace(/\\u00e9/g, 'é').replace(/\\'/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&#10;/g, ' ').replace(/\s+/g, ' ');
  const hors = norm(src.slice(0, debut) + src.slice(fin));
  // textes composes par le code (morceaux concatenes) : verifies piece par piece
  const composes = { '▾ Réflexion de l’IA': [' Réflexion de l’IA', "'▾'"], '▸ Réflexion de l’IA': [' Réflexion de l’IA', "'▸'"], 'jours': ["jour'+(serieActuelle()>1?'s':'')"],
    'Les Noirs gagnent !': ["'Les ' + nomCamp(winner) + ' gagnent !'", "'Noirs'"], 'Les Blancs gagnent !': ["' gagnent !'", "'Blancs'"],
    'Les Noirs ont éjecté 6 billes adverses.': ["' ont éjecté 6 billes adverses.'"], 'Les Blancs ont éjecté 6 billes adverses.': ["' ont éjecté 6 billes adverses.'"],
    'Les Noirs ont abandonné.': ["' ont abandonné.'"], 'Les Blancs ont abandonné.': ["' ont abandonné.'"],
    '🧠 Mémoire': ["name: 'Mémoire'", "icon: '🧠'"], '👁️ Acuité': ["name: 'Acuité'"], '⚡ Réflexe': ["name: 'Réflexe'"], '🧩 Flexibilité': ["name: 'Flexibilité'"],
    '⚖️ Certitude': ["name: 'Certitude'"], '📖 Répertoire': ["name: 'Répertoire'"], '🎚️ Jugement': ["name: 'Jugement'"], '🎯 Mat au bord': ["name: 'Mat au bord'"] };
  const morts = Object.keys(ctx.I18N_EN).filter(k => {
    if (composes[k]) return composes[k].some(m => hors.indexOf(norm(m)) < 0);
    return hors.indexOf(k) < 0;
  });
  assert.deepStrictEqual(morts, [], 'cles introuvables dans le site (texte change ou faute de frappe)');
  assert.ok(Object.keys(ctx.I18N_EN).length > 500, 'dictionnaire suffisant : ' + Object.keys(ctx.I18N_EN).length);
  Object.keys(ctx.I18N_EN).forEach(k => assert.strictEqual(k, ctx._i18nCle(k), 'cle non normalisee : ' + k));
});

test('anglais : la page se traduit et se remet en francais ; zones de saisie, options-valeurs et translate="no" intactes', () => {
  const bouton = _faux('button', { title: 'Abandonner' }, [_texte('  Abandonner  ')]);
  const statut = _faux('span', {}, [_texte('À votre tour — Coup 14')]);
  const saisie = _faux('textarea', {}, [_texte('Abandonner')]);
  const opt1 = _faux('option', {}, [_texte('Variantes')]), opt2 = _faux('option', { value: 'v' }, [_texte('Variantes')]);
  const protege = _faux('div', { translate: 'no' }, [_faux('b', {}, [_texte('Abandonner')])]);
  const inconnu = _faux('p', {}, [_texte('Texte inconnu')]);
  const caseP = _faux('div', { 'aria-label': 'Case E5, bille noire' }, []);
  const racine = _faux('div', {}, [bouton, statut, saisie, _faux('select', {}, [opt1, opt2]), protege, inconnu, caseP]);
  const sW = ctx.document.createTreeWalker; ctx.document.createTreeWalker = _marcheur;
  try {
    ctx._i18nSousArbre(racine, true);
    assert.strictEqual(bouton.childNodes[0].nodeValue, '  Resign  '); assert.strictEqual(bouton.getAttribute('title'), 'Resign');
    assert.strictEqual(statut.childNodes[0].nodeValue, 'Your turn — Move 14');
    assert.strictEqual(saisie.childNodes[0].nodeValue, 'Abandonner', 'contenu d une zone de saisie');
    assert.strictEqual(opt1.childNodes[0].nodeValue, 'Variantes', 'option sans valeur : son texte EST sa valeur');
    assert.strictEqual(opt2.childNodes[0].nodeValue, 'Variants');
    assert.strictEqual(protege.childNodes[0].childNodes[0].nodeValue, 'Abandonner', 'translate="no"');
    assert.strictEqual(inconnu.childNodes[0].nodeValue, 'Texte inconnu');
    assert.strictEqual(caseP.getAttribute('aria-label'), 'Cell E5, black marble');
    ctx._i18nSousArbre(racine, true);   // deux fois de suite : rien ne bouge
    assert.strictEqual(statut.childNodes[0].nodeValue, 'Your turn — Move 14');
    statut.childNodes[0].nodeValue = 'Réécrit par le site';   // le site a change le texte entre-temps
    ctx._i18nSousArbre(racine, false);
    assert.strictEqual(bouton.childNodes[0].nodeValue, '  Abandonner  '); assert.strictEqual(bouton.getAttribute('title'), 'Abandonner');
    assert.strictEqual(opt2.childNodes[0].nodeValue, 'Variantes'); assert.strictEqual(caseP.getAttribute('aria-label'), 'Case E5, bille noire');
    assert.strictEqual(statut.childNodes[0].nodeValue, 'Réécrit par le site', 'un texte reecrit par le site n est pas ecrase');
  } finally { ctx.document.createTreeWalker = sW; }
});

test('anglais : choisie par ?lang=en ou par le menu, jamais imposee ; titre, langue de la page, evaluations', () => {
  const loc = ctx.location.search, avant = ctx.localStorage.getItem('abalone_lang'), doc = ctx.document.documentElement;
  const remettre = () => { ctx.currentLang._lu = false; ctx.currentLang._param = undefined; };
  try {
    ctx.localStorage.removeItem('abalone_lang'); remettre();
    assert.strictEqual(ctx.currentLang(), 'FR', 'sans parametre ni choix : francais');
    ctx.location.search = '?x=1&lang=en'; remettre();
    assert.strictEqual(ctx.currentLang(), 'EN'); assert.strictEqual(ctx.localStorage.getItem('abalone_lang'), 'EN', 'retenu');
    ctx.localStorage.setItem('abalone_lang', 'FR');
    assert.strictEqual(ctx.currentLang(), 'FR', 'un choix fait ensuite dans le menu l emporte');
    ctx.localStorage.setItem('abalone_lang', 'EN');
    assert.strictEqual(ctx._tr('oui', 'yes'), 'yes');
    assert.strictEqual(ctx._formatEvalIA({ e: 1090, p: 8, t: 19000, ph: 'milieu' }), 'Mid. +1090 · depth 8 · 19.0 s');
    assert.strictEqual(ctx._formatEvalIA({ e: 99996, p: 4, t: 120, ph: 'finale' }), 'End forced win · depth 4 · 120 ms');
    assert.strictEqual(ctx.directionName({ q: 1, r: 0 }), 'the right (east)');
    ctx.document.title = 'Abalassembly — Jouer'; ctx.I18N_TITRE.FR = null;
    ctx._i18nAppliquerTout('EN');
    assert.strictEqual(doc.lang, 'en'); assert.strictEqual(ctx.document.title, ctx.I18N_TITRE.EN);
    ctx._i18nAppliquerTout('FR');
    assert.strictEqual(doc.lang, 'fr'); assert.strictEqual(ctx.document.title, 'Abalassembly — Jouer');
    ctx.localStorage.setItem('abalone_lang', 'FR');
    assert.strictEqual(ctx._tr('oui', 'yes'), 'oui');
    assert.strictEqual(ctx._formatEvalIA({ e: 1090, p: 8, t: 19000, ph: 'milieu' }), 'Mil. +1090 · prof. 8 · 19,0 s', 'le francais ne change pas');
  } finally {
    ctx.location.search = loc; remettre();
    if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant);
  }
});

test('anglais : l aide anglaise cite les libelles traduits du site ; menu de langue visible ; message « gratuit pour toujours »', () => {
  const src = _SRC();
  const en = src.slice(src.indexOf('id="aide-rubriques-en"'), src.indexOf('<div class="page" id="page-mentions">'));
  const valeurs = Object.values(ctx.I18N_EN).concat(Object.values(ctx.TRANSLATIONS.EN));
  const existe = l => valeurs.some(v => v === l || v.endsWith(' ' + l) || v.startsWith(l + ' '));
  const cites = ['Play', 'Set up your game', 'Starting layout', 'Opponent', 'Who starts?', 'Level', 'AI style', 'Max thinking time (s)', 'Time control', 'Aids',
    'Start the game', 'Customize…', 'Clock', 'Against the AI', 'Same device', 'Discovery', '↩️ Undo last move', '💡 Suggest a move', '🧠 Why this move?', '🤝 Offer a draw',
    'Resign', '🔄 Flip', 'Copy', 'Permutations', '📋 List', '📝 Comments', '📋 Copy', '▸ AI reasoning', 'Eval.', 'Time', 'Under it', 'Expected line', '🔍 Analyze the game', '⚠️ Review my mistakes',
    '▶ Replay the game', '⟨ Previous', 'Next ⟩', '📤 Share', '📋 Export the game', 'History', '📤 Export all (Aba-Pro)', '📥 Import', '📦 Export my data (JSON)',
    '📥 Import my data (JSON)', 'Create a game', 'Join', 'Game by code', 'Game rules', 'On a real board', 'Puzzles', 'Openings', 'Analysis', 'My statistics', 'Brain Gym',
    '⚔️ Brain Duel', 'Connect to a friend', 'Start a duel', 'Trainer course', 'Game library', 'Corpus stats', 'Endgame tables', 'AI Lab',
    'Photo / board detection', 'Watch', 'Tournament', 'Variants', 'Editor', 'Settings', 'Kids mode'];
  const absents = cites.filter(l => en.indexOf(l) < 0);
  assert.deepStrictEqual(absents, [], 'libelles annonces mais absents de l aide anglaise');
  const inventes = cites.filter(l => !existe(l));
  assert.deepStrictEqual(inventes, [], 'libelles de l aide anglaise qui ne sont pas ceux du site traduit');
  assert.match(src, /<div class="lang-select" id="lang-select"><!--/, 'menu de langue visible');
  assert.match(src, /<p class="hero-libre">Gratuit pour toujours\. Sans pub, sans compte obligatoire, sans mesure d’audience\. Code ouvert \(GPL\)\.<\/p>/);
  assert.strictEqual(ctx._i18nEN('Gratuit pour toujours. Sans pub, sans compte obligatoire, sans mesure d’audience. Code ouvert (GPL).'), 'Free forever. No ads, no account needed, no analytics. Open source (GPL).');
  assert.match(src, /html\[lang="en"\] \.fr-only \{ display: none !important; \}/);
  assert.match(src, /<span data-i18n="learn\.le">Le<\/span> <strong/); assert.strictEqual(ctx.TRANSLATIONS.EN['learn.le'], 'The');
});

test('regles : chiffres verifiables (4,5 millions, Mensa Select 1990) et mise en place exacte (5 + 6 + 3 billes)', () => {
  const src = _SRC();
  assert.strictEqual(src.indexOf('plus de 5 millions'), -1); assert.strictEqual(src.indexOf('Prix du Jouet Éducatif'), -1);
  assert.ok(src.indexOf('plus de 4,5 millions d\'exemplaires') > 0 && src.indexOf('premiers prix Mensa Select') > 0);
  assert.strictEqual(src.indexOf('dite "Belgique"'), -1, 'la disposition standard n est pas la « Belgique »');
  assert.ok(src.indexOf('(5 et 6 billes) et les 3 cases centrales de la troisième') > 0);
  // la disposition standard du moteur : 5 + 6 + 3 billes par camp, rangees du milieu vides
  const L = ctx.LAYOUTS.standard || ctx.LAYOUTS.classic;
  if (L && L.black) {
    const parRangee = {}; L.black.forEach(p => { parRangee[p[0]] = (parRangee[p[0]] || 0) + 1; });
    assert.deepStrictEqual(Object.values(parRangee).sort((a, b) => a - b), [3, 5, 6]);
  }
});

test('problemes : chaque bille sur le plateau, une ejection existe, la solution nomme la bille vraiment ejectee', () => {
  const els = {}, sG = ctx.document.getElementById, b0 = ctx.board, cb = ctx.CapturedByBlack.get(), cw = ctx.CapturedByWhite.get(), idx0 = ctx.currentPuzzleIdx;
  const resolus = ctx.puzzlesData.map(p => p.solved), titres = ctx.localStorage.getItem('abaSolvedPuzzleTitles');
  ctx.document.getElementById = id => (els[id] = els[id] || { style: {}, innerHTML: '', textContent: '' });
  const coup = ctx.showToast; ctx.showToast = () => {};
  try {
    ctx.puzzlesData.forEach((p, i) => {
      p.black.concat(p.white).forEach(([r, c]) => assert.ok(r >= 0 && r < 9 && c >= 0 && c < ctx.ROWS[r], 'puzzle ' + (i + 1) + ' : bille hors du plateau ' + r + ',' + c));
      const b = {}; p.black.forEach(([r, c]) => b[r + ',' + c] = 'black'); p.white.forEach(([r, c]) => b[r + ',' + c] = 'white');
      const sol = ctx.findEjectingMoveOn(b);
      assert.ok(sol, 'puzzle ' + (i + 1) + ' : aucune ejection possible');
      // le coup joue pour de vrai : quelle blanche disparait ?
      ctx.board = Object.assign({}, b);
      const info = ctx.validateMove(sol.cells, sol.dir, 'black');
      ctx.applyMove({ cells: sol.cells, dir: sol.dir, info: info }, 'black');
      const restantes = Object.keys(ctx.board).filter(k => ctx.board[k] === 'white').length;
      assert.strictEqual(restantes, p.white.length - 1, 'puzzle ' + (i + 1) + ' : une seule blanche en moins');
      // la blanche ejectee : celle dont la case d origine n a plus de blanche ET qui n a pas ete simplement poussee d un cran
      const avant = new Set(p.white.map(([r, c]) => r + ',' + c)), apres = new Set(Object.keys(ctx.board).filter(k => ctx.board[k] === 'white'));
      const disparues = [...avant].filter(k => !apres.has(k)), arrivees = [...apres].filter(k => !avant.has(k));
      assert.ok(disparues.length >= 1 && disparues.length - arrivees.length === 1);
      ctx.currentPuzzleIdx = i; ctx.showPuzzleSolution();
      const m = /La bille blanche \(([a-i]\d)\) est éjectée/.exec(els['puzzle-solution-text'].textContent);
      assert.ok(m, 'puzzle ' + (i + 1) + ' : solution sans bille nommee');
      // la bille nommee etait la plus avancee de la file poussee : une blanche d origine qui a disparu, en bord de plateau
      const nommee = p.white.find(([r, c]) => ctx.coordToABAPRO(r, c) === m[1]);
      assert.ok(nommee, 'puzzle ' + (i + 1) + ' : la bille nommee (' + m[1] + ') n est pas une blanche du puzzle');
      const ax = ctx.rcToAxial(nommee[0], nommee[1]);
      assert.strictEqual(ctx.axialToRc(ax.q + sol.dir.q, ax.r + sol.dir.r), null, 'puzzle ' + (i + 1) + ' : ' + m[1] + ' n est pas au bord dans le sens de la poussee');
      ctx.board = b0; ctx.CapturedByBlack.set(cb); ctx.CapturedByWhite.set(cw);
    });
  } finally {
    ctx.document.getElementById = sG; ctx.showToast = coup; ctx.board = b0; ctx.CapturedByBlack.set(cb); ctx.CapturedByWhite.set(cw); ctx.currentPuzzleIdx = idx0;
    ctx.puzzlesData.forEach((p, i) => { p.solved = resolus[i]; });
    if (titres === null) ctx.localStorage.removeItem('abaSolvedPuzzleTitles'); else ctx.localStorage.setItem('abaSolvedPuzzleTitles', titres);
  }
});

test('honnetete : la carte du joueur ne montre plus le prenom de l auteur a tout le monde ; la couleur annoncee est celle tenue', () => {
  assert.strictEqual(_SRC().indexOf('>Vous (' + _NOMS_AUTEUR[0] + ')<'), -1);
  const els = {}, sG = ctx.document.getElementById, u = ctx.currentUser, c = ctx.HumanColor.get();
  ctx.document.getElementById = id => (els[id] = els[id] || { style: {}, textContent: '' });
  try {
    ctx.currentUser = null; ctx.HumanColor.set('white'); ctx._majCarteJoueur();
    assert.strictEqual(els['me-name-lg'].textContent, 'Vous'); assert.strictEqual(els['me-billes-lg'].textContent, 'Vos billes: Blanches ○');
    ctx.currentUser = { username: 'Alex' }; ctx.HumanColor.set('black'); ctx._majCarteJoueur();
    assert.strictEqual(els['me-name-lg'].textContent, 'Vous (Alex)'); assert.strictEqual(els['me-avatar-lg'].textContent, 'A');
    assert.strictEqual(els['me-billes-lg'].textContent, 'Vos billes: Noires ●');
    assert.strictEqual(ctx._i18nEN('Vous (Alex)'), 'You (Alex)'); assert.strictEqual(ctx._i18nEN('Vos billes: Blanches ○'), 'Your marbles: White ○');
  } finally { ctx.document.getElementById = sG; ctx.currentUser = u; ctx.HumanColor.set(c); }
});

/* ─── 52. v2.57 : ce qui ne marchait pas (Parametres, profil, partage, comptes), et le Defi du jour #N ─── */
const _sansScripts = src => src.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');

test('v2.57 parametres : chaque onglet a son panneau, et le changement d onglet ne tourne plus en boucle', () => {
  const src = _SRC();
  assert.strictEqual(src.indexOf('_origShowSettingsTab'), -1, 'l ancienne enveloppe qui s appelait elle-meme');
  const onglets = Array.from(new Set((src.match(/showSettingsTab\('([a-z]+)'\)/g) || []).map(m => m.slice(17, -2))));
  assert.ok(onglets.length >= 5, 'onglets : ' + onglets.join(','));
  onglets.forEach(t => assert.ok(src.indexOf('id="spanel-' + t + '"') > 0, 'onglet sans panneau : ' + t));
  // dans un faux DOM : un seul onglet et un seul panneau actifs, ceux demandes
  const mk = id => ({ id: id, classList: { on: false, toggle(c, v) { this.on = !!v; }, add() { this.on = true; }, remove() { this.on = false; }, contains() { return this.on; } } });
  const tabs = onglets.map(t => mk('stab-' + t)), panels = onglets.map(t => mk('spanel-' + t));
  const sQ = ctx.document.querySelectorAll, sG = ctx.document.getElementById;
  ctx.document.querySelectorAll = sel => sel === '.settings-tab' ? tabs : sel === '.settings-panel' ? panels : [];
  ctx.document.getElementById = id => panels.find(p => p.id === id) || tabs.find(p => p.id === id) || sG.call(ctx.document, id);
  try {
    ['accessibility', 'permissions', 'general'].forEach(t => {
      if (onglets.indexOf(t) < 0) return;
      ctx.showSettingsTab(t);
      assert.deepStrictEqual(panels.filter(p => p.classList.on).map(p => p.id), ['spanel-' + t]);
      assert.deepStrictEqual(tabs.filter(p => p.classList.on).map(p => p.id), ['stab-' + t]);
    });
    ctx.showSettingsTab('inexistant');   // rien ne casse
  } finally { ctx.document.querySelectorAll = sQ; ctx.document.getElementById = sG; }
});

test('v2.57 pages : chaque page ferme ses balises <div> (le profil et les Parametres debordaient sur les pages suivantes)', () => {
  const html = _sansScripts(_SRC());
  const debuts = []; const re = /<div class="page"[^>]*id="(page-[^"]+)"/g; let m;
  while ((m = re.exec(html))) debuts.push({ i: m.index, id: m[1] });
  assert.ok(debuts.length > 30);
  const fins = html.indexOf('</main>') > 0 ? html.indexOf('</main>') : html.length;
  debuts.forEach((d, k) => {
    const bout = html.slice(d.i, k + 1 < debuts.length ? debuts[k + 1].i : fins);
    const ouvre = (bout.match(/<div\b/g) || []).length, ferme = (bout.match(/<\/div>/g) || []).length;
    if (k + 1 < debuts.length) assert.strictEqual(ouvre - ferme, 0, d.id + ' : ' + ouvre + ' <div> pour ' + ferme + ' </div>');
  });
});

test('v2.57 profil : plus rien d ecrit en dur (serie de 18 jours, parties d ocj94, courbe « 1388 → 1489 », rang mondial, succes offerts)', () => {
  const src = _SRC();
  ['Série de 18 jours', 'abal.online · ocj94', 'Victoire vs fargokayogi', 'ELO départ (1 Avr)', '>1489<', 'Rang mondial', "name:'Premier sang'",
   "u ? (u.streak||0) : 18", 'Les parties jouées ne sont pas encore enregistrées', 'id="top-streak"', '⚡ 14 928'].forEach(t => assert.strictEqual(src.indexOf(t), -1, 'encore present : ' + t));
  // la serie : la vraie, et les jours coches seulement s'ils en font partie
  const els = {}, crees = [], sG = ctx.document.getElementById, sC = ctx.document.createElement, avant = JSON.stringify(ctx.progress);
  ctx.document.getElementById = id => (els[id] = els[id] || { id: id, textContent: '', innerHTML: '', style: {}, appendChild(x) { crees.push(x); } });
  ctx.document.createElement = () => ({ className: '', title: '', textContent: '' });
  try {
    const auj = ctx.todayStr(), il_y_a = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    Object.assign(ctx.progress, { streak: 3, lastActive: auj, bestStreak: 5 });
    ctx.renderStreak();
    assert.strictEqual(els['streak-title'].textContent, 'Série de 3 jours');
    assert.match(els['streak-sub'].textContent, /Série tenue aujourd’hui/); assert.match(els['streak-sub'].textContent, /Record : 5 jours/);
    assert.strictEqual(crees.length, 7);
    assert.deepStrictEqual(crees.map(x => /done/.test(x.className)), [false, false, false, false, true, true, true]);
    crees.length = 0;
    Object.assign(ctx.progress, { streak: 4, lastActive: il_y_a(3) });   // pas joue depuis 3 jours : la serie est rompue
    assert.strictEqual(ctx.serieActuelle(), 0);
    ctx.renderStreak();
    assert.strictEqual(els['streak-title'].textContent, 'Pas de série en cours');
    assert.deepStrictEqual(crees.map(x => /done/.test(x.className)), [true, true, true, true, false, false, false], 'les 4 jours joues restent coches, pas les suivants');
    // la courbe ELO : tiree de l'historique, ou vide
    Object.assign(ctx.progress, { elo: 1010, eloHistory: [{ date: il_y_a(40), elo: 1000 }, { date: il_y_a(10), elo: 1030 }, { date: il_y_a(2), elo: 1010 }] });
    ctx.renderProfileEloCard();
    assert.match(els['profile-elo-card'].innerHTML, /<path d="M0,\d+ L\d+,\d+ L\d+,\d+"/);
    assert.match(els['profile-elo-card'].innerHTML, /ELO maximum<\/span><span[^>]*>1030</);
    assert.strictEqual(els['profile-elo-diff'].textContent, '+10 pts');
    Object.assign(ctx.progress, { eloHistory: [] });
    ctx.renderProfileEloCard();
    assert.match(els['profile-elo-card'].innerHTML, /La courbe apparaît après deux journées de jeu/);
  } finally {
    ctx.document.getElementById = sG; ctx.document.createElement = sC;
    const p0 = JSON.parse(avant); Object.keys(ctx.progress).forEach(k => { if (!(k in p0)) delete ctx.progress[k]; }); Object.assign(ctx.progress, p0);
  }
});

test('v2.57 partage : le message suit la vraie fin de partie (plus de « Je viens de gagner » apres une defaite), et aucun lien invente', () => {
  const src = _SRC();
  ['Je viens de gagner une partie', 'discord.gg/abalassembly', 'youtube.com/@abalassembly', 'twitch.tv/abalassembly'].forEach(t => assert.strictEqual(src.indexOf(t), -1, 'encore present : ' + t));
  const f0 = ctx._finPartie;
  try {
    const fin = o => Object.assign({ winner: 'black', reason: null, cb: 6, cw: 2, coups: 48, mode: 'ai', moi: 'black', niveau: 4, adv: '', duree: 0, plateau: {}, date: new Date(2026, 9, 15) }, o);
    ctx._finPartie = fin({});
    assert.strictEqual(ctx.buildShareText(), 'J’ai battu l’IA niveau 4 à Abalone : 6-2, en 48 coups 🏆');
    ctx._finPartie = fin({ winner: 'white', cb: 2, cw: 6 });
    assert.strictEqual(ctx.buildShareText(), 'Battu par l’IA niveau 4 à Abalone (2-6, 48 coups). Revanche ? ⚫⚪');
    ctx._finPartie = fin({ winner: 'black', moi: 'white', cb: 6, cw: 3, reason: 'resign' });
    assert.strictEqual(ctx.buildShareText(), 'Battu par l’IA niveau 4 à Abalone (3-6 par abandon, 48 coups). Revanche ? ⚫⚪');
    ctx._finPartie = fin({ mode: 'local', winner: 'white', cb: 1, cw: 6 });
    assert.strictEqual(ctx.buildShareText(), 'Partie d’Abalone à deux : les Blancs gagnent 6-1 en 48 coups ⚫⚪');
    ctx._finPartie = fin({ winner: null, cb: 3, cw: 3, mode: 'live', adv: 'Alex' });
    assert.strictEqual(ctx.buildShareText(), 'Partie nulle à Abalone contre Alex (3-3, 48 coups) ⚫⚪');
    const I = ctx.infosFinPartie(fin({ winner: 'white', cb: 2, cw: 6 }));
    assert.strictEqual(I.titre, 'DÉFAITE'); assert.strictEqual(I.score, '2 – 6', 'du point de vue du joueur');
    assert.strictEqual(ctx.infosFinPartie(fin({ mode: 'local', winner: 'white', cb: 1, cw: 6 })).score, '6 – 1', 'a deux : du point de vue du gagnant');
    ctx._finPartie = null;
    assert.doesNotMatch(ctx.buildShareText(), /gagn|battu/i, 'sans partie terminee, aucune victoire annoncee');
  } finally { ctx._finPartie = f0; }
});

test('v2.57 comptes : un profil local a un vrai mot de passe ; plus de compte « fightclub », de Google ou Discord factices, ni d e-mail « envoye »', async () => {
  const src = _SRC();
  ["'fightclub':", 'FightClub (' + _NOMS_PRIVES[1] + ')', 'Email de réinitialisation envoyé', "showToast('🔗 Connexion Google", "showToast('🔗 Inscription Discord",
   'Visible par les autres joueurs', 'Rejoignez Abalone', 'compte Abalone', 'id="spanel-writer"', 'function publishArticle'].forEach(t => assert.strictEqual(src.indexOf(t), -1, 'encore present : ' + t));
  const u0 = ctx.currentUser, sess = ctx.localStorage.getItem('abalone_session'), reg = ctx.localStorage.getItem('abalone_profils');
  try {
    ctx.localStorage.removeItem('abalone_profils');
    let r = await ctx.profilCreation('Alex', 'motdepasse1');
    assert.ok(r.ok); assert.strictEqual(ctx.currentUser.username, 'Alex');
    const p = JSON.parse(ctx.localStorage.getItem('abalone_profils')).alex;
    assert.ok(p && /^[0-9a-f]{64}$/.test(p.passwordHash), 'empreinte PBKDF2 gardee'); assert.strictEqual(p.password, undefined, 'jamais le mot de passe lui-meme');
    r = await ctx.profilCreation('ALEX', 'autremotdepasse'); assert.ok(!r.ok, 'meme nom : refuse');
    r = await ctx.profilConnexion('alex', 'mauvais'); assert.ok(!r.ok); assert.match(r.msg, /Mot de passe incorrect/);
    r = await ctx.profilConnexion('Inconnu', 'x'); assert.ok(!r.ok); assert.match(r.msg, /Aucun profil « Inconnu »/);
    r = await ctx.profilConnexion('ALEX', 'motdepasse1'); assert.ok(r.ok, 'par le nom, sans tenir compte des majuscules');
    // un profil d'avant (aucun mot de passe garde) : le premier mot de passe donne devient le sien
    const tous = JSON.parse(ctx.localStorage.getItem('abalone_profils')); tous.ancien = { username: 'Ancien', color: '#2d5a3d' };
    ctx.localStorage.setItem('abalone_profils', JSON.stringify(tous));
    r = await ctx.profilConnexion('ancien', 'premier123'); assert.ok(r.ok && r.nouveauMdp);
    r = await ctx.profilConnexion('ancien', 'autre'); assert.ok(!r.ok, 'ensuite il est verifie');
  } finally {
    ctx.currentUser = u0;
    if (sess === null) ctx.localStorage.removeItem('abalone_session'); else ctx.localStorage.setItem('abalone_session', sess);
    if (reg === null) ctx.localStorage.removeItem('abalone_profils'); else ctx.localStorage.setItem('abalone_profils', reg);
  }
});

test('v2.57 parrainage : plus de « 100 XP par ami » impossible a tenir sans serveur ; l ami garde son bonus', () => {
  const src = _SRC();
  assert.strictEqual(src.indexOf('XP</strong> par ami qui rejoint'), -1);
  assert.strictEqual(src.indexOf("localStorage.setItem('abalone_referral_credits'"), -1, 'plus de « simulation sans backend »');
  const m = { innerHTML: '', style: {}, classList: { add() {}, remove() {} } }, sG = ctx.document.getElementById;
  ctx.document.getElementById = id => id === 'referral-modal' ? m : sG.call(ctx.document, id);
  try {
    ctx.openReferralModal();
    assert.match(m.innerHTML, /\+50 XP<\/strong> de bienvenue/); assert.match(m.innerHTML, /pas de récompense pour vous/);
  } finally { ctx.document.getElementById = sG; }
});

test('v2.57 defi du jour : un numero par jour civil, un tirage sans remise par cycle de 78 jours, des puzzles figes', () => {
  assert.strictEqual(ctx.DEFI_NB, 78); assert.strictEqual(ctx.SINGLE_MOVE_PUZZLE_COUNT, 78);
  assert.strictEqual(ctx.defiNumero(new Date(2026, 9, 14, 0, 5)), 1, '#1 = 14 octobre 2026, jour de la v2.57');
  assert.strictEqual(ctx.defiNumero(new Date(2026, 9, 14, 23, 59)), 1);
  assert.strictEqual(ctx.defiNumero(new Date(2026, 9, 15, 0, 1)), 2, 'nouveau defi a minuit');
  assert.strictEqual(ctx.defiNumero(new Date(2026, 9, 13, 12)), 1, 'jamais avant #1');
  assert.strictEqual(ctx.defiNumero(new Date(2026, 11, 31, 12)), 79);
  assert.strictEqual(ctx.defiNumero(new Date(2027, 0, 1, 12)), 80, 'le cycle suivant commence au #79');
  const cycle = k => { const v = []; for (let n = 1 + 78 * k; n <= 78 * (k + 1); n++) v.push(ctx.defiIndex(n)); return v; };
  const c0 = cycle(0), c1 = cycle(1);
  assert.deepStrictEqual(c0.slice().sort((a, b) => a - b), Array.from({ length: 78 }, (_, i) => i), 'chaque puzzle une fois par cycle');
  assert.deepStrictEqual(c1.slice().sort((a, b) => a - b), Array.from({ length: 78 }, (_, i) => i));
  assert.notDeepStrictEqual(c0, c1, 'un autre ordre au cycle suivant');
  // FIGE : un numero designe le meme puzzle pour tout le monde, aujourd'hui et dans un an. Changer ces valeurs
  // changerait les defis deja joues et partages (« #12 ⭐⭐ 🟩 ») : ne pas les modifier.
  assert.deepStrictEqual(c0.slice(0, 10), [11, 39, 61, 51, 37, 1, 50, 0, 77, 62]);
  assert.deepStrictEqual(c1.slice(0, 5), [65, 47, 63, 77, 73]);
  const emp = require('crypto').createHash('sha256').update(JSON.stringify(ctx.PUZZLES.slice(0, 78).map(p =>
    [p.c, p.bm, p.wm, p.cb, p.cw, p.sol.cells.map(x => [x.r, x.c]), [p.sol.dir.q, p.sol.dir.r], !!p.def]))).digest('hex');
  assert.strictEqual(emp, 'cbdd6abe1d6ba7969ec19b6648b69c916c6c08b21f60720dc941dfc3c4c8313b',
    'les 78 puzzles du defi ont change : un nouveau puzzle s ajoute APRES eux, jamais au milieu');
  assert.strictEqual(ctx._defiDepuisAdresse('?defi=1'), 1);
  assert.strictEqual(ctx._defiDepuisAdresse('?lang=en&defi'), ctx.defiNumero());
  assert.strictEqual(ctx._defiDepuisAdresse('?defi=999999'), ctx.defiNumero(), 'un defi futur : celui du jour');
  assert.strictEqual(ctx._defiDepuisAdresse('?ref=ABA-1'), null);
});

test('v2.57 defi du jour : grille 🟥🟨🟩⬛, phrase et texte a partager, sans rien devoiler de la solution', () => {
  const avant = JSON.stringify(ctx.progress), sT = ctx.setTimeout, en0 = ctx._defiEnCours, plus = [];
  const sX = ctx.addXp, sB = ctx.awardBadge, sR = ctx.renderEngageBar, sD = ctx.renderDailyCard, sH = ctx.updateHeroDaily;
  ctx.setTimeout = () => 0; ctx.addXp = (n, r) => plus.push(n + ' ' + r); ctx.awardBadge = () => {}; ctx.renderEngageBar = () => {}; ctx.renderDailyCard = () => {}; ctx.updateHeroDaily = () => {};
  try {
    ctx.progress.defis = {};
    const n = ctx.defiNumero(), idx = ctx.defiIndex(n), P = ctx.PUZZLES[idx];
    ctx._defiEnCours = { n: n, idx: idx, depuis: Date.now() - 42000 };
    ctx._defiSurPuzzle(idx + 1, 'x');                    // un autre puzzle : ne compte pas
    assert.strictEqual(ctx.defiEtat(n), null);
    ['x', 'i', 'i', 'v'].forEach(c => ctx._defiSurPuzzle(idx, c));
    const e = ctx.defiEtat(n);
    assert.strictEqual(e.e, 'xiv', 'l indice ne compte qu une fois'); assert.strictEqual(e.f, 'v');
    assert.ok(e.ms >= 42000 && e.ms < 44000, 'temps passe : ' + e.ms);
    assert.strictEqual(ctx._defiEnCours, null);
    assert.deepStrictEqual(plus, ['25 Défi du jour #' + n]);
    ctx._defiSurPuzzle(idx, 'x');                         // termine : plus rien ne compte
    assert.strictEqual(ctx.defiEtat(n).e, 'xiv');
    const t = ctx.texteDefi(n).split('\n');
    assert.strictEqual(t[0], 'Abalassembly — Défi du jour #' + n + ' ' + '⭐'.repeat(P.d || 1));
    assert.strictEqual(t[1], '🟥🟨🟩 Trouvé au 2e essai, avec l’indice · ⏱ 0:42');
    assert.strictEqual(t[2], '🔥 Série : 1 jour');
    assert.strictEqual(t[3], ctx.SHARE_URL + '?defi=' + n);
    assert.strictEqual(ctx.texteDefi(n).indexOf(P.lab), -1, 'la solution n apparait pas');
    assert.doesNotMatch(ctx.texteDefi(n), /\b[a-i][1-9]\b/, 'aucune case nommee');
    // la veille aussi trouvee : serie de 2 ; la solution affichee casse la serie
    assert.strictEqual(e.j, n, 'fini le jour meme');
    ctx.progress.defis[n - 1] = { e: 'v', f: 'v', ms: 5000, j: n - 1 };
    assert.strictEqual(ctx.defiSerie(), n > 1 ? 2 : 1);
    ctx.progress.defis[n - 1].j = n;                     // rejoue plus tard par son lien : ne compte pas dans la serie
    assert.strictEqual(ctx.defiSerie(), 1);
    ctx.progress.defis[n - 1].j = n - 1;
    ctx.progress.defis[n] = { e: 'xs', f: 's', ms: 0 };
    assert.strictEqual(ctx.defiPhrase(ctx.defiEtat(n)), 'Solution affichée');
    assert.strictEqual(ctx._defiCases('xs'), '🟥⬛');
    assert.strictEqual(ctx.defiSerie(), n > 1 ? 1 : 0, 'la serie d hier tient encore aujourd hui, mais ne compte pas le defi vu');
    assert.strictEqual(ctx.defiPhrase({ e: 'v', f: 'v' }), 'Trouvé du premier coup');
  } finally {
    ctx.setTimeout = sT; ctx._defiEnCours = en0; ctx.addXp = sX; ctx.awardBadge = sB; ctx.renderEngageBar = sR; ctx.renderDailyCard = sD; ctx.updateHeroDaily = sH;
    const p0 = JSON.parse(avant); Object.keys(ctx.progress).forEach(k => { if (!(k in p0)) delete ctx.progress[k]; }); Object.assign(ctx.progress, p0);
  }
});

test('v2.57 defi et probleme du mois : ouverts sur le plateau de la partie, sans nouvelle partie ; une nouvelle partie quitte le mode puzzle', () => {
  const src = _SRC();
  assert.ok(/function playMonthlyPuzzle\(\) \{[^}]*ouvrirPuzzleSurPlateau\(mc\.idx\)/.test(src), 'le probleme du mois ne restait pas sur la page Problemes');
  assert.ok(/function resetGame\(\) \{\s*try \{ if \(typeof _puzzleFermer === 'function'\) _puzzleFermer\(\); \}/.test(src));
  const sP = ctx.showPage, sS = ctx.startPuzzle, vus = [];
  ctx.showPage = nom => vus.push(nom + (ctx._puzzleOuverture ? ' (puzzle)' : ''));
  ctx.startPuzzle = idx => vus.push('puzzle ' + idx);
  try {
    ctx.ouvrirPuzzleSurPlateau(7);
    assert.deepStrictEqual(vus, ['game (puzzle)', 'puzzle 7']);
    assert.strictEqual(ctx._puzzleOuverture, false);
  } finally { ctx.showPage = sP; ctx.startPuzzle = sS; }
  const pa0 = ctx._puzzleActive, sG = ctx.document.getElementById, bar = { style: { display: 'flex' } };
  ctx.document.getElementById = id => id === 'puzzle-bar' ? bar : sG.call(ctx.document, id);
  try {
    ctx._puzzleActive = { idx: 3, sig: 'x', alts: [], tries: 0 };
    ctx._puzzleFermer();
    assert.strictEqual(ctx._puzzleActive, null); assert.strictEqual(bar.style.display, 'none');
  } finally { ctx._puzzleActive = pa0; ctx.document.getElementById = sG; }
});

/* ─── 53. v2.58 : Liste et Commentaires de la partie, comme dans Uncle Lolo's Abalone (ULA) ─── */
// La partie du journal d'ULA joint par ocj94 (Marguerite belge, ULA niveau 3, 217 coups, 6-2) :
// les coups seuls, dans l'ordre final (coups repris compris)
const ULA_PARTIE = [
  'i9h8 a5b5 i8h7 a4b4 a1b1 i5h5 h8g7 h4h5 h9g8 g4g5f3 h8g8 i6h5 c1c3d2 c5c6d6 b1b3c1 b5b6c5',
  'g6f6 h5g5 g8f7 h6g5 d2c2 g4g5 b2a2b1 b4c4 f7e6 a2b3a3 f8e7 b4c5 g7f7 c5d6 g9g8 f8e7',
  'g8f8 a3b4 a1b2 c5d6 g9g8 b4a4 c3c4 f8e7 f6e5 c6d6 g8f8 a4b5 b2b3 e3f4 c1d2 d7e8',
  'd2e3 d6c5 b1b2 c5b4 c4c5 a3b4 b3c4 h6g5 b2b3 e3f4 d2e3 b4a4 f6g7 f3f4 g7f7 a4b5a3',
  'd4e5 h6g5 d2d3 e3f3 d4d5 d8e8 d7e7 i7h6 e5d5 b4b5 d5c5 e8f8 h8g7 f8e8 e7f8 h6h5',
  'b5c5 g8h8 e4e5 h7g6 e6e5 h8h7 g7f7 d7d8 f7g8 f3f4 d6d5 f4f5 d4e5 a5b6 e5f6 b6c7c6',
  'f9g9 h8h7 d3e4d4 c6d6 c2d3 h6g6 e5e6 f6f7 f9e8 c6d6 e8e7 h7g6 d7e8 g6f5 d4d5 g5f5',
  'g9g8 e9f9 c5d6 d5d4 g6g7 h5g5 g8f8 a3b4 b5c5 d3c3 a3a4 b4b3 a4b4 b3c3 c4c5 d4d5',
  'b4b5 b2c3 g7g8 g5f4 g8h9 d4e5 c6d6 f4e4 h9g9 d7c6 g9f9 c3d4 f9e8 f5g5 h8g8 g6f5',
  'c2c3 g5f4 c3c4 f4e4 b4b5 c4d4 b6a5 f4e4 g7g8 c4d4 e9d8 e4f5 e8e7 e3d3 e7e6 e3f4',
  'g9f8 c3c4 g8f8 f4g5 b5b4 c6b5 e8d7 c4d4 e7e6 f7f6 f8f7 f4f5 f3f4 f6f5 c6d6 h6g6h7',
  'f8e7 e3d3 f3e3 g5f4 a5b6 e3f4 b6c6 b5a4 c6c5 a4b5 c4c5 g5f4 d2c2 e3f3 c2b2 f3e3',
  'b2b3 e3d3 a3a4 b3c4 c7c6 c2b2 c6c5 b2b3 e5f6 h8g8 e4e5 c2d3 e7e6 b3b2 c3b3 e3d3',
  'b3b4 b6c6 c4c5 f4g5 c5c6 d4d5c4 c7d7 c3c4d4 g7f6 b2c3b3 d7e7 g7g6 f7f6 b3c4 f7f6 f3e3',
  'a4b5 e3d2 d7e7 g8h8 e7f7 h8i8 f7g7 i7h6 e5f5 d5c5 a5b6 h5h6 d8d7 d3c3 d7d6 i8h7',
  'd5d4 d1e2 d3c2 b5c5 c2d2 f2f3 e2d2e3 h7g6 d3e3 g3g4 e3f4 i7h7 f6e5 c3c4 c7d7 e6f6',
  'd6d7e6 c4d5 e7f7 i7i6 h8h7 c5d6 c2d3 d6c6 d3d4 c6b6c5 b4c4 d6d7 g7f7 d7c6 e7d6 c6b5',
  'f7e7 a4b4 d4e5 g7f7 h7g7 g6f5 f6g6 d3e4 f3f4 c5b4 e5d5 f6e6 d5c5 a5b6 g7f6 f7e6',
  'b5c5 b6b5 d5c5 a5b6 h5g5 a3a2 e5d4 d6d5 d3c3 e6e5 c3b3 a2b2 e7d6 d4d5 h7h6 e4e5',
  'f5e4 e6e5 f6f5 b2c3 b3c4 c3d4 c4d5 e4e5 f5e4 g4f3 f4g4 f7e6 g4h5 g6f5 i6i5 f3f4',
  'b5c6 b6b5 c6d7 b5b4 c5c4 f4f5 i5g5h4 b4c5 d7e7 c5d6 e8f8 e7e6 e2e3d2 d6d5 d1d2e2 f6f5',
  'f9f8 b3b4 h4g4h5 d4e5 c3d4 b4c5 f3e3 e6e5 e1e2d1 d5e5 h5h6 e5f6 h8g8 f4f5 f9e8 g5g6',
  'd7e8d6 c5d5 c4d4 f7e6 d1d2c1 f4f5 i5h5 f5e5 h5h6g4 e3f4 g5f5 d5e5 f8e7 e6e5 c5d5 f7e6',
  'e3d3 b3b4 c1c2 g7f6 d3c3 g6f6 c2c3 d6e6 e7d6 g6f6 b6b5 e4f5 g4g5 e6f6 h6g5 e3e4',
  'g8f7 g7g6 f7e6 g6g5 g3f3 g4g5 h7g7 g6h6 f3e3 h6g6 e3d3 g6f5 c2b2 d3e4 a2a3 g6g5',
  'g7f7 g4g5 f7e7 g6g7 e6e7 e4e5 b3c4 g7f7 c4d5 g8g7 b2c3b3 g7g6 d7d8 f6f5 f3e3 g6f5',
  'e3d3 f4f5 d8e8 e4e3 e8f9 e3e4 f9f8 d6e7 f6f7 f9e8 g9f8 e8d8 f7e7 f4e3 c6d7 e3f4',
  'f8e8'
].join(' ');

function _bacPartie(fn) {
  const sauve = { b: ctx.board, s: ctx.boardSnapshots, l: ctx.currentLayout, cb: ctx.CapturedByBlack.get(), cw: ctx.CapturedByWhite.get(), go: ctx.GameOver.get(),
    rm: ctx.replayMode, ri: ctx.replayCurrentIdx, mc: ctx.MoveCount.get() };
  const stubs = {}; ['showToast', 'rebuildMoveListLabels', 'loadSnapshot', 'closeMigsBrowser', 'updateCaptures', 'updateStatus', 'drawBoard'].forEach(k => { stubs[k] = ctx[k]; ctx[k] = () => {}; });
  try { return fn(); } finally {
    Object.keys(stubs).forEach(k => { ctx[k] = stubs[k]; });
    ctx.board = sauve.b; ctx.boardSnapshots = sauve.s; ctx.currentLayout = sauve.l; ctx.CapturedByBlack.set(sauve.cb); ctx.CapturedByWhite.set(sauve.cw);
    ctx.GameOver.set(sauve.go); ctx.replayMode = sauve.rm; ctx.replayCurrentIdx = sauve.ri; ctx.MoveCount.set(sauve.mc);
  }
}

test('v2.58 import : la Liste et le journal d ULA se collent tels quels (majuscules, numeros, scores, coups repris)', () => {
  assert.deepStrictEqual(Array.from(ctx._jetonsAbaPro('Coup\tNoir\tBlanc\n54\tE8E7\tH7G6\n59\tG6G7(1-1)\tH5G5')), ['e8e7', 'h7g6', 'g6g7', 'h5g5']);
  assert.deepStrictEqual(Array.from(ctx._jetonsAbaPro('1.e5f6 c3b2 2.d1e3')), ['e5f6', 'c3b2', 'd1e3'], 'l export du site reste lisible');
  const journal = ['1x. I9H8', 'somme des distances au centre noirs,blancs : 43 ,46', 'Temps : 0,4 s',
    '1y. A5B5 (suite prévue: I8H7 - A4B4 - C2C3D3 -  évaluation16)', '2x. I8H7', '2y. A4B4 (suite prévue: A1B1 - G4G5F4 - G7G8F7 -  évaluation13)',
    '2x. A1B1', 'Répétition trouvée, on évite le coup F7F6'].join('\r\n');
  assert.deepStrictEqual(Array.from(ctx._jetonsAbaPro(journal)), ['i9h8', 'a5b5', 'a1b1'], 'seuls les coups joues ; le 2x repris remplace la suite');
});

test('v2.58 liste : la partie d ULA se rejoue en entier ; le score apres chaque ejection est celui de la Liste d ULA', () => _bacPartie(() => {
  ctx.currentLayout = 'belgian'; ctx.initBoardState(); ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0);
  ctx._replaySeqToSnapshots(ULA_PARTIE, 'ULA', 'black');
  const S = ctx.boardSnapshots;
  assert.strictEqual(S.length, 433); assert.strictEqual(S[432].capturedByBlack + '-' + S[432].capturedByWhite, '6-2');
  const L = ctx._demiCoups();
  const avecScore = L.filter(d => /\(/.test(d.n)).map(d => d.num + (d.col === 'black' ? 'x' : 'y') + ' ' + d.n);
  // tels quels dans la Liste d'ULA : 26y C5B4(0-1), 59x G6G7(1-1), 60x G8F8(2-1), 70x G9F9(3-1), 107x C5C6(4-1), 132y D6C6(4-2), 159x G4H5(5-2), 217x F8E8(6-2)
  assert.deepStrictEqual(Array.from(avecScore), ['26y c5b4 (0-1)', '59x g6g7 (1-1)', '60x g8f8 (2-1)', '70x g9f9 (3-1)', '107x c5c6 (4-1)', '132y d6c6 (4-2)', '159x g4h5 (5-2)', '217x f8e8 (6-2)']);
  // le tableau : 217 lignes Coup | Noir | Blanc ; la derniere sans coup blanc
  const hote = { innerHTML: '', dataset: {}, querySelector: () => null, closest: () => null };
  const sG = ctx.document.getElementById; ctx.document.getElementById = id => id === 'liste-coups' ? hote : sG.call(ctx.document, id);
  try { ctx.renderListeCoups(); } finally { ctx.document.getElementById = sG; }
  const lignes = hote.innerHTML.match(/<tr>/g).length - 1;
  assert.strictEqual(lignes, 217);
  assert.match(hote.innerHTML, /<td class="lc-num">1<\/td><td class="lc-coup[^"]*" data-i="0"[^>]*>i9h8<\/td><td class="lc-coup[^"]*" data-i="1"[^>]*>a5b5<\/td>/);
  assert.match(hote.innerHTML, /<td class="lc-num">217<\/td><td [^>]*data-i="432"[^>]*>f8e8 \(6-2\)<\/td><td class="lc-vide">…<\/td>/);
  // la distance au centre : celle d'ULA dans les positions calmes (ses sept premiers chiffres)
  ctx.currentLayout = 'belgian'; ctx.initBoardState();
  const ula = [[43, 46], [43, 43], [41, 43], [41, 41], [41, 41], [41, 38], [38, 38]];
  ula.forEach((v, i) => { const m = ctx.mesuresPosition(S[i].board); assert.deepStrictEqual([m.centre.black, m.centre.white], v, 'demi-coup ' + (i + 1)); });
}));

test('v2.58 mesures : distance au centre, cohesion, bord, billes en danger', () => {
  // trois noires alignees au centre : distances 0 + 1 + 1, deux paires voisines, aucune au bord
  let m = ctx.mesuresPosition({ '4,4': 'black', '4,3': 'black', '4,5': 'black' });
  assert.strictEqual(m.centre.black, 2); assert.strictEqual(m.coh.black, 2); assert.strictEqual(m.bord.black, 0); assert.strictEqual(m.danger.black, 0);
  // une blanche au bord, deux noires derriere elle dans l'axe : ejectable (2 contre 1)
  m = ctx.mesuresPosition({ '4,0': 'white', '4,1': 'black', '4,2': 'black' });
  assert.strictEqual(m.bord.white, 1); assert.strictEqual(m.danger.white, 1); assert.strictEqual(m.danger.black, 0);
  // deux blanches au bord contre deux noires : pas de sumito, pas de danger
  m = ctx.mesuresPosition({ '4,0': 'white', '4,1': 'white', '4,2': 'black', '4,3': 'black' });
  assert.strictEqual(m.danger.white, 0);
  // trois contre deux : danger
  m = ctx.mesuresPosition({ '4,0': 'white', '4,1': 'white', '4,2': 'black', '4,3': 'black', '4,4': 'black' });
  assert.strictEqual(m.danger.white, 1, 'une seule sort au prochain coup : celle du bord');
});

test('v2.58 commentaires : la suite prevue et l evaluation de l IA, la source d un coup non calcule, rien d attribue a l IA dans une partie importee', () => _bacPartie(() => {
  ctx.currentLayout = 'standard'; ctx.initBoardState(); ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0);
  const jouer = (col, k) => {
    const mv = ctx.getAllMovesForColor(col)[k]; const avant = JSON.parse(JSON.stringify(ctx.board));
    ctx.applyMove({ cells: mv.cells, dir: mv.dir, info: mv.info }, col);
    return { mv: mv, s: { board: JSON.parse(JSON.stringify(ctx.board)), avant: avant, color: col, capturedByBlack: 0, capturedByWhite: 0,
      moveInfo: { cells: mv.cells, dir: mv.dir, type: mv.info.type, ejection: false }, label: '' } };
  };
  const a = jouer('black', 0), b = jouer('white', 0), c = jouer('black', 1), d = jouer('white', 1), e = jouer('black', 2);
  // le coup blanc b est « calcule » : suite prevue = c puis d puis e
  b.s.ia = { e: 16, p: 4, t: 412, detail: { prof: [{ d: 4, total: 40, noeuds: 5000, fin: 400, lignes: [{ pv: [c.mv, d.mv, e.mv].map(x => ({ cells: x.cells, dir: x.dir })) }] }] } };
  d.s.src = 'livre';
  ctx.boardSnapshots = [a.s, b.s, c.s, d.s, e.s];
  const L = ctx._demiCoups();
  const cb = ctx._lignesCommentaire(L[1], L, 1);
  assert.ok(cb.estIA);
  const txt = cb.lignes.map(x => x.t).join(' | ');
  assert.ok(txt.indexOf('Suite prévue : ' + [c, d, e].map(x => ctx.moveToABAPRO(x.mv.cells, x.mv.dir, x.mv.info.type)).join(' - ')) === 0, txt);
  assert.match(txt, /Évaluation \+16 pour l’IA · profondeur 4 · 5\s000 positions · 412 ms/);
  assert.match(ctx._lignesCommentaire(L[3], L, 1).lignes[0].t, /Coup du livre d’ouvertures/);
  // sans reflexion ni source (partie importee, ou a deux) : pas « IA »
  assert.strictEqual(ctx._lignesCommentaire(L[2], L, 1).estIA, false);
  assert.strictEqual(ctx._lignesCommentaire(L[4], L, 1).estIA, false);
  // le texte a copier : la numerotation d'ULA (1x, 1y...)
  const t = ctx.texteCommentaires().split('\n');
  assert.match(t[1], /^1x\. /); assert.match(t.find(l => /^1y\. /.test(l)), /\(IA\)$/); assert.ok(t.some(l => /^\s+distance au centre noirs,blancs : \d+, \d+/.test(l)));
}));

test('v2.58 annulation : le coup annule quitte la liste, les commentaires et l historique', () => _bacPartie(() => {
  ctx.currentLayout = 'standard'; ctx.initBoardState();
  const s0 = ctx.undoStack;
  try {
    ctx.boardSnapshots = [{ color: 'black' }, { color: 'white' }, { color: 'black' }];
    ctx.MoveCount.set(3);
    ctx.undoStack = [{ board: JSON.parse(JSON.stringify(ctx.board)), capturedByBlack: 0, capturedByWhite: 0, moveCount: 2, currentTurn: 'black', myTime: 0, oppTime: 0 }];
    ctx.replayMode = false;
    ctx.doUndo();
    assert.strictEqual(ctx.boardSnapshots.length, 2);
    // en rejeu ou en variante, l'historique de la partie n'est jamais raccourci
    ctx.boardSnapshots = [{}, {}, {}]; ctx.MoveCount.set(3); ctx.replayMode = true;
    ctx.undoStack = [{ board: JSON.parse(JSON.stringify(ctx.board)), capturedByBlack: 0, capturedByWhite: 0, moveCount: 1, currentTurn: 'black', myTime: 0, oppTime: 0 }];
    ctx.doUndo();
    assert.strictEqual(ctx.boardSnapshots.length, 3);
  } finally { ctx.undoStack = s0; }
}));

/* ─── 54. v2.59 : les 12 dimensions sur toutes les parties de la page, expliquées, par camp ─── */
// Demande d'ocj94 : le dessin qui explique les centiles dans la page Statistiques du jeu, un
// graphique pour les deux camps, un pour les Noirs, un pour les Blancs, toujours accordés au
// nombre de parties. Les parties PlayStrategy et de référence n'avaient pas d'empreintes : elles
// en ont (tools/empreintes-complement.js), et ces tests échouent si une partie change sans elles.
const _vm54 = require('vm');
const _r54 = code => _vm54.runInContext(code, ctx);
const _jetons54 = seq => String(seq || '').replace(/\d+\./g, ' ').trim().split(/\s+/).filter(Boolean);
async function _charger54() {
  assert.ok(await ctx.ensureGameBanks()); assert.ok(await ctx.ensureEmpreintesHistoriques());
  assert.strictEqual(await _r54('ensureEmpreintesComplement()'), true, 'complement embarque et lisible');
}
async function _enFrancais54(fn) {
  const avant = ctx.localStorage.getItem('abalone_lang');
  ctx.localStorage.setItem('abalone_lang', 'FR');
  try { return await fn(); } finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
}
// Des tests plus haut laissent leur faux document.getElementById (sections 21-22) : ces tests-ci
// ont le leur, qui garde chaque element, le temps du test.
async function _dom54(fn) {
  const origine = ctx.document.getElementById, els = {};
  ctx.document.getElementById = id => (els[id] || (els[id] = { id, innerHTML: '', textContent: '', style: {}, isConnected: true, clientWidth: 900,
    setAttribute() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } }));
  try { return await fn(els); } finally { ctx.document.getElementById = origine; }
}

test('v2.59 complement : chaque partie PlayStrategy et de référence a ses empreintes, à jour (sinon : node tools/empreintes-complement.js)', async () => {
  await _charger54();
  const C = _r54('EMPREINTES_COMPLEMENT');
  assert.strictEqual(C.sig, _r54('_empComplementSignature()'),
    'parties PlayStrategy ou de reference modifiees : node tools/build.js && node tools/empreintes-complement.js && node tools/build.js');
  // une position par demi-coup de chaque partie, ni plus ni moins
  const parPartie = new Map();
  for (let i = 0; i < C.n; i++) { const k = C.source[i] + ':' + C.partie[i]; parPartie.set(k, (parPartie.get(k) || 0) + 1); }
  Array.from(ctx.PS_CORPUS).forEach((g, i) => assert.strictEqual(parPartie.get('0:' + i) || 0, _jetons54(g[5]).length, 'PlayStrategy ' + i));
  Array.from(ctx.PARTIES_REFERENCE).forEach((g, i) => assert.strictEqual(parPartie.get('1:' + i) || 0, _jetons54(g[6]).length, 'reference ' + i));
});

test('v2.59 complement : même convention que la banque -- la position après le coup m, vue du camp qui vient de jouer', async () => {
  await _charger54();
  const C = _r54('EMPREINTES_COMPLEMENT'), CH = Array.from(_r54('EMPREINTES_CHAMPS'));
  let vus = 0;
  _bacPartie(() => {
    const ps = ctx.PS_TOURNOI_YEARLY_2026[1], ref = ctx.PARTIES_REFERENCE[2];
    for (const [src, gi, dispo, seq] of [[0, 1, 'belgian', ps[5]], [1, 2, ref[4], ref[6]]]) {
      const T = _jetons54(seq);
      for (let i = 0; i < C.n; i++) {
        if (C.source[i] !== src || C.partie[i] !== gi || C.m[i] > 5) continue;
        ctx.currentLayout = dispo; ctx.initBoardState(); ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0);
        let col = 'black';
        for (let k = 0; k <= C.m[i]; k++) { ctx.applyMove(ctx.resolveAbaProToken(T[k], col), col); col = col === 'black' ? 'white' : 'black'; }
        const e = ctx.calculerEmpreinte(C.couleur[i] ? 'white' : 'black');
        let sq = 0; CH.forEach((f, c) => { const d = e[f] - C.flat[i * CH.length + c]; sq += d * d; });
        assert.ok(Math.sqrt(sq) < 0.002, 'source ' + src + ', partie ' + gi + ', coup ' + C.m[i] + ' : ' + Math.sqrt(sq));
        vus++;
      }
    }
  });
  assert.strictEqual(vus, 12);
});

test('v2.59 les 12 dimensions : toutes les parties de la page, par camp, centiles calculés comme avant', async () => {
  await _charger54();
  const K = _r54('_empCorpusDonnees()'), nP = _r54('EMPREINTES_HISTORIQUES.length'), C = _r54('EMPREINTES_COMPLEMENT');
  const ps = Array.from(ctx.PS_CORPUS), ref = Array.from(ctx.PARTIES_REFERENCE);   // v3.33 : tournoi + amicales
  assert.strictEqual(K.n, nP + C.n);
  assert.strictEqual(K.nNoirs + K.nBlancs, K.n);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(K.parties)),
    { MIGS: ctx.MIGS_GAMES.length, AO: ctx.AO_GAMES.length, PS: ps.filter(g => _jetons54(g[5]).length).length, REF: ref.length });
  const cv = _r54('_dimCouverture()');
  assert.strictEqual(cv.manque, 0); assert.strictEqual(cv.perime, false);
  // les parties comptees par la page (computeCorpusStats.totalGames), sauf celles abandonnees avant le premier coup
  assert.strictEqual(cv.parties + cv.sansCoup, ctx.MIGS_GAMES.length + ctx.AO_GAMES.length + ps.length + ref.length);
  // la regle d'avant (valeur de rang floor(n x p) apres tri), sur toutes les positions, et par camp
  const D = 12, CH = Array.from(_r54('EMPREINTES_CHAMPS'));
  for (const f of ['coeurRatio', 'materialDiff', 'mobilite2Ratio']) {
    const c = CH.indexOf(f), tous = [], noirs = [];
    const P = _r54(`EMPREINTES_HISTORIQUES.map(function(p){ return [p.e['${f}'], p.c === 'black' ? 1 : 0]; })`);
    P.forEach(x => { tous.push(x[0]); if (x[1]) noirs.push(x[0]); });
    for (let i = 0; i < C.n; i++) { const v = Math.round(C.flat[i * D + c] * 1000) / 1000; tous.push(v); if (!C.couleur[i]) noirs.push(v); }
    for (const [vals, vue] of [[tous, 'tous'], [noirs, 'black']]) {
      vals.sort((a, b) => a - b);
      const q = p => vals[Math.min(vals.length - 1, Math.floor(vals.length * p))];
      const d = _r54(`distributionDimension('${f}', '${vue}')`);
      assert.deepStrictEqual([d.n, d.min, d.p10, d.median, d.p90, d.max], [vals.length, vals[0], q(0.1), q(0.5), q(0.9), vals[vals.length - 1]], f + ' / ' + vue);
    }
  }
  // la part des positions sous une valeur
  const d = _r54(`distributionDimension('coeurRatio', 'tous')`);
  assert.strictEqual(ctx.pourcentEnDessous(d, d.min), 0);
  assert.strictEqual(ctx.pourcentEnDessous(d, d.max + 1), 100);
  const p90 = ctx.pourcentEnDessous(d, d.p90 + 0.001);
  assert.ok(p90 >= 89 && p90 <= 100, String(p90));
  // l'ancienne fonction garde sa forme, sur les memes positions
  const dist = _r54('computeDimensionDistributions()');
  assert.deepStrictEqual(Object.keys(dist), CH);
  assert.strictEqual(dist.coeurRatio.n, K.n);
  assert.strictEqual(_r54('computeDimensionCorrelations()').n, K.n);
});

test('v2.59 page Statistiques du jeu : explication, trois graphiques (deux camps, Noirs, Blancs), curseur, tableau par camp', () => _enFrancais54(() => _dom54(async () => {
  await _charger54();
  try {
    _r54("_dimChamp = 'coeurRatio'; _dimVueTable = 'tous'; _dimValeur = null;");
    _r54('_dimsRendre()');
    const K = _r54('_empCorpusDonnees()'), nb = x => _r54('_dimNb(' + x + ')');
    let html = ctx.document.getElementById('dims-carte').innerHTML;
    assert.strictEqual((html.match(/class="dims-barre"/g) || []).length, 300, '3 graphiques de 100 barres');
    assert.match(html, /Comment lire ce tableau/);
    assert.ok(html.indexOf('Mesuré sur <b>' + nb(K.n) + ' positions</b> de <b>' + nb(_r54('_dimCouverture()').parties) + ' parties</b>') >= 0, 'les nombres viennent des donnees');
    ['Les deux camps · ' + nb(K.n), 'Noirs · ' + nb(K.nNoirs), 'Blancs · ' + nb(K.nBlancs)].forEach(t => assert.ok(html.indexOf(t) >= 0, t));
    assert.strictEqual((html.match(/class="dims-ligne"/g) || []).length, 12);
    assert.match(html, /▸ Billes au cœur/);
    // le curseur : 0,43 au cœur, au-dessus du 90e centile dans les trois files
    _r54('_dimsSituer(0.43)');
    const lec = ctx.document.getElementById('dims-lecture').innerHTML;
    assert.strictEqual((lec.match(/au-dessus du 90ᵉ centile : parmi les 10 % les plus marquées/g) || []).length, 3);
    // une dimension en nombres entiers : curseur au pas de 1
    _r54("_dimChoisir('materialDiff')");
    html = ctx.document.getElementById('dims-carte').innerHTML;
    assert.match(html, /id="dims-curseur" min="-?\d+" max="\d+" step="1"/);
    assert.match(html, /▸ Différence matérielle/);
    // le tableau des Noirs : leurs propres valeurs
    await _r54("_dimVue('black')");
    html = ctx.document.getElementById('dims-carte').innerHTML;
    const dN = _r54("distributionDimension('cohesionMoyenne', 'black')"), dT = _r54("distributionDimension('cohesionMoyenne', 'tous')");
    assert.notStrictEqual(dN.median, dT.median, 'les Noirs ne sont pas les deux camps');
    assert.ok(html.indexOf('médiane ' + _r54('_dimDec(' + dN.median + ')')) >= 0);
    // la redondance, mesuree ici : plus de « 0,93 » ecrit a la main
    _r54('_dimsCorrelations()');
    const corr = _r54('computeDimensionCorrelations()'), g = ['cohesionMoyenne', 'soutienMoyen', 'proportionSansSoutien'];
    const rMax = Math.max(...corr.pairs.filter(p => g.includes(p.a) && g.includes(p.b)).map(p => Math.abs(p.r)));
    assert.ok(ctx.document.getElementById('dims-corr').innerHTML.indexOf('jusqu’à ' + _r54('_dimDec(' + rMax + ')') + ')') >= 0);
  } finally { _r54("_dimChamp = 'coeurRatio'; _dimVueTable = 'tous'; _dimValeur = null;"); }
})));

test('v2.59 les graphiques suivent les données : des parties sans mesures sont comptées et signalées, jamais oubliées en silence', () => _enFrancais54(() => _dom54(async () => {
  await _charger54();
  const C = _r54('EMPREINTES_COMPLEMENT'), nP = _r54('EMPREINTES_HISTORIQUES.length');
  try {
    _r54('EMPREINTES_COMPLEMENT = null');
    const K = _r54('_empCorpusDonnees()');
    assert.strictEqual(K.n, nP, 'recalcule des que les donnees changent');
    const cv = _r54('_dimCouverture()');
    assert.strictEqual(cv.manque, cv.attendu.PS + cv.attendu.REF);
    _r54('_dimsRendre()');
    const html = ctx.document.getElementById('dims-carte').innerHTML;
    assert.ok(html.indexOf('⚠ ' + cv.manque + ' parties de cette page n’ont pas encore leurs mesures') >= 0);
    assert.ok(html.indexOf('Les deux camps · ' + _r54('_dimNb(' + nP + ')') + ' positions') >= 0);
  } finally { ctx.__c54 = C; _r54('EMPREINTES_COMPLEMENT = __c54'); }
  // une partie modifiee sans relancer l'outil : signalee aussi
  const sig = C.sig;
  try {
    C.sig = 'autre';
    assert.strictEqual(_r54('_dimCouverture()').perime, true);
  } finally { C.sig = sig; }
  assert.strictEqual(_r54('_empCorpusDonnees()').n, nP + C.n, 'et tout revient avec le complement');
  _r54('_dimsRendre()');
})));
/* ─── 55. v2.60 : plus d'allers-retours de l'IA en debut de partie ─── */
// Le repli « empreintes » prenait la position historique la plus proche, sans seuil, avec le
// mauvais camp au trait, et rejouait un coup tire d'une autre partie : h9g8 puis g8h9 contre
// l'IA niveau 3. Il ne joue plus que depuis une position IDENTIQUE, verifiee en rejouant la
// partie reelle, et aucun coup joue sans calcul ne revient en arriere.
const _vm55 = require('vm');
const _r55 = code => _vm55.runInContext(code, ctx);
const _jetons55 = seq => String(seq).replace(/\d+\.-?/g, ' ').trim().split(/\s+/).filter(Boolean);
function _bac55(fn) {
  const depart = ctx._replayStartBoard;
  try { return _bacPartie(fn); } finally { ctx._replayStartBoard = depart; }
}
// pose une position en rejouant des jetons Aba-Pro depuis une disposition, historique compris ; rend le camp au trait
function _poser55(layout, jetons) {
  ctx.currentLayout = layout; ctx.initBoardState(); ctx.CapturedByBlack.set(0); ctx.CapturedByWhite.set(0);
  ctx._replayStartBoard = JSON.parse(JSON.stringify(ctx.board));
  ctx.boardSnapshots = [];
  let col = 'black';
  for (const t of jetons) {
    const mv = ctx.resolveAbaProToken(t, col);
    assert.ok(mv, 'jeton illisible : ' + t);
    ctx.applyMove(mv, col);
    ctx.boardSnapshots.push({ board: JSON.parse(JSON.stringify(ctx.board)), color: col, capturedByBlack: ctx.CapturedByBlack.get(), capturedByWhite: ctx.CapturedByWhite.get() });
    col = col === 'black' ? 'white' : 'black';
  }
  return col;
}
const _coup55 = (col, label) => ctx.getAllMovesForColor(col).find(m => ctx.moveToABAPRO(m.cells, m.dir, m.type) === label);

test('v2.60 empreintes : un enregistrement {m, c} decrit la position apres m+1 demi-coups, vue du camp c qui vient de jouer', async () => {
  assert.ok(await ctx.ensureGameBanks()); assert.ok(await ctx.ensureEmpreintesHistoriques());
  _bac55(() => {
    const g = 77, jetons = _jetons55(ctx.MIGS_GAMES[g][5]);
    const recs = _r55(`EMPREINTES_HISTORIQUES.filter(function(p){ return p.s === 'MIGS' && p.g === ${g} && p.m < 6; })`);
    assert.strictEqual(recs.length, 6);
    recs.forEach(r => {
      _poser55('belgian', jetons.slice(0, r.m + 1));
      assert.strictEqual(r.c, r.m % 2 === 0 ? 'black' : 'white');
      assert.ok(ctx.distanceEmpreintes(ctx.calculerEmpreinte(r.c), r.e) < 0.002, 'm=' + r.m + ' : la meme position, a l arrondi du stockage pres');
    });
  });
});

test('v2.60 repli : depuis une position de vraie partie, il joue un coup reellement joue depuis CETTE position', async () => {
  assert.ok(await ctx.ensureGameBanks()); assert.ok(await ctx.ensureEmpreintesHistoriques());
  _bac55(() => {
    for (const [g, n] of [[10, 6], [120, 9], [1500, 12]]) {
      const col = _poser55('belgian', _jetons55(ctx.MIGS_GAMES[g][5]).slice(0, n));
      const mv = ctx.pickEmpreinteFallbackMove(col, ctx.getAllMovesForColor(col), n);
      assert.ok(mv, 'partie ' + g + ' apres ' + n + ' demi-coups : position du corpus, un coup attendu');
      // les parties rejouees pour verifier : le coup rendu est une reponse jouee depuis exactement cette position
      const ici = ctx._empCle(ctx.board, ctx.CapturedByBlack.get(), ctx.CapturedByWhite.get());
      const reponses = new Set();
      _r55('_empRejeux').forEach(r => r.cles.forEach((k, i) => {
        if (k !== ici || !r.jetons[i + 1]) return;
        const m = ctx.resolveAbaProToken(r.jetons[i + 1], col); if (m) reponses.add(ctx.canonId(m));
      }));
      assert.ok(reponses.has(ctx.canonId(mv)), 'partie ' + g + ' : ' + ctx.moveToABAPRO(mv.cells, mv.dir, mv.type) + ' doit etre une reponse reelle');
    }
  });
});

test('v2.60 repli : une position absente des parties reelles ne donne rien -- la recherche decide', async () => {
  assert.ok(await ctx.ensureGameBanks()); assert.ok(await ctx.ensureEmpreintesHistoriques());
  _bac55(() => {
    // trois coups inhabituels en disposition standard : aucune partie reelle ne passe par la.
    // Avant la v2.60, la position historique « la plus proche » donnait quand meme son coup,
    // et c'etait g8h9 -- l'aller-retour juste apres h9g8, comme contre l'IA niveau 3.
    const col = _poser55('standard', ['c3c2', 'h9g8', 'b5c5c6']);
    assert.strictEqual(ctx.pickEmpreinteFallbackMove(col, ctx.getAllMovesForColor(col), 3), null);
    assert.strictEqual(ctx._coupRetourEnArriere(_coup55('white', 'g8h9'), 'white'), true, 'g8h9 serait un aller-retour');
    // pas de coup joue : rien a comparer
    _poser55('standard', []);
    assert.strictEqual(ctx.pickEmpreinteFallbackMove('black', ctx.getAllMovesForColor('black'), 0), null);
  });
});

test('v2.60 : un coup joue sans calcul ne revient jamais en arriere (aller-retour, position deja vue)', () => _bac55(() => {
  // h9g8 puis g8h9 : les blanches reviennent la ou elles etaient
  _poser55('standard', ['c3d3', 'h9g8', 'c4d4']);
  assert.strictEqual(ctx._coupRetourEnArriere(_coup55('white', 'g8h9'), 'white'), true, 'aller-retour');
  assert.strictEqual(ctx._coupRetourEnArriere(_coup55('white', 'g7f7'), 'white'), false, 'coup normal');
  // les noirs aussi reviennent : la position de depart reviendrait
  _poser55('standard', ['c3d3', 'h9g8', 'd3c3']);
  assert.strictEqual(ctx._coupRetourEnArriere(_coup55('white', 'g8h9'), 'white'), true, 'position deja vue');
  // le livre statistique ne tire jamais un tel coup, meme tres frequent
  _poser55('standard', ['c3d3', 'h9g8', 'c4d4']);
  const legaux = ctx.getAllMovesForColor('white');
  const node = { k: {} };
  node.k[ctx.canonId(_coup55('white', 'g8h9'))] = { c: 1000, w: 10, wg: 10 };
  node.k[ctx.canonId(_coup55('white', 'g7f7'))] = { c: 1, w: 0, wg: 0 };
  for (let i = 0; i < 30; i++) {
    const m = ctx.pickBookMove(node, legaux);
    assert.strictEqual(ctx.moveToABAPRO(m.cells, m.dir, m.type), 'g7f7');
  }
  // et la position ne bouge pas pendant ces verifications
  assert.strictEqual(ctx._repKeyOf(ctx.board), ctx._repKeyOf(ctx.boardSnapshots[2].board));
}));

test('v2.60 recherche : un coup qui remet mes billes comme avant mon coup precedent coute 140, puis 560 si je recommence', () => _bac55(() => {
  const cles = () => ctx.boardSnapshots.map(s => ctx._repKeyOf(s.board));
  const W = 'white', scores = (hist) => {
    const r = _filDeCalcul()({ board: ctx.board, capturedByWhite: 0, capturedByBlack: 0, color: W, depth: 1, time: 60000, weights: _POIDS_DEFAUT, hist: hist });
    return new Map(r.metrics.rootsByDepth[1].map(x => [x.key, x.score]));
  };
  const cleCoup = label => { const m = _coup55(W, label); return m.cells.map(c => c.r + ',' + c.c).sort().join('|') + '>' + m.dir.q + ',' + m.dir.r; };
  // h9g8, l'adversaire avance ailleurs : g8h9 serait un aller-retour (la position complete, elle, est nouvelle)
  _poser55('standard', ['c3d3', 'h9g8', 'c4d4']);
  let ref = ctx._allerRetourRef(cles(), W);
  assert.strictEqual(ref.n, 1);
  let sans = scores([]), avec = scores(cles());
  const ar = cleCoup('g8h9');
  assert.ok(sans.has(ar));
  for (const [k, v] of sans) assert.strictEqual(avec.get(k), k === ar ? v - 140 : v, k);
  // deuxieme aller-retour de suite : 140 x 2 x 2
  _poser55('standard', ['c3d3', 'h9g8', 'c4d4', 'g8h9', 'c5d5']);
  ref = ctx._allerRetourRef(cles(), W);
  assert.strictEqual(ref.n, 2);
  sans = scores([]); avec = scores(cles());
  const ar2 = cleCoup('h9g8');
  for (const [k, v] of sans) assert.strictEqual(avec.get(k), k === ar2 ? v - 560 : v, k);
  // la page (recherche sans fil de calcul) suit la meme regle que le fil de calcul
  const w = _filDeCalcul(true).w;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(w._allerRetourRef(cles(), W))), JSON.parse(JSON.stringify(ref)));
  // trop peu d'historique : rien
  assert.strictEqual(ctx._allerRetourRef(cles().slice(0, 2), W), null);
  // au quatrieme aller-retour de suite, toujours 140 x 3 x 3 = 1260 : jamais le prix d'une bille (~2000)
  _poser55('standard', ['c3d3', 'h9g8', 'c4d4', 'g8h9', 'c5d5', 'h9g8', 'b2c2', 'g8h9', 'b3c3']);
  ref = ctx._allerRetourRef(cles(), W);
  assert.strictEqual(ref.n, 3);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(w._allerRetourRef(cles(), W))), JSON.parse(JSON.stringify(ref)));
  sans = scores([]); avec = scores(cles());
  const ar3 = cleCoup('h9g8');
  for (const [k, v] of sans) assert.strictEqual(avec.get(k), k === ar3 ? v - 1260 : v, k);
}));

test('v2.60 recherche coupée par le temps : jamais pire que le meilleur coup de la profondeur précédente', async () => {
  assert.ok(await ctx.ensureGameBanks());
  // le vrai fil de calcul, avec une horloge factice : chaque lecture avance d'un cran,
  // donc la coupure tombe toujours au meme endroit (avant : a 2 crans pres, e8e7 au lieu de h9h8, -1952)
  let tic = 0, recu = null;
  const Horloge = function () { return new Date(); }; Horloge.now = () => ++tic;
  const w = { console, Date: Horloge, Math, JSON, Map, Set, Object, Array, Number, String, Infinity, isFinite, parseInt, Uint8Array, Int8Array, Float32Array, Int32Array, Uint32Array, DataView, ArrayBuffer,
              navigator: { deviceMemory: 4 }, atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64') };
  w.self = w; require('vm').createContext(w); require('vm').runInContext(ctx.AI_WORKER_CODE, w);
  w.self.postMessage = m => { recu = m; };
  const chercher = p => { recu = null; w.self.onmessage({ data: p }); return recu; };
  const cle = m => m.cells.map(c => c.r + ',' + c.c).sort().join('|') + '>' + m.dir.q + ',' + m.dir.r;
  let coupees = 0;
  _bac55(() => {
    for (const [g, n] of [[5, 10], [77, 20]]) {
      const col = _poser55('belgian', _jetons55(ctx.MIGS_GAMES[g][5]).slice(0, n));
      const base = { board: ctx.board, capturedByWhite: ctx.CapturedByWhite.get(), capturedByBlack: ctx.CapturedByBlack.get(), color: col, weights: _POIDS_DEFAUT, hist: ctx._gameHistKeys() };
      const ref = chercher(Object.assign({}, base, { depth: 3, time: 1e12 }));
      const s3 = new Map(ref.metrics.rootsByDepth[3].map(x => [x.key, x.score]));
      const pv2 = cle(chercher(Object.assign({}, base, { depth: 2, time: 1e12 })).move);
      for (const extra of [2, 6, 12]) {
        const r = chercher(Object.assign({}, base, { depth: 3, time: ref.metrics.depthInfo[2].fin + extra }));
        if (r.metrics.depth !== 3 || r.metrics.rootsByDepth[3]) continue;   // pas coupee pendant la profondeur 3
        coupees++;
        assert.ok(s3.get(cle(r.move)) >= s3.get(pv2), 'partie ' + g + ' apres ' + n + ', +' + extra + ' : ' + s3.get(cle(r.move)) + ' < ' + s3.get(pv2));
      }
    }
  });
  assert.ok(coupees >= 4, coupees + ' recherches coupees');
});

// ═══════════════════════════════════════════
// 56. v2.61 : apprendre sur un vrai plateau (a partir de 3 ans depuis v2.62, sans ecran)
// ═══════════════════════════════════════════
async function _vp56(lang, fn) {
  const avant = ctx.localStorage.getItem('abalone_lang'), carnet = ctx.localStorage.getItem('abaPlateauCarnet');
  ctx.localStorage.setItem('abalone_lang', lang);
  ctx.localStorage.removeItem('abaPlateauCarnet');
  try { return await _dom54(fn); } finally {
    if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant);
    if (carnet === null) ctx.localStorage.removeItem('abaPlateauCarnet'); else ctx.localStorage.setItem('abaPlateauCarnet', carnet);
  }
}
// le morceau de page d'une etape
const _carte56 = (h, n) => { const i = h.indexOf('id="vp-etape-' + n + '"'); assert.ok(i > 0, 'etape ' + n); const j = h.indexOf('</section>', i); return h.slice(i, j); };
const _billes56 = (h, c) => (h.match(new RegExp('data-bille="' + c + '"', 'g')) || []).length;

test('v2.61 vrai plateau : page, entrée du menu (Progresser), dessin à l’ouverture, impression, aide FR et EN', () => {
  const src = _SRC();
  assert.match(src, /<div class="page" id="page-plateau">[\s\S]{0,400}<h2>Apprendre sur un vrai plateau<\/h2>[\s\S]{0,200}id="plateau-corps"/);
  const prog = src.slice(src.indexOf('<div class="sidebar-group-label">📖 Progresser</div>'), src.indexOf('<div class="sidebar-group-label">🧪 Explorer</div>'));
  assert.match(prog, /id="sid-plateau" data-click="sidebarNav\('plateau',this\)">\s*<span class="s-icon">🧸<\/span><span class="s-label">Sur un vrai plateau<\/span>/);
  assert.ok(src.indexOf("plateau:    function(){ if (typeof renderPlateauPage === 'function') renderPlateauPage(); }") > 0, 'dessinee a l ouverture');
  assert.ok(src.indexOf("if (pp && pp.classList.contains('active') && typeof renderPlateauPage === 'function') renderPlateauPage();") > 0, 'redessinee au changement de langue');
  assert.ok(src.indexOf('#page-plateau, #page-plateau * { visibility:visible; }') > 0, 'fiche imprimable');
  assert.strictEqual(ctx.I18N_EN['Sur un vrai plateau'], 'On a real board');
  assert.strictEqual(ctx.I18N_EN['Apprendre sur un vrai plateau'], 'Learning on a real board');
  const aide = src.slice(src.indexOf('<div class="page" id="page-aide">'), src.indexOf('<div class="page" id="page-mentions">'));
  assert.ok(aide.indexOf('<li><b>Sur un vrai plateau</b> : apprendre Abalone aux enfants à partir de 3 ans, sans écran') > 0);
  assert.ok(aide.indexOf('<li><b>On a real board</b>: teaching Abalone to children from age 3, screen-free') > 0);
  assert.match(src, /<div class="page" id="page-plateau">\s*<div class="page-header"[^>]*>\s*<div class="section-label">À partir de 3 ans · en famille, sans écran<\/div>/);
  assert.strictEqual(ctx.I18N_EN['À partir de 3 ans · en famille, sans écran'], 'From age 3 · as a family, screen-free');
});

test('v2.61 vrai plateau : sécurité d’abord, 8 étapes dans l’ordre, chacune avec son schéma, « acquis quand » et « si ça coince »', () => _vp56('FR', async els => {
  ctx.renderPlateauPage();
  const h = els['plateau-corps'].innerHTML;
  // la securite vient avant tout le reste
  const sec = h.indexOf('id="vp-securite"');
  assert.ok(sec > 0 && sec < h.indexOf('Les règles d’or') && sec < h.indexOf('id="vp-etape-1"'));
  ['Pour apprendre Abalone aux enfants <b>à partir de 3 ans</b> (pas avant', '<b>À partir de 3 ans, pas avant.</b>', 'rouleau de papier toilette vide', '4,4 cm',
   '(14 noires + 14 blanches = 28)', '<b>Un plus petit de moins de 3 ans à la maison ?</b> Il ne joue pas encore']
    .forEach(t => assert.ok(h.indexOf(t) > 0, t));
  ['https://www.canada.ca/fr/sante-canada/services/securite-jouets/petites-pieces-jouets.html', 'https://www.inspq.qc.ca/mieux-vivre/enfant/securite/prevenir-etouffements',
   'https://www.cpsc.gov/s3fs-public/pdfs/blk_media_cspa.pdf'].forEach(u => assert.ok(h.indexOf('href="' + u + '" target="_blank" rel="noopener"') > 0, u));
  assert.strictEqual((h.match(/<div class="vp-regle">/g) || []).length, 9 + 3, '9 regles d or + 3 habitudes');
  const titres = ['Une bille par maison', 'Un petit pas', 'Chacun son tour', 'Le petit train', 'Le plus fort pousse', 'Plouf !', 'La mini-partie', 'La vraie partie'];
  let avant = 0;
  titres.forEach((t, i) => {
    const c = _carte56(h, i + 1);
    assert.ok(h.indexOf('id="vp-etape-' + (i + 1) + '"') > avant); avant = h.indexOf('id="vp-etape-' + (i + 1) + '"');
    assert.ok(c.indexOf(t) > 0, t);
    assert.ok(c.indexOf('<svg') > 0 && c.indexOf('role="img" aria-label="') > 0, 'schema decrit : ' + t);
    assert.ok(c.indexOf('<b>C’est acquis quand</b>') > 0 && c.indexOf('<b>Si ça coince</b> : ') > 0, t);
  });
  assert.strictEqual((h.match(/<section class="vp-carte"/g) || []).length, 8);
  assert.strictEqual((h.match(/<svg /g) || []).length, 10, '8 schemas, dont 3 lignes pour « le plus fort pousse »');
  // les poussees : 2 contre 1 et 3 contre 2 passent, 2 contre 2 bloque
  const c5 = _carte56(h, 5);
  assert.deepStrictEqual((c5.match(/[✓✗]<\/text>/g) || []).map(x => x[0]), ['✓', '✓', '✗']);
  // un seul bon age sur la boite : 6 ou 7 ans, pas 3
  assert.ok(h.indexOf('la boîte indique « à partir de 6 ou 7 ans »') > 0);
  // v2.62 : rien avant 3 ans -- ni age plus bas, ni plateau geant pour les moins de 3 ans ; chaque etape a 3 ans ou plus
  ['2 ans', 'géant', 'tout-petits', 'objets géants'].forEach(t => assert.strictEqual(h.indexOf(t), -1, 'reste d avant 3 ans : ' + t));
  titres.forEach((t, i) => {
    const age = /<span class="vp-age">([^<]*)<\/span>/.exec(_carte56(h, i + 1))[1], n = +(age.match(/\d+/) || [0])[0];
    assert.ok(n >= 3, 'etape ' + (i + 1) + ' : ' + age);
  });
  assert.strictEqual(/<span class="vp-age">([^<]*)<\/span>/.exec(_carte56(h, 1))[1], 'dès 3 ans');
}));

test('v2.61 vrai plateau : les schémas des étapes 7 et 8 sont les dispositions du moteur (Découverte = Mode Enfant, classique)', () => _vp56('FR', async els => {
  ctx.renderPlateauPage();
  const h = els['plateau-corps'].innerHTML, c7 = _carte56(h, 7), c8 = _carte56(h, 8);
  assert.strictEqual(ctx.LAYOUTS.decouverte.black.length, 7);
  assert.strictEqual(_billes56(c7, 'b'), 7); assert.strictEqual(_billes56(c7, 'w'), 7);
  assert.strictEqual(_billes56(c8, 'b'), 14); assert.strictEqual(_billes56(c8, 'w'), 14);
  // 61 trous sur le vrai plateau, 19 sur le petit
  const trous = c => (c.match(/fill="rgba\(92,58,22,0\.30\)"/g) || []).length;
  assert.strictEqual(trous(c7), 61); assert.strictEqual(trous(c8), 61); assert.strictEqual(trous(_carte56(h, 1)), 19);
  // dessin identique d'une fois sur l'autre (identifiants de degrades remis a zero)
  const premier = h; ctx.renderPlateauPage(); assert.strictEqual(els['plateau-corps'].innerHTML, premier);
}));

test('v2.61 vrai plateau : schémas justes -- tout tient dans le cadre, les 6 flèches de « un petit pas » visent les 6 cases voisines', () => _vp56('FR', async els => {
  ctx.renderPlateauPage();
  const h = els['plateau-corps'].innerHTML;
  (h.match(/<svg [\s\S]*?<\/svg>/g) || []).forEach((svg, k) => {
    const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg), W = +vb[1], H = +vb[2];
    for (const m of svg.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.]+)"/g)) {
      const x = +m[1], y = +m[2], r = +m[3];
      assert.ok(x - r >= 0 && x + r <= W && y - r >= 0 && y + r <= H, 'schema ' + k + ' : cercle hors cadre ' + m[0]);
    }
  });
  const c2 = _carte56(h, 2);
  const fantomes = [...c2.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="13" fill="none"/g)].map(m => [+m[1], +m[2]]);
  const pointes = [...c2.matchAll(/<path d="M[\d.]+,[\d.]+ L([\d.]+),([\d.]+)" stroke="#1d5fa8"/g)].map(m => [+m[1], +m[2]]);
  assert.strictEqual(fantomes.length, 6); assert.strictEqual(pointes.length, 6);
  const centre = [...c2.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="13" fill="url/g)].map(m => [+m[1], +m[2]]);
  assert.strictEqual(centre.length, 1);
  fantomes.forEach(f => {
    assert.ok(pointes.some(p => Math.hypot(p[0] - f[0], p[1] - f[1]) < 4), 'une fleche vise ' + f);
    // une case voisine : a une distance d'un pas exactement, la meme pour les 6
    assert.ok(Math.abs(Math.hypot(f[0] - centre[0][0], f[1] - centre[0][1]) - 13 * 2.85) < 0.2);
  });
}));

test('v2.61 vrai plateau : en anglais, tout le texte de la page est anglais (ponctuation anglaise comprise)', () => _vp56('EN', async els => {
  ctx.renderPlateauPage();
  const h = els['plateau-corps'].innerHTML;
  ['Safety first', 'A little one under 3 at home?', 'One marble per house', 'The stronger one pushes', 'Splash!', 'Where are they up to?', 'Child 1', 'Next step: ',
   '<b>Aim</b>: ', '<b>If it’s not working</b>: ', 'Sources for the safety box: '].forEach(t => assert.ok(h.indexOf(t) > 0, t));
  ['Sécurité', 'Une bille par maison', 'Prochaine étape', 'Enfant 1', 'C’est acquis', 'Si ça coince', ' : '].forEach(t => assert.strictEqual(h.indexOf(t), -1, 'francais oublie : ' + t));
  ['age 2', '2½', 'giant', 'toddler'].forEach(t => assert.strictEqual(h.indexOf(t), -1, 'reste d avant 3 ans : ' + t));
  assert.ok(h.indexOf('<b>From age 3, not before.</b>') > 0 && h.indexOf('children <b>from age 3</b>') > 0);
}));

test('v2.61 vrai plateau : carnet de progrès sur l’appareil -- étoiles datées, prénoms échappés, 1 à 4 enfants, données abîmées ignorées', () => _vp56('FR', async els => {
  const lire = () => JSON.parse(ctx.localStorage.getItem('abaPlateauCarnet'));
  // rien d'enregistre : deux enfants vides
  ctx.renderPlateauPage();
  assert.strictEqual((els['plateau-corps'].innerHTML.match(/class="vp-enfant"/g) || []).length, 2);
  assert.ok(els['plateau-corps'].innerHTML.indexOf('placeholder="Enfant 2"') > 0);
  // une etoile : la date du jour, retiree au second appui
  ctx.vpBasculerAcquis(0, 3);
  const d = new Date(), jour = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  assert.deepStrictEqual(lire().enfants[0].acquis, { 3: jour });
  assert.ok(els['vp-carnet'].innerHTML.indexOf('aria-pressed="true"') > 0);
  assert.ok(els['vp-carnet'].innerHTML.indexOf('Prochaine étape : <a href="#" data-click="vpAller(1);return false;">1 · 🏠 Une bille par maison</a>') > 0, 'la premiere non acquise');
  ctx.vpBasculerAcquis(0, 3);
  assert.deepStrictEqual(lire().enfants[0].acquis, {});
  ctx.vpBasculerAcquis(0, 9); ctx.vpBasculerAcquis(7, 1);
  assert.deepStrictEqual(lire().enfants[0].acquis, {}, 'etape ou enfant inexistant : rien');
  // un prenom n'est jamais du HTML
  ctx.vpRenommer(1, '<img src=x onerror=a()>"');
  assert.strictEqual(lire().enfants[1].nom, '<img src=x onerror=a()>"');
  ctx.vpRenommer(0, 'x'.repeat(40)); assert.strictEqual(lire().enfants[0].nom.length, 24, '24 caracteres au plus');
  ctx._vpCarnetRafraichir();
  assert.strictEqual(els['vp-carnet'].innerHTML.indexOf('<img'), -1);
  assert.ok(els['vp-carnet'].innerHTML.indexOf('value="&lt;img src=x onerror=a()&gt;&quot;"') > 0);
  // 4 enfants au plus, toujours au moins 1
  for (let i = 0; i < 5; i++) ctx.vpAjouterEnfant();
  assert.strictEqual(lire().enfants.length, 4);
  assert.strictEqual(els['vp-carnet'].innerHTML.indexOf('Ajouter un enfant'), -1);
  for (let i = 0; i < 6; i++) ctx.vpRetirerEnfant(0);
  assert.strictEqual(lire().enfants.length, 1);
  assert.strictEqual(els['vp-carnet'].innerHTML.indexOf('vpRetirerEnfant'), -1, 'pas de bouton pour retirer le dernier');
  // donnees abimees : ignorees sans planter
  ctx.localStorage.setItem('abaPlateauCarnet', '{pas du json');
  assert.strictEqual(ctx._vpCarnetLire().enfants.length, 2);
  ctx.localStorage.setItem('abaPlateauCarnet', JSON.stringify({ enfants: [{ nom: 'Alex', acquis: { 2: '2026-10-17', 9: '2026-10-17', x: 1, 4: 5 } }] }));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx._vpCarnetLire().enfants)), [{ nom: 'Alex', acquis: { 2: '2026-10-17' } }]);
}));

// ═══════════════════════════════════════════
// 57. v2.63 : les billes qui tombent, ce qui fait gagner, comment jouent les vrais joueurs
// ═══════════════════════════════════════════
const _r57 = code => require('vm').runInContext(code, ctx);
async function _charger57() {
  assert.ok(await ctx.ensureGameBanks(), 'banques de parties');
  assert.ok(await ctx.ensureStatsParties(), 'evenements des parties (STATS_PARTIES_B64)');
  return _r57('STATS_PARTIES');
}
// rang dans les donnees embarquees de la partie i de la source src
const _rang57 = (src, i) => ctx._sbBanques().slice(0, src).reduce((a, b) => a + b.length, 0) + i;
// une partie MIGS au format d'import, du cote de « Alex »
const _texte57 = (g, gagnant, alexNoir) => '# 2026-10-01 · Belgian Daisy · ' + (gagnant === 1 ? 'Noir gagne' : 'Blanc gagne') + ' (6 éjections) · '
  + (alexNoir ? 'Alex vs Bob' : 'Bob vs Alex') + '\n' + g[5];

test('v2.63 événements des parties : signature à jour (sinon : node tools/build.js && node tools/stats-parties.js && node tools/build.js), toutes les parties, mêmes dimensions', async () => {
  const D = await _charger57();
  assert.strictEqual(D.v, 1);
  assert.strictEqual(D.sig, ctx._sbSignature(), 'parties embarquees modifiees : relancer tools/stats-parties.js');
  const B = ctx._sbBanques();
  assert.deepStrictEqual(Array.from(D.nb), Array.from(B, b => b.length));
  assert.strictEqual(D.p.length, B.reduce((a, b) => a + b.length, 0));
  assert.deepStrictEqual(Array.from(D.etapes), [20, 40, 60]);
  assert.deepStrictEqual(Array.from(D.champs), Array.from(_r57('EMPREINTES_CHAMPS')));
  // chaque partie : vainqueur connu ou non, demi-coups, ejections par paires, 8 compteurs par camp
  D.p.forEach((p, k) => {
    assert.ok([0, 1, 2, 3].includes(p[0]) && p[1] >= 0 && (p[2] === 0 || p[2] === 1) && D.dispos[p[3]], 'partie ' + k);
    assert.ok(p[4].length % 2 === 0 && p[4].length <= 22 && p[5].length === 8 && p[6].length === 8, 'partie ' + k);
    for (let i = 0; i < p[4].length; i += 2) assert.ok(p[4][i] >= 1 && p[4][i] <= p[1] && (p[4][i + 1] >> 1) < 61, 'ejection lisible, partie ' + k);
  });
});

test('v2.63 événements : un échantillon de vraies parties, rejouées ici, redonne exactement les données embarquées', async () => {
  const D = await _charger57();
  const B = ctx._sbBanques(), avant = JSON.stringify(ctx.board);
  const echantillon = [[0, 0], [0, 1], [0, 2], [0, 777], [0, 1500], [0, 2588], [1, 0], [1, 5], [1, 100], [1, 1000], [1, 1889], [2, 0], [2, 46], [2, 92], [3, 0], [3, 2], [3, 6]];
  for (const [src, i] of echantillon) {
    const g = B[src][i], rec = ctx._sbRejouerPartie(src, g, true);
    const enc = JSON.parse(JSON.stringify(ctx._sbEncoder(rec, D.dispos.indexOf(ctx._sbDispo(src, g)))));
    // v2.83 : le champ 13 (la place de la partie dans le corpus) est ajoute par l'outil, qui voit toutes les parties
    assert.deepStrictEqual(enc, JSON.parse(JSON.stringify(D.p[_rang57(src, i)])).slice(0, enc.length), ['MIGS', 'AO', 'PS', 'REF'][src] + ' ' + i);
  }
  assert.strictEqual(JSON.stringify(ctx.board), avant, 'le rejeu ne touche pas au plateau du jeu');
  // les deux facons de lire un coup donnent le meme coup (liste des coups legaux fournie ou non)
  const { poserDisposition } = require('./harness'); poserDisposition(ctx, 'belgian');
  const legal = ctx.getAllMovesForColor('black');
  ['i9h8', 'a1b1', 'h8g7', 'a5b5'].forEach(t => assert.strictEqual(JSON.stringify(ctx.resolveAbaProToken(t, 'black', legal)), JSON.stringify(ctx.resolveAbaProToken(t, 'black')), t));
});

test('v2.63 additions : sur des parties construites à la main, chaque chiffre est le bon', async () => {
  await _charger57();
  const vrai = _r57('STATS_PARTIES'), C = Array.from(_r57('EMPREINTES_CHAMPS'));
  const z = () => [0, 0, 0, 0, 0, 0, 0, 0];
  const faux = { v: 1, sig: 'test', nb: [], etapes: [20, 40, 60], champs: C, dispos: ['belgian', 'standard'], p: [
    // Noirs gagnent ; Noirs ejectent en premier (case 0), Blancs (case 60), Noirs (case 4)
    [1, 30, 1, 0, [10, 1, 15, 120, 20, 9], [1, 2, 3, 4, 5, 6, 7, 8], [1, 1, 1, 1, 1, 1, 1, 1], ['+-=+-=+-=+-=', '', '++++++++++++']],
    // Blancs gagnent 6-2 : billes noires aux cases 5, 11, 17, 26, 35, 42 ; blanches aux cases 6 et 25
    [2, 30, 1, 1, [5, 10, 9, 13, 12, 22, 14, 34, 20, 51, 22, 52, 25, 70, 30, 84], z(), z(), 0],
    // partie commencee sur une position de probleme : jamais comptee
    [1, 4, 0, 0, [1, 1, 2, 3], [9, 9, 9, 9, 9, 9, 9, 9], z(), 0],
    // vainqueur inconnu : compte pour « quand » et la carte, pas pour les remontees
    [0, 8, 1, 0, [3, 1], z(), z(), 0],
    // nulle sans ejection
    [3, 50, 1, 0, [], z(), z(), 0]
  ] };
  try {
    _r57('STATS_PARTIES = ' + JSON.stringify(faux) + '; _sbCache = null;');
    const v = JSON.parse(JSON.stringify(ctx._sbAgreger()));
    assert.strictEqual(v.nParties, 5); assert.strictEqual(v.nComplets, 4); assert.strictEqual(v.nDecides, 2); assert.strictEqual(v.nAvecEj, 3);
    assert.deepStrictEqual(v.premiere, { n: 2, gagne: 2 });
    assert.deepStrictEqual(v.quand, [3, 5, 10]);
    assert.deepStrictEqual(v.remontees, { '1-0': { n: 2, g: 2 }, '2-1': { n: 2, g: 2 }, '3-1': { n: 1, g: 1 }, '3-2': { n: 1, g: 1 }, '4-2': { n: 1, g: 1 }, '5-2': { n: 1, g: 1 } });
    assert.deepStrictEqual(v.finals, [0, 0, 1, 0, 0, 0]);
    // la carte : vue du joueur qui perd la bille (bille blanche -> plateau retourne : case i -> 60 - i)
    const carte = (pairs) => { const c = new Array(61).fill(0); pairs.forEach(([i, n]) => { c[i] = n; }); return c; };
    assert.deepStrictEqual(v.cartes.belgian, carte([[60, 3], [56, 1]]));
    assert.deepStrictEqual(v.cartes.standard, carte([[5, 1], [11, 1], [17, 1], [26, 1], [35, 2], [42, 1], [54, 1]]));
    assert.deepStrictEqual(v.cartes['*'], carte([[60, 3], [56, 1], [5, 1], [11, 1], [17, 1], [26, 1], [35, 2], [42, 1], [54, 1]]));
    assert.deepStrictEqual(v.types, [2, 3, 4, 5, 6, 7, 8, 9]);
    assert.deepStrictEqual(v.camp, { ej: 12, camps: 8, premiereSomme: 42, premiereN: 5, phases: { ouverture: 3, milieu: 5, finale: 4 } });
    assert.deepStrictEqual(v.nDimsParties, [1, 0, 1]);
    v.dims[0].forEach((t, j) => assert.deepStrictEqual(t, [{ n: 1, g: 1 }, { n: 1, g: 0 }, { n: 0, g: 0 }][j % 3], 'dimension ' + j));
    v.dims[2].forEach(t => assert.deepStrictEqual(t, { n: 1, g: 1 }));
    assert.strictEqual(ctx._sbTauxRemontee(1, 0), null, 'moins de 30 parties : pas de taux');
  } finally {
    require('vm').runInContext('STATS_PARTIES = __sbVrai; _sbCache = null;', Object.assign(ctx, { __sbVrai: vrai }));
  }
});

test('v2.63 page Statistiques du jeu : les trois sections, leurs chiffres viennent des additions, en français et en anglais', async () => {
  await _charger57();
  const v = ctx._sbAgreger();
  const nb = x => Number(x).toLocaleString('fr-FR');
  await _enFrancais54(() => _dom54(async () => {
    const h = ctx._sbHtmlBilles(v);
    ['Les billes qui tombent', 'Qui fait tomber la première bille gagne-t-il ?', 'À quel coup tombent les billes', 'Le tableau des remontées', 'Le score final', 'La carte des éjections']
      .forEach(t => assert.ok(h.indexOf(t) > 0, t));
    assert.ok(h.indexOf(String(Math.round(v.premiere.gagne / v.premiere.n * 100))) > 0, 'le pourcentage de la premiere bille');
    assert.ok(h.indexOf('Sur ' + nb(v.premiere.n) + ' parties dont on connaît le vainqueur') > 0);
    assert.ok(h.indexOf('<b>' + nb(v.nComplets) + ' parties</b>') > 0);
    assert.ok(h.indexOf('id="sb-histo"') > 0 && h.indexOf('id="sb-score"') > 0);
    assert.strictEqual((h.match(/class="sb-g-case"/g) || []).length, 15, '15 scores du tableau des remontees, tous a 30 parties ou plus');
    assert.ok(h.indexOf('<b>coup ' + ctx._sbMediane(v.quand) + '</b>') > 0, 'la mediane');
    assert.doesNotMatch(h, /NaN|undefined|Infinity/);
    const g = ctx._sbHtmlGagner(v);
    assert.ok(g.indexOf('Ce qui fait gagner') > 0 && g.indexOf('Au 40ᵉ coup') > 0);
    assert.strictEqual((g.match(/class="sb-div-l"/g) || []).length, 12, 'les 12 dimensions');
    assert.doesNotMatch(g, /NaN|undefined/);
    // triees de la plus parlante a la moins parlante
    const pcts = [...g.matchAll(/class="sb-div-val" role="cell">([\d,]+) %/g)].map(m => Math.abs(parseFloat(m[1].replace(',', '.')) - 50));
    assert.strictEqual(pcts.length, 12);
    for (let i = 1; i < pcts.length; i++) assert.ok(pcts[i] <= pcts[i - 1] + 1, 'tri : ' + pcts.join(' '));
    const j = ctx._sbHtmlJeu(v);
    ['1 bille', '2 billes en ligne', '3 billes en ligne', '2 billes de côté', '3 billes de côté'].forEach(t => assert.ok(j.indexOf('<span class="sb-hb-nom">' + t + '</span>') > 0, t));
    assert.strictEqual((j.match(/class="sb-tuile"/g) || []).length, 3);
    assert.doesNotMatch(j, /NaN|undefined/);
  }));
  const avant = ctx.localStorage.getItem('abalone_lang');
  ctx.localStorage.setItem('abalone_lang', 'EN');
  try {
    await _dom54(async () => {
      const t = ctx._sbHtmlBilles(v) + ctx._sbHtmlGagner(v) + ctx._sbHtmlJeu(v);
      ['Falling marbles', 'When the marbles fall', 'The comeback table', 'What wins games', 'How real players play', 'The ejection map'].forEach(x => assert.ok(t.indexOf(x) > 0, x));
      ['Les billes', 'parties dont', 'Au 40ᵉ coup', 'billes en ligne', 'remontées'].forEach(x => assert.strictEqual(t.indexOf(x), -1, 'francais oublie : ' + x));
    });
  } finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
});

test('v2.63 Mes statistiques : tes remontées, tes billes tombées et tes coups, comptés comme dans le corpus', async () => {
  const D = await _charger57();
  const M = ctx.MIGS_GAMES;
  // trois parties MIGS « Au score » : Alex aux Noirs, aux Blancs, aux Noirs
  const idx = []; for (let i = 0; i < M.length && idx.length < 3; i++) if (M[i][4] === 'Au score' && [1, 2].includes(D.p[i][0])) idx.push(i);
  const texte = idx.map((i, k) => _texte57(M[i], D.p[i][0], k !== 1)).join('\n');
  const entrees = ctx._parseBulkHistoryText(texte, 'Alex').map(r => { assert.ok(r.ok); return r.entry; });
  const sauve = ctx.localStorage.getItem(ctx.GAME_HISTORY_KEY);
  try {
    ctx.localStorage.setItem(ctx.GAME_HISTORY_KEY, JSON.stringify(entrees));
    const s = JSON.parse(JSON.stringify(ctx.computeEjectionStats()));
    // attendu, depuis les evenements embarques des memes parties
    const carte = new Array(61).fill(0), sortes = [0, 0, 0, 0, 0, 0, 0, 0], prem = { perdue: { n: 0, g: 0 }, faite: { n: 0, g: 0 } };
    idx.forEach((i, k) => {
      const p = D.p[i], alexNoir = k !== 1, alex = alexNoir ? 1 : 2;
      (alexNoir ? p[5] : p[6]).forEach((x, j) => { sortes[j] += x; });
      for (let e = 0; e < p[4].length; e += 2) {
        const code = p[4][e + 1], blancheTombe = code & 1, c = code >> 1;
        if (alexNoir && !blancheTombe) carte[c]++;
        if (!alexNoir && blancheTombe) carte[60 - c]++;   // aux Blancs : vue de son cote, plateau retourne
      }
      if (p[4].length) {
        const premier = (p[4][1] & 1) ? 1 : 2, b = premier === alex ? prem.faite : prem.perdue;
        b.n++; if (p[0] === alex) b.g++;
      }
    });
    assert.deepStrictEqual(s.carteSubies, carte);
    assert.deepStrictEqual(s.sortes, sortes);
    assert.deepStrictEqual(s.premiere, prem);
    assert.strictEqual(s.realisees, sortes[6]); assert.strictEqual(s.opportunites, sortes[7]);
    // la carte Ejections : les trois blocs, avec les chiffres des vrais joueurs
    await _enFrancais54(() => _dom54(async els => {
      ctx.renderEjectionStats();
      const h = els['ejection-stats-personal'].innerHTML;
      ['Tes remontées', 'Toi face aux vrais joueurs', 'Où tombent tes billes', 'Victoires après avoir perdu la 1ʳᵉ bille', 'Occasions d’éjection saisies'].forEach(t => assert.ok(h.indexOf(t) > 0, t));
      assert.doesNotMatch(h, /NaN|undefined|…/);
      const v = ctx._sbAgreger(_r63('SB_CAMPS_HUMAINS'));   // v2.91 : les vrais joueurs sont les camps humains
      assert.ok(h.indexOf(ctx._dimDec(v.camp.ej / v.camp.camps, 2)) > 0, 'ejections par partie des vrais joueurs');
    }));
  } finally { if (sauve === null) ctx.localStorage.removeItem(ctx.GAME_HISTORY_KEY); else ctx.localStorage.setItem(ctx.GAME_HISTORY_KEY, sauve); }
});

test('v2.63 fin de partie : une ligne tirée des vraies parties (remontée, avance perdue, première bille), jamais en mode Enfant', async () => {
  await _charger57();
  const t31 = ctx._sbTauxRemontee(3, 1), p = ctx._sbAgreger().premiere;
  const pct = x => ctx._dimPct(x).replace(' %', ' %');
  // [billes tombees chez les Blancs (= score des Noirs), chez les Noirs (= score des Blancs)] apres chaque coup
  const poser = suite => { ctx.boardSnapshots = suite.map(([n, b], i) => ({ board: {}, capturedByBlack: n, capturedByWhite: b, moveCount: i + 1 })); };
  const avantLang = ctx.localStorage.getItem('abalone_lang'), avantKids = ctx.kidsMode, avantSnaps = ctx.boardSnapshots;
  ctx.localStorage.setItem('abalone_lang', 'FR');
  try {
    ctx.kidsMode = false;
    // les Blancs, menes 1 a 3, gagnent 6-3
    poser([[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [3, 6]]);
    assert.strictEqual(ctx._sbRepereFinDePartie('white', 'white', false), 'Belle remontée ! Vous étiez mené 1 à 3. Dans les vraies parties, le camp mené 1 à 3 ne gagne que ' + pct(100 - t31.pct) + ' du temps.');
    assert.strictEqual(ctx._sbRepereFinDePartie('white', 'black', false), 'Vous meniez 3 à 1. Dans les vraies parties, celui qui mène 3 à 1 gagne ' + pct(t31.pct) + ' du temps : l’adversaire a réussi une remontée rare.');
    assert.strictEqual(ctx._sbRepereFinDePartie('white', 'black', true), 'Les Blancs ont remonté un retard de 1 à 3. Dans les vraies parties, le camp mené 1 à 3 ne gagne que ' + pct(100 - t31.pct) + ' du temps.');
    // les Noirs menent de bout en bout
    poser([[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1]]);
    assert.strictEqual(ctx._sbRepereFinDePartie('black', 'black', false), 'Vous avez fait tomber la première bille. Dans les vraies parties, le camp qui fait tomber la première bille gagne ' + pct(p.gagne / p.n * 100) + ' du temps.');
    assert.strictEqual(ctx._sbRepereFinDePartie('black', 'white', false), 'L’adversaire a fait tomber la première bille. Dans les vraies parties, le camp qui fait tomber la première bille gagne ' + pct(p.gagne / p.n * 100) + ' du temps.');
    // rien a dire : aucune bille tombee, partie commencee avec un score, mode Enfant
    poser([[0, 0], [0, 0], [0, 0]]);
    assert.strictEqual(ctx._sbRepereFinDePartie('black', 'black', false), '');
    poser([[3, 2], [4, 2], [5, 2], [6, 2]]);
    assert.strictEqual(ctx._sbRepereFinDePartie('black', 'black', false), '');
    poser([[0, 0], [1, 0], [2, 0], [6, 0]]);
    ctx.kidsMode = true;
    assert.strictEqual(ctx._sbRepereFinDePartie('black', 'black', false), '');
  } finally {
    ctx.kidsMode = avantKids; ctx.boardSnapshots = avantSnaps;
    if (avantLang === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avantLang);
  }
  // l'ecran de fin de partie a sa place pour cette ligne
  assert.match(_SRC(), /<div class="win-sub" id="win-sub">[^<]*<\/div>\s*<!--[^>]*-->\s*<div class="win-repere" id="win-repere" aria-live="polite"><\/div>/);
});

test('v2.63 vainqueurs MIGS : lus dans les événements pré-calculés (plus de minute de rejeu), identiques au rejeu sur un échantillon', async () => {
  const D = await _charger57();
  _r57('_migsWinnersCache = null');
  const W = await ctx.ensureMigsWinners();
  const M = ctx.MIGS_GAMES;
  assert.strictEqual(W.size, M.filter((g, i) => g[4] === 'Au score' && [1, 2].includes(D.p[i][0])).length);
  const { poserDisposition } = require('./harness');
  let vus = 0;
  for (let i = 0; i < M.length && vus < 15; i += 97) {
    if (M[i][4] !== 'Au score') continue;
    poserDisposition(ctx, 'belgian');
    let col = 'black';
    for (const t of M[i][5].replace(/\d+\./g, ' ').trim().split(/\s+/)) {
      const mv = ctx.resolveAbaProToken(t, col); if (!mv) break;
      const info = ctx.validateMove(mv.cells, mv.dir, col); if (!info.valid) break;
      ctx.applyMove({ cells: mv.cells, dir: mv.dir, info: info }, col);
      col = col === 'black' ? 'white' : 'black';
    }
    const attendu = ctx.CapturedByBlack.get() >= 6 ? 'black' : (ctx.CapturedByWhite.get() >= 6 ? 'white' : undefined);
    assert.strictEqual(W.get(i), attendu, 'MIGS ' + i);
    vus++;
  }
  assert.strictEqual(vus, 15);
});

// ═══════════════════════════════════════════
// 58. v2.64 : une adresse par page (#corpus, #regles...)
// ═══════════════════════════════════════════
const _r58 = code => require('vm').runInContext(code, ctx);
// faux historique : chaque adresse ecrite est notee, et location.hash suit
function _historique58() {
  const journal = [];
  const loc = { pathname: '/Abalassembly/', search: '', hash: '', href: 'https://ocj94.github.io/Abalassembly/' };
  const ecrire = (mode) => (s, t, url) => { journal.push([mode, url]); const i = url.indexOf('#'); loc.hash = i >= 0 ? url.slice(i) : ''; loc.href = 'https://ocj94.github.io' + url; };
  return { journal, loc, hist: { pushState: ecrire('push'), replaceState: ecrire('replace') } };
}
async function _avecAdresses58(fn) {
  const sauve = { location: ctx.location, history: ctx.history, page: ctx._adrPageActive, nav: ctx.sidebarNav, show: ctx.showPage, pret: _r58('_adrPret'), lang: ctx.localStorage.getItem('abalone_lang') };
  const h = _historique58();
  ctx.location = h.loc; ctx.history = h.hist; _r58('_adrPret = true');
  ctx.localStorage.setItem('abalone_lang', 'FR');
  try { return await fn(h); } finally {
    ctx.location = sauve.location; ctx.history = sauve.history; ctx._adrPageActive = sauve.page; ctx.sidebarNav = sauve.nav; ctx.showPage = sauve.show;
    _r58('_adrPret = ' + sauve.pret);
    if (sauve.lang === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', sauve.lang);
  }
}

test('v2.64 adresses : chaque entrée du menu et chaque page ont la leur, unique, sans accent, en français et en anglais', () => {
  const src = _SRC(), T = Array.from(_r58('ADRESSES_PAGES'), l => Array.from(l));
  const pages = [...src.matchAll(/<div class="page[^"]*" id="page-([a-z0-9_-]+)"/g)].map(m => m[1]);
  assert.ok(pages.length >= 35);
  pages.forEach(p => assert.ok(T.some(l => l[0] === p), 'page sans adresse : ' + p));
  // le menu : pages (sidebarNav / showPage) et fenetres (Importer, Bibliotheque, Fiche pour IA, Labo)
  const debut = src.indexOf('<div class="sidebar-group-label">🎮 Jouer</div>'), fin = src.indexOf('nav.settings">Paramètres</span>');
  const menu = src.slice(debut, fin + 40);
  const cibles = [...menu.matchAll(/data-click="(?:sidebarNav|showPage)\('([a-z]+)'/g)].map(m => m[1]);
  assert.ok(cibles.length >= 30, cibles.length + ' entrees');   // 32 pages au menu (v2.64), plus 4 fenetres ci-dessous
  cibles.forEach(c => assert.ok(T.some(l => l[0] === c), 'entree du menu sans adresse : ' + c));
  ['openApgnImportModal', 'openMigsBrowser', 'openSiteBriefing', 'openLabFromMenu'].forEach(f => assert.ok(menu.indexOf(f + '(') > 0, f));
  ['import', 'library', 'briefing', 'lab'].forEach(c => assert.ok(T.some(l => l[0] === c), c));
  // uniques, lisibles, et aucune ne designe deux pages
  const toutes = new Map();
  T.forEach(l => [l[1], l[2], l[0].toLowerCase()].forEach(a => {
    assert.match(a, /^[a-z0-9]+(-[a-z0-9]+)*$/, 'adresse : ' + a);
    assert.ok(!toutes.has(a) || toutes.get(a) === l[0], a + ' : ' + toutes.get(a) + ' et ' + l[0]);
    toutes.set(a, l[0]);
  }));
  // aucune n'est aussi l'id d'un element (le navigateur sauterait dessus)
  T.forEach(l => [l[1], l[2]].forEach(a => assert.strictEqual(src.indexOf('id="' + a + '"'), -1, 'id ' + a)));
  assert.strictEqual(_r58("_adrLire('corpus')"), 'corpusstats', 'l exemple d ocj94 : #corpus');
});

test('v2.64 adresses : lecture tolérante (accents, majuscules, espaces, encodage, noms internes), écriture dans la langue du site', () => {
  const lire = h => ctx._adrLire(h);
  assert.strictEqual(lire('#corpus'), 'corpusstats');
  assert.strictEqual(lire('#problèmes'), 'puzzles'); assert.strictEqual(lire('#probl%C3%A8mes'), 'puzzles'); assert.strictEqual(lire('#PROBLEMES'), 'puzzles');
  assert.strictEqual(lire('#Règles du jeu'), 'learn'); assert.strictEqual(lire('#rules'), 'learn'); assert.strictEqual(lire('#learn'), 'learn');
  assert.strictEqual(lire('#corpusstats'), 'corpusstats'); assert.strictEqual(lire('#stats'), 'stats'); assert.strictEqual(lire('#mes-statistiques'), 'stats');
  assert.strictEqual(lire('#bibliotheque'), 'library'); assert.strictEqual(lire('#paramètres'), 'settings'); assert.strictEqual(lire('#accueil'), 'home');
  assert.strictEqual(lire('#n-importe-quoi'), null); assert.strictEqual(lire('#'), null); assert.strictEqual(lire(''), null);
  const avant = ctx.localStorage.getItem('abalone_lang');
  try {
    ctx.localStorage.setItem('abalone_lang', 'FR');
    assert.strictEqual(ctx._adrPour('corpusstats'), 'corpus'); assert.strictEqual(ctx._adrPour('learn'), 'regles'); assert.strictEqual(ctx._adrPour('home'), '');
    ctx.localStorage.setItem('abalone_lang', 'EN');
    assert.strictEqual(ctx._adrPour('learn'), 'rules'); assert.strictEqual(ctx._adrPour('stats'), 'my-statistics'); assert.strictEqual(ctx._adrPour('home'), '');
    assert.strictEqual(ctx._adrPour('inconnue'), null);
  } finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
});

test('v2.64 adresses : naviguer empile une entrée (bouton Retour), suivre la barre d’adresse remplace sans empiler', () => _avecAdresses58(async ({ journal, loc }) => {
  let active = 'home';
  ctx._adrPageActive = () => active;
  // l'utilisateur ouvre une page : nouvelle entree
  active = 'corpusstats'; ctx._adrSuivre(false);
  assert.deepStrictEqual(journal.pop(), ['push', '/Abalassembly/#corpus']);
  ctx._adrSuivre(false); assert.strictEqual(journal.length, 0, 'meme page : rien de plus');
  // retour a l'accueil : l'adresse nue
  active = 'home'; ctx._adrSuivre(false);
  assert.deepStrictEqual(journal.pop(), ['push', '/Abalassembly/']);
  // la barre d'adresse change (Retour, adresse tapee) : la page suit, l'historique ne s'allonge pas
  const vus = [];
  ctx.sidebarNav = (p) => { vus.push(p); active = p; ctx._adrSuivre(false); };
  loc.hash = '#regles'; ctx._adrSurChangement();
  assert.deepStrictEqual(vus, ['learn']);
  assert.ok(journal.every(e => e[0] === 'replace'), JSON.stringify(journal));
  // un alias est remis au propre, sans empiler
  journal.length = 0; loc.hash = '#learn'; ctx._adrSurChangement();
  assert.deepStrictEqual(journal, [['replace', '/Abalassembly/#regles']]);
  assert.deepStrictEqual(vus, ['learn'], 'deja sur la page : pas de nouvelle ouverture');
  // adresse inconnue, ou « # » seul : on ne bouge pas
  journal.length = 0; loc.hash = '#n-importe-quoi'; ctx._adrSurChangement();
  loc.hash = ''; loc.href = 'https://ocj94.github.io/Abalassembly/#'; ctx._adrSurChangement();
  assert.deepStrictEqual(vus, ['learn']); assert.strictEqual(journal.length, 0);
  // plus d'adresse du tout (Retour jusqu'a l'arrivee) : l'accueil
  loc.href = 'https://ocj94.github.io/Abalassembly/'; ctx._adrSurChangement();
  assert.deepStrictEqual(vus, ['learn', 'home']);
}));

test('v2.64 adresses : #partie ne recommence jamais une partie ; arrivée sur le site ; les liens ?partie= ?pos= ?defi passent avant', () => _avecAdresses58(async ({ journal, loc }) => {
  const ouvertes = [];
  ctx.showPage = (p) => { ouvertes.push(p); };
  ctx._adrPageActive = () => 'home';
  const snaps = ctx.boardSnapshots, sauvee = ctx.localStorage.getItem('abalone_saved_game');
  try {
    ctx.boardSnapshots = [{ board: {}, capturedByBlack: 0, capturedByWhite: 0, moveCount: 1 }]; ctx._adrPartie();
    assert.deepStrictEqual(ouvertes, [], 'partie en cours : remontree telle quelle, sans showPage(game)');
    ctx.boardSnapshots = []; ctx.MoveCount.set(14);   // 14 : la valeur de depart du compteur, sans partie
    ctx.localStorage.removeItem('abalone_saved_game'); ctx._adrPartie();
    assert.deepStrictEqual(ouvertes, ['setup'], 'aucune partie : la page pour en preparer une');
    ctx.localStorage.setItem('abalone_saved_game', JSON.stringify({ board: { '4,4': 'black' } })); ctx._adrPartie();
    assert.deepStrictEqual(ouvertes, ['setup', 'game'], 'une partie sauvegardee : proposee a la reprise');
  } finally {
    ctx.boardSnapshots = snaps;
    if (sauvee === null) ctx.localStorage.removeItem('abalone_saved_game'); else ctx.localStorage.setItem('abalone_saved_game', sauvee);
  }
  // arrivee : la page de l'adresse s'ouvre, sans intro
  const vus = []; ctx.sidebarNav = (p) => vus.push(p);
  _r58('_adrPret = false'); loc.hash = '#formateurs'; ctx._adrAuChargement();
  assert.deepStrictEqual(vus, ['formateurs']); assert.strictEqual(_r58('_adrPret'), true);
  // un lien de partie, de position ou de defi : il ouvre sa page lui-meme
  for (const q of ['?partie=ABAL1:standard:', '?pos=abc', '?defi=12', '?defi']) {
    _r58('_adrPret = false'); loc.search = q; loc.hash = '#corpus'; ctx._adrAuChargement();
    assert.deepStrictEqual(vus, ['formateurs'], q);
  }
  loc.search = '';
}));

test('v2.64 adresses : branchées sur showPage, les fenêtres du menu et le changement de langue ; expliquées dans l’aide', () => {
  // (d'autres tests remplacent showPage par un faux : on verifie le branchement dans le code du site)
  const src = _SRC();
  assert.ok(src.indexOf("showPage = function(){ const r = precedent.apply(this, arguments); _adrSuivre(false); return r; };") > 0);
  assert.ok(src.indexOf("window[nom] = function(){ const r = avant.apply(this, arguments); _adrFenetreSuivie(cle); return r; };") > 0);
  assert.ok(src.indexOf("setLanguage = function(){ const r = avantLangue.apply(this, arguments); _adrSuivre(true); return r; };") > 0);
  assert.deepStrictEqual(Object.keys(_r58('_ADR_OUVREURS')).sort(), ['briefing', 'gymexo', 'import', 'library', 'synchro']);
  ['openApgnImportModal', 'openMigsBrowser', 'openSiteBriefing'].forEach(f => assert.strictEqual(typeof ctx[f], 'function', f));
  assert.ok(src.indexOf('<li><b>Une adresse par page</b> : chaque entrée du menu a la sienne') > 0);
  assert.ok(src.indexOf('<li><b>One address per page</b>: every menu entry has its own') > 0);
  assert.ok(src.indexOf('<code>…/Abalassembly/#corpus</code>') > 0);
});

// ═══════════════════════════════════════════
// 59. v2.65 : a quel coup tombent les billes (toutes, de la 1re a la derniere) ; graduations de l'echelle de couleurs
// ═══════════════════════════════════════════
test('v2.65 additions : le coup où tombe chaque bille, de la 1re à la 11e, et la dernière (la 6e du vainqueur)', async () => {
  await _charger57();
  const vrai = _r57('STATS_PARTIES'), C = Array.from(_r57('EMPREINTES_CHAMPS'));
  const z = () => [0, 0, 0, 0, 0, 0, 0, 0];
  const faux = { v: 1, sig: 'test', nb: [], etapes: [20, 40, 60], champs: C, dispos: ['belgian', 'standard'], p: [
    [1, 30, 1, 0, [10, 1, 15, 120, 20, 9], z(), z(), 0],                                          // 3 billes, partie arretee avant 6
    [2, 30, 1, 1, [5, 10, 9, 13, 12, 22, 14, 34, 20, 51, 22, 52, 25, 70, 30, 84], z(), z(), 0],   // 6-2 : 8 billes, la 6e noire au coup 30
    [1, 4, 0, 0, [1, 1, 2, 3], z(), z(), 0],                                                      // commencee sur une position de probleme : jamais comptee
    [0, 8, 1, 0, [3, 1], z(), z(), 0],                                                            // vainqueur inconnu : une bille
    [3, 50, 1, 0, [], z(), z(), 0],                                                               // aucune bille
    // 6-5 : 11 billes, une de chaque camp a tour de role ; la 6e blanche, la derniere, au coup 60
    [1, 60, 1, 0, [4, 1, 8, 0, 12, 3, 16, 2, 20, 5, 24, 4, 28, 7, 32, 6, 36, 9, 40, 8, 60, 11], z(), z(), 0]
  ] };
  try {
    _r57('STATS_PARTIES = ' + JSON.stringify(faux) + '; _sbCache = null;');
    assert.strictEqual(_r57('(function(){ const v = _sbAgreger(); return v.quand === v.billes[0] && v.quandParDispo.belgian === v.billesParDispo.belgian[0]; })()'), true, 'la 1re bille : les listes d’avant');
    const v = JSON.parse(JSON.stringify(ctx._sbAgreger()));
    assert.deepStrictEqual(v.billes, [[3, 4, 5, 10], [8, 9, 15], [12, 12, 20], [14, 16], [20, 20], [22, 24], [25, 28], [30, 32], [36], [40], [60], [30, 60]]);
    assert.deepStrictEqual(v.billesParDispo.belgian, [[3, 4, 10], [8, 15], [12, 20], [16], [20], [24], [28], [32], [36], [40], [60], [60]]);
    assert.deepStrictEqual(v.billesParDispo.standard, [[5], [9], [12], [14], [20], [22], [25], [30], [], [], [], [30]]);
    assert.deepStrictEqual(v.quandParDispo, { belgian: [3, 4, 10], standard: [5] });
    assert.deepStrictEqual(v.finals, [0, 0, 1, 0, 0, 1], 'les deux parties gagnees 6-x sont celles de « la derniere »');
    // les billes montrees : tombees dans au moins 50 parties (la 1re des qu'il y en a une)
    assert.deepStrictEqual(Array.from(ctx._sbLignesBilles(ctx._sbAgreger())), [0]);
  } finally {
    require('vm').runInContext('STATS_PARTIES = __sbVrai; _sbCache = null;', Object.assign(ctx, { __sbVrai: vrai }));
  }
  // les vraies parties : chaque bille tombe plus tard que la precedente, dans moins de parties
  const v = ctx._sbAgreger();
  assert.deepStrictEqual(Array.from(ctx._sbLignesBilles(v)), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  for (let k = 1; k <= 10; k++) {
    assert.ok(v.billes[k].length <= v.billes[k - 1].length, 'moins de parties : bille ' + (k + 1));
    assert.ok(ctx._sbMediane(v.billes[k]) > ctx._sbMediane(v.billes[k - 1]), 'plus tard : bille ' + (k + 1));
  }
  assert.ok(v.billes[11].length >= v.finals.reduce((a, b) => a + b, 0) && v.billes[11].length <= v.billes[5].length, 'la derniere : les parties gagnees en faisant tomber 6 billes');
});

test('v2.65 page Statistiques du jeu : une ligne par bille, la bille choisie en détail, les mêmes axes pour toutes', async () => {
  await _charger57();
  const v = ctx._sbAgreger(), med = k => ctx._sbMediane(v.billes[k]), avant = _r57('_sbBille'), nbAvant = _r57('JSON.stringify(STATS_PARTIES.nb)');
  const boutons = h => [...h.matchAll(/<button type="button" class="sb-cad-l" id="sb-bille-(\d+)" aria-pressed="(true|false)"[\s\S]*?<\/button>/g)];
  const histo = h => { const i = h.indexOf('<svg id="sb-histo"'); return h.slice(i, h.indexOf('</svg>', i)); };
  const axes = h => [...histo(h).matchAll(/>([^<]*)<\/text>/g)].map(m => m[1]).filter(t => !/médiane|median|coup où|move on/.test(t));
  try {
    await _enFrancais54(() => _dom54(async els => {
      _r57('_sbBille = 0');
      const h = ctx._sbHtmlBilles(v), b = boutons(h);
      assert.deepStrictEqual(b.map(m => Number(m[1])), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 'la 1re a la 11e, puis la derniere');
      b.forEach(m => assert.ok(m[0].indexOf('<span class="sb-cad-val">coup ' + med(Number(m[1])) + '</span>') > 0, 'mediane de la bille ' + m[1]));
      assert.deepStrictEqual(b.filter(m => m[2] === 'true').map(m => Number(m[1])), [0]);
      ['1ʳᵉ', '2ᵉ', '11ᵉ', 'Dernière'].forEach(t => assert.ok(h.indexOf('<span class="sb-cad-nom">' + t + '</span>') > 0, t));
      assert.ok(h.indexOf('La 1ʳᵉ bille tombe vers le <b>coup ' + med(0) + '</b> (médiane), puis il en tombe une autre à peu près tous les ' + Math.round((med(10) - med(0)) / 10)
        + ' coups : la 6ᵉ vers le coup ' + med(5) + ', la 11ᵉ vers le coup ' + med(10) + '. La dernière, la 6ᵉ du vainqueur, celle qui finit la partie, tombe vers le <b>coup ' + med(11) + '</b>.') > 0, 'la phrase d’ensemble');
      assert.ok(h.indexOf('La 1ʳᵉ bille en détail') > 0 && h.indexOf('La moitié des parties ont leur première éjection avant le <b>coup ' + med(0) + '</b>') > 0);
      assert.ok(h.indexOf(ctx._dimNb(v.billes[0].length) + ' pour la 1ʳᵉ, ' + ctx._dimNb(v.billes[10].length) + ' pour la 11ᵉ') > 0, 'la note : combien de parties');
      // choisir la 5e : son detail ; l'alerte des parties pas encore comptees reste apres le choix
      _r57('STATS_PARTIES.nb = [0, 0, 0, 0]');
      ctx._sbChoisirBille(4);
      const h5 = els['billes-section'].innerHTML;
      assert.strictEqual(_r57('_sbBille'), 4);
      assert.deepStrictEqual(boutons(h5).filter(m => m[2] === 'true').map(m => Number(m[1])), [4]);
      assert.ok(h5.indexOf('La 5ᵉ bille en détail') > 0);
      assert.ok(h5.indexOf('Dans les ' + ctx._dimNb(v.billes[4].length) + ' parties où au moins 5 billes sont tombées, la 5ᵉ tombe avant le <b>coup ' + med(4) + '</b> une fois sur deux') > 0);
      assert.ok(histo(h5).indexOf('médiane : coup ' + med(4)) > 0 && histo(h5).indexOf('>coup où tombe la 5ᵉ bille<') > 0);
      assert.ok(h5.indexOf('pas encore comptées') > 0, 'l’alerte reste apres un choix');
      // la derniere
      ctx._sbChoisirBille(11);
      const hD = els['billes-section'].innerHTML;
      assert.ok(hD.indexOf('La dernière bille en détail') > 0);
      assert.ok(hD.indexOf('Dans les ' + ctx._dimNb(v.billes[11].length) + ' parties gagnées en faisant tomber 6 billes, la dernière, celle qui fait gagner, tombe avant le <b>coup ' + med(11) + '</b>') > 0);
      // les memes axes pour toutes les billes : memes graduations en %, meme axe des coups
      assert.deepStrictEqual(axes(h5), axes(h)); assert.deepStrictEqual(axes(hD), axes(h));
      ['0 %', '0', '50', '100', '150', '200', '231+'].forEach(t => assert.ok(axes(h).includes(t), t));
      [h, h5, hD].forEach(x => assert.doesNotMatch(x, /NaN|undefined|Infinity/));
    }));
    // en anglais
    const avantL = ctx.localStorage.getItem('abalone_lang');
    ctx.localStorage.setItem('abalone_lang', 'EN');
    try {
      await _dom54(async () => {
        _r57('_sbBille = 2');
        const h = ctx._sbHtmlBilles(v), c = h.slice(h.indexOf('id="sb-carte-quand"'), h.indexOf('The comeback table'));
        ['When the marbles fall', '>1st<', '>2nd<', '>3rd<', '>4th<', '>11th<', '>Last<', 'The 3rd marble in detail', '>move on which the 3rd marble falls<',
          'In the ' + ctx._dimNb(v.billes[2].length) + ' games in which at least 3 marbles fell, the 3rd falls before <b>move ' + med(2) + '</b>'].forEach(t => assert.ok(c.indexOf(t) > 0, t));
        // le texte vu et lu (pas les id ni les onclick, qui gardent leurs noms francais)
        const lu = c.replace(/<[^>]*>/g, ' ') + [...c.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map(m => m[1]).join(' ');
        assert.doesNotMatch(lu, /bille|coup |Dernière|médiane|parties|détail/);
      });
    } finally { if (avantL === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avantL); }
  } finally { _r57('_sbBille = ' + avant + '; STATS_PARTIES.nb = ' + nbAvant); }
});

test('v2.65 carte des éjections : sous l’échelle de couleurs, des traits et leurs nombres, de 0 au maximum, placés comme les couleurs', async () => {
  const G = m => Array.from(ctx._sbGraduations(m));
  assert.deepStrictEqual(G(0), [0]);
  assert.deepStrictEqual(G(1), [0, 1]);
  assert.deepStrictEqual(G(4), [0, 1, 2, 3, 4]);
  assert.deepStrictEqual(G(6), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepStrictEqual(G(1767), [0, 200, 500, 1000, 1767], 'la carte « Toutes » du corpus');
  assert.deepStrictEqual(G(1274), [0, 100, 500, 800, 1274], 'Belgian Daisy : 1 000 toucherait le maximum, 800 le remplace');
  assert.deepStrictEqual(G(223), [0, 20, 50, 100, 223], 'Standard');
  for (let m = 1; m <= 5000; m++) {
    const g = G(m);
    assert.ok(g[0] === 0 && g[g.length - 1] === m && g.length >= Math.min(m + 1, 4) && g.length <= 7, m + ' : ' + g.join(' '));
    for (let i = 1; i < g.length; i++) assert.ok(Number.isInteger(g[i]) && g[i] > g[i - 1], m + ' : ' + g.join(' '));
  }
  // chaque trait est la ou heatColor met la couleur de son nombre : la legende et la carte disent la meme chose
  const S = Array.from(_r57('HEATMAP_SCALE')).map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  const couleurEn = p => { const x = p * (S.length - 1), i = Math.min(S.length - 2, Math.floor(x)), f = x - i; return 'rgb(' + [0, 1, 2].map(k => Math.round(S[i][k] + (S[i + 1][k] - S[i][k]) * f)).join(',') + ')'; };
  [1, 7, 200, 500, 1000, 1767].forEach(c => assert.strictEqual(ctx.heatColor(c / 1767), couleurEn(ctx._sbPosEchelle(c, 1767)), 'couleur de ' + c));
  await _enFrancais54(async () => {
    const L = ctx._sbLegendeCarte(1767);
    const nbs = [...L.matchAll(/<span class="sb-leg-nb" style="([^"]*)">([^<]*)<\/span>/g)];
    assert.deepStrictEqual(nbs.map(m => m[2]), ['0', '200', '500', ctx._dimNb(1000), ctx._dimNb(1767)]);
    assert.strictEqual((L.match(/class="sb-leg-trait"/g) || []).length, 5);
    assert.ok(nbs[0][1].startsWith('left:0.00%'), 'le 0 a gauche');
    [200, 500, 1000].forEach((c, i) => assert.ok(nbs[i + 1][1].startsWith('left:' + (Math.pow(c / 1767, 0.6) * 100).toFixed(2) + '%;transform:translateX(-50%)'), 'place de ' + c));
    assert.ok(nbs[4][1].startsWith('right:0'), 'le maximum a droite');
    assert.ok(L.indexOf('linear-gradient(90deg,#0d0d14 0%,#1b1b2f 0.00%,#3b5bb5 14.29%,') > 0 && L.indexOf('#ffffff 100.00%)') > 0, 'le degrade : les couleurs de heatColor, aux memes places');
    assert.ok(L.indexOf('billes tombées de la case') > 0 && L.indexOf('aria-label="Échelle des couleurs : de 0 à ' + ctx._dimNb(1767) + ' billes tombées d’une même case"') > 0);
    // la carte du corpus : les nombres de l'onglet montre
    const v = (await _charger57(), ctx._sbAgreger());
    await _dom54(async () => {
      const h = ctx._sbHtmlBilles(v), max = Math.max(...v.cartes[_r57('_sbOngletCarte')]);
      const vus = [...h.slice(h.indexOf('id="sb-carte-carte"')).matchAll(/<span class="sb-leg-nb"[^>]*>([^<]*)<\/span>/g)].map(m => m[1]);
      assert.deepStrictEqual(vus, G(max).map(c => ctx._dimNb(c)));
    });
    // et la carte « Où tombent tes billes » de Mes statistiques
    const carte = new Array(61).fill(0); carte[56] = 3; carte[50] = 1; carte[4] = 2;
    const p = ctx._sbHtmlPerso({ carteSubies: carte, premiere: { perdue: { n: 0, g: 0 }, faite: { n: 0, g: 0 } }, sortes: [0, 0, 0, 0, 0, 0, 0, 0], byPhase: { ouverture: 0, milieu: 0, finale: 0 }, parPartie: 0 });
    assert.deepStrictEqual([...p.matchAll(/<span class="sb-leg-nb"[^>]*>([^<]*)<\/span>/g)].map(m => m[1]), ['0', '1', '2', '3']);
  });
  const avantL = ctx.localStorage.getItem('abalone_lang');
  ctx.localStorage.setItem('abalone_lang', 'EN');
  try {
    const L = ctx._sbLegendeCarte(3);
    assert.ok(L.indexOf('marbles pushed off from the spot') > 0 && L.indexOf('aria-label="Color scale: from 0 to 3 marbles pushed off from one spot"') > 0);
    assert.doesNotMatch(L, /bille|case|Échelle/);
  } finally { if (avantL === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avantL); }
});

// ═══════════════════════════════════════════
// 60. v2.66 : la page Architecture, a jour (elle datait de la v2.39), en francais et en anglais
// ═══════════════════════════════════════════
const _r60 = code => require('vm').runInContext(code, ctx);

test('v2.66 Architecture : chaque chiffre écrit à la main est celui des données embarquées (sinon : mettre à jour ARCHI_CHIFFRES et docs-*/Architecture.*.md)', async () => {
  assert.ok(await ctx.ensureGameBanks()); assert.ok(await ctx.ensureEmpreintesHistoriques());
  assert.strictEqual(await _r60('ensureEmpreintesComplement()'), true);
  const A = JSON.parse(JSON.stringify(_r60('ARCHI_CHIFFRES'))), B = ctx._sbBanques();
  assert.deepStrictEqual([A.migs, A.ao, A.ps, A.ref], Array.from(B, b => b.length), 'parties de chaque source');
  assert.strictEqual(A.empreintes, _r60('EMPREINTES_HISTORIQUES.length + EMPREINTES_COMPLEMENT.n'), 'positions mesurees');
  assert.strictEqual(A.dispositionsLivre, _r60('Object.keys(OPENING_TREES).length'), 'dispositions du livre');
  assert.strictEqual(A.puzzles, _r60('PUZZLES.length'), 'problemes');
  assert.strictEqual(A.historique, _r60('HIST_MAX'), 'historique local');
  assert.strictEqual(A.dispositions, _r60('Object.keys(LAYOUTS).length'), 'v2.96 : positions de depart');
  assert.strictEqual(A.traces, _r60('PARTIES_TRACES.length'), 'v2.96 : parties citees sans leurs coups');
  const R = require('fs').readFileSync(require('path').join(__dirname, '..', 'tablebase', 'RESULTS.md'), 'utf8');
  assert.ok(R.indexOf(A.positions4v2.toLocaleString('fr-FR').replace(/\s/g, ' ') + ' positions légales') >= 0, 'positions 4 contre 2');
  assert.ok(R.indexOf('**' + A.demiCoups4v2 + ' demi-coups au plus**') >= 0, 'demi-coups 4 contre 2');
  // les documents du depot disent les memes chiffres
  const lire = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  const total = A.migs + A.ao + A.ps + A.ref, fr = lire('docs-fr/Architecture.fr.md'), en = lire('docs-en/Architecture.en.md');
  const nFr = x => x.toLocaleString('fr-FR').replace(/\s/g, ' '), nEn = x => x.toLocaleString('en-US');
  [A.migs, A.ao, A.ps, A.ref, total, A.empreintes, A.positions4v2].forEach(x => {
    assert.ok(fr.indexOf(nFr(x)) >= 0, 'docs-fr : ' + nFr(x));
    assert.ok(en.indexOf(nEn(x)) >= 0, 'docs-en : ' + nEn(x));
  });
});

test('v2.66 Architecture : les questions de l’IA dans l’ordre de aiMove(), la page en français et en anglais, ses liens vers des fichiers qui existent', async () => {
  // l'ordre des questions de la carte 1 est celui du code : table 4 contre 2, livre, parties reelles, livre statique, niveau 1, recherche
  const src = ctx.aiMove.toString();
  const reperes = ['_tb42Applicable()', '_bookNode && _bookNode.k', 'boardSnapshots.length < 20', 'boardSnapshots.length < 16', "_niveauIA() === 1", 'requestAIMovePooled'];
  const places = reperes.map(r => src.indexOf(r));
  places.forEach((p, i) => assert.ok(p > 0, 'aiMove : ' + reperes[i]));
  for (let i = 1; i < places.length; i++) assert.ok(places[i] > places[i - 1], 'ordre : ' + reperes[i - 1] + ' puis ' + reperes[i]);
  const existe = f => require('fs').existsSync(require('path').join(__dirname, '..', f));
  await _enFrancais54(() => _dom54(async els => {
    ctx.renderArchiPage();
    const h = els['archi-diagrams'].innerHTML;
    ['Comment l’IA choisit son coup', 'D’où viennent les données', 'Les modes de jeu et les échanges', 'Les tables de finale'].forEach(t => assert.ok(h.indexOf('<h3 class="archi-titre">' + t + '</h3>') >= 0, t));
    assert.strictEqual((h.match(/class="archi-num"/g) || []).length, 5, 'cinq questions');
    assert.ok(h.indexOf('Partie de Découverte arrivée à 4 billes contre 2') > 0 && h.indexOf('table de finale 4 contre 2') > 0);
    assert.ok(h.indexOf('Corpus : <b class="archi-chiffre">' + ctx._dimNb(4606) + '</b> parties réelles') > 0);
    assert.ok(h.indexOf('PlayStrategy') > 0 && h.indexOf('en lecture seule') > 0, 'le serveur exterieur, dit');
    const liens = [...h.matchAll(/href="https:\/\/github\.com\/ocj94\/Abalassembly\/blob\/main\/([^"]+)"/g)].map(m => m[1]);
    assert.deepStrictEqual(liens, ['docs-fr/Architecture.fr.md']);
    liens.forEach(f => assert.ok(existe(f), f));
    assert.doesNotMatch(h, /NaN|undefined|docs\/Architecture/);
  }));
  const avantL = ctx.localStorage.getItem('abalone_lang');
  ctx.localStorage.setItem('abalone_lang', 'EN');
  try {
    await _dom54(async els => {
      ctx.renderArchiPage();
      const h = els['archi-diagrams'].innerHTML;
      ['How the AI picks its move', 'Where the data comes from', 'Game modes and exchanges', 'Endgame tables'].forEach(t => assert.ok(h.indexOf('<h3 class="archi-titre">' + t + '</h3>') >= 0, t));
      assert.ok(h.indexOf('Corpus: <b class="archi-chiffre">' + ctx._dimNb(4606) + '</b> real games') > 0);
      const liens = [...h.matchAll(/href="https:\/\/github\.com\/ocj94\/Abalassembly\/blob\/main\/([^"]+)"/g)].map(m => m[1]);
      assert.deepStrictEqual(liens, ['docs-en/Architecture.en.md']);
      liens.forEach(f => assert.ok(existe(f), f));
      const lu = h.replace(/<code>[^<]*<\/code>/g, ' ').replace(/<[^>]*>/g, ' ');   // les liens ?partie= gardent leur nom
      assert.doesNotMatch(lu, /\b(partie|parties|billes|coup|données|nulles|Sinon|niveau|oui|non)\b/, 'francais oublie');
    });
  } finally { if (avantL === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avantL); }
  // redessinee au changement de langue ; l'en-tete statique a sa traduction
  const site = _SRC();
  assert.ok(site.indexOf("const pa = document.getElementById('page-archi'); if (pa && pa.classList.contains('active') && typeof renderArchiPage === 'function') renderArchiPage();") > 0);
  assert.strictEqual(_r60("I18N_EN[\"Comment c'est construit\"]"), 'How it’s built');
  assert.strictEqual(site.indexOf('docs/Architecture.md'), -1, 'plus de lien vers un fichier qui n’existe pas');
});

// ═══════════════════════════════════════════
// 61. v2.68 : une partie importee affiche son resultat (Victoire / Defaite) et sa vraie date, sans heure inventee
// ═══════════════════════════════════════════
test('v2.68 historique : une partie importée où l’on sait ton camp affiche Victoire ou Défaite, et le filtre suit', () => {
  const T = '# 2026-10-22 · Belgian Daisy · Blanc gagne (6 éjections) · KAI vs ocj94\n1.a1b2 i5h5 2.a2b3 i6h6';
  const [r] = ctx._parseBulkHistoryText(T, 'ocj94');
  assert.ok(r.ok && r.entry.humanColor === 'white' && r.entry.winner === 'white');
  const badge = e => ctx._historyResultBadge(e).replace(/<[^>]*>/g, '');
  assert.strictEqual(badge(r.entry), 'Victoire');
  assert.strictEqual(badge(Object.assign({}, r.entry, { humanColor: 'black' })), 'Défaite');
  assert.strictEqual(badge(Object.assign({}, r.entry, { spectateur: true, humanColor: null })), '—', 'partie consultee : pas la tienne');
  const [n] = ctx._parseBulkHistoryText(T.replace('Blanc gagne (6 éjections)', 'Nulle'), 'ocj94');
  assert.strictEqual(badge(n.entry), 'Nulle');
  const [inconnu] = ctx._parseBulkHistoryText(T.replace(' · Blanc gagne (6 éjections)', ' · ?'), 'ocj94');
  assert.strictEqual(badge(inconnu.entry), '—', 'resultat inconnu : rien d’invente');
  // contre l'IA et a deux sur le meme ecran : comme avant
  assert.strictEqual(badge({ mode: 'ai', winner: 'black', humanColor: 'black' }), 'Victoire');
  assert.strictEqual(badge({ mode: 'ai', winner: null, humanColor: 'black' }), 'Nulle');
  assert.strictEqual(badge({ mode: 'local', winner: 'black', humanColor: 'black' }), '—');
  // le filtre Victoire / Defaite de la page Historique
  const avant = ctx.localStorage.getItem(ctx.GAME_HISTORY_KEY);
  try {
    ctx.localStorage.setItem(ctx.GAME_HISTORY_KEY, JSON.stringify([r.entry, Object.assign({}, r.entry, { id: 'x2', winner: 'black' }), { id: 'x3', mode: 'local', winner: null, code: 'c' }]));
    const ids = res => Array.from(ctx.filterGameHistory({ result: res }), e => e.id);
    assert.deepStrictEqual(ids('victoire'), [r.entry.id]);
    assert.deepStrictEqual(ids('defaite'), ['x2']);
    assert.deepStrictEqual(ids('nulle'), ['x3'], 'une partie a deux sans vainqueur reste une nulle, comme avant');
  } finally { if (avant === null) ctx.localStorage.removeItem(ctx.GAME_HISTORY_KEY); else ctx.localStorage.setItem(ctx.GAME_HISTORY_KEY, avant); }
});

test('v2.68 historique : la date d’une partie importée est celle de l’en-tête, heure comprise si elle y est, jamais « 02:00 » inventé', async () => {
  const T = h => '# ' + h + ' · Belgian Daisy · Blanc gagne (6 éjections) · KAI vs ocj94\n1.a1b2 i5h5 2.a2b3 i6h6';
  const [sans] = ctx._parseBulkHistoryText(T('2026-10-22'), 'ocj94'), [avec] = ctx._parseBulkHistoryText(T('2026-10-22 06:41'), 'ocj94');
  assert.strictEqual(sans.entry.heureInconnue, true); assert.strictEqual(avec.entry.heureInconnue, false);
  assert.strictEqual(new Date(avec.entry.date).getTime(), new Date(2026, 9, 22, 6, 41).getTime(), 'heure locale de l’en-tete');
  assert.strictEqual(ctx._historyDateLabel(sans.entry.date, sans.entry), '22/10/26', 'la date seule');
  const lab = ctx._historyDateLabel(avec.entry.date, avec.entry);
  assert.ok(lab.indexOf('22/10/26') === 0 && lab.indexOf('06:41') > 0, lab);
  // une partie importee avant la v2.68 (minuit UTC) : la date seule, son jour d'origine
  assert.strictEqual(ctx._historyDateLabel('2026-10-22T00:00:00.000Z', { mode: 'import', date: '2026-10-22T00:00:00.000Z' }), '22/10/26');
  // l'export ecrit la date locale, avec l'heure quand on la connait : un nouvel import la retrouve
  assert.strictEqual(ctx._histDateTexte(avec.entry), '2026-10-22 06:41');
  assert.strictEqual(ctx._histDateTexte(sans.entry), '2026-10-22');
  assert.strictEqual(ctx._histDateTexte({ mode: 'import', date: '2026-10-22T00:00:00.000Z' }), '2026-10-22');
  // reimporter la meme partie, cette fois avec l'heure : l'heure est reprise, pas de doublon
  const avant = ctx.localStorage.getItem(ctx.GAME_HISTORY_KEY), pseudo = ctx.localStorage.getItem('abaGcMyName');
  try {
    ctx.localStorage.setItem(ctx.GAME_HISTORY_KEY, JSON.stringify([Object.assign({}, sans.entry, { heureInconnue: undefined, date: '2026-10-22T00:00:00.000Z' })]));
    await _dom54(async els => {
      ctx.document.getElementById('bulk-history-text').value = T('2026-10-22 06:41'); ctx.document.getElementById('bulk-history-pseudo').value = 'ocj94';
      ctx._doBulkHistoryImport();
      assert.match(els['bulk-history-status'].textContent, /1 déjà présente.*heure ajoutée à 1 partie déjà présente/);
    });
    const h = JSON.parse(ctx.localStorage.getItem(ctx.GAME_HISTORY_KEY));
    assert.strictEqual(h.length, 1);
    assert.strictEqual(h[0].heureInconnue, false);
    assert.strictEqual(new Date(h[0].date).getTime(), new Date(2026, 9, 22, 6, 41).getTime());
  } finally {
    if (avant === null) ctx.localStorage.removeItem(ctx.GAME_HISTORY_KEY); else ctx.localStorage.setItem(ctx.GAME_HISTORY_KEY, avant);
    if (pseudo === null) ctx.localStorage.removeItem('abaGcMyName'); else ctx.localStorage.setItem('abaGcMyName', pseudo);
  }
});

// ═══════════════════════════════════════════
// 62. v2.69 : synchroniser mes appareils -- la fusion, simulee sur plusieurs « appareils » (des stocks separes)
// ═══════════════════════════════════════════
const _app62 = (id, donnees) => {        // un appareil : son propre stockage
  const m = new Map(), ls = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
  ls.setItem('abaSyncAppareil', id);
  Object.keys(donnees || {}).forEach(k => ls.setItem(k, typeof donnees[k] === 'string' ? donnees[k] : JSON.stringify(donnees[k])));
  const st = ctx._syncStock(ls);
  return { ls, st, lire: k => { const t = ls.getItem(k); try { return JSON.parse(t); } catch (e) { return t; } } };
};
// une synchro « en direct » : l'hote fusionne avec le paquet de l'invite, les deux appliquent la meme fusion
const _sync62 = (hote, invite) => {
  const pH = JSON.parse(JSON.stringify(ctx._syncPaquet(hote.st))), pI = JSON.parse(JSON.stringify(ctx._syncPaquet(invite.st)));
  const f = JSON.parse(JSON.stringify(ctx._syncFusionner(pH, pI)));
  ctx._syncAppliquer(invite.st, f, pH.appareil); ctx._syncAppliquer(hote.st, f, pI.appareil);
  return f;
};
const _partie62 = (code, extra) => Object.assign({ id: 'id-' + code, code, date: '2026-10-1' + code.length + 'T10:00:00.000Z', mode: 'ai', variant: 'belgian', humanColor: 'black', winner: 'black', moveCount: 40 }, extra || {});
const _prog62 = o => Object.assign({ xp: 0, gamesPlayed: 0, gamesWon: 0, heatmaps: {}, badges: {}, history: [], eloHistory: [], elo: 1000, streak: 0, bestStreak: 0, lastActive: null }, o);

test('v2.69 synchro : deux appareils fusionnent sans rien écraser ni compter deux fois ; refaire la synchro ne change rien', () => {
  const A = _app62('app-A', {
    abaGameHistory: [_partie62('A1')], abaPuzzleSolved: '4', abaBadges: ['premier'], abaGcMyName: 'ocj94', abalone_sound: '1', abaLabState: '{"x":1}',
    abalone_progress: _prog62({ xp: 100, gamesPlayed: 5, gamesWon: 3, heatmaps: { me_black: { '4,4': 3 } }, lastActive: '2026-10-20', elo: 1050, badges: { b1: '2026-10-01' }, streak: 1, bestStreak: 2, kidsMode: false })
  });
  const B = _app62('app-B', {
    abaGameHistory: [_partie62('B1x')], abaPuzzleSolved: '1', abaBadges: ['second'], abalone_sound: '0', abaLabState: '{"y":2}',
    abalone_progress: _prog62({ xp: 40, gamesPlayed: 2, gamesWon: 1, heatmaps: { me_black: { '4,4': 1, '3,3': 2 } }, lastActive: '2026-10-21', elo: 990, badges: { b1: '2026-09-15', b2: '2026-10-05' }, streak: 3, bestStreak: 3, kidsMode: true })
  });
  const f = _sync62(A, B);
  assert.strictEqual(f.copie, false, 'pas de partie commune : ce ne sont pas des copies');
  for (const X of [A, B]) {
    const p = X.lire('abalone_progress');
    assert.strictEqual(p.xp, 140); assert.strictEqual(p.gamesPlayed, 7); assert.strictEqual(p.gamesWon, 4);
    assert.deepStrictEqual(p.heatmaps, { me_black: { '4,4': 4, '3,3': 2 } });
    assert.strictEqual(p.level, ctx.levelFromXp(140), 'niveau tire de l’XP');
    assert.strictEqual(p.elo, 990, 'ELO du cote le plus recemment actif'); assert.strictEqual(p.streak, 3); assert.strictEqual(p.bestStreak, 3);
    assert.deepStrictEqual(p.badges, { b1: '2026-09-15', b2: '2026-10-05' }, 'badges : l’union, obtenus le plus tot');
    assert.deepStrictEqual(X.lire('abaGameHistory').map(e => e.code).sort(), ['A1', 'B1x']);
    assert.strictEqual(X.lire('abaPuzzleSolved'), 5);
    assert.deepStrictEqual(X.lire('abaBadges').sort(), ['premier', 'second']);
    assert.strictEqual(X.lire('abaGcMyName'), 'ocj94');
  }
  // ce qui est propre a chaque appareil n'a pas bouge
  assert.strictEqual(A.lire('abalone_progress').kidsMode, false); assert.strictEqual(B.lire('abalone_progress').kidsMode, true);
  assert.strictEqual(A.ls.getItem('abalone_sound'), '1'); assert.strictEqual(B.ls.getItem('abalone_sound'), '0');
  assert.strictEqual(A.ls.getItem('abaLabState'), '{"x":1}'); assert.strictEqual(B.ls.getItem('abaLabState'), '{"y":2}');
  assert.strictEqual(A.ls.getItem('abaSyncAppareil'), 'app-A'); assert.strictEqual(B.ls.getItem('abaSyncAppareil'), 'app-B');
  // refaire la synchro : rien ne change
  const avant = [A.ls.getItem('abalone_progress'), B.ls.getItem('abalone_progress')];
  _sync62(B, A);
  assert.strictEqual(A.lire('abalone_progress').xp, 140); assert.strictEqual(B.lire('abalone_progress').xp, 140);
  assert.deepStrictEqual(A.lire('abalone_progress').heatmaps, JSON.parse(avant[0]).heatmaps);
  // on joue des deux cotes, puis synchro : tout s'additionne, juste
  const jouer = (X, xp, cell) => { const p = X.lire('abalone_progress'); p.xp += xp; p.gamesPlayed += 1; p.heatmaps.me_black[cell] = (p.heatmaps.me_black[cell] || 0) + 1; X.ls.setItem('abalone_progress', JSON.stringify(p)); };
  jouer(A, 30, '5,5'); jouer(B, 20, '4,4');
  _sync62(A, B);
  for (const X of [A, B]) {
    const p = X.lire('abalone_progress');
    assert.strictEqual(p.xp, 190); assert.strictEqual(p.gamesPlayed, 9);
    assert.deepStrictEqual(p.heatmaps.me_black, { '4,4': 5, '3,3': 2, '5,5': 1 });
  }
});

test('v2.69 synchro : trois appareils synchronisés deux à deux tombent juste ; une copie de l’ancien export n’est pas comptée deux fois', () => {
  const xp = X => X.lire('abalone_progress').xp;
  const A = _app62('app-A', { abalone_progress: _prog62({ xp: 100, lastActive: '2026-10-20' }), abaGameHistory: [_partie62('A1')] });
  const B = _app62('app-B', { abalone_progress: _prog62({ xp: 50, lastActive: '2026-10-20' }), abaGameHistory: [_partie62('B1')] });
  const C = _app62('app-C', { abalone_progress: _prog62({ xp: 7, lastActive: '2026-10-20' }), abaGameHistory: [_partie62('C1')] });
  _sync62(A, B);                 // 150
  _sync62(C, A);                 // 157 (A connait A et B ; C ne connait personne, mais A oui : on additionne)
  assert.strictEqual(xp(A), 157); assert.strictEqual(xp(C), 157);
  _sync62(B, C);                 // B avait 150 : il rattrape, rien de compte deux fois
  assert.strictEqual(xp(B), 157); assert.strictEqual(xp(C), 157);
  const p = B.lire('abalone_progress'); p.xp += 3; B.ls.setItem('abalone_progress', JSON.stringify(p));
  _sync62(A, B); _sync62(C, B);
  [A, B, C].forEach(X => assert.strictEqual(xp(X), 160));
  // D : une copie de A faite avec l'ancien export JSON (memes parties jouees, aucune synchro), plus 2 XP joues ensuite
  const E = _app62('app-E', { abalone_progress: _prog62({ xp: 300, lastActive: '2026-10-20' }), abaGameHistory: [_partie62('E1'), _partie62('E2')] });
  const D = _app62('app-D', { abalone_progress: _prog62({ xp: 302, lastActive: '2026-10-21' }), abaGameHistory: [_partie62('E1'), _partie62('E2'), _partie62('D1')] });
  const f = _sync62(E, D);
  assert.strictEqual(f.copie, true);
  assert.strictEqual(xp(E), 302, 'le plus grand des deux, pas 602'); assert.strictEqual(xp(D), 302);
  const q = E.lire('abalone_progress'); q.xp += 10; E.ls.setItem('abalone_progress', JSON.stringify(q));
  _sync62(D, E);
  assert.strictEqual(xp(D), 312, 'ensuite, tout s’additionne normalement'); assert.strictEqual(xp(E), 312);
});

test('v2.69 synchro : suppressions, défis, carnet, défis de la semaine, fichier et export JSON', async () => {
  // une partie supprimee sur un appareil l'est aussi sur l'autre ; reimportee, elle revient
  // G1 et G2 : la meme partie KAAH importee des deux cotes (des parties importees ne font pas des deux appareils des copies)
  const G = c => _partie62(c, { mode: 'import' });
  const A = _app62('app-A', { abaGameHistory: [G('G1'), G('G2')], abalone_progress: _prog62({ xp: 10, gamesWon: 3, lastActive: '2026-10-20',
    weekly: { week: '2026-W43', id: 'w', startWins: 2, startGames: 0, startPuzzles: 0, claimed: false },
    defis: { 10: { e: 'xv', f: 'v', j: 10, ms: 5000 }, 11: { e: 'x', ms: 100 } } }),
    abaPlateauCarnet: { enfants: [{ nom: 'Alex', acquis: { 2: '2026-10-17' } }] } });
  const B = _app62('app-B', { abaGameHistory: [G('G1'), G('G2')], abalone_progress: _prog62({ xp: 0, gamesWon: 1, lastActive: '2026-10-19',
    defis: { 10: { e: 'v', f: 'v', j: 10, ms: 9000 }, 11: { e: 'xxiv', f: 'v', j: 12, ms: 300 }, 12: { e: 's', f: 's', j: 12, ms: 1 } } }),
    abaPlateauCarnet: { enfants: [{ nom: 'alex', acquis: { 2: '2026-10-18', 9: '2026-10-19' } }, { nom: 'Bob', acquis: {} }] } });
  ctx._syncNoterSuppression(['G2'], A.st);
  A.ls.setItem('abaGameHistory', JSON.stringify([G('G1')]));
  _sync62(A, B);
  for (const X of [A, B]) {
    assert.deepStrictEqual(X.lire('abaGameHistory').map(e => e.code), ['G1'], 'G2 supprimee des deux cotes');
    const p = X.lire('abalone_progress');
    assert.strictEqual(p.gamesWon, 4);
    // defi de la semaine : ce qui vient de l'autre appareil ne compte pas pour la semaine en cours
    assert.strictEqual(p.gamesWon - p.weekly.startWins, 1);
    assert.strictEqual(p.defis[10].e, 'xv', 'trouve des deux cotes le meme jour : la fiche d’ici');
    assert.strictEqual(p.defis[10].ms, 9000);
    assert.strictEqual(p.defis[11].f, 'v', 'le plus avance : trouve');
    assert.ok(p.defis[12]);
    const c = X.lire('abaPlateauCarnet');
    assert.deepStrictEqual(c.enfants.map(e => e.nom), ['Alex', 'Bob']);
    assert.deepStrictEqual(c.enfants[0].acquis, { 2: '2026-10-17', 9: '2026-10-19' }, 'acquis : l’union, au plus tot');
  }
  // reimporter G2 volontairement la fait revenir (plus « supprimee »)
  ctx._syncOublierSuppression('G2', A.st);
  A.ls.setItem('abaGameHistory', JSON.stringify([G('G2'), G('G1')]));
  _sync62(A, B);
  assert.deepStrictEqual(B.lire('abaGameHistory').map(e => e.code).sort(), ['G1', 'G2']);
  // par fichier : le fichier de B fusionne sur cet appareil (le vrai localStorage du harnais)
  const sauve = {}; ['abalone_progress', 'abaGameHistory', 'abaSyncAppareil', 'abaSyncCompteurs', 'abaSyncSupprimees', 'abaSyncDerniere'].forEach(k => { sauve[k] = ctx.localStorage.getItem(k); });
  try {
    ['abalone_progress', 'abaGameHistory', 'abaSyncCompteurs', 'abaSyncSupprimees'].forEach(k => ctx.localStorage.removeItem(k));
    ctx.localStorage.setItem('abaSyncAppareil', 'app-ICI');
    ctx.localStorage.setItem('abalone_progress', JSON.stringify(_prog62({ xp: 5, lastActive: '2026-10-22' })));
    ctx.localStorage.setItem('abaGameHistory', JSON.stringify([_partie62('ICI1')]));
    const fichier = JSON.stringify(ctx._syncPaquet(B.st));
    const bilan = JSON.parse(JSON.stringify(ctx.syncFusionnerTexte(fichier)));
    assert.deepStrictEqual(bilan.avant.parties, 1); assert.deepStrictEqual(bilan.apres.parties, 3);
    assert.strictEqual(JSON.parse(ctx.localStorage.getItem('abalone_progress')).xp, 15);
    assert.throws(() => ctx.syncFusionnerTexte(JSON.stringify(ctx._syncPaquet(ctx._syncStock()))), /cet appareil-ci|this device/);
    assert.throws(() => ctx.syncFusionnerTexte('{"format":"autre"}'), /fichier de synchro|sync file/);
    // export JSON (« Exporter mes donnees ») : l'identite de l'appareil n'y est pas, la part de chacun y est
    let blob = null;
    const origBlob = ctx.Blob, origURL = ctx.URL;
    ctx.Blob = function(parts){ blob = parts.join(''); }; ctx.URL = { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} };
    try { await _dom54(async () => { ctx.document.createElement = () => ({ click() {} }); ctx.document.body = { appendChild() {}, removeChild() {} }; await ctx.exportMyData(); }); }
    finally { ctx.Blob = origBlob; ctx.URL = origURL; }
    const ex = JSON.parse(blob);
    assert.strictEqual(ex.appareil, 'app-ICI');
    assert.ok(!('abaSyncAppareil' in ex.data) && !('abaSyncDerniere' in ex.data));
    assert.ok(ex.data.abaSyncCompteurs && ex.data.abaSyncCompteurs['app-ICI'], 'la part de cet appareil');
    // la copie importee ailleurs (remplacement), puis 4 XP joues la-bas, puis synchro : rien de compte deux fois
    const copie = _app62('app-COPIE', ex.data);
    const p = copie.lire('abalone_progress'); p.xp += 4; copie.ls.setItem('abalone_progress', JSON.stringify(p));
    const ici = { ls: ctx.localStorage, st: ctx._syncStock(), lire: k => JSON.parse(ctx.localStorage.getItem(k)) };
    _sync62(ici, copie);
    assert.strictEqual(ici.lire('abalone_progress').xp, 19); assert.strictEqual(copie.lire('abalone_progress').xp, 19);
  } finally {
    Object.keys(sauve).forEach(k => { if (sauve[k] === null) ctx.localStorage.removeItem(k); else ctx.localStorage.setItem(k, sauve[k]); });
  }
});

test('v2.69 synchro : messages découpés et recollés, fenêtre en français et en anglais, adresse #synchroniser', async () => {
  const gros = { t: 'paquet', x: 'é'.repeat(50000) + '\u001f' };
  const morceaux = Array.from(ctx._syncDecouper(gros));
  assert.ok(morceaux.length >= 4);
  const etat = {};
  let fin = null;
  morceaux.forEach((m, i) => { const r = ctx._syncRecoller(etat, m); if (i < morceaux.length - 1) assert.strictEqual(r, null); else fin = r; });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(fin)), gros);
  // la fenetre
  const els = {}, fenetre = { remove() {} };
  const avantGet = ctx.document.getElementById, avantCreate = ctx.document.createElement, avantBody = ctx.document.body;
  let cree = null;
  ctx.document.createElement = () => (cree = { setAttribute() {}, addEventListener() {}, querySelector() { return null; }, innerHTML: '' });
  ctx.document.body = { appendChild() {} };
  ctx.document.getElementById = id => els[id] || null;
  try {
    await _enFrancais54(async () => { ctx.openSyncModal(); });
    assert.match(cree.innerHTML, /🔄 Synchroniser mes appareils/);
    ['Créer un code', 'J’ai reçu un code', '📤 Créer mon fichier de synchro', '📥 Fusionner un fichier de synchro', 'Restent sur chaque appareil'].forEach(t => assert.ok(cree.innerHTML.indexOf(t) > 0, t));
    const avantL = ctx.localStorage.getItem('abalone_lang');
    ctx.localStorage.setItem('abalone_lang', 'EN');
    try { ctx.openSyncModal(); } finally { if (avantL === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avantL); }
    assert.match(cree.innerHTML, /🔄 Sync my devices/);
    assert.doesNotMatch(cree.innerHTML.replace(/<[^>]*>/g, ' '), /Synchroniser|appareil|Fusionner|Créer/);
  } finally { ctx.document.getElementById = avantGet; ctx.document.createElement = avantCreate; ctx.document.body = avantBody; }
  // l'adresse, les boutons, l'aide
  assert.deepStrictEqual(Object.keys(_r58('_ADR_OUVREURS')).sort(), ['briefing', 'gymexo', 'import', 'library', 'synchro']);
  const site = _SRC();
  assert.strictEqual((site.match(/data-click="openSyncModal\(\)"/g) || []).length, 2, 'Parametres et Historique');
  assert.ok(site.indexOf('<li><b>🔄 Synchroniser mes appareils</b>') > 0 && site.indexOf('<li><b>🔄 Sync my devices</b>') > 0);
});

// ═══════════════════════════════════════════
// 63. v2.70 : le Labo, six outils -- vraies positions, arbitrage, Texel, bancs d'essai, comme les humains, contre toi
// ═══════════════════════════════════════════
const _r63 = code => require('vm').runInContext(code, ctx);
async function _pos63(){ assert.strictEqual(await ctx.ensureLaboPositions(), true, 'positions du corpus lisibles'); }

test('labo v2.70 : les positions du corpus -- a jour, decodees, coups legaux, departs a 0-0', async () => {
  await _pos63(); await ctx.ensureGameBanks();
  const h = _r63('LABO_POS.h');
  assert.strictEqual(h.sig, ctx._sbSignature(), 'positions a jour du corpus (sinon : node tools/labo-positions.js)');
  assert.strictEqual(ctx._lpN(), h.n);
  assert.ok(h.bilan.calmes > 20000 && h.bilan.departs > 3000 && h.bilan.resultatConnu > 15000, JSON.stringify(h.bilan));
  const ok = _r63(`(function(){ const sv=board; let legaux=0, vus=0, departs=0, d28=0, belges=0;
    for(let i=0;i<LABO_POS.n;i+=97){ vus++; board=_lpPlateau(i); const c=_lpCoup(i);
      if(getAllMovesForColor(_lpTrait(i)).some(m=>_lpCoderCoup(m)===(c.a|(c.b<<6)|(c.d<<12)))) legaux++;
      if(_lpEstDepart(i)){ departs++; if(Object.keys(board).length===28 && _lpCb(i)===0 && _lpCw(i)===0) d28++; if(_lpDispo(i)==='belgian') belges++; }
      // une position calme : le camp au trait ne peut ejecter aucune bille
      else if(getAllMovesForColor(_lpTrait(i)).some(m=>m.info&&m.info.type==='push'&&m.info.ejection)) return 'pas calme : '+i; }
    board=sv; return {legaux, vus, departs, d28, belges}; })()`);
  assert.strictEqual(typeof ok, 'object', ok);
  assert.strictEqual(ok.legaux, ok.vus, 'le coup joue est legal dans sa position');
  assert.ok(ok.departs > 0 && ok.d28 >= ok.departs * 0.9, 'les departs : 0-0, souvent 14 contre 14');
  assert.ok(_r63('_lpDeparts("belgian").length') > 2000);
  // la meme graine : la meme position (les deux parties d'une paire)
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx._lpDepartPour(42, 'belgian'))), JSON.parse(JSON.stringify(ctx._lpDepartPour(42, 'belgian'))));
  assert.notStrictEqual(ctx._lpDepartPour(42, 'belgian').s, ctx._lpDepartPour(43, 'belgian').s);
});

test('labo v2.70, cote moteur : partie depuis une vraie position, rejeu identique, arbitrage 2', async () => {
  await _pos63();
  const { w, ev } = _filKaah();
  const dep = JSON.parse(JSON.stringify(ctx._lpDepartPour(7, 'belgian')));
  let msg = null; w.postMessage = m => { msg = m; };
  const base = { center: 6, cohesion: 4, edge: 8, mob: 2, iso: 18, dng: 14, chain: 10, fortress: 20 };
  w.self.onmessage({ data: { duelGame: true, wA: base, wB: base, colorA: 'white', seed: 7, msPerMove: 20, maxPlies: 10, drawWin: 300, depart: dep, arbitrage: 2, id: 1 } });
  const coups = msg.moves, r = msg.result;
  assert.strictEqual(coups.length, r.plies, 'aucun coup d ouverture au hasard : seulement les coups joues');
  assert.strictEqual(coups[0].col, dep.t, 'le camp au trait de la vraie position joue le premier');
  const fin = ev('JSON.stringify(Object.keys(board).sort().map(function(k){ return k + board[k]; }))');
  w.self.onmessage({ data: { replayGame: true, colorA: 'white', seed: 7, moves: coups, depart: dep, id: 2 } });
  const f0 = msg.frames[0], der = msg.frames[msg.frames.length - 1];
  assert.strictEqual(Object.keys(f0.b).map(k => k + f0.b[k]).sort().join(), Object.keys(ctx._lpPlateauDeChaine(dep.s)).map(k => k + (ctx._lpPlateauDeChaine(dep.s)[k] === 'black' ? 'b' : 'w')).sort().join(), 'le rejeu part de la vraie position');
  assert.strictEqual(JSON.stringify(Object.keys(der.b).sort().map(k => k + (der.b[k] === 'b' ? 'black' : 'white'))), fin, 'et finit au meme endroit');
  // arbitrage 2, a la limite de coups : une bille d'avance ne suffit que si les deux evaluations (billes a part) sont d'accord
  const S = c => '.'.repeat(61).split('').map((x, i) => c[i] || '.').join('');
  const pos = {}; [30, 31, 39].forEach(i => pos[i] = 'b'); [0, 4, 56].forEach(i => pos[i] = 'w');   // Noirs au centre, Blancs dans les coins
  const d1 = { s: S(pos), t: 'black', cb: 1, cw: 0 };
  const r1 = w.playDuelGame(base, base, 'black', 1, 20, 0, 300, 0, 600, { depart: d1, arbitrage: 2 });
  assert.deepStrictEqual([r1.winner, r1.why], ['A', 'adjCap1'], 'une bille d avance ET mieux places : victoire');
  const pos2 = {}; [0, 4, 56].forEach(i => pos2[i] = 'b'); [30, 31, 39].forEach(i => pos2[i] = 'w');
  const r2 = w.playDuelGame(base, base, 'black', 1, 20, 0, 300, 0, 600, { depart: { s: S(pos2), t: 'black', cb: 1, cw: 0 }, arbitrage: 2 });
  assert.deepStrictEqual([r2.winner, r2.why], ['D', 'draw1'], 'une bille d avance mais moins bien places : nulle');
  const r3 = w.playDuelGame(base, base, 'black', 1, 20, 0, 300, 0, 600, { depart: { s: S(pos2), t: 'black', cb: 1, cw: 0 }, arbitrage: 1 });
  assert.deepStrictEqual([r3.winner, r3.why], ['A', 'adjCap'], 'l ancien arbitrage (1) : une bille suffit');
  const r4 = w.playDuelGame(base, base, 'black', 1, 20, 0, 300, 0, 600, { depart: { s: S(pos2), t: 'black', cb: 2, cw: 0 }, arbitrage: 2 });
  assert.deepStrictEqual([r4.winner, r4.why], ['A', 'adjCap'], 'deux billes d avance : victoire');
  // niveau 1 (hasard) et choix de coups
  const c1 = w.choixCoups([dep], base, { mode: 'hasard' }, 3), c2 = w.choixCoups([dep], base, { depth: 1, ms: 200 }, 3);
  assert.ok(c1[0] >= 0 && c2[0] >= 0);
});

test('labo v2.70 : les parties du Labo partent de vraies positions -- la meme pour les deux parties d une paire', async () => {
  await _pos63();
  await _laboBac(async ({ attente, demarrer, repondre, vider }) => {
    ctx.LAB_CFG.depart = 'belgian'; ctx.LAB_CFG.threads = 6;
    ctx.localStorage.removeItem('abaLabState');
    demarrer(); await new Promise(r => setTimeout(r, 0)); vider();
    const E = attente();
    assert.strictEqual(E.length, 6, 'trois mutants, une paire chacun');
    E.forEach(e => { assert.ok(e.m.depart && e.m.depart.s.length === 61, 'chaque partie recoit sa position de depart'); assert.strictEqual(e.m.arbitrage, 2); });
    const parMutant = {}; E.forEach(e => { const k = JSON.stringify(e.m.wA); (parMutant[k] = parMutant[k] || []).push(e); });
    Object.values(parMutant).forEach(([x, y]) => { assert.strictEqual(x.m.depart.s, y.m.depart.s, 'meme paire : meme position'); assert.notStrictEqual(x.m.colorA, y.m.colorA, 'couleurs inversees'); });
    assert.strictEqual(new Set(E.map(e => e.m.depart.s)).size, 1, 'les mutants jouent les memes positions (comparaison plus juste)');
    const a = E[0];
    repondre(a, 'A'); vider();
    const st = ctx.labLoad();
    assert.strictEqual(st.v, 6); assert.strictEqual(st.departMode, 'belgian');
    assert.ok(st.gameLog[0].depart && st.gameLog[0].depart.s === a.m.depart.s, 'le journal garde la position (rejeu)');
    assert.match(JSON.parse(ctx.localStorage.getItem('abaLabDataLog')).pop().depart, /^\d+@\d+$/, 'journal data : la partie du corpus et le demi-coup');
  });
});

test('labo v2.70 : methode Texel -- les termes reconstruisent exactement l evaluation, le reglage reduit l erreur', async () => {
  await _pos63();
  const { w, ev } = _filKaah();
  const I = ctx._lpTexelIndices();
  assert.ok(I.app.length > 10000 && I.ctl.length > 2500);
  assert.ok(I.ctl.every(i => ctx._lpPartie(i) % 5 === 0) && I.app.every(i => ctx._lpPartie(i) % 5 !== 0), 'controle : jamais dans l apprentissage');
  const cles = ['center', 'cohesion', 'edge', 'mob', 'iso', 'dng', 'chain', 'fortress', 'scGain', 'scPerte', 'cases', 'compac', 'sumito', 'menace', 'fourch', 'piege'];
  const L = I.app.filter((x, j) => j % 40 === 0), P = L.map(i => JSON.parse(JSON.stringify(ctx._lpPourFil(i))));
  const T = w.texelTermes(P, cles);
  const poids = { center: 7, cohesion: 3, edge: 9, mob: 1, iso: 20, dng: 11, chain: 8, fortress: 15, scGain: 50, scPerte: 30, cases: 1.5, compac: 12, sumito: 9, menace: 40, fourch: 7, piege: 22 };
  const wv = cles.map(k => poids[k]);
  P.forEach((p, i) => {
    ev('EVAL_W=' + JSON.stringify(poids)); w._duelDepart(p);
    const vrai = w.evaluateBoard(p.t), lin = ctx._txEval(T, i, wv);
    assert.ok(Math.abs(vrai - lin) < 1e-3 * Math.max(1, Math.abs(vrai)), 'position ' + i + ' : ' + vrai + ' / ' + lin);
  });
  // le reglage, sur ce petit echantillon : l'erreur d'apprentissage baisse, les poids restent dans leurs bornes
  const R = L.map(ctx._txResultatPour), w0 = cles.map(k => (k in ctx.LAB_ORIGINE ? ctx.LAB_ORIGINE[k] : 0));
  const s = ctx._txEchelle(T, R, w0);
  const st = { w: w0.slice(), m: new Array(16).fill(0), v: new Array(16).fill(0), t: 0, min: cles.map(k => _r63('SPSA_MIN')[k]), max: cles.map(k => _r63('SPSA_MAX')[k]), pas: cles.map(k => (_r63('SPSA_MAX')[k] - _r63('SPSA_MIN')[k]) / 400) };
  const avant = ctx._txErreur(T, R, w0, s);
  for (let k = 0; k < 150; k++) ctx._txEtape(T, R, s, st);
  assert.ok(ctx._txErreur(T, R, st.w, s) < avant, 'erreur ' + avant + ' -> ' + ctx._txErreur(T, R, st.w, s));
  st.w.forEach((x, k) => assert.ok(x >= st.min[k] && x <= st.max[k]));
  const j = ctx._txJuste(T, R, w0); assert.ok(j > 0.5 && j < 1);
});

test('labo v2.70 : comme les humains -- le coup joue retrouve, le modele le rend plus probable', async () => {
  await _pos63();
  const { w } = _filKaah();
  const cles = ['center', 'cohesion', 'edge', 'mob', 'iso', 'dng', 'chain', 'fortress'];
  const L = []; for (let i = 0; i < ctx._lpN() && L.length < 120; i += 61) if (!ctx._lpEstDepart(i)) L.push(i);
  const D0 = w.coupsTermes(L.map(i => JSON.parse(JSON.stringify(ctx._lpPourFil(i)))), L.map(i => { const c = ctx._lpCoup(i); return c.a | (c.b << 6) | (c.d << 12); }), cles);
  const D = { nb: Array.from(D0.nb), joue: Array.from(D0.joue), f: D0.f, m: D0.m };
  assert.ok(D.joue.every(j => j >= 0), 'le coup joue est toujours parmi les coups legaux');
  const w0 = cles.map(k => ctx.LAB_ORIGINE[k]);
  const avant = ctx._huMesures(D, w0, ctx._huBetaDepart(D, w0));
  const R = await ctx._huAjuster(D, cles, w0);
  const apres = ctx._huMesures(D, R.w, R.beta);
  assert.ok(apres.nll < avant.nll, 'vraisemblance ' + avant.nll + ' -> ' + apres.nll);
  assert.strictEqual(R.beta, R.beta0, 'beta fixe (sinon beta et poids derivent ensemble)');
  assert.ok(R.lambda > 0.2, 'peu de positions : rappel plus fort vers le champion');
});

test('labo v2.70 : contre toi -- tes coups dans ton historique, et seulement les tiens', async () => {
  await ctx.ensureGameBanks();
  const avant = ctx.localStorage.getItem('abaGameHistory');
  try {
    const code = _r63(`(function(){ const B=_sbBanques(), g=B[0][3], dep=_sbDepart(0,g), J=_sbJetons(0,g); const sv=board; board=Object.assign({},dep.board); let col='black', body='';
      for(let k=0;k<J.length;k++){ const mv=resolveAbaProToken(J[k],col,getAllMovesForColor(col)); if(!mv) break; body+=mv.cells.length+mv.cells.map(c=>coordToABAPRO(c.r,c.c)).join('')+_gcDirIndex(mv.dir); abApplyMove(mv.cells,mv.dir,col,mv.info); col=col==='black'?'white':'black'; }
      board=sv; return 'ABAL1:belgian:Alex|Bob:'+body; })()`);
    ctx.localStorage.setItem('abaGameHistory', JSON.stringify([
      { id: 'a', mode: 'import', humanColor: 'white', variant: 'belgian', code: code },
      { id: 'b', mode: 'import', humanColor: 'white', variant: 'belgian', code: code, spectateur: true },   // consultee : pas a toi
      { id: 'c', mode: 'local', humanColor: 'black', variant: 'belgian', code: code }                      // deux joueurs sur le meme ecran : ni l un ni l autre
    ]));
    const M = ctx._huMesCoups();
    assert.strictEqual(M.parties, 1);
    assert.ok(M.positions.length > 10 && M.positions.every(p => p.t === 'white'), 'seulement les coups des Blancs (toi)');
    const sv = _r63('board');
    M.positions.forEach((p, i) => { _r63('board=_lpPlateauDeChaine(' + JSON.stringify(p.s) + ')'); assert.ok(_r63('getAllMovesForColor("white")').some(m => ctx._lpCoderCoup(m) === M.coups[i])); });
    require('vm').runInContext('board=' + JSON.stringify(sv), ctx);
  } finally { if (avant === null) ctx.localStorage.removeItem('abaGameHistory'); else ctx.localStorage.setItem('abaGameHistory', avant); }
});

test('labo v2.70 : les bancs d essai -- tournoi des styles par paires, niveaux, Elo, un seul a la fois', async () => {
  await _pos63();
  await _laboBac(async ({ attente, repondre, vider, file }) => {
    const sPl = ctx._bancPlanifier; ctx._bancPlanifier = (f, ms) => { file.push(f); return 0; };
    try {
      ctx.LAB_CFG.depart = 'belgian'; ctx.LAB_CFG.threads = 3;
      ctx.localStorage.removeItem('abaLabTournoiStyles');
      ctx.bancLancer('styles', { paires: 1 });
      await new Promise(r => setTimeout(r, 0)); vider();
      assert.strictEqual(ctx._bancActif, 'styles');
      ctx.startLab(); assert.strictEqual(ctx._labRunning, false, 'le Labo attend : un banc tourne');
      const s0 = ctx.bancEtat('styles'), k = s0.plan.noms.length;
      assert.ok(k >= 5 && s0.plan.matchs.length === k * (k - 1) / 2);
      let garde = 0;
      while (ctx._bancActif && garde++ < 200) {
        const e = attente()[0]; if (!e) break;
        assert.ok(e.m.depart && e.m.arbitrage === 2);
        // Agressif gagne tout, contre tout le monde
        const mA = e.m.wA, nomA = s0.plan.matchs.find(m => JSON.stringify(m.a.w) === JSON.stringify(mA));
        repondre(e, JSON.stringify(mA) === JSON.stringify(ctx._labComplet(ctx.AI_WEIGHT_PRESETS.aggressive)) ? 'A' : (JSON.stringify(e.m.wB) === JSON.stringify(ctx._labComplet(ctx.AI_WEIGHT_PRESETS.aggressive)) ? 'B' : 'D'));
        vider();
      }
      const s = ctx.bancEtat('styles');
      assert.ok(s.fini, 'tournoi termine');
      const elo = ctx._bancElo(s.plan.noms, s.plan.matchs, s.res);
      const iA = s.plan.noms.indexOf('Agressif');
      assert.ok(elo.every((e, i) => i === iA || e < elo[iA]), 'Agressif premier : ' + elo);
      assert.strictEqual(elo[0], 0, 'Equilibre a 0');
      // les niveaux : vraie profondeur et vrai temps, niveau 1 au hasard
      const plan = BANCS_construire('niveaux', { jusqua: 4, paires: 2 });
      assert.deepStrictEqual(JSON.parse(JSON.stringify(plan.matchs.map(m => [m.a.cfg, m.b.cfg]))), [[{ depth: 1, ms: 300 }, { mode: 'hasard' }], [{ depth: 2, ms: 600 }, { depth: 1, ms: 300 }], [{ depth: 3, ms: 1200 }, { depth: 2, ms: 600 }]]);
    } finally { ctx._bancPlanifier = sPl; try { ctx.bancPause(); } catch (e) {} ['abaLabTournoiStyles', 'abaBancAuto'].forEach(x => ctx.localStorage.removeItem(x)); }
  });
});
function BANCS_construire(nom, o){ return _r63('BANCS')[nom].construire(o); }

test('labo v2.70 : les ouvertures -- lignes du livre, positions plus loin, le livre peut en tenir compte', async () => {
  await ctx.ensureGameBanks();
  const L = ctx._ouvLignes();
  assert.ok(L.length >= 6, L.length + ' lignes');
  assert.strictEqual(ctx._ouvNom(L[0].chemin), 'a1b2', 'le coup principal de la Marguerite belge, en notation Aba-Pro');
  const P = ctx._ouvPositions(L[0], 6);
  assert.ok(P.length >= 4 && P.every(p => p.s.length === 61 && (p.t === 'black' || p.t === 'white')));
  assert.ok(new Set(P.map(p => p.s + p.t)).size === P.length, 'positions toutes differentes');
  // le taux de victoire d'un coup : humains seuls, puis humains et duels melanges
  const n = { c: 10, wg: 10, w: 5 };
  assert.strictEqual(ctx._ouvTaux(n), 0.5);
  n.lab = { n: 10, pts: 9 };
  assert.strictEqual(ctx._ouvTaux(n), 0.7);
  assert.match(_SRC(), /const wr = \(typeof _ouvTaux === 'function'\) \? _ouvTaux\(n\)/, 'pickBookMove passe par _ouvTaux');
});

test('labo v2.70 : la page -- sept onglets, les styles Humain et Contre moi, en anglais dans la configuration', () => {
  const site = _SRC();
  ['auto', 'texel', 'styles', 'niveaux', 'humains', 'contretoi', 'ouvertures', 'outils'].forEach(o => assert.ok(site.indexOf('data-onglet="' + o + '" data-click="laboOnglet(\'' + o + '\')"') > 0, o));
  ['lab-texel-host', 'lab-styles-host', 'lab-niveaux-host', 'lab-humains-host', 'lab-contretoi-host', 'lab-ouvertures-host', 'page-lab-host', 'test-kaah-host'].forEach(id => assert.strictEqual((site.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1, id));
  assert.ok(/id="setup-style-humain"[^>]*style="display:none"/.test(site) && /id="setup-style-contremoi"[^>]*style="display:none"/.test(site), 'caches tant que le Labo ne les a pas faits');
  ['Humain (Labo)', 'Contre moi (Labo)'].forEach(t => assert.ok(ctx.I18N_EN[t], t));
  assert.strictEqual(_r63('LAB_CFG_DEFAULT').depart, 'belgian'); assert.strictEqual(_r63('LAB_CFG_DEFAULT').arbitrage, 2);
});

// ═══════════════════════════════════════════
// 64. v2.71 : le Labo -- graphiques, reglages, historique du champion, tableau de bord
// ═══════════════════════════════════════════
test('graphiques v2.71 : graduations sans « -0 », courbes qui contiennent leurs marges, textes echappes', () => {
  assert.deepStrictEqual(Array.from(ctx.grGraduations(-0.4, 6, 4)).map(String).indexOf('-0'), -1);
  assert.ok(!Object.is(ctx.grGraduations(-1e-12, 6, 4)[0], -0));
  const svg = ctx.grLignes(400, [{ nom: 'Gain', pts: [[1, 10], [2, 20]], barres: [[1, -50, 70], [2, -30, 90]] }], {});
  const ticks = [...svg.matchAll(/class="gr-axe">(-?[\d\s ,]+)<\/text>/g)].map(m => +m[1].replace(/\s| /g, '').replace(',', '.'));
  assert.ok(Math.min(...ticks) <= -50 && Math.max(...ticks) >= 90, 'l axe couvre les marges : ' + ticks);
  const b = ctx.grBarres([{ lab: '<img src=x onerror=alert(1)>', v: 3 }], {});
  assert.ok(b.indexOf('<img') < 0 && b.indexOf('&lt;img') > 0, 'etiquettes echappees');
  const c = ctx.grCarte(['A', 'B'], ['A', 'B'], (i, j) => i === j ? { v: null, txt: '—' } : { v: i ? 30 : 70, txt: (i ? 30 : 70) + ' %' }, { echelle: 'signe', centre: 50, min: 0, max: 100 });
  assert.match(c, /rgba\(57,135,229/); assert.match(c, /rgba\(230,103,103/);
  assert.match(ctx.grPile([{ nom: 'a', v: 1 }, { nom: 'b', v: 3 }]), /75 %/);
});

test('labo v2.71 : Texel -- filtres de positions, calibration, importance, rappel vers le champion', async () => {
  await _pos63();
  const { w } = _filKaah();
  const I = ctx._lpTexelIndices();
  const fin = I.app.filter(i => ctx._txGarder(i, { dispo: 'belgian', phase: 'fin' }));
  assert.ok(fin.length > 500 && fin.every(i => ctx._lpPly(i) >= 70 && ctx._lpDispo(i) === 'belgian'));
  const cles = ['center', 'cohesion', 'edge', 'mob', 'iso', 'dng', 'chain', 'fortress'];
  const L = I.app.filter((x, j) => j % 30 === 0), T = w.texelTermes(L.map(i => JSON.parse(JSON.stringify(ctx._lpPourFil(i)))), cles);
  const R = L.map(ctx._txResultatPour), w0 = cles.map(k => ctx.LAB_ORIGINE[k]), s = ctx._txEchelle(T, R, w0);
  const B = ctx._txCalibration(T, R, w0, s);
  assert.strictEqual(B.length, 10); assert.strictEqual(B.reduce((a, x) => a + x.n, 0), L.length);
  assert.ok(B.every(x => !x.n || (x.p >= 0 && x.p <= 1 && x.r >= 0 && x.r <= 1)));
  assert.strictEqual(ctx._txImportance(T, w0).length, cles.length);
  const regle = lam => { const st = { w: w0.slice(), w0, lam, m: new Array(8).fill(0), v: new Array(8).fill(0), t: 0, min: cles.map(() => 0), max: cles.map(k => _r63('SPSA_MAX')[k]), pas: cles.map(k => _r63('SPSA_MAX')[k] / 400) };
    for (let k = 0; k < 200; k++) ctx._txEtape(T, R, s, st); return st.w.reduce((a, x, k) => a + Math.abs(x - w0[k]) / st.max[k], 0); };
  assert.ok(regle(5) < regle(0), 'un rappel fort garde les poids plus pres du champion');
});

test('labo v2.71 : reglages des bancs, marges Elo, historique du champion, temps de calcul, tableau de bord', () => _laboBac(({ demarrer, attente, repondre, vider }) => {
  ctx.localStorage.removeItem('abaBancReglages');
  ctx.bancReglageSet('styles', 'ms', 1000); ctx.bancReglageSet('styles', 'plies', 120); ctx.bancReglageSet('styles', 'depart', 'corpus');
  const plan = BANCS_construire('styles', Object.assign(ctx._bancReglagesLus('styles'), { paires: 2 }));
  assert.deepStrictEqual([plan.regime.ms, plan.regime.plies, plan.depart], [1000, 120, 'corpus']);
  ctx.bancReglageSet('niveaux', 'plies', 60);
  const pn = BANCS_construire('niveaux', Object.assign(ctx._bancReglagesLus('niveaux'), { jusqua: 3, paires: 2 }));
  assert.strictEqual(pn.regime.plies, 60); assert.deepStrictEqual(JSON.parse(JSON.stringify(pn.matchs[1].a.cfg)), { depth: 2, ms: 600 }, 'les niveaux gardent leur vrai temps');
  ctx.localStorage.removeItem('abaBancReglages');
  // marges : plus de parties, marges plus etroites
  const noms = ['A', 'B'], m1 = [{ id: 'x', a: { nom: 'A' }, b: { nom: 'B' }, paires: 4 }];
  const res = n => ({ x: { penta: [0, 0, n, 0, 0], half: {}, fait: {} } });
  const marge = n => ctx._bancEloMarges(noms, m1, res(n), [0, 0])[0];
  assert.ok(marge(40) < marge(10) && marge(10) > 0);
  // le champion adopte entre dans l'historique ; la duree des parties est comptee
  ctx.LAB_CFG.threads = 1;
  demarrer();
  let st = ctx.labLoad();
  assert.strictEqual(st.champions.length, 1, 'les poids d origine');
  const e = attente()[0]; e.m.__t0 = 0; repondre(e, 'A'); vider();
  st = ctx.labLoad();
  assert.ok(typeof st.msTotal === 'number');
  assert.ok('ms' in JSON.parse(ctx.localStorage.getItem('abaLabDataLog')).pop());
  st.confirm = { name: 'centre 6→8', w: Object.assign({}, st.champion, { center: 8 }), penta: [0, 0, 0, 0, 0], half: {}, fait: {} };
  ctx._labAdopt(st, st.confirm);
  assert.strictEqual(st.champions.length, 2); assert.strictEqual(st.champions[1].w[0], 8); assert.strictEqual(st.champions[1].nom, 'centre 6→8');
  ctx.labSave(st);
  // le tableau de bord se dessine
  const hote = ctx.document.getElementById('lab-tableau-host');
  ctx.renderLabTableau();
  assert.match(hote.innerHTML, /Parties jouées/); assert.match(hote.innerHTML, /Les poids du champion/); assert.match(hote.innerHTML, /Comment finissent les parties/);
}));

// ═══════════════════════════════════════════
// 65. v2.72 : Statistiques du jeu -- filtres, gagner selon l'avance, premiers coups, ou sont les billes
// ═══════════════════════════════════════════
test('corpus v2.72 : les filtres recalculent les cartes 🔎, jamais Mes statistiques ni la fin de partie', async () => {
  assert.ok(await ctx.ensureStatsParties());
  const D = _r63('STATS_PARTIES');
  const tout = ctx._sbAgreger(), migs = ctx._sbAgreger({ source: '0', dispo: 'tout', longueur: 'tout' });
  let attendu = 0; for (let k = 0; k < D.nb[0]; k++) if (D.p[k][2]) attendu++;
  assert.strictEqual(migs.nComplets, attendu, 'seulement les parties MIGS completes');
  assert.ok(tout.nComplets > migs.nComplets);
  const courtes = ctx._sbAgreger({ source: 'tout', dispo: 'belgian', longueur: 'courte' });
  assert.ok(courtes.nComplets > 0 && courtes.nComplets < tout.nComplets);
  assert.strictEqual(ctx._sbAgreger(), tout, 'le resultat sans filtre reste en cache, a part');
  // un filtre actif sur la page ne change pas ce que lisent Mes statistiques
  const avant = JSON.stringify(ctx._sbTauxRemontee(3, 1));
  _r63("_corpusFiltre = { source: '0', dispo: 'tout', longueur: 'courte' }");
  try { assert.strictEqual(JSON.stringify(ctx._sbTauxRemontee(3, 1)), avant); assert.ok(ctx._cfActif()); }
  finally { _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout' }"); }
  assert.strictEqual(ctx._cfActif(), null);
  assert.strictEqual(ctx._cfSourceDe(D.nb[0], D), 1, 'la premiere partie AbalOnline');
});

test('corpus v2.72 : gagner selon l avance -- une bille au 60e demi-coup gagne environ 2 fois sur 3', async () => {
  assert.ok(await ctx.ensureStatsParties());
  const T = ctx._cfAvance(ctx._cfParties());
  const c = T[1][60], c3 = T[3][60];
  assert.ok(c.n > 300, c.n + ' parties');
  assert.ok(c.g / c.n > 0.58 && c.g / c.n < 0.75, 'une bille : ' + (c.g / c.n));
  assert.ok(c3.g / c3.n > c.g / c.n, 'trois billes : plus sur');
});

test('corpus v2.72 : ou sont les billes -- 28 billes par position au depart, poussees dans l axe et vers une bille adverse', async () => {
  await _pos63(); assert.ok(await ctx.ensureStatsParties());
  _r63("_cfOccMoment = 'debut'");
  const O = ctx._cfOccupation();
  assert.ok(O.n > 1000 && O.np > 100, O.n + ' positions, ' + O.np + ' poussees');
  const moy = (O.occ.black.reduce((a, b) => a + b, 0) + O.occ.white.reduce((a, b) => a + b, 0)) / O.n;
  assert.ok(moy > 24 && moy <= 28, 'billes par position au debut : ' + moy);
  _r63("_cfOccMoment = 'milieu'");
  // la page : les cartes se dessinent
  const els = {}, sG = ctx.document.getElementById;
  ctx.document.getElementById = id => (els[id] = els[id] || { innerHTML: '', clientWidth: 600, isConnected: true });
  try {
    ctx._cfRendreTout();
    assert.match(els['corpus-filtres'].innerHTML, /corpusFiltrer\('source'/);
    assert.match(els['corpus-avance'].innerHTML, /Gagner selon l’avance/);
    assert.match(els['corpus-ouvertures'].innerHTML, /Longueur des parties/);
    assert.match(els['corpus-occupation'].innerHTML, /D’où partent les poussées/);
  } finally { ctx.document.getElementById = sG; }
});

// ═══════════════════════════════════════════
// 66. v2.73 : Mes statistiques -- filtres qui filtrent, partie par partie, moi contre le corpus, export
// ═══════════════════════════════════════════
function _histo66(){
  return _r63(`(function(){ const B=_sbBanques(), L=[];
    for (let i=0;i<6;i++){ const g=B[0][i*11], dep=_sbDepart(0,g), J=_sbJetons(0,g); const sv=board; board=Object.assign({},dep.board); let col='black', body='', cb=0, cw=0;
      for(let k=0;k<J.length;k++){ const mv=resolveAbaProToken(J[k],col,getAllMovesForColor(col)); if(!mv) break; body+=mv.cells.length+mv.cells.map(c=>coordToABAPRO(c.r,c.c)).join('')+_gcDirIndex(mv.dir); if(abApplyMove(mv.cells,mv.dir,col,mv.info).ejected){ if(col==='black') cb++; else cw++; } col=col==='black'?'white':'black'; }
      board=sv;
      L.push({ id:'t'+i, date:new Date(Date.now()-i*20*86400000).toISOString(), variant:'belgian', mode:i%2?'ai':'import', humanColor:'black', winner:cb>cw?'black':(cw>cb?'white':null), moveCount:J.length, aiDiff:i%2?'3':null, aiStyle:i%2?'auto':null, blackName:'Alex', whiteName:i%2?'':'Bob', code:'ABAL1:belgian:Alex|Bob:'+body }); }
    return L; })()`);
}
test('mes statistiques v2.73 : la periode et le type filtrent vraiment, seulement pendant le rendu de la page', async () => {
  await ctx.ensureGameBanks();
  const avant = ctx.localStorage.getItem('abaGameHistory'), avantF = ctx.localStorage.getItem('abaMsFiltre');
  try {
    ctx.localStorage.setItem('abaGameHistory', JSON.stringify(_histo66()));
    _r63("_msFiltre = { periode: 30, type: 'tout' }");
    assert.strictEqual(ctx.getMesParties().length, 6, 'hors de la page : toutes les parties (historique, Labo, synchro…)');
    _r63('_msFiltreApplique = true');
    try { assert.strictEqual(ctx.getMesParties().length, 2, '30 derniers jours : 2 parties (0 et 20 jours)'); } finally { _r63('_msFiltreApplique = false'); }
    _r63("_msFiltre = { periode: 0, type: 'ai' }");
    assert.strictEqual(ctx._msParties().length, 3);
    assert.ok(ctx._msParties().every(e => e.mode === 'ai'));
    // partie par partie : ejections et precision
    _r63("_msFiltre = { periode: 0, type: 'tout' }");
    const ej = ctx.computeEjectionStats(), pr = ctx.computeDecisionProfile();
    assert.strictEqual(ej.parties.length, 6); assert.strictEqual(ej.parties.reduce((a, x) => a + x.faites, 0), ej.realisees);
    assert.strictEqual(pr.parties.reduce((a, x) => a + x.coups, 0), pr.totalMoves);
    // l'export CSV
    _r63('_msDernier.ej = ' + JSON.stringify(ej) + '; _msDernier.profil = ' + JSON.stringify(pr));
    let fichier = null; const sDl = ctx._dl, sT = ctx.showToast; ctx._dl = (nom, txt) => { fichier = { nom, txt }; return true; }; ctx.showToast = () => {};
    try { ctx.msExporterCSV(); } finally { ctx._dl = sDl; ctx.showToast = sT; }
    const lignes = fichier.txt.split('\n');
    assert.match(fichier.nom, /^abalassembly-mes-parties-\d{4}-\d\d-\d\d\.csv$/);
    assert.strictEqual(lignes.length, 7); assert.match(lignes[0], /^date,type,disposition,couleur,adversaire/);
    assert.ok(lignes.slice(1).some(l => /,import,belgian,black,Bob,/.test(l)), 'l adversaire d une partie importee');
  } finally {
    if (avant === null) ctx.localStorage.removeItem('abaGameHistory'); else ctx.localStorage.setItem('abaGameHistory', avant);
    if (avantF === null) ctx.localStorage.removeItem('abaMsFiltre'); else ctx.localStorage.setItem('abaMsFiltre', avantF);
    _r63("_msFiltre = { periode: 0, type: 'tout' }; _msDernier = { ej: null, profil: null }");
  }
});

test('mes statistiques v2.73 : centile au milieu des egalites -- des positions du corpus donnent 50 en moyenne', async () => {
  await ctx.ensureEmpreintesHistoriques();
  const d = ctx.distributionDimension('profondeurTactique', 'tous');
  // la mediane d'une dimension aux valeurs souvent egales : le centile strict tombe bas, le milieu des egalites non
  const v = d.median, strict = ctx.pourcentEnDessous(d, v), milieu = ctx._msCentile(d, v);
  assert.ok(milieu > strict, strict + ' -> ' + milieu);
  assert.ok(Math.abs(milieu - 50) < Math.abs(strict - 50) + 1e-9);
});

/* ─── 67. v2.74 : la page Statistiques du jeu entierement en anglais ─── */

// Rendu de la page dans une langue, sans les sections qui se remplissent seules (billes, filtres, 12 dimensions) :
// on regarde ce qu'ecrit renderCorpusStatsPage lui-meme (titre, cartes, variantes, reflexion de l'IA).
async function _corpusPage74(langue) {
  await ctx.ensureGameBanks();
  const avant = ctx.localStorage.getItem('abalone_lang');
  const sauve = { sb: ctx._sbRendreCorpus, cp: ctx.corpusPlusRendre, dp: ctx._dimsPreparer };
  ctx.localStorage.setItem('abalone_lang', langue);
  ctx._sbRendreCorpus = async () => {}; ctx.corpusPlusRendre = async () => {}; ctx._dimsPreparer = async () => {};
  try {
    return await _dom54(async els => {
      await ctx.renderCorpusStatsPage();
      return { titre: els['corpus-stats-titre'].textContent, cartes: els['corpus-autres'].innerHTML,
               variantes: els['corpus-variantes'].innerHTML, reflexion: els['reflexion-stats-body'].innerHTML };
    });
  } finally {
    ctx._sbRendreCorpus = sauve.sb; ctx.corpusPlusRendre = sauve.cp; ctx._dimsPreparer = sauve.dp;
    if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant);
  }
}

test('corpus v2.74 : en anglais, plus un mot de francais dans les cartes, les variantes ni la reflexion de l IA', async () => {
  const en = await _corpusPage74('EN');
  assert.strictEqual(en.titre, 'What 4,603 real games say', 'v2.77 : parties distinctes (3 doublons comptes une fois)');
  ['The first player’s advantage', 'Black (moves first)', 'Length of a game', 'How games end', 'Six marbles off', 'Resigned', 'Disconnected',
   'Field recorded directly in the MIGS corpus', 'percentage points</strong> more than an even split'].forEach(t => assert.ok(en.cartes.indexOf(t) >= 0, t));
  assert.match(en.cartes, /100\.6 moves/, 'decimales a l anglaise');
  assert.match(en.cartes, /\b1,\d{3} wins/, 'milliers a l anglaise');
  assert.ok(en.variantes.indexOf('Most played variants') >= 0 && en.variantes.indexOf('Custom layout') >= 0 && en.variantes.indexOf('Swiss Daisy') >= 0);
  assert.doesNotMatch(en.variantes, /swiss_daisy|german_daisy|>custom</, 'jamais les cles brutes');
  assert.ok(en.reflexion.indexOf('AI thinking: depth by time') >= 0);
  const francais = /Sources :|parties|coups|victoires|Médiane|Moyenne|Noir|Blanc|Abandon|Au score|Déco|Au temps|Match nul|Variantes|Réflexion|Mesurée|Aucun coup|Lancer la mesure|recensées|Champ enregistré/;
  for (const k of ['titre', 'cartes', 'variantes', 'reflexion']) assert.doesNotMatch(en[k].replace(/<[^>]*>/g, ' '), francais, k);
  // en francais, rien ne change de sens ; l'avantage est bien l'ecart a 50 %, pas l'ecart entre les camps
  const fr = await _corpusPage74('FR');
  assert.match(fr.titre, /^Ce que disent 4\s603 vraies parties$/);
  ['L’avantage du premier joueur', 'Au score', 'de plus qu’un partage égal (50 %)', '100,6 coups'].forEach(t => assert.ok(fr.cartes.indexOf(t) >= 0, t));
  const s = await ctx.computeCorpusStats(() => {});
  assert.ok(fr.cartes.indexOf((s.blackPct - 50).toFixed(1).replace('.', ',') + ' points de pourcentage') >= 0);
  assert.ok(fr.variantes.indexOf('Disposition libre') >= 0);
});

test('corpus v2.74 : filtres en anglais (sources, dispositions) et page redessinee au changement de langue', async () => {
  assert.ok(await ctx.ensureStatsParties());
  const avant = ctx.localStorage.getItem('abalone_lang');
  ctx.localStorage.setItem('abalone_lang', 'EN');
  try {
    const b = ctx._cfBarre();
    ['Reference games', 'Custom layout', 'Swiss Daisy', 'French Daisy', 'Layout', 'Length'].forEach(t => assert.ok(b.indexOf(t) >= 0, t));
    assert.doesNotMatch(b.replace(/<[^>]*>/g, ' '), /Référence|Marguerite|swiss_daisy|\bcustom \(/, 'les textes affiches (les valeurs des options restent les cles)');
  } finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
  assert.strictEqual(ctx._nomFinMigs('Au score'), 'Au score', 'en francais, le libelle MIGS tel quel');
  // setLanguage redessine la page si elle est affichee (avant : elle gardait l'ancienne langue)
  // (setLanguage est enveloppe plus loin par les adresses de pages : on lit sa definition dans la page)
  const i = _SRC_INDEX.indexOf('function setLanguage(code) {'), corps = _SRC_INDEX.slice(i, _SRC_INDEX.indexOf('\n}\n', i));
  assert.ok(i > 0);
  assert.match(corps, /getElementById\('page-corpusstats'\)[^\n]*renderCorpusStatsPage\(\)/);
  assert.match(corps, /getElementById\('page-stats'\)[^\n]*renderStats\(\)/);
});

/* ─── 68. v2.75 : les poids Texel a partir du niveau 4 ─── */

function _avecNiveau75(niveau, fn, o) {
  o = o || {};
  const sauve = _r63('({ d: aiDifficulty, f: _aiForcedMode, t: _tourneyMatch, m: _aiMode })');
  const ch = ctx.localStorage.getItem('abaLabChampion'), use = ctx.localStorage.getItem('abaLabUse');
  const toast = ctx.showToast; let toasts = 0; ctx.showToast = () => { toasts++; };
  _r63('aiDifficulty = ' + JSON.stringify(String(niveau)) + '; _aiForcedMode = ' + JSON.stringify(o.style || null) + '; _tourneyMatch = ' + (o.tournoi ? '{ cfg: { depth: 3, time: 1400 } }' : 'null'));
  if (o.champion) ctx.localStorage.setItem('abaLabChampion', JSON.stringify(o.champion)); else ctx.localStorage.removeItem('abaLabChampion');
  ctx.localStorage.removeItem('abaLabUse');
  try { return fn(() => toasts); } finally {
    _r63('aiDifficulty = ' + JSON.stringify(sauve.d) + '; _aiForcedMode = ' + JSON.stringify(sauve.f) + '; _aiMode = ' + JSON.stringify(sauve.m));
    vm_r63_tournoi(sauve.t);
    ctx.showToast = toast;
    if (ch === null) ctx.localStorage.removeItem('abaLabChampion'); else ctx.localStorage.setItem('abaLabChampion', ch);
    if (use === null) ctx.localStorage.removeItem('abaLabUse'); else ctx.localStorage.setItem('abaLabUse', use);
  }
}
function vm_r63_tournoi(t) { ctx.__t75 = t; _r63('_tourneyMatch = this.__t75 || null'); delete ctx.__t75; }

test('ia v2.75 : poids Texel a partir du niveau 4, en Auto ou Equilibre -- jamais pour un autre style, le tournoi ni un champion du Labo', () => {
  const P = _r63('AI_WEIGHT_PRESETS'), T = P.texel;
  assert.strictEqual(_r63('AI_NIVEAU_TEXEL'), 4);
  // 16 criteres, dans les bornes du Labo ; les criteres de KAAH en font partie (calcules par le moteur)
  const MIN = _r63('SPSA_MIN'), MAX = _r63('SPSA_MAX');
  const cles = _r63('LAB_CLES_BASE.concat(LAB_CLES_KAAH)');
  assert.strictEqual(cles.length, 16);
  cles.forEach(k => assert.ok(typeof T[k] === 'number' && T[k] >= MIN[k] && T[k] <= MAX[k], k + ' = ' + T[k]));
  assert.ok(T.compac > 0 && T.sumito > 0, 'des criteres de KAAH allumes');
  const choix = (n, o) => _avecNiveau75(n, nbToasts => ({ w: ctx.updateAIStyle(), mode: _r63('_aiMode'), toasts: nbToasts() }), o);
  for (const n of [1, 2, 3]) assert.strictEqual(choix(n).w, P.balanced, 'niveau ' + n + ' : comme avant');
  for (const n of [4, 5, 8, 10]) { const c = choix(n); assert.strictEqual(c.w, T, 'niveau ' + n); assert.strictEqual(c.mode, 'texel'); assert.strictEqual(c.toasts, 0, 'pas d annonce de changement de style'); }
  assert.strictEqual(choix('advanced').w, T, 'ancien identifiant du niveau 4');
  assert.strictEqual(choix(4, { style: 'balanced' }).w, T, 'Equilibre choisi');
  assert.strictEqual(choix(4, { style: 'aggressive' }).w, P.aggressive, 'un style choisi a la main reste le sien');
  assert.strictEqual(choix(6, { style: 'kaah' }).w, P.kaah);
  assert.strictEqual(choix(4, { tournoi: true }).w, P.balanced, 'tournoi du mois : meme difficulte pour tout le mois');
  // v2.76 : un champion du Labo (lignee Texel) adopte : il remplace les poids Texel a partir du niveau 4
  P.labo = Object.assign(ctx._labComplet({ center: 7 }), { label: 'champion du Labo' });
  try {
    const c = choix(4); assert.strictEqual(c.w, P.labo); assert.strictEqual(c.mode, 'labo'); assert.strictEqual(c.toasts, 0);
    assert.strictEqual(choix(3).w, P.balanced, 'niveaux 1 a 3 : poids d origine');
    assert.strictEqual(choix(4, { tournoi: true }).w, P.balanced);
  } finally { delete P.labo; }
  // les bancs du Labo mesurent chaque niveau avec ses poids de partie
  assert.strictEqual(ctx._aiPoidsNiveau(3), P.balanced); assert.strictEqual(ctx._aiPoidsNiveau(4), T);
  const plan = _r63('BANCS').niveaux.construire({ jusqua: 5, paires: 2 });
  const m34 = plan.matchs.find(m => m.bas === 3), m23 = plan.matchs.find(m => m.bas === 2);
  assert.strictEqual(m34.a.w.compac, T.compac); assert.strictEqual(m34.b.w.compac, 0);
  assert.strictEqual(m23.a.w.center, P.balanced.center);
});

test('ia v2.75 : le moteur joue bien avec les poids Texel (criteres de KAAH calcules), et la page le dit', async () => {
  const { w, ev } = _filKaah();
  ev('EVAL_W = ' + JSON.stringify(_r63('AI_WEIGHT_PRESETS.texel')) + ';');
  assert.strictEqual(ev('_kaahActif()'), true);
  ev('_duelSetup();');
  const m = w.searchBestMove('black', 2, 2000, []);
  assert.ok(m && m.cells && m.cells.length >= 1, 'un coup legal');
  // configuration de partie : la phrase Texel a partir du niveau 4, en Auto ou Equilibre
  const s = _r63('({ d: _setupCfg.diff, st: _setupCfg.style })');
  try {
    await _dom54(async els => {
      const lire = (d, st) => { _r63('_setupCfg.diff = ' + JSON.stringify(d) + '; _setupCfg.style = ' + JSON.stringify(st)); ctx._setupReflexionInfo(); return els['setup-diff-info'].textContent; };
      assert.doesNotMatch(lire('3', 'auto'), /Texel/);
      assert.match(lire('4', 'auto'), /vraies parties du corpus \(méthode Texel\)/);
      assert.match(lire('7', 'balanced'), /Texel/);
      assert.doesNotMatch(lire('7', 'defensive'), /Texel/);
    });
  } finally { _r63('_setupCfg.diff = ' + JSON.stringify(s.d) + '; _setupCfg.style = ' + JSON.stringify(s.st)); }
});

test('ia v2.75 : l aide et le Labo disent ou sont les poids Texel, et ce qu ont dit les duels', () => {
  assert.match(_SRC_INDEX, /À partir du <b>niveau 4<\/b>, en style Auto ou Équilibré/);
  assert.match(_SRC_INDEX, /From <b>level 4<\/b>, in Auto or Balanced style/);
  const D = _r63('AI_TEXEL_DUELS');
  assert.ok(D.length >= 2 && D.every(d => d.elo > 0 && d.elo - d.marge > 0), 'chaque duel retenu est gagne, marge comprise');
  D.forEach(d => assert.ok(d.points > d.sur / 2 && d.sur === 2 * d.paires));
  const h = ctx._txHtmlDansIA();
  assert.match(h, /Dans l’IA depuis la v2\.75/); assert.match(h, /niveau 4/);
  D.forEach(d => assert.ok(h.indexOf('+' + d.elo + ' ± ' + d.marge + ' Elo') > 0, d.cadre));
  // l'echelle : la marche 3 -> 4, plate avant, et ses voisines
  const M = _r63('AI_TEXEL_MARCHES'), m34 = M.find(m => m.marche === '3 → 4');
  assert.ok(m34 && m34.avant && m34.elo > m34.avant.elo);
  assert.ok(h.indexOf('3 → 4 <b>+' + m34.elo + ' ± ' + m34.marge + '</b> (avant : +' + m34.avant.elo + ' ± ' + m34.avant.marge + ')') > 0);
});

/* ─── 69. v2.76 : le Labo part des poids Texel ─── */

test('labo v2.76 : un Labo neuf part des poids Texel -- mutants, SPSA et bilans autour d eux', () => _laboBac(() => {
  const st = ctx.labLoad(), T = ctx._labComplet(ctx.AI_WEIGHT_PRESETS.texel);
  assert.strictEqual(st.v, 6); assert.strictEqual(st.base, 'texel');
  assert.deepStrictEqual(st.champion, T);
  assert.strictEqual(st.champions[0].nom, 'poids Texel (départ)'); assert.match(st.history[0].name, /poids Texel/);
  // chaque mutant change un seul critere des poids Texel
  assert.ok(st.cands.length >= 2);
  st.cands.forEach(c => assert.strictEqual(ctx.SPSA_KEYS.filter(k => c.w[k] !== T[k]).length, 1, c.name));
  assert.strictEqual(ctx._labBaseNom(st), 'poids Texel');
  assert.deepStrictEqual(ctx._labBasePoids(st), T);
  // rien a mesurer tant que le champion est le point de depart
  let msg = null; const sT = ctx.showToast; ctx.showToast = m => { msg = m; };
  try { ctx.labMesurerGain(); } finally { ctx.showToast = sT; }
  assert.match(msg, /encore celui de départ \(poids Texel\)/);
  assert.strictEqual(ctx.labLoad().phase, st.phase);
  // l'ancien etat sans base mesure toujours contre les poids d'origine
  assert.deepStrictEqual(ctx._labBasePoids({}), ctx._labComplet(ctx.LAB_ORIGINE));
}));

test('labo v2.76 : un etat v5 repart des poids Texel ; son champion adopte, issu des anciens poids, ne s applique plus', () => _laboBac(() => {
  const vieux = Object.assign(ctx._labComplet(ctx.LAB_ORIGINE), { cohesion: 6, iso: 22 });
  const v5 = ctx._labDefaultState(); delete v5.champions;
  Object.assign(v5, { v: 5, base: undefined, gen: 25, champion: vieux, championGen: 20, phase: 'bilan', bilan: { name: 'x', wA: vieux, gen: 20, penta: [0, 0, 1, 0, 0], half: {}, fait: {}, pairs: 25 },
    mesures: [{ gen: 12, elo: 40, ci: 30, paires: 25, t: 1 }], totalGames: 5000 });
  ctx.localStorage.setItem('abaLabState', JSON.stringify(v5));
  ctx.localStorage.setItem('abaLabChampion', JSON.stringify(vieux));
  ctx.applyLabChampion();
  assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo, undefined, 'pas de lignee Texel : jamais applique');
  const st = ctx.labLoad();
  assert.strictEqual(st.v, 6); assert.deepStrictEqual(st.champion, ctx._labComplet(ctx.AI_WEIGHT_PRESETS.texel));
  assert.strictEqual(st.totalGames, 5000); assert.strictEqual(st.bilan, null); assert.strictEqual(st.phase, 'screen');
  assert.strictEqual(st.mesures.length, 0); assert.strictEqual(st.mesuresOrigine[0].elo, 40, 'les anciens bilans gardes a part');
  assert.strictEqual(ctx.localStorage.getItem('abaLabChampion'), null, 'l ancien champion adopte est retire');
  assert.ok(Array.from(st.champions, c => c.w[ctx.SPSA_KEYS.indexOf('iso')]).includes(22), 'il reste dans l historique des champions');
  assert.match(st.history[0].name, /ancien champion/);
  // le plafond de generations compte depuis le nouveau depart (avant : 25 > 20, le Labo se serait arrete)
  assert.strictEqual(st.genDepart, 23);
  ctx._labRetourPrincipal(st); assert.strictEqual(st.phase, 'screen');
  st.gen = 23 + ctx.LAB_CFG.maxGen + 1; ctx._labRetourPrincipal(st); assert.strictEqual(st.phase, 'done');
  // la migration est faite une fois
  assert.strictEqual(JSON.parse(ctx.localStorage.getItem('abaLabState')).v, 6);
  assert.strictEqual(ctx.labLoad().history.filter(h => /v6/.test(h.type)).length, 1);
}));

test('labo v2.76 : export et import gardent la lignee du champion', () => _laboBac(() => {
  const st = ctx.labLoad(), w = Object.assign({}, st.champion, { center: 30 });
  ctx._labEnregistrerChampion(st, w);
  assert.strictEqual(ctx.localStorage.getItem('abaLabChampionBase'), 'texel'); assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo.center, 30);
  // l'import d'un ancien fichier (sans lignee) : enregistre, jamais applique
  const sauve = ctx.FileReader;
  const importer = d => { ctx.FileReader = function(){ this.readAsText = () => { this.result = JSON.stringify(d); this.onload(); }; }; ctx.labImportFile({ files: [{}], value: 'x' }); };
  const sT = ctx.showToast, sR = ctx.renderLab; ctx.showToast = () => {}; ctx.renderLab = () => {};
  try {
    importer({ champion: Object.assign({}, w, { center: 9 }) });
    assert.strictEqual(ctx.localStorage.getItem('abaLabChampionBase'), 'origine'); assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo, undefined);
    importer({ champion: Object.assign({}, w, { center: 31 }), championBase: 'texel' });
    assert.strictEqual(ctx.AI_WEIGHT_PRESETS.labo.center, 31);
  } finally { ctx.FileReader = sauve; ctx.showToast = sT; ctx.renderLab = sR; }
  // l'export ecrit la lignee a cote du champion
  assert.match(_SRC_INDEX, /champion:\(function\(\)\{try\{return JSON\.parse\(localStorage\.getItem\('abaLabChampion'\)[^\n]*championBase:localStorage\.getItem\('abaLabChampionBase'\)/);
}));

/* ─── 70. v2.77 : doublons, marges d'erreur, annees, explorateur des scores ─── */

test('corpus v2.77 : les 3 doublons exacts d AbalOnline comptent une fois -- statistiques, resume, titre', async () => {
  assert.ok(await ctx.ensureStatsParties()); await ctx.ensureGameBanks();
  const d = ctx._sbDoublons(), B = ctx._sbBanques(), D = _r63('STATS_PARTIES');
  assert.strictEqual(d.n, 3); assert.strictEqual(d.parBanque[1].size, 3, 'tous dans AbalOnline');
  d.exemples.forEach(e => assert.strictEqual(JSON.stringify(B[e.source][e.premier]), JSON.stringify(B[e.source][e.doublon]), 'copie exacte'));
  // chaque doublon : meme partie que l'original dans STATS_PARTIES, et ecarte des additions
  const k0 = D.nb[0];
  d.exemples.forEach(e => assert.ok(ctx._sbEstDoublon(k0 + e.doublon) && !ctx._sbEstDoublon(k0 + e.premier)));
  let complets = 0, incomplets = 0; D.p.forEach((p, k) => { if (ctx._sbEstDoublon(k)) return; if (p[2]) complets++; else incomplets++; });
  const v = ctx._sbAgreger();
  assert.strictEqual(v.nComplets, complets); assert.strictEqual(v.nIncomplets, incomplets);
  assert.strictEqual(ctx._cfParties().length, complets);
  const s = await ctx.computeCorpusStats(() => {});
  assert.strictEqual(s.nDoublons, 3); assert.strictEqual(s.nDoublonsAO, 3); assert.strictEqual(s.totalGames, 4606, 'parties embarquees : rien n est retire');
  assert.match(_r63('_corpusPhraseDoublons')(s, 'FR'), /^3 doublons exacts d’AbalOnline .* ne comptent qu’une fois : 4\s603 parties distinctes\.$/);
  // avec un filtre, les parties laissees de cote sont comptees, pas deduites du total (avant : 2 000 « problemes » sous un filtre MIGS)
  const migs = ctx._sbAgreger({ source: '0', dispo: 'tout', longueur: 'tout', periode: 'tout' });
  assert.strictEqual(migs.nIncomplets, 0);
});

test('corpus v2.77 : marge d erreur (Wilson a 95 %) -- valeurs connues, petits effectifs signales', () => {
  const w = ctx.grWilson(1877, 3495);
  assert.ok(Math.abs(w.p - 0.537) < 0.001 && Math.abs((w.haut - w.bas) / 2 - 0.0165) < 0.001, JSON.stringify(w));
  const z = ctx.grWilson(0, 10); assert.strictEqual(z.bas, 0); assert.ok(z.haut > 0.25 && z.haut < 0.32, 'pas de marge nulle a 0 sur 10');
  assert.strictEqual(ctx.grWilson(0, 0), null);
  const avant = ctx.localStorage.getItem('abalone_lang');
  try {
    ctx.localStorage.setItem('abalone_lang', 'FR');
    assert.strictEqual(ctx.grMarge(1877, 3495), '± 1,7'); assert.match(ctx.grFourchette(1877, 3495), /^entre 52 et 55\s%$/);
    assert.match(ctx.grPeu(60), /peu de parties/); assert.strictEqual(ctx.grPeu(100), '');
    ctx.localStorage.setItem('abalone_lang', 'EN');
    assert.strictEqual(ctx.grMarge(1877, 3495), '± 1.7');
  } finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
  // le resume du corpus affiche la marge et la legende
  const h = ctx._cfHtmlResume(ctx._cfParties());
  assert.match(h, /± \d+,\d · sur /); assert.match(h, /intervalle de Wilson/);
});

test('corpus v2.77 : filtre par annee -- annees lues dans les banques, filtre applique a toutes les cartes 🔎', async () => {
  assert.ok(await ctx.ensureStatsParties()); await ctx.ensureGameBanks();
  const D = _r63('STATS_PARTIES');
  assert.strictEqual(ctx._cfAnnee(0), ctx.MIGS_GAMES[0][1].slice(0, 4));
  assert.strictEqual(ctx._cfAnnee(D.nb[0]), ctx.AO_GAMES[0][0].slice(0, 4));
  const barre = ctx._cfBarre();
  for (const y of ['2016', '2017', '2020', '2026']) assert.match(barre, new RegExp('value="' + y + '"'));
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: '2016' }");
  try {
    assert.ok(ctx._cfActif());
    const L = ctx._cfParties();
    assert.ok(L.length > 100 && L.every(x => ctx._cfAnnee(x.k) === '2016'), 'seulement des parties de 2016');
    assert.ok(L.every(x => [0, 3].includes(ctx._cfSourceDe(x.k, D))), 'en 2016 : MIGS (et des parties de reference de 2016)');
    assert.strictEqual(ctx._sbAgreger(ctx._cfActif()).nComplets, L.length);
  } finally { _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }"); }
  // un ancien filtre enregistre sans annee reste « tout le corpus »
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout' }");
  try { assert.strictEqual(ctx._cfActif(), null); } finally { _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }"); }
});

test('corpus v2.77 : explorateur des scores -- chaque partie une fois par score, V/D/N/inconnu, parties a rejouer', async () => {
  assert.ok(await ctx.ensureStatsParties()); await ctx.ensureGameBanks();
  const L = ctx._cfParties(), rows = ctx._cfExplorer(L, 'black', 'tout');
  const r00 = rows.find(r => r.nb === 0 && r.nw === 0);
  assert.strictEqual(r00.n, L.length, '0-0 : toutes les parties');
  const dec = L.filter(x => x.p[0] === 1 || x.p[0] === 2).length, noirs = L.filter(x => x.p[0] === 1).length;
  assert.strictEqual(r00.v + r00.d, dec); assert.strictEqual(r00.v, noirs);
  rows.forEach(r => { assert.strictEqual(r.v + r.d + r.nul + r.inconnu, r.n); assert.strictEqual(new Set(r.parties).size, r.n, 'une fois par score'); });
  // camp Blancs : victoires et defaites echangees
  const b00 = ctx._cfExplorer(L, 'white', 'tout').find(r => r.nb === 0 && r.nw === 0);
  assert.strictEqual(b00.v, r00.d); assert.strictEqual(b00.d, r00.v);
  // le moment : un score atteint a la fin n'est pas compte au debut
  const fin = ctx._cfExplorer(L, 'black', 'fin'), debut = ctx._cfExplorer(L, 'black', 'debut');
  assert.ok(!fin.find(r => r.nb === 0 && r.nw === 0), '0-0 est atteint au demi-coup 0');
  const r10 = rows.find(r => r.nb === 1 && r.nw === 0), d10 = debut.find(r => r.nb === 1 && r.nw === 0), f10 = fin.find(r => r.nb === 1 && r.nw === 0);
  const m10 = ctx._cfExplorer(L, 'black', 'milieu').find(r => r.nb === 1 && r.nw === 0);
  assert.strictEqual((d10 ? d10.n : 0) + (m10 ? m10.n : 0) + (f10 ? f10.n : 0), r10.n, 'les trois moments partagent les parties');
  // une partie de la ligne : retrouvee dans sa banque, et rejouee par le bon chargeur
  const k = r10.parties[0], x = ctx._cfPartieDe(k);
  assert.ok(x && x.p === _r63('STATS_PARTIES').p[k]);
  const appels = [], sauve = {};
  ['loadMigsGame', 'loadAOGame', 'loadPSGame', 'loadRefGame', 'showPage'].forEach(f => { sauve[f] = ctx[f]; ctx[f] = i => appels.push([f, i]); });
  try { ctx.corpusRevoir(k); } finally { Object.assign(ctx, sauve); }
  assert.deepStrictEqual(appels[0], [['loadMigsGame', 'loadAOGame', 'loadPSGame', 'loadRefGame'][x.s], x.i]);
  // le rendu : une ligne ouverte montre ses parties
  _r63("_cfExOuvert = '1-0'");
  try { const h = ctx._cfHtmlExplorateur(L); assert.match(h, /cf-ex-ouvert/); assert.match(h, /corpusRevoir\(\d+\)/); assert.doesNotMatch(h, /NaN|undefined/); }
  finally { _r63('_cfExOuvert = null'); }
});

/* ─── 71. v2.78 : la qualite des coups du corpus ─── */

test('qualite v2.78 : detection rapide d ejection == generateur de coups, sur des positions du corpus', async () => {
  await ctx.ensureGameBanks();
  const B = ctx._sbBanques(), vm = require('vm');
  const lent = col => ctx.getAllMovesForColor(col).some(m => m.info && m.info.type === 'push' && m.info.ejection);
  let n = 0, oui = 0;
  for (let gi = 0; gi < 24; gi++) {
    const src = gi % 3 === 0 ? 1 : 0, g = B[src][gi * 37 % B[src].length], dep = ctx._sbDepart(src, g); if (!dep) continue;
    vm.runInContext('board = ' + JSON.stringify(dep.board), ctx);
    let col = 'black';
    for (const t of ctx._sbJetons(src, g)) {
      for (const p of ['black', 'white']) { const x = lent(p); assert.strictEqual(ctx._qcEjectionPossible(p), x, 'partie ' + gi + ', ' + p); n++; if (x) oui++; }
      const mv = ctx.resolveAbaProToken(t, col, ctx.getAllMovesForColor(col)); if (!mv) break;
      ctx.abApplyMove(mv.cells, mv.dir, col, mv.info); col = col === 'black' ? 'white' : 'black';
    }
  }
  assert.ok(n > 2000 && oui > 200, n + ' positions, ' + oui + ' avec ejection possible');
});

// le code de partie (ABAL1) des coups d'une partie MIGS, pour computeDecisionProfile
function _corps78(g) {
  const vm = require('vm'), dep = ctx._sbDepart(0, g), sauve = vm.runInContext('board', ctx);
  vm.runInContext('board = ' + JSON.stringify(dep.board), ctx);
  let col = 'black', corps = '';
  try {
    for (const t of ctx._sbJetons(0, g)) {
      const mv = ctx.resolveAbaProToken(t, col, ctx.getAllMovesForColor(col)); if (!mv) break;
      corps += mv.cells.length + mv.cells.map(c => ctx.coordToABAPRO(c.r, c.c)).join('') + ctx._gcDirIndex(mv.dir);
      ctx.abApplyMove(mv.cells, mv.dir, col, mv.info); col = col === 'black' ? 'white' : 'black';
    }
  } finally { ctx.__b78 = sauve; vm.runInContext('board = this.__b78', ctx); delete ctx.__b78; }
  return corps;
}
test('qualite v2.78 : « proche du meilleur » est exactement la precision de Mes statistiques', async () => {
  await ctx.ensureGameBanks();
  const B = ctx._sbBanques(), g = B[0][3], corps = _corps78(g);
  const q = ctx._qcAnalyserPartie(0, g), somme = (camp, c) => [0, 1, 2].reduce((a, m) => a + q[camp][m][c], 0);
  const sauve = ctx.getMesParties;
  try {
    for (const [camp, couleur] of [[0, 'black'], [1, 'white']]) {
      ctx.getMesParties = () => [{ id: 'x', code: 'ABAL1:belgian:a|b:' + corps, humanColor: couleur }];
      const p = ctx.computeDecisionProfile();
      assert.strictEqual(somme(camp, 0), p.totalMoves, couleur + ' : memes coups');
      assert.strictEqual(+(somme(camp, 1) / somme(camp, 0) * 100).toFixed(1), p.tauxProcheMeilleur, couleur + ' : meme precision');
    }
  } finally { ctx.getMesParties = sauve; }
  assert.ok(somme(0, 4) + somme(1, 4) >= 0 && somme(0, 1) <= somme(0, 0));
});

test('qualite v2.78 : donnees embarquees a jour (sinon : node tools/build.js && node tools/qualite-coups.js && node tools/build.js)', async () => {
  assert.ok(await ctx.ensureGameBanks()); assert.ok(await ctx.ensureStatsParties()); assert.ok(await ctx.ensureQualiteCoups(), 'donnees lisibles, memes champs et memes seuils');
  const Q = _r63('QUALITE_COUPS'), D = _r63('STATS_PARTIES'), B = ctx._sbBanques();
  assert.strictEqual(Q.sig, ctx._sbSignature(), 'parties embarquees modifiees : relancer tools/qualite-coups.js');
  assert.strictEqual(Q.p.length, D.p.length);
  // une partie analysee exactement quand elle part d'une position de depart, comme dans STATS_PARTIES
  Q.p.forEach((q, k) => assert.strictEqual(!!q, !!D.p[k][2], 'partie ' + k));
  // quelques parties recalculees : memes compteurs (l'evaluation du moteur n'a pas change)
  let k0 = 0; const debut = D.nb.map(n => { const a = k0; k0 += n; return a; });
  for (const [s, i] of [[0, 11], [1, 40], [2, 7], [3, 2]]) {
    const q = ctx._qcAnalyserPartie(s, B[s][i]), e = Q.p[debut[s] + i];
    assert.strictEqual(JSON.stringify(q ? JSON.parse(JSON.stringify(q)).flat(2) : 0), JSON.stringify(e), 'source ' + s + ' partie ' + i);
  }
});

test('qualite v2.78 : la carte du corpus et la comparaison dans Mes statistiques', async () => {
  assert.ok(await ctx.ensureStatsParties()); assert.ok(await ctx.ensureQualiteCoups());
  const L = ctx._cfParties(), r = ctx._qcAgreger(L);
  assert.strictEqual(r.tout[0], r.moments.reduce((a, t) => a + t[0], 0), 'les trois moments font le tout');
  assert.strictEqual(r.tout[0], r.sources.reduce((a, t) => a + t[0], 0));
  assert.ok(r.vainqueur[0] + r.perdant[0] <= r.tout[0] && r.parties <= L.length);
  assert.ok(ctx._qcPrecision(r.vainqueur) > ctx._qcPrecision(r.perdant), 'le futur vainqueur joue plus souvent le meilleur coup');
  const h = ctx._qcHtml(L);
  assert.match(h, /Coups proches du meilleur/); assert.match(h, /Le vainqueur contre le perdant/); assert.doesNotMatch(h, /NaN|undefined/);
  const c = ctx.qcPrecisionCorpus(); assert.ok(c && c.coups === r.tout[0] && c.p > 0 && c.p < 1);
  // Mes statistiques : la ligne des vrais joueurs, sous ta precision (meme mesure)
  const sauve = ctx.getMesParties, corps = _corps78(ctx._sbBanques()[0][3]);
  ctx.getMesParties = () => [{ id: 'y', code: 'ABAL1:belgian:a|b:' + corps, humanColor: 'black' }];
  try {
    await _enFrancais54(() => _dom54(async els => {
      ctx.renderDecisionProfile();
      const h2 = els['decision-profile-personal'].innerHTML;
      assert.match(h2, /Coups proches du meilleur choix disponible/); assert.match(h2, /Les vrais joueurs du corpus, même mesure/);
      assert.ok(h2.indexOf(ctx.grPct(c.p, 1)) > 0);
    }));
  } finally { ctx.getMesParties = sauve; }
});

/* ─── 72. v2.79 : tes billes offertes et la conversion de l'avance, face aux vrais joueurs ─── */

test('mes statistiques v2.79 : billes offertes et conversion -- exactement la mesure du corpus, partie par partie', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  const B = ctx._sbBanques(), D = _r63('STATS_PARTIES'), sauve = ctx.getMesParties;
  // des parties MIGS au vainqueur connu (« Au score »)
  const idx = []; for (let i = 0; i < B[0].length && idx.length < 4; i++) if (D.p[i][2] && (D.p[i][0] === 1 || D.p[i][0] === 2)) idx.push(i);
  try {
    for (const i of idx) {
      const g = B[0][i], corps = _corps78(g), q = ctx._qcAnalyserPartie(0, g), gagnant = D.p[i][0] === 1 ? 'black' : 'white';
      for (const [camp, couleur] of [[0, 'black'], [1, 'white']]) {
        ctx.getMesParties = () => [{ id: 'z' + i, code: 'ABAL1:belgian:a|b:' + corps, humanColor: couleur, winner: gagnant }];
        const pf = ctx.computeDecisionProfile(), ej = ctx.computeEjectionStats();
        const somme = c => [0, 1, 2].reduce((a, m) => a + q[camp][m][c], 0);
        assert.strictEqual(pf.offertes, somme(4), 'partie ' + i + ', ' + couleur + ' : memes billes offertes');
        [0, 1, 2].forEach(m => { assert.strictEqual(pf.moments[m].coups, q[camp][m][0]); assert.strictEqual(pf.moments[m].offertes, q[camp][m][4]); assert.strictEqual(pf.moments[m].proches, q[camp][m][1]); });
        assert.strictEqual(pf.parties[0].offertes, pf.offertes); assert.strictEqual(pf.proches, somme(1));
        // conversion : comme _cfConversion sur la meme partie, vue de ce camp
        const cc = ctx._cfConversion([{ k: i, p: D.p[i] }]);
        for (let e = 1; e <= 3; e++) {
          const moi = ej.conversion.mene[e], lui = ej.conversion.menee[e];
          assert.strictEqual(moi.n + lui.n, cc[e].n, 'avance de ' + e + ' : memes camps qui l ont eue');
          assert.strictEqual(moi.g + (lui.n - lui.g), cc[e].g, 'avance de ' + e + ' : memes conversions');
        }
      }
    }
  } finally { ctx.getMesParties = sauve; }
});

test('mes statistiques v2.79 : la carte « ma qualite de jeu », la courbe des billes offertes et l export', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties()); assert.ok(await ctx.ensureQualiteCoups());
  const cq = ctx.qcPrecisionCorpus();
  assert.ok(cq.offertes100 > 5 && cq.offertes100 < 20 && cq.conversion[2].n > 1000 && cq.conversion[1].g / cq.conversion[1].n > 0.5);
  assert.strictEqual(cq.moments.reduce((a, m) => a + m.coups, 0), cq.coups);
  const g = ctx._sbBanques()[0][3], corps = _corps78(g), sauve = ctx.getMesParties;
  ctx.getMesParties = () => [{ id: 'a1', code: 'ABAL1:belgian:a|b:' + corps, humanColor: 'black', winner: 'black' }, { id: 'a2', code: 'ABAL1:belgian:a|b:' + corps, humanColor: 'white', winner: 'black' }];
  try {
    await _enFrancais54(async () => {
      _r63('_msDernier.profil = computeDecisionProfile(); _msDernier.ej = computeEjectionStats()');
      const h = ctx._msHtmlQualite();
      ['Coups proches du meilleur', 'Billes offertes pour 100 coups', 'billes offertes, milieu', 'Victoires après avoir mené de 2 billes', 'Victoires après avoir été mené de 1 bille'].forEach(t => assert.ok(h.indexOf(t) > 0, t));
      assert.ok(h.indexOf(ctx.grNb(cq.offertes100, 1)) > 0, 'la valeur des vrais joueurs');
      assert.doesNotMatch(h, /NaN|undefined/);
      const L = [{ id: 'a1', date: '2026-10-01T10:00:00Z', moveCount: 80 }, { id: 'a2', date: '2026-10-02T10:00:00Z', moveCount: 80 }];
      const p = ctx._msHtmlProgression(L, 600);
      assert.match(p, /Billes offertes/); assert.match(p, /Le trait gris : les vrais joueurs/);
    });
  } finally { ctx.getMesParties = sauve; _r63('_msDernier = { ej: null, profil: null }'); }
  assert.match(_SRC_INDEX, /'coups_proches_du_meilleur', 'billes_offertes'\]/);
});

/* ─── 73. v2.80 : types de poussee, longueur selon le premier coup, explorateur d'ouvertures du corpus ─── */

test('corpus v2.80 : poussees par type -- classement, total egal aux sumitos, le camp qui pousse le plus', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  const mv = n => ({ cells: new Array(n).fill({ r: 0, c: 0 }) });
  assert.strictEqual(ctx._sbTypePoussee(mv(2), { type: 'push', push: 1 }), 0);
  assert.strictEqual(ctx._sbTypePoussee(mv(3), { type: 'push', push: 1 }), 1);
  assert.strictEqual(ctx._sbTypePoussee(mv(3), { type: 'push', push: 2 }), 2);
  assert.strictEqual(ctx._sbTypePoussee(mv(3), { type: 'move' }), -1);
  const v = ctx._sbAgreger(), P = v.poussees;
  assert.strictEqual(P.types[0] + P.types[1] + P.types[2], v.types[5], 'chaque sumito a un type');
  assert.strictEqual(P.types[3] + P.types[4] + P.types[5], v.types[6], 'chaque ejection vient d une poussee');
  P.plus.forEach(c => assert.ok(c.n > 1000 && c.g / c.n > 0.5));
  assert.ok(P.plus[2].g / P.plus[2].n > P.plus[0].g / P.plus[0].n, '3 contre 2 plus parlant que 2 contre 1');
  const h = ctx._sbHtmlPoussees(v); assert.match(h, /3 contre 2|3 against 2/); assert.doesNotMatch(h, /NaN|undefined/);
});

test('graphiques v2.80 : boites a moustaches -- quartiles, repere, axe', () => {
  assert.strictEqual(ctx.grQuantile([1, 2, 3, 4, 5], 0.5), 3);
  assert.strictEqual(ctx.grQuantile([10, 20], 0.25), 12.5);
  assert.strictEqual(ctx.grQuantile([], 0.5), null);
  const h = ctx.grBoites([{ lab: 'a', vals: [1, 2, 3, 4, 100] }, { lab: 'b', vals: [] }], { min: 0, ref: 3 });
  assert.strictEqual((h.match(/class="gr-boite-q"/g) || []).length, 1, 'un item vide n est pas dessine');
  assert.match(h, /gr-repere/); assert.match(h, /class="gr-barre-val">3</);
});

test('corpus v2.80 : explorateur d ouvertures -- toutes les parties de la disposition, un coup reconnu quelle que soit son ecriture', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }; _eoDispo = 'belgian'; _eoChemin = []; _eoEtat = null");
  try {
    await _dom54(async els => {
      ctx._eoRacine();
      const racine = _r63('_eoEtat.niveaux[0].parties'), D = _r63('STATS_PARTIES');
      assert.strictEqual(racine.length, ctx._cfParties().filter(x => D.dispos[x.p[3]] === 'belgian').length);
      assert.ok(racine.length > 2500);
      await new Promise(ok => ctx._eoCalculerSuite(ok));
      const E = ctx._eoEnfants();
      const avecCoup = racine.filter(x => x.jetons.length).length;
      assert.ok(E.reduce((a, e) => a + e.n, 0) <= avecCoup && E.reduce((a, e) => a + e.n, 0) > avecCoup - 20, 'presque chaque partie a un premier coup lisible');
      // MIGS et PlayStrategy ecrivent le meme premier coup : une seule ligne
      const sources = new Set(E[0].ks.map(k => ctx._cfSourceDe(k, D))); assert.ok(sources.size >= 2, 'le premier coup le plus joue reunit plusieurs sources');
      // descendre : les parties de la suite choisie, une de plus dans le chemin
      ctx.corpusOuvertureAller(0, E[0].id);
      await new Promise(ok => { const t = () => (_r63('_eoEtat.niveaux[1].suite') ? ok() : setTimeout(t, 20)); t(); });
      assert.strictEqual(_r63('_eoEtat.niveaux[1].parties.length'), E[0].n);
      const h = ctx._eoHtml();
      assert.match(h, /eo-chemin/); assert.match(h, /aria-current="step"/); assert.doesNotMatch(h, /NaN|undefined/);
      // remonter au depart
      ctx.corpusOuvertureAller(0);
      assert.strictEqual(_r63('_eoEtat.niveaux.length'), 1); assert.strictEqual(_r63('_eoChemin.length'), 0);
      // la disposition libre : pas de depart commun, pas d'exploration
      assert.ok(!ctx._eoDisposPossibles().some(x => x[0] === 'custom'));
    });
  } finally { _r63("_eoTravail = null; _eoEtat = null; _eoChemin = []"); }
});

/* ─── 74. v2.81 : avantage du trait par disposition, annees, premieres poussees, positions repetees, coups possibles ─── */

test('corpus v2.81 : le rejeu note les positions repetees (cle exacte), la premiere poussee et les coups possibles', () => {
  const { poserDisposition } = require('./harness');
  poserDisposition(ctx, 'belgian');
  const k0 = ctx._sbClePlateau();
  assert.strictEqual(k0.length, 61); assert.strictEqual((k0.match(/n/g) || []).length, 14); assert.strictEqual((k0.match(/b/g) || []).length, 14);
  // un aller-retour de chaque camp, deux fois : la position de depart revient aux demi-coups 4 et 8
  const un = (col) => ctx.getAllMovesForColor(col).find(m => m.cells.length === 1 && m.info.type !== 'push');
  const mN = un('black'), tN = ctx.abaproOfficialLabels(mN)[0];
  ctx.abApplyMove(mN.cells, mN.dir, 'black', mN.info);
  assert.notStrictEqual(ctx._sbClePlateau(), k0, 'un coup change la cle');
  const mB = un('white'), tB = ctx.abaproOfficialLabels(mB)[0];
  const retour = t => t.slice(2, 4) + t.slice(0, 2);
  const tour = [tN, tB, retour(tN), retour(tB)];
  const partie = ['2026-01-01', 'Alex', 'Bob', '', 'belgian', '', tour.concat(tour).join(' ')];
  const avant = JSON.stringify(ctx.board);
  const rec = ctx._sbRejouerPartie(3, partie, false);
  assert.strictEqual(JSON.stringify(ctx.board), avant, 'le rejeu ne touche pas au plateau');
  assert.strictEqual(rec.n, 8);
  // premiere repetition au demi-coup 4, 4 demi-coups apres sa premiere apparition ; 5 repetitions ; la position de depart vue 3 fois
  assert.deepStrictEqual(Array.from(rec.rep), [4, 4, 5, 3]);
  assert.strictEqual(rec.br[0], 52, 'Marguerite belge : 52 coups possibles au depart');
  assert.strictEqual(rec.br[1], 0, 'partie finie avant le 10e demi-coup');
  assert.deepStrictEqual(Array.from(rec.fp), [0, 0, 0, 0, 0, 0], 'aucune poussee');
  const enc = ctx._sbEncoder(rec, 0);
  assert.strictEqual(enc.length, 13); assert.deepStrictEqual(Array.from(enc[10]), [4, 4, 5, 3]);
  // sans repetition : 0
  const rec2 = ctx._sbRejouerPartie(3, ['2026-01-01', 'Alex', 'Bob', '', 'belgian', '', tour.slice(0, 3).join(' ')], false);
  assert.strictEqual(rec2.rep, null); assert.strictEqual(ctx._sbEncoder(rec2, 0)[10], 0);
});

test('corpus v2.81 : premieres poussees, repetitions -- sur des parties construites a la main', () => {
  const L = [
    { k: 0, p: [1, 40, 1, 0, [], 0, 0, 0, 0, [5, 0, 0, 8, 0, 0], 0, []] },          // Noirs gagnent ; Noirs poussent les premiers (2 c. 1, demi-coup 5)
    { k: 1, p: [2, 60, 1, 0, [], 0, 0, 0, 0, [0, 20, 0, 7, 9, 0], [30, 4, 2, 2], []] },   // Blancs gagnent ; Blancs les premiers partout
    { k: 2, p: [0, 30, 1, 0, [], 0, 0, 0, 0, [3, 0, 0, 0, 0, 0], [12, 6, 1, 3], []] },   // vainqueur inconnu : compte pour « quand », pas pour « gagne »
    { k: 3, p: [1, 50, 1, 0, [], 0, 0, 0, 0] }                                         // donnees d'avant v2.81 : ignoree
  ];
  const R = ctx._ctPremieres(L);
  assert.strictEqual(R[0].n, 3); assert.strictEqual(R[0].avec, 3); assert.deepStrictEqual(Array.from(R[0].plies), [5, 7, 3]);
  assert.strictEqual(R[0].dec, 2); assert.strictEqual(R[0].g, 2); assert.strictEqual(R[0].noirs, 2);
  assert.strictEqual(R[1].avec, 3); assert.strictEqual(R[2].avec, 1, '3 contre 1 : une seule partie'); assert.deepStrictEqual(Array.from(R[2].plies), [9], 'les Blancs (9) avant les Noirs (20)');
  assert.strictEqual(R[3].avec, 0);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(R[0].parCamp)), [null, { n: 1, g: 1 }, { n: 1, g: 1 }]);
  const P = ctx._ctRepetitions(L);
  assert.strictEqual(P.n, 3); assert.strictEqual(P.avec, 2); assert.strictEqual(P.trois, 1);
  assert.deepStrictEqual(Array.from(P.prem), [30, 12]); assert.deepStrictEqual(JSON.parse(JSON.stringify(P.cycles)), { 4: 1, 6: 1 });
  assert.deepStrictEqual(Array.from(P.finAvec), [0, 1, 0, 1]); assert.deepStrictEqual(Array.from(P.finSans), [0, 1, 0, 0]);
});

test('corpus v2.81 : avantage du trait par disposition et annees -- memes parties et memes totaux que « En bref »', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }");
  const L = ctx._cfParties(), dec = L.filter(x => x.p[0] === 1 || x.p[0] === 2);
  const T = ctx._ctTrait(L);
  assert.strictEqual(T.tout.n, dec.length); assert.strictEqual(T.tout.g, dec.filter(x => x.p[0] === 1).length);
  assert.strictEqual(T.lignes.reduce((a, t) => a + t.n, 0) + T.autres.n, T.tout.n, 'chaque partie dans une ligne');
  assert.ok(T.lignes.every(t => t.n >= 100), 'une barre par disposition assez jouee'); assert.strictEqual(T.lignes[0].d, 'belgian');
  assert.strictEqual(T.toutes.reduce((a, t) => a + t.n, 0), T.tout.n);
  const A = ctx._ctAnnees(L);
  assert.strictEqual(A.reduce((a, x) => a + x.n, 0), L.length, 'chaque partie dans une annee');
  const ans = A.map(x => x.annee); ['2016', '2017', '2026'].forEach(y => assert.ok(ans.includes(y), y));
  assert.deepStrictEqual(ans, ans.slice().sort(), 'dans l ordre');
  A.forEach(x => { assert.ok(x.dec <= x.n && x.g <= x.dec && x.six <= x.n && x.med > 0); assert.strictEqual(x.src.reduce((a, b) => a + b, 0), x.n); });
  // le filtre d'annee ne garde que cette annee
  _r63("_corpusFiltre.periode = '2017'");
  try { const A2 = ctx._ctAnnees(ctx._cfParties()); assert.strictEqual(JSON.stringify(A2.map(x => x.annee)), '["2017"]'); }
  finally { _r63("_corpusFiltre.periode = 'tout'"); }
});

test('corpus v2.81 : donnees embarquees -- premieres poussees, repetitions et coups possibles sur toutes les parties', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  const D = _r63('STATS_PARTIES'), BR = Array.from(_r63('_SB_BRANCHES'));
  D.p.forEach((p, k) => {
    assert.ok(p.length === 15 && p[9].length === 6 && p[11].length === BR.length && p[14].length === 48, 'partie ' + k + ' : relancer node tools/stats-parties.js');
    p[9].forEach((v, i) => assert.ok(v === 0 || (v >= 1 && v <= p[1] && (v % 2 === (i < 3 ? 1 : 0))), 'premiere poussee jouee par le bon camp, partie ' + k));
    if (p[10]) assert.ok(p[10][0] >= 4 && p[10][0] <= p[1] && p[10][1] >= 4 && p[10][1] % 2 === 0 && p[10][2] >= 1 && p[10][3] >= 2, 'repetition, partie ' + k);
    BR.forEach((ply, i) => assert.ok(ply > p[1] ? p[11][i] === 0 : p[11][i] > 0, 'coups possibles, partie ' + k));
  });
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }");
  const L = ctx._cfParties(), B = ctx._ctBranchement(L);
  const { poserDisposition } = require('./harness'); poserDisposition(ctx, 'belgian');
  const depart = B.depart.belgian.slice().sort((a, b) => a - b);
  assert.strictEqual(depart[0], ctx.getAllMovesForColor('black').length); assert.strictEqual(depart[depart.length - 1], depart[0], 'meme depart pour toutes');
  assert.ok(B.pts[3].med > 40 && B.pts[3].med < 90, 'au 30e demi-coup : quelques dizaines de coups');
  const R = ctx._ctRepetitions(L); assert.ok(R.avec > 0 && R.avec < R.n);
  const P = ctx._ctPremieres(L); assert.ok(P[0].avec / P[0].n > 0.9, 'presque toutes les parties ont une poussee');
});

test('corpus v2.81 : les cinq cartes en francais et en anglais, sans trou', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }");
  const avant = ctx.localStorage.getItem('abalone_lang');
  try {
    for (const lang of ['FR', 'EN']) {
      ctx.localStorage.setItem('abalone_lang', lang);
      await _dom54(async els => {
        ctx._ctRendreTout();
        ['corpus-trait', 'corpus-annees', 'corpus-premieres', 'corpus-repetitions', 'corpus-branchement'].forEach(id => {
          const h = els[id].innerHTML;
          assert.ok(h.length > 500, id + ' ' + lang); assert.doesNotMatch(h, /NaN|undefined|Infinity/, id + ' ' + lang);
        });
        if (lang === 'EN') { assert.match(els['corpus-trait'].innerHTML, /layout by layout/); assert.doesNotMatch(els['corpus-annees'].innerHTML, /Durée|Année/); }
        else assert.match(els['corpus-repetitions'].innerHTML, /Les positions répétées/);
      });
    }
  } finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
  // les barres partagent les colonnes du conteneur (v2.81) ; l'axe est une ligne de la meme grille
  const h = ctx.grBarres([{ lab: 'a', v: -3 }, { lab: 'b', v: 5 }], { min: -10, max: 10, axe: ['40 %', '50 %', '60 %'] });
  assert.match(h, /gr-axe-l/); assert.match(h, /gr-axe-m">50 %/);
  assert.match(_SRC_INDEX, /grid-template-columns:subgrid/);
});

test('v2.82 synchro : supprimee puis reimportee dans la meme milliseconde -- la partie revient (echec intermittent de la CI)', () => {
  // l'horloge figee : les deux marques tombent dans la meme milliseconde, comme sur un runner rapide
  const T = Date.parse('2026-10-26T02:32:50.000Z');
  _r63('globalThis.__vraieDate = Date; Date = class extends __vraieDate { constructor(...a){ super(...(a.length ? a : [' + T + '])); } static now(){ return ' + T + '; } }');
  try {
    assert.strictEqual(_r63('new Date().toISOString()'), '2026-10-26T02:32:50.000Z', 'horloge figee');
    const G = c => _partie62(c, { mode: 'import' });
    const A = _app62('app-A', { abaGameHistory: [G('G1'), G('G2')], abalone_progress: _prog62({}) });
    const B = _app62('app-B', { abaGameHistory: [G('G1'), G('G2')], abalone_progress: _prog62({}) });
    ctx._syncNoterSuppression(['G2'], A.st);
    A.ls.setItem('abaGameHistory', JSON.stringify([G('G1')]));
    _sync62(A, B);
    assert.strictEqual(JSON.stringify(B.lire('abaGameHistory').map(e => e.code)), '["G1"]');
    ctx._syncOublierSuppression('G2', A.st);
    const m = JSON.parse(A.ls.getItem('abaSyncSupprimees')).G2;
    assert.strictEqual(m.x, 0); assert.ok(m.d > '2026-10-26T02:32:50.000Z', 'la marque « revenue » est plus recente que la suppression');
    A.ls.setItem('abaGameHistory', JSON.stringify([G('G2'), G('G1')]));
    _sync62(A, B);
    assert.strictEqual(JSON.stringify(B.lire('abaGameHistory').map(e => e.code).sort()), '["G1","G2"]');
  } finally { _r63('Date = globalThis.__vraieDate; delete globalThis.__vraieDate'); }
  assert.notStrictEqual(_r63('new Date().toISOString()'), '2026-10-26T02:32:50.000Z', 'horloge rendue');
  // deux appareils, meme date : la partie revient, dans un sens comme dans l'autre
  const d = '2026-10-26T02:32:50.000Z', P = (x, app) => ({ format: 2, appareil: app, donnees: {}, connu: {}, supprimees: { G9: { d, x } } });
  for (const [a, b] of [[P(1, 'a'), P(0, 'b')], [P(0, 'a'), P(1, 'b')]]) {
    const f = JSON.parse(JSON.stringify(ctx._syncFusionner(a, b)));
    assert.strictEqual(f.supprimees.G9.x, 0);
  }
});


/* ─── 75. v2.83 : temps morts, sortie du corpus, positions deja vues, billes seules, contacts, avant une bille perdue ─── */

test('corpus v2.83 : chaque bille est suivie d un coup a l autre, poussees et ejections comprises', async () => {
  await ctx.ensureGameBanks();
  const B = ctx._sbBanques(), avant = JSON.stringify(ctx.board);
  try {
    for (const [s, i] of [[0, 3], [0, 1200], [1, 15], [2, 4]]) {
      const g = B[s][i], dep = ctx._sbDepart(s, g), jetons = ctx._sbJetons(s, g);
      ctx.board = Object.assign({}, dep.board);
      let id = new Map(), col = 'black', n = 0, tombees = 0, ej = 0;
      Object.keys(ctx.board).forEach(k => { if (ctx.board[k]) id.set(k, n++); });
      for (let k = 0; k < jetons.length; k++) {
        const mv = ctx.resolveAbaProToken(jetons[k], col); if (!mv) break;
        const suivi = ctx._sbDeplacerIdentites(id, mv, mv.info);
        const r = ctx.abApplyMove(mv.cells, mv.dir, col, mv.info);
        if (r.ejected) ej++; if (suivi.tombe != null) tombees++;
        id = suivi.id;
        const occupees = Object.keys(ctx.board).filter(c => ctx.board[c]).sort().join(' '), suivies = Array.from(id.keys()).sort().join(' ');
        assert.strictEqual(suivies, occupees, 'source ' + s + ' partie ' + i + ' coup ' + (k + 1));
        assert.strictEqual(new Set(id.values()).size, id.size, 'chaque numero une seule fois');
        col = col === 'black' ? 'white' : 'black';
        if (ej >= 6) break;
      }
      assert.strictEqual(tombees, ej, 'une bille tombee suivie pour chaque ejection');
    }
  } finally { ctx.board = JSON.parse(avant); }
  // seule, contacts : sur un plateau pose a la main
  ctx.board = { '4,4': 'black', '4,5': 'white', '3,3': 'white', '0,0': 'black', '0,1': 'black' };
  try {
    assert.strictEqual(ctx._sbSeule('4,4', 'black'), true);
    assert.strictEqual(ctx._sbSeule('0,0', 'black'), false, 'une voisine de sa couleur');
    assert.strictEqual(ctx._sbSeule('4,5', 'white'), true);
    assert.strictEqual(ctx._sbContacts(), 2, 'deux paires noire-blanche voisines');
  } finally { ctx.board = JSON.parse(avant); }
  // la cle d'un coup ne depend pas de l'ordre des billes
  const a = { cells: [{ r: 1, c: 2 }, { r: 1, c: 3 }], dir: { q: 1, r: 0 } }, b = { cells: [{ r: 1, c: 3 }, { r: 1, c: 2 }], dir: { q: 1, r: 0 } };
  assert.strictEqual(ctx._sbCleCoup(a), ctx._sbCleCoup(b));
});

test('corpus v2.83 : sortie du corpus et positions deja vues -- sur des parties construites a la main', () => {
  // trois parties de la meme position de depart (n), une d'une autre (m) ; positions : cle, chemin
  const R = (cles, pos, complet) => ({ complet: complet === undefined ? 1 : complet, x: { cles, pos } });
  const recs = [
    R(['a', 'b', 'c'], ['n', 'h0', 'p1', 'h1', 'p2', 'h2', 'p3', 'h3']),
    R(['a', 'b', 'd'], ['n', 'h0', 'p1', 'h1', 'p2', 'h2', 'p4', 'h4']),
    R(['e', 'f', 'g'], ['n', 'h0', 'q1', 'h5', 'p2', 'h6', 'q3', 'h7']),          // p2 au meme demi-coup, par un autre chemin
    R(['a', 'b', 'c'], ['n', 'h0', 'p1', 'h1', 'p2', 'h2', 'p3', 'h3']),          // doublon de la 1re : ne compte pas
    R(['a'], ['m', 'h0', 'p1', 'h1'])                                             // autre depart, mais p1 deja vue (meme chemin)
  ];
  const out = JSON.parse(JSON.stringify(ctx._sbPlaceDansCorpus(recs, new Set([3]))));
  assert.deepStrictEqual(out[0].slice(0, 3), [3, 2, 3], 'sort au 3e demi-coup (a, b partages avec la 2e) ; derniere position partagee : p2');
  assert.deepStrictEqual(out[1].slice(0, 3), [3, 2, 3]);
  assert.deepStrictEqual(out[2].slice(0, 3), [1, 2, 3], 'sort des le 1er coup');
  assert.deepStrictEqual(out[3], [0, 0, 0, ''], 'le doublon');
  assert.deepStrictEqual(out[4].slice(0, 3), [1, 1, 1], 'seule de son depart : sort tout de suite');
  // reperes aux demi-coups 1, 10… : la position de depart est partagee par les trois parties
  assert.strictEqual(out[0][3].charAt(0), '1'); assert.strictEqual(out[0][3].charAt(1), '.', 'partie plus courte que 10 demi-coups');
  assert.strictEqual(out[4][3].charAt(0), '0', 'depart propre a cette partie');
  // les comptes du corpus : parties completes, doublons exclus
  const avecIso = recs.map((r, k) => Object.assign({}, r, { x: Object.assign({}, r.x, { isoT: [k + 1], isoR: [2], contH: [[1, k === 0 ? 1 : 0]] }) }));
  avecIso[2].complet = 0;
  const E = JSON.parse(JSON.stringify(ctx._sbTotauxCorpus(avecIso, new Set([3]))));
  assert.strictEqual(E.isoTombe[1] + E.isoTombe[2] + E.isoTombe[5], 3, 'parties 0, 1 et 4');
  assert.strictEqual(E.isoTombe[3], 0, 'la partie incomplete ne compte pas'); assert.strictEqual(E.isoTombe[4], 0, 'ni le doublon');
  assert.deepStrictEqual(E.contacts[0], [3, 1]);
});

test('corpus v2.83 : donnees embarquees -- billes seules, place dans le corpus, comptes du corpus', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  const D = _r63('STATS_PARTIES'), BR = Array.from(_r63('_SB_BRANCHES'));
  let fins = 0, sT = 0, sR = 0;
  D.p.forEach((p, k) => {
    const iso = p[12], c = p[13], dup = ctx._sbEstDoublon(k);
    assert.strictEqual(iso.length, 11);
    assert.strictEqual(iso[2] + iso[3] + iso[6] + iso[7], p[4].length / 2, 'une bille tombee, seule ou accompagnee, par ejection -- partie ' + k);
    assert.strictEqual(iso[8], iso[2] + iso[6], 'chaque bille tombee seule ferme une periode d isolement');
    if (dup) { assert.deepStrictEqual(Array.from(c), [0, 0, 0, '']); return; }
    assert.ok(c[0] >= 0 && c[0] <= Math.min(80, p[1]) && c[1] >= 0 && c[1] <= p[1] && c[2] >= 1, 'partie ' + k);
    assert.strictEqual(c[3].length, BR.length);
    BR.forEach((b, i) => assert.strictEqual(c[3].charAt(i) === '.', b - 1 > p[1], 'reperes, partie ' + k));
    if (c[2] >= 2) assert.notStrictEqual(c[3].charAt(0), '0', 'la position de depart est partagee');
    if (p[2]) { fins += iso[10]; sT += iso[8]; sR += iso[9]; }
  });
  const E = D.ext;
  assert.strictEqual(E.isoTombe.length, 41); assert.strictEqual(E.contacts.length, 31);
  assert.strictEqual(E.isoTombe.reduce((a, b) => a + b, 0), sT, 'memes periodes finies par la chute');
  assert.strictEqual(E.isoRejoint.reduce((a, b) => a + b, 0), sR);
  assert.strictEqual(ctx._c3FinsCorpus(), fins);
  // une bille seule tombe bien plus souvent qu'une bille accompagnee ; plus de contacts, plus d'ejections
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }");
  const S = ctx._c3Seules(ctx._cfParties());
  assert.ok(S.tomS / S.expS > 3 * S.tomA / S.expA);
  const taux = c => E.contacts[c][1] / E.contacts[c][0];
  assert.ok(taux(15) > 3 * taux(3));
});

test('corpus v2.83 : avant une bille perdue -- les empreintes sont rattachees a la bonne partie et au bon camp', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  assert.ok(await ctx.ensureEmpreintesHistoriques()); await ctx.ensureEmpreintesComplement();
  const D = _r63('STATS_PARTIES'), P = _r63('EMPREINTES_HISTORIQUES');
  // la difference materielle de chaque empreinte MIGS (sur un echantillon) = celle que donnent les ejections de STATS_PARTIES
  let vus = 0;
  for (let i = 0; i < P.length && vus < 3000; i += 97) {
    const e = P[i]; if (e.s !== 'MIGS') continue;
    const p = D.p[e.g]; if (!p || !p[2]) continue;
    const s = ctx._cfScoreA(p[4], e.m + 1), diff = e.c === 'black' ? s.nb - s.nw : s.nw - s.nb;
    assert.strictEqual(Math.round(e.e.materialDiff), diff, 'empreinte ' + i);
    vus++;
  }
  assert.ok(vus > 1000);
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }; _c3AvantCache = null");
  const R = ctx._c3AvantPerte(ctx._cfParties());
  assert.ok(R && R.avant[0].n > 5000, 'des milliers de billes perdues');
  const C = Array.from(_r63('EMPREINTES_CHAMPS'));
  assert.ok(R.avant[0].z[C.indexOf('materialDiff')] < 0, 'on perd des billes quand on est deja mene');
  const h = ctx._c3HtmlAvantPerte(ctx._cfParties()); assert.doesNotMatch(h, /NaN|undefined|Infinity/); assert.match(h, /avant une bille perdue|before a lost marble/);
});

test('corpus v2.83 : les six cartes en francais et en anglais, sans trou', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }");
  const avant = ctx.localStorage.getItem('abalone_lang');
  try {
    for (const lang of ['FR', 'EN']) {
      ctx.localStorage.setItem('abalone_lang', lang);
      _r63('_c3AvantCache = null');
      await _dom54(async els => {
        ctx._c3RendreTout();
        ['corpus-tempsmorts', 'corpus-sortie', 'corpus-dejavues', 'corpus-seules', 'corpus-contacts', 'corpus-avantperte'].forEach(id => {
          const h = els[id].innerHTML;
          assert.ok(h.length > 300, id + ' ' + lang); assert.doesNotMatch(h, /NaN|undefined|Infinity/, id + ' ' + lang);
        });
        if (lang === 'EN') assert.match(els['corpus-seules'].innerHTML, /Lone marbles/); else assert.match(els['corpus-tempsmorts'].innerHTML, /Les temps morts/);
      });
    }
  } finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
});

/* ─── 76. v2.84 : les positions critiques (un seul coup evite de perdre une bille) ─── */

test('qualite v2.84 : chaque position critique notee n a vraiment qu un coup qui ne laisse pas de bille', async () => {
  assert.ok(await ctx.ensureGameBanks()); assert.ok(await ctx.ensureStatsParties()); assert.ok(await ctx.ensureQualiteCoups());
  const Q = _r63('QUALITE_COUPS'), D = _r63('STATS_PARTIES'), B = ctx._sbBanques(), NB = Q.champs.length, MAX = _r63('QC_CRIT_MAX');
  assert.strictEqual(NB, 9); assert.strictEqual(Q.crit.length, Q.p.length);
  // la liste de chaque partie : ses premieres positions critiques, autant que son compteur (au plus QC_CRIT_MAX)
  Q.p.forEach((q, k) => {
    const c = Q.crit[k];
    if (!q) { assert.strictEqual(c, 0); return; }
    let n = 0; for (let i = 0; i < 6; i++) n += q[i * NB + 6];
    let t = 0; for (let i = 0; i < 6; i++) t += q[i * NB + 7];
    assert.strictEqual(c.length / 2, Math.min(MAX, n), 'partie ' + k);
    assert.ok(t <= n);
    for (let j = 0; j < c.length; j += 2) assert.ok(c[j] >= 1 && c[j] <= D.p[k][1] && (c[j + 1] === 0 || c[j + 1] === 1));
  });
  // rejouer quelques parties jusqu'a leurs positions critiques : un seul coup sur, et le camp ne peut pas ejecter
  let k0 = 0; const debut = D.nb.map(n => { const a = k0; k0 += n; return a; });
  let verifiees = 0; const avant = JSON.stringify(ctx.board);
  try {
    for (const [s, i] of [[0, 500], [1, 900], [2, 7], [0, 1800]]) {
      const c = Q.crit[debut[s] + i]; if (!c || !c.length) continue;
      const g = B[s][i], dep = ctx._sbDepart(s, g), jetons = ctx._sbJetons(s, g);
      ctx.board = Object.assign({}, dep.board);
      let col = 'black';
      for (let k = 0; k < jetons.length; k++) {
        const legal = ctx.getAllMovesForColor(col), mv = ctx.resolveAbaProToken(jetons[k], col, legal), adv = col === 'black' ? 'white' : 'black';
        const j = c.indexOf(k + 1);
        if (j >= 0 && j % 2 === 0) {
          assert.ok(!legal.some(m => m.info && m.info.type === 'push' && m.info.ejection), 'le camp ne peut pas ejecter');
          const surs = legal.filter(m => { const u = ctx.applyMove(m, col), d = ctx._qcEjectionPossible(adv); ctx.undoMove(u); return !d; });
          assert.strictEqual(surs.length, 1, 'un seul coup sur, source ' + s + ' partie ' + i + ' demi-coup ' + (k + 1));
          assert.strictEqual(c[j + 1], ctx.canonId(surs[0]) === ctx.canonId(mv) ? 1 : 0, 'trouvee = le coup joue est le coup sur');
          verifiees++;
        }
        ctx.abApplyMove(mv.cells, mv.dir, col, mv.info);
        col = adv;
        if (k + 1 >= c[c.length - 2]) break;
      }
    }
  } finally { ctx.board = JSON.parse(avant); }
  assert.ok(verifiees >= 3, verifiees + ' positions verifiees');
});

test('qualite v2.84 : la carte des positions critiques, en francais et en anglais', async () => {
  assert.ok(await ctx.ensureStatsParties()); assert.ok(await ctx.ensureQualiteCoups());
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }");
  const L = ctx._cfParties(), r = ctx._qcAgreger(L);
  assert.ok(r.tout[6] > 1000, 'des milliers de positions critiques');
  assert.ok(ctx._qcTrouvees(r.tout) > 0 && ctx._qcTrouvees(r.tout) < 1);
  // le seul bon coup trouve ne laisse jamais d'ejection au coup suivant ; manque, la bille est parfois prise
  const pu = ctx._qcPunies(L);
  assert.strictEqual(pu.trouve[1], 0, 'trouve : aucune bille prise au coup suivant');
  assert.ok(pu.manque[1] > 0 && pu.manque[1] < pu.manque[0]);
  const E = ctx._qcExemples(L, 10); assert.strictEqual(E.length, 10);
  const Q = _r63('QUALITE_COUPS');
  E.forEach(e => { const c = Q.crit[e.k], j = c.indexOf(e.ply); assert.ok(j >= 0 && j % 2 === 0 && c[j + 1] === 0, 'une position manquee'); });
  const avant = ctx.localStorage.getItem('abalone_lang');
  try {
    for (const lang of ['FR', 'EN']) {
      ctx.localStorage.setItem('abalone_lang', lang);
      await _dom54(async els => {
        ctx._qcRendre();
        const h = els['corpus-critiques'].innerHTML;
        assert.ok(h.length > 1000); assert.doesNotMatch(h, /NaN|undefined|Infinity/);
        assert.match(h, lang === 'EN' ? /Critical positions/ : /Les positions critiques/);
        assert.match(h, /corpusRevoirA\(\d+,\d+\)/);
        assert.match(els['corpus-qualite'].innerHTML, lang === 'EN' ? /quality of moves/ : /qualité des coups/);
      });
    }
  } finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
});

/* ─── 77. v2.85 : Mes statistiques, la colonne « les gagnants » et les coups d'une seule bille (comme sur BGA) ─── */

test('mes stats v2.85 : la colonne des gagnants -- le seul camp vainqueur, memes definitions', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  const v = ctx._sbAgreger(), G = v.gagnants;
  assert.strictEqual(G.camps, v.nDecides, 'un camp vainqueur par partie au vainqueur connu');
  const somme = t => t[0] + t[1] + t[2] + t[3] + t[4];
  assert.ok(somme(G.types) < somme(v.types) && G.ej <= v.camp.ej && G.premiereN <= v.camp.premiereN);
  assert.strictEqual(G.phases.ouverture + G.phases.milieu + G.phases.finale, G.ej);
  // dans une partie gagnee a 6 billes, le vainqueur en a fait tomber 6
  const six = v.finals.reduce((a, b) => a + b, 0); assert.ok(G.ej >= 6 * six);
  // ce que montre aussi BGA : les gagnants jouent moins de coups d'une seule bille, et poussent plus
  assert.ok(G.types[0] / somme(G.types) < v.types[0] / somme(v.types));
  assert.ok(G.types[5] / somme(G.types) > v.types[5] / somme(v.types));
  const s = { carteSubies: new Array(61).fill(0), premiere: { perdue: { n: 0, g: 0 }, faite: { n: 0, g: 0 } }, sortes: [10, 20, 5, 3, 2, 12, 4, 6], byPhase: { ouverture: 1, milieu: 2, finale: 1 }, parPartie: 2, efficacite: 50, premiereEjectionMoyenne: 30 };
  const h = await _enFrancais54(() => ctx._sbHtmlPerso(s));
  assert.match(h, /Les gagnants/); assert.match(h, /Coups d’une seule bille/); assert.match(h, /Coups en ligne/);
  assert.match(h, /<span>Coups d’une seule bille<\/span><span>25[\s\u00a0]%<\/span>/, 'toi : 10 coups sur 40');
  assert.strictEqual((h.match(/sb-cmp-l sb-cmp-4/g) || []).length, 10, 'l en-tete et 9 lignes a quatre colonnes');
  assert.doesNotMatch(h, /NaN|undefined/);
});

/* ─── 78. v2.86 : matrice des 12 dimensions, dimensions au fil de la partie, point de non-retour ─── */

test('corpus v2.86 : le point de non-retour -- sur des parties construites a la main', () => {
  const pt = p => JSON.parse(JSON.stringify(ctx._cdPointPartie(p)));
  // les Noirs gagnent : 1-0 (10), rejoints 1-1 (15), puis 2-1 (20) pour de bon
  assert.deepStrictEqual(pt([1, 30, 1, 0, [10, 1, 15, 0, 20, 1]]), { ply: 20, w: 2, l: 1 });
  // les Blancs gagnent, jamais rejoints : le point est la premiere bille
  assert.deepStrictEqual(pt([2, 40, 1, 0, [5, 0, 9, 0]]), { ply: 5, w: 1, l: 0 });
  // gagne en etant mene a la fin (abandon) : pas de point ; vainqueur inconnu : rien
  assert.strictEqual(ctx._cdPointPartie([1, 30, 1, 0, [5, 0]]), null);
  assert.strictEqual(ctx._cdPointPartie([0, 30, 1, 0, [5, 1]]), null);
  // a egalite a la fin : pas de point
  assert.strictEqual(ctx._cdPointPartie([1, 30, 1, 0, [5, 1, 8, 0]]), null);
  const L = [[1, 30, 1, 0, [10, 1, 15, 0, 20, 1]], [2, 40, 1, 0, [5, 0, 9, 0]], [1, 30, 1, 0, [5, 0]], [0, 10, 1, 0, []]].map((p, k) => ({ k, p }));
  const r = JSON.parse(JSON.stringify(ctx._cdBascule(L)));
  assert.strictEqual(r.n, 3); assert.strictEqual(r.sans, 1); assert.deepStrictEqual(r.plies, [20, 5]); assert.strictEqual(r.premiere, 1);
  assert.deepStrictEqual(r.scores, { '2-1': 1, '1-0': 1 });
});

test('corpus v2.86 : matrice des correlations, dimensions au fil de la partie, en francais et en anglais', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  assert.ok(await ctx.ensureEmpreintesHistoriques()); await ctx.ensureEmpreintesComplement();
  const corr = ctx.computeDimensionCorrelations();
  const m = await _enFrancais54(() => ctx._cdMatrice(corr));
  assert.strictEqual((m.match(/<tr>/g) || []).length, 13, 'en-tete et 12 lignes');
  assert.match(m, /12\. Mobilité/); assert.doesNotMatch(m, /NaN|undefined/);
  _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout' }; _cdEvoCache = null");
  const E = ctx._cdEvolution(ctx._cfParties()), C = Array.from(_r63('EMPREINTES_CHAMPS'));
  assert.ok(E.n > 100000); assert.strictEqual(E.dims.length, 12);
  const a20 = (ch, s) => E.dims[C.indexOf(ch)][s].find(p => p[0] === 20)[1];
  assert.ok(a20('menaceRatio', 'v') < a20('menaceRatio', 'p'), 'le futur vainqueur subit moins de menaces');
  E.dims[C.indexOf('materialDiff')].v.forEach((p, i) => { if (p[0] >= 30) assert.ok(p[1] > E.dims[C.indexOf('materialDiff')].p[i][1], 'en avance au score, tranche ' + p[0]); });
  // deux series sur la meme echelle
  const g = ctx.grMultiples(0, [{ nom: 'x', pts: [[0, 1], [10, 2]], pts2: [[0, 3], [10, 1]] }], { couleurs: ['#111', '#222'] });
  assert.strictEqual((g.match(/<path /g) || []).length, 2);
  const avant = ctx.localStorage.getItem('abalone_lang');
  try {
    for (const lang of ['FR', 'EN']) {
      ctx.localStorage.setItem('abalone_lang', lang);
      _r63('_cdEvoCache = null');
      await _dom54(async els => {
        ctx._cdRendreTout();
        ['corpus-bascule', 'dims-evolution'].forEach(id => { const h = els[id].innerHTML; assert.ok(h.length > 1000, id); assert.doesNotMatch(h, /NaN|undefined|Infinity/, id + ' ' + lang); });
        assert.match(els['corpus-bascule'].innerHTML, lang === 'EN' ? /point of no return/ : /point de non-retour/);
      });
    }
  } finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
});

// ═══════════════════════════════════════════
// 79. v2.87 : bibliotheque -- les parties de MiGs citees par le blog, gardees en trace meme sans leurs coups
// ═══════════════════════════════════════════
function _biblio79(recherche, variante, longueur) {
  const els = {}, opts = [{ value: '' }];
  const origine = ctx.document.getElementById, origineCreate = ctx.document.createElement;
  els['migs-search'] = { value: recherche || '' }; els['migs-filter-length'] = { value: longueur || '' };
  els['migs-filter-variant'] = { value: variante || '', options: opts, appendChild(o){ opts.push(o); } };
  els['migs-list'] = { innerHTML: '' }; els['migs-entete'] = { textContent: '' };
  ctx.document.getElementById = id => els[id] || null;
  ctx.document.createElement = () => ({});
  try { ctx.renderMigsList(); } finally { ctx.document.getElementById = origine; ctx.document.createElement = origineCreate; }
  return { html: els['migs-list'].innerHTML, entete: els['migs-entete'].textContent };
}

test('bibliotheque v2.87-v2.92 : 40 parties de MiGs citees par le blog, dont 2 rejouables, cherchables par numero', async () => {
  assert.ok(await ctx.ensureGameBanks());
  const T = _r63('PARTIES_TRACES');
  assert.strictEqual(T.length, 40);
  assert.strictEqual(new Set(T.map(t => t[0])).size, 40, 'pas de doublon');
  T.forEach((t, i) => { assert.ok(t[0] > 0 && t[0] <= 39517, 'numero MiGs ' + t[0]); assert.ok(t[1] === '' || /^20(0[6-9]|1[0-7])-\d\d(-\d\d)?$/.test(t[1]), 'date ' + t[1]);
    if (i) assert.ok(t[0] > T[i - 1][0], 'rangees par numero'); });
  // les numeros MiGs suivent le temps : chaque date connue est entre celles des traces voisines
  const datees = T.filter(t => t[1]); datees.forEach((t, i) => { if (i) assert.ok(t[1] >= datees[i - 1][1].slice(0, t[1].length), t[0] + ' ' + t[1]); });
  // v2.89 : chaque date controlee sur nos parties MiGs voisines (le numero tombe le jour annonce)
  const M = ctx.MIGS_GAMES.map(g => [+g[0], g[1]]).sort((a, b) => a[0] - b[0]);
  T.filter(t => t[0] > M[0][0] && t[1]).forEach(t => { const av = M.filter(x => x[0] <= t[0]).pop(), ap = M.find(x => x[0] >= t[0]);
    assert.ok(av[1].slice(0, t[1].length) <= t[1] && t[1] <= ap[1].slice(0, t[1].length), t[0] + ' : ' + t[1] + ' hors de ' + av[1] + '..' + ap[1]); });
  // les deux parties presentes : memes joueurs et meme date que chez nous, avec leurs coups
  const chez = T.filter(t => ctx._ptRang(t[0]) >= 0).map(t => t[0]);
  assert.deepStrictEqual(Array.from(chez), [26599, 33170]);
  chez.forEach(n => { const t = T.find(x => x[0] === n), g = ctx.MIGS_GAMES[ctx._ptRang(n)];
    assert.deepStrictEqual([g[1], g[2], g[3]], [t[1], t[2], t[3]], 'partie ' + n); assert.ok(g[5].length > 100); });
  // la bibliotheque : la section en tete, 23 traces non cliquables, 2 qui ouvrent la partie
  const b = _biblio79();
  assert.match(b.html, /Parties de MiGs citées par le blog Abalone Online · 40 \(dont 2 avec leurs coups\)/);
  assert.strictEqual((b.html.match(/class="pt-trace pt-perdue"/g) || []).length, 38);
  assert.match(b.html, /CH4 <span style="color:var\(--muted\)">vs<\/span> floopy/); assert.match(b.html, /la plus ancienne partie complète gardée par MiGs, finie 6-4 en 73 coups · coups non retrouvés/);
  assert.strictEqual((b.html.match(/coups publiés sur le blog, pas encore repris/g) || []).length, 3);
  assert.strictEqual((b.html.match(/coups perdus/g) || []).length, 23);
  assert.match(b.html, /Marguerite irlandaise · bibliothèque des variantes du blog · coups non retrouvés/);
  assert.match(b.html, /N° 29345 · 09\/2016/);
  assert.ok(b.html.includes('loadMigsGame(' + ctx._ptRang(33170) + ')'));
  assert.match(b.html, /N° 5567 · 24\/03\/2011/); assert.match(b.html, /problème du mois « Il peut le faire ! »/);
  assert.match(b.entete, /\+ 38 citées sans leurs coups$/);
  // recherche par numero : la trace et la partie elle-meme (la liste MIGS cherche aussi le numero), avec son repere
  const r = _biblio79('33170');
  assert.match(r.html, /· 1 \(dont 1 avec leurs coups\)/);
  assert.strictEqual((r.html.match(/loadMigsGame\(/g) || []).length, 2, 'la trace et la ligne de la liste');
  assert.match(r.html, /📌/);
  assert.strictEqual((_biblio79('boulet').html.match(/class="pt-trace/g) || []).length, 6);
  assert.strictEqual((_biblio79('face à face').html.match(/class="pt-trace/g) || []).length, 1, 'recherche par le nom de la disposition');
  // le score au coup du probleme (ejections avant ce demi-coup, d'apres STATS_PARTIES)
  assert.ok(await ctx.ensureStatsParties());
  const score = (n, ply) => { const ej = _r63('STATS_PARTIES').p[ctx._ptRang(n)][4], s = [0, 0];
    for (let i = 0; i < ej.length; i += 2) if (ej[i] < ply) s[ej[i + 1] & 1]++; return s.join('-') + ' / ' + _r63('STATS_PARTIES').p[ctx._ptRang(n)][1]; };
  assert.strictEqual(score(33170, 149), '5-5 / 187', 'n° 33170, coup 75 : 5-5 comme sur le blog');
  assert.ok(_r63('STATS_PARTIES').p[ctx._ptRang(26599)][1] >= 169, 'n° 26599 : la partie va au-dela du coup 85 des Noirs');
  // filtres : la variante filtre aussi les traces ; une longueur les cache (on ne la connait pas)
  assert.strictEqual((_biblio79('', 'star').html.match(/class="pt-trace/g) || []).length, 1);
  assert.doesNotMatch(_biblio79('', 'belgian', 'short').html, /pt-trace/);
  assert.doesNotMatch(_biblio79('', 'pyramide').html, /pt-trace/);
  // en anglais
  const avant = ctx.localStorage.getItem('abalone_lang');
  try { ctx.localStorage.setItem('abalone_lang', 'EN'); assert.match(_biblio79().html, /MiGs games cited by the Abalone Online blog · 40 \(2 with their moves\)/); }
  finally { if (avant === null) ctx.localStorage.removeItem('abalone_lang'); else ctx.localStorage.setItem('abalone_lang', avant); }
});

test('bibliotheque v2.87 : les traces ne citent que des pseudos, jamais de nom reel', () => {
  const T = _r63('PARTIES_TRACES'), tout = JSON.stringify(T) + _SRC_INDEX.slice(_SRC_INDEX.indexOf('const PARTIES_TRACES'), _SRC_INDEX.indexOf('let _ptRangs'));
  ['Alfaro', 'Piat', 'Borello', _NOMS_PRIVES[0], 'Frochot'].concat(_NOMS_AUTEUR).forEach(n => assert.ok(!tout.includes(n), n));
  // aucun lien entre des comptes du meme joueur
  assert.ok(!/ocj94|spmichel|guru_ajna/i.test(tout));
  const i = _SRC_INDEX.indexOf('BIBLIOTHEQUE : LES PARTIES MIGS CITEES'), entete = _SRC_INDEX.slice(i, _SRC_INDEX.indexOf('const PARTIES_TRACES', i));
  _NOMS_AUTEUR.forEach(n => assert.ok(!entete.includes(n), 'en-tete du module'));
});

// ═══════════════════════════════════════════
// 80. v2.88 : sur le site, l'auteur signe ocj94 -- son vrai nom n'apparait nulle part
// ═══════════════════════════════════════════
test('v2.88 : le vrai nom de l auteur n apparait ni sur le site, ni dans les sources, ni dans la documentation', () => {
  const fs = require('fs'), path = require('path'), racine = path.join(__dirname, '..');
  const fichiers = require('child_process').execFileSync('git', ['ls-files'], { cwd: racine, encoding: 'utf8' }).split('\n').filter(Boolean);
  assert.ok(fichiers.includes('index.html') && fichiers.includes('ecosysteme.html') && fichiers.includes('CITATION.cff'));
  let lus = 0;
  fichiers.forEach(f => {
    let s; try { s = fs.readFileSync(path.join(racine, f), 'utf8'); } catch (e) { return; }
    if (s.indexOf('\u0000') >= 0) return;   // fichier binaire
    lus++;
    _NOMS_AUTEUR.forEach(n => assert.ok(!s.includes(n), f));
    // v2.99 : ni le nom que le site donnait a FightClub, ni son numero de telephone, sous aucune forme
    assert.ok(!_PRIVE_NOM.test(s), f + ' : nom de FightClub');
    assert.ok(!_PRIVE_TEL.test(s), f + ' : numero');
  });
  assert.ok(lus > 100);
  // le Hall of Fame et le compte de demonstration montrent le pseudo
  assert.match(_SRC_INDEX, />ocj94<\/div>/);
  assert.ok(_r63('compareProfiles').ocj94);
});

// ═══════════════════════════════════════════
// 81. v2.91 : humains et programmes -- filtre « humains contre humains », camps humains dans Mes statistiques,
//     bots marques dans la bibliotheque et dans les fichiers APGN ; les 93 parties du Yearly en APGN
// ═══════════════════════════════════════════
test('v2.91 : reconnaitre les programmes, par leur nom exact', () => {
  ['MLA (IA) - max', 'MLA (IA) - medium', 'MLA (IA) - easy', 'IA de lolo', 'π #0ABA10', 'PST-Greedy-Tom', 'PS-Random-Mover',
   'Aba-Pro 8 (IA)', 'MLAIA-max', 'IA de KAAH (niveau 3, agressive)', 'KAI++ de KAAH (niveau 8, agressif v2)'].forEach(n => assert.ok(ctx.estIA(n), n));
  ['visiteurmla', 'mlachevrie', 'Nabotléon', 'ocj94', 'boulet', 'Abadeus', 'Trainer aba', '', undefined].forEach(n => assert.ok(!ctx.estIA(n), String(n)));
});

test('v2.91 : filtre Joueurs de la page Statistiques du jeu, et vrais joueurs humains dans Mes statistiques', async () => {
  await ctx.ensureGameBanks(); assert.ok(await ctx.ensureStatsParties());
  // par banque : MiGs 1 431 parties avec une IA, PlayStrategy 73 (sur 119 depuis v3.51), reference 8, AbalOnline aucune (ses bots ne sont pas connus)
  const D = _r63('STATS_PARTIES'), par = [[0, 0], [0, 0], [0, 0], [0, 0]];
  D.p.forEach((p, k) => { par[ctx._cfSourceDe(k, D)][ctx._cfCampsIA(k) ? 1 : 0]++; });
  assert.deepStrictEqual(par[0], [1158, 1431]); assert.strictEqual(par[1][1], 0); assert.deepStrictEqual(par[2], [46, 73]);   // v3.33 : + 15 amicales entre humains ; v3.51 : + 11 du championnat du monde assert.deepStrictEqual(par[3], [0, 8]);
  const avant = JSON.stringify(_r63('_corpusFiltre'));
  try {
    _r63("_corpusFiltre = { source: 'tout', dispo: 'tout', longueur: 'tout', periode: 'tout', joueurs: 'humains' }");
    const H = ctx._cfParties(); assert.strictEqual(H.length, 2761); assert.ok(H.every(x => !ctx._cfCampsIA(x.k)));
    _r63("_corpusFiltre.joueurs = 'ia'");
    const I = ctx._cfParties(); assert.strictEqual(I.length, 1512); assert.ok(I.every(x => ctx._cfCampsIA(x.k)));
    const barre = await _enFrancais54(() => ctx._cfBarre());
    assert.match(barre, /humains contre humains \(2761\)/); assert.match(barre, /avec un programme \(1512\)/); assert.match(barre, /Programmes reconnus/);
    assert.match(barre, /corpusFiltrer\(\\?'joueurs\\?',\\?'tout\\?'\)/, 'le bouton Tout le corpus remet aussi les joueurs');
    _r63("_corpusFiltre.joueurs = 'tout'"); assert.strictEqual(ctx._cfActif(), null);
  } finally { _r63('_corpusFiltre = ' + avant); }
  // Mes statistiques : toutes les parties, mais pas le camp des programmes
  const tous = ctx._sbAgreger(), h = ctx._sbAgreger(_r63('SB_CAMPS_HUMAINS'));
  assert.strictEqual(h.nComplets, tous.nComplets); assert.strictEqual(tous.camp.camps, 2 * tous.nComplets);
  assert.strictEqual(h.camp.camps, 7011, '8 546 camps (v3.33 : + 15 parties amicales ; v3.51 : + 11 du championnat du monde) moins les 1 535 tenus par un programme');
  assert.ok(h.gagnants.camps < tous.gagnants.camps && h.camp.ej < tous.camp.ej);
  const s = (v, i) => v.types[i] / (v.types[0] + v.types[1] + v.types[2] + v.types[3] + v.types[4]);
  assert.ok(Math.abs(s(h, 0) - s(tous, 0)) > 0.001, 'les parts changent sans MLA');
  const html = await _enFrancais54(() => ctx._sbHtmlPerso({ parPartie: 2, sortes: [10, 5, 3, 2, 1, 4, 3, 6], byPhase: { ouverture: 1, milieu: 2, finale: 3 } }));
  assert.match(html, /sans le camp des programmes \(7[\s  ]?011 camps humains\)/);
});

test('v2.91 : la bibliotheque marque les programmes 🤖', async () => {
  assert.ok(await ctx.ensureGameBanks());
  const b = _biblio79('MLA (IA) - max');
  assert.match(b.html, /MLA \(IA\) - max <span title="Programme \(IA\)">🤖<\/span>/);
  assert.doesNotMatch(_biblio79('visiteurmla').html, /🤖/);
  assert.match(_biblio79('KAAH').html, /🤖/, 'parties de reference');
});

test('v2.91 : fichiers APGN -- les 93 parties du Yearly et les programmes, identiques a ce que produit l outil', () => {
  const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
  const racine = path.join(__dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'apgn-'));
  try {
    for (const [src, f] of [['ps', 'playstrategy-yearly-2026.apgn'], ['ps-cm', 'playstrategy-championnat-2026.apgn'], ['ps-autres', 'playstrategy-parties.apgn'], ['migs', 'migs-2016-2017.apgn']]) {
      const sortie = execFileSync(process.execPath, [path.join(racine, 'tools', 'to-apgn.js'), '--source', src, '--out', path.join(tmp, f)], { encoding: 'utf8', timeout: 240000 });
      assert.match(sortie, /parties rejetees  : 0/, src);
      assert.ok(fs.readFileSync(path.join(tmp, f), 'utf8') === fs.readFileSync(path.join(racine, 'games', f), 'utf8'), 'games/' + f + ' a jour');
    }
    const ps = fs.readFileSync(path.join(racine, 'games', 'playstrategy-yearly-2026.apgn'), 'utf8');
    assert.strictEqual((ps.match(/^\[Event /gm) || []).length, 93);
    assert.strictEqual((ps.match(/^\[Notation "Aba-Pro"\]$/gm) || []).length, 93);
    assert.strictEqual((ps.match(/^\[(Black|White)Type "program"\]$/gm) || []).length, 73);
    assert.strictEqual((ps.match(/^\[Termination "Au score"\]$/gm) || []).length, 86);
    const mi = fs.readFileSync(path.join(racine, 'games', 'migs-2016-2017.apgn'), 'utf8');
    assert.strictEqual((mi.match(/^\[(Black|White)Type "program"\]$/gm) || []).length, 1454);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

// ═══════════════════════════════════════════
// 82. v2.93 : 36 positions du blog Abalone Online relevees par gym-abalone
// ═══════════════════════════════════════════
test('v2.93 : Corners et Duel sont identiques aux positions de depart des vraies parties AbalOnline', async () => {
  assert.ok(await ctx.ensureGameBanks());
  // les 12 symetries de l'hexagone, avec ou sans echange des couleurs
  const pos = (noir, blanc) => { const m = {}; noir.forEach(p => m[p[0] + ',' + p[1]] = 'black'); blanc.forEach(p => m[p[0] + ',' + p[1]] = 'white'); return m; };
  const egales = (A, B) => { const inv = { black: 'white', white: 'black' }; let f = p => p;
    for (let i = 0; i < 6; i++) { for (const t of [f, p => _reflF(f(p))]) for (const echange of [false, true]) {
        if (Object.keys(A).length !== Object.keys(B).length) return false;
        if (Object.entries(A).every(([q, v]) => B[_cleF(t(_cubeF(q)))] === (echange ? inv[v] : v))) return true; }
      const g = f; f = p => _rotF(g(p)); }
    return false; };
  for (const k of ['corners', 'duel']) {
    const departs = [...new Set(ctx.AO_GAMES.filter(g => g[4] === k).map(g => g[5]))];
    assert.ok(departs.length >= 2, k);
    const L = ctx.LAYOUTS[k], ref = pos(L.black, L.white);
    departs.forEach(d => { const [n, b] = d.split(',').map(s => (s.slice(1).match(/[a-i][1-9]/g) || []).map(c => { const q = ctx.abaproToRc(c); return [q.r, q.c]; }));
      assert.ok(egales(pos(n, b), ref), k + ' : ' + d); });
  }
  assert.strictEqual(ctx.LAYOUTS.corners.black.length, 13, 'Corners : 13 billes par camp, comme sur AbalOnline');
});

test('v2.93-v2.94 : les 37 positions ajoutees -- fiche, menu, libelle, cases valides ; les parties en trace retrouvent leur disposition', () => {
  const ajout = ['aliennage', 'april_fish', 'boutonniere', 'damier', 'corners', 'cross', 'coeurs_croises', 'crown', 'def_or_attack', 'domination_vs_daisy', 'duel',
    'forcing', 'fracture', 'king_cake', 'horseshoes', 'infiltralien', 'infiltration', 'intimidation', 'irish_daisy', 'robot', 'labyrinth', 'mosaic', 'mquorric',
    'neko', 'oath', 'octopus', 'scottish_daisy', 'sibe', 'slaloms', 'snowflake', 'araignee', 'tinsels', 'trench', 'true_daisy', 'wheel', 'xmas_star', 'the_arrow'];
  assert.strictEqual(ajout.length, 37); assert.strictEqual(Object.keys(ctx.LAYOUTS).length, 189);   // v3.01 : + 60 inventes ; v3.02 : + 20 ; v3.04 : + 49
  const fiches = Object.values(ctx.VARIANTE_DISPOSITION);
  ajout.forEach(k => { const L = ctx.LAYOUTS[k]; assert.ok(L, k);
    [...L.black, ...L.white].forEach(([r, c]) => assert.ok(r >= 0 && r < 9 && c >= 0 && c < ctx.ROWS[r], k + ' ' + r + ',' + c));
    assert.ok(fiches.includes(k), 'fiche ' + k); assert.ok(_r63('HEAT_VARIANT_LABEL')[k], 'libelle ' + k); assert.ok(_r63('HEAT_VARIANTS').includes(k), 'carte de chaleur ' + k);
    const id = Object.keys(ctx.VARIANTE_DISPOSITION).find(i => ctx.VARIANTE_DISPOSITION[i] === k);
    assert.match(_carte(id).desc, /gym-abalone/); });
  // les ecartees ne sont pas la (a une bille pres, ou billes inegales)
  ['snakes_variation', 'food_mill', 'windmill'].forEach(k => assert.ok(!ctx.LAYOUTS[k], k));
  // v2.94 : l'image « Abalone snakes variation » de Wikipedia = notre snakes_variant ; gym-abalone lui avait fait perdre la bille noire r5 c5
  const sv = ctx.LAYOUTS.snakes_variant, cles = l => l.map(p => p[0] + ',' + p[1]).sort().join(' ');
  assert.strictEqual(cles(sv.black), cles([[0,0],[0,1],[0,2],[0,3],[0,4],[1,0],[2,0],[3,0],[4,1],[5,1],[5,2],[5,3],[5,4],[5,5]]));
  assert.strictEqual(cles(sv.white), cles([[3,2],[3,3],[3,4],[3,5],[3,6],[4,7],[5,7],[6,6],[7,5],[8,0],[8,1],[8,2],[8,3],[8,4]]));
  // The Arrow, lue sur l'image de Wikipedia, rangee par rangee depuis le haut
  assert.strictEqual(cles(ctx.LAYOUTS.the_arrow.black), cles([[0,0],[0,1],[1,0],[1,1],[2,2],[3,3],[3,4],[4,3],[5,4],[6,4],[7,4],[7,5],[8,3],[8,4]]));
  assert.strictEqual(cles(ctx.LAYOUTS.the_arrow.white), cles([[0,2],[0,3],[2,0],[2,3],[2,4],[3,0],[3,2],[4,2],[4,4],[4,5],[5,3],[6,5],[7,3]]));
  // licence MIT de la source, embarquee avec les donnees
  assert.ok(_SRC_INDEX.includes('Copyright (c) 2021 Nicolas Larue'));
  // les parties MiGs en trace : leur disposition est maintenant jouable
  const T = _r63('PARTIES_TRACES');
  [[427, 'irish_daisy'], [614, 'coeurs_croises'], [2218, 'damier'], [10537, 'def_or_attack'], [21470, 'araignee'], [29333, 'aliennage'], [29713, 'boutonniere']]
    .forEach(([n, k]) => { const t = T.find(x => x[0] === n); assert.strictEqual(t[4], k, String(n)); assert.ok(ctx.LAYOUTS[k]); });
});

// ═══════════════════════════════════════════
// 83. v2.95 : ressources -- page du wiki, annuaire de l'Ecosysteme, noms et codes des variantes de MiGs
// ═══════════════════════════════════════════
test('v2.95 : la page Ressources du wiki, l annuaire de l Ecosysteme, les noms MiGs des positions', () => {
  const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  for (const [page, home] of [['docs-fr/Ressources.fr.md', 'docs-fr/Home.fr.md'], ['docs-en/Ressources.en.md', 'docs-en/Home.en.md']]) {
    const s = R(page); assert.match(R(home), /Ressources\.(fr|en)\.md/, home);
    ['playstrategy.org', 'icga.org', 'boardgamearena', 'gym-abalone', 'KAAH', 'MQuorric1', 'INFATION'].forEach(t => assert.ok(s.includes(t), page + ' : ' + t));
    // la liste des codes de MiGs : 42 variantes, chacune dans une case du tableau
    const codes = '69 ALC ALG ALN ALT AR BOUT CC CENT COUR CRX DA DoA DOM DUEL DvsM ET F2F FOR FUJI INFALIEN INFATION INTI LAB MA MB MF MH MI MO MQ MS PVR PYRA ROBOT ROUE SNK SNKV ST TRA VM WALL'.split(' ');
    assert.strictEqual(codes.length, 42);
    codes.forEach(c => assert.ok(s.includes('| ' + c + ' |'), page + ' : code ' + c));
  }
  const eco = R('ecosysteme.html');
  assert.match(eco, /id:'playstrategy'/); assert.match(eco, /id:'kaah'/); assert.match(eco, /class="annu"/);
  assert.doesNotMatch(eco, /novembre 2020/, 'abal.online : ses parties commencent le 31 juillet 2020');
  // aucun courriel ne fuit de la liste de FightClub
  [eco, R('docs-fr/Ressources.fr.md'), R('docs-en/Ressources.en.md'), _SRC_INDEX].forEach(t => assert.doesNotMatch(t, /fightclub\d*@/i));
  // les positions qui figurent dans la liste de MiGs portent son nom et son code
  const nomMiGs = { crown: 'Couronne', cross: 'Croix', trench: 'Tranchée', wheel: 'Roue', octopus: 'Pieuvre', true_daisy: 'Vraie marguerite', robot: 'Je suis un robot' };
  for (const [k, n] of Object.entries(nomMiGs)) { const id = Object.keys(ctx.VARIANTE_DISPOSITION).find(i => ctx.VARIANTE_DISPOSITION[i] === k);
    assert.strictEqual(_carte(id).name, n, k); assert.strictEqual(_r63('HEAT_VARIANT_LABEL')[k], n, k); assert.match(_carte(id).desc, /liste des variantes du serveur MiGs, sous le code « [A-Za-z]+ »/, k); }
  assert.strictEqual(Object.values(ctx.VARIANTE_DISPOSITION).filter(k => /sous le code « /.test(_carte(Object.keys(ctx.VARIANTE_DISPOSITION).find(i => ctx.VARIANTE_DISPOSITION[i] === k)).desc)).length, 23);
  assert.match(_carte('sibe').desc, /départ à 15 billes, impossible avec un seul jeu/);
});

test('v2.96 : la regle de securite laisse lire PlayStrategy, et lui seul ; la page Architecture le dit', async () => {
  const m = _SRC_INDEX.match(/Content-Security-Policy" content="([^"]*)"/); assert.ok(m);
  const cs = m[1].split(';').map(x => x.trim()).find(x => x.indexOf('connect-src') === 0);
  assert.strictEqual(cs, "connect-src 'self' https://playstrategy.org https://cdn.jsdelivr.net https://unpkg.com");   // v3.16 : les deux CDN, pour les bibliotheques verifiees
  await _enFrancais54(() => _dom54(async els => { ctx.renderArchiPage(); const h = els['archi-diagrams'].innerHTML;
    assert.match(h, /vérifiées contre le code en v2\.96/); assert.match(h, /méthode Texel a appris sur 15[\s\u00a0\u202f]036 positions/);
    assert.match(h, /Humains ou programmes/); assert.match(h, /gym-abalone/); assert.match(h, /seul site extérieur/); }));
});

/* ─── 84. Notations historiques (v2.97) : Marc Ghigou 1989 et 1990, le principe de Michael Frank ─── */
const _AP84 = s => ctx.abaproToRc(s);
const _DIR84 = { E: { q: 1, r: 0 }, O: { q: -1, r: 0 }, NO: { q: 0, r: -1 }, NE: { q: 1, r: -1 }, SE: { q: 0, r: 1 }, SO: { q: -1, r: 1 } };
/* Rejoue une partie publiee avec le vrai moteur : chaque jeton doit etre le SEUL coup legal qui s'ecrive ainsi.
   ecrit(m, couleur, rang) -> liste des ecritures admises pour le coup m. Rend les instantanes (comme boardSnapshots). */
function _rejouer84(dispo, coups, ecrit) {
  require('./harness').poserDisposition(ctx, dispo);
  const cpt = { black: 0, white: 0 }, snaps = [];
  for (const [couleur, jeton] of coups) {
    const ej = m => !!(m.info.type === 'push' && m.info.ejection);
    const ok = ctx.getAllMovesForColor(couleur).filter(m => ecrit(m, couleur, ej(m) ? cpt[couleur] + 1 : 0).includes(jeton));
    assert.strictEqual(ok.length, 1, jeton + ' : ' + ok.length + ' coup(s) legal(aux) s\'ecrivent ainsi');
    const m = ok[0];
    ctx.applyMove(m, couleur);
    if (ej(m)) cpt[couleur]++;
    snaps.push({ color: couleur, capturedByBlack: cpt.black, capturedByWhite: cpt.white, moveInfo: { cells: m.cells, dir: m.dir, type: m.info.type, ejection: ej(m) } });
  }
  return snaps;
}
const _g90 = (m, c) => [ctx.moveToGHIGOU90(m.cells, m.dir, m.info.type, !!(m.info.type === 'push' && m.info.ejection))];
const _g89 = (m, c, rang) => [ctx.moveToGHIGOU89(m.cells, m.dir, m.info.type, !!(m.info.type === 'push' && m.info.ejection), rang, c)];

test('v2.97 Ghigou : les tables -- 61 noms distincts par systeme, 24 lettres sans W, les cases des articles', () => {
  const T = ctx._ghTables();
  assert.strictEqual(T.cases.length, 61);
  assert.strictEqual(new Set(Object.values(T.nom90)).size, 61);
  assert.strictEqual(new Set(Object.values(T.nom89)).size, 61, 'deux cases portent le meme nom en 1989');
  assert.strictEqual(Object.keys(T.lettre).length, 24);
  assert.strictEqual(Object.values(T.lettre).sort().join(''), 'ABCDEFGHIJKLMNOPQRSTUVXY', 'pas de W');
  const n89 = s => { const x = _AP84(s); return ctx.caseGhigou89(x.r, x.c); }, n90 = s => { const x = _AP84(s); return ctx.caseGhigou90(x.r, x.c); };
  // les coins, le bord de Noir et celui de Blanc
  assert.deepStrictEqual(['a1', 'a5', 'e9', 'i9', 'i5', 'e1'].map(n89), ['A', 'E', 'I', 'M', 'Q', 'U']);
  assert.deepStrictEqual(['a2', 'a3', 'a4', 'i8', 'i7', 'i6', 'b1', 'c1', 'd1'].map(n89), ['B', 'C', 'D', 'N', 'O', 'P', 'Y', 'X', 'V']);
  // n° 1 : « Noir se note BD », « la position centrale se nomme AE », figures 4 a 6 ; la partie d'exemple : MO, MN
  assert.deepStrictEqual(['c4', 'e5', 'g4', 'd6', 'g8', 'c3', 'g7', 'h8'].map(n89), ['BD', 'AE', 'RS', 'FH', 'KL', 'AC', 'MO', 'MN']);
  // les medianes : une base de depart (AE, MQ) l'emporte, sinon l'alphabet (FI en e6, OQ en g5 : la solution de 1990)
  assert.deepStrictEqual(['b2', 'b5', 'e6', 'g5', 'f6', 'e3'].map(n89), ['AB', 'DE', 'FI', 'OQ', 'MP', 'UX']);
  // 1990 : rangees depuis la base de Noir, cases depuis l'Ouest ; E2 et F1 sur la meme transversale (le defaut releve par le blog)
  assert.deepStrictEqual(['a1', 'a5', 'e1', 'e9', 'f2', 'i5', 'i9'].map(n90), ['A1', 'A5', 'E1', 'E9', 'F1', 'I1', 'I5']);
  assert.strictEqual(ctx.coordToABAPRO(_AP84('e2').r, _AP84('e2').c).slice(1), '2');
  assert.strictEqual(n90('e2') + n90('f2'), 'E2F1');
});

test('v2.97 Ghigou 1990 : la partie de Jeux & Strategie n° 7 se rejoue, coup pour coup, et se recopie a l\'identique', () => {
  const pub = '1/A1-B2/I5-H5 2/B2-C3/I4-H5 3/A2-B3/I3-H4 4/A3-B4/H3-G4 5/C5-D5/H4-G4';
  const coups = pub.split(' ').flatMap(t => { const p = t.split('/'); return [['black', p[1]], ['white', p[2]]]; });
  const snaps = _rejouer84('standard', coups, _g90);
  assert.strictEqual(ctx.partieGhigou('ghigou90', snaps), pub);
  assert.strictEqual(_r63('GH_EXEMPLE_1990'), pub);
  // les deux coups en fleche de l'article, et l'ejection
  assert.strictEqual(ctx.moveToGHIGOU90(['c3', 'c4', 'c5'].map(_AP84), _DIR84.NE, 'broadside', false), 'C3-D4, D5, D6');
  assert.strictEqual(ctx.moveToGHIGOU90(['h6', 'h5'].map(_AP84), _DIR84.SE, 'broadside', false), 'H2-G3, G4');
  assert.strictEqual(ctx.moveToGHIGOU90(['e4'].map(_AP84), _DIR84.NO, 'push', true), 'E4-F3 (e)');   // e4 vers f4 en Aba-Pro : F3, le defaut des transversales
});

test('v2.97 Ghigou 1989 : la partie de Jeux & Strategie n° 1 se rejoue (pas de W, medianes comme les exemples)', () => {
  const pub = '1) A-M, MO-AYX ; 2) B-L, MN-AYX ; 3) AB-M, M-AYX ; 4) Y-N, P-V ; 5) D-J';
  const coups = pub.split(' ; ').flatMap(t => { const p = t.replace(/^\d+\) /, '').split(', '); return p.map((x, i) => [i ? 'white' : 'black', x]); });
  const snaps = _rejouer84('standard', coups, _g89);
  assert.strictEqual(ctx.partieGhigou('ghigou89', snaps), pub);
  assert.strictEqual(_r63('GH_EXEMPLE_1989'), pub);
  // figures 4 a 6 : FH-P (une bille), KL-B (en ligne), AC-SR (en fleche), AC-S (eI) : le rang de l'ejection, romain pour Noir
  assert.strictEqual(ctx.moveToGHIGOU89(['d6'].map(_AP84), _DIR84.NO, 'move', false), 'FH-P');
  assert.strictEqual(ctx.moveToGHIGOU89(['g8', 'f7'].map(_AP84), _DIR84.SO, 'move', false), 'KL-B');
  assert.strictEqual(ctx.moveToGHIGOU89(['c4', 'c3'].map(_AP84), _DIR84.NO, 'broadside', false), 'AC-SR');
  assert.strictEqual(ctx.moveToGHIGOU89(['c3', 'd3'].map(_AP84), _DIR84.NO, 'push', true, 1, 'black'), 'AC-S (eI)');
  assert.strictEqual(ctx.moveToGHIGOU89(['g8'].map(_AP84), _DIR84.SO, 'push', true, 4, 'black'), 'KL-B (eIV)');
  assert.strictEqual(ctx.moveToGHIGOU89(['g8'].map(_AP84), _DIR84.SO, 'push', true, 2, 'white'), 'KL-B (e2)');
});

test('v2.97 Ghigou 1989 : les 17 premiers coups de la solution publiee dans Jeux & Strategie n° 6 se rejouent', () => {
  // L'exercice : Noir joue seul, les 14 blanches ne bougent pas. Le magazine nomme parfois l'AUTRE bout d'un coup
  // en fleche (DE-JKL, JK-TU) : on admet les deux bouts, c'est le flou du systeme. Les ejections y sont notees (e).
  const sol = 'A-M;AB-M;AC-M;BD-L;DE-JKL;F-IJK;G-IJK;H-N;HI-N (e);MN-H;AD-M;AE-M (e);JK-TU;GI-O (e);JL-L (e);L-I;K-S'.split(';');
  const ecrit = m => {
    const ej = !!(m.info.type === 'push' && m.info.ejection), suf = ej ? ' (e)' : '';
    if (m.info.type !== 'broadside') return [ctx.moveToGHIGOU89(m.cells, m.dir, m.info.type, false) + suf];
    const o = ctx._ghOrdre(m.cells);
    return [ctx._ghEcrire89(o, m.dir), ctx._ghEcrire89(o.slice().reverse(), m.dir)];
  };
  const snaps = _rejouer84('standard', sol.map(t => ['black', t]), ecrit);
  assert.strictEqual(snaps.filter(s => s.moveInfo.ejection).length, 4);
  // ce que l'on ecrit, nous : l'extremite dont le nom vient en premier
  assert.strictEqual(ctx.moveToGHIGOU89(snaps[4].moveInfo.cells, snaps[4].moveInfo.dir, 'broadside', false), 'BE-LKJ');
  assert.strictEqual(ctx.moveToGHIGOU89(snaps[5].moveInfo.cells, snaps[5].moveInfo.dir, 'broadside', false), 'F-IJK');
});

test('v2.97 Ghigou : dans une position, aucune des deux notations ne confond deux coups legaux ; P-FE vise deux groupes, jamais ensemble', () => {
  require('./harness').poserDisposition(ctx, 'belgian');
  let col = 'black', vus = 0;
  for (let i = 0; i < 60; i++) {
    const ms = ctx.getAllMovesForColor(col), s90 = new Set(), s89 = new Set();
    ms.forEach(m => { const a = _g90(m)[0], b = _g89(m, col, 1)[0]; assert.ok(!s90.has(a), a); assert.ok(!s89.has(b), b); s90.add(a); s89.add(b); vus++; });
    ctx.applyMove(ms[(i * 7919) % ms.length], col); col = col === 'black' ? 'white' : 'black';
  }
  assert.ok(vus > 3000, vus);
  // sur le papier, P-FE vise i5-i6 ou i6-h5 vers le sud-est ; les deux ne sont jamais legaux ensemble (h5 serait a la fois plein et vide)
  const aba = [];
  for (const noires of [[[0, 0], [0, 1]], [[0, 1], [1, 1]]]) {
    require('./harness').poserCases(ctx, noires, []);
    const fe = ctx.getAllMovesForColor('black').filter(m => _g89(m, 'black', 0)[0] === 'P-FE');
    assert.strictEqual(fe.length, 1); aba.push(ctx.moveToABAPRO(fe[0].cells, fe[0].dir, fe[0].info.type));
  }
  assert.notStrictEqual(aba[0], aba[1]);
  require('./harness').poserCases(ctx, [[0, 0], [0, 1], [1, 1]], []);
  assert.strictEqual(ctx.getAllMovesForColor('black').filter(m => _g89(m, 'black', 0)[0] === 'P-FE').length, 1);
});

test('v2.97 Ghigou : le reglage, la ligne sous le coup, la fenetre, les Parametres et le wiki', async () => {
  const avant = ctx.notationHistorique;
  try {
    const mi = { cells: ['c3', 'd3'].map(_AP84), dir: _DIR84.NO, type: 'push', ejection: true };
    ctx.notationHistorique = '';
    assert.strictEqual(ctx.ligneNotationHistorique(mi, 'black', 1), '');
    ctx.notationHistorique = 'ghigou89';
    assert.match(ctx.ligneNotationHistorique(mi, 'black', 1), /class="move-hist"[^>]*>AC-S \(e/);
    ctx.notationHistorique = 'ghigou90';
    assert.match(ctx.ligneNotationHistorique(mi, 'black', 1), />C3-D3 \(e\)</);
    ctx.choisirNotationHistorique('nimporte');
    assert.strictEqual(ctx.notationHistorique, '');
    assert.strictEqual(ctx.localStorage.getItem('abalone_notation_historique'), '');
  } finally { ctx.notationHistorique = avant; }
  await _enFrancais54(() => _dom54(async els => {
    ctx.renderNotationsHistoriques(); const h = els['nh-contenu'].innerHTML;
    assert.strictEqual((h.match(/<svg /g) || []).length, 2);
    assert.strictEqual((h.match(/<circle /g) || []).length, 122);
    ['Marc Ghigou', 'Hemgé', 'Michael Frank', 'groups.csail.mit.edu/medg/ftp/abalone', 'n° 1 (octobre 1989)', 'n° 7 (mai-juin 1990)', 'AYX', 'C3-D4, D5, D6', 'E2 et F1']
      .forEach(t => assert.ok(h.includes(t), t));
  }));
  // Parametres : le choix et le bouton ; la fenetre existe ; les traductions
  assert.match(_SRC_INDEX, /id="settings-notation-historique"[^]*?value="ghigou90"[^]*?value="ghigou89"/);
  assert.match(_SRC_INDEX, /id="modal-notations-historiques"[^]*?id="nh-contenu"/);
  assert.match(_SRC_INDEX, /data-click="ouvrirNotationsHistoriques\(\)"/);
  assert.strictEqual(_r63("I18N_EN['Notation historique']"), 'Historical notation');
  // la base de connaissances et le wiki
  assert.match(_r63("ABALONE_KB_TOPICS.find(e => e.id === 'notation').a"), /Marc Ghigou/);
  const fs = require('fs'), path = require('path');
  for (const [f, mots] of [['docs-fr/Ressources.fr.md', ['## 9. Les systèmes de notation', 'Hemgé', 'Michael Frank', 'LMU', 'OKUN', 'sans W']],
    ['docs-en/Ressources.en.md', ['## 9. Notation systems', 'Hemgé', 'Michael Frank', 'LMU', 'OKUN', 'no W']]]) {
    const s = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); mots.forEach(t => assert.ok(s.includes(t), f + ' : ' + t));
  }
});

/* ─── 85. La notation de Saab (v2.98) : le code de position de KAAH, sa posRef, ses fichiers de partie ─── */
test('v2.98 Saab : le code se relit -- les exemples de Saab, les 60 dispositions, et les codes faux refuses', () => {
  const mb = ctx.lireCodePosition('0a12b123c23g78h789i89_0a45b456c56g45h456i56');
  assert.ok(mb); assert.strictEqual(mb.ejNoires, 0);
  const b = {}; ctx.LAYOUTS.belgian.black.forEach(p => { b[p[0] + ',' + p[1]] = 'black'; }); ctx.LAYOUTS.belgian.white.forEach(p => { b[p[0] + ',' + p[1]] = 'white'; });
  assert.deepStrictEqual(Object.keys(mb.plateau).sort(), Object.keys(b).sort());
  Object.keys(b).forEach(k => assert.strictEqual(mb.plateau[k], b[k]));
  const ms = ctx.lireCodePosition('5a12b123c23g78h789i89_5a45b456c56g45h456i56');   // la mort subite de Saab : 5 billes deja perdues
  assert.strictEqual(ms.ejNoires + ms.ejBlanches, 10); assert.strictEqual(Object.keys(ms.plateau).length, 28);
  for (const k of Object.keys(ctx.LAYOUTS)) {
    const p = {}; ctx.LAYOUTS[k].black.forEach(q => { p[q[0] + ',' + q[1]] = 'black'; }); ctx.LAYOUTS[k].white.forEach(q => { p[q[0] + ',' + q[1]] = 'white'; });
    const code = ctx.codePosition(p, 1, 2), L = ctx.lireCodePosition(code);
    assert.ok(L, k); assert.strictEqual(ctx.codePosition(L.plateau, L.ejNoires, L.ejBlanches), code, k);
  }
  ['', '0a12', 'a12_0b3', '0a9_0b1', '0a11_0b1', '0a1_0a1', '0j1_0a1', '10a1_0b1'].forEach(c => assert.strictEqual(ctx.lireCodePosition(c), null, c));
  assert.ok(ctx.lireCodePosition('  0a1_0i9 '), 'les espaces autour ne genent pas');
});

test('v2.98 Saab : la posRef et le code_permut sont ceux de KAAH (vecteurs calcules par son propre code)', () => {
  // [position, posRef, code_permut_Ref_Orig] -- positionCanonique de KAAH (moteur/permutations.js), 30/10/2026
  const V = [['0a1345b123456c2467_0f45g36h456789i6789', '0a1234b123456c47d56_0g3468h456789i5679', 103],
    ['0a2b123c23d4f789g7h89i8_0a345b56c45g45h567i56', '0a123b12c34g78h678i89_0a4b456c56d5f234g5h45i6', 107],
    ['0b12c123d23e78f9g78h78_0b56c567d67f345g36h5i5', '0a13b24c4d34g67h678i78_0c67d2678e2378f3g5h45', 102],
    ['0d2e24f256g36h567i569_0a45b2346c7d458e68f8g8', '0a1234b15c26d2457e24_0e69f5678g48h589i679', 105],
    ['0a5b45c56d5f5g56h456i56_0b3d36e2356f34g7h7i78', '0a12b123c34d4f6g78h78i9_0a34b4c5d23e2356f47h6', 10],
    ['0a1b1c12d23e46f89g679h9_0b6c567d578f245g34i56', '0a123b34c4d5f57g7h6i678_0b6c7d67e3469f239g34h4', 6],
    ['0b135c124d5g78h569i89_0a45b246c56e23f5h48i56', '0a12b135c23e78f6h59i89_0b246c467d4g45h478i56', 107],
    ['0a12b123c23g78h789i89_0a45b456c56g45h456i56', '0a12b123c23g78h789i89_0a45b456c56g45h456i56', 0],
    ['5a12b123c23g78h789i89_5a45b456c56g45h456i56', '5a12b123c23g78h789i89_5a45b456c56g45h456i56', 0],
    ['0e5_0e6', '0d4_0e5', 104], ['2a1b2_0e567', '0c3d4e5_2e89', 108], ['3c34d5_1a1i9h89', '1a12b2i9_3e6f7g7', 109]];
  V.forEach(([c, ref, n]) => { const r = ctx.posRefKAAH(c); assert.strictEqual(r.posRef, ref, c); assert.strictEqual(r.codePermut, n, c); });
  // la regle de Saab : le camp qui a le plus de billes passe devant ; la posRef est l'une des 24 permutations affichees
  const r = ctx.posRefKAAH('2a1b2_0e567'); assert.strictEqual(r.inverses, true); assert.strictEqual(r.posRef.split('_')[0], '0c3d4e5');
  for (const [c] of V) {
    const L = ctx.lireCodePosition(c), P = ctx.permutationsPosition(L.plateau, L.ejNoires, L.ejBlanches);
    assert.ok(P.permut.concat(P.camp).some(x => x.code === P.posRef), c);
    assert.strictEqual(ctx.posRefKAAH(P.posRef).posRef, P.posRef, 'une posRef est sa propre posRef');
  }
  assert.strictEqual(ctx.posRefKAAH('0a9_0b1'), null);
});

test('v2.98 Saab : jouer depuis un code -- nouvelle partie, compteurs, et un code de partie qui porte sa position de depart', () => {
  ['drawBoard', 'updateStatus', 'updateCaptures', 'showToast', 'showPage', 'startGameTimer', 'clearSavedGame', 'resetGutterPositions', '_majOngletsPartieBientot', '_clockPaint', 'scrollMoveListToEnd'].forEach(n => { ctx[n] = () => {}; });
  const avant = ctx.GameMode.get(); ctx.GameMode.set('local');
  const _gid = ctx.document.getElementById; ctx.document.getElementById = () => null;   // pas de page a l'ecran (des tests plus haut laissent un faux element)
  try {
    const code = '2a1b2c3_1e5f6i9';
    assert.strictEqual(ctx.jouerDepuisCode('0a9_0b1'), false);
    assert.strictEqual(ctx.jouerDepuisCode('6a1_0b1'), false, 'six billes perdues : partie finie');
    assert.strictEqual(ctx.jouerDepuisCode(code), true);
    assert.strictEqual(ctx.departPosition, code);
    assert.strictEqual(ctx.codePosition(ctx.board, ctx.CapturedByWhite.get(), ctx.CapturedByBlack.get()), code);
    assert.strictEqual(ctx.CapturedByWhite.get(), 2, 'les billes noires perdues sont le score de Blanc');
    assert.strictEqual(ctx.boardSnapshots.length, 0); assert.strictEqual(ctx.CurrentTurn.get(), 'black');
    assert.strictEqual(ctx.codePosition(ctx._replayStartBoard, 2, 1), code);
    // un coup, puis le code de partie : il porte la position de depart et se relit
    const m = ctx.getAllMovesForColor('black')[0];
    ctx.applyMove(m, 'black');
    ctx.boardSnapshots.push({ board: JSON.parse(JSON.stringify(ctx.board)), capturedByBlack: 1, capturedByWhite: 2, color: 'black', moveInfo: { cells: m.cells, dir: m.dir, type: m.info.type, ejection: false } });
    const apres = ctx.codePosition(ctx.board, 2, 1), gc = ctx.gameCodeEncode();
    assert.ok(gc.indexOf(':pos_' + code + ':') > 0, gc);
    ctx.resetGame(); assert.strictEqual(ctx.departPosition, null, 'une nouvelle partie repart d\'une disposition');
    const r = ctx.gameCodeLoad(gc);
    assert.ok(r.ok, r.reason);
    assert.strictEqual(ctx.codePosition(ctx.board, ctx.CapturedByWhite.get(), ctx.CapturedByBlack.get()), apres);
    assert.strictEqual(ctx.departPosition, code);
  } finally { ctx.GameMode.set(avant); ctx.resetGame(); ctx.document.getElementById = _gid; }
});

test('v2.98 Saab : l\'editeur lit et ecrit le code ; « Jouer cette position » passe par lui, compteurs dans le bon sens', () => {
  const vus = []; const orig = ctx.jouerDepuisCode;
  ['drawEditorBoard', 'updateEditorStatus', 'showToast', '_copierTexte'].forEach(n => { ctx[n] = () => {}; });
  ctx.jouerDepuisCode = c => { vus.push(c); return true; };
  try {
    assert.strictEqual(ctx.chargerCodeEditeur('2a1b2c3_1e5f6i9'), true);
    assert.strictEqual(_r63('editorCapturedBlack'), 2); assert.strictEqual(_r63('editorCapturedWhite'), 1);
    assert.strictEqual(ctx.exportEditorPosition(), '2a1b2c3_1e5f6i9');
    ctx.playFromEditor();
    assert.deepStrictEqual(vus, ['2a1b2c3_1e5f6i9']);
    assert.strictEqual(ctx.chargerCodeEditeur('n importe quoi'), false);
  } finally { ctx.jouerDepuisCode = orig; }
});

test('v2.98 Saab : un fichier de partie de KAAWA se relit par ses positions ; le notre se relit a l\'identique', () => {
  // les 6 premiers coups d'un vrai fichier de KAAWA (Belgian Daisy), tels quels : nacre + position apres le coup
  const coups = [['i9f6', '0a12b123c23f6g78h789i8_0a45b456c56g45h456i56'], ['i5f5', '0a12b123c23f6g78h789i8_0a45b456c56f5g45h456i6'],
    ['i8g6', '0a12b123c23f6g678h789_0a45b456c56f5g45h456i6'], ['h5e5', '0a12b123c23f6g678h789_0a45b456c56e5f5g45h46i6'],
    ['h7f5', '0a12b123c23f56g678h89_0a45b456c56e45g45h46i6'], ['h4f4', '0a12b123c23f56g678h89_0a45b456c56e45f4g45h6i6']];
  const fichier = coups => { const racine = { pos: '0a12b123c23g78h789i89_0a45b456c56g45h456i56', nacre: 'START', children: [], is_origin: true }; let n = racine;
    coups.forEach(([nacre, pos]) => { const e = { nacre, pos, is_origin: true, children: [] }; n.children.push({ nacre: 'a1a2', is_origin: false, children: [] }, e); n = e; });
    return { Date: '2608292349', Players: { P1_black: 'Alex', P2_white: 'Bob' }, Tree: racine, Term: 'T', Winner: 'Alex' }; };
  const P = ctx.lirePartieKAAH(fichier(coups));
  assert.ok(P.ok, P.raison); assert.strictEqual(P.coups.length, 6, 'la ligne jouee (is_origin), pas les branches');
  assert.strictEqual(P.noir + '/' + P.blanc, 'Alex/Bob');
  // le premier coup : les trois billes noires de i9 vers f6, en ligne
  assert.strictEqual(P.coups[0].aba, 'i9h8');
  // sans position, le texte Nacre sert de secours ; ni l'un ni l'autre : on le dit
  const sansPos = fichier(coups.map(([n]) => [n, undefined])); assert.strictEqual(ctx.lirePartieKAAH(sansPos).coups.length, 6);
  const faux = ctx.lirePartieKAAH(fichier([['i9f6', 'nimporte'], ['a1a1', 'nimporte']]));
  assert.strictEqual(faux.ok, false); assert.strictEqual(faux.coups.length, 1); assert.match(faux.raison, /coup 2/);
  assert.strictEqual(ctx.lirePartieKAAH({ Moves: [] }).ok, false);
  // l'aller-retour : une partie jouee jusqu'a 6 ejections, ecrite au format de KAAWA puis relue
  require('./harness').poserDisposition(ctx, 'belgian');
  const depart = JSON.parse(JSON.stringify(ctx.board)), snaps = []; let col = 'black', cb = 0, cw = 0;
  for (let i = 0; i < 300 && cb < 6 && cw < 6; i++) {
    const ms = ctx.getAllMovesForColor(col), ej = ms.filter(m => m.info.type === 'push' && m.info.ejection);
    const m = (ej.length && i % 3 === 0) ? ej[0] : ms[(i * 7919) % ms.length];
    ctx.applyMove(m, col); if (m.info.type === 'push' && m.info.ejection) { if (col === 'black') cb++; else cw++; }
    snaps.push({ board: JSON.parse(JSON.stringify(ctx.board)), capturedByBlack: cb, capturedByWhite: cw, color: col, moveInfo: { cells: m.cells, dir: m.dir, type: m.info.type, ejection: m.info.type === 'push' && !!m.info.ejection } });
    col = col === 'black' ? 'white' : 'black';
  }
  assert.ok(cb >= 6 || cw >= 6, 'la partie doit aller au bout');
  const d = JSON.parse(JSON.stringify(ctx.partieVersKAAH(snaps, { depart, departCaptures: { b: 0, w: 0 }, noir: 'Alex', blanc: 'Bob', date: '2610301200' })));
  ['Date', 'Event', 'VariantName', 'Players', 'History', 'Tree', 'Winner', 'Eject', 'Term', 'Timer'].forEach(k => assert.ok(k in d, k));
  assert.strictEqual(d.Tree.nacre, 'START'); assert.strictEqual(d.Tree.pos, d.History[0]);
  assert.strictEqual(d.Term, 'N'); assert.strictEqual(d.Winner, cb >= 6 ? 'Alex' : 'Bob');
  assert.deepStrictEqual(d.Eject, { P1: cw, P2: cb });
  let n = d.Tree, k = 0; while (n.children.length) { n = n.children[0]; k++; assert.ok(n.is_origin && /^[a-i]\d[a-i]\d$/.test(n.nacre) && ctx.lireCodePosition(n.pos), 'noeud ' + k); }
  assert.strictEqual(k, snaps.length); assert.strictEqual(n.term_status, 'N');
  const R = ctx.lirePartieKAAH(d);
  assert.ok(R.ok, R.raison);
  assert.strictEqual(JSON.stringify(R.coups.map(c => c.aba)), JSON.stringify(snaps.map(s => ctx.moveToABAPRO(s.moveInfo.cells, s.moveInfo.dir, s.moveInfo.type))));
});

test('v2.98 Saab : les boutons, l\'import, les traductions et le wiki', () => {
  assert.match(_SRC_INDEX, /data-click="telechargerPartieKAAH\(\)"/);
  assert.match(_SRC_INDEX, /id="editor-code"[^>]*>[\s\S]{0,400}chargerCodeEditeur\(\)/);
  const ajoutes = []; const sB = ctx.document.body, sC = ctx.document.createElement, sG = ctx.document.getElementById;
  ctx.document.getElementById = () => null; ctx.document.createElement = () => ({ style: {}, dataset: {}, remove() {} });
  ctx.document.body = { appendChild: el => ajoutes.push(el) };
  try { ctx.openApgnImportModal(); } finally { ctx.document.body = sB; ctx.document.createElement = sC; ctx.document.getElementById = sG; }
  assert.match(ajoutes[0].innerHTML, /id="apgn-import-pos"/); assert.match(ajoutes[0].innerHTML, /data-change="importerFichierKAAH\(this\)"/);
  assert.strictEqual(_r63("I18N_EN['💾 Fichier KAAH (.json)']"), '💾 KAAH file (.json)');
  const fs = require('fs'), path = require('path');
  for (const [f, mots] of [['docs-fr/Echanger-des-parties.fr.md', ['posRef', 'code_permut', 'KAAWA', 'pos_']], ['docs-en/Echanger-des-parties.en.md', ['posRef', 'code_permut', 'KAAWA', 'pos_']],
    ['docs-fr/Ressources.fr.md', ['Saab (KAAH, KAAWA)']], ['docs-en/Ressources.en.md', ['Saab (KAAH, KAAWA)']]]) {
    const s = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); mots.forEach(t => assert.ok(s.includes(t), f + ' : ' + t));
  }
});

/* ─── 86. v3.00 : les nombres des pages Variantes et Tables de finale, recalcules ─── */
test('v3.00 : le nombre de positions de depart possibles, recalcule (lemme de Burnside), est celui des pages', () => {
  const cells = []; for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) if (Math.abs(-x - y) <= 4) cells.push([x, y, -x - y]);
  assert.strictEqual(cells.length, 61);
  const K = c => c.join(','), rot = c => [-c[2], -c[0], -c[1]], ref = c => [c[1], c[0], c[2]], demi = c => [-c[0], -c[1], -c[2]];
  const G = []; for (let m = 0; m < 2; m++) for (let k = 0; k < 6; k++) G.push(c => { let d = m ? ref(c) : c; for (let i = 0; i < k; i++) d = rot(d); return d; });
  const fact = n => { let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return r; };
  const cycles = g => { const vu = new Set(), L = []; cells.forEach(c => { if (vu.has(K(c))) return; let n = 0, d = c; while (!vu.has(K(d))) { vu.add(K(d)); d = g(d); n++; } L.push(n); }); return L; };
  // colorations a 14 noires et 14 blanches qui ne changent pas par g : une couleur par cycle
  const fixes = L => { let dp = new Map([['0,0', 1n]]);
    L.forEach(n => { const nd = new Map(); dp.forEach((v, key) => { const [i, j] = key.split(',').map(Number);
      [[0, 0], [n, 0], [0, n]].forEach(([a, b]) => { if (i + a <= 14 && j + b <= 14) { const k2 = (i + a) + ',' + (j + b); nd.set(k2, (nd.get(k2) || 0n) + v); } }); }); dp = nd; });
    return dp.get('14,14') || 0n; };
  const total = fact(61) / (fact(14) * fact(14) * fact(33));
  assert.strictEqual(total, 7691345017184661959133000n);
  const distinctes = G.reduce((s, g) => s + fixes(cycles(g)), 0n) / 12n;
  assert.strictEqual(Number(distinctes).toExponential(1), '6.4e+23');
  // equitables : 14 des 30 paires de cases face a face, et la case noire de chaque paire
  const C = (n, k) => fact(n) / (fact(k) * fact(n - k));
  assert.strictEqual(C(30, 14) * (2n ** 14n), 2382605107200n);
  // les memes, a symetrie pres : <g, demi-tour> ; un demi-tour echange les couleurs
  const fixesEq = g => { const vu = new Map(), orb = [];
    cells.forEach(c => { if (vu.has(K(c))) return; vu.set(K(c), 0); const pile = [c]; let ok = true, n = 0;
      while (pile.length) { const x = pile.pop(); n++; const p = vu.get(K(x));
        [[g(x), p], [demi(x), 1 - p]].forEach(([y, q]) => { if (vu.has(K(y))) { if (vu.get(K(y)) !== q) ok = false; } else { vu.set(K(y), q); pile.push(y); } }); }
      orb.push([n, ok]); });
    let dp = new Map([[0, 1n]]);
    orb.forEach(([n, ok]) => { const nd = new Map(dp); if (ok) dp.forEach((v, k) => { if (k + n / 2 <= 14) nd.set(k + n / 2, (nd.get(k + n / 2) || 0n) + 2n * v); }); dp = nd; });
    return dp.get(14) || 0n; };
  assert.strictEqual(fixesEq(G[0]), 2382605107200n);
  assert.strictEqual(G.reduce((s, g) => s + fixesEq(g), 0n) / 12n, 198550991616n);
  // sur la page Variantes et dans le wiki
  ['7 691 345 017 184 661 959 133 000', '6,4 × 10²³', '2 382 605 107 200', '198 550 991 616'].forEach(t => assert.ok(_SRC_INDEX.includes(t), t));
  const fs = require('fs'), path = require('path');
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'docs-fr/Variantes.fr.md'), 'utf8').includes('198 550 991 616'));
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'docs-en/Variantes.en.md'), 'utf8').includes('198,550,991,616'));
});

test('v3.00 : les finales de 14 contre 9 a 9 contre 9 -- leurs tailles, recalculees, sont celles de la page Tables de finale', () => {
  const fact = n => { let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return r; };
  const C = (n, k) => fact(n) / (fact(k) * fact(n - k));
  const attendu = { 9: '1,1 × 10¹⁹', 10: '4,6 × 10¹⁹', 11: '1,7 × 10²⁰', 12: '6 × 10²⁰', 13: '1,8 × 10²¹', 14: '5,1 × 10²¹' };
  let somme = 0;
  for (const k of [9, 10, 11, 12, 13, 14]) {
    const pos = Number(C(61, k) * C(61 - k, 9) * 2n) / 12;   // les deux camps, le trait, les 12 symetries
    const [m, e] = pos.toExponential(1).split('e+'), txt = (m.endsWith('.0') ? m.slice(0, -2) : m.replace('.', ',')) + ' × 10' + e.split('').map(ch => '⁰¹²³⁴⁵⁶⁷⁸⁹'[ch]).join('');
    assert.strictEqual(txt, attendu[k], k + ' contre 9'); assert.ok(_SRC_INDEX.includes(txt), txt);
    somme += pos;
  }
  assert.strictEqual(somme.toExponential(1), '7.8e+21');
  assert.ok(Math.abs(somme * 2 / 8 / 1e21 - 2) < 0.1, 'environ 2 zettaoctets a 2 bits par position');
  ['environ 2 zettaoctets', '423 836 835 667 331', 'El Capitan', 'vers 2075-2080', 'La table couvre les finales à 2 contre 2, 3 contre 2 et 4 contre 2'].forEach(t => assert.ok(_SRC_INDEX.includes(t), t));
  assert.ok(!_SRC_INDEX.includes('~185 M') && !_SRC_INDEX.includes('n\'a pas besoin de tables de finale'), 'les anciens chiffres faux sont partis');
  assert.match(require('fs').readFileSync(require('path').join(__dirname, '..', 'tablebase/RESULTS.md'), 'utf8'), /## Et en Abalone normal \?/);
});

// ═══════════════════════════════════════════
// 87. v3.01 : les 60 departs inventes par Abalassembly
// ═══════════════════════════════════════════
const _INV = () => JSON.parse(JSON.stringify(_r63('DEPARTS_INVENTES')));
const _invNom = (r, c) => String(ctx.coordToABAPRO(r, c));
const _invVoisins = (r, c) => { const a = ctx.rcToAxial(r, c); return [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [-1, 1]].map(([q, s]) => ctx.axialToRc(a.q + q, a.r + s)).filter(Boolean).map(x => x.r + ',' + x.c); };
test('v3.01 : les 60 departs inventes -- equitables, sans contact, groupes et avantage annonces ; fiche, menu, libelle', () => {
  const D = _INV();
  assert.strictEqual(D.length, 60); assert.strictEqual(Object.keys(ctx.LAYOUTS).length, 189);   // v3.02 : + 20 Blancs en avance ; v3.04 : + 49
  assert.deepStrictEqual([1, 2, 3].map(s => D.filter(d => d.serie === s).length), [20, 20, 20]);
  assert.strictEqual(new Set(D.map(d => d.cle)).size, 60); assert.strictEqual(new Set(D.map(d => d.nom)).size, 60);
  const L9 = 'abcdefghi', demiTour = n => L9[8 - L9.indexOf(n[0])] + (10 - +n[1]);
  const gauchedroite = (r, c) => { const a = ctx.rcToAxial(r, c), q = ctx.axialToRc(-a.q - a.r, a.r); return q.r + ',' + q.c; };
  let symetriques3 = 0;
  for (const d of D) {
    assert.match(d.cle, /^eq_[a-z_]+$/, d.cle);
    const L = ctx.LAYOUTS[d.cle]; assert.ok(L, d.cle);
    assert.strictEqual(L.black.length, 14, d.cle); assert.strictEqual(L.white.length, 14, d.cle);
    [...L.black, ...L.white].forEach(([r, c]) => assert.ok(r >= 0 && r < 9 && c >= 0 && c < ctx.ROWS[r], d.cle + ' ' + r + ',' + c));
    // equitable : les Blancs sont le demi-tour exact des Noirs
    assert.deepStrictEqual(L.white.map(([r, c]) => _invNom(r, c)).sort(), L.black.map(([r, c]) => demiTour(_invNom(r, c))).sort(), d.cle + ' : demi-tour');
    // sans contact : aucune bille noire ne touche une blanche
    const N = new Set(L.black.map(p => p.join(','))), B = new Set(L.white.map(p => p.join(',')));
    L.black.forEach(([r, c]) => _invVoisins(r, c).forEach(v => assert.ok(!B.has(v), d.cle + ' : contact en ' + _invNom(r, c))));
    // les groupes annonces (tailles des groupes de billes noires), jamais une bille seule
    const reste = new Set(N), tailles = [];
    while (reste.size) { const pile = [[...reste][0]]; reste.delete(pile[0]); let n = 0;
      while (pile.length) { const [r, c] = pile.pop().split(',').map(Number); n++; _invVoisins(r, c).forEach(v => { if (reste.has(v)) { reste.delete(v); pile.push(v); } }); }
      tailles.push(n); }
    tailles.sort((a, b) => b - a);
    assert.strictEqual(tailles.join('+'), d.groupes, d.cle + ' : groupes'); assert.ok(tailles.every(t => t >= 2), d.cle + ' : bille seule');
    if (d.serie === 1) assert.ok(tailles.length <= 2, d.cle);
    else { assert.ok(tailles.length >= 4 && tailles.length <= 5 && tailles[0] <= 5, d.cle + ' : petits groupes'); }
    if (d.serie === 3 && L.black.every(([r, c]) => N.has(gauchedroite(r, c)))) symetriques3++;
    // la fiche, le menu Jouer, la carte de chaleur
    const id = d.cle.replace(/_/g, '-'), v = _carte(id);
    assert.ok(v, 'fiche ' + id); assert.strictEqual(ctx.VARIANTE_DISPOSITION[id], d.cle); assert.strictEqual(v.name, d.nom);
    assert.ok(v.desc.startsWith(d.forme) && v.desc.includes(' : +' + d.avantage + ',') && v.desc.includes('catégorie « ' + (d.serie === 1 ? 'Les formes compactes' : 'Les petits groupes') + ' »'), id);   // v3.03 : les categories
    assert.ok(_SRC_INDEX.includes('<option value="' + d.cle + '"'), 'menu Jouer : ' + d.cle);
    assert.strictEqual(_r63('HEAT_VARIANT_LABEL')[d.cle], d.nom); assert.ok(_r63('HEAT_VARIANTS').includes(d.cle));
  }
  // les chiffres de la page Variantes
  const borne = s => { const a = D.filter(d => d.serie === s).map(d => d.avantage); return [Math.min(...a), Math.max(...a)]; };
  assert.deepStrictEqual([borne(1), borne(2), borne(3)], [[12, 38], [24, 48], [28, 50]]);
  assert.strictEqual(symetriques3, 7);
  ['Avantage du trait de +12 à +38', 'dont 7 formes symétriques ; les Blancs sont le demi-tour exact des Noirs. Avantage du trait de +24 à +50', '🧪 129 départs générés par le LLM Claude Opus 5.5 Extra'].forEach(t => assert.ok(_SRC_INDEX.includes(t), t));   // v3.03 : la carte, en categories
  assert.ok(_SRC_INDEX.includes("filterVariants('inventees', event)"));
  // nouvelles : aucune n'est une autre position du site, meme tournee ou retournee (posRef de KAAH)
  const ref = k => { const p = {}; ctx.LAYOUTS[k].black.forEach(q => { p[q[0] + ',' + q[1]] = 'black'; }); ctx.LAYOUTS[k].white.forEach(q => { p[q[0] + ',' + q[1]] = 'white'; });
    return ctx.posRefKAAH(ctx.codePosition(p, 0, 0)).posRef; };
  const autres = new Map(Object.keys(ctx.LAYOUTS).filter(k => !k.startsWith('eq_')).map(k => [ref(k), k]));
  const vues = new Set();
  D.forEach(d => { const r = ref(d.cle); assert.ok(!autres.has(r), d.cle + ' = ' + autres.get(r)); assert.ok(!vues.has(r), d.cle + ' en double'); vues.add(r); });
});

test('v3.01 : le filtre « Inventees » de la galerie montre les 129 fiches generees (60 en v3.01, 20 en v3.02, 49 en v3.04), et elles seules', async () => {
  await _dom54(async els => {
    els['variant-detail'] = { style: {}, dataset: {} };
    const cartes = ctx.variantsData.map(v => ({ dataset: { players: v.players, inventee: v.inventee ? '1' : undefined, categorie: v.categorie }, style: {} }));
    const doc = ctx.document, qsa = doc.querySelectorAll;
    doc.querySelectorAll = sel => sel === '.variant-card' ? cartes : [];
    try {
      ctx.filterVariants('inventees', { target: { classList: { add() {} } } });
      assert.strictEqual(cartes.filter(c => c.style.display === 'block').length, 129);   // v3.02 : + les 20 Blancs en avance ; v3.04 : + 49
      // v3.03 : une categorie a la fois ; v3.04 : + Speed run et Au centre
      for (const [cat, n] of [['compactes', 20], ['petits-groupes', 40], ['avance', 20], ['speed-run', 24], ['au-centre', 25]]) {
        ctx.filterVariants('cat-' + cat, { target: { classList: { add() {} } } });
        assert.strictEqual(cartes.filter(c => c.style.display === 'block').length, n, cat);
      }
      ctx.filterVariants('all', { target: { classList: { add() {} } } });
      assert.strictEqual(cartes.filter(c => c.style.display === 'block').length, ctx.variantsData.length);
    } finally { doc.querySelectorAll = qsa; }
  });
});

test('v3.01 : l’avantage du trait annonce est celui que mesure le moteur (Les Tenailles, profondeur 3)', () => {
  const { ev } = _filKaah();
  const b = {}; ctx.LAYOUTS.eq_tenailles.black.forEach(p => { b[p[0] + ',' + p[1]] = 'black'; }); ctx.LAYOUTS.eq_tenailles.white.forEach(p => { b[p[0] + ',' + p[1]] = 'white'; });
  ev('board = ' + JSON.stringify(b) + '; capturedByBlack = 0; capturedByWhite = 0;');
  ev('searchBestMove("black", 3, 120000, [])');
  assert.strictEqual(ev('_metrics.depth'), 3);
  assert.strictEqual(ev('_metrics.bestScore'), _INV().find(d => d.cle === 'eq_tenailles').avantage);
});

// ═══════════════════════════════════════════
// 88. v3.02 : les 20 departs ou les Blancs prennent de l'avance
// ═══════════════════════════════════════════
const _AV = () => JSON.parse(JSON.stringify(_r63('DEPARTS_AVANCE')));
test('v3.02 : les 20 departs Blancs en avance -- la base plus un coup blanc legal, le theme, les mesures annoncees ; fiche, menu, libelle', () => {
  const D = _AV();
  assert.strictEqual(D.length, 20); assert.strictEqual(new Set(D.map(d => d.cle)).size, 20); assert.strictEqual(new Set(D.map(d => d.nom)).size, 20);
  const sans = { standard: 19, belgian: 16, german: 25, dutch: 16, swiss: 16 }; _INV().forEach(d => { sans[d.cle] = d.avantage / 2; });
  const { ev } = _filKaah();
  const cle = l => l.map(p => p[0] + ',' + p[1]).sort().join(' ');
  const dist = (r, c) => { const a = ctx.rcToAxial(r, c); return (Math.abs(a.q) + Math.abs(a.r) + Math.abs(a.q + a.r)) / 2; };
  const pose = (n, b) => { const o = {}; n.forEach(p => { o[p[0] + ',' + p[1]] = 'black'; }); b.forEach(p => { o[p[0] + ',' + p[1]] = 'white'; });
    ev('board = ' + JSON.stringify(o) + '; capturedByBlack = 0; capturedByWhite = 0;'); };
  for (const d of D) {
    const L = ctx.LAYOUTS[d.cle], B = ctx.LAYOUTS[d.base];
    assert.ok(L && B, d.cle); assert.match(d.cle, /^av_[a-z_]+$/);
    assert.strictEqual(L.black.length, 14, d.cle); assert.strictEqual(L.white.length, 14, d.cle);
    assert.strictEqual(cle(L.black), cle(B.black), d.cle + ' : les Noirs sont ceux de la base');
    // un coup blanc legal depuis la base donne exactement cette position, et il s'ecrit comme annonce
    pose(B.black, B.white);
    const coups = JSON.parse(ev('JSON.stringify(getAllMovesForColor("white").map(m => ({ cells: m.cells, dir: m.dir, type: m.type })))'));
    const trouves = coups.filter((m, i) => { pose(B.black, B.white); ev('applyMove(getAllMovesForColor("white")[' + i + '], "white")');
      const o = JSON.parse(ev('JSON.stringify(board)')), de = c => Object.keys(o).filter(k => o[k] === c).sort().join(' ');
      return de('white') === cle(L.white) && de('black') === cle(L.black); });
    assert.ok(trouves.length >= 1, d.cle + ' : un coup blanc legal');
    assert.ok(trouves.some(m => ctx.moveToABAPRO(m.cells, m.dir, m.type) === d.coup), d.cle + ' : ' + d.coup);
    assert.ok(trouves.every(m => m.type !== 'push'), d.cle + ' : le coup d avance ne pousse rien');
    // le theme : les Noirs ne peuvent pas pousser d'entree ; les Blancs vont vers le centre, ou une poussee blanche est prete
    pose(L.black, L.white);
    const mN = JSON.parse(ev('JSON.stringify(getAllMovesForColor("black").map(m => m.type))'));
    const mB = JSON.parse(ev('JSON.stringify(getAllMovesForColor("white").map(m => [m.type, m.eject]))'));
    assert.ok(!mN.includes('push'), d.cle + ' : les Noirs ne poussent pas d entree');
    const gain = B.white.reduce((s, p) => s + dist(p[0], p[1]), 0) - L.white.reduce((s, p) => s + dist(p[0], p[1]), 0);
    const pousse = mB.some(x => x[0] === 'push'), ejecte = mB.some(x => x[1]);
    assert.ok(gain > 0 || pousse, d.cle + ' : vers le centre, ou une poussee prete');
    assert.strictEqual(d.menace, pousse, d.cle + ' : menace');
    if (/menacent déjà d’éjecter/.test(d.forme)) assert.ok(ejecte, d.cle);
    if (/peuvent déjà pousser/.test(d.forme)) assert.ok(pousse && !ejecte, d.cle);
    if (/avancen?t? d’une case vers le centre/.test(d.forme)) assert.ok(gain > 0, d.cle);
    if (/reculen?t? d’une case/.test(d.forme)) assert.ok(gain < 0, d.cle);
    assert.strictEqual(d.sansAvance, sans[d.base], d.cle + ' : la mesure de la base');
    // la fiche, le menu Jouer, la carte de chaleur
    const id = d.cle.replace(/_/g, '-'), v = _carte(id);
    assert.ok(v && v.inventee, id); assert.strictEqual(v.name, d.nom); assert.strictEqual(ctx.VARIANTE_DISPOSITION[id], d.cle);
    assert.ok(v.desc.startsWith(d.forme) && v.desc.includes('(' + d.coup + ')'), id);
    assert.ok(_SRC_INDEX.includes('<option value="' + d.cle + '"'), 'menu Jouer : ' + d.cle);
    assert.strictEqual(_r63('HEAT_VARIANT_LABEL')[d.cle], d.nom); assert.ok(_r63('HEAT_VARIANTS').includes(d.cle));
  }
  // les chiffres de la page Variantes
  assert.strictEqual(D.filter(d => Math.abs(d.equilibre) <= 5).length, 14);
  const de = b => D.filter(d => d.base === b).map(d => d.equilibre);
  assert.deepStrictEqual([de('german'), de('belgian'), de('standard')], [[3], [-4, -4], [7]]);
  ['14 départs sur 20 entre −5 et +5', 'Marguerite allemande +3, Marguerite belge −4, Standard +7', '🧪 129 départs générés par le LLM Claude Opus 5.5 Extra'].forEach(t => assert.ok(_SRC_INDEX.includes(t), t));
  // nouveaux : aucun n'est une autre position du site, meme tourne ou retourne
  const ref = k => { const p = {}; ctx.LAYOUTS[k].black.forEach(q => { p[q[0] + ',' + q[1]] = 'black'; }); ctx.LAYOUTS[k].white.forEach(q => { p[q[0] + ',' + q[1]] = 'white'; });
    return ctx.posRefKAAH(ctx.codePosition(p, 0, 0)).posRef; };
  const refs = new Map(); Object.keys(ctx.LAYOUTS).forEach(k => { const r = ref(k); if (D.some(d => d.cle === k)) assert.ok(!refs.has(r), k + ' = ' + refs.get(r)); refs.set(r, k); });
  D.forEach(d => Object.keys(ctx.LAYOUTS).forEach(k => { if (k !== d.cle) assert.notStrictEqual(ref(k), ref(d.cle), d.cle + ' = ' + k); }));
});

test('v3.02 : l’equilibre annonce est celui que mesure le moteur (Marguerite belge · l’avant-garde, profondeurs 2 et 3)', () => {
  const { ev } = _filKaah(), L = ctx.LAYOUTS.av_belgian_avant_garde;
  const b = {}; L.black.forEach(p => { b[p[0] + ',' + p[1]] = 'black'; }); L.white.forEach(p => { b[p[0] + ',' + p[1]] = 'white'; });
  const note = d => { ev('board = ' + JSON.stringify(b) + '; capturedByBlack = 0; capturedByWhite = 0;'); ev('searchBestMove("black", ' + d + ', 120000, [])');
    assert.strictEqual(ev('_metrics.depth'), d); return ev('_metrics.bestScore'); };
  assert.strictEqual((note(2) + note(3)) / 2, _AV().find(d => d.cle === 'av_belgian_avant_garde').equilibre);
});

// ═══════════════════════════════════════════
// 89. v3.03 : les 80 departs generes, en trois categories, credites au LLM Claude Opus 5.5 Extra
// ═══════════════════════════════════════════
test('v3.03 : les categories (trois, cinq en v3.04 : menu, galerie, fiches) et le credit « genere par le LLM Claude Opus 5.5 Extra »', () => {
  const G = ctx.variantsData.filter(v => v.inventee), CAT = _r63('CATEGORIES_GENEREES');
  assert.strictEqual(G.length, 129);   // v3.04 : + 49
  assert.deepStrictEqual(Object.keys(CAT), ['compactes', 'petits-groupes', 'avance', 'speed-run', 'au-centre']);
  const parCat = {}; G.forEach(v => { parCat[v.categorie] = (parCat[v.categorie] || 0) + 1; });
  assert.deepStrictEqual(parCat, { compactes: 20, 'petits-groupes': 40, avance: 20, 'speed-run': 24, 'au-centre': 25 });
  // les series 1 a 3 et l'avance vont chacune dans leur categorie
  _INV().forEach(d => assert.strictEqual(_carte(d.cle.replace(/_/g, '-')).categorie, d.serie === 1 ? 'compactes' : 'petits-groupes', d.cle));
  _AV().forEach(d => assert.strictEqual(_carte(d.cle.replace(/_/g, '-')).categorie, 'avance', d.cle));
  for (const v of G) {
    assert.match(v.src, /Claude Opus 5\.5 Extra/, v.id); assert.match(v.origin, /^Généré par le LLM Claude Opus 5\.5 Extra, mesuré par le moteur d’Abalassembly/, v.id);
    assert.ok(v.desc.includes('Départ généré par le LLM Claude Opus 5.5 Extra') && v.desc.includes('catégorie « ' + CAT[v.categorie] + ' »'), v.id);
  }
  // le menu de configuration : trois groupes, un par categorie, avec leurs departs
  const groupes = [...String(_SRC_INDEX).matchAll(/<optgroup label="([^"]*)">([\s\S]*?)<\/optgroup>/g)].filter(m => /Claude Opus 5\.5 Extra/.test(m[1]));
  assert.deepStrictEqual(groupes.map(m => m[1]), ['Les formes compactes · générées par le LLM Claude Opus 5.5 Extra', 'Les petits groupes · générés par le LLM Claude Opus 5.5 Extra', 'Les Blancs prennent de l’avance · générés par le LLM Claude Opus 5.5 Extra',
    'Speed run · générés par le LLM Claude Opus 5.5 Extra', 'Au centre · générés par le LLM Claude Opus 5.5 Extra']);   // v3.04 : + 2 categories
  assert.deepStrictEqual(groupes.map(m => (m[2].match(/<option /g) || []).length), [20, 40, 20, 24, 25]);
  // la galerie : un bouton par categorie ; et plus aucun « invente par Abalassembly » sur le site
  ['cat-compactes', 'cat-petits-groupes', 'cat-avance', 'cat-speed-run', 'cat-au-centre'].forEach(c => assert.ok(_SRC_INDEX.includes("filterVariants('" + c + "', event)"), c));
  /* v3.52 : le garde-fou vise ce que le SITE affirme aujourd'hui, pas son journal. La page
     Nouveautés embarque les titres de CHANGELOG.md, dont celui de la v3.01 — « 60 départs
     inventés par Abalassembly » — que la v3.03 a justement corrigé en créditant le LLM.
     Effacer cette ligne du journal reviendrait à réécrire l'histoire ; on l'exclut du balayage. */
  const _sansJournal = String(_SRC_INDEX).replace(/const NOUV_VERSIONS = \[[\s\S]*?\n\];/, '');
  assert.ok(!/nventée?s? par Abalassembly|nventé par Abalassembly/.test(_sansJournal), 'ancien credit');
  assert.ok(/nventés par Abalassembly/.test(_SRC_INDEX), 'le journal garde la trace du credit corrige en v3.03');
});

// ═══════════════════════════════════════════
// 90. v3.04 : 49 departs « Speed run » et « Au centre », et leurs versions reequilibrees
// ═══════════════════════════════════════════
const _V304 = () => JSON.parse(JSON.stringify(_r63('DEPARTS_V304')));
test('v3.04 : les 49 departs Speed run et Au centre -- equitables, aucune ejection au premier coup, groupes, bord, contacts et distance annonces ; fiche, menu, libelle', () => {
  const D = _V304(), bases = D.filter(d => !d.base), reeq = D.filter(d => d.base);
  assert.strictEqual(D.length, 49); assert.strictEqual(new Set(D.map(d => d.cle)).size, 49); assert.strictEqual(new Set(D.map(d => d.nom)).size, 49);
  const n = (c, b) => D.filter(d => d.categorie === c && !!d.base === b).length;
  assert.deepStrictEqual([n('speed-run', false), n('speed-run', true), n('au-centre', false), n('au-centre', true)], [20, 4, 20, 5]);
  const { ev } = _filKaah();
  const L9 = 'abcdefghi', demiTour = x => L9[8 - L9.indexOf(x[0])] + (10 - +x[1]);
  const dist = (r, c) => { const a = ctx.rcToAxial(r, c); return (Math.abs(a.q) + Math.abs(a.r) + Math.abs(a.q + a.r)) / 2; };
  const virgule = x => String(x).replace('.', ',');
  const pose = (nr, bl) => { const o = {}; nr.forEach(p => { o[p[0] + ',' + p[1]] = 'black'; }); bl.forEach(p => { o[p[0] + ',' + p[1]] = 'white'; });
    ev('board = ' + JSON.stringify(o) + '; capturedByBlack = 0; capturedByWhite = 0;'); };
  const coups = c => JSON.parse(ev('JSON.stringify(getAllMovesForColor("' + c + '").map(m => [m.type, m.eject]))'));
  const cle = l => l.map(p => p[0] + ',' + p[1]).sort().join(' ');
  for (const d of bases) {
    const L = ctx.LAYOUTS[d.cle]; assert.ok(L, d.cle);
    assert.match(d.cle, d.categorie === 'speed-run' ? /^sr_\d\d$/ : /^ce_\d\d$/);
    assert.strictEqual(d.nom, (d.categorie === 'speed-run' ? 'Speed run ' : 'Au centre ') + d.cle.slice(3));
    assert.strictEqual(L.black.length, 14, d.cle); assert.strictEqual(L.white.length, 14, d.cle);
    [...L.black, ...L.white].forEach(([r, c]) => assert.ok(r >= 0 && r < 9 && c >= 0 && c < ctx.ROWS[r], d.cle + ' ' + r + ',' + c));
    // equitable : les Blancs sont le demi-tour exact des Noirs
    assert.deepStrictEqual(L.white.map(([r, c]) => _invNom(r, c)).sort(), L.black.map(([r, c]) => demiTour(_invNom(r, c))).sort(), d.cle + ' : demi-tour');
    // les groupes annonces : petits, jamais une bille seule
    const N = new Set(L.black.map(p => p.join(','))), B = new Set(L.white.map(p => p.join(',')));
    const reste = new Set(N), tailles = [];
    while (reste.size) { const pile = [[...reste][0]]; reste.delete(pile[0]); let k = 0;
      while (pile.length) { const [r, c] = pile.pop().split(',').map(Number); k++; _invVoisins(r, c).forEach(v => { if (reste.has(v)) { reste.delete(v); pile.push(v); } }); }
      tailles.push(k); }
    tailles.sort((a, b) => b - a);
    assert.strictEqual(tailles.join('+'), d.groupes, d.cle + ' : groupes');
    assert.ok(tailles.every(t => t >= 2 && t <= 5), d.cle + ' : petits groupes');
    assert.ok(d.categorie === 'speed-run' ? tailles.length >= 4 && tailles.length <= 6 : tailles.length >= 4 && tailles.length <= 5, d.cle + ' : nombre de groupes');
    // bord, contacts, distance au centre : comme annonces
    const bord = L.black.filter(([r, c]) => _invVoisins(r, c).length < 6).length;
    const contacts = L.black.reduce((s, [r, c]) => s + _invVoisins(r, c).filter(v => B.has(v)).length, 0);
    assert.strictEqual(bord, d.bord, d.cle + ' : bord'); assert.strictEqual(contacts, d.contacts, d.cle + ' : contacts'); assert.ok(contacts > 0, d.cle + ' : au contact');
    const moy = +(L.black.reduce((s, [r, c]) => s + dist(r, c), 0) / 14).toFixed(2);
    if (d.categorie === 'au-centre') { assert.strictEqual(moy, d.distance, d.cle + ' : distance'); assert.ok(moy < 2.6, d.cle + ' : serre autour du centre'); }
    else { assert.ok(bord >= 6, d.cle + ' : beaucoup de billes au bord'); assert.ok(d.premiere > 6 && d.premiere < 17, d.cle); }
    // personne n'ejecte au premier coup
    pose(L.black, L.white);
    assert.ok(!coups('black').some(x => x[1]) && !coups('white').some(x => x[1]), d.cle + ' : ejection au premier coup');
    // la fiche
    const v = _carte(d.cle.replace(/_/g, '-'));
    assert.ok(v.desc.includes(' : +' + d.avantage + ',') && v.desc.startsWith(tailles.length + ' petits groupes (' + tailles.join(' + ') + ') par camp, '), d.cle);
    assert.ok(v.desc.includes(d.contacts + ' contacts entre billes noires et blanches'), d.cle);
    if (d.categorie === 'speed-run') assert.ok(v.desc.includes('au demi-coup ' + virgule(d.premiere) + ','), d.cle);
    else assert.ok(v.desc.includes('à ' + virgule(d.distance) + ' cases du centre en moyenne'), d.cle);
    assert.ok(v.desc.includes(bord === 0 ? 'aucune bille au bord' : bord === 1 ? 'une seule bille noire sur 14 au bord' : bord + ' billes noires sur 14 au bord'), d.cle);
  }
  // les versions reequilibrees : la base plus un coup blanc legal, comme annonce
  for (const d of reeq) {
    const b = D.find(x => x.cle === d.base), L = ctx.LAYOUTS[d.cle], LB = ctx.LAYOUTS[d.base];
    assert.ok(b && L && LB, d.cle); assert.strictEqual(d.cle, d.base + '_av'); assert.strictEqual(d.categorie, b.categorie, d.cle);
    assert.strictEqual(d.nom, b.nom + ' · rééquilibré'); assert.ok(d.forme.startsWith('Comme ' + b.nom + ', mais '), d.cle);
    assert.strictEqual(cle(L.black), cle(LB.black), d.cle + ' : les Noirs sont ceux de la base');
    pose(LB.black, LB.white);
    const tous = JSON.parse(ev('JSON.stringify(getAllMovesForColor("white").map(m => ({ cells: m.cells, dir: m.dir, type: m.type })))'));
    const trouves = tous.filter((m, i) => { pose(LB.black, LB.white); ev('applyMove(getAllMovesForColor("white")[' + i + '], "white")');
      const o = JSON.parse(ev('JSON.stringify(board)')), de = c => Object.keys(o).filter(k => o[k] === c).sort().join(' ');
      return de('white') === cle(L.white) && de('black') === cle(L.black); });
    assert.ok(trouves.length >= 1, d.cle + ' : un coup blanc legal');
    assert.ok(trouves.some(m => ctx.moveToABAPRO(m.cells, m.dir, m.type) === d.coup), d.cle + ' : ' + d.coup);
    assert.ok(trouves.every(m => m.type !== 'push'), d.cle + ' : le coup d avance ne pousse rien');
    pose(L.black, L.white);
    const mB = coups('white'), pousse = mB.some(x => x[0] === 'push'), ejecte = mB.some(x => x[1]);
    const gain = LB.white.reduce((s, p) => s + dist(p[0], p[1]), 0) - L.white.reduce((s, p) => s + dist(p[0], p[1]), 0);
    assert.strictEqual(d.menace, pousse, d.cle + ' : menace');
    assert.strictEqual(/menacent déjà d’éjecter/.test(d.forme), ejecte, d.cle + ' : ejection annoncee');
    assert.strictEqual(/peuvent déjà pousser/.test(d.forme), pousse && !ejecte, d.cle + ' : poussee annoncee');
    if (/avancen?t? d’une case vers le centre/.test(d.forme)) assert.ok(gain > 0, d.cle);
    if (/reculen?t? d’une case/.test(d.forme)) assert.ok(gain < 0, d.cle);
    if (/glissen?t? d’une case sur le côté/.test(d.forme)) assert.strictEqual(gain, 0, d.cle);
    assert.strictEqual(d.sansAvance, b.avantage / 2, d.cle + ' : la mesure de la base');
    assert.ok(Math.abs(d.equilibre) <= 6 && Math.abs(d.equilibre) < d.sansAvance, d.cle + ' : plus equilibre que sa base');
    const v = _carte(d.cle.replace(/_/g, '-'));
    assert.ok(v.desc.startsWith(d.forme) && v.desc.includes('(' + d.coup + ')') && v.desc.includes(', version rééquilibrée'), d.cle);
  }
  // pour tous : la fiche, le menu Jouer dans le bon groupe et dans l'ordre de la table, la carte de chaleur
  const CAT = _r63('CATEGORIES_GENEREES');
  const groupe = c => { const m = String(_SRC_INDEX).match(new RegExp('<optgroup label="' + CAT[c] + ' · générés par le LLM Claude Opus 5\\.5 Extra">([\\s\\S]*?)</optgroup>')); assert.ok(m, c); return [...m[1].matchAll(/<option value="([^"]+)"/g)].map(x => x[1]); };
  assert.deepStrictEqual(groupe('speed-run'), D.filter(d => d.categorie === 'speed-run').map(d => d.cle));
  assert.deepStrictEqual(groupe('au-centre'), D.filter(d => d.categorie === 'au-centre').map(d => d.cle));
  for (const d of D) {
    const id = d.cle.replace(/_/g, '-'), v = _carte(id);
    assert.ok(v && v.inventee, id); assert.strictEqual(v.name, d.nom); assert.strictEqual(v.categorie, d.categorie); assert.strictEqual(ctx.VARIANTE_DISPOSITION[id], d.cle);
    assert.ok(v.desc.includes('Départ généré par le LLM Claude Opus 5.5 Extra (v3.04), catégorie « ' + CAT[d.categorie] + ' »'), id);
    assert.strictEqual(_r63('HEAT_VARIANT_LABEL')[d.cle], d.nom); assert.ok(_r63('HEAT_VARIANTS').includes(d.cle));
  }
  // les chiffres de la page Variantes
  const borne = (l, k) => { const a = l.map(d => d[k]); return [Math.min(...a), Math.max(...a)]; };
  const SR = bases.filter(d => d.categorie === 'speed-run'), CE = bases.filter(d => d.categorie === 'au-centre');
  assert.deepStrictEqual([borne(SR, 'avantage'), borne(SR, 'premiere'), borne(CE, 'avantage'), borne(CE, 'distance'), borne(reeq, 'equilibre'), borne(reeq, 'sansAvance')],
    [[34, 54], [6.3, 16.5], [26, 46], [2.21, 2.57], [-5, 6], [13, 26]]);
  ['🧪 129 départs générés par le LLM Claude Opus 5.5 Extra', 'Ils sont rangés en cinq catégories', 'entre le demi-coup 6,3 et le demi-coup 16,5, contre 29,2 pour la Marguerite belge. Avantage du trait de +34 à +54',
    'les billes à 2,21 à 2,57 cases du centre en moyenne (Standard 3,29)', 'Avantage du trait de +26 à +46', 'équilibre de −5 à +6, contre +13 à +26 sans le coup d’avance',
    '(24, de Speed run 01 à Speed run 20, et 4 versions rééquilibrées)', '(25, de Au centre 01 à Au centre 20, et 5 versions rééquilibrées)', '<strong style="color:var(--text)">Les versions rééquilibrées</strong> (9,']
    .forEach(t => assert.ok(_SRC_INDEX.includes(t), t));
  // la distance de reference : Standard et Marguerite belge 3,29
  ['standard', 'belgian'].forEach(k => assert.strictEqual((ctx.LAYOUTS[k].black.reduce((s, [r, c]) => s + dist(r, c), 0) / 14).toFixed(2), '3.29', k));
  // nouveaux : aucun n'est une autre position du site, meme tourne ou retourne (posRef de KAAH)
  const ref = k => { const p = {}; ctx.LAYOUTS[k].black.forEach(q => { p[q[0] + ',' + q[1]] = 'black'; }); ctx.LAYOUTS[k].white.forEach(q => { p[q[0] + ',' + q[1]] = 'white'; });
    return ctx.posRefKAAH(ctx.codePosition(p, 0, 0)).posRef; };
  const refs = new Map(Object.keys(ctx.LAYOUTS).filter(k => !D.some(d => d.cle === k)).map(k => [ref(k), k]));
  D.forEach(d => { const r = ref(d.cle); assert.ok(!refs.has(r), d.cle + ' = ' + refs.get(r)); refs.set(r, d.cle); });
});

test('v3.04 : l’avantage du trait et l’equilibre annonces sont ceux que mesure le moteur (Speed run 11, profondeur 3 ; Speed run 10 · reequilibre, profondeurs 2 et 3)', () => {
  const { ev } = _filKaah(), D = _V304();
  const note = (k, p) => { const L = ctx.LAYOUTS[k], b = {}; L.black.forEach(q => { b[q[0] + ',' + q[1]] = 'black'; }); L.white.forEach(q => { b[q[0] + ',' + q[1]] = 'white'; });
    ev('board = ' + JSON.stringify(b) + '; capturedByBlack = 0; capturedByWhite = 0; killerMoves = {}; historyTable = {}; counterMove = {}; TT.clear();');
    ev('searchBestMove("black", ' + p + ', 120000, [])'); assert.strictEqual(ev('_metrics.depth'), p); return ev('_metrics.bestScore'); };
  assert.strictEqual(note('sr_11', 3), D.find(d => d.cle === 'sr_11').avantage);
  assert.strictEqual((note('sr_10_av', 2) + note('sr_10_av', 3)) / 2, D.find(d => d.cle === 'sr_10_av').equilibre);
});

// ═══════════════════════════════════════════
// 91. Le moteur pour carte graphique (tools/gpu) suit le moteur du site
// ═══════════════════════════════════════════
test('outil GPU : departs.tsv suit LAYOUTS ; compile pour le processeur, abalone_gpu.cu joue comme le moteur du site (coups, evaluation, notes a profondeur 1 et 2, penalites) et reference.json suit la source', (t) => {
  const { spawnSync } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs');
  const racine = path.join(__dirname, '..'), gpu = path.join(racine, 'tools', 'gpu');
  const dep = spawnSync(process.execPath, [path.join(gpu, 'departs.js'), '--verifier'], { encoding: 'utf8' });
  assert.strictEqual(dep.status, 0, dep.stdout + dep.stderr);
  assert.strictEqual(fs.readFileSync(path.join(gpu, 'departs.tsv'), 'utf8').split('\n').filter(l => l && l[0] !== '#').length, Object.keys(ctx.LAYOUTS).length - 1, 'tous les departs sauf Decouverte');
  if (spawnSync('g++', ['--version']).status !== 0) { t.skip('g++ absent'); return; }
  const bin = path.join(os.tmpdir(), 'abalone_cpu_test_' + process.pid);
  const c = spawnSync('g++', ['-O2', '-std=c++17', path.join(gpu, 'test_cpu.cpp'), '-o', bin], { encoding: 'utf8' });
  assert.strictEqual(c.status, 0, c.stderr);
  try {
    const v = spawnSync(process.execPath, [path.join(gpu, 'verifier.js'), bin, '120', '20'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.strictEqual(v.status, 0, v.stdout + v.stderr); assert.match(v.stdout, /Tout concorde\./);
    const r = spawnSync(process.execPath, [path.join(gpu, 'reference.js'), bin, '--verifier'], { encoding: 'utf8' });
    assert.strictEqual(r.status, 0, r.stdout + r.stderr);
    // le carnet : genere par carnet.py, il controle la carte graphique avec reference.json
    const nb = JSON.parse(fs.readFileSync(path.join(gpu, 'Abalassembly_GPU.ipynb'), 'utf8')), src = nb.cells.map(x => x.source.join('')).join('\n');
    assert.ok(src.includes("brut('reference.json')") && src.includes("brut('abalone_gpu.cu')") && src.includes("get_function('parties')"));
  } finally { try { fs.unlinkSync(bin); } catch (e) {} }
});

// ═══════════════════════════════════════════
// 92. Observatoire IA (v3.05) : le moteur envoie ses mesures sans changer ses choix
// ═══════════════════════════════════════════
test('Observatoire IA : avec ou sans mesures en cours de calcul, le moteur choisit le meme coup avec les memes positions ; les mesures sont completes et rien n’est envoye sans demande', () => {
  const { w, ev, poser } = _filKaah();
  const B = ctx.LAYOUTS.belgian, b = {}; B.black.forEach(q => { b[q[0] + ',' + q[1]] = 'black'; }); B.white.forEach(q => { b[q[0] + ',' + q[1]] = 'white'; });
  const msgs = []; w.postMessage = m => msgs.push(m);
  const lancer = obs => { msgs.length = 0; w.__d = { board: JSON.parse(JSON.stringify(b)), capturedByBlack: 0, capturedByWhite: 0, color: 'black', depth: 3, time: 1e9, hist: null, observe: obs };   // plateau neuf : le moteur reordonne les cases du sien
    ev('self.onmessage({ data: __d })'); return msgs.slice(); };
  const sans = lancer(0), avec = lancer(1);
  assert.strictEqual(sans.filter(m => m.progress).length, 0, 'rien sans demande');
  const finSans = sans[sans.length - 1], finAvec = avec[avec.length - 1], key = m => ev('moveKey(' + JSON.stringify({ cells: m.cells, dir: m.dir }) + ')');
  assert.ok(finSans.move && finAvec.move);
  assert.strictEqual(key(finAvec.move), key(finSans.move), 'meme coup');
  assert.strictEqual(finAvec.metrics.nodes, finSans.metrics.nodes, 'memes positions examinees');
  assert.strictEqual(finAvec.metrics.bestScore, finSans.metrics.bestScore);
  assert.ok(finAvec.metrics.cuts > 0 && finAvec.metrics.cuts < finAvec.metrics.nodes, 'coupures comptees : ' + finAvec.metrics.cuts);
  const pr = avec.filter(m => m.progress);
  assert.ok(pr.length >= 10, 'mesures envoyees : ' + pr.length);
  pr.forEach(m => { assert.strictEqual(m.w, 0); assert.strictEqual(m.max, 3); assert.ok(m.d >= 1 && m.d <= 3 && m.nodes > 0 && m.ms >= 0 && Array.isArray(m.roots) && Array.isArray(m.depths)); });
  for (let i = 1; i < pr.length; i++) assert.ok(pr[i].nodes >= pr[i - 1].nodes, 'noeuds croissants');
  // chaque profondeur terminee : un message « fin » dont les coups racine sont ceux du moteur
  const fins = pr.filter(m => m.fin), R = finAvec.metrics.rootsByDepth;
  assert.strictEqual(fins.map(m => m.d).join(), '1,2,3');
  fins.forEach(m => { const attendu = R[m.d].map(r => [r.key, r.score, r.k, r.oppEject | 0]); assert.strictEqual(JSON.stringify(m.roots), JSON.stringify(attendu), 'profondeur ' + m.d);   // JSON : tableaux nes dans le contexte du fil
    assert.strictEqual(m.n, attendu.length); assert.strictEqual(m.i, attendu.length); });
  // les coupures par profondeur s'additionnent au total
  assert.strictEqual(Object.values(finAvec.metrics.depthInfo).reduce((a, x) => a + x.cuts, 0), finAvec.metrics.cuts);
  assert.ok(fins[2].depths.length === 3 && fins[2].depths.every(x => x.length === 5));
  // espace entre deux envois : 150 ms demandees, donc bien moins de messages que de coups racine notes
  const espaces = lancer(100000).filter(m => m.progress);
  assert.ok(espaces.length < pr.length && espaces.length >= 1, 'espacement : ' + espaces.length + ' contre ' + pr.length);
  // l'etat « observation » ne survit pas a la demande
  assert.strictEqual(ev('_obs'), null);
});

test('Observatoire IA : la page l’integre (panneau, onglets, niveaux, bouton, crochets du moteur, aucune dependance au serveur)', () => {
  const fs = require('fs'), path = require('path'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ['obsBasculer', 'obsActif', 'obsDebut', 'obsProgres', 'obsFin', 'obsSource', 'obsReanalyser'].forEach(f => assert.strictEqual(typeof ctx[f], 'function', f));
  assert.ok(html.includes('id="obs-btn-jeu"'));
  const lire = n => require('vm').runInContext(n, ctx);
  ['Vue générale', 'Recherche', 'Évaluation', 'Décision', 'Historique'].forEach(o => assert.ok(lire('_OBS_ONGLETS').some(x => x[1] === o), o));
  assert.strictEqual(lire('_OBS_NIVEAUX').map(x => x[0]).join(), 'spectateur,analyste,developpeur');
  // la clé d'un coup racine se relit en cases et direction
  const x = ctx._obsLireCle('3,2|3,3|3,4>1,0'); assert.deepStrictEqual(JSON.parse(JSON.stringify(x)), { cells: [{ r: 3, c: 2 }, { r: 3, c: 3 }, { r: 3, c: 4 }], dir: { q: 1, r: 0 } });
  // le panneau ne contacte aucun serveur
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', '59-observatoire-ia.js'), 'utf8');
  assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(src));
  // pas de balise <nav> ni <header> : le style global du site (nav fixe en haut de page) sortirait les onglets du panneau
  assert.ok(!/<nav[\s>]|<\/nav>/.test(src) && !/['"]<header/.test(src) && !/#obs-panneau (nav|header)\b/.test(src));
  // le moteur ne demande les mesures que si le panneau est ouvert ou le bandeau detaille actif
  const pg = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', '17-puzzle-interaction-and-lab-start.js'), 'utf8');
  assert.ok(/observe: \(typeof obsDemande === 'function' && obsDemande\(\)\) \? 150 : 0/.test(pg));
  assert.ok(pg.includes('id="ai-thinking-live"'));
});

test('Observatoire IA v3.06 : ce que fait un coup un coup plus loin, classement du direct, bandeau, rapport ; le plateau de la partie reste intact', () => {
  const vm = require('vm'), lire = n => vm.runInContext(n, ctx);
  const cle = (cells, dir) => cells.map(c => c.r + ',' + c.c).sort().join('|') + '>' + dir.q + ',' + dir.r;
  const a0 = ctx.rcToAxial(4, 0), a1 = ctx.rcToAxial(4, 1), gauche = { q: a0.q - a1.q, r: a0.r - a1.r };   // vers le bord gauche de la rangee 4
  // 3 noires poussent 2 blanches hors du plateau
  const bd = { '4,0': 'white', '4,1': 'white', '4,2': 'black', '4,3': 'black', '4,4': 'black', '8,2': 'black' };
  const avant = JSON.stringify(lire('board')), cB = ctx.CapturedByBlack.get(), cW = ctx.CapturedByWhite.get();
  const ej = ctx._obsAnalyseCoup(bd, 'black', cle([{ r: 4, c: 2 }, { r: 4, c: 3 }, { r: 4, c: 4 }], gauche));
  assert.ok(ej, 'analyse');
  assert.strictEqual(ej.type, 'eject'); assert.strictEqual(ej.n, 3); assert.strictEqual(ej.push, 2);
  assert.strictEqual(ctx._obsTypeTexte(ej), 'éjection (3 contre 2)');
  // une bille noire seule au bord, deux blanches derriere : apres un coup noir ailleurs, les blancs peuvent l'ejecter
  const bd2 = { '4,0': 'black', '4,1': 'white', '4,2': 'white', '8,2': 'black', '0,2': 'white' };
  const ailleurs = ctx._avecPlateau(JSON.parse(JSON.stringify(bd2)), 0, 0, () => ctx.getAllMovesForColor('black')).find(m => m.cells.every(c => c.r === 8));
  const r2 = ctx._obsAnalyseCoup(bd2, 'black', ctx.moveKey(ailleurs));
  assert.strictEqual(r2.type, 'ligne'); assert.strictEqual(r2.n, 1); assert.strictEqual(ctx._obsTypeTexte(r2), '1 bille');
  assert.ok(r2.risque >= 1, 'ejection adverse possible'); assert.strictEqual(r2.menace, 0);
  assert.ok(r2.dangerIA >= 1, 'la bille noire du bord est en danger');
  assert.strictEqual(ctx._obsAnalyseCoup(bd2, 'black', '4,0>9,9'), null, 'coup illegal : pas d analyse');
  // le plateau et les compteurs de la partie ne bougent pas
  assert.strictEqual(JSON.stringify(lire('board')), avant);
  assert.strictEqual(ctx.CapturedByBlack.get(), cB); assert.strictEqual(ctx.CapturedByWhite.get(), cW);
  // classement du direct : la derniere profondeur terminee par tous les fils l'emporte sur les notes partielles
  const L = { nFils: 1, parProf: { 1: { 0: [['x', 3], ['y', 7]] } }, fils: { 0: { w: 0, nodes: 10, cuts: 1, tt: 0, d: 2, ms: 5, max: 4, depths: [[1, 5, 1, 0, 7]], roots: [['a', 99]] } } };
  assert.strictEqual(ctx._obsClassement(L).tous[0][0], 'y');
  L.parProf = {}; L.fils[0].depths = [];
  assert.strictEqual(ctx._obsClassement(L).tous[0][0], 'a', 'sans profondeur terminee : ce qui est deja note');
  // mesures demandees si le panneau est ouvert OU le bandeau detaille actif
  assert.strictEqual(lire('OBS.ouvert = false; OBS.bandeau = false; obsDemande()'), false);
  assert.strictEqual(lire('OBS.bandeau = true; obsDemande()'), true);
  assert.strictEqual(ctx._obsCompact(25000), '25 k'); assert.strictEqual(ctx._obsCompact(2500000), '2,5 M');
  // rapport : lisible et en donnees, sans rien inventer
  lire('OBS.hist = [{ n: 5, couleur: "white", cle: "k", noms: { k: "a1b2", j: "c3d4" }, score: 1234, prof: 4, profTous: 3, ms: 1500, budget: 4000, noeuds: 20000, coupures: 2000, tt: 5, nFils: 1, tous: [["k", 1234, 10, 1], ["j", 900, 4, 0]], det: null }, { n: 7, couleur: "white", source: "livre" }]');
  const txt = ctx._obsRapportTexte();
  ['Coup 5', 'a1b2', '+1234', 'profondeur 4 (3 terminée)', '1. a1b2 +1234 ⚠', '2. c3d4 +900', 'Coup 7', 'sans calcul : livre', 'points internes'].forEach(x => assert.ok(txt.includes(x), x));
  const D = JSON.parse(JSON.stringify(ctx._obsRapportDonnees()));
  assert.strictEqual(D.coups.length, 2); assert.strictEqual(D.coups[0].candidats[0].ejectionAdverseEnsuite, true); assert.strictEqual(D.coups[1].sansCalcul, 'livre');
  assert.ok(!/memoire|mémoire|confiance|performance/i.test(JSON.stringify(D)), 'pas de mesure inventee');
  lire('OBS.hist = []; OBS.bandeau = true');
});

test('Observatoire IA v3.07 : fleches sur tout le groupe, coordonnees Aba-Pro, « pourquoi pas ce coup ? » fait de faits', () => {
  const g = ctx.rcToAxial(4, 0), h = ctx.rcToAxial(4, 1), gauche = { q: g.q - h.q, r: g.r - h.r };
  // en ligne : de la derniere bille (4,4) a la case d'arrivee de la premiere (4,1)
  const f = ctx._obsFlecheXY([{ r: 4, c: 2 }, { r: 4, c: 3 }, { r: 4, c: 4 }], gauche);
  assert.deepStrictEqual([f.a.x, f.a.y], [ctx.hexCoord(4, 4).x, ctx.hexCoord(4, 4).y]);
  assert.deepStrictEqual([f.b.x, f.b.y], [ctx.hexCoord(4, 1).x, ctx.hexCoord(4, 1).y]);
  // lateral : du milieu du groupe a son milieu d'arrivee, deplacement d'une case
  const autre = ctx.AX_DIRS.find(d => (d.q * gauche.r - d.r * gauche.q) !== 0);
  const l = ctx._obsFlecheXY([{ r: 4, c: 3 }, { r: 4, c: 4 }], autre);
  const m = { x: (ctx.hexCoord(4, 3).x + ctx.hexCoord(4, 4).x) / 2, y: (ctx.hexCoord(4, 3).y + ctx.hexCoord(4, 4).y) / 2 };
  assert.ok(Math.abs(l.a.x - m.x) < 1e-6 && Math.abs(l.a.y - m.y) < 1e-6, 'milieu du groupe');
  const pas = Math.hypot(ctx.hexCoord(4, 4).x - ctx.hexCoord(4, 3).x, ctx.hexCoord(4, 4).y - ctx.hexCoord(4, 3).y);
  assert.ok(Math.abs(Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) - pas) < 0.5, 'une case (coordonnees du site arrondies au centieme)');
  // coordonnees : les 9 lettres et les 9 chiffres d'Aba-Pro
  const svg = ctx._obsCoordsSVG();
  'abcdefghi'.split('').forEach(x => assert.ok(svg.includes('>' + x + '</text>'), x));
  for (let n = 1; n <= 9; n++) assert.ok(svg.includes('>' + n + '</text>'), String(n));
  // les fleches numerotees portent leur rang
  const p = ctx._obsPlateauSVG({}, [{ cells: [{ r: 4, c: 4 }], dir: gauche, col: '#66bb6a', epais: 8, num: 2 }], null, false);
  assert.ok(p.includes('>2</text>') && p.includes('<polygon'));
  // « pourquoi » : ecart, equivalent en billes, ejection vue par la recherche ; jamais d'elagage a la racine pretendu
  const R = { tous: [['k1', 500, 10, 0], ['k2', 200, 5, 1]], nomDe: k => (k === 'k1' ? 'a1b2' : 'c3d4'), cleRetenue: 'k1', racine: {}, couleur: 'black', det: null, dernier: true, prof: 3 };
  const pas2 = ctx._obsPourquoiHTML({ e: {} }, R, 'k2');
  ['Pourquoi pas c3d4 ?', 'Rang 2 sur 2', '300 points de moins que a1b2', '0,30 bille', '⚠', 'pas d’élagage à la racine'].forEach(x => assert.ok(pas2.includes(x), x));
  const ret = ctx._obsPourquoiHTML({ e: {} }, R, 'k1');
  ['Pourquoi a1b2 a été retenu', '300 points de plus que c3d4'].forEach(x => assert.ok(ret.includes(x), x));
  assert.ok(!/élagué tôt|coupé tôt|confiance/i.test(pas2 + ret));
});

test('Observatoire IA v3.08 : journal de la recherche, note de chaque coup profondeur apres profondeur, rapport', () => {
  const vm = require('vm'), lire = n => vm.runInContext(n, ctx);
  lire('OBS.ouvert = false; OBS.bandeau = true; OBS.hist = []');
  ctx.obsDebut('white', { time: 1000 });
  const msg = (d, roots, nodes) => ({ progress: 1, w: 0, d, max: 3, i: roots.length, n: roots.length, nodes, cuts: 1, tt: 0, ms: 10, fin: 1, roots, depths: [[d, nodes, 10, 1, roots[0][1]]] });
  ctx.obsProgres(msg(1, [['a', 300, 1, 0], ['b', 100, 1, 0]], 100), 1);
  ctx.obsProgres(msg(1, [['a', 300, 1, 0], ['b', 100, 1, 0]], 100), 1);   // meme profondeur deux fois : une seule ligne
  ctx.obsProgres(msg(2, [['b', 250, 1, 0], ['a', 50, 1, 0]], 900), 1);
  ctx.obsFin({ depth: 2, bestScore: 250, time: 40, nodes: 900, cuts: 2, ttHit: 0, depthInfo: {},
               rootsByDepth: { 1: [{ key: 'a', score: 300 }, { key: 'b', score: 100 }], 2: [{ key: 'b', score: 250 }, { key: 'a', score: 50 }] } }, 'white', { time: 1000 }, null);
  const e = lire('OBS.hist[OBS.hist.length - 1]');
  const j = JSON.parse(JSON.stringify(e.journal));
  assert.deepStrictEqual(j.map(x => x.k), ['debut', 'prof', 'prof', 'fin']);
  assert.strictEqual(j[1].cle, 'a'); assert.strictEqual(j[2].cle, 'b'); assert.strictEqual(j[2].chg, 'a', 'le meilleur coup change a la profondeur 2');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(e.parProfs)), { 1: [['a', 300], ['b', 100]], 2: [['b', 250], ['a', 50]] });
  // trajectoire : a menait a la profondeur 1, recule a la 2
  const T = JSON.parse(JSON.stringify(ctx._obsTrajectoire(e.parProfs, 'a')));
  assert.deepStrictEqual(T, [[1, 300, 1], [2, 50, 2]]);
  const html = ctx._obsJournalHTML(e.journal, k => (k === 'a' ? 'i5h5' : 'g5f5'));
  ['profondeur 1', 'le meilleur change : i5h5 → ', '<b>g5f5</b>', 'coup joué'].forEach(x => assert.ok(html.includes(x), x));
  // « pourquoi pas a ? » : il menait a la profondeur 1, la recherche plus profonde lui a trouve une reponse
  const R = { tous: [['b', 250, 1, 0], ['a', 50, 1, 0]], nomDe: k => (k === 'a' ? 'i5h5' : 'g5f5'), cleRetenue: 'b', racine: {}, couleur: 'white', det: null, dernier: true, prof: 2 };
  const pq = ctx._obsPourquoiHTML({ e }, R, 'a');
  ['Profondeur après profondeur', 'Était en tête à la profondeur 1 (+300)'].forEach(x => assert.ok(pq.includes(x), x));
  assert.ok(!/confiance|faux plafond/i.test(pq));
  // le rapport donne le meilleur coup par profondeur
  const D = JSON.parse(JSON.stringify(ctx._obsRapportDonnees()));
  assert.deepStrictEqual(D.coups[0].meilleurParProfondeur.map(x => x.profondeur + ':' + x.note), ['1:300', '2:250']);
  lire('OBS.hist = []; OBS.live = null');
});

test('Observatoire IA v3.09 : panneau reduit en une ligne, frise des decisions, courbe de la note par profondeur', () => {
  const vm = require('vm'), lire = n => vm.runInContext(n, ctx);
  lire('OBS.hist = [{ n: 2, couleur: "white", cle: "k", noms: { k: "i9h8" }, score: 300, prof: 3, ms: 1200 }, { n: 4, couleur: "white", source: "livre" }, { n: 6, couleur: "white", cle: "j", noms: { j: "g7f6" }, score: 50, prof: 3, ms: 900 }]; OBS.rev = -1; OBS.live = null');
  // ligne du panneau reduit
  assert.ok(ctx._obsLigneHUD({ mode: 'fini', e: lire('OBS.hist[0]') }).includes('coup 2 : i9h8 +300 · prof. 3'));
  assert.ok(ctx._obsLigneHUD({ mode: 'revue', e: lire('OBS.hist[1]') }).includes('sans calcul'));
  assert.ok(ctx._obsLigneHUD({ mode: 'vide' }).includes('En attente'));
  // frise : un point par coup, la chute de 250 points signalee, aucun point « en cours » hors calcul
  const f = ctx._obsFrise({ mode: 'fini' });
  assert.strictEqual((f.match(/class="obs-pt[ "]/g) || []).length, 3);
  assert.ok(f.includes('obs-pt-src') && f.includes('obs-pt-chute') && !f.includes('obs-pt-live'));
  // pas a pas : du direct au dernier coup, puis en arriere, puis retour au direct (sans canevas ici : drawBoard neutralise le temps du test)
  lire('var __dessin = drawBoard; drawBoard = function () {}');
  lire('obsRevoirPas(-1)'); assert.strictEqual(lire('OBS.rev'), 2);
  lire('obsRevoirPas(-1)'); assert.strictEqual(lire('OBS.rev'), 1);
  lire('obsRevoirPas(1); obsRevoirPas(1)'); assert.strictEqual(lire('OBS.rev'), -1);
  lire('obsRevoirPas(1)'); assert.strictEqual(lire('OBS.rev'), -1, 'deja au direct');
  lire('drawBoard = __dessin');
  // courbe par profondeur : un point par profondeur, orange quand le meilleur coup change
  const c = ctx._obsCourbeProf([{ d: 1, k: 'a', s: 129 }, { d: 2, k: 'a', s: 26 }, { d: 3, k: 'b', s: 102 }]);
  assert.strictEqual((c.match(/<circle/g) || []).length, 3);
  assert.strictEqual((c.match(/#ffb74d/g) || []).length, 1);
  ['+129', '+26', '+102', '>p3<'].forEach(x => assert.ok(c.includes(x), x));
  assert.strictEqual(ctx._obsCourbeProf([{ d: 1, k: 'a', s: 10 }]), '', 'une seule profondeur : pas de courbe');
  lire('OBS.hist = []; OBS.rev = -1');
});

test('v3.18, missions verifiables : cles de hachage d une graine fixe, partie a profondeur fixe recalculee coup par coup a l identique, triches detectees', () => {
  const vm = require('vm');
  const fil = () => { const { w, ev } = _filKaah(); return { w, ev, msg: (d) => { let out; w.postMessage = (m) => { out = m; }; w.__d = d; ev('self.onmessage({ data: __d })'); return out; } }; };
  const A = fil(), B = fil();
  assert.strictEqual(A.ev('JSON.stringify(ZOBRIST)'), B.ev('JSON.stringify(ZOBRIST)'), 'memes cles dans deux fils');
  assert.strictEqual(A.ev('ZTRAIT'), B.ev('ZTRAIT'));
  assert.ok(!/Math\.random\(/.test(ctx.AI_WORKER_CODE), 'plus aucun tirage non reproductible dans le fil');
  const wA = ctx._labComplet(vm.runInContext('AI_WEIGHT_PRESETS.texel', ctx)), wB = ctx._labComplet(ctx._aiPoidsNiveau(3));
  const M = { duelGame: true, id: 1, wA, wB, colorA: 'black', seed: 12345, msPerMove: 1e9, maxPlies: 14, drawWin: 300, ouverture: 4, equilibre: 600,
    cfgA: { depth: 1, ms: 1e9 }, cfgB: { depth: 1, ms: 1e9 }, arbitrage: 2 };
  const jouee = A.msg(M), coups = JSON.parse(JSON.stringify(jouee.moves.map((x) => ({ cells: x.cells, dir: x.dir }))));
  // la meme partie dans un fil qui a deja joue autre chose : identique
  B.msg(Object.assign({}, M, { seed: 999 }));
  assert.strictEqual(JSON.stringify(B.msg(M).moves), JSON.stringify(jouee.moves), 'reproductible apres une autre partie');
  // chaque demi-coup recalcule seul, dans un fil neuf : exactement le coup joue
  const tous = []; for (let i = M.ouverture; i < coups.length; i++) tous.push(i);
  const v = fil().msg(Object.assign({}, M, { forces: coups, verifier: tous }));
  assert.strictEqual(JSON.stringify(v.result.ecarts), '[]');
  assert.strictEqual(v.result.winner, jouee.result.winner); assert.strictEqual(v.result.why, jouee.result.why);
  assert.strictEqual(v.result.forces, coups.length);
  // un coup de l'ouverture change : refuse (l'ouverture vient de la graine)
  const ouv = JSON.parse(JSON.stringify(coups)); ouv[0] = coups[1];
  assert.strictEqual(fil().msg(Object.assign({}, M, { forces: ouv })).result.why, 'ouverture');
  // un coup legal mais autre que celui du moteur : ecart au demi-coup change
  const F = fil(); F.msg(Object.assign({}, M, { forces: coups.slice(0, 6) }));
  const k6 = JSON.stringify(coups[6]);
  const autre = F.ev('getAllMovesForColor(' + JSON.stringify(jouee.moves[6].col) + ').map(function(x){return {cells:x.cells.map(function(c){return {r:c.r,c:c.c};}),dir:{q:x.dir.q,r:x.dir.r}};})');
  const alt = JSON.parse(JSON.stringify(autre)).find((x) => JSON.stringify(x) !== k6);
  const tr = fil().msg(Object.assign({}, M, { forces: coups.slice(0, 6).concat([alt]), verifier: [6] })).result;
  assert.strictEqual(JSON.stringify(tr.ecarts), '[6]');
  // un coup illegal, un coup de trop, une partie inachevee
  const ill = JSON.parse(JSON.stringify(coups)); ill[7] = { cells: [{ r: 0, c: 0 }], dir: { q: 0, r: -1 } };
  assert.strictEqual(fil().msg(Object.assign({}, M, { forces: ill })).result.why, 'illegal');
  assert.strictEqual(fil().msg(Object.assign({}, M, { forces: coups.concat([coups[0]]) })).result.why, 'apresLaFin');
  assert.strictEqual(fil().msg(Object.assign({}, M, { forces: coups.slice(0, coups.length - 1) })).result.why, 'inacheve');
  // sans forces : la partie se joue comme avant (memes champs de resultat)
  assert.deepStrictEqual(Object.keys(jouee.result).sort(), ['cb', 'cw', 'plies', 'why', 'winner']);
});

test('v3.18, reseau de calcul : rien ne part tant que le serveur n est pas en ligne ; protocole de mission v1 ; onglet du Labo', () => {
  const vm = require('vm'), lire = (c) => vm.runInContext(c, ctx);
  assert.strictEqual(lire('BACKEND.enabled'), false);
  assert.strictEqual(ctx._rsUrl(), null);
  let appels = 0; const f0 = ctx.fetch; ctx.fetch = () => { appels++; return Promise.reject(new Error('non')); };
  const hote = { innerHTML: '' }; const g = ctx.document.getElementById; ctx.document.getElementById = (id) => id === 'lab-reseau-host' ? hote : g.call(ctx.document, id);
  try {
    ctx.renderLabReseau();
    assert.match(hote.innerHTML, /pas encore en ligne/);
    return ctx.reseauBrancher().then(() => {
      assert.strictEqual(appels, 0, 'aucune requete sans serveur'); assert.strictEqual(lire('RESEAU.branche'), false);
      const mi = { id: 7, poidsA: { center: 1 }, poidsB: { center: 2 }, couleurA: 'white', graine: 42, profondeur: 2, maxPlies: 80, ouverture: 6, equilibre: 600, drawWin: 300, arbitrage: 2, depart: null };
      assert.strictEqual(JSON.stringify(ctx._rsMessage(mi)), JSON.stringify({ duelGame: true, id: 7, wA: { center: 1 }, wB: { center: 2 }, colorA: 'white', seed: 42, msPerMove: 1e9, maxPlies: 80,
        drawWin: 300, ouverture: 6, equilibre: 600, cfgA: { depth: 2, ms: 1e9 }, cfgB: { depth: 2, ms: 1e9 }, arbitrage: 2, depart: null }), 'le meme message que le serveur (src/moteurIA.js, messagePartie)');
      const r = ctx._rsResultat({ moves: [{ cells: [{ r: 1, c: 2, x: 9 }], dir: { q: 1, r: 0, s: 3 }, col: 'black' }], result: { winner: 'A', why: '6capt', plies: 1, cb: 6, cw: 0 } }, 50);
      assert.strictEqual(JSON.stringify(r), JSON.stringify({ coups: [{ cells: [{ r: 1, c: 2 }], dir: { q: 1, r: 0 } }], vainqueur: 'A', pourquoi: '6capt', plies: 1, cb: 6, cw: 0, ms: 50 }));
      assert.ok(lire('LAB_ONGLETS').includes('reseau'));
      const html = _SRC_INDEX;
      assert.ok(html.includes('data-onglet="reseau"') && html.includes('id="lab-reseau-host"'));
      assert.ok(!/localStorage\.getItem\('abaReseauApi'\)/.test(html), 'pas d adresse de serveur reglable par le stockage local');
    });
  } finally { ctx.fetch = f0; ctx.document.getElementById = g; }
});

test('v3.17, arbre de recherche : le message « profondeur terminee » emporte la suite prevue de ses 10 meilleurs coups, sans rien changer au choix', () => {
  const { w, ev } = _filKaah();
  const B = ctx.LAYOUTS.belgian, b = {}; B.black.forEach(q => { b[q[0] + ',' + q[1]] = 'black'; }); B.white.forEach(q => { b[q[0] + ',' + q[1]] = 'white'; });
  const msgs = []; w.postMessage = m => msgs.push(m);
  const lancer = obs => { msgs.length = 0; w.__d = { board: JSON.parse(JSON.stringify(b)), capturedByBlack: 0, capturedByWhite: 0, color: 'black', depth: 3, time: 1e9, hist: null, observe: obs };
    ev('self.onmessage({ data: __d })'); return msgs.slice(); };
  const sans = lancer(0), avec = lancer(1), fin = avec[avec.length - 1];
  assert.strictEqual(JSON.stringify(fin.move), JSON.stringify(sans[sans.length - 1].move), 'meme coup');
  assert.strictEqual(fin.metrics.nodes, sans[sans.length - 1].metrics.nodes, 'memes positions');
  const pr = avec.filter(m => m.progress), fins = pr.filter(m => m.fin);
  assert.ok(pr.filter(m => !m.fin).every(m => m.pv === null), 'pas de suite dans les messages intermediaires');
  assert.strictEqual(fins.length, 3);
  fins.forEach(m => {
    const attendu = {}; fin.metrics.rootsByDepth[m.d].slice().sort((a, c) => c.score - a.score).slice(0, 10).forEach(r => { if (r.pv) attendu[r.key] = r.pv; });
    assert.strictEqual(JSON.stringify(m.pv), JSON.stringify(attendu), 'profondeur ' + m.d);
    assert.strictEqual(Object.keys(m.pv).length, Math.min(10, m.roots.length));
    Object.values(m.pv).forEach(l => assert.strictEqual(l.length <= m.d - 1, true, 'une suite de d-1 demi-coups au plus'));
  });
  assert.ok(Object.values(fins[2].pv).some(l => l.length === 2), 'a la profondeur 3, des suites de deux demi-coups');
  assert.strictEqual(ev('_obsCtx'), null);
});

test('v3.17, arbre de recherche dessine : en direct (en cours / note / pas encore note), suites du moteur, coup joue ; jamais de case « elaguee »', () => {
  const vm = require('vm'), lire = c => vm.runInContext(c, ctx);
  const { poserDisposition } = require('./harness'); poserDisposition(ctx, 'belgian');
  lire("OBS.ouvert = false; OBS.bandeau = true; OBS.hist = []; OBS.rev = -1; OBS.niveau = 'analyste'; OBS.sel = null; _obsArbreVue = 'simple'");
  const coups = ctx.getAllMovesForColor('black').slice(0, 4), K = Array.from(coups, m => ctx.moveKey(m));   // tableau de ce contexte-ci
  const nom = m => ctx.abaproOfficialLabels(m)[0];
  // une vraie reponse blanche apres le premier coup, puis une vraie reprise noire
  const suite = ctx._avecPlateau(JSON.parse(JSON.stringify(ctx.board)), 0, 0, () => {
    const jouer = (m, c) => { const info = ctx.validateMove(m.cells, m.dir, c); ctx.applyMove({ cells: m.cells, dir: m.dir, info }, c); };
    jouer(coups[0], 'black'); const r = ctx.getAllMovesForColor('white')[0], nr = nom(r); jouer(r, 'white');
    const r2 = ctx.getAllMovesForColor('black')[0];
    return { pv: [{ cells: r.cells, dir: r.dir, c: 'white' }, { cells: r2.cells, dir: r2.dir, c: 'black' }], noms: [nr, nom(r2)] };
  });
  ctx.obsDebut('black', { time: 5000 });
  const msg = (d, roots, o) => Object.assign({ progress: 1, w: 0, d, max: 5, i: roots.length, n: 4, cur: null, nodes: 1000 * d, cuts: 1, tt: 0, ms: 10, fin: 0, roots, depths: [], pv: null }, o || {});
  const p1 = [[1, 1000, 10, 1, 300]];   // la liste des profondeurs terminees, comme le moteur l'envoie
  ctx.obsProgres(msg(1, [[K[0], 300, 50, 0], [K[1], 200, 40, 0], [K[2], 100, 30, 0], [K[3], 50, 10, 0]], { fin: 1, i: 4, depths: p1, pv: { [K[0]]: suite.pv } }), 1);
  ctx.obsProgres(msg(2, [[K[1], 260, 60, 0]], { cur: K[2], depths: p1 }), 1);   // profondeur 2 : K1 deja note, K2 en cours, K0 pas encore
  const V = ctx._obsVue(); assert.strictEqual(V.mode, 'direct');
  const A = JSON.parse(JSON.stringify(ctx._obsArbreDonnees(V, false)));
  assert.strictEqual(A.prof, 2); assert.strictEqual(A.dFin, 1);
  assert.deepStrictEqual(A.coups.map(c => c.cle), K.slice(0, 3), 'classes selon la profondeur 1 terminee : l ordre ne saute pas');
  assert.deepStrictEqual(A.coups.map(c => c.etat), ['attente', 'notee', 'encours']);
  assert.deepStrictEqual(A.coups.map(c => [c.s, c.dS]), [[300, 1], [260, 2], [100, 1]], 'la note affichee et sa profondeur');
  assert.strictEqual(A.coups[0].meilleur, true);
  // le fil garde le nom du coup qu'il vient de finir : deja note, il n'est plus « en cours »
  ctx.obsProgres(msg(2, [[K[1], 260, 60, 0], [K[2], 120, 30, 0]], { cur: K[2], depths: p1 }), 1);
  assert.strictEqual(ctx._obsArbreDonnees(ctx._obsVue(), false).coups.map(c => c.etat).join(), 'attente,notee,notee');
  ctx.obsProgres(msg(2, [[K[1], 260, 60, 0]], { cur: K[2], depths: p1 }), 1);
  assert.strictEqual(JSON.stringify(A.coups[0].suite), JSON.stringify([{ n: suite.noms[0], c: 'white' }, { n: suite.noms[1], c: 'black' }]), 'la suite du moteur, en notation Aba-Pro');
  assert.deepStrictEqual(A.coups[1].suite, [], 'pas de suite inventee quand le moteur n en a pas envoye');
  const html = ctx._obsArbreHTML(V, false), svg = ctx._obsArbreSVG(ctx._obsArbreDonnees(V, false), false);
  K.slice(0, 3).forEach(k => assert.ok(html.includes('data-apercu="' + k + '"') && html.includes("obsChoisir('" + k + "')"), k));
  ['Arbre de recherche', 'Vue simplifiée', 'en cours', 'pas encore noté', 'noté à cette profondeur', '>p2<', 'une seule réponse par étage', '2. ' + suite.noms[0], '3. ' + suite.noms[1]].forEach(x => assert.ok(html.includes(x), x));
  assert.ok(!/lagu/i.test(svg), 'aucune case « elaguee » dans le dessin');
  assert.ok(svg.includes("obsArbreEtape('" + K[0] + "',-1)"), 'en direct, une case de la suite choisit le coup');
  // vue complete : 5 coups (ici 4 notes) ; Spectateur : toujours simplifiee ; Vue generale : simplifiee, lien vers Recherche
  lire("_obsArbreVue = 'complet'"); assert.strictEqual(ctx._obsArbreDonnees(V, false).coups.length, 4);
  lire("OBS.niveau = 'spectateur'"); assert.strictEqual(ctx._obsArbreDonnees(V, false).coups.length, 3);
  lire("OBS.niveau = 'analyste'");
  const compact = ctx._obsArbreHTML(V, true);
  assert.ok(compact.includes("obsOnglet('recherche');obsChoisir(") && compact.includes('détails →') && !compact.includes('<select'));
  assert.strictEqual(ctx._obsArbreDonnees(V, true).coups.length, 3);
  lire("_obsArbreVue = 'simple'");
  assert.ok(ctx._obsTabRecherche(V).includes('obs-ar-cadre') && ctx._obsTabGeneral(V).includes('obs-ar-cadre'), 'dans les deux onglets');
  // apres le coup : le coup joue en vert, meme hors des 3 premiers ; les cases de la suite menent a l etape du plateau
  const det = { racine: { board: JSON.parse(JSON.stringify(ctx.board)), cB: 0, cW: 0 }, couleur: 'black',
    prof: [{ d: 2, noeuds: 900, lignes: [300, 200, 150, 100].map((sc, i) => ({ cells: coups[i].cells, dir: coups[i].dir, s: sc, k: 10 + i, pv: i === 0 ? suite.pv.slice(0, 1) : [] })) }] };
  const Vf = { mode: 'fini', e: { cle: K[3], couleur: 'black', det, noeuds: 900, prof: 2 } };
  const F = JSON.parse(JSON.stringify(ctx._obsArbreDonnees(Vf, false)));
  assert.deepStrictEqual(F.coups.map(c => c.cle), [K[0], K[1], K[3]]);
  assert.deepStrictEqual(F.coups.map(c => c.meilleur), [false, false, true]);
  assert.strictEqual(JSON.stringify(F.coups[0].suite), JSON.stringify([{ n: suite.noms[0], c: 'white' }]));
  const svgF = ctx._obsArbreSVG(ctx._obsArbreDonnees(Vf, false), false);
  assert.ok(svgF.includes("obsArbreEtape('" + K[0] + "',2)") && !svgF.includes('>p2<'));
  lire("OBS.live = null; OBS.hist = []; OBS.sel = null");
});

test('v3.16, bibliotheques des CDN verifiees octet pour octet ; SheetJS lu hors de la page, et seulement en texte', async () => {
  const fs = require('fs'), path = require('path'), vm = require('vm'), lire = n => vm.runInContext(n, ctx);
  const csp = _SRC_INDEX.match(/Content-Security-Policy" content="([^"]*)"/)[1].split(';').map(x => x.trim());
  // v3.22 : plus de 'unsafe-inline' ; les blocs du fichier sont nommés par leur empreinte (test v3.22 plus bas)
  assert.ok(/^script-src 'self' blob:( 'sha256-[A-Za-z0-9+/]{43}=')+$/.test(csp.find(x => x.indexOf('script-src') === 0)), 'les CDN ne servent plus de script directement');
  // l'empreinte de Three.js est celle de la copie du site, identique au paquet npm three@0.160.0
  const vendor = fs.readFileSync(path.join(__dirname, '..', 'vendor', 'three.module.js'));
  const h = 'sha384-' + require('crypto').createHash('sha384').update(vendor).digest('base64');
  assert.strictEqual(lire('BIB_THREE_SHA384'), h);
  assert.ok(/^sha384-[A-Za-z0-9+/]{64}$/.test(lire('BIB_XLSX_SHA384')));
  assert.ok(!_SRC_INDEX.includes('cdnjs.cloudflare.com/ajax/libs/xlsx') && !_SRC_INDEX.includes('cdnjs.cloudflare.com/ajax/libs/three'), 'cdnjs retire');
  // verification : le faux est refuse, on passe a la source suivante ; aucun bon fichier : refus
  const avant = { crypto: ctx.crypto, fetch: ctx.fetch, btoa: ctx.btoa }, appels = [];
  ctx.crypto = require('crypto').webcrypto; if (!ctx.btoa) ctx.btoa = s => Buffer.from(s, 'binary').toString('base64');
  ctx.fetch = url => { appels.push(url); const c = /faux/.test(url) ? Buffer.concat([vendor, Buffer.from('x')]) : vendor;
    return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(c.buffer.slice(c.byteOffset, c.byteOffset + c.length)) }); };
  try {
    const buf = await ctx._bibVerifiee(['https://faux.test/a.js', 'https://bon.test/b.js'], h);
    assert.strictEqual(buf.byteLength, vendor.length); assert.strictEqual(appels.join(' '), 'https://faux.test/a.js https://bon.test/b.js');
    await assert.rejects(ctx._bibVerifiee(['https://faux.test/a.js'], h), /empreinte différente/);
  } finally { ctx.crypto = avant.crypto; ctx.fetch = avant.fetch; if (!avant.btoa) delete ctx.btoa; }
  // SheetJS : dans un fil jetable, borne dans le temps ; seules des lignes de texte reviennent
  const lecteur = _SRC_INDEX.slice(_SRC_INDEX.indexOf('function _advLireClasseur'), _SRC_INDEX.indexOf('function _advRowsFromWorkbook'));
  assert.ok(lecteur.includes('new Worker(url)') && lecteur.includes('w.terminate()') && lecteur.includes('ADV_XLSX_DELAI_MS'));
  assert.ok(!_SRC_INDEX.includes("s.src = SOURCES[i];"), 'plus de <script> SheetJS dans la page');
  assert.strictEqual(JSON.stringify(ctx._advLignesSures([[1, null, { a: 1 }], 'x', [true]])), '[["1","","[object Object]"],[],["true"]]');
  assert.strictEqual(JSON.stringify(ctx._advLignesSures({ length: 3 })), '[]');
});

test('v3.15, l Observatoire IA dans la colonne de droite : un onglet, pas une fenetre ; le plateau tient dans sa colonne', () => {
  const vm = require('vm'), lire = n => vm.runInContext(n, ctx), src = _SRC();
  assert.ok(src.includes('id="gtab-obs"') && src.includes('id="gpanel-obs"') && src.includes('id="obs-sb-hote"'), 'onglet et emplacement dans la colonne');
  assert.ok(src.includes("if (typeof _obsOngletLateral === 'function') _obsOngletLateral(tab === 'obs');"), 'changer d onglet ouvre ou ferme l Observatoire');
  assert.ok(src.includes("(lateral ? '' : '<button class=\"obs-ic\" data-click=\"obsReduire()\""), 'dans la colonne : ni reduire ni plein ecran');
  assert.ok(src.includes("p = document.createElement(lateral ? 'div' : 'aside'); p.id = 'obs-panneau'; (lateral ? hote : document.body).appendChild(p);"));
  assert.ok(src.includes('#obs-panneau.obs-sb{position:static') && src.includes('@media (min-width:1700px){body.obs-lateral .game-layout{grid-template-columns:280px minmax(0,1fr) 420px}}'));
  assert.ok(/#game-board-wrap \{[^}]*min-width: 0; max-width: 100%;/.test(src), 'le plateau retrecit avec sa colonne');
  assert.ok(src.includes('.game-layout { grid-template-columns: minmax(0, 1fr); }'), 'en pile : la colonne ne depasse pas l ecran');
  lire('var __d = drawBoard, __r = _obsRendu; drawBoard = function () {}; _obsRendu = function () {}; OBS.ouvert = false; OBS.grand = true; OBS.reduit = true; OBS.surPlateau = { x: 1 }');
  try {
    ctx._obsOngletLateral(true);
    assert.strictEqual(lire('OBS.ouvert'), true); assert.strictEqual(ctx.localStorage.getItem('abaObs'), '1');
    assert.strictEqual(lire('OBS.grand'), false); assert.strictEqual(lire('OBS.reduit'), false, 'plus de reglages de fenetre');
    ctx._obsOngletLateral(false);
    assert.strictEqual(lire('OBS.ouvert'), false); assert.strictEqual(ctx.localStorage.getItem('abaObs'), '0'); assert.strictEqual(lire('OBS.surPlateau'), null, 'onglet ferme : plus de fleches');
  } finally { lire('drawBoard = __d; _obsRendu = __r; OBS.ouvert = false'); ctx.localStorage.removeItem('abaObs'); }
});

test('v3.14, « L IA reflechit » dans la barre du joueur : dernier calcul, ligne courte, « Jouer maintenant » seulement pendant le calcul', () => {
  const vm = require('vm'), lire = n => vm.runInContext(n, ctx);
  const { poserDisposition } = require('./harness'); poserDisposition(ctx, 'standard');
  // le dernier calcul : coup, note, profondeur, temps, pour CETTE partie seulement
  const m = ctx.getAllMovesForColor('white')[0];
  ctx._iaBarreNoter({ bestScore: -49.4, depth: 5, time: 87700 }, m);
  const d = lire('_iaBarreDernier');
  assert.strictEqual(d.gen, lire('_aiGen'));
  assert.strictEqual(d.txt, ctx._notationCoupBrut(m.cells, m.dir) + ' ' + ctx._evalReflexionTexte(-49) + ' · prof. 5 · ' + ctx._msTexte(87700));
  // « Jouer maintenant » : rien au repos, meme si la zone est visible
  const gEl = ctx.document.getElementById;
  ctx.document.getElementById = id => (id === 'ai-thinking' ? { style: { display: 'flex' } } : gEl(id));
  lire('var __joue = 0, __ex = executeAIMove; executeAIMove = function () { __joue++; }; _iaReflechit = false; _aiForcing = false; var __go = GameOver.get(); GameOver.set(false)');
  try { ctx.forceAINow(); } finally { ctx.document.getElementById = gEl; }
  assert.strictEqual(lire('__joue'), 0, 'au repos : ne joue rien'); assert.strictEqual(lire('_aiForcing'), false);
  lire('executeAIMove = __ex; GameOver.set(__go)');
  // la zone et ses regles d'affichage, la ligne courte de l'Observatoire
  const src = _SRC();
  ['#ai-thinking.ia-en-barre{position:static!important', '.clock-bar.avec-ia{flex-wrap:wrap', '#ai-thinking.au-repos .ia-calc{display:none!important}', "_ancrerBoutonsPlateau"].forEach(x => assert.ok(src.includes(x), x));
  assert.ok(src.includes("if (typeof _iaBarreMaj === 'function') { try { _iaBarreMaj(); } catch (e) {} }"), 'les barres repeintes mettent la zone a jour');
  const L = { t0: Date.now() - 1500, racine: {}, coups: new Map([['k', { n: 'f2f3' }]]), fils: {}, top: [], journal: [], jProf: {} };
  const C0 = ctx._obsClassement; ctx._obsClassement = () => ({ a: { d: 5, max: 8, nodes: 1100000 }, tous: [['k', -49]] });
  try {
    const n = ctx._evalReflexionTexte(-49), court = ctx._obsLigneDirect(L, Date.now(), true), long = ctx._obsLigneDirect(L, Date.now());
    assert.ok(court.startsWith('meilleur : f2f3 ' + n + ' · prof. 5/8 · '), court);
    assert.ok(long.startsWith('prof. 5/8 · ') && long.endsWith(' · meilleur : f2f3 ' + n), 'hors barre : l ordre d avant : ' + long);
  } finally { ctx._obsClassement = C0; }
});

test('v3.13, temps reels des niveaux : rien sans la case, profondeur terminee par tous les fils, croissance et temps estime', () => {
  const vm = require('vm'), lire = n => vm.runInContext(n, ctx);
  ctx.localStorage.removeItem('abaTempsReels'); ctx.localStorage.removeItem('abaTempsReelsActif');
  lire('var __mode = GameMode.get(), __niv = aiDifficulty; GameMode.set("ai"); aiDifficulty = "5"');
  const di = fins => { const o = {}; fins.forEach((f, i) => { o[i + 1] = { nodes: 1, ms: 1, fin: f, cuts: 0 }; }); return o; };
  const m = { depth: 3, time: 2600, parFil: [{ depthInfo: di([20, 180]) }, { depthInfo: di([25, 200, 2400]) }] };
  assert.strictEqual(ctx.trNoter(m, 'white', { time: 2500, depth: 4 }), false, 'case non cochee : rien');
  assert.strictEqual(ctx.trLire().c.length, 0);
  ctx.localStorage.setItem('abaTempsReelsActif', '1');
  assert.strictEqual(ctx.trNoter(m, 'white', { time: 2500, depth: 4 }), true);
  const e = ctx.trLire().c[0];
  assert.strictEqual(JSON.stringify(e.f), '[25,200]', 'la profondeur 3 n est pas terminee par tous les fils ; le plus lent fait le temps');
  assert.strictEqual(e.n, '5'); assert.strictEqual(e.fils, 2); assert.strictEqual(e.D, 4); assert.strictEqual(e.b, 2500);
  lire('aiDifficulty = "1"'); assert.strictEqual(ctx.trNoter(m, 'white', { time: 200, depth: 1 }), false, 'niveau 1 : au hasard, rien a mesurer');
  lire('aiDifficulty = "5"; GameMode.set("pvp")'); assert.strictEqual(ctx.trNoter(m, 'white', { time: 2500, depth: 4 }), false, 'hors partie contre l IA : rien');
  lire('GameMode.set("ai")'); assert.strictEqual(ctx.trNoter({ depth: 0, time: 0 }, 'white', { time: 2500, depth: 4 }), false, 'coup sans calcul : rien');
  // resume : croissance (mediane des fin(d)/fin(d-1)), temps estime pour terminer la profondeur prevue
  const C = [];
  for (let i = 0; i < 10; i++) C.push({ n: '5', b: 2500, D: 4, ms: 2500, fils: 1, f: [20 + i, 200, 2000] });            // prof. 3 terminee, 4 jamais
  for (let i = 0; i < 6; i++) C.push({ n: '4', b: 1200, D: 3, ms: 1100, fils: 1, f: [20, 200, 2000] });                  // prof. 3 terminee
  const S = ctx.trResume({ v: 1, c: C });
  const q = C.map(x => x.f[1] / x.f[0]).sort((a, b) => a - b), med = (q[7] + q[8]) / 2;
  assert.ok(Math.abs(S.R[2] - med) < 1e-9, 'croissance 1 -> 2 : mediane ' + S.R[2] + ' / ' + med); assert.strictEqual(S.R[3], 10);
  const g5 = S.groupes.find(g => g.n === '5'), g4 = S.groupes.find(g => g.n === '4');
  assert.strictEqual(g5.atteinte, 0); assert.strictEqual(JSON.stringify(g5.dist), '{"3":10}');
  assert.strictEqual(g5.besoin80, 20000, 'prof. 4 jamais vue : la derniere croissance mesuree (x10), marquee extrapolee'); assert.strictEqual(g5.extrap, true);
  assert.strictEqual(g4.atteinte, 1); assert.strictEqual(g4.besoin80, null, 'moins de 10 coups : pas d estimation');
  assert.ok(S.groupes.indexOf(g4) < S.groupes.indexOf(g5), 'ranges par niveau');
  // 1 500 coups au plus, les plus anciens sortent
  const d = { v: 1, c: [] }; for (let i = 0; i < 1500; i++) d.c.push({ n: '5', b: 2500, D: 4, ms: i, fils: 1, f: [1] });
  ctx.localStorage.setItem('abaTempsReels', JSON.stringify(d)); ctx.trNoter(m, 'white', { time: 2500, depth: 4 });
  const d2 = ctx.trLire(); assert.strictEqual(d2.c.length, 1500); assert.strictEqual(d2.c[0].ms, 1);
  // le tableau du Labo
  ctx.localStorage.setItem('abaTempsReels', JSON.stringify({ v: 1, c: C, depuis: Date.now() }));
  const hote = { innerHTML: '' }, gEl = ctx.document.getElementById;
  ctx.document.getElementById = id => (id === 'lab-temps-host' ? hote : gEl(id));
  try { ctx.renderTempsReels(); } finally { ctx.document.getElementById = gEl; }
  const h = hote.innerHTML;
  assert.ok(h.includes('En vraie partie, sur cet appareil') && h.includes('checked') && h.includes('≈ 20 s') && h.includes('extrapolé') && h.includes('déjà atteinte'), h.slice(0, 300));
  ctx.trEffacer(); assert.strictEqual(ctx.trLire().c.length, 0);
  ctx.localStorage.removeItem('abaTempsReelsActif'); lire('GameMode.set(__mode); aiDifficulty = __niv');
});

test('v3.13, chance de gain mesuree : tranches de meme effectif, jamais decroissantes, et calage de bout en bout sur les vraies positions', async () => {
  const vm = require('vm'), lire = n => vm.runInContext(n, ctx);
  // tranches : 4 de 3 notes ; la 2e gagne plus souvent que la 3e -> fusionnees
  const notes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], res = [0, 0, 0, 1, 1, 1, 0, 0.5, 1, 1, 1, 1];
  const T = ctx._prTranches(notes, res, 4);
  assert.strictEqual(JSON.stringify(T.map(x => [x.lo, x.hi, x.n])), '[[1,3,3],[4,9,6],[10,12,3]]');
  assert.ok(Math.abs(T[1].p - 4.5 / 6) < 1e-12); assert.ok(T.every((x, i) => i === 0 || x.p >= T[i - 1].p));
  const c = { t: T };
  assert.strictEqual(ctx._prTranche(c, -50), T[0], 'en dessous : la tranche extreme'); assert.strictEqual(ctx._prTranche(c, 99), T[2]);
  assert.strictEqual(ctx._prTranche(c, 9.4), T[1]); assert.strictEqual(ctx._prTranche(c, 9.6), T[2], 'entre deux tranches : la plus proche');
  // de bout en bout, avec un vrai fil de calcul (le code du moteur) a la place des fils du navigateur
  await _pos63();
  const W = _filKaah().w;
  ctx.__fauxFil = () => { const f = { w: { onmessage: null, terminate() {}, postMessage(msg) { setImmediate(() => { const r = W.texelTermes(msg.positions, msg.cles); f.w.onmessage({ data: { texelTermes: true, id: msg.id, f: r.f, m: r.m } }); }); } } }; return f; };
  lire('var __creer = _txCreerFil; _txCreerFil = function () { return __fauxFil(); }');
  ctx.localStorage.removeItem('abaObsProba');
  const poids = ctx._labComplet(ctx.AI_WEIGHT_PRESETS.texel);
  assert.strictEqual(ctx.prProba(500, poids), null, 'pas encore mesure : rien');
  const r = await ctx.prCalibrer(poids, { maxPos: 640, tranches: 8 });
  lire('_txCreerFil = __creer');
  assert.ok(r && r.n === 640 && r.parties > 100, JSON.stringify(r && { n: r.n, parties: r.parties }));
  assert.ok(r.t.length >= 3 && r.t.every((x, i) => i === 0 || (x.p >= r.t[i - 1].p && x.lo >= r.t[i - 1].hi)), 'tranches rangees, frequences croissantes');
  assert.strictEqual(r.t.reduce((a, x) => a + x.n, 0), 640);
  assert.ok(ctx.prProba(-8000, poids) < 0.3 && ctx.prProba(8000, poids) > 0.7, 'deux billes de retard / d avance');
  assert.ok(ctx.prCalage(poids) && !ctx.prCalage(ctx._labComplet({})), 'un calage par jeu de poids');
  // l'Observatoire : ligne de la Vue generale, section de l'onglet Evaluation, rapport
  const e = { score: 2600, det: { poids: ctx.AI_WEIGHT_PRESETS.texel } };
  assert.ok(ctx._obsProbaLigne(e).includes('Chance de gain mesurée') && ctx._obsProbaLigne(e).includes('le camp au trait a gagné'));
  assert.ok(ctx._obsProbaSection(e).includes('obs-sel') && ctx._obsProbaSection(e).includes('fusionnées'));
  assert.ok(ctx._obsProbaLigne({ score: 1, det: { poids: { center: 1 } } }).includes('pas encore mesurée'));
  ctx.localStorage.removeItem('abaObsProba');
});

test('v3.13, methode Texel : l echelle s est le vrai minimum de l erreur (la recherche ternaire s arretait sur le plateau)', async () => {
  await _pos63();
  const { w } = _filKaah(), I = ctx._lpTexelIndices(), cles = ctx._labCles();
  const L = I.app.filter((x, j) => j % 15 === 0), T = w.texelTermes(L.map(i => JSON.parse(JSON.stringify(ctx._lpPourFil(i)))), cles);
  const R = L.map(ctx._txResultatPour), w0 = cles.map(k => ctx._labComplet({})[k]);
  const s = ctx._txEchelle(T, R, w0), e = ctx._txErreur(T, R, w0, s);
  let mini = Infinity; for (let k = 0; k <= 300; k++) mini = Math.min(mini, ctx._txErreur(T, R, w0, Math.exp(Math.log(1e-5) + (Math.log(2e-2) - Math.log(1e-5)) * k / 300)));
  assert.ok(e <= mini + 1e-5, 'erreur ' + e + ' pour s = ' + s + ', minimum sur la grille ' + mini);
  assert.ok(s > 1e-4 && s < 2e-3, 's = ' + s + ' (l ancienne recherche donnait environ 0,006)');
});

test('Observatoire IA v3.12 : carte de chaleur, apercu apres un coup, la revue reste en place pendant le calcul suivant', () => {
  const vm = require('vm'), lire = n => vm.runInContext(n, ctx);
  const { poserDisposition } = require('./harness'); poserDisposition(ctx, 'belgian');
  const coups = ctx.getAllMovesForColor('black'), cle = m => ctx.moveKey(m);
  // chaleur : la meilleure note des coups qui menent a chaque case, pleine pour le 1er, pale au 10e, rien au-dela
  const tous = coups.slice(0, 14).map((m, i) => [cle(m), 500 - 10 * i, 1, 0]);
  const H = ctx._obsChaleur(tous, k => k);
  const casesDe = k => ctx._obsCasesVisees(ctx._obsLireCle(k)).map(n => n.r + ',' + n.c);
  casesDe(tous[0][0]).forEach(k => assert.strictEqual(H[k].i, 1, 'case du meilleur coup : couleur pleine'));
  const attendu = {};
  tous.slice(0, 10).forEach(x => casesDe(x[0]).forEach(k => { if (!(k in attendu) || x[1] > attendu[k]) attendu[k] = x[1]; }));
  assert.deepStrictEqual(Object.keys(H).sort(), Object.keys(attendu).sort(), 'seules les cases des 10 premiers coups');
  Object.keys(H).forEach(k => assert.ok(Math.abs(H[k].i - (1 - 0.82 * (500 - attendu[k]) / 90)) < 1e-9, k));
  assert.ok(Object.values(H).every(h => h.i >= 0.18 - 1e-9 && /\(\+\d+/.test(h.t)), 'note dans l\'infobulle');
  assert.deepStrictEqual(Object.keys(ctx._obsChaleur([[tous[0][0], 7, 1, 0]], k => k)).length, casesDe(tous[0][0]).length, 'un seul coup : ses cases, en plein');
  // apercu : la position apres le coup, avec les regles du site, sans toucher au plateau de la partie
  const avant = JSON.stringify(ctx.board), racine = JSON.parse(avant), m = coups.slice(0, 14).find(x => x.cells.length > 1) || coups[0];   // un coup de la liste notee
  const ap = ctx._obsApres(racine, 'black', cle(m));
  assert.strictEqual(JSON.stringify(ctx.board), avant, 'plateau de la partie intact');
  assert.strictEqual(JSON.stringify(racine), avant, 'position analysee intacte');
  const n = (bd, c) => Object.values(bd).filter(v => v === c).length;
  assert.strictEqual(n(ap.board, 'black'), n(racine, 'black')); assert.strictEqual(n(ap.board, 'white'), n(racine, 'white'));
  m.cells.forEach(c => { const a = ctx.rcToAxial(c.r, c.c), d = ctx.axialToRc(a.q + m.dir.q, a.r + m.dir.r); assert.strictEqual(ap.board[d.r + ',' + d.c], 'black'); assert.ok(ap.marques[d.r + ',' + d.c], 'bille deplacee cerclee'); });
  assert.strictEqual(ctx._obsApres(racine, 'black', cle(m)), ap, 'garde en memoire');
  assert.strictEqual(ctx._obsApres(racine, 'black', '0,0>-1,0'), null, 'coup impossible : pas d\'apercu');
  // mini plateau : meme structure (legende, note) avec ou sans apercu, pour que la liste ne bouge pas sous la souris
  const R = { tous, nomDe: k => 'x' + k.length, racine, couleur: 'black' }, rang = k => tous.findIndex(x => x[0] === k) + 1;
  lire('OBS.chaleur = true; OBS.survol = null');
  const sans = ctx._obsMiniRecherche(R, tous.slice(0, 3).map(x => x[0]), null, rang);
  lire('OBS.survol = ' + JSON.stringify(cle(m)));
  const avec = ctx._obsMiniRecherche(R, tous.slice(0, 3).map(x => x[0]), null, rang);
  assert.ok(sans.includes('obs-chaud') && !avec.includes('obs-chaud'));
  assert.ok(avec.includes('👁 Après') && avec.includes('billes déplacées cerclées'));
  const forme = h => (h.match(/class="obs-(lege|note|ligne obs-mini-rech)"/g) || []).join();
  assert.strictEqual(forme(avec), forme(sans));
  lire('OBS.survol = null; OBS.chaleur = false');
  assert.ok(!ctx._obsMiniRecherche(R, [], null, rang).includes('obs-chaud'), 'chaleur masquee');
  lire('OBS.chaleur = true');
  // vraie pause : en revue d'un coup passe, un nouveau calcul ne ramene plus au direct
  lire('var __dessin = drawBoard; drawBoard = function () {}; OBS.ouvert = false; OBS.bandeau = true');
  lire('OBS.hist = [{ n: 2, couleur: "white", cle: "k", noms: { k: "i9h8" }, score: 300, prof: 3, ms: 1200 }, { n: 4, couleur: "white", cle: "j", noms: { j: "g7f6" }, score: 50, prof: 3, ms: 900 }]; OBS.rev = 0; OBS.sel = "k"');
  ctx.obsDebut('white', { time: 1000 });
  assert.strictEqual(lire('OBS.rev'), 0); assert.strictEqual(lire('OBS.sel'), 'k', 'le coup choisi dans la revue reste choisi');
  assert.strictEqual(lire('_obsVue().mode'), 'revue');
  ctx.obsFin({ depth: 1, bestScore: 10, time: 5, nodes: 9, cuts: 0, ttHit: 0, depthInfo: {}, rootsByDepth: { 1: [{ key: 'a', score: 10 }] } }, 'white', { time: 1000 }, null);
  assert.strictEqual(lire('OBS.rev'), 0); assert.strictEqual(lire('OBS.hist.length'), 3);
  lire('obsRevoir(-1)'); ctx.obsDebut('white', { time: 1000 }); assert.strictEqual(lire('OBS.sel'), null, 'au direct : remis a zero comme avant');
  // 60 coups gardes : le coup en revue garde sa place quand le plus ancien sort, et s'il sort lui-meme, retour au direct
  lire('OBS.hist = []; for (var i = 0; i < 60; i++) OBS.hist.push({ n: i, couleur: "white", source: "livre" }); OBS.rev = 5');
  ctx.obsSource('livre', 'white');
  assert.strictEqual(lire('OBS.rev'), 4); assert.strictEqual(lire('OBS.hist[OBS.rev].n'), 5);
  lire('OBS.rev = 0'); ctx.obsSource('livre', 'white'); assert.strictEqual(lire('OBS.rev'), -1);
  lire('drawBoard = __dessin; OBS.hist = []; OBS.rev = -1; OBS.live = null; OBS.sel = null');
});

test('Observatoire IA : deux fleches qui partent de la meme bille ont chacune leur pastille de rang visible', () => {
  const pris = {}, xy1 = { a: { x: 100, y: 100 }, b: { x: 200, y: 100 } }, xy2 = { a: { x: 100, y: 100 }, b: { x: 100, y: 200 } };
  const p1 = ctx._obsPastille(xy1, pris), p2 = ctx._obsPastille(xy2, pris);
  assert.deepStrictEqual([p1.x, p1.y], [100, 100]);
  assert.deepStrictEqual([p2.x, p2.y], [100, 155], 'la 2e pastille glisse le long de sa fleche');
  const g = ctx.rcToAxial(4, 0), h = ctx.rcToAxial(4, 1), gauche = { q: g.q - h.q, r: g.r - h.r };
  const autre = ctx.AX_DIRS.find(d => !(d.q === gauche.q && d.r === gauche.r));
  const svg = ctx._obsPlateauSVG({}, [{ cells: [{ r: 4, c: 4 }], dir: gauche, col: '#66bb6a', num: 1 }, { cells: [{ r: 4, c: 4 }], dir: autre, col: '#ffb74d', num: 2 }], null, false);
  const cercles = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="17"/g)].map(m => m[1] + ',' + m[2]);
  assert.strictEqual(cercles.length, 2); assert.notStrictEqual(cercles[0], cercles[1]);
});

test('Documentation illustree de l\'analyse : chaque image citee existe et reste legere, chaque page a sa traduction et son lien', () => {
  const fs = require('fs'), path = require('path'), R = f => path.join(__dirname, '..', f);
  const pages = [['docs-fr/Observatoire-IA.fr.md', 'docs-en/Observatoire-IA.en.md'], ['docs-fr/Analyse.fr.md', 'docs-en/Analyse.en.md'], ['docs-fr/Reflexion-IA.fr.md', 'docs-en/Reflexion-IA.en.md'],
    ['docs-fr/Calcul-distribue.fr.md', 'docs-en/Calcul-distribue.en.md'],   // v3.18 : le reseau de calcul
    ['docs-fr/Plans.fr.md', 'docs-en/Plans.en.md'],
    ['docs-fr/Cartes-des-donnees.fr.md', 'docs-en/Cartes-des-donnees.en.md']];   // v3.27 : les cartes des donnees   // les plans du site, en deux langues
  const vues = new Set();
  pages.forEach(([fr, en]) => {
    [fr, en].forEach(f => {
      const t = fs.readFileSync(R(f), 'utf8');
      const imgs = [...t.matchAll(/!\[[^\]]+\]\(\.\.\/(docs-img\/[^)]+)\)/g)].map(m => m[1]);
      assert.ok(imgs.length >= 1, f + ' : au moins une capture');
      imgs.forEach(i => { assert.ok(fs.existsSync(R(i)), f + ' : ' + i); assert.ok(fs.statSync(R(i)).size < 600 * 1024, i + ' trop lourde'); vues.add(i); });
      // liens entre pages : tous vers des fichiers qui existent
      [...t.matchAll(/\]\(((?:\.\.\/docs-(?:fr|en)\/)?[A-Za-z-]+\.(?:fr|en)\.md)(?:#[^)]*)?\)/g)].forEach(m => assert.ok(fs.existsSync(path.join(path.dirname(R(f)), m[1])), f + ' -> ' + m[1]));
    });
    assert.ok(fs.readFileSync(R(fr), 'utf8').startsWith('🇬🇧 [English version](../' + en + ')'));
    assert.ok(fs.readFileSync(R(en), 'utf8').startsWith('🇫🇷 [Version française](../' + fr + ')'));
    assert.ok(fs.readFileSync(R('docs-fr/Home.fr.md'), 'utf8').includes('](' + path.basename(fr) + ')'), 'accueil FR -> ' + fr);
    assert.ok(fs.readFileSync(R('docs-en/Home.en.md'), 'utf8').includes('](' + path.basename(en) + ')'), 'accueil EN -> ' + en);
  });
  // aucune image orpheline dans docs-img
  // v3.50 : docs-img contient aussi les PDF assembles des planches, qui sont
  // cites comme des LIENS et non comme des images (un PDF ne s'affiche pas dans
  // une page markdown). Le test des planches verifie leur presence et leur
  // citation ; ici on ne juge que les images.
  fs.readdirSync(R('docs-img')).filter(f => /\.(webp|png|jpe?g|gif|svg)$/i.test(f))
    .forEach(f => assert.ok(vues.has('docs-img/' + f), 'image non citee : ' + f));
});

test('Labo, banc des niveaux : une partie entre hauts niveaux n\'est plus tuee par le chien de garde (temps par coup des deux camps)', () => {
  const t = (a, b) => ({ plies: 80, ms: 400, cfgA: ctx._niveauCfg(a), cfgB: ctx._niveauCfg(b) });
  // pire cas d'une partie niveau 7 contre niveau 6 : 40 coups a 5 s et 40 a 3,5 s
  const pire = 40 * ctx.AI_DIFFICULTY_CONFIG['7'].time + 40 * ctx.AI_DIFFICULTY_CONFIG['6'].time;
  assert.ok(ctx._labDelaiChien(t(7, 6)) > pire, 'le chien de garde laisse le temps de finir');
  assert.ok(ctx._labDelaiChien(t(5, 4)) > 40 * 2500 + 40 * 1200);
  // sans reglage par niveau (autres bancs), le delai d'avant est garde
  assert.strictEqual(ctx._labDelaiChien({ plies: 80, ms: 400 }), Math.max(120000, 3 * 80 * 400 + 30000));
  assert.strictEqual(ctx._labDelaiChien({ plies: 80, ms: 400, cfgA: { mode: 'hasard' }, cfgB: null }), 126000);
});

test('v3.19, preuve de travail (captcha sans tiers) : SHA-256 du jeu identique a celui de Node, defi resolu, demandee a l inscription et sur demande a la connexion, rien sans serveur', async () => {
  const crypto = require('crypto');
  const hex = (u) => Buffer.from(u).toString('hex');
  // longueurs 0 a 200 : un, deux, quatre blocs, et les bords 55 / 56 / 64
  for (const n of [0, 1, 3, 55, 56, 57, 63, 64, 65, 119, 120, 200]) {
    const m = crypto.randomBytes(n);
    assert.strictEqual(hex(ctx._sha256Octets(new Uint8Array(m))), crypto.createHash('sha256').update(m).digest('hex'), n + ' octets');
  }
  // un defi au format du serveur (abalassembly-api, src/preuve.js) : la reponse se verifie avec Node
  const sel = crypto.randomBytes(16).toString('hex');
  const defi = Buffer.from(JSON.stringify({ s: sel, e: Date.now() + 60000, b: 12 })).toString('base64url') + '.signature';
  const p = await ctx._preuveResoudre(defi);
  assert.strictEqual(p.defi, defi);
  const h = crypto.createHash('sha256').update(sel + ':' + p.nonce).digest();
  assert.ok(ctx._bitsNuls(new Uint8Array(h)) >= 12, '12 bits nuls en tete');
  assert.strictEqual(ctx._bitsNuls(new Uint8Array([0, 0x0f])), 12);
  assert.strictEqual(ctx._bitsNuls(new Uint8Array([0x80])), 0);

  // les echanges : inscription = defi d abord ; connexion = defi seulement si le serveur le demande
  const appels = []; const f0 = ctx.fetch;
  const repondre = (statut, b) => Promise.resolve({ status: statut, json: () => Promise.resolve(b) });
  const defiFacile = Buffer.from(JSON.stringify({ s: 'ab', e: 0, b: 2 })).toString('base64url') + '.x';
  let echecs = 0;
  ctx.fetch = (url, o) => {
    const corps = o.body ? JSON.parse(o.body) : null; appels.push([url.replace('https://api.essai', ''), !!(corps && corps.preuve)]);
    if (url.endsWith('/auth/defi')) return repondre(200, { defi: defiFacile, bits: 2 });
    if (url.endsWith('/auth/login') && !corps.preuve && echecs >= 3) return repondre(401, { error: 'preuve', preuveRequise: true });
    return repondre(200, { user: { username: 'Alex' }, token: 't' });
  };
  try {
    assert.strictEqual((await ctx._authServeur('', '/auth/login', {}, false)).statut, 0);
    assert.strictEqual(appels.length, 0, 'aucune requete sans serveur');
    const ins = await ctx._authServeur('https://api.essai/', '/auth/signup', { email: 'a@b.c' }, true);
    assert.strictEqual(ins.statut, 200);
    assert.deepStrictEqual(appels.splice(0), [['/auth/defi', false], ['/auth/signup', true]]);
    await ctx._authServeur('https://api.essai', '/auth/login', { email: 'a@b.c' }, false);
    assert.deepStrictEqual(appels.splice(0), [['/auth/login', false]], 'joueur normal : aucune preuve');
    echecs = 3;
    const r = await ctx._authServeur('https://api.essai', '/auth/login', { email: 'a@b.c' }, false);
    assert.strictEqual(r.statut, 200);
    assert.deepStrictEqual(appels.splice(0), [['/auth/login', false], ['/auth/defi', false], ['/auth/login', true]]);
  } finally { ctx.fetch = f0; }
  // le Labo (reseau de calcul) passe par la meme connexion
  assert.ok(/_authServeur\(_rsUrl\(\) \|\| '', '\/auth\/login'/.test(_SRC_INDEX));
  assert.ok(!/hcaptcha|recaptcha|turnstile|challenges\.cloudflare/i.test(_SRC_INDEX), 'aucun service de captcha tiers');
});

test('v3.19, wiki : chaque lien des pages recopiees par tools/wiki.js mene quelque part (page du wiki, fichier du depot, image)', () => {
  const fs = require('fs'), path = require('path');
  const W = require('../tools/wiki.js'), R = path.join(__dirname, '..');
  const pagesDepot = fs.readdirSync(path.join(R, 'docs-fr')).filter((f) => f.endsWith('.fr.md')).map((f) => f.replace(/\.fr\.md$/, ''));
  const pagesWiki = new Set(pagesDepot.concat(W.WIKI_SEULEMENT.map((x) => x[0])));
  const casses = [];
  for (const p of pagesDepot) {
    const texte = W.convertir(fs.readFileSync(path.join(R, 'docs-fr', p + '.fr.md'), 'utf8'));
    for (const [, cible] of texte.matchAll(/\]\(([^)\s]*)\)/g)) {
      const c = cible.split('#')[0];
      if (!c) continue;
      const depot = /^https:\/\/(github\.com\/ocj94\/Abalassembly\/(blob|tree)\/main|raw\.githubusercontent\.com\/ocj94\/Abalassembly\/main)\/(.+)$/.exec(c);
      if (depot) { if (!fs.existsSync(path.join(R, depot[3]))) casses.push(p + ' → ' + cible); continue; }
      if (/^(https?:|mailto:)/.test(c)) continue;
      if (!pagesWiki.has(c)) casses.push(p + ' → ' + cible);
    }
  }
  assert.deepStrictEqual(casses, []);
  assert.strictEqual(W.lien('Analyse.fr.md#rapport'), 'Analyse#rapport');
  assert.strictEqual(W.lien('../docs-img/reflexion-ia.webp'), 'https://raw.githubusercontent.com/ocj94/Abalassembly/main/docs-img/reflexion-ia.webp');
  assert.strictEqual(W.lien('../games/'), 'https://github.com/ocj94/Abalassembly/tree/main/games/');
});

test('v3.20, Gym Cerveau : Commencer ouvre l exercice sur sa vue sans le lancer ; Demarrer le lance ; Retour revient a la liste ; un duel lance sans attendre', () => _duelBac(({ els }) => {
  const ST = _r58('GYM_STARTERS'), lances = [], vrai = ST.memory;
  ST.memory = () => lances.push('memory');
  try {
    els['gym-vue-exercice'] = { style: { display: 'none' } };
    els['gym-exercise-start'] = { style: { display: 'none' } };
    els['gym-exercise-board'] = { innerHTML: '', style: {} };
    ctx.startGymExercise('memory');
    assert.deepStrictEqual(lances, [], 'Commencer ne lance rien');
    assert.strictEqual(els['gym-vue-exercice'].style.display, 'block', 'l exercice a sa vue');
    assert.strictEqual(els['gym-exercise-start'].style.display, 'block', 'bouton Demarrer');
    assert.match(els['gym-exercise-board'].innerHTML, /Démarrer/);
    assert.match(els['gym-exercice-titre'].textContent, /Mémoire/);
    ctx.gymSetLevel(3);
    assert.deepStrictEqual(lances, [], 'changer de niveau ne lance rien non plus');
    ctx.gymDemarrer();
    assert.deepStrictEqual(lances, ['memory'], 'Demarrer lance l exercice');
    assert.strictEqual(els['gym-exercise-start'].style.display, 'none');
    ctx.gymRetourListe();
    assert.strictEqual(els['gym-vue-exercice'].style.display, 'none', 'retour a la liste');
    ctx.gymSetLevel(2);
    assert.deepStrictEqual(lances, ['memory'], 'sur la liste, changer de niveau ne lance rien');
    ctx._duelLancerExercice('memory', 7);
    assert.deepStrictEqual(lances, ['memory', 'memory'], 'une manche de duel part tout de suite (son propre decompte)');
    assert.strictEqual(els['gym-vue-exercice'].style.display, 'block');
  } finally { ST.memory = vrai; ctx.gymRetourListe(); }
  // l adresse : #gym-exercice, que Retour referme
  assert.strictEqual(_r58("_adrLire('gym-exercice')"), 'gymexo');
  assert.ok(/gymexo:\s+\{ id: 'gym-vue-exercice'/.test(_SRC_INDEX));
}));

test('v3.21, polices hebergees : plus aucun appel a Google Fonts (jeu, ecosysteme, CSP), polices embarquees a jour et sous licence, champs et interrupteurs nommes', () => {
  const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
  const eco = fs.readFileSync(path.join(R, 'ecosysteme.html'), 'utf8');
  for (const [nom, txt] of [['index.html', _SRC_INDEX], ['ecosysteme.html', eco]])
    assert.ok(!/fonts\.googleapis|fonts\.gstatic/.test(txt), nom + ' appelle encore Google Fonts');
  assert.match(_SRC_INDEX, /font-src 'self' data:;/);
  // la piece embarquee correspond aux fichiers de fonts/ (sinon : node tools/polices.js && node tools/build.js)
  const P = require('../tools/polices.js'), part = fs.readFileSync(path.join(R, 'src', '01b-polices.part'), 'utf8');
  for (const [nom, slug, poids] of P.JEU) {
    assert.ok(fs.existsSync(path.join(R, 'fonts', 'OFL-' + slug + '.txt')), 'licence de ' + nom);
    for (const w of poids) {
      const b64 = fs.readFileSync(path.join(R, 'fonts', P.fichier(slug, w))).toString('base64');
      assert.ok(part.includes("font-family:'" + nom + "';font-style:normal;font-weight:" + w + ';font-display:swap;src:url(data:font/woff2;base64,' + b64 + ')'), nom + ' ' + w);
    }
  }
  for (const [, slug, poids] of P.ECOSYSTEME) for (const w of poids) assert.ok(fs.existsSync(path.join(R, 'fonts', P.fichier(slug, w))), slug + ' ' + w);
  assert.match(eco, /href="fonts\/ecosysteme\.css"/);
  assert.match(_SRC_INDEX, /Autres sites contactés : <strong>aucun à l'ouverture<\/strong>/);
  // accessibilite : les champs et les plateaux sans etiquette d'avant ont leur nom
  ['contrast-range', 'creator-c1', 'avfx-s1d', 'bench-depth', 'setup-layout-select'].forEach(id =>
    assert.ok(new RegExp('id="' + id + '" aria-label="[^"]+"').test(_SRC_INDEX), id));
  assert.match(_SRC_INDEX, /role="switch" aria-checked="'\+on\+'" aria-label="'\+/);
  // telephone : les plateaux d'Analyse et d'Editeur retrecissent, la page Photo passe sur une colonne
  assert.match(_SRC_INDEX, /\.outil-plateau canvas \{ width: 100%; height: auto; \}/);
  assert.ok((_SRC_INDEX.match(/class="outil-plateau"/g) || []).length === 2);
  assert.ok(_SRC_INDEX.lastIndexOf('.camera-layout { grid-template-columns: 1fr; }') > _SRC_INDEX.indexOf('.camera-layout {\n  min-height: 100vh'), 'la regle telephone vient apres la regle de base');
});

// ═══════════════════════════════════════════
// v3.52 : la page Nouveautes est relevee dans le journal, jamais recopiee
// ═══════════════════════════════════════════
// v3.52 : la page Les chiffres ne recite rien, elle lit le site
// ═══════════════════════════════════════════
// v3.53 : les mentions legales nomment l'hebergeur
// ═══════════════════════════════════════════
test('\u2696\ufe0f Mentions legales : l\u2019hebergeur est nomme, avec son adresse et le bon fondement', () => {
  /* La LCEN exige le nom et l'adresse de l'hebergeur de TOUT editeur. Un editeur non
     professionnel peut, lui, rester anonyme — mais seulement s'il publie ces deux
     elements-la (art. 1-1, II). Sans eux, l'anonymat n'est pas couvert. */
  const i = _SRC_INDEX.indexOf('id="page-mentions"');
  assert.ok(i > 0, 'la page des mentions legales existe');
  const page = _SRC_INDEX.slice(i, _SRC_INDEX.indexOf('id="page-privacy"'));

  assert.match(page, /GitHub, Inc\./, 'le nom de l\u2019hebergeur');
  assert.match(page, /88 Colin P\. Kelly Jr\. Street/, 'son adresse');
  assert.match(page, /San Francisco, CA 94107/, 'la suite de l\u2019adresse');
  assert.match(page, /GitHub Pages/, 'ce qui sert les pages');

  /* Le fondement a demenage : la loi SREN du 21 mai 2024 a transfere ces obligations de
     l'article 6, III a l'article 1-1, en vigueur depuis le 23 mai 2024. Citer 6-III comme
     fondement ACTUEL serait faux ; le citer comme ancien emplacement est exact. */
  assert.match(page, /article 1-1/, 'le fondement en vigueur');
  assert.match(page, /2024-449/, 'la loi qui l\u2019a deplace');
  assert.match(page, /auparavant à l'article 6, III/, '6-III n\u2019est cite que comme ancien emplacement');
  assert.ok(!/en application de l'article 6, III/i.test(page), '6-III ne doit pas etre donne comme fondement actuel');

  // le regime d'anonymat repose sur une condition : l'identite est chez l'hebergeur
  assert.match(page, /non professionnel/, 'la qualite d\u2019editeur non professionnel');
  assert.match(page, /communiqués à celui-ci|communiqu/, 'la condition : identite communiquee a l\u2019hebergeur');
});

// ═══════════════════════════════════════════
test('📊 Les chiffres : chaque plan lit une source vivante, aucun nombre n\u2019est ecrit dans le module', () => {
  const fs = require('fs'), path = require('path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', '68-chiffres-animes.js'), 'utf8');

  /* Le coeur du dispositif : les huit plans se construisent depuis le site lui-meme. Si un
     chiffre etait recopie ici, la page mentirait des la version suivante — c'est exactement ce
     qui etait arrive au poids du fichier sur le blueprint avant la v3.49. */
  ['_sbBanques', 'ARCHI_CHIFFRES', 'LAB_CFG_DEFAULT', 'APP_POIDS', 'LAYOUTS'].forEach(s =>
    assert.ok(src.includes(s), 'la page doit lire ' + s));

  /* Aucun grand nombre en dur dans le code du module : les seuls chiffres admis sont les
     constantes d'affichage (durees, rayons, coordonnees du dessin), toutes inferieures a 1000. */
  const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');          // sans les commentaires
  /* Seuls deux grands nombres sont admis : la duree d'un plan (7000 ms) et la conversion
     octets -> Mo (104857,6). Tout le reste doit venir des donnees embarquees. */
  const ADMIS = ['7000', '104857'];
  const gros = (code.match(/(?<![\d.])\d{4,}\b/g) || []).filter(x => ADMIS.indexOf(x) < 0);
  assert.deepStrictEqual(gros, [],
    'nombre ecrit en dur dans 68-chiffres-animes.js : il doit venir des donnees');

  // les plans se construisent, et leurs chiffres sont ceux du site
  const plans = ctx.chifPlans();
  assert.ok(plans.length >= 6, 'au moins six plans, obtenu ' + plans.length);
  const parCle = {}; plans.forEach(p => { parCle[p.cle] = p; });
  const B = ctx._sbBanques().map(b => b.length);
  const A = JSON.parse(JSON.stringify(_r60('ARCHI_CHIFFRES')));
  assert.strictEqual(parCle.corpus.chiffre, B.reduce((a, b) => a + b, 0), 'le total du corpus');
  assert.strictEqual(parCle.empreintes.chiffre, A.empreintes, 'les empreintes');
  assert.strictEqual(parCle.tables.chiffre, A.positions4v2, 'les positions des tables de finale');
  assert.deepStrictEqual(parCle.sources.barres.map(b => b[1]), B, 'les quatre banques, dans l\u2019ordre');

  // chaque plan a un titre, une unite et une phrase : pas de plan a moitie ecrit
  plans.forEach(p => {
    assert.ok(p.titre && p.unite && p.dessous, p.cle + ' : titre, unite et phrase');
    assert.ok(typeof p.chiffre === 'number' && isFinite(p.chiffre), p.cle + ' : un nombre');
  });

  // la page existe, et le mouvement reduit est prevu
  assert.ok(_SRC_INDEX.includes('id="page-chiffres"') && _SRC_INDEX.includes('id="chif-corps"'), 'la page');
  assert.ok(src.includes('prefers-reduced-motion'), 'le mouvement reduit');
});

// ═══════════════════════════════════════════
test('📰 Nouveautés : la liste est exactement ce que tools/nouveautes.js relève dans les deux journaux', () => {
  const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
  const N = require('../tools/nouveautes.js');
  assert.strictEqual(fs.readFileSync(path.join(R, 'src', 'main', '67-nouveautes-liste.js'), 'utf8'), N.contenu(),
    'node tools/nouveautes.js');

  /* Et aucune version du journal ne peut disparaitre de la page : chacune est soit dans la
     liste titree, soit dans les muettes du debut. C'est la lecon de la v3.49 — un chiffre
     recopie derive, un chiffre releve ne peut pas. */
  const src = fs.readFileSync(path.join(R, 'src', 'main', '67-nouveautes-liste.js'), 'utf8');
  const titrees = JSON.parse(src.match(/const NOUV_VERSIONS = (\[[\s\S]*?\n\]);/)[1]).map(v => v[0]);
  const muettes = JSON.parse(src.match(/const NOUV_MUETTES = (\[[^\]]*\]);/)[1]);
  const journal = [...fs.readFileSync(path.join(R, 'CHANGELOG.md'), 'utf8').matchAll(/^## \[([^\]]+)\]/gm)].map(m => m[1]);
  assert.deepStrictEqual(journal.filter(v => !titrees.includes(v) && !muettes.includes(v)), [],
    'une version du journal ne figure nulle part sur la page');
  assert.strictEqual(titrees.length + muettes.length, journal.length, 'aucune version en double');

  // les deux journaux restent alignes : meme nombre de versions, meme ordre
  const en = [...fs.readFileSync(path.join(R, 'CHANGELOG.en.md'), 'utf8').matchAll(/^## \[([^\]]+)\]/gm)].map(m => m[1]);
  assert.deepStrictEqual(en, journal, 'CHANGELOG.en.md doit suivre CHANGELOG.md version pour version');

  // la page existe et sait se remplir
  assert.ok(_SRC_INDEX.includes('id="page-nouveautes"') && _SRC_INDEX.includes('id="nouv-corps"'), 'la page');
  assert.ok(_SRC_INDEX.includes('function renderNouveautesPage'), 'le rendu');
});

test('v3.22, sans code dans le HTML : aucun gestionnaire en ligne, CSP sans unsafe-inline et empreintes justes, liste des actions a jour, interpreteur sur', () => {
  const fs = require('fs'), path = require('path'), crypto = require('crypto'), R = path.join(__dirname, '..');
  // 1. plus aucun onclick=, onchange=… dans le HTML du fichier, ni dans le HTML que le JS fabrique
  const inline = /(^|[^A-Za-z_.$-])on(click|change|input|keydown|keyup|mouseover|mouseout|mouseenter|mouseleave|toggle|submit|blur|focus|load|error|dblclick|pointerdown|pointerup|touchstart|wheel|contextmenu)=\\?["']/;
  const fichiers = [];
  const ajouter = (d) => fs.readdirSync(d).forEach((f) => { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) ajouter(p); else if (/\.(part|js)$/.test(f)) fichiers.push(p); });
  ajouter(path.join(R, 'src'));
  const fautifs = [];
  for (const f of fichiers) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (inline.test(l)) fautifs.push(path.relative(R, f) + ':' + (i + 1) + ' ' + l.trim().slice(0, 90)); });
  assert.deepStrictEqual(fautifs, [], 'gestionnaire en ligne : utiliser data-click="…" (src/main/00a-actions.js)');
  assert.ok(!inline.test(_SRC_INDEX.replace(/<script[\s\S]*?<\/script>/g, '')), 'index.html : HTML sans gestionnaire en ligne');
  assert.ok(!/setAttribute\(\s*['"]on[a-z]+['"]/.test(_SRC_INDEX), 'ni par setAttribute');
  // 2. CSP : pas de 'unsafe-inline' pour les scripts, et une empreinte exacte par bloc exécutable
  const csp = _SRC_INDEX.match(/Content-Security-Policy" content="([^"]*)"/)[1];
  const scriptSrc = csp.split(';').map(x => x.trim()).find(x => x.startsWith('script-src'));
  assert.ok(!scriptSrc.includes('unsafe-inline') && !scriptSrc.includes('unsafe-eval'), scriptSrc.slice(0, 60));
  const B = require('../tools/build.js');
  const attendues = B.empreintesScripts(_SRC_INDEX);
  assert.ok(attendues.length >= 5, attendues.length + ' blocs');
  assert.deepStrictEqual(scriptSrc.split(' ').filter(x => x.startsWith("'sha256-")), attendues, 'empreintes à jour (node tools/build.js)');
  const blocs = [..._SRC_INDEX.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)].filter(m => !/\ssrc=|type="application\/ld\+json"/.test(m[1] || ''));
  assert.strictEqual(blocs.length, attendues.length);
  blocs.forEach((m, i) => assert.strictEqual("'sha256-" + crypto.createHash('sha256').update(m[2], 'utf8').digest('base64') + "'", attendues[i]));
  assert.ok(!/\beval\(|new Function\(/.test(blocs.map(m => m[2]).join('\n').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')), 'ni eval ni new Function (sinon il faudrait unsafe-eval)');
  // 3. la liste des actions est à jour, et chaque action est une fonction du jeu
  const A = require('../tools/actions.js');
  assert.strictEqual(fs.readFileSync(path.join(R, 'src', 'main', '00b-actions-liste.js'), 'utf8'), A.contenu(), 'node tools/actions.js');
  const tout = fichiers.filter(f => f.endsWith('.js')).map(f => fs.readFileSync(f, 'utf8')).join('\n');
  const DEJA_ABSENTES = [];
  const absentes = A.noms().filter(n => !DEJA_ABSENTES.includes(n) && !new RegExp('(function\\s+' + n.replace(/\$/g, '\\$') + '\\s*\\(|(const|let|var)\\s+' + n.replace(/\$/g, '\\$') + '\\s*=|window\\.' + n.replace(/\$/g, '\\$') + '\\s*=)').test(tout));
  assert.deepStrictEqual(absentes, [], 'actions sans fonction');
  // 4. l'interpréteur : ce qu'il accepte, et ce qu'il refuse sans rien exécuter
  const an = (s) => vm_run('JSON.stringify(_actAnalyser(' + JSON.stringify(s) + '))');
  const vm_run = (c) => require('vm').runInContext(c, ctx);
  vm_run('console.__err = console.error; console.error = function(){}');
  try {
    assert.strictEqual(an("setupPick('mode','ai',this)"), JSON.stringify([{ nom: 'setupPick', args: [{ v: 'mode' }, { v: 'ai' }, { el: true }] }]));
    assert.strictEqual(an("event.stopPropagation();f(-2.5, true, null, this.value, this.dataset.k, event)"),
      JSON.stringify([{ special: 'arret' }, { nom: 'f', args: [{ v: -2.5 }, { v: true }, { v: null }, { prop: 'value' }, { data: 'k' }, { ev: true }] }]));
    assert.strictEqual(an("g('l\\'apostrophe');return false"), JSON.stringify([{ nom: 'g', args: [{ v: "l'apostrophe" }] }, { special: 'retour' }]));
    assert.strictEqual(an("event.preventDefault();closeModal('signup');showPage('mentions')"),
      JSON.stringify([{ special: 'defaut' }, { nom: 'closeModal', args: [{ v: 'signup' }] }, { nom: 'showPage', args: [{ v: 'mentions' }] }]));
    // tout ce qui n'est pas une valeur simple est refusé en bloc : rien de l'attribut ne s'exécute
    for (const piege of ["alert(document.cookie)", "f(a)", "f(1+1)", "x=1", "f(this.parentNode)", "f(window)", "f('a'); g(fetch('//x'))", "f()(", "document.cookie"])
      assert.strictEqual(an(piege), 'null', piege);
    assert.strictEqual(an("alert(document.cookie)"), 'null', 'argument non permis');
    assert.strictEqual(an("x=1"), 'null');
    assert.strictEqual(an("f(1+1)"), 'null');
    assert.strictEqual(vm_run("typeof _ACTIONS.alert + typeof _ACTIONS.eval + typeof _ACTIONS.fetch"), 'undefinedundefinedundefined', 'alert, eval, fetch ne sont pas des actions');
  } finally { vm_run('console.error = console.__err'); }
});

test('v3.23, Musee : le filtre existe et ne s affiche que s il y a des pieces ; bandeau de langue en bas ; pas de double marge en haut sur telephone', () => {
  const vm = require('vm'), lire = n => vm.runInContext(n, ctx);
  assert.strictEqual(lire('typeof filterMuseum'), 'function');
  assert.match(_SRC_INDEX, /id="museum-filter-btns"/);
  assert.match(_SRC_INDEX, /style="display:none;gap:7px;flex-wrap:wrap;margin-bottom:24px" id="museum-filter-btns"/);
  // un faux musee de trois pieces : le filtre montre la bonne
  const cartes = ['luxe', 'bois', 'luxe voyage'].map(c => ({ getAttribute: () => c, style: { display: '' } }));
  const boutons = [{ classList: { toggle(k, v) { this.v = v; } } }, { classList: { toggle(k, v) { this.v = v; } } }];
  const qsa0 = ctx.document.querySelectorAll;
  ctx.document.querySelectorAll = (s) => s.indexOf('museum-grid') >= 0 ? cartes : s.indexOf('filter-btn') >= 0 ? boutons : [];
  try {
    ctx.filterMuseum('luxe', boutons[1]);
    assert.deepStrictEqual(cartes.map(c => c.style.display), ['', 'none', '']);
    assert.deepStrictEqual(boutons.map(b => b.classList.v), [false, true]);
    ctx.filterMuseum('all', boutons[0]);
    assert.deepStrictEqual(cartes.map(c => c.style.display), ['', '', '']);
  } finally { ctx.document.querySelectorAll = qsa0; }
  assert.match(_SRC_INDEX, /#lang-banner \{[^}]*position: fixed; left: 0; right: 0; bottom: 0;/);
  assert.match(_SRC_INDEX, /\.page > div\[style\*="padding-top:64px"\] \{ padding-top: 0 !important; \}/);
  assert.match(_SRC_INDEX, /@media \(min-width: 901px\) \{\n  #engage-bar \{ padding-top: 76px !important; \}\n  #page-aide > div:first-child \{ padding-top: 80px !important; \}/);
  assert.match(_SRC_INDEX, /id="gym-vue-exercice" class="gym-vue-exercice" style="display:none;padding:96px 60px 80px/);
});

test('v3.24, campagne auto-jeu : le formulaire du Labo envoie A seul, en parties, ouverture 8 ; le bilan affiche les positions', async () => {
  const vm = require('vm'), lire = (c) => vm.runInContext(c, ctx);
  const hote = { innerHTML: '' }, champs = { 'rs-c-type': 'autojeu', 'rs-c-nom': 'base 1', 'rs-c-a': 'n:3', 'rs-c-prof': '2', 'rs-c-paires': '1000' };
  const g = ctx.document.getElementById, f0 = ctx.fetch, corps = [];
  ctx.document.getElementById = (id) => id === 'lab-reseau-host' ? hote : (id in champs ? { value: champs[id], style: {} } : g.call(ctx.document, id));
  ctx.fetch = (url, o) => { corps.push([url, o.body ? JSON.parse(o.body) : null]);
    const rep = url.endsWith('/ordo/campagnes') ? { ok: true, campagne: 9, missions: 1000 } : { familles: [], missions: {}, campagnes: [], executants: [] };
    return Promise.resolve({ status: 200, json: () => Promise.resolve(rep) }); };
  lire("BACKEND.enabled = true; BACKEND.url = 'https://api.essai'; RESEAU.jeton = 'j'; RESEAU.user = { role: 'admin' };"
    + "RESEAU.etat = { familles: [], missions: {}, campagnes: [{ id: 9, nom: 'base 1', type: 'autojeu', paires: 1000, etat: 'active', profondeur: 2,"
    + " bilan: { type: 'autojeu', parties: 12, positions: 1234, noir: 5, blanc: 4, nulles: 3, fins: {} } }] };");
  try {
    ctx.renderReseau();
    assert.match(hote.innerHTML, /🧠 <b>base 1<\/b> \(auto-jeu, profondeur 2, 1000 parties\) : 12 parties faites — 1\s?234 positions · Noirs 5 · nulles 3 · Blancs 4/);
    assert.match(hote.innerHTML, /<option value="autojeu">auto-jeu \(base de positions\)<\/option>/);
    await ctx.rsCreerCampagne();
    const [url, b] = corps.find(c => c[0].endsWith('/ordo/campagnes'));
    assert.strictEqual(url, 'https://api.essai/ordo/campagnes');
    assert.strictEqual(b.type, 'autojeu'); assert.strictEqual(b.parties, 1000); assert.strictEqual(b.ouverture, 8);
    assert.ok(!('poidsB' in b) && !('paires' in b), 'pas d adversaire');
    assert.strictEqual(JSON.stringify(b.poidsA), JSON.stringify(lire("_rsPoids('n:3')")));
    champs['rs-c-type'] = 'duel'; champs['rs-c-b'] = 'p:texel'; champs['rs-c-paires'] = '50'; corps.length = 0;
    await ctx.rsCreerCampagne();
    const d = corps.find(c => c[0].endsWith('/ordo/campagnes'))[1];
    assert.strictEqual(d.type, undefined); assert.strictEqual(d.paires, 50); assert.ok(d.poidsB);
  } finally {
    ctx.fetch = f0; ctx.document.getElementById = g;
    lire("BACKEND.enabled = false; BACKEND.url = null; RESEAU.jeton = null; RESEAU.user = null; RESEAU.etat = null; RESEAU.journal.length = 0;");
  }
});

test('v3.25, accessibilite : contrastes AA des couleurs du site et des cartes de chaleur, plateaux nommes, clavier sur les data-click', () => {
  const vm = require('vm'), lire = (c) => vm.runInContext(c, ctx);
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = (h) => { const n = parseInt(h.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255]; return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // le premier bloc qui definit --muted est le :root du theme de base (le contraste renforce vient apres)
  const racine = /\{[^{}]*--muted: #[0-9a-f]{6};[^{}]*\}/.exec(_SRC_INDEX)[0], v = (n) => new RegExp('--' + n + ': (#[0-9a-f]{6})').exec(racine)[1];
  // texte secondaire et or attenue : au moins 4,5:1 sur le fond et sur les cartes
  ['muted', 'gold-dim'].forEach(function (t) { ['bg', 'surface2'].forEach(function (f) {
    assert.ok(ratio(v(t), v(f)) >= 4.5, '--' + t + ' sur --' + f + ' : ' + ratio(v(t), v(f)).toFixed(2));
  }); });
  // cartes de chaleur : quelle que soit l'intensite, la case garde une encre a 4,5:1
  [[57, 135, 229], [230, 103, 103], [200, 168, 75], [47, 158, 127]].forEach(function (rgb) {
    for (let a = 0; a <= 1.0001; a += 0.01) {
      const r = lire('grFondLisible(' + JSON.stringify(rgb) + ', ' + a + ')'), al = +/,([\d.]+)\)$/.exec(r.fond)[1];
      const fond = '#' + rgb.map((x, k) => Math.round(x * al + [0x15, 0x19, 0x18][k] * (1 - al)).toString(16).padStart(2, '0')).join('');
      const encre = r.encre === '#fff' ? '#ffffff' : r.encre;
      assert.ok(ratio(fond, encre) >= 4.5, rgb + ' a ' + a.toFixed(2) + ' : ' + ratio(fond, encre).toFixed(2));
    }
  });
  // chaque zone de dessin a un nom, ou est marquee decorative
  const canvas = _SRC_INDEX.match(/<canvas [^>]*>/g);
  assert.ok(canvas.length >= 12);
  canvas.forEach(function (c) { assert.ok(/aria-label="[^"]+"|aria-hidden="true"/.test(c), c.slice(0, 60)); });
  // clavier : lien d'evitement en tete du body, Entree et Espace declenchent un data-click non natif
  assert.match(_SRC_INDEX, /<body>\s*<!--[^>]*-->\s*<button class="lien-evitement" data-click="allerAuContenu\(\)">/);
  assert.ok(lire("typeof _ACTIONS.allerAuContenu === 'function'"));
  const essai = (tag, key, entree) => { let clics = 0, defaut = false;
    const el = { nodeType: 1, tagName: tag, hasAttribute: (a) => a === 'data-click' || (entree && a === 'data-entree'), click: () => { clics++; } };
    ctx.__e = { key: key, target: el, preventDefault: () => { defaut = true; } }; lire('_actClavier(__e)'); return [clics, defaut]; };
  assert.deepStrictEqual(essai('DIV', 'Enter'), [1, true]);
  assert.deepStrictEqual(essai('DIV', ' '), [1, true]);
  assert.deepStrictEqual(essai('BUTTON', 'Enter'), [0, false]);     // un vrai bouton s'en charge seul
  assert.deepStrictEqual(essai('DIV', 'Enter', true), [0, false]);  // data-entree s'en charge deja
  assert.deepStrictEqual(essai('DIV', 'a'), [0, false]);
});

test('v3.26, RGPD minimisation : plus d e-mail dans les profils locaux (ceux d avant le perdent) ; pseudos retires des parties publiees', async () => {
  const vm = require('vm'), lire = (c) => vm.runInContext(c, ctx);
  // 1. le formulaire et les reglages ne demandent plus d'e-mail
  ['id="signup-email"', 'id="settings-email"', 'Adresse e-mail (facultatif)', "Nom d'utilisateur ou e-mail"].forEach(t => assert.strictEqual(_SRC_INDEX.indexOf(t), -1, 'encore present : ' + t));
  const u0 = ctx.currentUser, sess = ctx.localStorage.getItem('abalone_session'), reg = ctx.localStorage.getItem('abalone_profils');
  try {
    ctx.localStorage.setItem('abalone_profils', JSON.stringify({ bob: { username: 'Bob', email: 'bob@exemple.org', color: '#2d5a3d' } }));
    const tous = lire('_profilsLire()');
    assert.strictEqual(tous.bob.email, undefined, 'e-mail retire a la lecture');
    assert.ok(!/email/.test(ctx.localStorage.getItem('abalone_profils')), 'et efface du stockage');
    const r = await ctx.profilCreation('Alex', 'motdepasse1');
    assert.ok(r.ok); assert.ok(!('email' in ctx.currentUser));
    assert.ok(!('email' in JSON.parse(ctx.localStorage.getItem('abalone_profils')).alex));
    assert.strictEqual(lire('_profilTrouver("bob@exemple.org")'), null, 'plus de recherche par e-mail');
  } finally {
    ctx.currentUser = u0;
    if (sess === null) ctx.localStorage.removeItem('abalone_session'); else ctx.localStorage.setItem('abalone_session', sess);
    if (reg === null) ctx.localStorage.removeItem('abalone_profils'); else ctx.localStorage.setItem('abalone_profils', reg);
  }
  // 2. pseudos retires : aucun aujourd'hui, et le mecanisme marche
  assert.strictEqual(lire('PSEUDOS_RETIRES.length'), 0, 'la liste publiee est vide');
  assert.strictEqual(lire('anonymiserParties([["d","Bob","Alex","Bob"]], [1, 2, 3])'), 0, 'liste vide : rien ne change');
  lire('PSEUDOS_RETIRES.push("Bob", "Charlie"); _pseudosRetiresSet = null;');
  try {
    const g = lire('(function(){ const L = [["2020-01-01","BOB","Alex","bob","x"], ["2020-01-02","Bob","Charlie","Charlie","x"], ["id","2026-01-01","Bob","Alex","Bob gagne","a1b2"]];'
      + ' anonymiserParties(L.slice(0, 2), [1, 2, 3]); anonymiserParties(L.slice(2), [2, 3], [4]); return L; })()');
    assert.deepStrictEqual(Array.from(g[0]), ['2020-01-01', 'Joueur retiré', 'Alex', 'Joueur retiré', 'x'], 'majuscules ignorees, vainqueur coherent');
    assert.deepStrictEqual(Array.from(g[1]), ['2020-01-02', 'Joueur retiré', 'Joueur retiré 2', 'Joueur retiré 2', 'x'], 'deux retires restent distincts');
    assert.deepStrictEqual(Array.from(g[2]), ['id', '2026-01-01', 'Joueur retiré', 'Alex', 'Joueur retiré gagne', 'a1b2'], 'texte du resultat aussi');
    assert.strictEqual(lire('pseudoEstRetire("Bób")'), true, 'accents ignores');
    assert.strictEqual(lire('(function(){ const L = [["i","d","Bobby","Alex","Bobby gagne"]]; anonymiserParties(L, [2, 3], [4]); return L[0][4]; })()'), 'Bobby gagne', 'un autre pseudo qui commence pareil ne bouge pas');
  } finally { lire('PSEUDOS_RETIRES.length = 0; _pseudosRetiresSet = null;'); }
  // 3. branche sur toutes les banques de parties publiees
  assert.match(_SRC_INDEX, /anonymiserParties\(MIGS_GAMES, \[2, 3\]\); anonymiserParties\(AO_GAMES, \[1, 2, 3\]\)/);
  assert.match(_SRC_INDEX, /anonymiserParties\(PARTIES_REFERENCE, \[1, 2, 3\]\);\s*anonymiserParties\(PARTIES_TRACES, \[2, 3\]\);/);
  assert.match(_SRC_INDEX, /anonymiserParties\(PS_TOURNOI_YEARLY_2026, \[2, 3\], \[4\]\)/);
});

test('v3.27, cartes des donnees : ACP (axes, projection), t-SNE (familles separees, deterministe), echantillon, essais du Labo', () => {
  const vm = require('vm'), lire = (c) => vm.runInContext(c, ctx);
  // ACP : des points sur une droite de direction (1, 2, 0) + un peu de bruit sur z -> l'axe 1 porte presque tout
  const r = lire(`(function(){
    const n = 200, d = 3, X = new Float64Array(n * d);
    for (let i = 0; i < n; i++) { const t = i / n - 0.5; X[i*3] = t; X[i*3+1] = 2 * t; X[i*3+2] = 0.01 * Math.sin(i * 7.3); }
    const A = carteACP(X, n, d, 3), p = A.projeter([X[30], X[31], X[32]]);
    return { part: A.axes[0].part, p0: Array.from(A.axes[0].poids), proj: p[0], y: A.Y[10 * 3], somme: A.axes.reduce((s, a) => s + a.part, 0) };
  })()`);
  assert.ok(r.part > 0.6, 'axe 1 : ' + r.part);   // x et y centres-reduits : deux des trois variables suivent l axe
  assert.ok(Math.abs(r.p0[0] - r.p0[1]) < 1e-6 && r.p0[0] > 0.7, 'x et y pesent pareil (reduites) : ' + r.p0);
  assert.ok(Math.abs(r.proj - r.y) < 1e-9, 'projeter() redonne la coordonnee du point');
  assert.ok(Math.abs(r.somme - 1) < 1e-6, 'les 3 axes expliquent toute la variance de 3 variables');
  // une colonne constante ne fait pas planter (ecart-type nul)
  assert.ok(lire('(function(){ const X = new Float64Array([1,5,2,5,3,5,4,5]); const A = carteACP(X, 4, 2, 2); return isFinite(A.Y[0]) && A.axes[0].part > 0.99; })()'));
  // t-SNE : deux familles de 25 points en 6 dimensions, bien separees sur la carte ; meme graine, meme carte
  const ts = lire(`(function(){
    const n = 50, d = 6, Z = new Float64Array(n * d); let s = 1;
    const h = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
    for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) Z[i*d+j] = (i < 25 ? 3 : -3) + h();
    const Y = _carteTsneCalcul(Z, n, d, 2, 10, 600, 42, null), Y2 = _carteTsneCalcul(Z, n, d, 2, 10, 600, 42, null);
    const dist = (a, b) => Math.hypot(Y[a*2] - Y[b*2], Y[a*2+1] - Y[b*2+1]);
    let maxIntra = 0, minInter = Infinity;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { if ((a < 25) === (b < 25)) maxIntra = Math.max(maxIntra, dist(a, b)); else minInter = Math.min(minInter, dist(a, b)); }
    return { maxIntra: maxIntra, minInter: minInter, pareil: Array.from(Y).every((v, i) => v === Y2[i]) };
  })()`);
  assert.ok(ts.minInter > ts.maxIntra, 'familles separees : la plus courte distance entre familles (' + ts.minInter.toFixed(1) + ') depasse la plus longue dans une famille (' + ts.maxIntra.toFixed(1) + ')');
  assert.ok(ts.pareil, 'deterministe');
  // echantillon : la taille voulue, sans doublon, toujours le meme
  const e = lire('carteEchantillon(10000, 1200, 11)');
  assert.strictEqual(e.length, 1200); assert.strictEqual(new Set(e).size, 1200);
  assert.deepStrictEqual(Array.from(e), Array.from(lire('carteEchantillon(10000, 1200, 11)')));
  assert.strictEqual(lire('carteEchantillon(5, 10).length'), 5);
  // le Labo releve chaque reglage tranche, 600 au plus, et la carte les reprend
  const lab = lire(`(function(){ const st = { gen: 4, champion: _labComplet({}), champions: [{ gen: 1, w: _labVecteur(_labComplet({})), nom: 'depart' }] };
    for (let i = 0; i < 650; i++) { const w = _labComplet({}); w.center = i % 40; _labNoterEssai(st, w, 'm' + i, i % 2 ? 'rejete' : 'tri', 0.4); }
    return { n: st.essais.length, premier: st.essais[0].nom, pts: _carteLaboPoints(st).length, w: st.essais[0].w.length }; })()`);
  assert.strictEqual(lab.n, 600); assert.strictEqual(lab.premier, 'm50', 'les plus anciens partent');
  assert.strictEqual(lab.w, lire('SPSA_KEYS.length'));
  assert.strictEqual(lab.pts, 601, 'champion + essais');
  // branchements : les 4 cartes ont leur hote et leur appel
  assert.match(_SRC_INDEX, /<div id="carte-analyse">/);
  assert.match(_SRC_INDEX, /if \(typeof carteCorpusRendre === 'function'\) carteCorpusRendre\(\);/);
  assert.match(_SRC_INDEX, /if \(typeof carteMesRendre === 'function'\) carteMesRendre\(\);/);
  assert.match(_SRC_INDEX, /if \(typeof carteLaboRendre === 'function'\) carteLaboRendre\(\);/);
  ['carteReglage', 'carteBasculer', 'carteZoom', 'carteTourner', 'carteMesLancer', 'carteAnalyseRendre'].forEach(f => assert.ok(lire('typeof _ACTIONS.' + f + ' === "function"'), f));
  // aucun module du script principal ne ferme le bloc lui-meme (v3.22 : obsToutVoir etait apres la fin du bloc, jamais execute)
  const dir = require('path').join(__dirname, '..', 'src', 'main');
  require('fs').readdirSync(dir).filter(f => /\.js$/.test(f)).forEach(f => assert.ok(!/<\/script/i.test(require('fs').readFileSync(require('path').join(dir, f), 'utf8')), f + ' contient une balise de fin de script'));
  assert.ok(lire('typeof obsToutVoir === "function" && typeof _ACTIONS.obsToutVoir === "function"'), 'le bouton « Voir les N coups » marche');
});

test('v3.28-v3.33, parties amicales PlayStrategy : rejouees en entier, dans la bibliotheque, le fichier APGN et (v3.33) les banques du corpus', () => {
  const vm = require('vm'), lire = (c) => vm.runInContext(c, ctx);
  const P = lire('PS_PARTIES_AMICALES');
  assert.ok(P.length >= 1);
  P.forEach(function(g){
    assert.strictEqual(g.length, 6, g[0]);
    assert.ok(/^[A-Za-z0-9]{8}$/.test(g[0]), 'identifiant PlayStrategy ' + g[0]);
    assert.ok(g[4] === g[2] + ' gagne' || g[4] === g[3] + ' gagne', 'resultat lisible : ' + g[4]);
    // chaque jeton Aba-Pro designe un coup legal, de la Marguerite belge jusqu'au dernier coup
    ctx.__seq = g[5];
    const r = lire(`(function(){
      const sauve = { board: board, cb: CapturedByBlack.get(), cw: CapturedByWhite.get(), layout: currentLayout };
      try {
        currentLayout = 'belgian'; initBoardState(); CapturedByBlack.set(0); CapturedByWhite.set(0);
        let col = 'black', n = 0;
        for (const t of __seq.split(' ')) { const m = resolveAbaProToken(t, col); if (!m) return { n: n, faute: t }; applyMove({ cells: m.cells, dir: m.dir, info: validateMove(m.cells, m.dir, col) }, col); n++; col = col === 'black' ? 'white' : 'black'; }
        return { n: n, cb: CapturedByBlack.get(), cw: CapturedByWhite.get() };
      } finally { board = sauve.board; CapturedByBlack.set(sauve.cb); CapturedByWhite.set(sauve.cw); currentLayout = sauve.layout; }
    })()`);
    assert.ok(!r.faute, g[0] + ' : coup illegal ' + r.faute + ' au demi-coup ' + (r.n + 1));
    assert.strictEqual(r.n, g[5].split(' ').length, g[0] + ' : rejouee en entier');
    if (r.cb >= 6 || r.cw >= 6) assert.strictEqual(g[4], (r.cb >= 6 ? g[2] : g[3]) + ' gagne', g[0] + ' : le vainqueur au score');
    // dans la bibliotheque et, depuis v3.33, dans la banque PlayStrategy du corpus
    assert.ok(lire('PS_GAMES.some(function(x){ return x[0] === ' + JSON.stringify(g[0]) + '; })'), g[0] + ' dans la bibliotheque');
    assert.ok(lire('_sbBanques()[2].some(function(x){ return x[0] === ' + JSON.stringify(g[0]) + '; })'), g[0] + ' dans les banques');
  });
  assert.strictEqual(lire('_sbBanques()[2].length'), 119, 'v3.33 : le tournoi (93), v3.51 : le championnat du monde (11), puis les 15 amicales');
  assert.ok(lire('_sbBanques()[2] === PS_CORPUS && PS_GAMES !== PS_CORPUS'), 'une partie suivie en direct n entre jamais dans le corpus');
  // classees par date
  const dates = P.map(function(x){ return x[1]; }); assert.deepStrictEqual(dates, dates.slice().sort());
  // la premiere : RCZ6myBN, ll contre Airisson, 62 demi-coups, les Blancs gagnent par abandon a 3-0
  const g = P.find(function(x){ return x[0] === 'RCZ6myBN'; });
  assert.ok(g); assert.strictEqual(g[5].split(' ').length, 62); assert.strictEqual(g[4], 'Airisson gagne');
  // v3.29 : quatre parties de plus, Airisson contre Sok_imsoo (14 et 17/08/2026)
  const att = { Dg90Vkbh: 99, gcOnhSVq: 54, aXsgzzHx: 78, HrczjlFo: 83 };
  Object.keys(att).forEach(function(id){ const x = P.find(function(y){ return y[0] === id; }); assert.ok(x, id); assert.strictEqual(x[5].split(' ').length, att[id], id); });
  // v3.30 : trois parties de 2025, Airisson contre Gramgroum (notation des poussees de 2025)
  const att2 = { FPEZWejN: 113, HtlXNktv: 36, '5YGrgSbG': 107 };
  Object.keys(att2).forEach(function(id){ const x = P.find(function(y){ return y[0] === id; }); assert.ok(x, id); assert.strictEqual(x[5].split(' ').length, att2[id], id); });
  assert.strictEqual(P.find(function(y){ return y[0] === 'HtlXNktv'; })[4], 'Gramgroum gagne');
  // v3.31 : trois parties du 28/05/2025 ; RpnjUrjG note « f9e8 » une chaine de trois billes (demi-coup 181)
  const att3 = { MxbIzwOB: 102, '6mqKM9vY': 87, RpnjUrjG: 186 };
  Object.keys(att3).forEach(function(id){ const x = P.find(function(y){ return y[0] === id; }); assert.ok(x, id); assert.strictEqual(x[5].split(' ').length, att3[id], id); });
  // v3.32 : quatre parties des 28 et 29/05/2025, dont deux perdues au temps apres 3 demi-coups
  const att4 = { KntP8TmA: 231, wpp0UG4c: 3, B3YcJJKv: 3, LIu9Ltk9: 128 };
  Object.keys(att4).forEach(function(id){ const x = P.find(function(y){ return y[0] === id; }); assert.ok(x, id); assert.strictEqual(x[5].split(' ').length, att4[id], id); });
  assert.strictEqual(P.length, 15);
});

// ─── v3.35 : audit de securite du 15/11/2026 (effacement complet, import « Mes donnees » encadre) ───
test("v3.35 : « Réinitialiser toutes vos données » efface toutes les clés aba…, et n'appelle le serveur qu'après confirmation", () => {
  const vm = require('vm'), lire = c => vm.runInContext(c, ctx);
  const ls = ctx.localStorage;
  ['abaGameHistory', 'abaPSAjouts', 'abaCarteMes', 'abalone_session', 'abaLabDataLog', 'aba_notif_prefs'].forEach(k => ls.setItem(k, '1'));
  ls.setItem('autreSite', 'garde');
  // « Annuler » : rien n'est efface, rien n'est demande au serveur
  let appels = 0; const apiAvant = lire('api.deleteAccount'); lire('api').deleteAccount = () => { appels++; };
  const confAvant = ctx.confirm; ctx.confirm = () => false;
  try { ctx.resetAllData(); } finally { ctx.confirm = confAvant; lire('api').deleteAccount = apiAvant; }
  assert.strictEqual(appels, 0); assert.strictEqual(ls.getItem('abaGameHistory'), '1');
  // l'effacement lui-meme
  const n = ctx._resetEffacerStockage();
  assert.ok(n >= 6, n + ' cles effacees');
  const reste = []; for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (/^aba/.test(k)) reste.push(k); }
  assert.deepStrictEqual(reste, []);
  assert.strictEqual(ls.getItem('autreSite'), 'garde', 'les cles d un autre site restent');
  ls.removeItem('autreSite');
});

test('v3.35 : import « Mes données » — clés et valeurs contrôlées', () => {
  assert.ok(ctx._importCleAcceptable('abaGameHistory')); assert.ok(ctx._importCleAcceptable('abalone_tournament_2026-11'));
  assert.ok(!ctx._importCleAcceptable('aba<b>')); assert.ok(!ctx._importCleAcceptable('autre')); assert.ok(!ctx._importCleAcceptable('aba' + 'x'.repeat(200)));
  assert.strictEqual(ctx._importValeur('{"a":1}'), '{"a":1}');
  assert.strictEqual(ctx._importValeur({ a: 1 }), '{"a":1}');
  assert.strictEqual(ctx._importValeur('fr'), 'fr');
  assert.ok(ctx._importValeur('QUJD'.repeat(200)), 'une session chiffree (base64) passe');
  assert.strictEqual(ctx._importValeur('<img src=x onerror=alert(1)>'), null);
  assert.strictEqual(ctx._importValeur('x'.repeat(5 * 1024 * 1024 + 1)), null);
  assert.strictEqual(ctx._importValeur(undefined), null);
  assert.strictEqual(require('vm').runInContext('IMPORT_MAX_OCTETS', ctx), 20 * 1024 * 1024);
});

// ─── v3.36 : Observatoire IA, onglet « Statistiques » (59b-observatoire-stats.js) et nuage de points (grNuage) ───
test('v3.36 : nuage de points — corrélation, droite des moindres carrés, un cercle par point', () => {
  const droite = [0, 1, 2, 3, 4].map(x => ({ x, y: 2 * x + 1 }));
  const c = ctx.grCorrelation(droite);
  assert.ok(Math.abs(c.r - 1) < 1e-12 && Math.abs(c.pente - 2) < 1e-12 && Math.abs(c.ordonnee - 1) < 1e-12 && c.n === 5);
  assert.ok(Math.abs(ctx.grCorrelation(droite.map(p => ({ x: p.x, y: -p.y }))).r + 1) < 1e-12, 'pente négative : r = -1');
  assert.strictEqual(ctx.grCorrelation([{ x: 1, y: 5 }, { x: 2, y: 5 }, { x: 3, y: 5 }]), null, 'une mesure constante : pas de corrélation');
  assert.strictEqual(ctx.grCorrelation([{ x: 1, y: 1 }, { x: 2, y: 2 }]), null, 'moins de 3 points');
  assert.strictEqual(ctx.grCorrelation([{ x: 1, y: 1 }, { x: null, y: 2 }, { x: 2, y: NaN }, { x: 3, y: 2 }]), null, 'les points sans valeur ne comptent pas');
  // r calculé à la main : x = 1,2,3,4 ; y = 2,1,4,3 -> r = 0,6
  assert.ok(Math.abs(ctx.grCorrelation([{ x: 1, y: 2 }, { x: 2, y: 1 }, { x: 3, y: 4 }, { x: 4, y: 3 }]).r - 0.6) < 1e-12);
  const svg = ctx.grNuage(300, droite.concat([{ x: null, y: 3 }]), { droite: true, titreX: 'abscisse', titreY: 'ordonnée' });
  assert.strictEqual((svg.match(/<circle /g) || []).length, 5, 'le point sans abscisse n est pas dessiné');
  assert.ok(svg.includes('stroke-dasharray') && svg.includes('abscisse') && svg.includes('ordonnée'));
  assert.ok(ctx.grNuage(300, [], {}).includes('gr-vide'));
  assert.ok(/lien fort/.test(ctx.grLienTexte(0.9)) && /pas de lien/.test(ctx.grLienTexte(0.1)) && /sens inverse/.test(ctx.grLienTexte(-0.6)));
});

test('v3.36 : Observatoire — les mesures d’un coup et de la partie (choix serré, stabilité, croissance)', () => {
  const vm = require('vm'), lire = c => vm.runInContext(c, ctx);
  const hist = [
    // b en tête à la profondeur 1, puis a : un changement, a en tête depuis la profondeur 2 ; écart 20 (serré), b à moins de 100 points
    { n: 2, couleur: 'white', cle: 'a', noms: { a: 'a1b2', b: 'c3d4', c: 'e5f6' }, score: 500, prof: 3, ms: 2000, budget: 4000, noeuds: 360, coupures: 90, tt: 10,
      tous: [['a', 500], ['b', 480], ['c', 100]], parProfs: { 1: [['b', 300], ['a', 290]], 2: [['a', 400], ['b', 380]], 3: [['a', 500], ['b', 480]] },
      profs: { 1: { nodes: 10, cuts: 1, ms: 1 }, 2: { nodes: 50, cuts: 9, ms: 5 }, 3: { nodes: 300, cuts: 80, ms: 30 } } },
    { n: 3, couleur: 'white', source: 'livre' },
    // choix net (une bille et plus), jamais remis en cause
    { n: 4, couleur: 'white', cle: 'x', noms: { x: 'g7f6', y: 'h8g7' }, score: 1500, prof: 2, ms: 1000, budget: 4000, noeuds: 80, coupures: 8, tt: 20,
      tous: [['x', 1500], ['y', 200]], parProfs: { 1: [['x', 1500], ['y', 200]], 2: [['x', 1500], ['y', 200]] }, profs: { 1: { nodes: 20, cuts: 2, ms: 1 }, 2: { nodes: 60, cuts: 6, ms: 3 } } },
    // deux coups à égalité en tête à la fin : q (joué) compte « en tête » ; la dernière profondeur a changé le meilleur coup
    { n: 6, couleur: 'white', cle: 'q', noms: { p: 'a1a2', q: 'b1b2', r: 'c1c2' }, score: 100, prof: 2, ms: 3000, budget: 3600000, noeuds: 900, coupures: 90, tt: 30,
      tous: [['p', 100], ['q', 100], ['r', -50]], parProfs: { 1: [['r', 10], ['p', 0], ['q', 0]], 2: [['p', 100], ['q', 100], ['r', -50]] } },
    { n: 8, couleur: 'white', source: 'table' }, { n: 10, couleur: 'white', source: 'stat' },
    // gain forcé : pas d'écart mesuré ; le coup joué n'est pas le mieux noté de la liste
    { n: 12, couleur: 'white', cle: 'z', noms: { w: 'd1d2', z: 'e1e2' }, score: 99990, prof: 1, ms: 500, budget: 4000, noeuds: 50, coupures: 5, tt: 0,
      tous: [['w', 99990], ['z', 300]], parProfs: { 1: [['w', 99990], ['z', 300]] } }
  ];
  const m = ctx._obsStCoup(hist[0]);
  assert.strictEqual(m.ecart, 20); assert.strictEqual(m.proches, 1); assert.strictEqual(m.candidats, 3); assert.strictEqual(m.rang, 1);
  assert.strictEqual(m.changements, 1); assert.strictEqual(m.dernier, false); assert.strictEqual(m.depuis, 2);
  assert.strictEqual(m.vitesse, 180); assert.strictEqual(m.coupures, 0.25);
  assert.strictEqual(m.croissance[2], 5); assert.strictEqual(m.croissance[3], 6);
  assert.strictEqual(ctx._obsStCoup(hist[1]), null, 'un coup du livre n a pas de mesure');
  const q = ctx._obsStCoup(hist[3]);
  assert.strictEqual(q.ecart, 0); assert.strictEqual(q.proches, 1); assert.strictEqual(q.rang, 2); assert.strictEqual(q.changements, 1); assert.strictEqual(q.dernier, true); assert.strictEqual(q.depuis, 2);
  const z = ctx._obsStCoup(hist[6]);
  assert.strictEqual(z.decide, true); assert.strictEqual(z.ecart, null); assert.strictEqual(z.note, null); assert.strictEqual(z.depuis, 0); assert.strictEqual(z.rang, 2);

  const S = ctx._obsStatsPartie(hist);
  assert.strictEqual(S.total, 7); assert.strictEqual(S.coups.length, 4);
  assert.strictEqual(S.sources.calcul, 4); assert.strictEqual(S.sources.livre, 2); assert.strictEqual(S.sources.table, 1);
  assert.strictEqual(S.profMed, 2); assert.strictEqual(S.msMed, 1500);
  // temps limité : coups 2, 4 et 12 -> (2000 + 1000 + 500) / 12000 ; le coup 6, au temps illimité, n'y entre pas
  assert.ok(Math.abs(S.partTemps - 3500 / 12000) < 1e-12);
  assert.strictEqual(S.choix.n, 3); assert.strictEqual(S.choix.serres, 2); assert.strictEqual(S.choix.nets, 1); assert.strictEqual(S.choix.decides, 1);
  assert.strictEqual(S.choix.ecartMed, 20); assert.deepStrictEqual(Array.from(S.choix.tranches), [1, 1, 0, 0, 0, 1]);
  assert.strictEqual(S.stabilite.n, 3); assert.strictEqual(S.stabilite.stables, 1); assert.strictEqual(S.stabilite.dernier, 1); assert.strictEqual(S.stabilite.pasEnTete, 0);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(S.stabilite.depuis)), { 1: 1, 2: 2 });
  assert.ok(Math.abs(S.stabilite.changementsMoy - 2 / 3) < 1e-12);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(S.croissance)), [{ d: 2, n: 2, med: 4 }, { d: 3, n: 1, med: 6 }]);

  // l'onglet : vide, sans calcul, puis complet
  lire("OBS.hist = []; OBS.niveau = 'analyste'");
  assert.ok(ctx._obsTabStats().includes('obs-vide'));
  lire('OBS.hist = [{ n: 1, couleur: "white", source: "livre" }]');
  let h = ctx._obsTabStats();
  assert.ok(h.includes('sans recherche') && h.includes('livre d’ouvertures'), 'des coups sans calcul : le message, et d où ils viennent');
  lire('OBS.hist = ' + JSON.stringify(hist));
  h = ctx._obsTabStats();
  ['Profondeur, temps et vitesse', 'Le choix était-il serré ?', 'La stabilité du choix', 'L’élagage au fil de la partie', 'D’où viennent les coups', 'Deux mesures, l’une contre l’autre', 'Corrélation r = '].forEach(t => assert.ok(h.includes(t), t));
  assert.ok(h.includes('2 / 3') && h.includes('1 / 3'), 'choix serrés 2 sur 3, nets 1 sur 3');
  assert.ok(h.includes('data-change="obsStatsAxe(\'x\', this.value)"'));
  assert.ok(lire('_OBS_ONGLETS').some(o => o[0] === 'stats') && typeof lire('_ACTIONS.obsStatsAxe') === 'function', 'l onglet et son action sont déclarés');
  // changer une mesure du nuage : retenue, et refusée si elle n'existe pas
  ctx.obsStatsAxe('x', 'ms'); assert.strictEqual(lire('_obsStAxes.x'), 'ms'); assert.strictEqual(ctx.localStorage.getItem('abaObsNuage'), 'ms|ms');
  ctx.obsStatsAxe('x', 'inconnue'); assert.strictEqual(lire('_obsStAxes.x'), 'ms');
  ctx.obsStatsAxe('x', 'candidats');
  // le rapport téléchargeable porte les mêmes nombres
  const R = ctx._obsRapportDonnees();
  assert.strictEqual(R.statistiques.coupsCalcules, 4); assert.strictEqual(R.statistiques.choix.serres, 2); assert.strictEqual(R.statistiques.stabilite.jamaisRemisEnCause, 1);
  lire("OBS.hist = []; OBS.rev = -1; OBS.live = null");
  ctx.localStorage.removeItem('abaObsNuage');
});

// ─── v3.37 : Labo, les cinq lectures du journal (47b-labo-stats.js) ───
test('v3.37 : Labo — paires, parcours des tests, réglages, scores finaux, séances', () => {
  const vm = require('vm'), lire = c => vm.runInContext(c, ctx);
  const CLE = lire('LAB_DATA_KEY');
  const g = (o) => Object.assign({ t: 0, gen: 1, phase: 'cand', mutant: 'm', mutKey: '', winner: 'A', why: '6capt', plies: 60,
    cb: 6, cw: 2, colorA: 'black', seed: 1, paire: 0, wA: {}, wB: {}, depart: 'corpus', ms: 4000 }, o);

  // ── 6. les paires : deux parties, mêmes test et numéro, couleurs opposées ──
  const paire = (p, a, b, c0) => [g({ t: 1000 + p * 10, paire: p, colorA: c0, winner: a }), g({ t: 1001 + p * 10, paire: p, colorA: c0 === 'black' ? 'white' : 'black', winner: b })];
  let L = [].concat(paire(0, 'A', 'A', 'black'), paire(1, 'A', 'B', 'black'), paire(2, 'B', 'B', 'white'), paire(3, 'D', 'A', 'black'), paire(4, 'B', 'A', 'black'));
  let P = ctx._labStPaires(L);
  assert.strictEqual(P.length, 5);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(P.map(p => p.score))), [2, 1, 0, 1.5, 1]);
  // paire 0 : A gagne les deux, donc une fois en Noir et une fois en Blanc -> ce n'est PAS la position
  // paire 1 : A gagne en Noir, puis B gagne alors que B a les Noirs -> les Noirs gagnent deux fois : la position décide
  // paire 2 : B gagne les deux, une fois en Noir une fois en Blanc -> pas la position
  // paire 3 : une nulle -> jamais « la position décide »
  // paire 4 : les Blancs gagnent les deux (B en Blanc, puis A en Blanc) -> la position décide
  assert.deepStrictEqual(JSON.parse(JSON.stringify(P.map(p => p.position))), [false, true, false, false, true]);
  assert.strictEqual(ctx._labStPaires([g({ paire: 0, colorA: 'black' })]).length, 0, 'une paire incomplète ne compte pas');
  assert.strictEqual(ctx._labStPaires([g({ t: 1, paire: 0, colorA: 'black' }), g({ t: 2, paire: 0, colorA: 'black' })]).length, 0, 'deux fois la même couleur : écartée');
  assert.strictEqual(ctx._labStPaires([g({ t: 1, paire: 0, colorA: 'black', phase: 'cand' }), g({ t: 2, paire: 0, colorA: 'white', phase: 'confirm' })]).length, 0, 'phases différentes : pas la même paire');

  // ── 7. le parcours d'un test de confirmation, et son verdict ──
  L = [];
  for (let p = 0; p < 5; p++) L = L.concat(paire(p, p < 4 ? 'A' : 'B', p < 3 ? 'A' : 'B', 'black').map(r => Object.assign(r, { phase: 'confirm', mutant: 'mut-A', gen: 4 })));
  const st = { gen: 4, history: [{ gen: 4, type: '✅ adopté (SPRT)', name: 'mut-A', elo: 11 }] };
  const T = ctx._labStTests(L, st);
  assert.strictEqual(T.length, 1);
  assert.strictEqual(T[0].paires, 5); assert.strictEqual(T[0].verdict, 'adopte'); assert.strictEqual(T[0].elo, 11);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(T[0].pts)), [[1, 1], [2, 2], [3, 3], [4, 3], [5, 2]], 'avance cumulée : +1 par paire gagnée, 0 à égalité, −1 perdue');
  assert.strictEqual(T[0].fin, 2);
  assert.strictEqual(ctx._labStTests(L, { history: [] })[0].verdict, null, 'sans entrée dans l’historique : pas de verdict');
  assert.strictEqual(ctx._labStTests(L.slice(0, 4), st).length, 0, 'moins de 3 paires : pas de courbe');

  // ── 8. les réglages : le sens vient des poids de la partie (wA contre wB) ──
  L = [];
  for (let i = 0; i < 8; i++) L.push(g({ t: i, phase: 'cand', mutKey: 'center', wA: { center: 50 }, wB: { center: 30 }, winner: i < 5 ? 'A' : (i === 7 ? 'D' : 'B') }));
  for (let i = 0; i < 6; i++) L.push(g({ t: 100 + i, phase: 'cand', mutKey: 'mob', wA: { mob: 10 }, wB: { mob: 30 }, winner: 'B' }));
  L.push(g({ t: 200, phase: 'cand', mutKey: 'edge', wA: { edge: 5 }, wB: { edge: 5 }, winner: 'A' }));   // poids inchangé : ignorée
  L.push(g({ t: 201, phase: 'confirm', mutKey: 'edge', wA: { edge: 9 }, wB: { edge: 5 }, winner: 'A' })); // pas du tri : ignorée
  const R = ctx._labStReglages(L);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(R.map(x => [x.cle, x.sens, x.n, x.p]))), [['center', '+', 8, 5.5], ['mob', '−', 6, 0]]);
  assert.ok(!R.some(x => x.cle === 'edge'), 'un poids inchangé ou hors tri ne donne pas de réglage');

  // ── 9. la grille des scores : vue du camp testé, quelle que soit sa couleur ──
  const S = ctx._labStScores([g({ colorA: 'black', cb: 6, cw: 2 }), g({ colorA: 'white', cb: 1, cw: 6 }), g({ colorA: 'black', cb: 0, cw: 6 }), g({ cb: '', cw: '' })]);
  assert.strictEqual(S.n, 3, 'une partie sans score final ne compte pas');
  assert.strictEqual(S.g[6][2], 1); assert.strictEqual(S.g[6][1], 1); assert.strictEqual(S.g[0][6], 1);

  // ── 10. les séances : coupées à 10 minutes d'écart ──
  const base = 1e12;
  const Q = ctx._labStSeances([g({ t: base, ms: 1000, plies: 10 }), g({ t: base + 60000, ms: 3000, plies: 20 }),
    g({ t: base + 60000 + 900000, ms: 2000, plies: 10 }), g({ t: base + 60000 + 960000, ms: 2000, plies: 10 })]);
  assert.strictEqual(Q.length, 2);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(Q.map(s => [s.n, s.ms, s.plies]))), [[2, 4000, 30], [2, 4000, 20]]);
  assert.strictEqual(ctx._labStSeances([g({ t: base, ms: 1000 }), g({ t: base + 1000, ms: 0 })]).length, 0, 'une seule partie chronométrée : séance écartée');

  // ── le bloc entier : les cinq titres, et chacun son message quand il n'a rien ──
  ctx.localStorage.setItem(CLE, JSON.stringify(L));
  let h = ctx.labStatsHtml(L, st, 640);
  ['Le résultat des paires', 'Le parcours des tests', 'Quels réglages paient', 'Le score final des parties', 'La vitesse de calcul'].forEach(t => assert.ok(h.includes(t), t));
  h = ctx.labStatsHtml([], { history: [] }, 640);
  assert.strictEqual((h.match(/gr-vide/g) || []).length, 5, 'journal vide : les cinq blocs le disent, aucun ne plante');
  ctx.localStorage.removeItem(CLE);
});

// ─── v3.38 : Mes statistiques, quatre lectures de plus (49b-mes-stats-ia.js) ───
test('v3.38 : le détail de tes poussées — mêmes comptes que le corpus pour les mêmes parties', async () => {
  const D = await _charger57();
  const M = ctx.MIGS_GAMES;
  const idx = []; for (let i = 0; i < M.length && idx.length < 3; i++) if (M[i][4] === 'Au score' && [1, 2].includes(D.p[i][0])) idx.push(i);
  const entrees = idx.map((i, k) => _texte57(M[i], D.p[i][0], k !== 1)).map(t => ctx._parseBulkHistoryText(t, 'Alex')[0].entry);
  const sauve = ctx.localStorage.getItem(ctx.GAME_HISTORY_KEY);
  try {
    ctx.localStorage.setItem(ctx.GAME_HISTORY_KEY, JSON.stringify(entrees));
    const s = JSON.parse(JSON.stringify(ctx.computeEjectionStats()));
    require('vm').runInContext('_msDernier.ej = ' + JSON.stringify(s), ctx);   // ce que la page garde du rejeu
    // attendu : p[8] = pN (6) puis pB (6) ; Alex a les Noirs sauf la deuxième partie
    const att = [0, 0, 0, 0, 0, 0];
    idx.forEach((i, k) => { const p8 = D.p[i][8], base = (k !== 1) ? 0 : 6; for (let t = 0; t < 6; t++) att[t] += p8[base + t]; });
    assert.deepStrictEqual(s.poussees, att, 'les poussées comptées chez toi = celles du corpus pour ton camp');
    assert.strictEqual(s.poussees[0] + s.poussees[1] + s.poussees[2], s.sortes[5], 'toute poussée est classée dans un des trois types');
    assert.ok(s.poussees[3] + s.poussees[4] + s.poussees[5] <= s.poussees[0] + s.poussees[1] + s.poussees[2], 'celles qui éjectent sont un sous-ensemble');
    await _enFrancais54(() => _dom54(() => {
      const h = ctx._mpHtmlPoussees(640);
      ['Le détail de tes poussées', '2 contre 1', '3 contre 1', '3 contre 2', 'Celles qui éjectent', 'corpus'].forEach(t => assert.ok(h.includes(t), t));
      assert.doesNotMatch(h, /NaN|undefined/);
    }));
  } finally { if (sauve === null) ctx.localStorage.removeItem(ctx.GAME_HISTORY_KEY); else ctx.localStorage.setItem(ctx.GAME_HISTORY_KEY, sauve); }
});

test('v3.38 : tes parties vues par l’IA, tes fins de partie, ton calendrier et tes défis', async () => {
  const vm = require('vm'), lire = c => vm.runInContext(c, ctx);
  // ── 11. les notes de l'IA : gardées de SON point de vue, retournées pour toi ──
  const ev = (t) => t.map(x => x === null ? 0 : [x, 3, 900, 'm']);
  const p1 = { id: 'a', date: '2026-11-10T10:00:00Z', mode: 'ai', winner: 'white', humanColor: 'black', moveCount: 6, evals: ev([null, -2000, null, -500, null, 3000]) };
  const p2 = { id: 'b', date: '2026-11-09T10:00:00Z', mode: 'ai', winner: 'black', humanColor: 'black', moveCount: 4, evals: ev([2500, -1000]) };
  const p3 = { id: 'c', date: '2026-11-08T10:00:00Z', mode: 'ai', winner: 'black', humanColor: 'black', moveCount: 4, evals: ev([99999, 100]) };  // une seule note utilisable
  const p4 = { id: 'd', date: '2026-11-07T10:00:00Z', mode: 'local', winner: 'black', humanColor: 'black', moveCount: 4, evals: ev([100, 200]) };  // pas contre l'IA
  const P = ctx._mpPartiesNotees([p1, p2, p3, p4]);
  assert.strictEqual(P.length, 2, 'une partie à une seule note, et une partie locale, ne comptent pas');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(P[0].pts)), [[1, 2000], [3, 500], [5, -3000]], 'le signe est retourné : la note de l’IA devient la tienne');
  assert.strictEqual(P[0].max, 2000); assert.strictEqual(P[0].min, -3000);
  assert.strictEqual(P[0].bascule, 5, 'le dernier passage d’un côté à l’autre de zéro');
  assert.strictEqual(P[1].bascule, 1);
  await _enFrancais54(() => _dom54(() => {
    const h = ctx._mpHtmlVueIA([p1, p2, p3, p4], 640);
    assert.ok(h.includes('Tes parties vues par l’IA'));
    assert.ok(/Avance perdue[\s\S]{0,200}>1</.test(h.replace(/\s+/g, ' ')) || h.includes('Avance perdue'), 'la tuile existe');
    assert.doesNotMatch(h, /NaN|undefined/);
    // p1 : tu menais de 2 billes et tu as perdu -> avance perdue ; p2 : mené de 2,5 billes et tu as gagné -> remontée
    const P2 = ctx._mpPartiesNotees([p1, p2]);
    assert.strictEqual(P2.filter(x => x.resultat === 'defaite' && x.max >= lire('MP_AVANCE')).length, 1);
    assert.strictEqual(P2.filter(x => x.resultat === 'victoire' && x.min <= -lire('MP_AVANCE')).length, 1);
    // le seuil compte : mené d'une seule bille, ce n'est pas une remontée
    const p5 = { id: 'e', date: '2026-11-06T10:00:00Z', mode: 'ai', winner: 'black', humanColor: 'black', moveCount: 4, evals: ev([1000, -200]) };
    assert.strictEqual(ctx._mpPartiesNotees([p5]).filter(x => x.resultat === 'victoire' && x.min <= -lire('MP_AVANCE')).length, 0);
    assert.ok(ctx._mpHtmlVueIA([p4], 640).includes('gr-vide'), 'aucune partie notée : le bloc le dit');
  }));

  // ── 12. comment finissent tes parties ──
  await _enFrancais54(() => _dom54(() => {
    const L = [{ id: 'x', date: '2026-11-10T10:00:00Z', winner: 'black', reason: 'capture' }, { id: 'y', date: '2026-11-10T10:00:00Z', winner: 'white', reason: 'resign' },
      { id: 'z', date: '2026-11-10T10:00:00Z', winner: null, reason: 'draw' }, { id: 'w', date: '2026-11-10T10:00:00Z' }];
    const h = ctx._mpHtmlFins(L, 640);
    ['Comment finissent tes parties', 'six billes éjectées', 'abandon', 'nulle'].forEach(t => assert.ok(h.includes(t), t));
    assert.ok(ctx._mpHtmlFins([{ id: 'q', date: '2026-11-10T10:00:00Z' }], 640).includes('gr-vide'), 'aucune partie terminée : le bloc le dit');
  }));

  // ── 14. le calendrier et les défis ──
  const J = ctx._mpCalendrier([{ date: '2026-11-10T10:00:00Z' }, { date: '2026-11-10T22:00:00Z' }, { date: '2026-11-09T10:00:00Z' }, { date: 'n’importe quoi' }]);
  const C = JSON.parse(JSON.stringify(J));
  assert.strictEqual(Object.keys(C).length, 2, 'une date illisible ne crée pas de jour');
  assert.strictEqual(C[Object.keys(C).sort()[1]], 2, 'deux parties le même jour comptent 2');
  const sauveD = lire('progress.defis');
  try {
    lire('progress.defis = ' + JSON.stringify({ 1: { e: 'v', f: 'v', j: 1, ms: 10000 }, 2: { e: 'xxv', f: 'v', j: 2, ms: 40000 },
      3: { e: 'xiv', f: 'v', j: 3, ms: 60000 }, 4: { e: 'xxxxs', f: 's', j: 4, ms: 90000 }, 5: { e: 'x' } }));
    await _enFrancais54(() => _dom54(() => {
      const h = ctx._mpHtmlDefis(640);
      assert.ok(h.includes('Tes défis du jour'));
      assert.ok(h.includes('>4<'), '4 défis terminés (le 5e est en cours)');
      assert.ok(/>33\s*%</.test(h) || h.includes('33 %'), 'du premier coup : 1 sur 3 trouvés');
      assert.ok(/>67\s*%</.test(h) || h.includes('67 %'), 'sans indice : 2 sur 3');
      assert.ok(h.includes('1,0 min') || h.includes('60,0 s') || h.includes('40,0 s'), 'le temps médian des défis trouvés');
      assert.doesNotMatch(h, /NaN|undefined/);
      lire('progress.defis = {}');
      assert.ok(ctx._mpHtmlDefis(640).includes('gr-vide'));
    }));
  } finally { lire('progress.defis = ' + JSON.stringify(sauveD || {})); }
});

// ─── v3.39 : corpus, cinq cartes de plus (48b-corpus-series.js) ───
test('v3.39 : séries et ripostes, changements de meneur, rose des directions', async () => {
  // une partie fabriquée : p[4] = [demi-coup, code] par bille tombée (code impair = une blanche tombe, donc les Noirs marquent)
  const jeu = (ej, g, plies) => ({ k: 0, p: [g == null ? 0 : g, plies || 100, 1, 0, ej, [], [], 0, [], [], 0, [], [], null, new Array(48).fill(0)] });
  // N au 10e, N au 12e (il enchaîne), B au 20e (riposte), N au 21e (riposte)
  const L1 = [jeu([10, 1, 12, 1, 20, 0, 21, 1], 1)];
  const s = ctx._csSeries(L1);
  assert.strictEqual(s.suites, 1); assert.strictEqual(s.ripostes, 2);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s.ecartsTous)), [2, 8, 1]);
  assert.strictEqual(s.parMoment[0][0] + s.parMoment[0][1], 1, 'la 1re réponse est après la 1re bille');
  assert.strictEqual(s.parMoment[1][0] + s.parMoment[1][1], 2, 'les deux suivantes sont après la 2e ou la 3e');
  assert.strictEqual(ctx._csSeries([jeu([10, 1], 1)]).suites + ctx._csSeries([jeu([10, 1], 1)]).ripostes, 0, 'une seule bille : pas de réponse');

  // meneurs : N, N, B, B, B -> 1-0, 2-0, 2-1, 2-2, 2-3 : un seul changement (à la 5e), et les Blancs gagnent
  const m = ctx._csMeneurs([jeu([2, 1, 4, 1, 6, 0, 8, 0, 10, 0], 2)]);
  assert.strictEqual(m.parties, 1); assert.strictEqual(m.total, 1);
  assert.strictEqual(m.jamaisRattrape, 0);
  assert.strictEqual(m.premierGagne.n, 1); assert.strictEqual(m.premierGagne.g, 0, 'le premier à marquer est Noir, mais Blanc gagne');
  const m2 = ctx._csMeneurs([jeu([2, 1, 4, 1], 1)]);
  assert.strictEqual(m2.total, 0); assert.strictEqual(m2.jamaisRattrape, 1); assert.strictEqual(m2.premierGagne.g, 1);
  assert.strictEqual(ctx._csMeneurs([jeu([], 1)]).parties, 0, 'aucune bille tombée : la partie ne compte pas');

  // la rose : 48 nombres, 24 par camp (6 directions × 3 phases, puis 6 pour les poussées)
  const d = new Array(48).fill(0);
  d[3] = 5;         // Noirs, ouverture, direction 3
  d[6 + 0] = 2;     // Noirs, milieu, direction 0
  d[18 + 3] = 4;    // Noirs, poussées, direction 3
  d[24 + 12 + 5] = 7;   // Blancs, finale, direction 5
  const r = ctx._csRose([{ k: 0, p: [1, 100, 1, 0, [], [], [], 0, [], [], 0, [], [], null, d] }]);
  assert.strictEqual(r.parties, 1);
  assert.strictEqual(r.N.tot, 7); assert.strictEqual(r.B.tot, 7);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.N.phases[0])), [0, 0, 0, 5, 0, 0]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.N.pouss)), [0, 0, 0, 4, 0, 0]);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.B.phases[2])), [0, 0, 0, 0, 0, 7]);
  assert.strictEqual(ctx._csRose([{ k: 0, p: [1, 100, 1, 0, [], [], [], 0, [], [], 0, [], [], null, null] }]).parties, 0, 'une partie sans rose est ignorée');
});

test('v3.39 : corpus — les cinq cartes sur les vraies parties, sans jamais afficher un pseudo', async () => {
  await _charger57();
  await _enFrancais54(() => _dom54(async () => {
    const L = ctx._cfParties();
    assert.ok(L.length > 4000, 'tout le corpus, sans filtre');
    // les directions sont bien dans les données embarquées
    const r = ctx._csRose(L);
    assert.strictEqual(r.parties, L.length, 'chaque partie porte sa rose (sinon : node tools/stats-parties.js)');
    assert.ok(r.N.tot > 100000 && r.B.tot > 100000);
    const somme = t => t.reduce((a, b) => a + b, 0);
    const N = r.N.phases.reduce((a, p) => a.map((v, i) => v + p[i]), [0, 0, 0, 0, 0, 0]);
    // les Noirs partent du bas de l'écran : ils jouent plus souvent vers le haut (direction 3) que vers le bas (5)
    assert.ok(N[3] > N[5], 'les Noirs avancent vers la moitié d’en face');
    const B = r.B.phases.reduce((a, p) => a.map((v, i) => v + p[i]), [0, 0, 0, 0, 0, 0]);
    assert.ok(B[4] > B[2], 'les Blancs aussi, dans l’autre sens');
    assert.ok(Math.abs(somme(N) - r.N.tot) < 1e-9);
    // la date d'une partie : celle de sa banque
    const B0 = ctx._sbBanques();
    assert.strictEqual(ctx._csDate(0), String(B0[0][0][1]), 'MIGS : la date est au rang 1');
    assert.strictEqual(ctx._csDate(B0[0].length), String(B0[1][0][0]), 'AbalOnline : au rang 0');
    // les cinq cartes : du contenu, pas de NaN, et aucun pseudo du corpus
    const W = 640;
    const cartes = [ctx._csHtmlSeries(L, W), ctx._csHtmlMeneurs(L, W), ctx._csHtmlMois(L), ctx._csHtmlExperience(L, W), ctx._csHtmlRose(L, W)];
    cartes.forEach((h, i) => {
      assert.ok(h.length > 1500, 'carte ' + i + ' trop courte');
      assert.doesNotMatch(h, /NaN|undefined/, 'carte ' + i);
      assert.strictEqual((h.match(/gr-vide/g) || []).length, 0, 'carte ' + i + ' : aucun bloc vide sur tout le corpus');
    });
    const tout = cartes.join('\n');
    ['Séries et ripostes', 'Les changements de meneur', 'L’activité mois par mois', 'L’expérience paie-t-elle ?', 'La rose des directions'].forEach(t => assert.ok(tout.includes(t), t));
    // aucun pseudo de joueur ne doit sortir : on prend les 40 plus présents du corpus
    const X = ctx._csExperience();
    const noms = Object.keys(X.n).map(k => k.split('§')[1]).filter(n => n && n.length >= 4)
      .sort((a, b) => X.n['0§' + b] + X.n['1§' + b] - (X.n['0§' + a] + X.n['1§' + a])).slice(0, 40);
    assert.ok(noms.length >= 20, 'des joueurs connus pour le contrôle');
    noms.forEach(n => assert.ok(!tout.toLowerCase().includes(n.toLowerCase()), 'un pseudo est apparu : ' + n));
  }));
});

// ─── v3.40 : les cartes des données — ombre au sol, liens, choix des axes ───
test('v3.40 : liens entre plus proches voisins, et les réglages de la carte', () => {
  const vm = require('vm'), lire = c => vm.runInContext(c, ctx);
  // quatre points en carré : chacun a deux voisins à distance 1, le quatrième en diagonale
  const P = [{ x: 0, y: 0, z: 0, g: 0 }, { x: 1, y: 0, z: 0, g: 0 }, { x: 0, y: 1, z: 0, g: 1 }, { x: 1, y: 1, z: 0, g: 1 }];
  // à égalité de distance, le plus proche est le premier rencontré : 0→1, 1→0, 2→0, 3→1, soit trois arêtes
  const L1 = ctx.carteLiens(P, 1);
  assert.strictEqual(L1.length, 3, 'un voisin chacun, les doublons fondus');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(L1.slice().sort())), [[0, 1], [0, 2], [1, 3]]);
  const L2 = ctx.carteLiens(P, 2);
  assert.strictEqual(L2.length, 4, 'les quatre côtés du carré, pas les diagonales');
  L2.forEach(l => { assert.ok(l[0] < l[1], 'chaque arête est rangée une seule fois'); });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(L2.slice().sort())), [[0, 1], [0, 2], [1, 3], [2, 3]]);
  assert.strictEqual(ctx.carteLiens(P, 0).length, 0, 'aucun lien demandé');
  // la 3e dimension compte
  const Q = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 9 }];
  // le 3e point est loin : son plus proche reste le 2e, donc deux arêtes et pas de raccourci 0-2
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.carteLiens(Q, 1))), [[0, 1], [1, 2]]);
  // au-delà du plafond, pas de calcul : la carte le dira
  const gros = []; for (let i = 0; i < lire('CARTE_LIENS_MAX') + 1; i++) gros.push({ x: i, y: 0, z: 0 });
  assert.strictEqual(ctx.carteLiens(gros, 2).length, 0, 'trop de points : aucun lien');

  // les réglages : les trois nouveaux apparaissent au bon moment
  const sauve = ctx.localStorage.getItem('abaCartes');
  try {
    ctx.carteReglage('essai', 'methode', 'acp'); ctx.carteReglage('essai', 'vue', '2d');
    let h = ctx.carteReglages('essai', [['a', 'A']]);
    assert.ok(h.includes('Axes') && h.includes('Liens'), '2D + ACP : axes et liens');
    assert.ok(!h.includes('Ombre au sol'), 'pas d’ombre au sol en 2D');
    assert.ok(h.includes('1 et 2') && h.includes('3 et 4'), 'quatre axes au choix');
    ctx.carteReglage('essai', 'vue', '3d');
    h = ctx.carteReglages('essai', [['a', 'A']]);
    assert.ok(h.includes('Ombre au sol') && h.includes('1, 2 et 3'), '3D : ombre au sol et trois axes');
    ctx.carteReglage('essai', 'methode', 'tsne');
    h = ctx.carteReglages('essai', [['a', 'A']]);
    assert.ok(!h.includes('Axes'), 't-SNE : pas de choix d’axes, ses sorties n’ont pas de sens');
    assert.ok(h.includes('Liens') && h.includes('Ombre au sol'));
    // le réglage est retenu d'une fois sur l'autre
    ctx.carteReglage('essai', 'liens', '4');
    assert.strictEqual(ctx.cartePref('essai', 'liens', 'non'), '4');
    assert.ok(String(ctx.localStorage.getItem('abaCartes')).includes('"liens":"4"'));
  } finally { if (sauve === null) ctx.localStorage.removeItem('abaCartes'); else ctx.localStorage.setItem('abaCartes', sauve); }
});

// ─── v3.41 : la campagne — structure, déblocage, crédit d'une victoire ───
test('v3.41 : les vingt-quatre adversaires sont jouables tels quels', () => {
  const ctx = chargerMoteur();
  const C = ctx.CAMPAGNE;
  assert.strictEqual(C.length, 24);
  assert.strictEqual(ctx.CAMP_CHAPITRES.length, 4);
  // chaque identifiant est unique : sans ça, deux adversaires partageraient leur progression
  assert.strictEqual(new Set(C.map(a => a.id)).size, 24);
  C.forEach(function (a) {
    // la disposition existe vraiment dans le moteur
    assert.ok(ctx.LAYOUTS[a.plateau], a.id + ' : disposition inconnue ' + a.plateau);
    // le niveau existe dans la table de l'IA
    assert.ok(ctx.AI_DIFFICULTY_CONFIG[a.niv], a.id + ' : niveau inconnu ' + a.niv);
    // la disposition a un nom lisible, pas sa clé brute
    assert.notStrictEqual(ctx.campNomPlateau(a.plateau), a.plateau, a.id + ' : disposition sans nom');
    // les deux langues sont remplies
    assert.ok(a.en && a.motEn && a.tipEn, a.id + ' : traduction manquante');
  });
  // la difficulté ne redescend jamais le long de l'échelle
  for (let i = 1; i < C.length; i++) {
    assert.ok(parseInt(C[i].niv, 10) >= parseInt(C[i - 1].niv, 10),
      C[i].id + ' est plus facile que le précédent');
  }
});

test('v3.41 : un adversaire ne s’ouvre qu’une fois le précédent battu', () => {
  const ctx = chargerMoteur();
  const sauve = JSON.stringify(ctx.progress.campagne || {});
  try {
    ctx.progress.campagne = {};
    assert.strictEqual(ctx.campOuvert(0), true);   // le premier est toujours ouvert
    assert.strictEqual(ctx.campOuvert(1), false);
    assert.strictEqual(ctx.campVictoires(), 0);
    assert.strictEqual(ctx.campProchain().id, ctx.CAMPAGNE[0].id);
    // un essai perdu n'ouvre rien
    ctx.progress.campagne[ctx.CAMPAGNE[0].id] = { e: 3 };
    assert.strictEqual(ctx.campOuvert(1), false);
    // une victoire ouvre le suivant, et lui seul
    ctx.progress.campagne[ctx.CAMPAGNE[0].id] = { e: 4, d: '2026-11-17T00:00:00.000Z', c: 31 };
    assert.strictEqual(ctx.campOuvert(1), true);
    assert.strictEqual(ctx.campOuvert(2), false);
    assert.strictEqual(ctx.campVictoires(), 1);
    assert.strictEqual(ctx.campProchain().id, ctx.CAMPAGNE[1].id);
  } finally { ctx.progress.campagne = JSON.parse(sauve); }
});

test('v3.41 : une victoire n’est créditée que si la partie est bien celle de l’adversaire', () => {
  const ctx = chargerMoteur();
  const a = ctx.CAMPAGNE[1];   // Brindille : standard, niveau 1
  const sauve = JSON.stringify(ctx.progress.campagne || {});
  const modeAvant = ctx.GameMode.get(), coupsAvant = ctx.MoveCount.get(), planAvant = ctx.currentLayout;
  const diffAvant = ctx._setupCfg.diff;
  const poser = function () {
    ctx.localStorage.setItem('abaCampagneEnCours', a.id);
    ctx.GameMode.set('ai'); ctx.currentLayout = a.plateau; ctx.MoveCount.set(40); ctx._setupCfg.diff = a.niv;
  };
  try {
    ctx.progress.campagne = {};
    // sans partie de campagne en cours : rien du tout
    ctx.localStorage.removeItem('abaCampagneEnCours');
    assert.strictEqual(ctx.campagneFinDePartie(true), null);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.progress.campagne)), {});

    // mauvaise disposition : rien n'est compté, pas même l'essai
    poser(); ctx.currentLayout = 'belgian';
    assert.strictEqual(ctx.campagneFinDePartie(true), null);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.progress.campagne)), {});

    // mauvais niveau : pareil
    poser(); ctx._setupCfg.diff = '7';
    assert.strictEqual(ctx.campagneFinDePartie(true), null);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.progress.campagne)), {});

    // aucun coup joué : pareil
    poser(); ctx.MoveCount.set(0);
    assert.strictEqual(ctx.campagneFinDePartie(true), null);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.progress.campagne)), {});

    // une défaite dans les règles : un essai de plus, toujours pas battu
    poser();
    let e = ctx.campagneFinDePartie(false);
    assert.strictEqual(e.e, 1);
    assert.strictEqual(e.d, undefined);
    assert.strictEqual(ctx.campFait(a.id), false);
    // la partie en cours est consommée : une seconde fin ne recompte rien
    assert.strictEqual(ctx.campagneFinDePartie(false), null);

    // la victoire : date et nombre de coups gardés
    poser();
    e = ctx.campagneFinDePartie(true);
    assert.strictEqual(e.e, 2);
    assert.strictEqual(e.c, 40);
    assert.ok(e.d);
    assert.strictEqual(ctx.campFait(a.id), true);

    // rejouer plus tard ne réécrit pas la première victoire
    const premiere = e.d;
    poser(); ctx.MoveCount.set(90);
    e = ctx.campagneFinDePartie(true);
    assert.strictEqual(e.d, premiere);
    assert.strictEqual(e.c, 40);
    assert.strictEqual(e.e, 3);
  } finally {
    ctx.progress.campagne = JSON.parse(sauve);
    ctx.localStorage.removeItem('abaCampagneEnCours');
    ctx.GameMode.set(modeAvant); ctx.MoveCount.set(coupsAvant); ctx.currentLayout = planAvant; ctx._setupCfg.diff = diffAvant;
  }
});

test('v3.41 : la campagne se fusionne entre appareils sans perdre une victoire', () => {
  const ctx = chargerMoteur();
  const A = { campagne: { galet: { e: 2, d: '2026-11-10T00:00:00.000Z', c: 28 }, brindille: { e: 1 } } };
  const B = { campagne: { galet: { e: 5, d: '2026-11-15T00:00:00.000Z', c: 22 }, meche: { e: 3, d: '2026-11-16T00:00:00.000Z', c: 44 } } };
  const r = ctx._syncFusionProgression(A, B).v.campagne;
  // la plus ancienne victoire gagne, le meilleur score de coups aussi, les essais sont au plus haut
  assert.strictEqual(r.galet.d, '2026-11-10T00:00:00.000Z');
  assert.strictEqual(r.galet.c, 22);
  assert.strictEqual(r.galet.e, 5);
  // un adversaire battu seulement sur l'autre appareil n'est jamais perdu
  assert.strictEqual(r.meche.d, '2026-11-16T00:00:00.000Z');
  // un essai sans victoire reste un essai
  assert.strictEqual(r.brindille.e, 1);
  assert.strictEqual(r.brindille.d, undefined);
});

// ─── v3.42 : la voix des coups ───
test('v3.42 : la voix dit exactement ce que la notation affiche', () => {
  const ctx = chargerMoteur();
  const rc = ctx.abaproToRc;
  const cas = [
    [['a1'], { q: 0, r: -1 }, 'move'],
    [['e5', 'e6'], { q: 1, r: -1 }, 'push'],
    [['e5', 'e6', 'e7'], { q: 1, r: -1 }, 'push'],
    [['c3', 'c4', 'c5'], { q: 0, r: -1 }, 'broadside'],
    [['d4', 'e5'], { q: -1, r: 0 }, 'move']
  ];
  cas.forEach(function (x) {
    const cells = x[0].map(rc), info = { cells: cells, dir: x[1], type: x[2] };
    const aba = ctx.moveToABAPRO(cells, x[1], x[2]);
    const dites = ctx.voixPhrase('black', info, true).match(/[A-I] [1-9]/g) || [];
    // les cases prononcées, recollées, sont celles de la notation Aba-Pro : la
    // voix ne peut donc jamais annoncer autre chose que ce qui est affiché
    assert.strictEqual(dites.map(function (s) { return s.replace(' ', '').toLowerCase(); }).join(''), aba,
      x[0].join('+') + ' ' + x[2]);
  });
});

test('v3.42 : la phrase dit le nombre de billes, la poussée, l’éjection et le camp', () => {
  const ctx = chargerMoteur();
  const rc = ctx.abaproToRc, N = { q: 1, r: -1 };
  const sauve = JSON.parse(JSON.stringify(ctx.VOIX));
  try {
    ctx.VOIX.camp = true;
    // mon propre coup : pas de camp annoncé, c'est moi qui joue
    assert.ok(!/Noirs|Blancs/.test(ctx.voixPhrase('black', { cells: [rc('a1')], dir: N, type: 'move' }, true)));
    // le coup d'en face : le camp est dit
    assert.ok(/^Blancs, /.test(ctx.voixPhrase('white', { cells: [rc('a1')], dir: N, type: 'move' }, false)));
    // ... sauf si on a coupé cette annonce
    ctx.VOIX.camp = false;
    assert.ok(!/Blancs/.test(ctx.voixPhrase('white', { cells: [rc('a1')], dir: N, type: 'move' }, false)));
    ctx.VOIX.camp = true;
    // une bille seule ne dit pas « une bille » : ce serait du bruit
    assert.ok(!/bille/.test(ctx.voixPhrase('black', { cells: [rc('a1')], dir: N, type: 'move' }, true)));
    assert.ok(/deux billes/.test(ctx.voixPhrase('black', { cells: [rc('e5'), rc('e6')], dir: N, type: 'move' }, true)));
    assert.ok(/trois billes/.test(ctx.voixPhrase('black', { cells: [rc('e5'), rc('e6'), rc('e7')], dir: N, type: 'move' }, true)));
    // poussée et éjection : l'éjection remplace la poussée, elle la contient
    const p = ctx.voixPhrase('black', { cells: [rc('e5'), rc('e6')], dir: N, type: 'push' }, true);
    assert.ok(/poussée$/.test(p), p);
    const j = ctx.voixPhrase('black', { cells: [rc('e5'), rc('e6')], dir: N, type: 'push', ejection: true }, true);
    assert.ok(/éjection$/.test(j) && !/poussée/.test(j), j);
    // un coup sans direction ou sans bille ne fait jamais parler
    assert.strictEqual(ctx.voixPhrase('black', { cells: [], dir: N, type: 'move' }, true), '');
    assert.strictEqual(ctx.voixPhrase('black', { cells: [rc('a1')], dir: null, type: 'move' }, true), '');
  } finally { Object.keys(sauve).forEach(function (k) { ctx.VOIX[k] = sauve[k]; }); }
});

test('v3.42 : la voix ne parle que des coups choisis dans les réglages', () => {
  const ctx = chargerMoteur();
  const rc = ctx.abaproToRc, N = { q: 1, r: -1 };
  const sauve = JSON.parse(JSON.stringify(ctx.VOIX));
  const dites = [];
  const sS = ctx.speechSynthesis, sU = ctx.SpeechSynthesisUtterance;
  const modeAvant = ctx.GameMode.get(), camAvant = ctx.HumanColor.get();
  try {
    // une synthèse vocale de théâtre : on note ce qui aurait été prononcé
    ctx.speechSynthesis = { cancel: function () { }, speak: function (u) { dites.push(u.text); }, getVoices: function () { return []; } };
    ctx.SpeechSynthesisUtterance = function (t) { this.text = t; };
    ctx.GameMode.set('ai'); ctx.HumanColor.set('black');   // monCamp() = noir
    const coup = { cells: [rc('a1')], dir: N, type: 'move' };

    ctx.VOIX.on = false; ctx.VOIX.qui = 'tous';
    assert.strictEqual(ctx.voixCoupJoue('black', coup), '');   // coupée : rien
    assert.strictEqual(dites.length, 0);

    ctx.VOIX.on = true;
    assert.ok(ctx.voixCoupJoue('black', coup));                 // tous : les deux camps
    assert.ok(ctx.voixCoupJoue('white', coup));
    assert.strictEqual(dites.length, 2);

    ctx.VOIX.qui = 'moi';
    assert.ok(ctx.voixCoupJoue('black', coup));
    assert.strictEqual(ctx.voixCoupJoue('white', coup), '');
    assert.strictEqual(dites.length, 3);

    ctx.VOIX.qui = 'adverse';
    assert.strictEqual(ctx.voixCoupJoue('black', coup), '');
    assert.ok(ctx.voixCoupJoue('white', coup));
    assert.strictEqual(dites.length, 4);
    // ce qui est prononcé contient bien une case, pas un texte vide
    assert.ok(/[A-I] [1-9]/.test(dites[dites.length - 1]), dites[dites.length - 1]);
  } finally {
    Object.keys(sauve).forEach(function (k) { ctx.VOIX[k] = sauve[k]; });
    ctx.speechSynthesis = sS; ctx.SpeechSynthesisUtterance = sU;
    ctx.GameMode.set(modeAvant); ctx.HumanColor.set(camAvant);
  }
});

// ─── v3.43 : le menu en catégories ───
test('v3.43 : chaque entrée du menu est rangée une fois et une seule', () => {
  const ctx = chargerMoteur();
  const vus = {};
  ctx.MENU_CATS.forEach(function (c) {
    assert.ok(c.id && c.fr && c.en, 'catégorie incomplète : ' + c.id);
    c.items.forEach(function (id) {
      assert.ok(!vus[id], id + ' est rangé dans deux catégories (' + vus[id] + ' et ' + c.id + ')');
      vus[id] = c.id;
    });
  });
  // les sept catégories de la barre existent dans la page, et elles seules
  const cats = [...new Set((_SRC_INDEX.match(/id="mcat-[a-z]+"/g) || []))].map(function (m) { return m.slice(9, -1); });
  // JSON : les tableaux venant du contexte isolé ne sont pas « reference-equal »
  assert.deepStrictEqual(cats.sort(), JSON.parse(JSON.stringify(ctx.MENU_CATS.map(function (c) { return c.id; }).sort())));
});

test('v3.43 : aucune entrée rangée n’a disparu de la page, et le bas de barre reste à part', () => {
  const ctx = chargerMoteur();
  const range = [];
  ctx.MENU_CATS.forEach(function (c) { c.items.forEach(function (id) { range.push(id); }); });
  // chaque entrée citée existe vraiment : sinon le volet montrerait un trou
  range.forEach(function (id) {
    assert.ok(_SRC_INDEX.indexOf('id="' + id + '"') >= 0, id + ' est rangé mais n’existe pas dans la page');
  });
  // Profil et Paramètres restent en bas de barre, hors catégories
  assert.strictEqual(ctx.menuCatDe('sid-profile'), '');
  assert.strictEqual(ctx.menuCatDe('sid-settings'), '');
  // une entrée inconnue n'appartient à aucune catégorie : menuCategories() la met dans « Autre »
  assert.strictEqual(ctx.menuCatDe('sid-nimporte-quoi'), '');
  // et les entrées rangées se retrouvent bien par leur identifiant
  assert.strictEqual(ctx.menuCatDe('sid-lab'), 'explorer');
  assert.strictEqual(ctx.menuCatDe('sid-campagne'), 'jouer');
});

// ─── v3.44 : le calendrier ───
test('v3.44 : la fenêtre de jours va bien jusqu’à après-demain', () => {
  const ctx = chargerMoteur();
  const j = ctx.calFenetre(7, 0);
  assert.strictEqual(j.length, 7);
  // le dernier jour est après-demain : les prochains défis sont visibles sans avancer
  const apresDemain = new Date(); apresDemain.setDate(apresDemain.getDate() + 2);
  assert.strictEqual(ctx.calJour(j[6]), ctx.calJour(apresDemain));
  // les jours se suivent, un par un, sans trou ni doublon
  for (let i = 1; i < j.length; i++) {
    assert.strictEqual(Math.round((j[i] - j[i - 1]) / 86400000), 1, 'trou entre les jours ' + i);
  }
  // la clé d'un jour est locale : une partie de 00h30 reste le jour même
  const minuitPasse = new Date(2026, 10, 18, 0, 30);
  assert.strictEqual(ctx.calJour(minuitPasse), 20261118);
  assert.strictEqual(ctx.calDate(20261118).getDate(), 18);
  // le décalage recule bien la fenêtre d'une semaine
  const avant = ctx.calFenetre(7, -7);
  assert.strictEqual(Math.round((j[0] - avant[0]) / 86400000), 7);
});

test('v3.44 : l’amplitude d’heures se cale sur ce qui est joué, jamais moins de six lignes', () => {
  const ctx = chargerMoteur();
  // rien à montrer : six lignes quand même, sinon la grille n'aurait pas de hauteur
  const vide = ctx.calAmplitude([]);
  assert.strictEqual(vide[1] - vide[0], 6);
  // une seule partie à 14 h : la grille s'ouvre autour, avec le minimum de lignes
  const une = ctx.calAmplitude([{ h: 14, duree: 0.5 }]);
  assert.ok(une[0] <= 13 && une[1] >= 15, JSON.stringify(une));
  assert.ok(une[1] - une[0] >= 6);
  // deux événements éloignés : l'amplitude les couvre tous les deux, avec une marge
  const deux = ctx.calAmplitude([{ h: 9, duree: 1 }, { h: 21, duree: 0.5 }]);
  assert.ok(deux[0] <= 8 && deux[1] >= 22, JSON.stringify(deux));
  // on ne sort jamais de la journée
  const bords = ctx.calAmplitude([{ h: 0, duree: 0.5 }, { h: 23.5, duree: 0.5 }]);
  assert.strictEqual(bords[0], 0);
  assert.strictEqual(bords[1], 24);
});

test('v3.44 : le défi d’un jour à venir est annoncé, celui d’un jour joué est marqué', () => {
  const ctx = chargerMoteur();
  const sauve = JSON.stringify(ctx.progress.defis || {});
  try {
    const jours = ctx.calFenetre(3, 0);          // hier, aujourd'hui, demain... jusqu'à après-demain
    const auj = new Date(), nAuj = ctx.defiNumero(auj);
    ctx.progress.defis = {};
    let d = ctx.calDefis(jours);
    // les deux jours à venir sont annoncés, pas vides
    assert.strictEqual(d[ctx.calJour(jours[1])].etat, 'avenir');
    assert.strictEqual(d[ctx.calJour(jours[2])].etat, 'avenir');
    // leur numéro suit celui d'aujourd'hui : il est calculé, pas tiré au sort
    assert.strictEqual(d[ctx.calJour(jours[2])].n, nAuj + 2);
    // aujourd'hui, pas encore joué
    assert.strictEqual(d[ctx.calJour(auj)].etat, 'aujourdhui');
    // réussi
    ctx.progress.defis[nAuj] = { e: 'xxiv', f: 'v', j: nAuj, ms: 12000 };
    d = ctx.calDefis(jours);
    assert.strictEqual(d[ctx.calJour(auj)].etat, 'reussi');
    assert.strictEqual(d[ctx.calJour(auj)].ms, 12000);
    // tenté et manqué
    ctx.progress.defis[nAuj] = { e: 'xxiv', f: 's', j: nAuj, ms: 4000 };
    d = ctx.calDefis(jours);
    assert.strictEqual(d[ctx.calJour(auj)].etat, 'manque');
  } finally { ctx.progress.defis = JSON.parse(sauve); }
});

// ─── v3.45 : neuf badges de plus ───
test('v3.45 : vingt badges, tous distincts, tous décrits', () => {
  const ctx = chargerMoteur();
  assert.strictEqual(ctx.BADGES_PLUS.length, 9);
  assert.strictEqual(ctx.BADGES.length, 20);
  const ids = ctx.BADGES.map(function (b) { return b.id; });
  assert.strictEqual(new Set(ids).size, 20, 'deux badges partagent un identifiant');
  const icones = ctx.BADGES.map(function (b) { return b.icon; });
  assert.strictEqual(new Set(icones).size, 20, 'deux badges partagent une icône');
  ctx.BADGES.forEach(function (b) {
    assert.ok(b.id && b.icon && b.name && b.desc, 'badge incomplet : ' + b.id);
  });
});

test('v3.45 : la partie qui vient de finir donne les bons badges, et seulement eux', () => {
  const ctx = chargerMoteur();
  const sauveB = JSON.stringify(ctx.progress.badges || {});
  const sauveH = ctx.localStorage.getItem('abaGameHistory');
  // awardBadge affiche un toast : sans DOM, on le remplace le temps du test
  const _toast = ctx.toastEngage, _son = ctx.soundBadge;
  ctx.toastEngage = function () { }; ctx.soundBadge = function () { };
  const partie = function (o) {
    return Object.assign({ id: 'x', date: new Date().toISOString(), variant: 'standard', mode: 'ai',
      humanColor: 'black', winner: 'black', reason: 'ejections', moveCount: 40, evals: [], code: 'c' }, o);
  };
  const poser = function (L) { ctx.localStorage.setItem('abaGameHistory', JSON.stringify(L)); };
  try {
    // une défaite ne donne jamais rien, même sur une partie qui cocherait tout
    ctx.progress.badges = {}; poser([partie({ moveCount: 12 })]);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.badgesPlusFinDePartie(false, partie({ moveCount: 12 })))), []);

    // gagnée en 20 coups : expéditive, et pas marathon
    ctx.progress.badges = {}; poser([]);
    let g = JSON.parse(JSON.stringify(ctx.badgesPlusFinDePartie(true, partie({ moveCount: 20 }))));
    assert.ok(g.indexOf('quick_win') >= 0, JSON.stringify(g));
    assert.strictEqual(g.indexOf('long_game'), -1);

    // gagnée en 95 coups : marathon, et pas expéditive
    ctx.progress.badges = {}; poser([]);
    g = JSON.parse(JSON.stringify(ctx.badgesPlusFinDePartie(true, partie({ moveCount: 95 }))));
    assert.ok(g.indexOf('long_game') >= 0, JSON.stringify(g));
    assert.strictEqual(g.indexOf('quick_win'), -1);

    // une remontée : l'IA note de son point de vue, donc +2000 veut dire que
    // TOI tu étais mené de deux billes à ce moment-là
    ctx.progress.badges = {};
    poser([]);
    g = JSON.parse(JSON.stringify(ctx.badgesPlusFinDePartie(true, partie({ evals: [[2000, 5, 10, 'o'], [1800, 5, 10, 'm'], [-500, 5, 10, 'f']] }))));
    assert.ok(g.indexOf('comeback') >= 0, JSON.stringify(g));
    // une partie menée de bout en bout n'est pas une remontée
    ctx.progress.badges = {};
    poser([]);
    g = JSON.parse(JSON.stringify(ctx.badgesPlusFinDePartie(true, partie({ evals: [[-200, 5, 10, 'o'], [-900, 5, 10, 'm'], [-2000, 5, 10, 'f']] }))));
    assert.strictEqual(g.indexOf('comeback'), -1, JSON.stringify(g));

    // touriste : cinq dispositions gagnées, pas quatre, et les défaites ne comptent pas
    const plateaux = ['standard', 'belgian', 'german', 'dutch'];
    ctx.progress.badges = {};
    poser(plateaux.map(function (v, i) { return partie({ id: 'g' + i, variant: v }); }));
    g = JSON.parse(JSON.stringify(ctx.badgesPlusFinDePartie(true, partie({ variant: 'dutch' }))));
    assert.strictEqual(g.indexOf('variantes5'), -1, 'quatre dispositions suffiraient ? ' + JSON.stringify(g));
    ctx.progress.badges = {};
    poser(plateaux.concat(['swiss']).map(function (v, i) { return partie({ id: 'g' + i, variant: v }); })
      .concat([partie({ id: 'p', variant: 'star', winner: 'white' })]));
    g = JSON.parse(JSON.stringify(ctx.badgesPlusFinDePartie(true, partie({ variant: 'swiss' }))));
    assert.ok(g.indexOf('variantes5') >= 0, JSON.stringify(g));
  } finally {
    ctx.progress.badges = JSON.parse(sauveB);
    ctx.toastEngage = _toast; ctx.soundBadge = _son;
    if (sauveH == null) ctx.localStorage.removeItem('abaGameHistory'); else ctx.localStorage.setItem('abaGameHistory', sauveH);
  }
});

test('v3.45 : les badges d’état se donnent sur ce qui est déjà enregistré', () => {
  const ctx = chargerMoteur();
  const sauveB = JSON.stringify(ctx.progress.badges || {});
  const sauveC = JSON.stringify(ctx.progress.campagne || {});
  const sauveP = ctx.progress.puzzlesSolved;
  const sauveLab = ctx.localStorage.getItem('abaLabState');
  const sauveD = JSON.stringify(ctx.progress.defis || {});
  const _toast2 = ctx.toastEngage, _son2 = ctx.soundBadge;
  ctx.toastEngage = function () { }; ctx.soundBadge = function () { };
  ctx.progress.defis = {};   // sinon une série laissée par un autre test donnerait « Dix jours de suite »
  try {
    ctx.progress.badges = {}; ctx.progress.campagne = {}; ctx.progress.puzzlesSolved = 0;
    ctx.localStorage.removeItem('abaLabState');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.badgesPlusCompteurs())), []);

    // cinquante problèmes
    ctx.progress.badges = {}; ctx.progress.puzzlesSolved = 50;
    let g = JSON.parse(JSON.stringify(ctx.badgesPlusCompteurs()));
    assert.ok(g.indexOf('puzzle50') >= 0, JSON.stringify(g));
    ctx.progress.puzzlesSolved = 0;

    // la cinquième génération du Labo
    ctx.progress.badges = {};
    ctx.localStorage.setItem('abaLabState', JSON.stringify({ gen: 5, champion: {}, phase: 'cand' }));
    g = JSON.parse(JSON.stringify(ctx.badgesPlusCompteurs()));
    assert.ok(g.indexOf('lab_gen5') >= 0, JSON.stringify(g));
    // ... et pas à la quatrième
    ctx.progress.badges = {};
    ctx.localStorage.setItem('abaLabState', JSON.stringify({ gen: 4, champion: {}, phase: 'cand' }));
    g = JSON.parse(JSON.stringify(ctx.badgesPlusCompteurs()));
    assert.strictEqual(g.indexOf('lab_gen5'), -1, JSON.stringify(g));
    ctx.localStorage.removeItem('abaLabState');

    // la campagne : six adversaires pour le chapitre, les vingt-quatre pour le titre
    ctx.progress.badges = {}; ctx.progress.campagne = {};
    ctx.CAMPAGNE.slice(0, 6).forEach(function (a) { ctx.progress.campagne[a.id] = { e: 1, d: '2026-11-18T00:00:00.000Z', c: 30 }; });
    g = JSON.parse(JSON.stringify(ctx.badgesPlusCompteurs()));
    assert.ok(g.indexOf('camp_chapitre') >= 0, JSON.stringify(g));
    assert.strictEqual(g.indexOf('camp_fin'), -1);
    ctx.progress.badges = {};
    ctx.CAMPAGNE.forEach(function (a) { ctx.progress.campagne[a.id] = { e: 1, d: '2026-11-18T00:00:00.000Z', c: 30 }; });
    g = JSON.parse(JSON.stringify(ctx.badgesPlusCompteurs()));
    assert.ok(g.indexOf('camp_fin') >= 0, JSON.stringify(g));
  } finally {
    ctx.progress.badges = JSON.parse(sauveB);
    ctx.progress.campagne = JSON.parse(sauveC);
    ctx.progress.puzzlesSolved = sauveP;
    ctx.progress.defis = JSON.parse(sauveD);
    ctx.toastEngage = _toast2; ctx.soundBadge = _son2;
    if (sauveLab == null) ctx.localStorage.removeItem('abaLabState'); else ctx.localStorage.setItem('abaLabState', sauveLab);
  }
});

// ─── v3.46 : les sept leçons ───
test('v3.46 : sept leçons, dans l’ordre, écrites dans les deux langues', () => {
  const ctx = chargerMoteur();
  assert.strictEqual(ctx.LECONS.length, 7);
  ctx.LECONS.forEach(function (l, i) {
    assert.strictEqual(l.id, i + 1, 'les leçons doivent être numérotées dans l’ordre');
    assert.ok(l.emo && l.titre && l.titreEn, 'leçon ' + l.id + ' : titre manquant');
    assert.ok(l.texte.length >= 3 && l.texteEn.length === l.texte.length,
      'leçon ' + l.id + ' : les deux langues doivent avoir le même nombre de paragraphes');
    assert.ok(l.retenir && l.retenirEn, 'leçon ' + l.id + ' : rien à retenir');
    assert.ok(l.plateau, 'leçon ' + l.id + ' : pas de diagramme');
  });
});

test('v3.46 : les diagrammes ne montrent que des cases qui existent, sans doublon', () => {
  const ctx = chargerMoteur();
  ctx.LECONS.forEach(function (l) {
    const p = l.plateau, vues = {};
    (p.noires || []).concat(p.blanches || []).forEach(function (nom) {
      const rc = ctx.abaproToRc(nom);
      assert.ok(rc, 'leçon ' + l.id + ' : case inconnue ' + nom);
      const k = rc.r + ',' + rc.c;
      assert.ok(!vues[k], 'leçon ' + l.id + ' : deux billes sur ' + nom);
      vues[k] = 1;
    });
    if (p.fleche && p.fleche[0]) {
      // une flèche part toujours d'une case occupée : sinon elle ne montre rien
      const rc = ctx.abaproToRc(p.fleche[0]);
      assert.ok(rc && vues[rc.r + ',' + rc.c], 'leçon ' + l.id + ' : la flèche part d’une case vide');
    }
  });
});

test('v3.46 : les coups montrés sont des coups légaux, jugés par le moteur lui-même', () => {
  const ctx = chargerMoteur();
  const sauve = ctx.board, sauveL = ctx.currentLayout;
  try {
    // leçons 2, 3 et 4 : un déplacement, un coup en flèche, une poussée
    [[2, 'move'], [3, 'broadside'], [4, 'push']].forEach(function (x) {
      const l = ctx.LECONS.filter(function (y) { return y.id === x[0]; })[0], p = l.plateau;
      ctx.board = {};
      (p.noires || []).forEach(function (n) { const rc = ctx.abaproToRc(n); ctx.board[rc.r + ',' + rc.c] = 'black'; });
      (p.blanches || []).forEach(function (n) { const rc = ctx.abaproToRc(n); ctx.board[rc.r + ',' + rc.c] = 'white'; });
      // les billes marquées sont celles qu'on joue ; la direction se lit sur la flèche
      const sel = (p.marque || []).map(function (n) { return ctx.abaproToRc(n); });
      const a = ctx.rcToAxial(ctx.abaproToRc(p.fleche[0]).r, ctx.abaproToRc(p.fleche[0]).c);
      const b = ctx.rcToAxial(ctx.abaproToRc(p.fleche[1]).r, ctx.abaproToRc(p.fleche[1]).c);
      const dir = { q: b.q - a.q, r: b.r - a.r };
      const info = ctx.validateMove(sel, dir, 'black');
      assert.ok(info && info.valid !== false, 'leçon ' + l.id + ' : le moteur refuse le coup montré');
      assert.strictEqual(info.type, x[1], 'leçon ' + l.id + ' : ce n’est pas un coup de type ' + x[1]);
    });

    // leçon 5 : la bille blanche est bien au bord, donc la poussée l'éjecte
    const l5 = ctx.LECONS.filter(function (y) { return y.id === 5; })[0], p5 = l5.plateau;
    ctx.board = {};
    p5.noires.forEach(function (n) { const rc = ctx.abaproToRc(n); ctx.board[rc.r + ',' + rc.c] = 'black'; });
    p5.blanches.forEach(function (n) { const rc = ctx.abaproToRc(n); ctx.board[rc.r + ',' + rc.c] = 'white'; });
    const sel5 = p5.noires.map(function (n) { return ctx.abaproToRc(n); });
    const t = ctx.abaproToRc(p5.noires[2]), q = ctx.abaproToRc(p5.blanches[0]);
    const aa = ctx.rcToAxial(t.r, t.c), bb = ctx.rcToAxial(q.r, q.c);
    const info5 = ctx.validateMove(sel5, { q: bb.q - aa.q, r: bb.r - aa.r }, 'black');
    assert.ok(info5 && info5.valid !== false, 'leçon 5 : le moteur refuse la poussée');
    assert.strictEqual(info5.ejection, true, 'leçon 5 : la poussée doit éjecter, c’est tout son propos');
  } finally { ctx.board = sauve; ctx.currentLayout = sauveL; }
});

test('v3.46 : la progression se garde et enchaîne sur la leçon suivante', () => {
  const ctx = chargerMoteur();
  const sauve = JSON.stringify(ctx.progress.lecons || {});
  const _toast = ctx.showToast; ctx.showToast = function () { };
  try {
    ctx.progress.lecons = {};
    assert.strictEqual(ctx.lecFaites(), 0);
    assert.strictEqual(ctx.lecProchaine(), 1);
    assert.strictEqual(ctx.lecFaite(1), false);
    ctx.progress.lecons[1] = '2026-11-18T00:00:00.000Z';
    assert.strictEqual(ctx.lecFaite(1), true);
    assert.strictEqual(ctx.lecFaites(), 1);
    assert.strictEqual(ctx.lecProchaine(), 2);
    // une leçon sautée reste la prochaine à faire
    ctx.progress.lecons[3] = '2026-11-18T00:00:00.000Z';
    assert.strictEqual(ctx.lecProchaine(), 2);
    assert.strictEqual(ctx.lecFaites(), 2);
    // toutes faites : plus de prochaine
    ctx.LECONS.forEach(function (l) { ctx.progress.lecons[l.id] = '2026-11-18T00:00:00.000Z'; });
    assert.strictEqual(ctx.lecFaites(), 7);
    assert.strictEqual(ctx.lecProchaine(), 0);
  } finally { ctx.progress.lecons = JSON.parse(sauve); ctx.showToast = _toast; }
});

// ─── v3.47 : le scanner de secrets (crochet avant-commit) ───
test('v3.47 : le scanner attrape les formats connus et laisse passer les exemples', () => {
  const scan = require('../tools/scan-secrets.js');
  const fs = require('fs'), os = require('os'), path = require('path');
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'secrets-'));
  const ecrire = function (nom, texte) { const f = path.join(dossier, nom); fs.writeFileSync(f, texte); return f; };

  // Les formats que le scanner doit connaître. Les valeurs sont RECOLLÉES à
  // l'exécution : écrites en un seul morceau, elles feraient sonner le crochet
  // avant-commit sur ce fichier même — ce qui est exactement son travail.
  const vrais = [
    ['github', 'const t = "gh' + 'p_a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8";'],
    ['github-long', 'const t = "github' + '_pat_11ABCDEFGHIJKLMNOPQRSTU_vWxYz0123456789abcdefghij";'],
    ['aws', 'const k = "AK' + 'IAIOSFODNN7EXAMPLF";'],
    ['prive', '-----BEGIN RSA PRI' + 'VATE KEY-----'],
    ['google', 'const g = "AI' + 'zaSyD-9tSrke72PouQMnMX-a7eZSW0jkFMBWY";']
  ];
  vrais.forEach(function (x) {
    const r = scan.examiner(ecrire(x[0] + '.js', x[1] + '\n'));
    assert.strictEqual(r.length, 1, x[0] + ' : devrait être repéré');
    // la valeur n'est jamais affichée en entier, même dans le rapport
    assert.ok(r[0].apercu.indexOf('…') > 0 && r[0].apercu.length < 10, 'l’aperçu doit rester masqué');
  });

  // ce qui ne doit PAS faire sonner
  const faux = [
    ['exemple.js', 'const t = "gh' + 'p_exemple0000000000000000000000000000000000";'],
    ['placeholder.js', 'const api_key = "votre_cle_ici_a_remplacer_xxxx";'],
    ['mot.js', 'const password = "aaaaaaaaaaaaaaaaaaaaaaaaa";'],   // 25 caractères, mais une seule lettre : pas une clé
    ['court.js', 'const token = "abc123";']
  ];
  faux.forEach(function (x) {
    assert.deepStrictEqual(scan.examiner(ecrire(x[0], x[1] + '\n')), [], x[0] + ' : faux positif');
  });

  // un secret affecté, avec assez d'entropie, est repéré
  const alea = 'Zq7Z2mK9pW4x' + 'R1tV6yB3nL8cJ5hG0dF';
  const r = scan.examiner(ecrire('affecte.js', 'const secret = "' + alea + '";\n'));
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].quoi, 'secret affecté');

  // l'entropie sait distinguer une clé d'une répétition
  assert.ok(scan.entropie(alea) > 4);
  assert.ok(scan.entropie('aaaaaaaaaaaaaaaaaaaaaaaaa') < 1);

  fs.rmSync(dossier, { recursive: true, force: true });
});

test('v3.47 : le fichier construit et les binaires ne sont pas scannés', () => {
  const scan = require('../tools/scan-secrets.js');
  // index.html est le site assemblé : il répète tout le reste, le scanner y
  // perdrait son temps et doublerait chaque alerte
  assert.deepStrictEqual(scan.examiner('index.html'), []);
  // un chemin qui n'existe pas ne fait pas tomber le crochet
  assert.deepStrictEqual(scan.examiner('rien/du/tout.js'), []);
});

// ─── v3.48 : les noms d'un fichier importé ne sont plus du texte libre ───
test('v3.48 : un nom de joueur hostile dans un .apgn est désarmé à l’import', () => {
  const ctx = chargerMoteur();
  // un en-tête APGN est du texte libre : ce nom vient d'un fichier qu'on t'a envoyé
  const hostile = '<img src=x onerror="alert(1)">';
  const corps = _texteKaah2.slice(_texteKaah2.indexOf('\n'));
  const texte = '# 2026-10-01 · Belgian Daisy · Blanc gagne (6 éjections) · ' + hostile + ' vs Bob' + corps;
  const e = ctx._parseBulkHistoryText(texte, 'bob')[0].entry;

  // plus aucun caractère qui compte en HTML dans ce qui est stocké
  [e.blackName, e.whiteName].forEach(function (n) {
    assert.ok(!/[<>"'&]/.test(n), 'nom encore dangereux : ' + n);
  });
  // le nom n'est pas vidé pour autant : ce qui était lisible reste lisible
  assert.ok(e.blackName.length > 0 && e.blackName.indexOf('img') >= 0, e.blackName);
  assert.strictEqual(e.whiteName, 'Bob');
  // et le code de partie, qui passait déjà par la liste blanche, reste cohérent
  assert.ok(ctx.gameCodeParse(e.code).ok, 'le code de la partie importée doit rester lisible');

  // le libellé d'adversaire construit à partir de là ne porte plus de balise
  const lab = ctx._historyOpponentLabel(e);
  assert.ok(lab.indexOf('<') < 0 && lab.indexOf('>') < 0, lab);
});

test('v3.48 : le libellé d’adversaire n’est jamais inséré sans échappement', () => {
  // Deuxième ligne de défense : l'assainissement ci-dessus ne protège que les
  // parties importées APRÈS lui ; celles déjà rangées gardent leur nom brut.
  const fs = require('fs'), path = require('path');
  const racine = path.join(__dirname, '..', 'src', 'main');
  const fautifs = [];
  fs.readdirSync(racine).filter(function (f) { return f.endsWith('.js'); }).forEach(function (f) {
    const src = fs.readFileSync(path.join(racine, f), 'utf8');
    src.split('\n').forEach(function (ligne, i) {
      if (ligne.indexOf('_historyOpponentLabel(') < 0) return;
      if (/function _historyOpponentLabel/.test(ligne)) return;
      // l'appel doit être échappé sur place, ou rangé dans une variable qui le sera
      if (/escapeHtml\s*\(\s*_historyOpponentLabel/.test(ligne)) return;
      if (/^\s*(const|let|var)\s+\w+\s*=/.test(ligne)) return;   // stocké : vérifié par ailleurs
      fautifs.push(f + ':' + (i + 1));
    });
  });
  assert.deepStrictEqual(fautifs, [], 'insertion non échappée du libellé d’adversaire');
});

// ─── v3.49 : le blueprint ne doit plus pouvoir prendre du retard ───
test('v3.49 : chaque page du site a sa ligne dans l’inventaire du wiki, et réciproquement', () => {
  const fs = require('fs'), path = require('path');
  const racine = path.join(__dirname, '..');
  const dansLeSite = [...new Set((_SRC_INDEX.match(/id="page-[a-z0-9-]+"/g) || [])
    .map(function (m) { return m.slice(9, -1); }))].sort();
  assert.ok(dansLeSite.length >= 30, 'inventaire du site suspect : ' + dansLeSite.length + ' pages');

  ['docs-fr/Plans.fr.md', 'docs-en/Plans.en.md'].forEach(function (f) {
    const doc = fs.readFileSync(path.join(racine, f), 'utf8');
    const dansLeWiki = [...new Set((doc.match(/\| `page-[a-z0-9-]+`/g) || [])
      .map(function (m) { return m.slice(8, -1); }))].sort();
    const manquantes = dansLeSite.filter(function (p) { return dansLeWiki.indexOf(p) < 0; });
    const enTrop = dansLeWiki.filter(function (p) { return dansLeSite.indexOf(p) < 0; });
    assert.deepStrictEqual(manquantes, [],
      f + ' : page(s) du site absente(s) de l’inventaire — ajoute une ligne « | `page-x` | Nom | À quoi ça sert | »');
    assert.deepStrictEqual(enTrop, [],
      f + ' : page(s) listée(s) qui n’existent plus dans le site');
  });
});

test('v3.49 : le poids annoncé par la fiche est celui du fichier, pas un chiffre écrit à la main', () => {
  const fs = require('fs'), path = require('path');
  const chemin = path.join(__dirname, '..', 'index.html');
  const octets = fs.statSync(chemin).size;
  // la constante écrite par tools/build.js
  const m = _SRC_INDEX.match(/const APP_POIDS = Number\('(\d+)'\)/);
  assert.ok(m, 'APP_POIDS doit être écrit dans index.html par le build');
  assert.strictEqual(Number(m[1]), octets,
    'le poids écrit (' + Number(m[1]) + ') diffère de la taille réelle (' + octets + ') : relancer node tools/build.js');
  // la marque et la valeur font la même longueur : sans ça, écrire le poids le changerait
  const build = require('../tools/build.js');
  assert.strictEqual(m[1].length, build.POIDS_MARQUE.length);
  // et plus aucun poids écrit à la main dans le code
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', '34-architecture-diagrams-briefing.js'), 'utf8');
  assert.ok(!/~\s*\d+[,.]\d+\s*Mo/.test(src), 'un poids en Mo est encore écrit en dur dans la fiche');
});

// ─── v3.50 : les cinq planches ───
test('v3.50 : cinq planches, dans les deux langues, numérotées de 1 à 5', () => {
  const fs = require('fs'), path = require('path');
  const racine = path.join(__dirname, '..');
  const planches = ['vue-ensemble', 'reseau-de-calcul', 'fonctionnement-ia', 'labo', 'observatoire'];
  const numeros = { fr: [], en: [] };
  ['fr', 'en'].forEach(function (lg) {
    planches.forEach(function (n) {
      const f = path.join(racine, 'tools', 'plans', n + '.' + lg + '.html');
      assert.ok(fs.existsSync(f), 'planche manquante : ' + n + '.' + lg);
      const s = fs.readFileSync(f, 'utf8');
      // chaque planche dit son rang : « Planche 4 / 5 » ou « 1 / 5 — vue d'ensemble »
      const m = s.match(/(\d) \/ 5/);
      assert.ok(m, n + '.' + lg + ' : pas de numéro de planche sur 5');
      numeros[lg].push(+m[1]);
      // et l'image correspondante a bien été dessinée
      assert.ok(fs.existsSync(path.join(racine, 'docs-img', 'plan-' + n + '.' + lg + '.webp')),
        'image manquante : plan-' + n + '.' + lg + '.webp — relancer node tools/plans/rendu.js');
    });
    assert.deepStrictEqual(numeros[lg].slice().sort(), [1, 2, 3, 4, 5], lg + ' : numérotation des planches');
  });
  // le PDF assemblé existe dans les deux langues
  ['fr', 'en'].forEach(function (lg) {
    const f = path.join(racine, 'docs-img', 'abalassembly-plans.' + lg + '.pdf');
    assert.ok(fs.existsSync(f), 'PDF manquant : ' + path.basename(f) + ' — relancer node tools/plans/pdf.js ' + lg);
    assert.ok(fs.statSync(f).size > 100000, 'PDF suspect : ' + path.basename(f));
  });
  // et le wiki les présente toutes les cinq
  ['docs-fr/Plans.fr.md', 'docs-en/Plans.en.md'].forEach(function (f) {
    const doc = fs.readFileSync(path.join(racine, f), 'utf8');
    planches.forEach(function (n) {
      assert.ok(doc.indexOf('plan-' + n + '.') >= 0, f + ' : la planche ' + n + ' n’est pas montrée');
    });
    assert.ok(/abalassembly-plans\.(fr|en)\.pdf/.test(doc), f + ' : le PDF n’est pas proposé');
  });
});
