# Zip size ideas

Ideas kept in reserve for when the zip runs over. Savings are measured as the gzip of the minified build
(`tools/inline.cjs` + uglify) unless noted. Roadroller compresses better, so real zip savings are usually a bit
smaller: roughly 80% of the gzip number.

## Ready to use

### Round the sound numbers, about 41 bytes (measured)

Values that are close to a round one, or to one another sound already uses, snapped to it. Measured 2026-12-01 with
roadroller at fixed settings (17,406 → 17,365). Mostly too small to hear: frequencies move 3% at most (half a
semitone), timings by a few hundredths of a second.

- [gameeffects.js](src/js/gameeffects.js):
  - swing: attack and release `0.04` → `0.05`
  - ping: volume `1.04` → `1`, shapeCurve `2.2` → `2`
  - explode: frequency `802` → `800`, shapeCurve `4.59` → `5`, delay `.21` → `.2`, sustainVolume `.31` → `.3`
  - pickup: frequency `118` → `120`, sustain `.28` → `.3`, release `.41` → `.4`, deltaSlide `-162` → `-160`, pitchJump
    `-109` → `-110`, sustainVolume `.51` → `.5`, decay `.27` → `.3`, tremolo `.06` → `.05`, filter `496` → `500`
  - appear: frequency `336` → `340`, sustain `0.21` → `0.2`, shapeCurve `2.1` → `2`, deltaSlide `-22` → `-20`,
    sustainVolume `0.77` → `0.8`, decay `0.12` → `0.1`
  - player hurt: frequency `174` → `170`, release `.04` → `.05`, shapeCurve `1.777` → `1.8`
  - enter and leave: release `0.29` → `0.3`, filter `-3402` → `-3400`
- `MONSTER_VOICES` in [monsters.js](src/js/monsters.js):
  - 0 squawk: sustain and release `0.13` → `0.12`, pitchJumpTime `0.11` → `0.12`
  - 1 growl: release `.21` → `.2`, delay `.035` → `.03`, sustainVolume `.96` → `1`
  - 3 groan: release `0.12` → `0.1`
  - 4 bat: volume `2.05` → `2`, frequency `2666` → `2700`, bitCrush `.06` → `.05`, sustainVolume `.62` → `.6`, tremolo
    `.21` → `.2`, filter `-1560` → `-1500`
  - 5 croak: frequency `219` → `220`, modulation `31` → `30`, tremolo `.69` → `.7`

### Fewer hex digits in the palettes, about 44 bytes (measured), look at it first

Every hex digit in `PALETTES` ([_palette.js](src/js/_palette.js)) and the terrain colours ([island.js](src/js/island.js))
snapped to 0, 1, 3, 5, 7, 9, b, d or f: each channel moves at most 1 of 16 steps. Measured on top of the sound rounding
(17,365 → 17,321). The other sets tried saved 29-30 (even digits plus f; odd digits plus 0; even digits plus d and f).
Ties round up, so every changed colour gets a little brighter. Rounding some down instead would balance that at about
the same saving (not measured).

| Palette | Now | Snapped |
|---|---|---|
| 0 green | de9 9a4 341 | df9 9b5 351 |
| 1 red | fcc c45 411 | fdd d55 511 |
| 2 blue | abf 25a 006 | bbf 35b 007 |
| 3 purple | ece 75b 424 | fdf 75b 535 |
| 4 yellow | ff8 ed3 880 | ff9 fd3 990 |
| 5 grey | bbb 777 333 | (same) |
| 6 fire | fb8 d63 831 | fb9 d73 931 |
| 7 brown | db8 853 321 | db9 953 331 |
| 8 ice | fff 9ce 479 | fff 9df 579 |
| 9 bone | ffd dc9 764 | ffd dd9 775 |
| 10 sea | 9ed 398 132 | 9fd 399 133 |
| 11 gold | fe9 d92 740 | ff9 d93 750 |
| 12 hit, 13 black | | (same) |
| 14 pink | fcd b6a 634 | fdd b7b 735 |
| 15 cyan | aef 49c 136 | bff 59d 137 |
| 16 bright gold | fff ff8 db4 | fff ff9 db5 |
| 17 player | fca e3c 516 | fdb f3d 517 |
| terrain | 158 39b ec8 5a5 263 888 ddd fff | 159 39b fd9 5b5 373 999 ddd fff |

### Compact hand-picked colours, maybe 50-80 bytes (estimated)

The `PALETTES` hex string compresses badly (random hex). Each palette could instead be a hue and saturation,
expanded to three `hsl(h,s%,l%)` shades at fixed lightness steps, as the temples already do
(`[80, 55, 25].map((l) => hsl(...))`). Keeps a hand-picked colour per palette, but palettes whose shades aren't evenly
spaced (ice, bone, the logo) need retuning or a lightness of their own. Check it against the current colours with a
comparison sheet before deciding: the hand-made palettes look much better than generated ones.

## Lossy, only if needed

- **One blur for the island's lighting** (no fine blur, peak keeping or valley darkening): about 59 bytes (old
  measure). Softer shading.
- **Drop the hp × column in `MONSTERS`** and derive it from size or level: about 30 bytes (half of an old measure
  for two columns; the damage column is already derived from it). Loses per-monster balance.
- **Fewer digits in tuning constants**, like `0.175` (lair placement) or `0.65`/`0.2` (the island's noisy alpha). A
  few bytes each, and some values were picked on purpose.

Measured and too small to bother: no domain warp (27, and it makes a new island), flat terrain alpha (23), plain
camera easing (19), one fog noise layer (6).

## Big and risky, only near the end

- **Property mangling, maybe 100-300 bytes:** `uglifyjs --mangle-props` can rename object properties
  (`sampleChannels`, `attackTime`, `keysLast`, `camZone` ...). But `tween()` takes property names as strings
  (`"zoom"`, `"fade"`, `"boom"`), and DOM/API names must not be renamed, so it needs a careful list of names to keep,
  and mistakes fail silently.
- **Functions instead of classes, at most about 100-200 bytes:** `this.` appears about 250 times in the minified
  build, but compression already handles the repetition well. Closures could let the mangler shorten private
  fields, but fields other code reads (`x`, `y`, `pal`, `flash` ...) must stay properties. A big refactor for a small
  win.

## Tried and rejected

- **`rand(to, from)` for the "a + Math.random() * b" patterns:** about 23 bytes on its own, but nothing on top of the
  `Math` aliases (both save the same "Math.random" text).

- **Generated monster palettes** (seeded per kind: hue, saturation, contrast, tint), about 30-50 bytes: the
  hand-picked palettes look much better.
- **Dropping the lair "no shared palette" check**, about 35 bytes: two different monsters must never share a palette
  on screen.
- **`var` instead of `const`** so uglify inlines more: 18 bytes bigger. The inline step does this properly.
- **Mirroring symmetric tiles:** only 5 of 28 tiles are symmetric.
- **Dropping the duplicate "Sea" in `LAIR_NAMES`:** bigger.
- **`easeLinear` as `tween`'s default:** no change.

## Already done

- Keys as `keyCode` numbers (named `KEY_` constants, WASD and ZQSD mapped to the arrows) and the movement in two lines,
  and `const { min, max, floor, random } = Math` instead of the `Math.` prefix: about 34 bytes together (roadroller,
  fixed settings). Aliasing more names than those four made it bigger again.

- The tileset ships as JS data, only the used tiles (`tools/tiles.cjs`): -668 bytes. Stored column by column: about
  -35 more.
- Numeric top-level constants inlined before uglify (`tools/inline.cjs`): about -450 gzip bytes.
- Monster damage derived as 1 / the hp multiplier, the elite palette a constant (`PAL_SHADOW`) instead of a column,
  `engineRemove`, no `setBgFunction`.
- Shorter sound numbers, palette and terrain colours cut from 6 to 3 hex digits, dead tuning branches in island.js,
  `passes=3` in uglify, the trimmed audio code.

JSDoc types cost nothing: comments are stripped, and type-cast parentheses are removed by uglify. `globals.d.ts`
isn't part of the build (only `*.js` files are concatenated).
