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

Each visit picks 2–4 kinds from all monsters of the lair's terrain, each at any level in its own range, shooters
allowed. The lair's budget level is its realm level plus the player's total stat levels, so a sea lair can give a
fish but the big water monsters need levels.

Filling the book from empty, visiting all 32 lairs in turn (every monster met counted as killed):

| Total stat levels | Visits to 100 | to 130 | to 139 | to 140 |
|---|---|---|---|---|
| 150 (about a winning run) | ~70 | ~280 | 530–1,830 | never: the legendary kraken needs ~230 levels |
| 230 | ~70 | ~280 | 990–1,940 | 3,500–16,000 |

Low-level monsters still come early: normal and hard versions turn up within the first ~70 visits.

### The hardest to find

Visits on average to meet each one, from 60,000 wild visits at 230 total stat levels:

| Monster | Start level | Visits |
|---|---|---|
| legendary kraken | 600 | ~3,300 |
| legendary elder treant | 660 | ~500 |
| legendary titan | 720 | ~410 |
| legendary ice bear | 108 | ~380 |
| legendary frost giant | 204 | ~350 |
| legendary skeleton | 12 | ~305 |
| legendary lich | 540 | ~305 |
| legendary ogre | 144 | ~290 |
| extreme ice bear | 45 | ~250 |
| legendary fish | 12 | ~250 |
| extreme frost giant | 85 | ~250 |

Why:

- **Legendary kraken:** water lairs only go up to level 72, so the budget barely reaches 600 at 230 levels, and the
  level roll must land in a narrow window. More levels make it much easier.
- **Snow and mountain kinds** (ice bear, frost giant, titan, skeleton, lich): few lairs have those terrains, and each
  visit picks only 2–4 of the kinds living there.
- **Legendaries:** at most one per visit, and only in a shooter slot, which ordinary shooters compete for.
- **Legendary fish and skeleton:** the kind must come up, the level roll must land in 12–24, and they need the visit's
  single legendary slot.

## Ideas tried, not built

- **Target missing versions** (about 40–60 bytes): in wild mode each kind only appears as a version not killed yet,
  at a level in that version's range, and finished kinds stop appearing. The whole book then takes about 115 visits
  at 230 levels (~114 to 140, ~95 to 130). At 150 levels it stalls at 139, as the kraken still needs the levels.
- **All of the terrain's kinds on each wild visit**, instead of 2–4: worse. The three shooter slots fill with ordinary
  shooters first, so legendaries hardly ever appear.

Kept as it is on purpose: the book can be finished in theory, but in practice nobody will.
