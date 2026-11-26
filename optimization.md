# Optimization ideas

Ideas on hold until device testing shows a real problem. Desktop runs at a solid 60 fps since the island moved to
ImageData and precomputed heights.

## Cache the rendered island

**Cost:** about 40-60 bytes in the zip (about 120 bytes of source).

**Win:** while playing (overview, zone or lair), the island's per-pixel loop stops running, since the camera stays
still. That leaves frame time for monsters and effects on slow phones, and saves battery and heat. Transitions don't
get faster: zooms (1 s) and fog reveals (3 s) still compute every pixel every frame, so the worst-case frame is the
same, it just happens less often.

**Why it works:** the island picture depends only on the camera (`cam.x`, `cam.y`, `cam.zoom`), the screen size and
the zones' fog `fade` values. The camera only moves in the `islandSetCam` tweens and on resize, and the fades only
change in the reveal tween. Walking doesn't move the camera. Nothing in the loop is animated over time.

**Code:** in `islandDraw` ([island.js](src/js/island.js)). The zone lines and lairs are drawn after it, so they
stay live:

```js
let islandKey, islandImg; // camera, size and fog fades of the island drawn last, and its pixels

const key = [cam.x, cam.y, cam.zoom, W, H, ...zones.map((z) => z.fade)].join();
if (key != islandKey) {
	islandKey = key;
	islandImg = islandPixels();
	// ... the existing per-pixel loop, writing into islandImg ...
}
drawPixels(ctx, islandImg);
```

## Build the light map over several frames

`buildLightMap` (heights, blurs, lighting) takes about 1 s. Measured in Node with the current settings:

| Screen (CSS pixels) | Time | Samples |
|---|---|---|
| Desktop 1920x1080 | ~1080 ms | 95k |
| Laptop 1440x900 | ~690 ms | 62k |
| Phone 412x915 | ~240 ms on a desktop CPU, probably 0.7-1.2 s on a phone | 21k |

**Already done:** the start-up build runs 99 ms after the title screen starts (`setTimeout` in `titleStart`), so the
title shows before the freeze instead of a blank page. The title still freezes for about a second right after it
appears.

**Still freezes:** every resize during the game rebuilds it. Dragging a window edge on desktop stutters the whole
drag. On phones: rotation, and maybe the address bar showing or hiding.

**Idea:** make `buildLightMap` a generator (`function*`) that yields after each row of heights. The height loop is
the slow part; the blurs and lighting at the end are quick.

- The title screen steps it a few ms per frame, e.g. `while (performance.now() - t < 8 && !gen.next().done);`.
  The title never freezes, and the build is done long before anyone clicks.
- `islandPrepare` finishes whatever is left in one go when the island is needed (a fast click, or a resize in the
  game).

**Cost:** about 100-150 bytes of source, 50-80 in the zip. Fixes the start-up freeze only. Fixing the resize freezes
too needs something to show while the new map builds (the old map, or fog), which is noticeably more code.

## Fewer noise octaves

**Cost:** 0 bytes (`OCTAVES` 10 -> 7 in `fbm`).

**Win:** about 30% fewer noise calls in `terrainHeight`. Since the precomputed heights, that's mostly the start-up
light map (`buildLightMap`), which can be slow on phones now that the viewport meta gives the canvas full resolution.

**Catch:** octaves 8-10 add at most about 1/128 of the height, invisible except up close. The terrain still changes
very slightly everywhere, so a lair right on a terrain border could change terrain, and so its monsters.

# Zip size ideas

Measured with uglify + zopfli as a stand-in for roadroller (which compresses better, so real savings are smaller).
Already done: `passes=3` in the uglify step and the trimmed audio code (Sound, playSamples, unused LittleJS parts),
about 340 bytes together in that measure.

## Palettes

Now: the `PALETTES` hex string costs about 235 bytes (random hex barely compresses), and the three palette columns
in `MONSTERS` about 65.

- **Compact hand-picked colours, about 85 bytes:** each palette as hue and saturation, expanded to three
  `hsl(h,s%,l%)` shades at fixed lightness steps (e.g. 85/55/20). Keeps control over every colour. Palettes whose
  shades aren't evenly spaced (ice, bone) need retuning.
- **Seed-generated per monster type, about 200-250 bytes:** hue spread by the golden angle (each type 137.5° on from
  the last), the hard version +120°, extreme = shadow, fixed lightness steps. Drops the palette columns, and the lair
  "no shared palette" filter too (about 20 more), since every type and version gets its own colour. But the hand
  tuning is lost: with 31 types, neighbouring hues are only about 12° apart, and hues can land near the grass or
  forest colours.
- **Drop the extreme column (always 10), about 6 bytes.** Hardly worth it.

### Preferred: picked hues for a few, seeded for the rest, strength by version (about 130-170 bytes)

The idea:
- **One optional hue column in `MONSTERS`** instead of the three palette columns. Some monsters get a hand-picked
  hue (the dodo purple, the bear brown, maybe the ice bear blue, the skeleton bone, the fish and eel sea, one colour
  per demon). The rest get a hue from their type index, spread by the golden angle so it's random-looking but fixed.
- **The version sets the saturation:** e.g. 25% normal (washed out), 55% hard, 90% extreme (strong), with fixed
  lightness steps for the light, mid and dark shades (`hsl()`). How strong the colour is shows how dangerous the
  monster is.
- **Extreme is no longer the dark shadow palette**, but the strongest colour.
- **Extreme monsters could flash one of their colours** (e.g. the mid shade pulsing in lightness, or towards white)
  to show how special they are. Cheap, since the colours are made per draw anyway: maybe 20-40 bytes.

Watch out for:
- **The fixed palettes stay:** the player's fire, the lair skulls (red, yellow, grey), the coin gold and the special
  ones. Only the 8 palettes used just by monsters go away.
- **Fire is the player's colour:** random hues should skip the orange band (about 15-40°), or a strong orange
  extreme looks like the player.
- **Brown, grey, bone and ice don't fit a saturation ramp:** brown is a dark orange, so a strong brown bear turns
  orange, and grey/bone/ice barely have a hue. Live with it, or let a picked entry give a lightness too (a few bytes).
- **Terrain:** strong greens blend into the grass and forest again. Skip green in the random hues, or use it only
  for picked ones.
- **The lair "no shared palette" filter can go** (about 20 bytes), since every type and version gets its own
  colour. Two random hues can still land close together.

Size: about -200 for the monster-only palettes and the columns, +60-80 for the hue column and the colour code, -20
for the filter.

## Best remaining wins (measured)

Without visible change, about 275 bytes:
- **Tileset: blank the unused tiles 3, 5, 7, 8** (gem, gem, house, pyramid; no code uses them): about 157. Plus
  **crop it to 255x45** (only the top 3 tile rows are used): about 33. Both in the xcf.
- **Dead tuning branches in island.js:** with the current values the fine light term is multiplied by
  `(1 - SHADE_COARSE_MIX)` = 0, the `PEAK_KEEP` check and the `WARP_FACTOR > 0` check never matter. Uglify doesn't
  fold them (not even as `const`), so remove them by hand: about 49. Removes those tuning knobs.
- **`console.log("SEED")` and the unused `new Date()` seed** ship in the build: about 37.

Lossy, the only ones worth it:
- **Drop the hp x and damage x columns in `MONSTERS`** (derive from size or level): about 67. Loses per-monster
  balance.
- **One blur for the lighting** (no fine blur, peak keeping or valley darkening): about 59. Softer shading.

Measured and too small to bother: no domain warp (27, and it makes a new island), flat terrain alpha (23), plain
camera easing (19), about 12 per monster type dropped, one fog noise layer (6), rounded sound parameters (3).

## Fewer digits in numbers, a few bytes (unmeasured)

Done: palette and terrain colours cut from 6 to 3 hex digits (about 57 + 10-20 bytes).

Same idea, not done yet:
- **ZzFX sound parameters** in [gameeffects.js](src/js/gameeffects.js) carry more precision than anyone can hear
  (`523.2511`, `4.59`, `-46.2` ...). Round to 2-3 significant digits, then listen to check.
- **Tuning constants** like `0.175` (lair placement) or `0.65`/`0.2` (the island's noisy alpha) could often lose a
  digit. Tiny savings, and some values were picked on purpose.

## Tileset loader, about 40-60 bytes

`loadTileset` matches every pixel to the nearest of the 4 swatch colours by distance in all four channels. The PNG
has exactly 4 colours, so an exact match on one channel would do, if the swatch colours differ in that channel.

## Tileset PNG, about 30-80 bytes (unmeasured)

The PNG is 256x256, but the highest tile used is 40 (row 3 of 17). If the rows below are empty, crop the xcf to
255x45. Clearing unused tiles inside the used rows (3, 5, 7-16, 30-33, if really unused) helps too.

## Property mangling, maybe 100-300 bytes (risky)

`uglifyjs --mangle-props` can rename object properties (`sampleChannels`, `attackTime`, `keysLast`, `camZone` ...).
But `tween()` takes property names as strings (`"zoom"`, `"fade"`, `"boom"`), and DOM/API names must not be
renamed, so it needs a careful list of names to keep, and mistakes fail silently. Only near the limit.

## Functions instead of classes, at most about 100-200 bytes

`this.` appears about 250 times in the minified build. Even if every `this.` cost only 2 characters, the
compressed size would drop by only about 110 bytes, as compression already handles the repetition well. Closures
could also let the mangler shorten private fields (like `attackTime`), but fields other code reads (`x`, `y`,
`pal`, `flash` ...) must stay properties. A big refactor for a small win.

JSDoc types cost nothing: comments are stripped, and type-cast parentheses are removed by uglify.
`globals.d.ts` isn't part of the build (only `*.js` files are concatenated).
