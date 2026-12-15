#!/usr/bin/env node
// La page Nouveautés, relevée dans le journal des versions (v3.52).
//
//   node tools/nouveautes.js           écrit src/main/67-nouveautes-liste.js
//   node tools/nouveautes.js --check   vérifie qu'elle est à jour (les tests le font aussi)
//
// Pourquoi générer plutôt qu'écrire : CHANGELOG.md fait 186 Ko et grossit à chaque
// version. Une page écrite à la main en serait une copie qui dérive — c'est très
// exactement ce qui était arrivé au blueprint avant la v3.49, où le poids du fichier
// annoncé n'était plus le bon depuis des mois. Ici la page ne peut pas mentir : elle
// est relevée dans le journal, et un test refait le relevé pour comparer.
//
// Ce qui est relevé : le numéro de version et le premier titre de section (###), qui
// dans ce journal est déjà écrit pour être lu — « La campagne », « Le calendrier »,
// « La voix des coups ». Les sections suivantes d'une même version (« Corrigé au
// passage », « Tests », « Documentation ») sont du détail de mise au point : elles
// restent dans le journal, pas sur la page.
//
// Les vieux titres portent un préfixe de catégorie (« Ajouté — », « Corrigé — »,
// « Modifié — », « Changé — »). Il est détaché du titre et devient une étiquette.
//
// Enfin chaque version est rangée dans l'une des deux colonnes de la page :
//   • « Ce qui change pour toi » : ce qu'un joueur voit en ouvrant le site.
//   • « Sous le capot » : sécurité, tests, documentation, outillage du dépôt.
// Le tri se fait sur les mots du titre, avec une liste d'exceptions ci-dessous pour
// les quelques cas que les mots trompent. En cas de doute le défaut est « pour toi » :
// mieux vaut montrer une ligne technique que cacher une nouveauté.
'use strict';
const fs = require('fs');
const path = require('path');

const R = path.join(__dirname, '..');
const SORTIE = path.join(R, 'src', 'main', '67-nouveautes-liste.js');

// Les mots qui rangent une version sous le capot.
const CAPOT = /blueprint|secret|CSP|\btests?\b|documentation|architecture|empreinte|d[ée]p[ôo]t|GitHub|biblioth[èe]ques v[ée]rifi|versions v[ée]rifiables|intermittent|toolchain|build/i;

// Les exceptions, version par version, quand les mots du titre trompent.
// true  = pour toi malgré un mot technique ; false = sous le capot malgré l'inverse.
const EXCEPTIONS = {
  'v3.25': true,   // « Accessibilité : contrastes, plateaux nommés, tout le site au clavier » — un joueur le voit
  'v3.26': true,   // RGPD : c'est le droit du joueur sur ses propres données
  'v3.21': true,   // « Plus de Google Fonts, téléphone et accessibilité » — la moitié est visible
  'v3.35': false,  // audit de sécurité du site : rien à voir pour qui joue
  'v3.22': false,  // « Plus aucun code dans le HTML : la CSP protège vraiment »
  'v3.16': false,  // bibliothèques vérifiées, SheetJS isolé
  'v3.47': false,  // les deux filets contre les secrets poussés
  'v2.78': true,   // « la qualité des coups des vrais joueurs » — la mention des tests est secondaire
  'v2.88': false,  // l'auteur signe ocj94, partout
  'v3.10': true,   // « une documentation illustrée de l'analyse » : une page que le joueur ouvre
  'v2.96': true    // page Architecture + PlayStrategy débloqué : le second compte pour le joueur
};

const PREFIXES = [
  [/^Ajout[ée]\s*[—–-]\s*/i,  'ajout'],
  [/^Corrig[ée]\s*[—–-]\s*/i, 'correction'],
  [/^Modifi[ée]\s*[—–-]\s*/i, 'changement'],
  [/^Chang[ée]\s*[—–-]\s*/i,  'changement'],
  [/^Added\s*[—–-]\s*/i,      'ajout'],
  [/^Fixed\s*[—–-]\s*/i,      'correction'],
  [/^Changed\s*[—–-]\s*/i,    'changement']
];

// Un titre qui n'est qu'une catégorie nue ne dit rien : les plus vieilles versions
// du journal sont dans ce cas, elles seront regroupées en une ligne sur la page.
const NU = /^(Ajout[ée]|Corrig[ée]|Modifi[ée]|Chang[ée]|Added|Fixed|Changed|Tests?|Documentation)$/i;

function etiquette(titre) {
  for (const [re, nom] of PREFIXES) if (re.test(titre)) return [titre.replace(re, '').trim(), nom];
  return [titre.trim(), ''];
}

function relever(fichier) {
  const texte = fs.readFileSync(path.join(R, fichier), 'utf8');
  const out = [];
  for (const bloc of texte.split(/(?=^## \[)/m)) {
    const v = (bloc.match(/^## \[([^\]]+)\]/) || [])[1];
    if (!v) continue;
    const premier = (bloc.match(/^### (.+)$/m) || [])[1] || '';
    out.push([v, NU.test(premier.trim()) ? '' : premier]);
  }
  return out;
}

function contenu() {
  const fr = relever('CHANGELOG.md');
  const en = relever('CHANGELOG.en.md');
  if (fr.length !== en.length) throw new Error('CHANGELOG.md et CHANGELOG.en.md n’ont pas le même nombre de versions');

  const lignes = fr.map(([v, tFr], i) => {
    const [vEn, tEn] = en[i];
    if (v !== vEn) throw new Error('les deux journaux divergent à ' + v + ' / ' + vEn);
    const [titreFr, etiq] = etiquette(tFr);
    const [titreEn] = etiquette(tEn);
    const pourToi = (v in EXCEPTIONS) ? EXCEPTIONS[v] : !CAPOT.test(titreFr);
    return [v, titreFr, titreEn, etiq, titreFr ? (pourToi ? 1 : 0) : 0];
  });

  const avecTitre = lignes.filter(l => l[1]);
  const corps = avecTitre.map(l => '  ' + JSON.stringify(l) + ',').join('\n').replace(/,$/, '');
  const muettes = lignes.filter(l => !l[1]).map(l => l[0]);

  return '/* Généré par tools/nouveautes.js : ne pas modifier à la main. '
    + lignes.length + ' versions, ' + avecTitre.length + ' avec un titre.\n'
    + '   Relevé dans CHANGELOG.md et CHANGELOG.en.md : [version, titre, title, étiquette, pour le joueur].\n'
    + '   Le dernier champ vaut 1 quand la version change quelque chose que le joueur voit, 0 quand\n'
    + '   elle touche à la sécurité, aux tests, à la documentation ou à l’outillage du dépôt. */\n'
    + 'const NOUV_VERSIONS = [\n' + corps + '\n];\n\n'
    + '/* Les plus vieilles versions du journal n’ont pas de titre de section : elles sont groupées\n'
    + '   en une seule ligne sur la page, avec un lien vers le journal complet. */\n'
    + 'const NOUV_MUETTES = ' + JSON.stringify(muettes) + ';\n';
}

if (require.main === module) {
  const voulu = contenu();
  if (process.argv.includes('--check')) {
    const actuel = fs.existsSync(SORTIE) ? fs.readFileSync(SORTIE, 'utf8') : '';
    if (actuel !== voulu) { console.error('src/main/67-nouveautes-liste.js n’est plus à jour : node tools/nouveautes.js'); process.exit(1); }
    console.log('à jour.');
  } else {
    fs.writeFileSync(SORTIE, voulu);
    const n = (voulu.match(/^  \[/gm) || []).length;
    console.log('src/main/67-nouveautes-liste.js écrit : ' + n + ' versions avec un titre.');
  }
}

module.exports = { contenu, relever, etiquette, CAPOT, EXCEPTIONS };
