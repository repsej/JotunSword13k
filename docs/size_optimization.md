# Zip size ideas

> Working notes, written along the way. They show how I got here, and may not match where the project ended.

Ideas kept in reserve for when the zip runs over. Savings are measured as the gzip of the minified build (`tools/inline.cjs` + uglify) unless noted. Roadroller compresses better, so real zip savings are usually a bit smaller: roughly 80% of the gzip number.

## Ready to use

### Code golf, about 83 bytes together (real zip, measured 2026-12-15)

Measured on the minified code, not played yet.

- **One bilinear blend and one smoothstep, about 38 bytes:** `smoothNoise` and `sampleMap` both blend four corners, so they can share a function that takes a "get the value at (x, y)" function. `easeInOut` becomes `t * t * (3 - 2 * t)`, which the noise then uses too. Fades and zooms ease very slightly differently. It runs per pixel, so check that zooming stays smooth. The smoothstep alone: about 17.
- **Tweens removed with `filter`** instead of the two backwards loops with `splice`, about 20 bytes.
- **`blurHeights` as one pass called twice,** about 14 bytes: it blurs along the rows and writes the result turned on its side, so the second call blurs the columns and turns it back.

### Closure Compiler before uglify, about 39 bytes (real zip, measured 2026-12-15)

ADVANCED mode. Autoplay passes. It needs the tile string hidden behind a call (Closure pastes it in three times otherwise), and `game`, `x`, `y`, `Z`, `F` and `B` declared as externs. A new dependency and a more fragile build.

### Compact hand-picked colours, maybe 50-80 bytes (estimated)

The `PALETTES` hex string compresses badly (random hex). Each palette could instead be a hue and saturation, expanded to three `hsl(h,s%,l%)` shades at fixed lightness steps, as the temples already do (`[80, 55, 25].map((l) => hsl(...))`). Keeps a hand-picked colour per palette, but palettes whose shades aren't evenly spaced (ice, bone, the logo) need retuning or a lightness of their own. Check it against the current colours with a comparison sheet before deciding: the hand-made palettes look much better than generated ones.

## Lossy, only if needed

- **One blur for the island's lighting** (no fine blur, peak keeping or valley darkening): about 59 bytes (old measure). Softer shading.
- **Drop the hp × column in `MONSTERS`** and derive it from size or level: about 30 bytes (half of an old measure for two columns; the damage column is already derived from it). Loses per-monster balance.
- **Fewer digits in tuning constants**, like `0.175` (lair placement) or `0.65`/`0.2` (the island's noisy alpha). A few bytes each, and some values were picked on purpose.

Measured and too small to bother: no domain warp (27, and it makes a new island), flat terrain alpha (23), plain camera easing (19), one fog noise layer (6).

## Big and risky, only near the end

- **Functions instead of classes, at most about 100-200 bytes:** `this.` appears about 250 times in the minified build, but compression already handles the repetition well. Closures could let the mangler shorten private fields, but fields other code reads (`x`, `y`, `pal`, `flash` ...) must stay properties. A big refactor for a small win.

## Tried and rejected

- **Golf tricks that made the real zip bigger** (2026-12-15), as roadroller already handles repeated code well: the monster and voice tables as strings (+37), a short alias for `localStorage` (+13), a `fillRect` helper with the colour (+11), the health bar as a loop (+12), a helper for deleting the save and reloading (+8), more `Math` aliases (+4 to +8), arrow functions for all functions (+8).
- **`null` as 0,** like `true` and `false`: breaks the music, where `null` is no note and 0 is a note.

- **`rand(to, from)` for the "a + Math.random() * b" patterns:** about 23 bytes on its own, but nothing on top of the `Math` aliases (both save the same "Math.random" text).

- **Generated monster palettes** (seeded per kind: hue, saturation, contrast, tint), about 30-50 bytes: the hand-picked palettes look much better.
- **Dropping the lair "no shared palette" check**, about 35 bytes: two different monsters must never share a palette on screen.
- **`var` instead of `const`** so uglify inlines more: 18 bytes bigger. The inline step does this properly.
- **Mirroring symmetric tiles:** only 5 of 28 tiles are symmetric.
- **Dropping the duplicate "Sea" in `LAIR_NAMES`:** bigger.
- **`easeLinear` as `tween`'s default:** no change.

## Already done

- Property mangling, and the build tricks of 2026-12-15 (names.cjs, roadroller contexts, `hoist_funs`): see TRICKS.md.
- Keys as `keyCode` numbers (named `KEY_` constants, WASD and ZQSD mapped to the arrows) and the movement in two lines, and `const { min, max, floor, random } = Math` instead of the `Math.` prefix: about 34 bytes together (roadroller, fixed settings). Aliasing more names than those four made it bigger again.

- The tileset ships as JS data, only the used tiles (`tools/tiles.cjs`): -668 bytes. Stored column by column: about -35 more.
- Numeric top-level constants inlined before uglify (`tools/inline.cjs`): about -450 gzip bytes.
- Monster damage derived as 1 / the hp multiplier, the elite palette a constant (`PAL_SHADOW`) instead of a column, `engineRemove`, no `setBgFunction`.
- Sound numbers rounded (about 41 bytes) and palette and terrain hex digits snapped to 0, 1, 3, 5, 7, 9, b, d, f (about 44 bytes, ties rounded up so changed colours got a little brighter). Measured with roadroller, fixed settings.
- Shorter sound numbers, palette and terrain colours cut from 6 to 3 hex digits, dead tuning branches in island.js, `passes=3` in uglify, the trimmed audio code.

JSDoc types cost nothing: comments are stripped, and type-cast parentheses are removed by uglify. `globals.d.ts` isn't part of the build (only `*.js` files are concatenated).
