# Zip size ideas

Ideas kept in reserve for when the zip runs over. Savings are measured as the gzip of the minified build
(`tools/inline.cjs` + uglify) unless noted. Roadroller compresses better, so real zip savings are usually a bit
smaller: roughly 80% of the gzip number.

## Ready to use

### Key numbers instead of key names, about 20 bytes

`e.keyCode` instead of `e.key` / `e.code`: `keys[37]` instead of `keys["ArrowLeft"]`, 32 for Space, 27 for Esc,
77 for M. And the movement in two lines instead of six `if`s:

```js
const keys = engine.keys;
let dx = step * ((keys[39] | 0) - (keys[37] | 0)),
	dy = step * ((keys[40] | 0) - (keys[38] | 0));
// Holding Space keeps the facing, so you can back away while still hitting what's in front
if (dx && !keys[32]) this.dir = Math.sign(dx);
```

Measured: 15 gzip bytes for the numbers alone, 24 with the shorter movement.

- **Readable:** name them (`KEY_LEFT = 37` ...). The inline step makes named numeric constants free.
- **Layouts:** key numbers follow the letter, not the position, so map both WASD and ZQSD to the arrows
  (`{ 87: 38, 90: 38, 65: 37, 81: 37, 83: 40, 68: 39 }`). On QWERTY, Z and Q then also move, which is harmless.
- **`keyCode` is deprecated**, but every browser still supports it.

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

- **Generated monster palettes** (seeded per kind: hue, saturation, contrast, tint), about 30-50 bytes: the
  hand-picked palettes look much better.
- **Dropping the lair "no shared palette" check**, about 35 bytes: two different monsters must never share a palette
  on screen.
- **`var` instead of `const`** so uglify inlines more: 18 bytes bigger. The inline step does this properly.
- **Mirroring symmetric tiles:** only 5 of 28 tiles are symmetric.
- **Dropping the duplicate "Sea" in `LAIR_NAMES`:** bigger.
- **`easeLinear` as `tween`'s default:** no change.

## Already done

- The tileset ships as JS data, only the used tiles (`tools/tiles.cjs`): -668 bytes. Stored column by column: about
  -35 more.
- Numeric top-level constants inlined before uglify (`tools/inline.cjs`): about -450 gzip bytes.
- Monster damage derived as 1 / the hp multiplier, the extreme palette a constant (`PAL_SHADOW`) instead of a column,
  `engineRemove`, no `setBgFunction`.
- Shorter sound numbers, palette and terrain colours cut from 6 to 3 hex digits, dead tuning branches in island.js,
  `passes=3` in uglify, the trimmed audio code.

JSDoc types cost nothing: comments are stripped, and type-cast parentheses are removed by uglify. `globals.d.ts`
isn't part of the build (only `*.js` files are concatenated).
