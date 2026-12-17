# Temple of Knowledge and wild mode: notes

Findings from simulating lair visits in node (November 2026, LAIR_LEVELS `1, 2, 4, 7, 14, 32, 68, 300, 1200`, fixed
seed). Kept for later tuning. The book counts each of the 140 monster versions (35 kinds × 4 versions) once killed.

## Normal play: 69 of 140 can be met

3,000 random visits to every lair met only 69. The rest can't appear on this island:

- **Each lair has a fixed choice of 2–4 kinds** from the seed (its personality). With 32 lairs, many kinds are never
  chosen: no skeletons, ogres, treants, trolls, sea serpents or mists anywhere.
- **Each realm covers a band of levels**, from a quarter of its lair level up to its lair level. Versions in the gaps,
  or above the top, can't appear. The legendary jotun starts at 1,800, but realm 9 lairs reach about 1,560.
- **Lairs that want no shooters never get legendaries**, as every legendary shoots.

Terrains are uneven over the realms: grass only in realms 1–4 (levels up to 7), no water in realms 8–9, mountain from
realm 5 and snow from realm 7.

## Wild mode (after the first visit to the Temple of Victory)

Updated December 2026, with 37 kinds (148 versions), 35 lairs and the fixed seed.

**Which monsters:** each lair picks 2–4 kinds from all that live on its terrain, at any of their levels, shooters
allowed. It keeps those kinds until it's cleared, but picks new versions on every visit. Every visit has 8 monsters, and
nearly always one legendary. The player's levels don't matter, so all 148 versions can turn up right after winning.

**How strong:** the picked levels are then scaled, keeping their proportions, so together they are about

`LAIR_WILD * (1 + wild lairs cleared / LAIR_WILD_SLOW) ** 2 * lair level ** LAIR_WILD_SPREAD`

- **540** (`LAIR_WILD`) is the difficulty at the win: about 3 minutes for a lair in the last realm with 20 levels in
  each stat, if every swing hits one monster.
- **40** (`LAIR_WILD_SLOW`): higher gets harder more slowly. At 40 clears the monsters are 4 times as strong as at the
  win, at 100 about 12 times and at 200 36 times.
- **0.2** (`LAIR_WILD_SPREAD`): the first realm's monsters are about a quarter as strong as the last realm's.

Tried before:

- **Following the player's stats:** levelling up only made the monsters stronger.
- **360, and 3% harder per lair cleared:** too easy at 0, fair to a little hard at 100, impossible at 200. It
  compounds, but health only grows evenly with its level, so in the end every shot kills.

Simulated from 20 levels in each stat, clearing all lairs in turn and spending the gold evenly. The last monster killed
drops several sacks, so the order matters a lot: the first number is for killing the strongest last, the second for any
order (debug key 3 pays like that). Kill time and shots are for a lair in the last realm; a big shot is a single one, not
one of three, from a typical monster there:

| Cleared | Levels in each stat | Kill time | A big shot takes |
|---|---|---|---|
| 0 | 20 | 188 s | 33% of max health |
| 50 | 107 / 68 | 55 / 126 s | 33 / 51% |
| 100 | 212 / 122 | 36 / 105 s | 41 / 71% |
| 200 | 535 / 284 | 18 / 61 s | 47 / 89% |
| 300 | 1004 / 497 | 10 / 41 s | 51 / 100% |

The strongest monster's big shot kills from full health at every count, so it must be dodged. The count of cleared lairs
is saved, and shown after WILD in the dev build only.

The feedback on 360 and 3% above came from saves made with debug key 3 while it paid too little gold in wild mode, so it
was harder than in real play.

### Filling the book

From empty, clearing all 35 lairs in turn, with every monster met counted as killed (200 runs):

| Versions | Visits, median | 10–90% of runs |
|---|---|---|
| 100 | 42 | 36–49 |
| 130 | 99 | 80–116 |
| 140 | 160 | 125–196 |
| 147 | 360 | 254–567 |
| 148 | 480 | 319–879 |

A kill also counts in a lair that isn't cleared, and leaving without clearing doesn't make wild mode harder.

### The hardest to find

Visits on average to meet each one, from 140,000 wild visits spread evenly over the lairs:

| Monster | Terrain | Visits |
|---|---|---|
| ice giant | snow | ~230 |
| ice bear | snow | ~225 |
| fire demon | mountain | ~220 |
| gold demon | grass | ~200 |
| legendary ice bear | snow | ~190 |
| legendary ice giant | snow | ~185 |
| ogre | grass | ~185 |
| legendary ogre | grass | ~165 |
| imp | mountain, snow | ~110 |

Why:

- **Few lairs have their terrain:** 4 each for snow and grass and 5 for mountain, against 13 for sea and 9 for jungle.
  The top kinds live on only one of these.
- **Normal versions are the rarest:** a kind's level is picked evenly from 1 to 24 times its start level, and only the
  lowest part of that (below 2 times) is normal.
- **Legendaries:** at most one per visit, so a kind's legendary competes with those of the lair's other kinds.

## Ideas tried, not built

From November 2026, when the monsters found in wild mode still depended on the player's levels.

- **Target missing versions** (about 40–60 bytes): in wild mode each kind only appears as a version not killed yet,
  at a level in that version's range, and finished kinds stop appearing. The whole book then takes about 115 visits
  at 230 levels (~114 to 140, ~95 to 130). At 150 levels it stalls at 139, as the kraken still needs the levels.
- **All of the terrain's kinds on each wild visit**, instead of 2–4: worse. The three shooter slots fill with ordinary
  shooters first, so legendaries hardly ever appear.

Kept as it is on purpose: the book can be finished in theory, but in practice nobody will.
