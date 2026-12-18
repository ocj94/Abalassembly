🇫🇷 [Version française](CHANGELOG.md)

# Changelog

Format inspired by [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versions match `APP_VERSION` in `index.html` and the
[GitHub Releases](https://github.com/ocj94/Abalassembly/releases).

This file exists because the history lived only in the Releases, and so was
invisible offline — which contradicts the project's own principle.

## [v3.53]

### The legal notice names the host
One line was missing, and it was the only one making the publisher's anonymity
irregular. French law requires the name and address of the host of **every**
website publisher, professional or not; a non-professional publisher may withhold
their own identity — but on that condition, and that condition alone.

The legal notice now names **GitHub, Inc.**, 88 Colin P. Kelly Jr. Street, San
Francisco, CA 94107, United States, which serves the pages through GitHub Pages.

The legal basis is corrected along the way: these obligations are no longer in
article 6, III of the LCEN, where they are still often cited. Law no. 2024-449 of
21 May 2024 moved them to **article 1-1**, in force since 23 May 2024; the
anonymity regime for non-professional publishers is in part II of that article.

A test locks the name, the address and the basis, and refuses article 6, III
being given as the current basis.

## [v3.52]

### A What's new page, to read the changelog without leaving the game
The changelog lived in two Markdown files on GitHub: unreadable offline, and
invisible to anyone who plays without ever opening the repository.

The **What's new** page collects it automatically (`tools/nouveautes.js`) from
both changelogs and sorts it: 96 versions have a title, of which 87 change
something for the player and 9 are "under the hood" (tests, repository,
architecture). Thirteen older versions have no title and are counted separately.
A test compares the embedded list to what the tool collects: the changelog and
the page can no longer drift apart.

### A Numbers page, animated, that reads the site instead of reciting it
Eight scenes tell the corpus, the sources, the fingerprints, the endgame tables,
the starting positions, the Lab, the published versions and the file's weight.
**None of those numbers is written in the page**: each is read live from the
embedded data (`_sbBanques`, `ARCHI_CHIFFRES`, `LAB_CFG_DEFAULT`, `APP_POIDS`,
`LAYOUTS`), and a test refuses any large hardcoded number in the module. When the
corpus grows, the page follows on its own.

Reduced motion (`prefers-reduced-motion`) shows all eight scenes at once, with no
animation and no toolbar.

## [v3.51]

### The world championship enters the corpus
ocj94's request: "look at what exists and is reusable" to preserve Abalone
games, then "commit what you have already found".

The games of the Mind Sports Olympiad 2026 **Abalone World Championship**,
played over the board on 1 September 2026, are published by the MSO as studies
on PlayStrategy. They export to PGN through `/study/JG7Zf7mE.pgn`, and
PlayStrategy explicitly invites use of its API. Six rounds, two tables per
round: twelve games.

**Eleven enter the corpus** (`PS_CHAMPIONNAT_MONDE_2026`, a new bank of
`PS_CORPUS`), converted from PlayStrategy's notation to Aba-Pro by
`psConvertirSequence` — which already existed — and checked by the second
independent decoding: 875 plies, all replaying to the last move. The corpus goes
from 4,595 to 4,606 games, the PlayStrategy bank from 108 to 119.

**One is left out.** `Uhzi76JC` (round 5, table 2) has 80 legal moves that
replay in full, but the replay ends 6-3 for White while the MSO records 1-0 for
the player named first, that is for Black. On the other eleven the "first named
= Black" convention holds, so this chapter's attribution is wrong one way or the
other. Rather than guess the swap, the game stays out — `tools/to-apgn.js` was
already rejecting it.

Players are named as the MSO publishes them: these are over-the-board tournament
results, already public. Removed without discussion at a player's request
(ocj94's choice).

New published file: `games/playstrategy-championnat-2026.apgn`, through the new
`--source ps-cm` of `tools/to-apgn.js`. The four derived tools were run again
(fingerprints, game statistics, Lab positions, move quality), and the
hand-written figures — Architecture cards, README, blueprint sheets 1 and 3 and
their PDFs — follow.

## [v3.50]

### Two more sheets, and the blueprint as a PDF
ocj94's request: "show me the blueprint as a PDF — is the Lab's working in
there? and the Observatory and the different workers?"

Three-part answer. **The workers were already there**: that is sheet 2, the
compute network — the scheduler, the leases, and the five families of workers
(browser, Node, Docker in service; native and BOINC reserved). **The Lab and the
Observatory had no sheet**; they each have one now.

**Sheet 4 — The Lab.** The champion, the mutants, fast screening, SPRT
confirmation, the verdict, stocktaking, SPSA mode. And, in an inset, the rule of
pairs: every position played twice with colours swapped, same seed — without
which one would measure Black's edge, not a setting's value. The figures come
from `LAB_CFG_DEFAULT`, not from memory: 350 ms and 6 pairs in screening, 600 ms
and up to 250 pairs in confirmation, H0 = 0 Elo, H1 = +35 Elo, α = β = 0.05.

**Sheet 5 — The AI Observatory.** The life of one move: `obsDebut`,
`obsProgres` thread by thread, then `obsFin` — which keeps every root move
scored **at the deepest depth completed by all threads, not by the fastest
one**, and each move's score at each depth. Then the six tabs, the three levels
of reading, and what it does not do: it watches, it decides nothing, and closed
it costs nothing.

**The PDF.** `node tools/plans/pdf.js [fr|en]` assembles the five sheets, one
per page, in **vector form**: the text stays sharp at any zoom, and the file is
1.2 MB instead of the images' 1.4 MB. Link in the
[Site blueprints](docs-en/Plans.en.md).

### Fixed along the way
Sheet 1 announced "37 pages · 70 modules · ≈ 40,000 lines" and "these 3 sheets".
It now says 40 pages, 81 modules, ≈ 46,600 lines and five sheets. The title
blocks of the three older sheets still said v3.24; they are now dated v3.49, the
version they were checked against.

A test verifies that the five sheets exist in both languages, that they are
numbered 1 to 5, that their images are drawn, that both PDFs are there and that
the wiki shows them all.

## [v3.49]

### The blueprint brought up to date — and stopped from drifting
The third time ocj94 has asked the same question ("does the Architecture page
still match?" in v2.66, "…match what is there now?" in v2.96, "is the blueprint
to redo or is it fine?" today). This time the answer does not merely refresh
the text: it goes after what makes it drift.

**The file weight was wrong by 43%.** The AI briefing announced "~7.7 MB" when
`index.html` is 11.0 — three architecture reviews had not caught it, because
nobody thinks to measure a file. It is now **written by `tools/build.js`**
after assembly, into `APP_POIDS`. The replaced marker is exactly as long as the
value, so writing the weight does not change the weight; and the substitution
happens **before** the scripts are signed, otherwise the CSP digests would no
longer match and every script on the site would be blocked. The build checks
that invariant itself and stops if the announced size is not the written file's.

**The page inventory has moved into the wiki.** All forty pages of the site,
each with its identifier and one line on what it does, in the
[Site blueprints](docs-en/Plans.en.md). A test compares that list with the
`id="page-…"` of `index.html`: **a page added without its line, or a line
without its page, and the verification fails.** That is what should prevent a
fourth time.

**The four cards of the Architecture page still held.** The order of the AI's
questions, the endgame tables and the exchanges have not moved, and everything
added between v3.40 and v3.48 runs offline. Only two consumer lists were
missing: the Calendar (which replays games) and the Campaign and Seven lessons
(which read the starting layouts). The wiki pages are dated v3.49 and say what
was reviewed.

## [v3.48]

### Player names from an imported file are no longer free text
Found while answering a question from ocj94 — "does my site need what each repo
says?" — and verified rather than assumed.

A game code puts player names through an allowlist (`_gcSanitizeName`: letters,
digits, space, hyphen, accents, 24 characters). **Importing an `.apgn` file did
not**: the header is free text, names were taken raw, stored as such in the
history, then inserted into the page.

The browser test, with a player name containing a tag: the HTML did reach the
page, **and the CSP stopped it from running** (`script-src 'self'` plus the
digest of every block, no `unsafe-inline`). Defence in depth did its job — but
the CSP is the second line. The first one was missing.

Two fixes:

- **at import**, names now go through the same allowlist as those in a game
  code. That is the door, and that is where it gets shut;
- **at render**, the opponent label is escaped at the one place that did not do
  it (`33-game-sharing-and-live.js`). Sanitising only protects games imported
  *after* it; those already stored keep their raw names.

One test checks the first point on a genuinely hostile file; another re-reads
every module so no insertion of the label can go out unescaped again.

The other fields of an imported header had already been checked along the way:
the variant is matched against the layout table (never taken as given), and the
end reason is only displayed when it is one of the known values.

## [v3.47]

### Two nets against pushed secrets
After the tool list ocj94 sent (Strix, gitleaks, Semgrep, Trivy…), the
repository was put through the sieve — and the only thing genuinely missing was
what the best comment under the post said: **a pre-commit hook and a CI check do
not catch the same things.** The hook stops the key before it enters the
history; CI catches whoever skipped the hook.

- `tools/scan-secrets.js` — **no dependencies at all**, so it runs even in an
  empty Codespace, and costs a second. GitHub token, AWS key, private key, Slack
  token, Google key, Stripe token, JWT, plus a general rule on `secret = "…"`
  assignments filtered by entropy. It stays quiet on `exemple`, `placeholder`,
  `xxxx`, on `index.html` (the assembled site repeats everything else) and on
  binaries. The value found is never printed in full.
- `tools/githooks/pre-commit` — install once per clone:
  `git config core.hooksPath tools/githooks`. The hook lives in the repository,
  so it follows clones.
- A `secrets` job in the verification: the same scanner over the 1,014 tracked
  files, then **the real gitleaks over the whole history**. The binary is pinned
  by version *and* by SHA-256 digest — a replaced release would not pass. The
  job runs in parallel, so it does not lengthen the verification.

### What the sweep found
Nothing to fix, and that is the good news: gitleaks found **no leak** across the
1,744 commits of history nor in the files. Semgrep, with eleven rules written
for this code (the online registry being unreachable from the workshop), raised
47 alerts of which **none survives triage** — 21 `http://` that were the SVG
namespace, 18 `target="_blank"` that did carry their `rel="noopener"`, 5
`new Function` in tools that only run in CI, 3 harmless window openings. The
three workflows already declare their permissions and pin their actions by SHA.

New wiki page: [Never push a key](docs-en/Secrets.en.md), with the full triage
and the rule that matters — **a pushed key is a lost key, deleting the commit
does not un-leak it, it must be revoked.**

## [v3.46]

### Seven two-minute lessons
ocj94's request, after the competing app. The site had plenty to learn from —
the real-board notebook, the endgame trainer, the trainers' course — but
scattered, and written for someone who already knows what they are looking for.
Here: seven screens, in order, for someone who has never seen the game.

1. 🎯 **The board and the goal** — 61 cells, 14 marbles, six ejections to win
2. ➡️ **Moving one, two or three marbles** — the in-line move
3. ↗️ **The broadside move** — sideways, and never a push
4. 💪 **Pushing means outnumbering** — 2 v 1, 3 v 1, 3 v 2
5. 🚪 **Ejecting** — the edge, and why marbles are not left there
6. 🎯 **The centre beats the edge** — six directions against three
7. 🧲 **Staying together** — a lone marble pushes nothing

Each lesson fits one screen: three paragraphs, a diagram, one line to remember.
The diagram is drawn by the module itself rather than by the game board: a
lesson must be able to show a frozen position with its marks and its arrow,
with no engine, no game state, and no risk of touching a game in progress.
Lesson 1 still reads the real starting layout from `LAYOUTS` rather than copying
one out.

**The moves shown are checked by the engine.** A test rebuilds each diagram's
board and passes the move to `validateMove()`: lesson 2 must give a move, 3 a
broadside, 4 a push, and 5 a push that **ejects** — which is its whole point. A
mistake in a diagram breaks the test suite, not a beginner's understanding.

Progress lives in `progress.lecons`, so it follows device sync. The home
button "Learn the rules" now leads here, and the end of the lessons points to
the full rules, the campaign and the puzzles. Page `#lessons`, at the top of the
📖 *Learn* category.

## [v3.45]

### Nine more badges — twenty in all
ocj94's request: the competing app advertises twenty, the site had eleven. The
nine arriving are not further tiers on the same counters; they reward what the
screens built over these days can actually measure.

| | | |
|---|---|---|
| 🔄 | **Comeback** | Win a game where the AI had you behind by at least a marble and a half |
| 💨 | **Swift** | Win in 25 moves or fewer |
| 🏃 | **Marathon** | Win a game of 80 moves or more |
| 🎲 | **Tourist** | Win on 5 different starting layouts |
| ⚔️ | **First chapter** | Beat the first six campaign opponents |
| 🎓 | **Grand Master** | Beat all twenty-four campaign opponents |
| 📆 | **Ten days running** | 10 daily challenges solved in a row |
| 🧪 | **Apprentice researcher** | The Lab reaches its 5th generation |
| 🧠 | **Puzzler** | Solve 50 puzzles |

Each is awarded from data **already recorded**, never from a new counter:
nothing to migrate, and a badge earned yesterday unlocks on the next visit. The
comeback is read with *My statistics*' own function (`_mpPartiesNotees`), so the
badge and the page cannot contradict each other. "Tourist" recounts the history
instead of keeping a counter — a deleted game must not leave a badge with
nothing behind it.

### Fixed along the way
`_recordGameHistory()` now returns the game it has just archived, and
`triggerWin()` passes it to the badges. Reading it back from the history would
have been wrong twice over: the most recent entry is at the **front**, not the
back, and when no move was played nothing is archived — the previous game would
have been judged. An existing test caught it before it reached anyone.

## [v3.44]

### The calendar
ocj94's request, after chess.com's "ChessTV Schedule" grid: days as columns,
hours as rows, coloured blocks. Three columns on a phone, five on a tablet,
seven on a large screen.

What the site can put there without inventing anything:

- **games**, which carry a full date, placed at their hour, with the move count
  and the result;
- **Lab sessions**, stitched back together from the journal as in v3.37 — a
  session breaks after ten minutes without a game — from start to finish;
- **the daily challenge**, which has a day but no hour: a band at the top of the
  column, like the events above chess.com's grid. Done, missed, not played, or
  current.

Coming days are not empty. A day's challenge is **computed ahead**
(`defiNumero` depends only on the date), so the calendar announces the next ones
instead of stopping at today. The window in fact ends two days after today, so
they are visible without having to move forward.

The grid does not show all twenty-four hours: it fits the span of what actually
happened, with six rows at minimum. Midnight to midnight, it would be
three-quarters empty. A session crossing midnight is cut at the end of the day —
a column stays one day — and its length is read in the block's text rather than
its height: one cell is one hour, and a block overflowing would not be legible.

Page `#calendar`, in the 📊 *Analyse* category.

## [v3.43]

### The menu in categories
ocj94's request, from his chess.com screenshots. The menu had grown to 38 flat
entries: on a phone, half of them were below the fold. **Seven** remain, and a
panel opens beside the rail with that category's entries:

- 🎮 **Play** — home, play, campaign, variants, history, import
- 🧩 **Puzzles** — puzzles, endgame tables, Brain Gym, editor
- 📖 **Learn** — rules, Academy, openings, on a real board, training, help
- 📊 **Analyse** — analysis, my statistics, corpus stats, library, photo detection
- 🔬 **Explore** — AI Lab, architecture, AI briefing, documentation, GitHub insights
- 👥 **Community** — leaderboard, observe, community, tournament, compare, friends, blog, Discord
- ⋯ **Other** — museum, pioneers, gallery

Profile and Settings stay at the bottom of the rail, as before.

Under the hood, **the entries' HTML does not change**: the existing buttons,
with their ids and their `data-click`, are *moved* into the panel, not copied.
Everything that targeted them keeps working without knowing about categories —
`showPage()` still lights up `#sid-<page>`, translations still find their
`data-i18n` — and an entry nobody filed falls into "Other" instead of
disappearing. Two tests check it: no entry filed twice, no entry named that does
not exist in the page.

The current page's category stays lit even with the panel closed, so you always
know where you are. Escape, a click elsewhere or a click on an entry closes the
panel. On a phone the panel takes what is left to the right of the rail and long
labels wrap.

## [v3.42]

### Move announcements
ocj94's request: "on every move the voice would say the move, a1 to a2". On
every move played, a voice announces it in coordinates — "A 1 to B 1", "White,
three marbles, I 8 to H 7", "two marbles, E 5 to F 6, push". Useful for
replaying the game on a real board without taking your eyes off the marbles,
and useful generally when you are not looking at the screen.

The text follows the **Aba-Pro notation already shown** on the board: for a
group, the tail marble's departure and arrival. A test checks that the cells
spoken, put back together, are exactly those of `moveToABAPRO` — so the voice
can never announce anything other than what is written. It only adds what the
notation does not say: the number of marbles, the push, the ejection, and the
side when the move is not yours.

Cells are written "A 1" rather than "a1": run together, speech synthesis says
them as one blur and they become impossible to follow.

Settings in *Settings → Permissions → Move announcements*: the switch, which
moves to announce (all, yours, the opponent's), the rate, the browser voice,
and the side. A button plays a real example move, not an invented phrase.

It all goes through the browser's speech synthesis: no audio file, no network,
the site stays a single file. When the browser has none, the settings say so
instead of staying silent with no explanation.

### Documentation
New wiki page, [Playing on a physical board](docs-en/Plateau-physique.en.md):
what the camera and the AR mode already do, and why a push — which moves up to
five marbles at once — breaks down into single-cell moves as soon as you start
with the leading marble.

## [v3.41]

### The campaign
ocj94's request after seeing the competing app "Abalone – Play Online": it was
the only serious gap against it. Twenty-four named opponents in four chapters —
*First steps*, *Training camp*, *The tacticians*, *The masters* — from Pebble,
seven marbles each on the reduced board, to the Old Master, level 10 on the
standard layout.

Each opponent is a starting layout, a level, a style, and sometimes a
constraint: playing White, a five-minute clock, a three-minute blitz. Nothing
new under the hood — the site already has 189 layouts and ten levels; the
campaign merely traces a path through them, for someone who opens the site not
knowing what to do. Each card carries a word from the opponent and a tip that
fits its position.

Beat one to unlock the next. A game only counts if it was really played on the
opponent's terms: same layout, same level, against the AI, at least one move —
otherwise nothing is recorded, not even the attempt. The first win keeps its
date and move count; playing again does not overwrite it.

Progress travels with device sync: an opponent once beaten stays beaten, keeping
the earliest win and the best move count. A panel in *My statistics* shows where
you stand, and the address `#campaign` opens the page directly.

## [v3.40]

### Data maps: multi-dimensional views
ocj94's request, based on his screenshots. The corpus and analysis maps (PCA and
t-SNE) gain three settings that reveal what a scatter plot hides:

- **Choice of axes.** PCA now computes four axes instead of three, and a menu
  says which ones are shown: "1 and 2", "1, 3 and 4"… The first axis often
  dwarfs the others; looking from the side reveals families it was hiding. Each
  axis is still explained under the map. The setting does not appear for t-SNE,
  whose axes mean nothing.
- **Floor shadow**, in the 3D view: each point is dropped onto the floor of the
  cube and joined by a stem, so its height reads without rotating the map. Past
  400 visible points the stems would swamp the cloud, so only the shadow stays.
- **Nearest-neighbour links.** Each point is joined to its 2 or 4 nearest
  neighbours on the map: the cloud becomes a network and the families stand out.
  A link takes the group's colour when both its points belong to it, grey
  otherwise — and that grey is exactly what one looks for: a bridge between two
  families. The computation costs n²: past 1,500 points the map says so instead
  of crawling.

All three settings are remembered between visits, like the colour, the method
and the view.

## [v3.39]

### Game statistics: five more cards
ocj94's request. Everything comes from the data already embedded (one record per
game) and from the game banks for the dates: no game is replayed in the browser.
The page's filters apply, as they do to the other cards marked 🔎.

- **Runs and ripostes.** When a marble has just fallen, who pushes the next one
  off: the same side (53 % over the whole corpus) or the other? With the median
  gap between two marbles, the share of immediate answers, and the breakdown by
  moment of the game.
- **Changes of leader.** How many times the lead changes sides in a game,
  whether a see-saw game lasts longer, and the share of games where the first to
  score keeps the lead to the end.
- **Activity month by month.** The corpus by year and month, as a grid, with
  each year's total.
- **Does experience pay off?** For each game between two humans, did the side
  with more games in the corpus win, by experience gap. No handle is shown, and
  a test checks it.
- **The compass of directions.** The six playing directions, by side, by moment
  of the game, and those of the pushes.

### Data
- `tools/stats-parties.js` now records, for each game, the six directions played
  by side and by phase, plus those of the pushes (`p[14]`, 48 numbers). The
  embedded file goes from 501 to 675 kB.
- `computeEjectionStats` (v3.38) and this compass use the same direction
  classification as the board, `AX_DIRS`.

## [v3.38]

### My statistics: four more readings
ocj94's request. Everything comes from what is already on the device: the game
history, including the scores the AI gave move by move, and the replay of your
games the page already did. No game is replayed on top of that.

- **Your games as the AI saw them.** The AI scores every position while it
  thinks, and those scores are kept with the game; no chart used them. Here they
  are from your side: the curve of your last scored game, your best and worst
  moment game by game, how many times you led by at least a marble and a half and
  still lost (and the reverse), and the median ply where the game tips.
- **How your games end.** The reason for the ending (six marbles, resignation,
  draw…), the grid of your final score — marbles taken against marbles lost —
  and, when you win at six marbles, how many the opponent had taken, next to the
  real corpus games.
- **Your pushes in detail.** 2 against 1, 3 against 1, 3 against 2: how they
  break down and how many push a marble off, with the real players' mark.
  `computeEjectionStats` now counts them during the replay, exactly as the corpus
  counts them (`_sbTypePoussee`).
- **Your calendar and your daily challenges.** One cell per day over the last
  twelve months; and for the challenges: solved, first try, without a hint,
  median time, mistakes before solving, current streak.

## [v3.37]

### Lab: five readings of the game journal
ocj94's request: more figures and charts, here on what the Lab has actually
played. Everything comes from the game journal (the last 2,000) and the test
history: no game is replayed, nothing is estimated. The dashboard's period and
phase filters apply.

- **How the pairs ended.** A pair is the same position played twice with the
  colours swapped. The five possible results (2 – 0 down to 0 – 2), the share of
  pairs with a winner, and the share where **the position decides**: both games
  won by the same colour, whichever side was playing it.
- **How the tests unfolded.** The mutant's lead over the champion, pair after
  pair, for the last six confirmation tests, each curve coloured by its verdict
  (adopted, rejected, undecided) taken from the history.
- **Which settings pay off.** While sorting mutants, the Lab changes one weight
  at a time: the score of the games where that weight was raised or lowered, with
  its 95 % margin of error (Wilson interval). The direction comes from the game's
  own weights, not from a hand-written list.
- **The final score of the games**, as a grid (marbles taken on each side), and
  the curve of marbles saved by the loser, next to the one for the real corpus
  games.
- **Computing speed**, session after session: seconds per game and milliseconds
  per ply. A session is a run of games less than ten minutes apart.

## [v3.36]

### AI Observatory: a "Statistics" tab on the game in progress
ocj94's request: more figures and charts, here on the AI moves the Observatory
already keeps (60 at most). Everything comes from the measures the engine sends
at each move: nothing is recomputed, nothing is estimated. A move played without
a search (opening book, endgame table, fingerprint) stays out of the averages,
and the tab says how many there were.

- **Depth, time and speed, move after move.** Medians at the top, then three
  charts: depth reached, time used against time allowed, and positions searched
  per second.
- **Was the choice close?** The gap between the best-scored move and the next
  one, at the last depth completed by every thread; 1,000 points are worth one
  marble. A histogram of the gaps, the number of close calls (under 50 points)
  and of clear choices (a marble or more). Already decided positions (forced win
  or loss) are counted separately.
- **How stable the choice was.** Since which depth the move played has been on
  top without leaving it again, how many times the best move changed during the
  search, and whether the last depth overturned the decision.
- **Pruning over the game.** α-β cutoffs and transposition table as a percentage
  of the positions searched, move after move. At Analyst level, the growth factor
  from one depth to the next.
- **Two measures against each other** (scatter plot). Ten measures to choose from
  on each axis, the least-squares line and Pearson's correlation, stated in
  words. The axis choice is remembered from one game to the next.
- The downloadable report (.json) carries the same figures, under `statistiques`.

### Added
- `grNuage` and `grCorrelation` in the chart library (module 46): scatter plot,
  colour groups, least-squares line, correlation.

## [v3.35]

### Security: fixes from the 15 November 2026 audit (site)
- **"Reset all your data" really erases everything** (fix 2). Before, only 11
  keys went: game history, scanned games and games added to the corpus, the
  Lab, sync and about sixty others stayed. Now every `aba…` and `abalone…` key
  goes, plus the file-sharing cache; until the reload, no timer can write one
  back. The erasure request to the server is only sent after confirmation
  ("Cancel" did not stop it).
- **"My data" import bounded** (fix 13): 20 MB at most, 1,000 items at most,
  simple key names, each value valid JSON or text without HTML tags, 5 MB at
  most. A normal backup goes through whole (checked on 107 keys, encrypted
  session included).
- **CSP** (fix 14): `img-src 'self' data: blob:` instead of `https:` — the
  site shows no image from elsewhere, so nothing could load a tracking image.
- **Local profiles** (fix 15): sign-up and the Password page say this password
  separates the device's profiles but does not protect the data from someone
  holding the device.

## [v3.34]

### Imported or live-followed games join the corpus (on this device)
- ocj94's request: "add them to the corpus", choosing "directly in the
  corpus". Abalone games imported from PlayStrategy (by username or tournament
  link) and games followed live to their end now count in this browser's Game
  statistics page: winners (Black's advantage), game length, layouts, total.
- Only games converted **in full** (every move checked by
  `psConvertirSequence`) and absent from the shared corpus get in. They are
  kept on the device (`localStorage`, key `abaPSAjouts`) and the library
  shows them ("📥 N games added by you") with a **Remove** button.
- Live-followed game: when the stream ends, the site reads its players
  (`/api/game/:id`), then the whole game in a player's export
  (`/api/games/user/:id`, the same as the import), converts it and adds it.
  A game still in progress or from another variant does not get in.
- The shared corpus does not change (4,595 games, `PS_CORPUS`), nor does its
  data precomputed offline (marbles, 12 dimensions, maps, Lab, move quality):
  it cannot cover games added on one device, and the Game statistics page says
  so when there are some.

## [v3.33]

### The 15 casual PlayStrategy games join the corpus
- At ocj94's request ("add the 15 games"), the games sent from v3.28 to v3.32
  now count everywhere: game statistics, data maps, Lab positions,
  fingerprints (12 dimensions), move quality, the Players filter. **Corpus:
  4,595 games** (4,592 distinct), 108 of them from PlayStrategy: the 93 from
  the tournament and the 15 casual games (2025-2026), sorted by date.
- `PS_PARTIES_A_INTEGRER` becomes `PS_PARTIES_AMICALES`. The corpus's
  PlayStrategy bank is the constant `PS_CORPUS` (tournament, then casual
  games): a game followed live, added to `PS_GAMES`, still never enters it.
- Data recomputed: `15-stats-parties`, `15-labo-positions` (29,160 positions),
  `15-empreintes-complement` (10,049 positions, 428,644 in all) and
  `15-qualite-coups` (419,418 moves). For move quality, the results of the
  4,580 games already analysed were kept as they were (same engine, same
  evaluation; three games recomputed as a check, identical): only the 15 new
  ones were analysed.
- Figures updated: home page, Architecture page, READMEs, documentation,
  blueprints. The library now shows "15 casual PlayStrategy games
  (2025-2026)".

## [v3.32]

### Four PlayStrategy games from 28 and 29 May 2025, still waiting for the recomputation
- **Airisson – Gramgroum**, `KntP8TmA` (28 May, no clock, 231 plies, Airisson
  wins 6-4). **Gramgroum – Airisson**, `wpp0UG4c` and `B3YcJJKv` (29 May,
  Gramgroum wins on time after 3 plies) and `LIu9Ltk9` (29 May, no clock,
  128 plies, Airisson wins 6-4).
- **Sideways move**: the group's size comes from the distance between the two
  cells written, as PlayStrategy does. In `KntP8TmA`, at ply 223, "d2e4"
  moves two marbles (d2-d3 to e3-e4), not three. `psConvertirSequence`
  already applied this rule; the second decoding now applies it too and finds
  a single reading for the 15 waiting games, identical move for move.
- The two losses on time are recorded in `tools/to-apgn.js`
  (`Termination "Au temps"`). Library: "15 other games";
  `games/playstrategy-parties.apgn` updated; corpus statistics unchanged.

## [v3.31]

### Three PlayStrategy games from 28 May 2025, still waiting for the recomputation
- **Gramgroum – Airisson**, three casual games with no clock: `MxbIzwOB`
  (102 plies, Airisson wins 6-4), `6mqKM9vY` (87, Airisson wins 6-5),
  `RpnjUrjG` (186, Airisson wins 6-5).
- **Notation, refined**: the second cell of an inline move is a cell on the
  path, not always the same one. In `RpnjUrjG`, at ply 181, "f9e8" moves the
  chain f9-e8-d7: the player only aimed at the next cell.
  `psConvertirSequence` follows the chain and reads all these forms. The
  second decoding, widened to any cell on the path, finds a single reading for
  each of the 11 waiting games, identical move for move, and the 6th marble
  always falls on the last ply.
- Library: "11 other games"; `games/playstrategy-parties.apgn` updated;
  corpus statistics unchanged.

## [v3.30]

### Three PlayStrategy games from 2025, still waiting for the recomputation
- **Airisson – Gramgroum**, three casual 10+0 games from 27 May 2025:
  `FPEZWejN` (Airisson wins 6-2), `HtlXNktv` (Airisson resigns at 0-0,
  Gramgroum wins), `5YGrgSbG` (Airisson wins on time at 3-3).
- **2025 notation**: for a push, the second cell is where the player's leading
  marble arrives, not the last pushed marble as in 2026. `psConvertirSequence`
  reads both (it moves the whole chain); the second, independent decoding,
  redone with the 2025 rule, finds a single reading and the same moves on all
  256 plies.
- A loss on time can't be seen in the replay: `tools/to-apgn.js` records it
  (`Termination "Au temps"`). Library: "8 other games";
  `games/playstrategy-parties.apgn` updated; corpus statistics unchanged.

## [v3.29]

### Four more PlayStrategy games, still waiting for the recomputation
- **Airisson – Sok_imsoo**, four casual games sent by ocj94 as PGNs:
  `Dg90Vkbh` and `gcOnhSVq` (14 August 2026, "10 d/5" time control),
  `aXsgzzHx` and `HrczjlFo` (17 August 2026, "12 d/1"). Airisson wins all
  four: three on the score (6-0, 6-4, 6-4), one by resignation (4-1).
- Converted by `psConvertirSequence`, then checked by the second, independent
  decoding: same moves on all 314 plies, no ambiguity.
- Library ("5 other PlayStrategy games, not yet counted") and
  `games/playstrategy-parties.apgn` updated. The corpus statistics don't
  change: the recomputation will happen once all the games are in.

## [v3.28]

### One more PlayStrategy game, waiting for the data banks to be recomputed
- **ll – Airisson** (PlayStrategy `RCZ6myBN`, 9 August 2026, casual 10+0
  game, Belgian daisy, 62 plies, Black resigns at 3 marbles to 0). Sent by
  ocj94 as a PGN. It is in the library (PlayStrategy list, replayable and
  analysable) and in the new file `games/playstrategy-parties.apgn`.
- **Not yet in the corpus statistics**, at ocj94's request: more games will
  follow, and the banks (game statistics, Lab positions, fingerprints, move
  quality) will be recomputed once. They are kept in `PS_PARTIES_A_INTEGRER`.
  The library says "1 other PlayStrategy game, not yet counted". The steps
  are in `games/README.md` ("Adding games").
- **PlayStrategy's notation**: its PGNs write each move as two cells ("a1d4":
  the tail marble and the cell the end of the chain reaches; a sideways move:
  one end and the cell the other end reaches, never two neighbouring cells).
  The game was converted by `psConvertirSequence`, then by a second,
  independent decoding: same 62 moves, all legal, no ambiguity.
- `tools/to-apgn.js --source ps-autres`. A test replays every waiting game and
  checks it is in the library and not yet in the banks. `games/README.en.md`
  also gets the section on usernames.

## [v3.27]

### Data maps: coloured clouds of points, in 2D or 3D
- **Four maps**:
  - **Game statistics**: one point per side and per corpus game, placed by the
    average of its 12 dimensions, coloured by result, source, side, length or
    players. The map follows the page's filters.
  - **My statistics**: your games among real players' games, coloured by
    result, AI level, colour or date. Your games are measured once, on request,
    then kept on the device.
  - **Lab** (dashboard): the settings of the 16 weights, that is the champions
    (linked in order), the adopted, rejected, undecided or screened-out
    mutants, the SPSA path and the mutants being tested.
  - **Analysis**: the path of the loaded game, one line per side and per ply,
    among 4,000 real players' positions. Clicking a point goes to that ply.
- **Two methods**: PCA, instant, with its axes explained under the map ("Axis 1
  (35%): more average support, more average cohesion"); t-SNE, which reveals
  families of games, computed in a separate thread on at most 1,200 points
  (about 10 s). Same input, same map.
- **Home-made rendering**, no library, in 2D or rotating 3D (mouse, finger,
  arrow keys, zoom). Hovering over a point gives its details, clicking opens it;
  clicking the legend hides a group. Settings are remembered. axe-core: 0
  violations.
- **The Lab records every decided setting** (weights, verdict, score) for its
  map, 600 at most.
- **Fix**: since v3.22, the Observatory's "Show the N moves" button did
  nothing. Its function sat after the end of the script block: it never ran
  and showed as text at the bottom of the page. The end of the main script is
  now a separate piece (`src/07z-fin-script-principal.part`), and a test checks
  that no module carries it.
- Documentation: "Data maps" page (FR/EN). Tests: PCA, t-SNE (separated
  families, deterministic result), sampling, Lab record, wiring.

## [v3.26]

### GDPR: keep only useful data, and a right to object for published players
Item 8 of the GDPR / CNIL audit of 11 November 2026.
- **No more e-mail in the local profile.** It was only used to sign in again on
  the same device, which the name already does. The field is gone from profile
  creation and Settings. E-mails entered before are erased from the device the
  next time the site opens (profile registry and session). Sign-in and "Forgot
  your password?" use the name.
- **Usernames in published games.** The privacy policy now says why the site
  publishes players' usernames (legitimate interest: archives of games played
  in public) and how to object (GDPR, art. 21), no reason needed. A "Remove my
  username" issue template reminds that issues are public and only asks for the
  username.
- **Removal in one line.** `src/main/00c-pseudos-retires.js` holds the list of
  removed usernames (empty today). Each one becomes "Joueur retiré" (removed
  player) in every published game: MiGs, Abalone Online, reference and traced
  games, the PlayStrategy tournament, and the APGN files exported by
  `tools/to-apgn.js`. Case and accents are ignored. Two removed players in the
  same game stay distinct, so the winner stays right.
- A test checks there is no e-mail, that old ones are erased, that usernames
  are removed and that every game bank is wired.

## [v3.25]

### Accessibility: contrast, named boards, the whole site by keyboard
Items 14, 15 and 16 of the GDPR / CNIL / accessibility audit of 11 November 2026.
- **Contrast (WCAG AA)**: secondary text grey goes from `#6b7570` (3.4 to 3.9
  to 1) to `#8b948f` (4.8 to 6 to 1), dimmed gold from `#8a7235` to `#a68a44`.
  Heat-map cells (Corpus stats, comeback table) pick their ink, dark or white,
  and darken their fill a little when neither reaches 4.5 to 1. The large
  numbers of the Rules and the Academy, unreadable at 15% opacity, are now
  readable. axe-core on all 36 pages: 2,567 findings below the threshold
  before (the side bar counted on every page), 0 after.
- **Text alternatives**: the 15 drawing areas (game, analysis, puzzle, tutorial, editor and 3D
  boards, board photo…) have a name; decorative previews are hidden from
  screen readers.
- **Keyboard**: every clickable element that is not a real button (home cards,
  colour swatches, table rows…) can be reached with Tab and triggered with
  Enter or Space, including those added to the page later. A "Skip to content"
  link is the first Tab stop. Buttons that only show a cross are named "Close".
  Lab tabs, History filters, Trainer checkboxes, move history: markup and names
  fixed. axe-core (WCAG 2 A and AA): 0 violations on the 36 pages.
- A test checks the contrast of the site colours and heat maps, the name of
  every board and keyboard activation.

## [v3.24]

### Self-play: the position database of a "shadow" neural network
- New campaign type in the Lab (🌐 Network, administration): **self-play**. An
  AI setting plays against itself, each game with its own seed, hence its own
  randomly drawn 8-ply opening. Games are handed out to executors (browsers,
  PCs, containers) and verified by recomputation like duels. The summary shows
  the games and positions produced, and the Black / draw / White split.
- Server side (`abalassembly-api`): `type: 'autojeu'` on `POST /ordo/campagnes`
  (migration 009), and `scripts/exporter-positions.js`, which replays each
  accepted game in the engine and writes one line per position (61-cell board,
  side to move, marbles pushed out, current judge's score, final result from the
  side to move, opening marked), as NDJSON or CSV. Tested right inside the
  Docker container.
- This is the first step of the "shadow" neural network: it will run alongside
  the current judge, without replacing it, to compare the two. The engine that
  plays does not change.

## [v3.23]

### Empty band at the top of pages, language banner, Museum filter
- **Language banner** ("View Abalassembly in English?"): it showed at the top,
  **under** the fixed top bar, so invisible, while pushing every page down by
  its height. For any browser not in French, an empty band above the title, and
  a language offer nobody saw. It now shows at the bottom of the screen.
- **Phone**: several pages (Analysis, Editor, Gym, Lab…) kept the desktop top
  bar margin (64 px) on top of the phone one (56 px); so did the Photo page. The
  title moves up by 50 to 110 px depending on the page and browser language;
  nothing goes under the bar.
- **Desktop**: the home page, Help and the Brain Gym exercise view started
  **under** the fixed top bar (top of the tiles, the "Help" title and the
  "← All exercises" button hidden). They now start below the bar. Checked on
  all 36 pages at 1280, 1000 and 390 px wide.
- **Museum**: the seven filter buttons (Luxury, Wood, Travel…) called a function
  that never existed. The filter now exists, and the buttons only show when
  there are pieces to filter: the page has none yet, and honestly says it is
  being prepared.

## [v3.22]

### No more code in the HTML: the CSP really protects
- **The 1,011 handlers written in the HTML** (`onclick`, `onchange`, `oninput`,
  `onkeydown`, `onmouseover`/`onmouseout`, `ontoggle`), in the pages and in the
  HTML built by JavaScript, are replaced by data attributes:
  `data-click="showPage('gym')"`, `data-change`, `data-input`, `data-keydown`,
  `data-toggle`, plus `data-entree` (Enter key), `data-fond` (click on a
  dialog's backdrop) and `data-survol` (style while hovered). The browser never
  runs them: a single listener (`src/main/00a-actions.js`) reads them, only calls
  the 460 functions on the site's list of actions (`tools/actions.js`), and only
  accepts simple values as arguments. Clicks bubble up the elements as before.
- **CSP**: `script-src` no longer has `'unsafe-inline'`. The file's six script
  blocks are named there by their SHA-256 hash, recomputed on every build. A
  script slipped into the page by a username, a file or a message would not
  run, even if an escape were forgotten. Compute threads (AI, Lab, compute
  network) are still allowed.
- Nothing changes for the player. Checked in Chromium with the new CSP: all 36
  pages free of inline handlers and CSP violations, and a walkthrough (menu,
  Brain Gym, a game against the AI that plays, Analysis, settings, hover,
  dialogs, the Lab and its compute thread).
- Tests: no inline handler left in the sources, exact hashes, list of actions
  up to date, an interpreter that rejects anything that is not a simple value.
  `CONTRIBUTING` and `SECURITY` explain the rule.

## [v3.21]

### No more Google Fonts, phone and accessibility
- **Self-hosted fonts**: Playfair Display, DM Sans and DM Mono are embedded in
  the file (`fonts/`, SIL OFL 1.1 licence, `tools/polices.js`), as are the
  Ecosystem page's fonts. Before, every visit called Google Fonts, which received
  each visitor's IP address, contrary to the privacy policy; and offline, the
  site fell back to substitute fonts. The site no longer calls any other site on
  opening (checked in a browser), and the CSP no longer allows Google.
- **Privacy policy**: the exact list of other sites that two features can call
  (Excel import, live game on PlayStrategy), and the fact that the site computes
  no device fingerprint.
- **Phone**: the Analysis and Editor boards ran half off the screen (540 and
  500 px on 390); they now shrink. The Photo page kept its 520 px column next to
  the text: a rule written further down overrode the phone one. Same margin fix
  on the home page. All 36 pages fit a 390 px screen.
- **Accessibility**: 25 fields, 5 switches and 1 image had their label on
  screen but not for screen readers; footer buttons and links taller for
  fingers (at least 24 px).

## [v3.20]

### Brain Gym: the exercise on its own view, started with "Start"
- "Begin" opens the exercise **instead of the list**, on its own view (before:
  a panel on the right, or below the list on phones), with its title, area,
  instructions and level choice.
- The exercise only starts **when you click ▶ Start**: the position to memorize,
  the timer and the flashes no longer run while you read the instructions or
  pick a level. Changing level brings the Start button back; Replay starts at
  once.
- "← All exercises" goes back to the list; so does the browser or phone Back
  button (address `#gym-exercice`). Leaving the page stops the exercise.
- Brain Duel keeps its shared 3-second countdown: its rounds start without a
  button, on the same view, and its banner stays visible during the duel.

## [v3.19]

### Server bot protection, with no third-party service
- **Proof of work** (Abalassembly's "captcha"): the server hands out a signed
  challenge, the device searches for an answer with SHA-256 — about 0.3 s on a
  computer, a second on a phone, nothing to click. No script from another site,
  no cookie: the computation lives in the game file, which still works offline.
  Required at signup, and at login only after three wrong passwords for that
  account: a normal player never sees it. The Lab login (compute network) uses
  it too.
- Server side (`abalassembly-api`): dedicated limits for login (10 per minute)
  and signup (5 per hour), IPv6 counted per /64 block, an account locked for 15
  minutes after ten wrong passwords (open sessions keep working), the same
  response time for an unknown email.
- As long as the server is not online, nothing leaves the device (tested).
- Privacy policy: one sentence about this protection.
- **Wiki up to date, and kept so**: it is now copied from `docs-fr/` on every
  documentation change (`tools/wiki.js`, run by CI). It was months behind; it
  gains sixteen pages (Distributed computing, AI Observatory, Analysis…). Pages
  written directly in the wiki stay.

## [v3.18]

### Compute network: a scheduler, pluggable executors
- **Reproducible Lab games.** At fixed depth, a game can now be redone move
  for move, in any worker and on any device:
  - the engine's hash keys come from a fixed seed (before, `Math.random`,
    different keys in every worker);
  - the board is put back in cell order before each search. Before, the order
    of the marbles in memory, shuffled by earlier searches, changed the order
    of the generated moves, and so the choice between two moves with the same
    score: a move recomputed on its own differed from the move played (found
    by recomputing).
  Checked on 116 plies recomputed one by one, up to depth 3. Playing strength
  doesn't change.
- **Checking a game handed in**: the worker can replay an imposed game and
  search the requested plies itself. It flags a move different from its own,
  an illegal move, an opening that doesn't come from the seed, an unfinished
  game or moves played after the end.
- **The Lab's 🌐 Compute network tab**:
  - sign in to the compute server, choose how many cores to lend, plug in or
    unplug;
  - for the administrator: the switches (an executor family, one executor)
    and campaign creation (two weight sets, a depth, pairs).
  As long as the server isn't online, the tab says so and **nothing leaves**
  the device.
- The server (`abalassembly-api`, `/ordo`) holds the mission queue and the
  leases, picks the executor by its measured speed, and checks every game. A
  Node executor plugs in a PC from the command line.
- [Distributed computing](docs-en/Calcul-distribue.en.md) page rewritten:
  what changed since the study that ruled it out, and what stays excluded.

## [v3.17]

### AI Observatory — the search tree, drawn
Based on mockups sent by ocj94:
- **A real tree**, at the top of the Search tab and in simple view in the
  Overview: the position, its best first moves as scored boxes, and under
  each one the chain of the line the AI expects (the black or white dot says
  who plays). It replaces the "Tree of principal lines" list; the 10 lines are
  still listed at Developer level.
- **It fills up during the search.** Moves are ranked by the last completed
  depth. A dot says where each one stands at the depth being searched: being
  searched (yellow), scored (blue, with its new score), not scored yet (grey,
  it keeps its previous score). "p4" says which depth the score shown comes
  from.
- **Simple view** (3 moves, 2 levels) or **full view** (5 moves, the whole
  line), as chosen and remembered. Tapping a move selects it; after the move,
  tapping a box of the line shows the board at that step.
- **What is not there, because it would be invented**: several scored replies
  under a move (the engine only keeps the one it expects) and a "pruned" box
  (no first move is pruned).
- For the live line, the engine's "depth completed" message now carries the
  expected line of its 10 best moves. It was already computed at that point:
  a test checks that the engine plays the same move, with the same positions
  searched.

## [v3.16]

### Security — verified libraries, isolated SheetJS, verifiable versions
Follow-up to the security review (NIST SSDF framework):
- **CDN libraries checked byte for byte.** Three.js (the 3D view) and SheetJS
  (the spreadsheet reader) only run after their SHA-384 fingerprint is compared
  with the official npm package's. A different file is refused, and a message
  says so. cdnjs is removed from the sources, as it serves its own copy. The
  local copy of Three.js is identical to the npm package.
- **SheetJS 0.18.5 isolated.** Two known flaws with crafted files
  (CVE-2023-30533, prototype pollution; CVE-2024-22363, runaway regular
  expression). The fixed versions are no longer on npm. Spreadsheets are
  therefore read in a disposable worker that only returns rows of text and is
  stopped after 20 s. No SheetJS code runs in the page. Checked in a real
  browser: a good file is read, and a tampered library file is refused
  without running.
- **Tighter content security policy.** CDNs can no longer serve scripts
  (`script-src 'self' 'unsafe-inline' blob:`). They are only read
  (`connect-src`), and only verified content runs. The Architecture page
  says so.
- **Verifiable versions.** Each new release attaches `index.html`, the copy of
  Three.js and their SHA-256 fingerprints (`SHA256SUMS`). SECURITY.md explains
  how to check.

## [v3.15]

### Changed — the AI Observatory in the right-hand column
Requested by the author: "the whole AI Observatory in the right sidebar and
not in a window". The Observatory is now a tab of the game's right-hand
column, **"🔭 AI Observatory"**, next to Game, List, Comments, Chat, Analysis
and Bots (the button in the Game tab leads there too).
- On a computer, it sits next to the board; the column goes from 320 to
  420 px while it is open, on screens of at least 1,700 px (below that, the
  board would not have room).
- On a phone, it is under the board, like the other tabs: no more drawer over
  the bottom of the screen.
- Switching tabs closes it; ✕ goes back to the Game tab; the site remembers
  the open tab. The window buttons (— shrink, ⤢ full screen) are gone.

### Fixed — the board went under the columns
- From 901 to about 1,500 px wide, the board kept 640 px even when the centre
  column was narrower: it went under both columns (measured at 1,280 px: 90 px
  hidden on each side, full-screen button included). It now shrinks to the
  column's width.
- On a phone, a line that does not wrap (a line of measures, a table) could
  widen the whole page beyond the screen (measured: 419 px on a 390 px
  screen). The column no longer exceeds the screen; a table too wide scrolls
  inside the Observatory.

## [v3.14]

### Changed — "AI is thinking…" in the player's bar
Requested by the author, with screenshots: on a phone, the floating banner
"AI is thinking… / Play now / depth 5/8 · 1.1 M positions…" hid the bottom of
the board. It now shows **in the bar of the player the AI plays** (Player 2,
at the top, usually), under its name:
- while searching: "AI is thinking…", the **⚡ Play now** button and the line
  of measures, on one line, best move first;
- at rest: "The AI is waiting for your move" and its last search (move, score,
  depth, time).

The area stays there for the whole game against the AI: the board no longer
moves by a single pixel between searching and rest (checked on phone and
computer). It disappears at the end of the game. The floating banner is only
used when the bar is not on screen during a search. "Play now" only acts
during a search.

### Fixed
The 1D / 2D / 3D and full-screen buttons were placed at 11 % of the height of
the block, bars included: the taller bar made them fall on it. They now
follow the top of the board.

## [v3.13]

### Added — the Observatory and the Lab share their data
- **Real search times of the levels** (Lab, "Levels" tab, under the bench): a
  checkbox records, for each move the AI plays against you, the depth
  completed by all its threads, the time used and the time allowed (level 2
  and up, searched moves only; at most 1,500 moves, nothing leaves the
  browser). The table gives, per level, the depth really completed, the share
  of moves reaching the planned depth, the median time, the overruns, and the
  time it would take to complete the planned depth in 8 moves out of 10
  (estimated with the growth measured on the device, "extrapolated" when a
  depth was never completed there). The bench measured the levels on a single
  thread; this measures the real game. Nothing is changed in the levels.
- **Measured winning chance** (Observatory, Overview and Evaluation): an
  observed frequency, not a model. On 8,000 positions from real games of the
  corpus whose winner is known, scored with the observed move's weights and
  sorted by score into slices of equal size: how often the side to move won,
  with its margin. One click to compute (about a second on a computer), kept
  in the browser. It is also in the report. This is the measured version of
  the mock-ups' "confidence".

### Fixed — the scale of the Texel method
The search for the scale s (the slope of the score → winning chance curve)
started on a plateau of the error and stopped there: s = 0.0061 instead of
about 0.0004, a curve fifteen times too steep (error 0.222 against 0.188 on
3,000 positions). It now searches a grid first. This fixes the Lab's Texel
tool. **The game's Texel weights (levels 4 and up) were tuned with the old
scale** (`tools/texel-poids.js`): they do not change in this version.

First tried for the winning chance: that curve, even with the right scale,
fits real games poorly (one marble ahead predicted at 68 %, won 95 % of the
time). Hence the measured slices.

## [v3.12]

### Added — AI Observatory: heat map, preview on hover, real pause
Three ideas taken from the mock-ups sent by the author ("hybrid Observatory"
and "board of choices"), without touching the engine:
- **Heat map** (Search tab): the cells where the 10 best moves bring a marble,
  in orange; each cell takes the best score of the moves that lead there, full
  colour for the best one, paler down to the 10th. A tooltip gives the move and
  its score. 🔥 link to hide it. A fixed scale in points said nothing: in the
  opening, the first 10 moves are often within 50 points.
- **Preview on hover**: with a mouse, hovering a move in the list or the tree
  shows the position right after it, moved marbles ringed in gold (site rules,
  no search). The legend and the note keep the same height, so the list does
  not move under the mouse.
- **Real pause**: while reviewing an earlier move, the AI's next search no
  longer brings you back to live; the pulsing dot of the strip does.

Left out of the mock-ups, because the engine does not compute it: the
"confidence" percentage, reasons in sentences ("opens the F file") and the
"if the opponent had played…" scenario.

## [v3.11]

### Fixed — the AI's memory mixed up the two sides
Found while measuring the spacing of the levels: from level 4 up, the higher
level no longer beat the one below (4 → 5: 0 Elo, 5 → 6: −99, 6 → 7: −221,
over 9 game pairs per step).

The transposition table, where the AI stores positions already searched,
recognised a position by its marbles only, without the side to move. Yet the
same layout comes back with the other side to move, for instance when a marble
makes in two moves the trip another line makes in one. The AI then read back a
score computed for its opponent. Measured without time limit, against the same
engine without a table (whose scores are exact):
- three Belgian Daisy starts, depth 3: **118 move scores out of 203 wrong**, by
  up to 1,957 points (almost 2 marbles);
- a small position, depth 4: 40 scores out of 43 wrong, and **a different
  move chosen** than the right one.

The key now includes the side to move (search thread, main thread, and both
readers of the expected line): no wrong score left, and the search is a little
faster. The deeper the AI searches, the more it gains. The scores shown by the
AI Observatory and the AI reflection benefit too. Test added: the scores of
all root moves equal those of the search without a table.

## [v3.10]

### Added — illustrated analysis documentation
The author asked for explanatory pictures in the wiki for the "analysis"
parts. Screenshots of the **real site**, taken during real games against the
AI (folder `docs-img/`), in the repository pages (`docs-fr/`, `docs-en/`) and
in the GitHub wiki:
- **AI Observatory** (new page): the live board, every tab, the "Why not …?"
  card, two lines side by side, the shrunk panel, the phone;
- **AI reflection** (page added to the repository, picture added to the wiki):
  the table after the move, with the expected line on the small board; a note
  says that since v2.75 the Texel weights also give a value to some of KAAH's
  criteria;
- **Analysing a game** (new page): "After the game", "Position analysis", the
  "Analyze the game" report (accuracy, categories, moves to review) and the
  Analysis page. It also explains why the Analysis page curve and the report
  classify moves differently: they do not measure the same thing.

### Fixed
- **Lab, "Levels" bench: it could not finish beyond level 5.** Its watchdog
  treated any game longer than 2 minutes as stuck, counting 0.4 s per move
  instead of the levels' real times (up to 5 s at level 7): games between high
  levels were killed and restarted forever. The delay now counts both sides'
  time per move (test added).
- Observatory: when several of the 3 best moves start from the same marble,
  their rank badges hid one another; the next one now slides along its arrow.
- "After the game" and its button were written without French accents.
- Observatory on a phone: the "AI is thinking…" banner hid the bottom of the
  drawer (mini board, strip); it now sits just above it.

## [v3.09]

### Added — the AI Observatory, from the "HUD", "timeline" and "score by depth" mock-ups
- **Panel shrinks to one line** (— button): depth, positions, time and best
  move while searching, or the last move played. The game board stays clear,
  with its arrows and marbles at risk. Clicking the line (or ▢) opens the panel
  again; the choice is remembered.
- **Decision strip** at the bottom of the panel, on every tab: one dot per AI
  move (green, red when the score is negative, ringed orange after a drop of
  200 points or more, hollow without search), a dot that pulses while
  searching, ◀ ▶ to step from move to move.
- **Best move score, depth by depth** (Overview), orange dot when the best move
  changes.

### Changed
- The panel header fits on one line again (shorter labels).

### Left out
Part of the mock-ups described chess (8×8 board, pawns, king, f-file): none of
it applies. Still no "confidence" percentage, "robustness tested over 100
games" or "if the opponent had played…" scenario: it would be invented.

## [v3.08]

### Added — the AI Observatory, from the "log" and "deliberation" mock-ups
- **Search log** (Overview, Analyst level and up): one line per depth completed
  by every thread — time, best move and its score, that depth's positions and
  cutoffs, and "best changes" when it does; then the move played, with "time
  ran out during depth N" when the timer cut in. Built from the engine's
  messages: not a trace of every position, and the panel says so.
- **A move's score, depth after depth** ("Why not …?" and Decision tab): its
  score and rank at each completed depth. When a move led earlier then fell
  back, the card says so ("searching further, the engine found a better reply
  for the opponent"); for the chosen move, how many depths it stayed ahead.
- **Copy the report** (History tab), besides downloading it; the report gives
  the best move at each depth.

### Left out, because it would be invented or wrong for this engine
"Live moves 44 → 7" and "40 other moves pruned" (every first move is fully
scored), a "confidence gauge" in percent (we show the gap with the 2nd and the
stability, not a composite number), a 5-axis radar (criteria do not share a
scale), an accordion tree with β cutoffs (the engine does not keep the tree).

## [v3.07]

### Added — the AI Observatory, from the "board + engine choices" mock-up
- **Arrows over the whole moving group**: inline, from the last marble to the
  cell where the first one lands; broadside, from the middle of the group to
  where it lands. **Numbered like the list** (1, 2, 3 in their arrow's colour),
  on the mini boards and on the game board.
- **Aba-Pro coordinates** on the mini boards (letters a to i, numbers 1 to 9),
  to read move notation.
- **"Why this move? / Why not that one?"** for any move picked in the list: its
  rank and score, its gap with the chosen move (in points and in marbles), the
  opponent ejection seen by the search, what the rules show one move ahead, and
  the criteria that differ at the end of both expected lines when they are kept.
- Arrows draw their own heads (no SVG marker, poorly supported by some
  browsers).

### Left out of the mock-up, because it is wrong for this engine
"Pruned early by α-β" for a first move: every first move is fully scored, with
no pruning at the root; the panel says so. And a 3-against-3 push does not
exist in the rules.

## [v3.06]

### Added — the AI Observatory, from the author's mock-ups
- **The game board live**: while searching, the 3 best moves of the moment as
  arrows (green, orange, grey), the best one with its marbles circled; marbles
  in danger (on the edge, one ally or fewer) circled red, isolated ones orange,
  for both sides. Set in the panel ("Show: arrows, threats"), only with the
  panel open and against the AI.
- **A detailed "AI is thinking…" banner**: depth, positions, time and the
  provisional best move, even with the panel closed. Switched off in the panel
  ("banner").
- **Richer Decision tab**: for the chosen move and its alternatives, the move
  type (inline, broadside, push 3 vs 2, ejection), the ejections the AI sets
  up, those the opponent can play right away, each side's marbles in danger —
  looked at one move ahead with the game rules, without search, and labelled
  as such. **Two lines side by side**, stepped together.
- **Downloadable report** (⬇ button and History tab): a readable file (.txt)
  and, at Developer level, the data (.json). Made in the browser, nothing is
  sent.
- **Full-screen mode** (⤢): all five tabs at once, as a dashboard.
- "⚡ Play now" button in the Overview while searching.
- On very wide screens (1800 px and up) the panel takes its own room on the
  right instead of covering the game.

### Left out, because it would be invented
"Memory used" (not reliably measurable inside a worker), "confidence" or
"performance" ratings, a full node-by-node tree (the engine does not keep it:
rebuilding it would mean searching again).

### Changed
- Detail levels move under the tabs with the display settings: the panel
  header fits on one line.

## [v3.05]

### Fixed after release
- The Observatory tabs left the panel and stuck to the top of the window (the
  site menu style applied to them). They now stay inside the panel.

### Added — the AI Observatory
The author's idea: see what the AI computes during the game. An optional
panel ("🔭 AI Observatory" button under the board), on the right on desktop
and at the bottom on phones, with five tabs and three levels of detail
(Spectator, Analyst, Developer).
- **Overview**: depth reached, positions searched, time against the time
  allowed, speed (live curve), alpha-beta cutoffs, transposition-table hits,
  best move depth after depth (a change of move is flagged), pruning by depth,
  thread-by-thread detail.
- **Search**: first moves as they get scored (score, gap to the best, effort,
  ⚠ if the opponent can eject right after), arrows on a board, the selected
  move drawn on the game board during the search, expected line step by step,
  tree of principal lines.
- **Evaluation**: what makes up the position score (the engine's criteria and
  weights), the effect of a selected move, marble map (in danger, isolated,
  fortress: the evaluation's own definitions).
- **Decision**: the chosen move against its two best alternatives, the
  criteria that make the gap, "what if the AI had played…?" (line of the
  rejected move).
- **History**: every AI decision of the game, its score curve, drops flagged,
  review of a move across all tabs, and "re-run this search deeper" (two more
  plies, 8 s at most, in a separate thread).
- A move played without a search (book, endgame table, fingerprint, level 1)
  is shown as such.

### Engine — measures during the search, without changing a choice
The threads send, at most every 150 ms, the depth, positions, cutoffs and the
first moves already scored; only while the panel is open (`observe: 150`). A
cutoff counter is added (`_cuts`, also in `_metrics.cuts` and
`depthInfo[d].cuts`). A test checks that the engine searches exactly the same
positions with the same result with and without measures, and that the first
moves sent are the engine's. No server is contacted: everything stays in the
browser.

### What the Observatory does not claim
- The engine is **not a PVS**: alpha-beta with iterative deepening,
  transposition table, killer moves and quiescence; every first move is
  searched with a full window, so their scores are exact. A cutoff does not
  mean a move is bad.
- The full tree is not kept (thousands of positions): the tree of principal
  lines of the 10 best first moves is shown.
- Scores are in internal points (one marble ahead = 1000, an ejection 2000),
  not a win probability.
- Criterion gaps between two moves are rebuilt after the search from the end
  of their expected line, and the screen says so.

## [v3.04]

### Added — Speed run and In the centre, 49 starts
The author's request: small-group starts "that make quick ejections
easier", others "that favour the centre position", and some that "reduce
Black's 53% lead". Generated by the LLM Claude Opus 5.5 Extra, measured by
the engine; provisional names.
- **⚡ Speed run** (24): 20 starts, 4 to 6 small groups a side, many
  marbles on the edge and touching the opponent, with no ejection possible
  on the first move. When the engine plays itself, the first marble goes
  off on average between ply 6.3 and 16.5, against 29.2 for the Belgian
  Daisy. First-move advantage +34 to +54.
- **🎯 In the centre** (25): 20 starts, 4 or 5 small groups packed around
  the centre (2.21 to 2.57 cells on average, against 3.29 for the
  Standard), touching the opponent. First-move advantage +26 to +46.
- **9 rebalanced versions** ("· rééquilibré"), kept with their start: one
  White move already played brings the balance to between −5 and +6,
  against +13 to +26 without it (Standard +19).
- Two more categories in the setup menu and the gallery ("⚡ Speed run",
  "🎯 In the centre"); 189 starting positions in all, 129 of them
  generated by Claude.
- Tests: the 49 (half-turn, groups, edge, contacts, distance to the
  centre, no ejection on the first move, legal head-start move and what it
  allows, novelty), two measures redone by the engine; wiki, README.

## [v3.03]

### Changed — three categories, and who generated them
The author's request: "we keep all the variants, but group them by category
on the site" and, instead of "made by Abalassembly", "generated by the LLM
Claude Opus 5.5 Extra".
- The 80 new starts (v3.01-v3.02) are sorted into three categories:
  **Compact shapes** (20), **Small groups** (40, series 2 and 3 together),
  **White gets a head start** (20). The setup menu has one group per
  category; the Variants gallery has one button per category, and "🧪
  Generated by Claude" for all 80.
- The cards, the menu, the Variants page card and the Architecture page say
  "generated by the LLM Claude Opus 5.5 Extra", measured by Abalassembly's
  engine.
- The names don't change yet: they will be reviewed.
- Tests: the three categories (cards, menu, buttons) and the credit.

## [v3.02]

### Added — White gets a head start
The author's request: variants where White can reach the centre or eject
first, to reduce the first player's advantage.
- **20 more starts**: a known start (the Standard, the Belgian, German,
  Dutch and Swiss Daisies, or one of the invented starts), and White begins
  with one move already played, marbles moved towards the centre or a White
  push set up. Black still moves first and can't push anything on the first
  move. One group in the setup menu; in the gallery, under "🧪 Invented".
- **A measure that favours neither side**, since the sides are no longer
  alike: the average of the engine's scores at 2 and at 3 half-moves. 0 is
  balance; Standard +19, Belgian Daisy +16, German Daisy +25.
- Every head start of the five classic layouts was measured. With the right
  one, the German Daisy goes to +3, the Belgian Daisy to −4, the Standard to
  +7; 14 of the 20 starts are between −5 and +5.
- The tests check that each start is its base plus one legal White move,
  the stated one, that Black can't push on the first move, what the card
  says (towards the centre, push or ejection set up), and redo one engine
  measurement.

## [v3.01]

### Added — 60 starting positions invented by Abalassembly
The author's request: "yes, add them" (the 60 invented and measured shapes,
with their names).
- **60 new starting positions**, playable from the setup menu (three
  "Départs inventés par Abalassembly" groups) and the Variants gallery,
  where the "🧪 Invented" button shows them all. Each has its card: its
  shape, its groups of marbles, and the first-move advantage measured by
  the engine.
- The selection rules: 14 marbles per side; White is the exact half-turn of
  Black; the two sides don't touch; no lone marble; none is an
  already-known position, even rotated or mirrored.
- **Series 1, compact shapes** (La Ruche… Le Pavé): first-move advantage
  +12 to +38. **Series 2, small groups** mixed with the opponent's
  (L'Archipel… La Volée): +24 to +48. **Series 3, small groups continued**
  (La Patrouille… L'Envol), 7 of them symmetric: +28 to +50. For
  comparison: Standard +38, Belgian Daisy +32, German Daisy +50.
- A card on the Variants page and a wiki section
  ([Variants](docs-en/Variantes.en.md)) explain the measure and what the
  search showed: the more scattered a side, the more the first move is
  worth, unless its small groups are mixed with the opponent's. These are
  engine measurements: no game has been played from these positions yet.
- The tests check every card: fairness, no contact, the stated groups,
  novelty (KAAH's posRef), and redo one engine measurement.

## [v3.00]

### Added — Abalone's big numbers
Requested by the author: "put it in Variants, and the huge numbers and the
amount of memory in the Endgame tables part".
- **Variants**: how many starting positions can exist with 28 marbles and
  61 holes. 7.7 × 10²⁴ in all; about 6.4 × 10²³ truly different (12 board
  symmetries); 2,382,605,107,200 fair starts, like the Standard or the
  Belgian Daisy, of which 198,550,991,616 truly different. The test redoes
  the computation.
- **Endgame tables**: the endings one marble from the end in normal Abalone,
  from 14 against 9 to 9 against 9. 7.8 × 10²¹ positions, about 2 zettabytes.
  The comparison with chess 7-piece tables. The memory available today
  (disks worldwide, El Capitan). In how many years they could be computed,
  with the caveats.

### Fixed — the Endgame tables page
- It only covered 2 against 2 and 3 against 2: 4 against 2 (solved in v2.49)
  and 3 against 3 (computed) are there, and the lookup says it covers 4
  against 2.
- The "Going further" table gave the old sizes, shifted by one row (3 against
  3 "~185 M", 4 against 3 "~30 G"); it now gives those of
  `tablebase/RESULTS.md`, with 5 against 2.
- "Abalone does not need endgame tables" no longer held since 4 against 2:
  the text says what each table taught.

## [v2.99]

### Fixed — privacy
- FightClub's card, in the Hall of Fame and among the links, showed a name
  presented as his. It is published nowhere else: the site now shows only
  his username, as for every player.
- The repository history was rewritten: the author's real name, that name
  and the phone number an old version displayed are gone from it, in every
  past version of the files and every commit message. A test checks they
  come back in no file.

## [v2.98]

### Added — Saab's notation: the KAAH and KAAWA position code
Requested by the author, after Saab's explanation: "it is not a move
notation, it is the notation of the whole compressed position". The code
itself was already shown under the board; it becomes a real notation, read
as well as written.
- **KAAH's posRef**: the *Permutations* window highlights the posRef, the
  form under which KAAH files a position (the side with more marbles first,
  then the position whose marbles are closest to a1, a2, a3…), with its
  `code_permut_Ref_Orig`. The computation is KAAH's, compared with its own
  code on 2,885 positions: zero difference. The old "canonical form" (the
  smallest of the 12 codes) matched it in only 57% of positions.
- **The Permutations window**: the code can be edited there (paste any
  position), *Copy all* writes the same text as KAAH, and *Play this
  position* starts a game from there.
- **Playing from a code**: also in *Import* and in the position editor ("Or a
  position code"), whose *Copy the position code* now copies this code. The
  game code (`ABAL1`) then carries the starting position, `pos_` and the
  code, instead of the layout name: the history and *Game by code* replay it.
- **KAAH and KAAWA game files (.json)**: *Import* → *KAAH / KAAWA game
  file*, and *💾 KAAH file (.json)* in the game. Each move carries its
  position: that is what picks the move when reading, Saab's very idea.
  Checked both ways: 40 games written by Abalassembly read back identically
  by KAAH's loader, and two real KAAWA files read here up to the same final
  position.

### Fixed — the position editor
- *Play this position* swapped the marbles already ejected: Black's lost
  marbles became Black's score instead of White's.
- It also kept the previous game's move history. It now goes through the
  position code, like the rest.

## [v2.97]

### Added — Marc Ghigou's notations, and Michael Frank's principle
Requested by the author: "add Marc Ghigou's notation to the site, and
Michael Frank's".
- **Settings → Move notation → Historical notation**: one of the two
  systems of the French Abalone federation appears under each move of the
  history, besides Aba-Pro and Nacre.
  - **1990, called "Hemgé"** (*Jeux & Stratégie* no. 7, signed Barlerin
    "with the complicity of Marc Ghigou"): rows A to I, cells numbered from
    the West, `A1-B2`, `C3-D4, D5, D6`, `(e)`.
  - **1989, the 24 letters** (*Jeux & Stratégie* no. 1, credited to Marc
    Ghigou by the Abalone Online blog): letters on the edge, no W; an inner
    cell bears two letters (`BD`); `A-M`, `AC-SR`, and the rank of the
    ejected marble, `(eI)` in Roman for Black, `(e2)` for White.
- **A window** (button under the setting) draws both boards from the
  tables themselves, explains the rules, gives the current game in both
  systems, and tells Michael Frank's (MIT) principle: locating each cell by
  x and y, the idea Aba-Pro took up. Frank never finished a move notation:
  there is nothing of his to show move by move, and his exchanges are
  archived at MIT.
- **Checked** against the articles: the 1990 example game (10 plies), the
  1989 one (9) and the first 17 moves of a solution published in 1990
  replay with the real engine, and each published move is the only legal
  move written that way. Those games settled two points: there is no W (the
  game writes `AYX` and `Y-N`), and median cells follow the examples (`MO`,
  `MN`) rather than the text's sentence. On paper, the same 1989 broadside
  writing can point to two groups; never in the same position, where both
  moves cannot be legal together (checked). Aba-Pro remains the notation of
  exports and imports.
- The wiki: a "Notation systems" section in Resources (Ghigou, Frank, LMU,
  OKUN, Aba-Pro, Nacre), and the knowledge base.

## [v2.96]

### Changed — the Architecture page brought up to date
Requested by the author: "does the Architecture section match what exists
now?". No: it had been checked in v2.66.
- **How the AI picks its move**: in Auto or Balanced style, from level 4,
  the search uses the weights the Texel method learned from 15,036
  positions of real games (v2.75). As options: the KAAH style and the
  experimental NNUE engine.
- **Where the data comes from**: adds move quality (every game analysed
  offline by the engine), humans and programs, the 60 starting positions
  (37 of them from gym-abalone), the 40 games cited without their moves and
  the APGN files published in `games/`.
- The same additions in `docs-fr/Architecture.fr.md` and
  `docs-en/Architecture.en.md`, diagrams included. Two new figures
  (starting positions, cited games) are checked by the test.

### Fixed — PlayStrategy was blocked by the site itself
- The page promised to follow a PlayStrategy game live, see its tournaments
  and import one. But the site's security rule allowed no connection to any
  other site: checked in a browser, those features had been blocked since
  they were added. It now allows `https://playstrategy.org`, and that site
  only. The site still sends it nothing but a username or a link. One
  unknown remains, impossible to test from here: whether PlayStrategy
  accepts requests coming from another site. If not, the error message says
  so.

## [v2.95]

### Added — everything that exists around the game
Requested by the author: complete the pages with what we found (PDFs,
GitHub repositories, sites, apps, tournaments).
- **A "Resources" page in the project wiki** (French and English): where to
  play, servers that disappeared, competitions, programs, papers,
  encyclopedias, the community, open data. With the list of the 42 MiGs
  variant codes FightClub sent in 2019.
- **The Ecosystem page** gets two new actors, **PlayStrategy** (Abalone
  arrived there on 9 January 2025, mostly developed by Vincent Frochot) and
  **KAAH**, Saab's app, plus a **directory** under the board. The winners
  list is updated: eleven world titles for Vincent Frochot, from 2007 to
  2026, according to the English Wikipedia.
- **Starting positions carry their MiGs name** when known: Couronne, Croix,
  Forçage, Labyrinthe, Mosaïque, Pieuvre, Roue, Tranchée, Je suis un robot,
  Vraie marguerite, Domination vs Marguerite, Def or Atak, MQuorric1. The 23
  positions on the MiGs list say so on their card, with their code.
  Wikipedia confirms the Sibe's 15 marbles.
- **The documents library** adds *Abalearn* (Campos, Langlois) and dates
  Lemmens's thesis (18 June 2005).

### Fixed
- **abal.online did not reopen in November 2020**: its oldest known games
  date from 31 July 2020. Ecosystem page and wiki fixed.
- The site's knowledge base counted 10 world titles for Vincent Frochot; he
  has 11.

## [v2.94]

### Added — The Arrow, thanks to Wikipedia
The author found on Wikipedia the images of two positions v2.93 had left
out.
- **The Arrow**: the "Abalone arrow" image is identical, cell by cell, to
  gym-abalone's reading, its 13 white marbles included. Two sources that
  agree: 14 black against 13 white is the published position, not a
  misreading. It is added (60 starting positions): it is the only layout
  with unequal sides, and its card says so.
- **Snakes variation**: the image is our Snakes variant, which gym-abalone
  had lost a black marble from. Nothing to add, but it is a third
  confirmation of that position, after the AbalOnline corpus and the blog's
  image. Its card mentions it.
- Still to check: food-mill and windmill.

## [v2.93]

### Added — 36 starting positions, from 23 to 59
Requested by the author ("Add what's possible"). Source: the open-source
project gym-abalone (Nicolas Larue, MIT licence), which automatically read
60 starting positions from the Abalone Online blog's images.
- **Reliability measured before adding anything**: 20 of the 23 positions
  already here are identical cell by cell, colours included, and Corners
  and Duel are identical to the starting positions of real AbalOnline
  games. One known error: its "snakes-variation" lost a marble.
- **36 kept**, each with its card in the Variants gallery and its entry in
  the setup menu ("Positions du blog Abalone Online" group): Aliennage, April Fish, Boutonnière, Damier, Corners, Cross, Cœurs croisés, Crown, Def or Attack, Domination vs Daisy, Duel, Forcing, Fracture, French King Cake, Horseshoes, Infiltralien, Infiltration, Intimidation, Marguerite irlandaise, I'm a Robot, Labyrinth, Mosaic, Mquorric, Neko, Oath, Octopus, Scottish Daisy, Sibe, Slaloms, Snowflake, Araignée, Tinsels, Trench, True Daisy, Wheel, Xmas Star.
- **The cards only state what is checked**: number of marbles, computed
  symmetries and, for Corners (32 games) and Duel (21), the AbalOnline
  corpus results. The other 34 have a single source, and their card says
  so. Corners has 13 marbles per side and Sibe 15: these are features of
  those positions, not errors (for Corners, confirmed by the AbalOnline
  games).
- **Left out, to be checked against the blog's images**: snakes-variation
  (13 marbles against 14), the-arrow (14 against 13), food-mill and
  windmill (symmetric but for one marble, the sign of a misread cell).
- **The MiGs games kept as a trace get their layout back**: Irish Daisy
  (no. 427), Cœurs croisés (614), Damier (2218), Def or Attack (10537),
  Araignée (21470), Aliennage (29333) and Boutonnière (29713) are now
  playable. If their moves are found, those games can be replayed.
- gym-abalone's MIT licence is reproduced with the data.

### Removed
- **The `undefined/` folder**, added by mistake in v2.69: screenshots and a
  test sync file, written by a script whose path was undefined. No personal
  data.

## [v2.92]

### Added — the two oldest MiGs games
- **No. 159** (15 October 2006), the first game kept by MiGs, and
  **no. 357** (29 October 2006), CH4 against floopy, the first complete
  game (ended 6-4 in 73 moves). They come from the Abalone Online blog's page
  presenting the MiGs history. The library's 📜 section now keeps 40.
- Its introduction now says MiGs did not keep every game before February
  2008.

## [v2.91]

### Added — humans and programs
Requested by the author ("Go"). On MiGs, 1,431 of the 2,589 games have an AI
on one side; in PlayStrategy's Yearly tournament, 73 of the 93.
- **Game statistics, new "Players" filter**: all, human against human
  (2,735 games) or with a program (1,512). Every 🔎 card follows. Between
  humans, Black wins 53.1% of games (out of 2,222 with a known winner).
- **My statistics, "Real players"**: only the sides played by humans are
  counted, over all games. Before, MLA, which plays more than half of the MiGs
  games, weighed in as a player. The "Winners" column also keeps human
  winners only.
- **The library** marks programs with 🤖.
- **How they are recognised**: by their exact name — "MLA (IA) - …",
  "IA de lolo", "π #0ABA10" (to be confirmed), the AIs of the reference
  games — and, on PlayStrategy, by the export's BOT mark (the PST-Greedy-Tom
  bot). AbalOnline's program accounts are not known: its games count as
  human.

### Added — the 93 Yearly games in APGN
- **`games/playstrategy-yearly-2026.apgn`**: the games of the
  18 September 2026 tournament, published with Vincent's consent. Aba-Pro
  notation (PlayStrategy has its own notation, which is not Nacre), 93 out
  of 93 replay. The ending is read from the replay: of the 91 games
  PlayStrategy calls "Normal", 5 did not go to 6 marbles.
- **New APGN tags `BlackType` / `WhiteType`** `"program"`, as in PGN, for a
  program's side. The MiGs file now carries them too (1,454 sides).

### Fixed
- **`tools/to-apgn.js` no longer replayed any game** since the engine
  started counting pushed-off marbles differently. It is repaired, and a
  test now checks that the files in `games/` are exactly what it produces.

## [v2.90]

### Added — a 38th MiGs game cited by the blog
- **No. 21470, in Araignée** (24 February 2014), found in the Abalone
  Online blog's variants library. Its date does fall between those of the
  neighbouring games already kept (no. 21001 of 1 December 2013 and
  no. 21764 of 26 March 2014).

## [v2.89]

### Added — 12 more MiGs games cited by the blog
Further searches of the Abalone Online blog (its variants library, its
articles, its Records section) found 12 more games. The library's 📜
section now keeps 37 as a trace.
- **The oldest on the site**: no. 427 (Irish Daisy, 7 November 2006) and
  no. 614 (Cœurs croisés, December 2006).
- **Layouts we had no MiGs game for**: Damier, Def or Attack, Alliances,
  Aliennage, Boutonnière, Snakes, Alitration, Face à face.
- **Dates checked against our own games**: MiGs numbers follow time, and
  each number does fall on the stated day between our neighbouring games
  (no. 33456 between two games of 17 January 2017, for example). When the
  blog only gives the year, the month comes from those neighbours. A test
  checks it for every game.
- **What remains**: for 3 of them (nos. 4916, 18416 and 33456) the blog
  publishes the moves. They are marked "moves published on the blog, not
  yet added": getting that text is enough to check them with the engine
  and make them replayable. The others say "moves not found" rather than
  "lost", since the blog's variants library sometimes offers them as PDFs.
- The search also finds the layout's name ("face à face").

## [v2.88]

### Changed — the author signs ocj94, everywhere
Requested by the author: on the site, his player name is ocj94, and it is
the only name that should appear.
- **The Hall of Fame** shows ocj94, as does the demo account on the Compare
  page.
- **The Ecosystem page**, the citation file (`CITATION.cff`), the copyright
  notice, this changelog, the documentation and the code comments: same.
- A test now checks that the author's real name appears in no file of the
  repository.

## [v2.87]

### Added — the MiGs games cited by the blog, kept as a trace
Requested by the author: "Even if we don't have the moves, mark the games:
the numbers, the usernames and the dates, at least that will leave a
trace." The MiGs server closed in 2017 along with its game database; we
hold 2,589 of at least 39,517. The Abalone Online blog cited 25 of them
(its "Abalone bank" and its problems of the month).
- **In the library** (📚 Games), a collapsed section at the top: MiGs
  number, date, players (usernames only), layout and what cites it on the
  blog. 23 no longer have their moves: they are kept as they are, in case
  the database turns up one day.
- **2 are here with their moves** and open with one click: no. 26599
  (problem of the month "Restons simples !") and no. 33170 ("Il peut le
  faire !"). Checked: same players, same date, and the game does reach the
  problem's move (for no. 33170, at the 5-5 score the blog gives). A 📌 also marks them in the
  MiGs list.
- The section follows the search and the layout filter; it disappears when
  filtering by length (the lost games' length is unknown).
- The heading counts the 23 games "cited without their moves".

### Fixed
- **Search by number**: the field said "Search a player or a no.", but the
  MiGs list only searched players. It now searches the number too.
- **Library heading on phone**: the ✕ button went past the frame. The
  buttons move under the title, the count onto its own line.

## [v2.86]

### Added — the matrix of the 12 dimensions, the dimensions through the game, the point of no return
ocj94's request ("Go"): the three ideas that were not already on the site,
after auditing a new list proposed by another AI. The script it provided was
not usable: it was not wired to the engine, its cell neighbours were wrong,
and it would have counted almost every move as an ejection.
- **Every pair of dimensions**: under the 5 strongest links, the full
  correlation matrix, as a heat map.
- **The 12 dimensions through the game** 🔎: a small curve per dimension,
  ply by ply, for the side that will win and the one that will lose. Between
  plies 20 and 29, before marbles really start falling, the future winner
  already faces fewer threats (−0.35 standard deviation), has more push
  potential (+0.29) and fewer marbles on the edge (−0.25).
- **The point of no return** 🔎: the marble after which the future winner
  leads on the score to the end, never caught up again.
  - It comes at ply 51 as a median, 61 % into the game.
  - In 39 % of games it is the very first marble: 1-0, and the winner is
    never caught up again.
  - In 11 % it is the last one: 5-5, then 6-5.
  - 10 % of games are won without leading on the score at the end.
- Small charts (`grMultiples`) accept a second series on the same scale.
- **Tests**: 2 more (304).

## [v2.85]

### Added — My statistics: the "winners" column and single-marble moves, as on Board Game Arena
ocj94's request, after comparing his player profile on BGA.
- The **You against real players** table has a 3rd column, **The winners**:
  only the side that won, in the 3,163 corpus games with a known winner. For
  each row, you see where you stand between all players and those who win.
- Two more rows, BGA's: **single-marble moves** and **inline moves** (2 or
  3 marbles).
- In the corpus as on BGA, winners play fewer single-marble moves (21 %
  against 25 % overall) and push more (47 % against 39 %).
- Every row is a share of all moves played. BGA gives averages per game,
  which depend on how long the games are.
- **Tests**: 1 more (302).

## [v2.84]

### Added — critical positions
Item 7 of ocj94's request ("All of them"), after the six of v2.83.
- **A critical position**: the player to move cannot push a marble off, and
  **only one** of their moves leaves the opponent no possible ejection. It is
  checked move by move, with no evaluation. That is 2.1 % of the corpus's
  moves (8,957 positions).
- **Real players find that only move just 25 % of the time**: 18 % in the
  opening, 22 % in the middle game, 33 % in the end. The PlayStrategy
  tournament players find it 68 % of the time (over 162 positions), against
  22 % on MIGS and 28 % on AbalOnline.
- **A surprise, reported as it is**: the future winner finds that move less
  often (22 %) than the future loser (29 %). When the move is missed, the
  opponent really takes the marble on the next move in only 27 % of cases.
  So offering a marble is not always a mistake, and the card says so.
- **No way out**: in 7.7 % of positions, whatever the move, the opponent
  will be able to push one off.
- **Missed positions to replay**: the "See the position" button opens the
  game just before the move. Material for puzzles.
- **The gap between the best and the 2nd move was tried, then set aside.**
  With the one-ply evaluation, it is only large when a move pushes a marble
  off (a jump of nearly 2,000 points). It would have counted ejection
  chances, which are already on the page. The card explains it.
- The quality of moves was recomputed (`tools/qualite-coups.js`, 27 minutes
  on 2 cores). Accuracy (37.5 %) and offered marbles (10.1 per 100 moves) did
  not move: the six earlier counters are identical, game by game, over
  all 4,580 games.
- **Tests**: 2 more (301).

## [v2.83]

### Added — quiet stretches, leaving the corpus, positions already seen, lone marbles, contacts, what deteriorates before a lost marble
ocj94's request ("All of them"): the ideas kept after auditing two lists
proposed by another AI. They were partly on the site already, and their
figures were guesses. Here everything is counted on the real games.
- **The quiet stretches** 🔎: the longest stretch without a marble falling
  lasts a median 36 plies (26 after the first marble). Two marbles fall a
  median 6 plies apart. 14 % of games go at least 60 plies without a marble.
  The record (275 plies) can be replayed in one click.
- **When a game leaves the corpus** 🔎: like "leaving the book" in chess. In
  Belgian Daisy, a game no longer looks like any other at ply 9 (median): 38 %
  are still "in the corpus" at ply 10, 3 % at ply 20. The other layouts leave
  it around ply 4.
- **Positions already seen** 🔎: the exact position exists in another game in
  37 % of cases at ply 10, 3 % at ply 20, almost never at ply 30. At ply 10,
  31 % of these shared positions were reached through another order of moves
  (transpositions).
- **Lone marbles** 🔎 (no neighbour of their colour), followed from move to
  move:
  - a lone marble falls **5.3 times more** often than an accompanied one;
  - 38 % of the marbles lost were alone, while marbles are alone only 10 %
    of the time;
  - a marble left alone falls in 11 % of cases, finds a neighbour again in
    77 % (12 % stay alone to the end);
  - the loser leaves his marbles alone 12.7 % of the time, the winner 9.3 %.
- **Contacts and falling marbles**: a marble falls within 3 plies in 2 % of
  positions with 0 to 4 contacts, 11 % with 5 to 9, and 18 to 19 % beyond.
- **What deteriorates before a lost marble** 🔎: just before losing a marble,
  the side has clearly more marbles on the edge (+0.78 standard deviation)
  and more threats, less support and cohesion. The material deficit counts
  little (−0.16). Marbles on the edge are also what changes most over the
  three preceding moves. The card says it is a link, not a cause.
- The game events were recomputed (`tools/stats-parties.js`, 8 minutes). A
  game is now compared with all the others. The corpus-wide computations
  (`_sbPlaceDansCorpus`, `_sbTotauxCorpus`) are checked by tests on
  hand-built games.
- **Tests**: 5 more (299).

## [v2.82]

### Fixed — the intermittent test failure, found: a re-imported game could vanish on sync
The annotations added to the CI in v2.78 caught it the first time it
happened. When a game was deleted and then re-imported on a device **within
the same millisecond**, both marks carried the same date. On sync, the
deletion held by the other device could win, and the re-imported game
vanished. In real life this is almost impossible; on a fast test server it
happened now and then (v2.73, v2.76, v2.77, v2.81).
- A mark set on a device is now always more recent than the previous one
  for the same game.
- Between two devices, on equal dates, the game comes back: a tie never
  loses a game.
- A test freezes the clock to reproduce the case every time: it fails
  without the fix.
- **Tests**: 1 more (294).

## [v2.81]

### Added — the first-move advantage by layout, the game over the years, the first push of each kind, repeated positions, possible moves
ocj94's request ("I want everything"): all five proposals, on the Game
statistics page. They all follow the 🔎 filters.
- **The first-move advantage, layout by layout**, each with its margin of
  error. Black wins 53.7 % of all games, 55.6 % in Belgian Daisy and 55.1 %
  in Standard: there the advantage is shown (the whole margin is above
  50 %). Elsewhere nothing is shown: The Wall gives Black 44 %, but with an
  8-point margin. A layout played fewer than 100 times joins "Others".
- **The game over the years**: for each year, Black's winning share, the
  median length and the games ended at 6 marbles. Black wins 55 to 56 % on
  MIGS (2016-2017), 50 to 51 % on AbalOnline (2020-2021). The card warns
  that each year almost always comes from a single site: a gap first says
  these are not the same games.
- **The first push of each kind**: the first push comes at ply 6 (median),
  the first 3 against 2 at ply 11. The side that plays the first **3
  against 2 wins 62 %** of games (63 % when it is Black, 61 % when it is
  White). The first 2 against 1 says nothing (50 %). It is a link, not a
  cause, and the card says so.
- **Repeated positions**: 7.7 % of games see a position again exactly (same
  board, same side to move). The first repetition comes around ply 81; nearly 9
  times in 10, each side moves there and back. These games are longer
  (median 148 plies against 87). The comparison is cell by cell, not a
  hash.
- **How many possible moves**: 52 at the start in Belgian Daisy, 59 at ply
  10, then about 51 to the end. At ply 30, looking at every sequence of 4
  plies already means 8.5 million positions. The starting count is also
  given for each layout: from 33 (Corners, The clearing) to 102 (The Wall).
- The game events were recomputed (`tools/stats-parties.js`, 8 minutes):
  three more fields per game.
- **Charts**: in horizontal bars, every row now has the same track length.
  Before, a longer value shortened its row, and the zero of signed bars
  shifted. Box plots have their axis in the same grid.
- **Tests**: 5 more (293).

## [v2.80]

### Added — the corpus opening explorer, push types, game length by first move
Continuing ocj94's request ("4, 1, 2 and 3"): points 1, 2 and 3, on the
Game statistics page.
- **Pushes by type** (in "How real players play"):
  - 2 against 1: 46 % of pushes;
  - 3 against 1: 29 %;
  - 3 against 2: 24 %.

  They push a marble off 15 to 19 % of the time. And within a game, **the
  side that pushes 3 against 2 more often wins 80 %** of the games (3
  against 1: 70 %, 2 against 1: 59 %). Pushes that eject are not counted,
  since the fallen marble would already tell who wins. The card says it is
  a link, not a cause. The game events were recomputed
  (`tools/stats-parties.js`, 8 minutes).
- **The corpus opening explorer**, move by move, as in chess, over all the
  games of the chosen layout and with the page filters. For each line: the
  number of games, the share won by Black with its margin, and the median
  length. Under 20 games, the list of games, to replay.
  - A move is recognised by its marbles and direction, not by how it is
    written: MIGS and AbalOnline do not write moves the same way.
  - The custom layout is left out, since each of its games starts from a
    different board.
  - The Openings page keeps its explorer (2,126 tournament games) and links
    to this one.
- **Game length by first move**, as box plots: the box holds half of the
  games, the tick the median, the whisker 8 games in 10. In Belgian Daisy,
  the two most played first moves lead to games of the same length (medians
  93 and 90 plies); only rare moves stray from it, on too few games to
  conclude. New `grBoites` chart.
- **Tests**: 3 more (288).

## [v2.79]

### Added — your offered marbles and your lead conversion, against real players
ocj94's request, from two AI proposals ("4, 1, 2 and 3"): point 4 first.
- **My quality of play against real players**, a new card in My statistics,
  with two columns, "You" and "Real players":
  - your moves close to the best, with their margin of error;
  - your **offered marbles** per 100 moves, overall and by moment of the
    game (opening, middle, end).

  The measures are **exactly** those of the corpus (a test checks it game
  by game, for both colours). Real players offer 10.1 marbles per 100 moves,
  and 13.4 in the middlegame.
- **When you lead, when you trail**: your wins after leading by 1, 2 or 3
  marbles at some point in the game, and after trailing by as much. Among
  real players, the side that led by 2 marbles wins 80 % of the time, and
  the one that led by 3, 92 %. The 6th marble, which ends the game, does not
  count. Same rule on both sides, checked by a test.
- **My progress** shows your offered marbles game by game, with a grey line
  for real players. The decision profile also shows the offered-marbles
  row.
- The **CSV export** gets a `billes_offertes` column.
- **Tests**: 2 more (285).

## [v2.78]

### Added — the quality of real players' moves
Point 4 of the statistics audit chosen by ocj94. Each of the 418,046 moves
of the 4,247 games played from a starting position was analysed in advance
by the site's engine (31 minutes of computation, `tools/qualite-coups.js`).
- **Moves close to the best**: one ply ahead, every legal move is
  evaluated, and the move played counts if it is within 30 points of the
  best. It is **exactly** the accuracy shown in My statistics (a test checks
  it), so the two compare. My statistics now show, under your accuracy,
  that of real players: **37.5 %**.
- **Offered marbles**: after the move, the opponent can push a marble off
  when another move avoided it. A trade (the move played pushes one off
  itself) does not count. Result: **10.1 per 100 moves**. The check is
  exact, and 20 times faster than generating every opposing move; a test
  compares it with the generator on more than 2,000 positions.
- **What it shows**:
  - the future winner offers 8.3 marbles per 100 moves, the future loser
    11.6;
  - the middlegame is the riskiest moment (13.4);
  - the players of the PlayStrategy tournament, the strongest in the corpus,
    offer only 3.6, but do not have a better "accuracy" (34.7 %). One ply
    ahead, accuracy measures strength poorly, and the card says so.
- The card follows the page filters (source, layout, length, year). The
  data, 131 KB, is embedded in the page, which stays fully offline.

### Changed — the tests on GitHub
The same engine test sometimes fails on GitHub (v2.73, v2.76, v2.77), then
passes on a rerun, with no readable reason. Each failure now becomes a
readable annotation, with the error message and the machine's system, to
catch it next time.

- **Tests**: 4 more (283).

## [v2.77]

### Added — more reliable corpus statistics, and the score explorer
Following the statistics audit ChatGPT made for ocj94 ("1 2 3 and 4", plus
the explorer specification). Point 4, the quality of moves, follows in v2.78:
it needs a long computation done in advance.
- **Margins of error**: the corpus percentages show their 95 % margin ("53.7 %
  ± 1.7"), computed with the Wilson interval, more accurate than the usual
  formula for small samples. It appears:
  - as a figure in "In short" and in "Does the side that pushes off the
    first marble win";
  - as a whisker on the bars of "What wins games" and of the first moves;
  - on hover in the heat maps and the comeback table.

  Under 100 games, a ⚠ flags a fragile figure.
- **Duplicates**: 3 AbalOnline games (2020) were recorded twice, identically.
  They stay in the library but now count only once in the statistics. The
  page therefore speaks of **4,577 distinct games**, and says so in its
  sources.
- **A year filter**, next to source, layout and length. For example, in 2021
  Black wins only 50.1 % (± 3.6) of AbalOnline games.
- **The score explorer** (after the proposed specification): for each score
  reached during the game, and for the chosen side, the wins, losses, draws
  and unknown results, the win rate with its margin, over the whole game, the
  opening, the middle or the end.
  - A game counts once per score.
  - Clicking a row shows its games, to replay.
  - One difference from the specification: the moments are counted in plies
    (as elsewhere on the site), since the score already gives the number of
    ejections.
  - No server: everything is computed on the device.
- **Fixed**: with a filter on, the "Falling marbles" card announced a wrong
  number of AbalOnline games "started from a puzzle position" (e.g. 2,000
  with the MIGS filter). It is now counted, not deduced.
- **Tests**: 4 more (279).

## [v2.76]

### Changed — the Lab starts from the Texel weights
ocj94's request ("Start with 1"): since v2.75 the AI plays with the Texel
weights from level 4, but the Lab's self-improvement was still trying to
improve the old "Balanced" weights, which almost nobody faces at those
levels any more.
- **The starting point**: a new Lab starts from the Texel weights. Its
  mutants, SPSA and the Texel method work around them, and its checks
  measure the champion **against the Texel weights**. The gain shown is
  therefore what the Lab adds to the AI people actually play.
- **What it adopts** replaces the Texel weights from level 4, in Auto or
  Balanced style, on the device where it runs. Levels 1 to 3 keep the
  original weights: before, an adopted champion changed them too. The "Use
  the adopted weights" box now says where they apply.
- **A Lab already running** restarts from the Texel weights when the page
  opens. The current test stops, since it was about the old champion. The
  history, counters and log stay. The old champion stays in the champions'
  history (the "Définir comme champion" button can bring it back), and its checks, measured
  against the original weights, are kept apart. The generation cap starts
  again from zero.
- **A champion adopted before v2.76** no longer applies: it came from the
  old weights, which the Texel weights beat by more than 300 Elo. The Lab's
  export file now records where the champion comes from.
- **Two mutations that stayed stuck at 0**: "danger" and "mobility", being
  multiplied, could never come back once at 0. The Texel weights have no
  "danger" any more. They now restart from 4 and 1.
- **Tests**: 3 more (275), and the Lab tests follow the new starting point.

## [v2.75]

### Changed — from level 4, an AI tuned on real games
ocj94's choice ("OK for option 2"): the weights found by the Lab's
**Texel method**, only for levels 4 and up.
- **What changes**: from **level 4**, in **Auto** or **Balanced** style, the
  AI judges positions with the Texel weights. They put much more weight on
  the **centre** and on **compactness** (a criterion from KAAH), and almost
  none on passive defence (fortress, danger). On the corpus's control
  positions they guess the winner 75.8 % of the time, against 73.1 % for the
  old weights.
- **What does not change**: levels 1 to 3; a style picked by hand
  (Aggressive, Defensive, Divide, KAAH…); the **monthly tournament** (same
  difficulty for everyone until the end of the month); a device where a Lab
  champion has been adopted (it stays in charge).
- **Checked in duels** against the old weights, in pairs (the same real
  position twice, colours swapped):
  - depth 2: 42 points out of 48, about +338 Elo (± 145);
  - level 4: 27.5 out of 32, +314 (± 198);
  - level 5: 29 out of 32, +394 (± 250);
  - level 6: 17.5 out of 20, +338 (± 278).
  They also beat the styles the Auto mode used to pick (depth 2): Defensive
  +338, Aggressive +163, Divide +163.
- **The step between levels 3 and 4**: before, the two levels were even
  (+17 ± 114 Elo); it rises to about **+382** (± 299). The neighbouring
  steps: 2 → 3 about +191, 4 → 5 about +127. The 3 → 4 step is therefore the
  highest; it is kept as it is, since softening it would only move the jump
  to another step.
- **A little slower to compute**: the Texel evaluation looks at about 17 %
  fewer positions per second. In the same time it often sees one move less
  far ahead, and still wins. Thinking time does not change.
- **Where to see it**: the line under the level choice, the help, and the
  Lab's "Texel method" tab (the duels and the steps). The Lab's benches
  measure each level with its in-game weights. `tools/texel-poids.js` redoes
  the computation and checks the embedded weights.
- **Tests**: 3 more (272) — which levels and styles take the Texel weights,
  the engine playing with them, the help and Lab texts.

## [v2.74]

### Fixed — the Game statistics page in English
Reported by ocj94: "I'm on the corpus page. In English, but it stays in
French".
- **Everything is translated**: the page title and introduction, the cards
  "The first player's advantage", "Length of a game", "How games end", "Most
  played variants", the sources sentence and the "AI thinking" section
  (measurement buttons and messages included). The MIGS end types, recorded
  in French ("Au score", "Abandon", "Déco"…), have their translation.
- **Layout names**: the filters and the variants card showed raw keys
  (`swiss_daisy`, `custom`…); they now show "Swiss Daisy", "Custom layout"…,
  like the falling marbles, and "French Daisy" rather than "Marguerite
  française" in English.
- **Numbers** follow the language (1,877 and 100.7 in English; 1 877 and
  100,7 in French).
- **Switching language on the page** redraws it at once (before, the cards
  kept the old language until the next visit); the same for My statistics.
- **A wrong sentence**: "the side that moves first wins 3.7 percentage points
  more often than the other" — that is the gap to an even split (50 %); the
  gap between the two sides is twice as large. The sentence now says so. The
  introduction also lists every source (PlayStrategy and reference games
  included).
- **Tests**: the page rendered in English no longer holds a word of French
  (title, cards, variants, AI thinking, filters), and switching language
  redraws it.

## [v2.73]

### Added — My statistics and the Profile, filtered and in charts
Third part of ocj94's request ("more settings, charts, metrics…"), after
the Lab and the corpus.
- **The filters filter**: the period tabs (7 days, 30 days, 90 days, 1
  year, All) only showed a message; they now filter the whole page, with a
  choice of **game type** (against the AI, imported, two players). The rest
  of the site (history, Lab, sync) still sees all your games.
- **Detailed results**: your score and the **rolling rate** over your last
  10 games, then by AI level, style, colour, layout and opponent (imported
  or two-player games).
- **My progress**: **accuracy** game by game (moves close to the best
  choice), marbles taken and lost, game length (wins and losses in colour),
  and **when you play** (days of the week × 4-hour slots).
- **Me against the corpus**: your **12 dimensions** against the 427,000
  positions of real players (your average percentile, 50 = like them), and
  **your openings** against the book: share of known moves, share of the
  most played move, win rate of your choices among humans against that of
  the best possible move.
- **CSV export** of your games (filters applied) with their numbers:
  opponent, level, result, marbles taken and lost, accuracy.
- **The Profile** gets a "My numbers" card: score, last 10 games, best
  streak, highest level beaten, and the score curve.
- The percentile is computed "in the middle of ties": on dimensions with
  often-equal values, the strict percentile placed real players themselves
  at the 24th percentile instead of the 50th (checked on 3,891 corpus
  positions).
- 2 new tests (267 in all).

## [v2.72]

### Added — Game statistics, filtered and in charts
Second part of ocj94's request ("more settings, charts, metrics…"), after
the Lab.
- **Filters** at the top of the page: **source** (MIGS, AbalOnline,
  PlayStrategy, reference games), **layout**, **length** (under 60 plies, 60
  to 119, 120 and more). They recompute the cards marked 🔎: the summary,
  falling marbles, what wins games, how real players play and the new
  cards. My statistics and the end-of-game screen are still compared with
  the whole corpus.
- **In short**: games, share won by Black, median length, games ended at 6
  marbles — for the selection.
- **Winning by lead and moment**: a heat map — rows, the lead in marbles (1
  to 5), columns, the ply (20 to 140); in each cell, the share of real games
  the leading side won. For example, one marble ahead at ply 60: 65%.
- **First moves, length and endings**: the game length histogram, how games
  end (6 marbles, resignation or time, draw, unknown winner), and Black's
  first moves with their share of games and win rate.
- **Where the marbles are**: the board as a heat map, by side and by moment
  (opening, middle, end), and **where pushes start from** (the leading cell
  of pushing groups), from the Lab positions.
- 3 new tests (265 in all).

## [v2.71]

### Added — the Lab in charts and settings
ocj94's request: "more settings, charts, metrics… for the Lab, the corpus
and the profiles". First part: the Lab.
- **📊 Dashboard** (new tab): games played (Lab, benches, KAAH test),
  computing time, games per hour, decided tests (adopted, rejected,
  undecided, screenings with no finalist), adoption rate, measured real
  gain. Charts: the real gain test after test with its margin, **the
  champion's weights adoption after adoption** (one small curve per
  criterion), games per day, game length, how games end, the tested side's
  score by colour, where games start. Filters at the top: period (7 days,
  30 days, all) and phase.
- **📐 Texel method**: settings — which positions (all layouts or Belgian
  Daisy), which moment (opening, middle, end), the pull towards the
  champion's weights (none to strong), the number of steps. And charts:
  **predicted winner against actual winner** (the calibration, before and
  after), how much each criterion moves the evaluation, the error by moment
  of the game, and your previous settings side by side.
- **Test benches** (style tournament, levels, against you, openings): the
  thinking time per move, the number of plies before adjudication and the
  start can be set for each one (levels keep their real time). The
  tournament gets **each style's Elo with its margin** and a coloured
  **"who beats whom" cross table**; levels, their scale as a curve with its
  margin; against you, each style's score against your clone; openings,
  humans and AI side by side.
- Everywhere: a tooltip on hover (or touch) on every bar, cell or point, "See
  the numbers" under the main charts, and charts drawn at the screen's real
  width (readable text on phones).
- The Lab now keeps the history of its champions and the computing time of
  each game.
- 3 new tests (262 in all).

## [v2.70]

### Added — the AI Lab, six more tools
ocj94's request: "improve the Lab", then "all 6". The AI Lab page now has
**tabs**, one per tool.
- **📐 Texel method**: over 18,855 positions from real games whose winner is
  known, the weights for which the AI's evaluation **best guesses who will
  win** (the method of chess engines). A few seconds of computing. Games
  whose number ends in 0 or 5 are kept for checking only: right winner
  guessed 73.1% → 75.8%, error −5%. Nothing is adopted on this alone:
  "Check in duels" sends the weights to the Lab, which pits them against the
  champion. First trial, outside the site with the same engine and rules (24
  pairs from real positions, depth 2 like the Lab): the Texel weights score
  42 points out of 48 against the champion (+338 Elo ± 145). The AI's default
  weights do not change for all that.
- **🏆 Style tournament**: Balanced, Aggressive, Defensive, Divide, KAAH (and
  Texel, Human-like if they exist) play each other, in pairs; Elo ranking.
- **📶 Levels**: each level against the next one, with its real depth and
  thinking time (level 1 draws at random, as in a game); the height of each
  step in Elo, and the scale from level 1. Up to level 8 (9 and 10 would take
  days).
- **🧑 Like humans**: how often each level plays the player's move (measured:
  level 1 13%, level 2 26%, level 3 28%); and **"human" weights**, the ones
  that make the move actually played most likely (move guessed 17% → 30% on
  control games). They become the **"Human-like (Lab)"** style of the game
  setup.
- **🎯 Against you**: your **clone**, the same tuning on your moves (your
  history, imported games included, at least 120 moves); then every style
  plays your clone, and the best one can become the **"Against me (Lab)"**
  style.
- **📖 Openings**: the Belgian Daisy openings of the book, played by the AI
  from positions a little further on (what real players played next),
  compared with the humans' score. A checkbox makes the AI's book mix humans
  and duels.
- The test benches (tournament, levels, against you, openings) play on the
  Lab's threads, several games at a time, with throughput and time left;
  they resume after a reload. One at a time, never together with the Lab.

### Changed — Lab games that look like real ones
- **Start**: real **Belgian Daisy** positions taken from the corpus (between
  plies 8 and 16, at 0-0), instead of the Standard layout and 6 random moves.
  2,688 of the corpus's 4,580 games are Belgian Daisy, 384 Standard. Options:
  every layout of the corpus, or the old start. Both games of a pair start
  from the same position; "▶ replay" replays it.
- **Adjudication** at the move limit: in real games, the side one marble
  ahead at ply 66 wins only 66% of the time (two marbles: 78%, three: 94%). A
  one-marble lead now counts as a win only if both evaluations, marbles
  aside, do not see the other side better placed; otherwise, a draw.
- The Lab's current test restarts under these rules (the champion, history
  and measurements stay). The KAAH criteria test too, when restarted.
- A more readable page: weights in French words, an explanation without
  jargon, the phone layout fixed.
- New embedded data: `tools/labo-positions.js` (replays the corpus offline,
  about 3 minutes) writes 25,204 quiet positions and 3,866 starting positions.
  To be rerun when an embedded game changes: a test asks for it.
- 9 new tests (259 in all).

## [v2.69]

### Added — sync my devices
- **🔄 Sync my devices** (History or Settings, address `#sync`): two devices,
  or two browsers, **merge** their game data. ocj94's request: "how do I get
  the same data in every browser?".
  - **Live**: both open, one code each way (Copy or Share), then a direct
    connection between the browsers, like the live game. No account, no
    server.
  - **With a file**, if the direct connection does not work: a sync file to
    open on the other device with "Merge".
- **What travels**: game history, progress (XP, level, ELO, badges, streaks),
  statistics, heat maps, puzzles and daily puzzles, Brain Gym, Trainer
  course, real-board notebook, username. **What stays on each device**:
  display and sound settings, local account, AI Lab, game in progress.
- **Nothing is overwritten, nothing is counted twice**: games are added
  without duplicates, a game deleted on one device is deleted on the other
  (and comes back if you import it again). Each counter keeps every device's
  share: syncing twice changes nothing, and three devices synced in pairs add
  up exactly. One precaution: two devices where one is a copy of the other
  (old JSON export) keep the larger total instead of adding them.
- After the sync, a summary (games, XP, games played, puzzles), then the page
  reloads.
- **"My data (JSON)" export / import**: the device identity no longer travels
  with it, and the export records each device's share — a copy synced later
  counts nothing twice.
- Checked end to end: two real browsers connected live, identical merge on
  both sides. 4 new tests (250 in all).

## [v2.68]

### Fixed — games imported into the history
- **The result**: an imported game where it is known which side you played
  and who won (a KAAH game, for example) showed "—" instead of **Win** or
  **Loss**. It now shows it, and the history page's result filter files it
  correctly. A game you only watched (played by others) or with an unknown
  result keeps "—".
- **The time**: a game imported with a date but no time was stored at
  midnight UTC, so it showed **"02:00"** in Paris — an invented time. It now
  shows the date only. The import header also accepts the time
  (`# 2026-10-22 06:41 · …`), read as local time; re-importing a game that is
  already there, this time with its time, completes it without creating a
  duplicate. Games imported earlier are recognised and show their date only.
- **The history export** writes the local date and time (before: the UTC day —
  a game played at 1 a.m. in Paris left dated the day before).

## [v2.67]

### Added
- **Corpus**: 6th KAAH game checked against three sources — 22/10/2026,
  against KAI++ level 8 (Normal v5El10 profile, 60 s), **White wins 6-2** in
  58 moves. The Aba-Pro notation (116 plies, a single possible reading at
  every move), the Nacre notation (116 identical positions) and the five
  position codes shown by KAAH (start, moves 26, 55 and 82, end) match
  character for character; the 58 moves in the reflection table of KAAH's AI
  are indeed the game's. **4,580 games**.
- Its statistics (falling marbles, what wins games, kinds of moves) and its
  fingerprints are computed like the others: it counts in Game statistics,
  and the Architecture page moves to 8 reference games and 427,272 measured
  positions.

## [v2.66]

### Fixed — the Architecture page, brought up to date
- **It dated from v2.39** and no longer matched the code. It has been
  re-checked against the code in v2.66:
  - **how the AI picks its move**: the first question was missing — in
    Discovery mode, at 4 marbles against 2, the AI plays perfectly from the
    endgame table (since v2.49, except at level 1). Also added: the v2.60
    rule, never a move that goes backwards. And level 1 does not draw among
    the 4 *best* moves but among the first 4 of the list (ejections, then
    pushes, then plain moves);
  - **where the data comes from**: **4,579** games (not 4,479: the 93
    PlayStrategy tournament games and the 7 reference games were missing),
    **427,156** measured positions (not 418,595), and everything Game
    statistics has gained since;
  - **game modes and exchanges**: Discovery mode, the `?pos=` and `?defi=`
    links, images to share, APGN import, a games file sent to the site; and
    PlayStrategy, which does go through an outside server (read-only) — the
    page said no exchange used one;
  - **endgame tables**: the card said they were not wired into the AI and
    that larger tables were out of reach; the **4 against 2** table has been
    solved and proven since v2.49 (140,575,680 positions, the strong side
    always wins) and the AI uses it.
- **Readable on a phone**: the diagrams were 640-point-wide images whose text
  shrank to about 7 points on a phone. They are now text cards that wrap;
  each AI question has its "yes" answer beside it (indented below on a phone).
- **In English**: the page stayed in French when the site was in English. It
  now has its English version and switches language with the site.
- **The link to the detailed version** led to a missing page
  (`docs/Architecture.md`): it now points to `docs-fr/Architecture.fr.md` or
  `docs-en/Architecture.en.md`, depending on the language. Both documents are
  updated the same way (four Mermaid diagrams, checked by rendering them), as
  are the links of the English recovery guide (`RECOVERY.en.md`).
- **A test** now compares every figure on the page and in the documents with
  the embedded data, and the order of the AI's questions with the code's: one
  more game or a question moved, and it asks for the update.

## [v2.65]

### Added — when the marbles fall, every marble
- The “When the first marble falls” card of the Game statistics page becomes
  **“When the marbles fall”**: one row per marble, from the **1st to the
  11th**, then **the last one** (the winner's 6th, the marble that ends the
  game). Each row shows the median (the dot) and the range in which 8 games
  out of 10 fall (the bar), all on the same scale of moves.
- What the real games say: the 1st marble falls around **move 26**, then
  another one falls roughly **every 10 moves** (the 6th around move 75, the
  11th around move 121). The last one, the marble that wins, falls around
  **move 99** — around move 73 in Standard, move 104 in Belgian Daisy.
- **Picking a row** shows its details just below: the sentence, the
  histogram and the medians by starting layout. The histogram keeps the same
  axes from one marble to the next: you see the hump slide right and spread.
- Each marble only counts the games in which it fell (4,063 for the 1st, 317
  for the 11th); a marble that fell in fewer than 50 games would not be shown.
- Nothing to recompute: the move of every ejection was already in the
  embedded data.

### Added — graduations under the colour scale
- Under the colour scale of **the ejection map**, vertical ticks and their
  numbers, **from 0 to the maximum**: 0, 200, 500, 1,000 and 1,767 marbles
  on the “All” map. Each tick sits exactly where the map puts the colour of
  that number.
- The same under the “Where your marbles fall” map of My statistics (up to
  6 marbles, every number gets its tick).

### Fixed
- Switching tabs on the ejection map no longer hides the “games added since
  the last computation” warning.

## [v2.64]

### Added — one address per page
- **Every menu entry has its own address**, to bookmark or send: for example
  `https://ocj94.github.io/Abalassembly/#corpus` opens Corpus stats straight
  away, `#rules` the Game rules, `#puzzles` the Puzzles, `#my-statistics`,
  `#real-board`, `#library`… (full list in the README). The home page keeps
  the bare address.
- **The Back button** of the browser or phone returns to the previous page,
  and Forward to the next.
- **Arriving through one of these addresses** opens the page directly,
  without the intro.
- **In French**, the site shows French addresses (`#regles`,
  `#mes-statistiques`…); both languages are always understood, as are
  accents (`#problèmes`), capitals and the full menu names (`#game-rules`).
  Switching language switches the address shown.
- **The menu's windows** (Import, Game library, Sheet for AIs) have their own
  address too; once closed, the address returns to the page underneath, and
  the Back button closes them.
- **A game in progress is never restarted**: coming back to `#game` shows it
  again as it was. With no game, `#game` leads to setting one up, or offers
  to resume the saved one.
- Kids mode keeps its restrictions (`#settings`, `#lab` are refused there as
  in the menu); existing links (`?partie=`, `?pos=`, `?defi`) take priority.

## [v2.63]

### Added — falling marbles, what wins games, how real players play
- **The idea** comes from ClickHouse's sequence-analysis functions
  (`sequenceMatch`, `windowFunnel`): following the chains of events in a
  game. Rewritten here, with nothing to install, on the real games.
- **Game statistics page, “Falling marbles”** (computed by replaying the
  4,247 games played from a starting position):
  - the side that pushes off the first marble wins **65 %** of games;
  - the first marble falls at **move 26** (median; between 9 and 49 in
    8 games out of 10), with the detail by starting layout;
  - **the comeback table**: at 1-0 the leader wins 65 %; at 3-0, 90 %;
    trailing 0-2, a side still wins 23 % of the time;
  - **the final score**: 6-3 is the most frequent (22 %), 6-0 and 6-5 make
    13 % each;
  - **the ejection map**, seen by the player who loses the marble: in
    Standard, 75 % of marbles fall from their own half; over all layouts,
    the 6 corners give only 15 %, although they make up a quarter of the
    edge spots.
- **“What wins games”**, right after the 12 dimensions: at moves 20, 40 and
  60, both sides' dimensions compared on the same position, and the share of
  games won by the side ahead on each. At move 40, the side facing fewer
  threats wins 69 % of games, as much as having more marbles. Presented as a
  link observed, not a cause.
- **“How real players play”**: 25 % one-marble moves, 33 % two in line,
  32 % three in line, 9 % sideways; 39 % of moves push opposing marbles,
  6.8 % push one off; 33 % of chances to push a marble off are taken.
- **My statistics, Ejections card**: your comebacks (wins after losing or
  pushing off the first marble), you against real players (ejections per
  game, chances taken, first ejection, kinds of moves, phases), and where
  your marbles fall, seen from your side. Same definitions on both sides.
- **End-of-game screen**: one line drawn from real games, e.g. “What a
  comeback! You were behind 1 to 3. In real games, the side trailing 1 to 3
  wins only 21 % of the time.” Never in Kids mode.

### How it is computed
- `tools/stats-parties.js` replays every embedded game with the real engine
  (about 5 minutes) and writes `15-stats-parties.b64`; the page only has to
  add up. A test replays a sample of 17 games and compares with the file,
  and checks the games' signature; others check every sum on hand-built games.

### Improved
- The Game statistics page now shows in full in under a second from the
  first visit: MIGS winners come from this data (checked identical to the
  replay on all 1,518 “Au score” games) instead of over a minute of replay
  in the browser.

## [v2.62]

### Changed — "On a real board" starts at age 3, not before
- **Following the box.** Abalone is not suitable for children under 3 (small
  parts: the marbles). The page now starts at 3 and says so everywhere: in
  the page header ("From age 3"), in the very first sentence, as the first
  point of the safety box, in the help and in the documentation.
- **Removed**: everything aimed at under-3s — the "from age 2" and "2½" ages,
  and the giant floor board with big objects.
- **Step 1** is now played on the real board: use only the 19 centre holes at
  first (3, 4, 5, 4, 3), one marble per hole. Every step has a landmark age
  of 3 or more.
- **A little one under 3 at home** does not play yet, not even "just to
  touch": play during their nap, count the 28 marbles again and put the box
  back up high.

## [v2.61]

### Added — "Learning on a real board", for toddlers
- **A new page** (☰ menu → Improve → **On a real board**) for teaching Abalone
  to very young children, from age 2, on a real board and away from screens.
  The aim is not a real game straight away (the box says 6 or 7), but for them
  to love the board, the marbles and this time with a parent.
- **Safety first.** The box warns that the game is not suitable for under-3s
  (small parts). Before 3: no real marbles, a giant floor board (19 spots in
  3-4-5-4-3) with big objects that don't fit through a toilet-paper tube; from
  3, an adult alongside and the 28 marbles counted out and back in. Sources
  cited on the page (product page, Health Canada, INSPQ and Canadian
  Paediatric Society, CPSC).
- **Nine golden rules** so children are neither hurt by losing nor put off the
  game: short, happy sessions, the child chooses, they win often and then play
  against your handicap, praise what they did, the parent shows how to lose, a
  pushed marble "goes to the pool" (never "killed"), siblings on the same
  team, no comparing…
- **A typical 5-to-10-minute session** and **8 steps**, each a little game with
  a landmark age, a diagram, "done when" and "if it's not working": One marble
  per house, One little step, Taking turns, The little train, The stronger one
  pushes (the sumito: 2 against 1, 3 against 2… and 2 against 2 is stuck),
  Splash!, The mini-game (7 marbles each, the Kids mode Discovery layout) and
  The real game. The diagrams are drawn by the page (SVG); the last two come
  from the engine's layouts.
- **And to turn them into "war machines"**: three little sayings that prepare
  future strong players ("I look before I touch", "Together we're stronger",
  "In the middle, you don't fall").
- **A progress notebook** for 1 to 4 children: a dated star for each step done
  and each child's next step. Names and dates stay on the device
  (localStorage); they are never sent anywhere.
- **A printable guide** (5 A4 pages, on white) and the whole page in English.

## [v2.60]

### Fixed — the AI no longer goes back and forth in the opening
- **Where it came from.** In the first 20 half-moves, when the opening book had
  lost track of the game, the AI often played without computing a move "taken
  from real games that went through a very close position". This fallback
  actually took the closest historical position, with no threshold at all:
  often another game, from another starting layout, with the wrong side to
  move, and replayed a move picked two half-moves further on. Hence h9g8,
  g8h9, h9g8… — at every level, since this fallback came before the search.
- **Measured before the fix.** In the browser, levels 1 to 5, standard layout
  and Belgian Daisy: 99 of the AI's first 146 moves came from this fallback,
  with 25 back-and-forth moves (5 at every level in the standard layout). Over
  24 simulated games at level 3: 136 moves out of 264, 16 of them going back
  and forth, on average 313 points worse than the computed move and up to
  2,112 (more than a marble).
- **Now** this fallback only plays from exactly the same position as a real
  game (reached in a different order), checked by replaying that game;
  otherwise the AI computes. No move played without computing (opening books,
  this fallback, level 1) ever brings back a position already seen or undoes
  the same side's previous move.
- **The search could oscillate too**: in a simulated game, f4f5 then f7f6,
  four times in a row — the whole position never repeated, since the opponent
  was moving elsewhere. A move that puts one's marbles back exactly as before
  one's previous move now costs 140 points, 560 the second time in a row,
  1,260 after that: never the price of a marble, so the AI still retreats from
  a real danger.
- **Result.** In the browser, same games: no back-and-forth in 144 moves, only
  5 moves taken from real games (that went through exactly the same position).
  In the simulated games: no back-and-forth.

### Fixed — a sometimes very bad move when thinking time runs out
- When thinking time ran out in the middle of a depth, the AI played the best
  of only the moves already examined at that depth — often the first in the
  list — even when it was much worse than the best move of the previous depth.
  Measured over 132 cut searches (positions from real games, always cut at the
  same point): 61 returned a move worse than that one, by up to 2,010 points (a
  marble). The previous depth's best move is now examined first: none is
  worse. This affects levels 2 to 9, especially on a slow device.

### Tests
- 6 new tests: what a fingerprint record describes; the fallback only plays
  moves really played from the same position, and nothing outside real games
  (the position that gave g8h9 right after h9g8); no move played without
  computing goes back; the cost of a back-and-forth (140, 560, 1,260); a search
  cut by time is never worse than the previous depth.

## [v2.59]

### Added — understanding the 12 dimensions, Game statistics page
- **How to read the table**: an explanation of percentiles, with a picture. Each
  dimension is measured in every position of the real games; these positions
  are lined up from the smallest value to the largest, and each bar of the
  picture stands for 1 % of them. The 10th percentile, the median and the 90th
  percentile are marked, with the normal range (80 % of positions) in between.
- **Three charts** for the chosen dimension: both sides together, Black, White
  (a position counts for the side that has just moved). Clicking a row of the
  table changes the dimension; the table can show both sides, Black or White.
- **Place a value**: a slider places a value in the three charts and says what
  share of positions it is above ("higher than 93 % of positions: among the
  10 % most marked").
- **In step with the number of games**: the 93 games of the PlayStrategy
  tournament and the 7 reference games had no measures yet, so the 12
  dimensions covered 4,479 games while the page announces 4,579. They have them
  now: 427,156 positions from 4,576 games (the 3 games abandoned before the
  first move have none). Everything is computed from the loaded games: if games
  are added without their measures, the card says how many are missing, and a
  test refuses it.
- On phones, the picture has its own readable layout.

### Fixed
- **Game statistics page**: it froze the browser for about 5 seconds every time
  it opened (computing the 12 dimensions and their correlations, measured at
  2.7 s + 2.4 s). Now 0.25 s the first time, then instant; and the 12-dimension
  card shows up without waiting for the rest of the page, whose first
  computation takes more than a minute.
- "Up to 0.93" (the link between cohesion, support and unsupported marbles) was
  written by hand: it is now measured.

### Tests
- 5 new tests: every PlayStrategy and reference game has its measures, up to
  date; they follow the same convention as the main bank; the percentiles over
  all games and per side; the card (explanation, charts, slider, per-side
  table); games without measures are flagged.

## [v2.58]

### Added — the game's List and Comments, as in Uncle Lolo's Abalone
- **📋 List**: a tab next to "Game". The moves in a Move | Black | White table,
  in Aba-Pro notation, with the score after each ejection "(2-1)" (Black-White),
  as in ULA's List. Tap a move to see the position; ⏮ ◀ ▶ ⏭ to navigate,
  "↩ Current game" to come back; "Copy" gives the table (for a spreadsheet or a
  message).
- **📝 Comments**: one block per move, as in ULA's log. For each AI move: its
  expected continuation (the reply it expects, then the following moves), its
  evaluation, the depth, the positions examined and the time; or where the move
  comes from when it was not computed (opening book, real games, endgame table).
  For each position, both sides: distance to centre, cohesion, marbles on the
  edge, marbles in danger. Sumitos, ejections (with the score) and repeated
  positions are flagged. "Copy" gives the whole log as text, numbered 1x, 1y…
  as in ULA.
- **Import a game (Aba-Pro)** accepts ULA's List and comment log pasted as they
  are (capitals, move numbers, "(1-1)" scores, taken-back moves). The ULA game
  ocj94 sent (Belgian Daisy, 217 moves) replays in full: ejections on the same
  moves, 6-2.

### Fixed
- **Undo**: the undone move stayed in the move list, the exports and the saved
  game (in a puzzle, the wrong move stayed before the right one).
- **Replay**: "Starting position" showed the one of a previously imported game
  (the threefold-repetition rule used it as the start too), or the standard
  layout for a game started from the editor; marbles already ejected at the
  start of a puzzle were not counted.
- **Phone**: below the board, "Click on your marbles…" covered the "Project"
  row.

### Tests
- 5 new tests: importing ULA's List and log, the ULA game replayed in full with
  the same scores, the position measures, the AI's comments, undo.

## [v2.57]

### Added — Daily puzzle #N
- **One puzzle a day, the same for everyone**: each day has its number
  (#1 = 14 October 2026) and a puzzle taken from real games, with no account and
  no server. It is played on the game board; the home page, the Puzzles page and
  the badge at the top lead to it, and a `?defi=12` link opens puzzle #12.
- **A result you can share without spoiling anything**: a grid (🟥 wrong move,
  🟨 hint, 🟩 solved, ⬛ solution shown), the time spent on the puzzle, the day
  streak and the link. On phones, the phone's share sheet; elsewhere, the
  clipboard. A countdown announces the next puzzle.
- **Images to share**: at the end of a game (new 🖼️ Image button: result, score
  and final board) and for the daily puzzle (the grid, never the position).
- It replaces three "daily challenges" that existed side by side, one of them
  fake: an invented puzzle number, "taken on" with one click for 50 XP without
  playing anything.

### Fixed — what did not work
- **Settings**: only "General profile" showed; the other tabs (Accessibility,
  Permissions, Notifications, Security, Password) looped until they crashed.
  Badly closed tags also made parts of pages spill over (the Variants filters
  appeared in the Museum, the writer area under the Settings).
- **Puzzle of the month**: "Play" set the puzzle up on the game board while
  staying on the Puzzles page, with no board. It now opens on the board, without
  erasing the saved game, without the marble rain, and without the "Game
  cancelled — no move played" that sent you home after a minute of thinking.
- **Puzzles**: after a puzzle, a new game stayed in puzzle mode: every move was
  compared with the solution, then undone.
- **Share**: the message always said "I just won", even after a loss. It now
  follows the real end of the game (win, loss, draw, two-player game) with the
  score, the opponent and the number of moves. The Discord, YouTube and Twitch
  buttons, pointing to pages that do not exist, are gone.
- **Profiles**: any password opened any profile; it is now checked (PBKDF2
  fingerprint, kept in the browser). Removed: the Google and Discord buttons that
  only showed a tooltip, "Reset e-mail sent" (no e-mail is ever sent), "visible
  to other players", and the "fightclub" account that logged in, without a
  password, under a real person's name with invented statistics — along with
  the "writer area" it opened, whose "published" articles never left the
  browser. The windows say what a profile is: local, on this device; the e-mail
  is now optional.
- **Profile page**: without a profile, below "Sign-in required", you saw a
  "18-day streak", a hand-drawn "1388 → 1489" ELO curve and ocj94's abal.online
  games — also shown on every profile as its own. A world rank without any
  ranking, achievements unlocked for free, counters never updated: everything now
  comes from the device's progress (games, streak, ELO, latest games).
- **Referrals**: "100 XP per friend" could not work without a server. The invited
  friend keeps the welcome bonus; the window explains why there is none for you.
- **Page bottom**: "🔥 18" and "⚡ 14 928", leftovers of an old phone bar, showed
  at the bottom of every page.

### Tests
- 9 new tests: Settings tabs, the tags of every page, profile, share message,
  profile passwords, referrals, and the daily puzzle (one number per day, draw,
  frozen puzzles, grid and text without the solution).

## [v2.56]

### Added — the site in English
- **Language**: the language menu is back at the top of the screen. English is
  translated by the site itself (over 700 strings): header, menus, home, game
  setup, the game and its end screens, the core rules, the tutorial, the help
  (11 topics rewritten), puzzles (the 18 in the series and the 138 from real
  games), live play, the Brain Duel and the Brain Gym home. More technical pages
  (AI Lab, game library, Academy, strategy chapters…) are still in French and
  say so. Other languages still rely on the browser's translation.
- **Direct link**: `?lang=en` (or `?lang=fr`) opens the site in that language and
  remembers it. Without a link or a choice the site stays in French; a banner,
  in English, offers English to non-French browsers.
- **No flicker**: in English the page shows up in English straight away. On a
  simulated mid-range phone, French used to stay visible for up to 1.7 s.
- **Home**: "Free forever. No ads, no account needed, no analytics. Open
  source (GPL)."

### Fixed
- **Puzzles**: two of the 18 puzzles had a marble off the board; the solution
  sometimes named the wrong ejected marble; statements used internal
  coordinates ("3,7") instead of board notation (f9). A test now checks every
  puzzle.
- **Rules**: "sold over 5 million copies… Educational Toy Award" replaced by
  sourced facts (over 4.5 million copies, more than thirty countries as of
  2011, one of the first Mensa Select awards in 1990); the standard layout is
  not "the Belgian" and has 5 + 6 + 3 marbles per side.
- **Game**: the player card showed "You (ocj94)" to everyone, and "Your
  marbles: Black" even when playing White.
- **Level**: a new player saw "-50 / 102 XP"; level 1 now starts at 0.
- **Menus**: the language and Help menus no longer overflow a phone screen.

## [v2.55]

### Fixed — nothing made up on the site
- **Home**: undated, unsourced "48K active players · 2.3M games · 79K on BGA ·
  127 countries" replaced by verifiable figures (4,579 real games, 138
  puzzles from real games, 100 % offline, 0 account/ads/analytics), checked by
  a test against the corpus and the puzzle list.
- **Openings**: the page claimed "16,819 tournament games" — a cumulative count
  over the tree's 90 positions; the tree comes from **2,126 games**.
- **Friends, Compare and general-chat demos** used real community handles with
  invented ratings, games and activity, or put words in their mouths: now
  clearly fictional "(demo)" / "(example)" names.
- **Phone number removed**: a community member's personal number (and an
  invented e-mail) sat in a preset account's profile.
- **Game chat** opened with a pre-written "You: Thanks, you too!" never typed.
- **News**: three invented headlines and dates attributed to the Abalone Online
  blog replaced by links to the real sources and the release log.
- **Leaderboard**: no more empty table with filters that would have fabricated
  blitz ratings and monthly wins; an honest empty state instead.
- README: 4,579 games and the Lab v4 description. 5 tests.

## [v2.54]

### Changed
- **Lab: reliable verdicts.** Each random opening is played **twice, colours
  swapped**, and the verdict counts **pairs** (0, ½, 1, 1½ or 2 points). The
  SPRT is now pentanomial (Fishtest's method) with a Jeffreys prior. Before,
  it counted single games, fired on 8 straight wins (zero measured variance)
  and stopped at 60 games. In simulation at the measured draw rate (≈ 30 %):
  before, 96 % of no-effect tests ended "undecided" and a +70 Elo mutant was
  adopted only 14 times in 100; now +70 Elo is adopted over 99 times in 100
  (≈ 140 games), +35 Elo 68 times, a no-effect mutant wrongly ≈ 4 times.
- **Lab: over-long games are adjudicated by consensus** — a win is given only
  if both evaluations agree (before, the mutant's own evaluation decided).
- **Lab, SPSA: verified before adoption** (SPRT against the champion every 50
  iterations); the AI's weights no longer change every 2 games.
- **Lab: real gain measured** after each adoption — champion vs original
  weights, 25 pairs, with a 95 % margin and a chart — replacing the inflated
  "cumulative Elo". "Measure now" button.
- **Lab: no pointless confirmation** when no mutant reaches 50 % in screening.

### Added
- **Faster Lab: several games at once**, one per worker (half the cores, up
  to 4, configurable 1–8); games per hour shown; a stuck game gets a fresh
  worker and is replayed.
- **The Lab also tunes KAAH's criteria** (mutants and SPSA); "Tune KAAH's
  criteria too" checkbox. An adopted criterion is used by the AI.
- **KAAH criteria test**: same pairs, same verdict, parallel games.

### Fixed
- **"▶ replay" showed a different game** (the opening was drawn twice);
  replays now start from the initial position.
- A game whose 10 opening draws were all unbalanced started from an
  unrecorded opening.
- "Opening plies" and "balance window" settings were never sent to the engine.
- Unchecking "use adopted weights" or resetting the Lab left adopted KAAH
  criteria in place.
- Advanced settings no longer redraw while you type.

## [v2.53]

### Changed
- **Brain Duel: a single face-to-face bar, like a sumito** (Brain Wars /
  TikTok match style). Your theme colour pushes from the left, your opponent's
  from the right; the front line follows the points ratio and slides with a
  bounce on every answer. **Marbles at the front**: 1 vs 1 when even, then
  2 vs 1 and 3 vs 1 for whoever leads. Scores, ★ per round won and a green ✓
  "already answered" badge on each side. 1 test rewritten.

## [v2.52]

### Added
- **Brain Duel: progress bars for both players**, right above the exercise,
  each **in its player's board-theme colour** (sent with the challenge and the
  acceptance). They rise as soon as an answer arrives: if your opponent answered
  first, their bar jumps and "⚡ already answered!" blinks inside it. Cumulative
  points and ★ per round won. Received colour validated (#rrggbb only). 1 test.

## [v2.51]

### Added
- **⚔️ Brain Duel: speed exercises against a friend, live** (inspired by Brain
  Wars). Brain Gym page → *Connect to a friend* (the same one-time code as live
  play, no account, no game server) → *Start a duel*. 3 rounds drawn from 5
  exercises; a shared seed gives both players the exact same position. Best
  score wins each round, ties go to the faster player (each device times its
  own answer, network delay does not count). Round table, rematch, local
  win/loss record; refusal, busy opponent and lost connection handled. 3 tests.

## [v2.50]

### Added
- **A Help section explaining how to use the site**: ☰ menu → Progress →
  **❓ Help**, or the top "Help" menu → "📖 How to use the site". 11 sections
  (playing, during and after a game, AI reflection, history and backup, two
  players, progress, explore, install and offline, notations, settings),
  accent-insensitive search, works offline. Every quoted label comes from the
  site itself; a test checks that the 50 buttons and menus it mentions really
  exist.
- **Corpus**: 5th KAAH game, verified by three sources (2026-10-08, White wins
  6-2); 4,579 games.

### Fixed
- **The "two-factor authentication" was fake**: in Settings, its four methods
  (email, SMS, app, YubiKey) only changed a label, yet added 40 points to the
  security score; the sign-in window showed an "enabled" padlock. With no
  server, no code could ever be sent or checked. All removed: the tab is now
  "Security" and explains why there is no two-factor authentication; the score
  only counts what really exists.

## [v2.49]

### Added
- **4-vs-2 endgame table, solved and proven** (Discovery mode): with the move,
  the strong side **always** wins, in at most 97 plies; the weak side escapes in
  only 0.2% of cases. Every one of the 140,575,680 positions re-checked against
  the exact equations. In game: perfect AI, "Black wins in N plies" verdict,
  Endgame tables page, Trainer.
- **AI reflection table**, as in KAAH: for each depth, the 10 best first moves
  with evaluation, time, time under it, positions, each criterion's change and
  the expected line (checked legal move by move), on a small board. In an
  in-game panel and for every AI move.
- **KAAH's evaluation criteria in the engine** (score gain/loss, cells,
  compactness, sumito, threat, fork, trap), reimplemented from their
  definitions, **off by default**; "KAAH (experimental)" style; Lab test (paired
  duels, SPRT verdict, nothing adopted automatically).
- **Adjustable max thinking time** per level (empty = no limit) and **thinking
  statistics**: depth reached vs time, measured on corpus positions and
  recorded during your games.
- **Position code** (KAAH format), copyable; **evaluation** under each AI move,
  kept in history; **permutations** (12 symmetries and swapped sides, KAAH
  numbering, canonical form).
- **Full clocks**: Chrono, Delay, ejection bonus, custom cadence, time per move.
- **Draws**: a real draw offer (AI, same screen, remote) and threefold
  repetition.
- **AI levels numbered 1 to 10**, including 4 intermediate ones.
- **Share a games file to Abalassembly** (Android: Share menu; desktop: Open
  with): the import opens pre-filled.
- **Corpus**: 4 KAAH games verified by three sources (4,578 games); the heat map
  now learns from imported games.

### Changed
- **Intro**: the emblem (hexagon and marble) continues the launch screen, spins
  and vanishes, then ABALASSEMBLY, then the tagline.
- **Icon**: the current hexagon with the original marble, maskable variant.
- **Last move**: chevrons on the moved marbles.
- Dark colour scheme declared to the browser (colours altered on Samsung
  Internet).

### Fixed
- **A win with White counted as a loss** (screen, Elo, XP, streak).
- **The "Offer a draw" button did nothing.**
- **The service worker had never worked** (created in a way browsers refuse):
  replaced by a real `sw.js`, offline mode is real.
- **Academy**: the 10 Commandments showed raw code.

## [v2.48]

### Added
- **Follow a PlayStrategy game live**, read-only, from its link or simply a
  player's username. Each move arrives as a full position: no notation to
  interpret. With no game in progress, PlayStrategy returns the player's last
  game: it's detected and never shown as live.
- **The PlayStrategy window grows**: Abalone tournaments in progress and
  upcoming, Abalone teams, Twitch/YouTube streams (only when there are some),
  and importing a whole tournament by pasting its link (arena or Swiss) —
  *Grand Abalone*, whose board is incompatible, is filtered out. All 82
  PlayStrategy API routes were reviewed in their source code; cross-site
  access (CORS) is confirmed there for all of `/api/`, not yet verified in
  production. Left out, with proof in their code: puzzles (chess only),
  analysis cache (Abalone is never analysed), broadcasts (chess only). All
  text coming from PlayStrategy is escaped before display.
- **Two variants, verified by replaying a real game in full** from the
  position read off the image: **Pyramide** (83 plies) and **Marguerite
  française** / French Daisy (MiGs game 31299, 31 plies). The articles'
  claims — symmetries, opening sumitos, centre control — are checked by
  computation, not copied.
- **Variant reference games**: a small separate bank, neither MIGS nor
  AbalOnline, so as not to misstate provenance, with each game's source. They
  open from the library and count in the corpus.
- **Variants gallery rebuilt**: tapping a card opens its explanation right
  below, with the starting board and a "▶ Jouer cette variante" (play this
  variant) button that opens the setup screen with the variant preselected.
  Ten cards added: all 23 playable layouts now have one (33 cards overall).
  Their texts rest on measurements — games, wins, median length in the
  corpus, computed symmetries — and no difficulty is made up: without data,
  it reads "Non évaluée" (not rated).
- **Corpus stats**: the *Yearly Abalone Arena* tournament now counts, every
  game included, even abandoned ones (93), plus the reference games — 4,574
  games in all. The page title and the library header are now computed
  instead of hard-coded.
- **Découverte** (7 marbles a side, the Kids mode board) in the Play menu,
  still excluded from random draws.
- 78 unit tests (41 in v2.47).

### Fixed
- The French Daisy card called it "the only unbalanced variant in the game".
  Wrong: **Domination** has no colour-swapping symmetry either — and that
  alone isn't an imbalance, its 33 real games split 16 to 17. Commit
  `b1182f3c`'s message keeps the error; this changelog is authoritative.
- The variants documentation claimed 23 layouts in the Play menu while it had
  22 (Découverte was missing).

## [v2.47]

### Added
- **Local notifications**: "your turn" and game-over, sent only while the
  tab is in the background. The matching settings panel used to save
  nothing and never actually triggered anything; preferences now persist
  for real.
- **Menu swipe on phone**: swiping right opens the menu, left closes it
  (reversed in Arabic/Hebrew). Only recognised outside zones that already
  handle their own drag gestures (3D board, augmented reality, photo
  calibration, puzzles, cropping).
- **Fixed and expanded PlayStrategy tournament import**: PlayStrategy's
  notation is not Abalassembly's — the previous importer stored raw moves
  believing otherwise, so no imported game replayed past its first move. A
  converter checked three times per move (legality, position, notation)
  fixes the import. Other players' imported games no longer affect personal
  stats, and the import finally respects the colour the user actually
  played. The *Yearly Abalone Arena* (PlayStrategy, 90 games) ships as the
  first dataset verified through this path.
- **Engine unit tests** (`node --test`): 41 tests covering rules, both
  sides, board detection and game import, run on every push by CI — which
  until now only ran integrity checks (syntax, embedded data, puzzle
  proofs).
- CI security (OpenSSF Scorecard baseline): token permissions reduced to
  the minimum, actions pinned by commit hash, automated dependency updates
  (Dependabot) on both repos.
- `CITATION.cff`, this changelog, and a bug report template that always
  asks which colour was played — several real bugs in this release only
  showed up when playing white.

### Fixed
- **Opponent pieces selectable during the AI's turn**: the guard that
  blocks touching the opponent's pieces was only present on two of five
  ways to click a cell (canvas click, drag-and-drop); keyboard navigation,
  the 1D view and the Commentator mode board lacked it. The guard now
  lives inside `handleClick` itself.
- **Photo board detection**: the classifier separated board from marble by
  colour warmth, which assumes a wooden board — on a grey plastic board
  (the standard one), a single marble was missed on almost every photo.
  Replaced with colour distance to the image's median RGB, with a two-pass
  split for games where both marble colours are present.
- A public event name (`gameOver`) damaged by an earlier encapsulation
  pass, which had replaced the name inside the string literal itself.
- `APGN.md` renamed to `APGN.fr.md` (the suffix convention already used
  elsewhere in the docs); in passing, `README.en.md` linked to the French
  specification instead of the English one.

## [v2.46]

### Added
- **Alitration variant**, playable. Found on onlineabalone.wordpress.com;
  the position was verified by replaying a real 122-ply MiGs game through to
  its conclusion before integration.
- **Principal variation** on the move hint: the opponent's likely reply is
  shown, honestly bounded to the depth actually searched.
- **`docs/Variants`**: what is playable versus merely documented, across the
  three places on the site that describe variants.
- **`docs/Function glossary`**: 1,236 functions extracted from the real
  code, sorted by letter with their section.
- **`tablebase/generate-3v3.js`**: self-contained 3v3 solver.

### Changed
- The 21 starting layouts moved to a dropdown (previously individual
  buttons); the layout preview is larger.
- Progressive encapsulation of global state behind an explicit interface:
  `GameMode`, `HumanColor`, `CurrentTurn`, `CapturedByBlack`,
  `CapturedByWhite`, `MoveCount`, `GameOver`. `board` was deliberately left
  out — see `RECOVERY.en.md` for the figures behind that decision.
- Documentation reorganised into `docs-fr/` and `docs-en/`, explicit suffixes.

### Fixed
- **1D view**: now flips correctly when the human plays white. The standard
  layout puts black at the bottom; the display stayed fixed, so it was right
  for a black player and upside-down for a white one.
- **Undo impossible as white**: `requestUndo()` compared against a hardcoded
  `'black'`. A human playing white against the AI was told "only you can
  request an undo" — while being the player.
- **Train-the-Trainer certificate threshold**: the 6 sessions now genuinely
  count, alongside the assessment.
- Faster comparison against the 418,595 historical fingerprints (index
  access instead of text-key lookup), with no dependency added.
- A code comment wrongly claimed `tablebase/tb-3v2.json` did not exist. The
  file does exist (243 KB): it's the source `tools/check-embedded.js` reads,
  and its base64-encoded copy inside `index.html` is the one actually used
  at runtime. The comment now describes both forms and why they coexist.

- **Brain Gym, "Edge Mate" exercise** (12th exercise): find the move that
  wins immediately by ejection, generated by geometry (54 outward
  directions × 3 sumito shapes = 162 patterns) and validated one by one by
  the engine before being offered — no position written by hand.

## [v2.45]

- Pattern detector in the evaluation curve.

## [v2.44]

- Korean Daisy and Anglattack variants.

## [v2.43]

- Live game: integrated subsection.

---

*Versions before v2.43 are not restated here: their detail lives in the
GitHub Releases and the commit history.*
