# Zip size ideas

> Working notes, written along the way. They show how I got here, and may not match where the project ended.

Ideas kept in reserve for when the zip runs over. Savings are measured as the gzip of the minified build (`tools/inline.cjs` + uglify) unless noted. Roadroller compresses better, so real zip savings are usually a bit smaller: roughly 80% of the gzip number.

## Lossy, only if needed

- **No home screen icon:** about 66 bytes (measured 2026-12-28).
- **One blur for the island's lighting** (no fine blur, peak keeping or valley darkening): 33-43 bytes. Softer shading.
- **Simpler sounds** (measured 2026-12-21 and 2026-12-28): no echo (`delay`) 33, no pitch jump 19-26, no stereo 25-27.
- **Round the monsters' speed to 0.1, 0.2 or 0.3 and their health to 0.7, 1 or 1.4:** about 25 bytes and no new code (measured 2026-12-21, with roadroller). Values end up typically 12-20% off, and fast monsters stay fast.
- **Calculate the monsters' health from their speed** (`0.46 / speed ** 0.4`), so slow ones are tough: about 16 bytes, or 34 with the speeds rounded as above. Loses the per-monster balance.
- **Fewer digits in tuning constants**, like `0.175` (lair placement) or `0.65`/`0.2` (the island's noisy alpha). A few bytes each, and some values were picked on purpose.

Measured and too small to bother: no domain warp (27, and it makes a new island), flat terrain alpha (23), plain camera easing (19), one fog noise layer (6).

## Works, but not in the build

- **Searching for the best order of the functions** (2026-12-27): 19-33 bytes, with no change to the source. Four 70-second searches took the real zip from 13,242 to 13,209, 13,211, 13,219 and 13,223. Roadroller predicts code from what came just before it, so the order matters, and JavaScript doesn't care about the order of function declarations. After uglify, move 1-6 neighbouring functions to a random place, keep the order if roadroller's library estimates it as no bigger (`makeDecoder().estimateLength()`), and repeat: about 330 tries in 70 seconds. It was still improving when the time ran out. The best order changes with the code, so it has to run in every zip build. The packed result hasn't been played.
- **A hard golf pass** (2026-12-28, tried in a copy): 99 bytes, real zip 12,624 to 12,525. It draws the same, makes the same lairs and plays the same bot games. Not worth the messier code while there are bytes free. The parts, estimated with roadroller's library:
  - Start values as class fields, `Monster` and `Player` methods used only once folded into `update`, and shorter sound code: 56.
  - The temple and HUD drawing as fewer, longer functions: 41.
  - The columns of `MONSTERS` in another order (speed, hp, tile, size, palette, level, voice, terrains, name): 13.
  - Another order of the tiles, found by searching: 12, or 23 if the monsters' tiles move too, which changes their voices. Not in the 99, and neither is the function order above.
  - With the icon, the fine blur, the echo, the pitch jump, the stereo and the loading of older saves gone too: 12,332. Only the size of that was tested.

## Tried and rejected

- **Cleaning up the golfed code** (2026-12-27, tried in a copy, average of 16 function orders): about 80 bytes bigger in all, which put the real zip 9 bytes over the limit. Clearer single tricks and no `&&` as a value +8, `if`s and small functions instead of nested `?:` +58 (the click logic alone +36, the hint texts 0), `undefined`, `true` and `false` instead of 0 and 1 +28. Full names instead of one-letter ones, tried alone, +7: uglify shortens them anyway. So here the golfing earns its place, except for the short names.
- **Another order of the build tools** (2026-12-25, estimates from roadroller's library): uglify twice +2, Closure before the inlining +11, Closure twice +40, uglify before Closure and again after +39, Closure last over +300.
- **Uglify's other options** (2026-12-25, about 60 tried, estimates): most change nothing. `unsafe_math` about -16, but it reorders calculations, and the island and lairs are generated from their exact results. `inline=3`, `arrows=false`, `conditionals=false` and `keep_fnames` -4 to -10, too little to trust.
- **Functions instead of classes** (2026-12-25, tried on the player): about 30 bytes bigger. The minified code got shorter but packed worse, see [TRICKS.md](TRICKS.md). De-classing everything wasn't tried, but is unlikely to win: `this.` is almost free after compression, and `update`, `draw` and the other overridden methods would need a replacement.
- **Palettes as a hue and a saturation** instead of three colours each (2026-12-21): only about 9 bytes, not the 50-80 I had guessed.
- **Golf tricks that made the real zip bigger** (2026-12-15), as roadroller already handles repeated code well: the monster and voice tables as strings (+37), a short alias for `localStorage` (+13), a `fillRect` helper with the colour (+11), the health bar as a loop (+12), a helper for deleting the save and reloading (+8), more `Math` aliases (+4 to +8), arrow functions for all functions (+8).
- **More golf tricks that made it bigger** (2026-12-28, estimates): `MUSIC_RHYTHMS` as strings (+3), a helper for the 12 `random() - 0.5` (+15), the held notes in the music made with `map` (+20).
- **`null` as 0,** like `true` and `false`: breaks the music, where `null` is no note and 0 is a note.

- **`rand(to, from)` for the "a + Math.random() * b" patterns:** about 23 bytes on its own, but nothing on top of the `Math` aliases (both save the same "Math.random" text).

- **Generated monster palettes** (seeded per kind: hue, saturation, contrast, tint), about 30-50 bytes: the hand-picked palettes look much better.
- **Dropping the lair "no shared palette" check**, about 35 bytes: two different monsters must never share a palette on screen.
- **`var` instead of `const`** so uglify inlines more: 18 bytes bigger. The inline step does this properly.
- **Mirroring symmetric tiles:** only 5 of 28 tiles are symmetric.
- **Dropping the duplicate "Sea" in `LAIR_NAMES`:** bigger.
- **`easeLinear` as `tween`'s default:** no change.

### Monsters from a lucky seed (2026-12-21)

A fun one. It hardly matters if a monster has 37 or 38 hp, so keep its name, level and sprite, and let a seeded random generator roll the rest. Then try as many seeds as possible, and ship the one that lands closest to the hand-made table. The savings are estimated with roadroller, so close to real zip bytes.

| Rolled from the seed | Saves | The catch |
|---|---|---|
| health, speed | 47 bytes | see below |
| + size | 72 | only loosely follows the level |
| + voice | 92 | random hurt sounds |
| + palette | 116 | gold demons that aren't gold |
| + terrain | 145 | sharks on the mountains |

I tried 900 million seeds for health and speed. With the best one a typical value is still 37% off, and 13 of the 37 monsters have a value that is off by more than half: the bat gets half its speed, and the octopus twice.

**Why it can't work:** the generator's seed is 32 bits, and those bits have to steer 74 numbers, less than half a bit each. Getting them all within 20% would take very roughly 2^130 seeds. A longer seed could do it, but would then cost as much as the table. A seed can't hold more information than its own digits.

The good half of the idea is that the exact numbers don't matter. Rounding uses that directly, see "Lossy, only if needed". And where any roll will do, like the island, the lairs and the music, a seed is still the best trick in the game.

**The other hand-written data** (checked the same day): the idea already works where almost any value will do, like the island, `LAIR_SEED`, the music and the monster voices. What's left is tuned or hand-picked, and small: monster size as a formula of the level (`0.83 * level ** 0.225`, typically 18% off) saves about 15 bytes, `LAIR_LEVELS` as `2.7 ** step` about 11, and rhythms rolled by each song's seed instead of `MUSIC_RHYTHMS` about 6. The palettes and sound effects carry too much of the look and sound.

## Already done

- 2026-12-25, burst pixels as small creatures in 3D, all falling: about 35 bytes smaller (real zip 13,250 to 13,217), as the engine already does shadows and depth sorting. A one-pass bubble sort instead of `.sort()` isn't worth it: sorting 1,000 objects takes about 0.4 ms a frame.
- 2026-12-25, uglify's `sequences` back on, as Closure now runs first: about 19 bytes (mean of 8 real builds, smaller in 7).
- 2026-12-25, Closure Compiler before uglify, in SIMPLE mode: about 80 bytes (real zip 13,304 to 13,224). See TRICKS.md.
- 2026-12-21, about 390 bytes together (real zip 13,282 to 12,888): the light map and its blurs built with `map`, without clamping at the edges (a margin hides them), 111. Sounds as functions instead of a class, 60. One blend of four corners for the noise and the light map, and one smoothstep, 56. The title and the island draw their pixels with the same function, 55. The random generator as a function instead of a class, 33. The game's key handler as `onkeydown`, 16. Uglify's `inline=1,sequences=false`, 68: inlining everything it can makes the code shorter, but the zip bigger.
- Property mangling, and the build tricks of 2026-12-15 (names.cjs, roadroller contexts, `hoist_funs`): see TRICKS.md.
- Keys as `keyCode` numbers (named `KEY_` constants, WASD and ZQSD mapped to the arrows) and the movement in two lines, and `const { min, max, floor, random } = Math` instead of the `Math.` prefix: about 34 bytes together (roadroller, fixed settings). Aliasing more names than those four made it bigger again.

- The tileset ships as JS data, only the used tiles (`tools/tiles.cjs`): -668 bytes. Stored column by column: about -35 more.
- Numeric top-level constants inlined before uglify (`tools/inline.cjs`): about -450 gzip bytes.
- Monster damage derived as 1 / the hp multiplier, the elite palette a constant (`PAL_SHADOW`) instead of a column, `engineRemove`, no `setBgFunction`.
- Sound numbers rounded (about 41 bytes) and palette and terrain hex digits snapped to 0, 1, 3, 5, 7, 9, b, d, f (about 44 bytes, ties rounded up so changed colours got a little brighter). Measured with roadroller, fixed settings.
- Shorter sound numbers, palette and terrain colours cut from 6 to 3 hex digits, dead tuning branches in island.js, `passes=3` in uglify, the trimmed audio code.

JSDoc types cost nothing: comments are stripped, and type-cast parentheses are removed by uglify. `globals.d.ts` isn't part of the build (only `*.js` files are concatenated).
