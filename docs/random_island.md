# A new island every game

> Working notes, written along the way. They show how I got here, and may not match where the project ended.

An idea from December 2026, not built yet: start every game with a random island seed instead of the one fixed seed, so a second game gets a new map. It needs more thinking.

## The problem: most islands don't work

A seed only works if every monster gets a lair. At `LAIR_SEED = 2`, 10 of the seeds 1 to 100 work: 4, 12, 18, 41, 60, 68, 69, 70, 86 and 100. For the other 90, this is what it would take:

| What the seed needs | Seeds |
|---|---|
| Better sharing of the lairs: a second pass that puts each homeless monster into a lair that fits it | 15 |
| Also a neighbouring terrain (snow and mountain, sea and beach ...) | 56 |
| Also any terrain | 19 |

The homeless ones are nearly always the mountain and snow monsters of the middle levels: ice bear, ice giant, wolf, imp, titan, jotun and troll. The island is gentle in the south and wild in the north, and the realms open from the south, so most islands only have high ground in the last realms, where the lair levels are far above these monsters.

## Two ways

- **Make every seed work:** better sharing plus a terrain fallback, a guessed 50-80 bytes. A fifth of the islands would get an ice bear in the jungle or a titan on the beach.
- **Reroll:** at the start of a new game, roll random seeds until one passes the lair check. About 10 tries, 2-3 seconds before the first frame if the rejected seeds skip the light map, a guessed 30-40 bytes. With the better sharing it would be about 1 try in 4. This keeps the game's character.

## What else it needs

- **The seed in the save** (about 10 bytes), or a reload builds a new island under the saved lairs. Until now the save holds only what the player changed.
- **A new seed whenever a new game starts:** after the save is cleared, and maybe on "Offer again to restart" after the win.
- **Testing many islands:** nobody has looked at the islands players would get. The bot in `make play` could play a few hundred random islands, with the island seed taken from the bot's replay seed so a failed island can be replayed.
- **The docs:** TRICKS.md says the game ships one fixed seed, and that only that island was checked.

## Open questions

- Does it add enough replayability? The island, the lair spots and which monsters live where change, but the realm order, lair levels, temples and monsters stay the same.
- Some random islands will look worse than the hand-picked one. Should the check also look at the shape, like the land in each realm?
- Seed 13 looked best with the home in the top right corner of the first realm (tried as `HOME_QUARTER = 1` next to `HOME_REALM`). With random islands, should the home's place follow the island?

## Debug keys for looking at islands

Tried in debug.js: Page Up and Page Down step the seed to the next one that works, and log every seed tried to the console. They are only read in a running game, not on the title. Show `seed` on the debug help line too.

```js
if (engineKeyWasPressed(33)) debugSeedStep(1);
if (engineKeyWasPressed(34)) debugSeedStep(-1);

// The seeds skipped get no light map, as it's slow: the one kept builds its own when it's drawn
function debugSeedStep(step) {
	do {
		seed += step;
		console.log("seed", seed);
		lightMapKey = lightMapSettingsKey();
		lairs = [];
		lairsCreate();
	} while (MONSTERS.some((_, kind) => !lairs.some((l) => l.choices?.some((choice) => choice[0] == kind))));
	lightMapKey = "";
}
```
