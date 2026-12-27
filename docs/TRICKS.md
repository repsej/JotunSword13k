# How Jotun Sword fits in 13 KB

> Working notes, written along the way. They show how I got here, and may not match where the project ended.

Jotun Sword 13k is an action RPG for Js13kGames. It has a procedural island with nine realms, 37 monster kinds in four versions each, temples, a save game, generated music and sound. The zip is a single `index.html` of 13,217 bytes, just below the allowed 13,312 bytes. These are the tricks that mattered most, roughly in order of how much they saved.

Byte counts are from measurements during development. "Zip bytes" means the final zip after roadroller. "Gzip bytes" is a quicker proxy (see [Measuring](#measuring)), and roadroller usually saves a bit less than gzip on the same change.

## The pipeline

```
concatenate src/js/*.js → inline numeric constants → Closure Compiler → uglify-js (also renaming properties) → roadroller → inline into index.html → zip -9 → advzip
```

- **All source files are concatenated into one script.** No modules and no bundler: everything is a global in one scope, which is exactly what `uglify --mangle --toplevel` wants to rename.
- **Closure Compiler before uglify** ([tools/closure.cjs](../tools/closure.cjs)) finds rewrites uglify doesn't: about 80 bytes (mean of 8 real `-O2` builds, 2026-12-25). SIMPLE mode, as ADVANCED gave only about 42 and also renames properties. Two traps: Closure pastes the tile string in at every use, so it's swapped for a call meanwhile, and it turns every top-level `let` into `var`, which could start with a value roadroller's unpacker left behind, so they are turned back.
- **`DEBUG` is false** in the same step, which strips every `if (DEBUG)` block, so the debug tools (cheats, balance tables) cost nothing in the zip.
- **uglify** runs with `--compress unsafe,unsafe_comps,passes=3,hoist_funs,inline=1 --mangle --toplevel`.
- **`hoist_funs`** puts every function first in the script. Like code next to like code packs better: about 50 bytes. Searching for the best order of those functions would save 19-33 more, but isn't in the build, see [size_optimization.md](size_optimization.md#works-but-not-in-the-build).
- **`inline=1`** makes uglify inline less. The code gets longer, but it's more alike, so it packs better: about 15 bytes (estimate). `sequences=false`, which keeps statements apart, helped too until Closure ran first. After that it cost about 19 bytes, so it's gone (2026-12-25): test the options again when the pipeline changes.
- **The order of the tools matters.** Uglify has to be the last before roadroller: Closure after it made the zip over 300 bytes bigger. Running either of them twice gained nothing.
- **`true` and `false` become 1 and 0**, also in [tools/inline.cjs](../tools/inline.cjs), where uglify would write `!0` and `!1`. With uglify's `unsafe_comps`: about 17 bytes. Not `null`: the music uses it for "no note", and 0 is a note.
- **roadroller** (`-D -O2` normally, `-OO` with a 10-minute search for the final build) packs the JS far better than zip alone does.
- **Roadroller looks 15 characters back.** It predicts each character from the ones before it, and its search only tries up to 9 back. The tiles are 15 pixels high and stored column by column, so 15 back is the neighbouring pixel. Starting the search with two such contexts (`-S…,16384,24579`, each number a bit mask of positions) saved about 120 bytes, all of it on the tiles.
- **One file in the zip.** The roadrolled JS is pasted into a hand-minified `index.html` that ends with an open `<script>`. Each file in a zip costs its name twice plus about 76 bytes of headers, and deflate can't share patterns between files. Moving the JS inline saved 130 bytes.
- **advzip** (`--recompress -4 -i 1000`) squeezes a few more bytes out of the zip than `zip -9`.

Because the tools rename and pack everything, **the source keeps readable names**. Writing `a`, `b`, `c` by hand gains nothing. What does cost bytes is anything the tools can't rename: DOM/API names and string literals. Our own property names (`this.camZone`) are renamed too, see [section 2](#2-rename-the-properties-too-about-280-zip-bytes-for-one-flag).

## 1. Inline the numeric constants: about 380 zip bytes for 10 lines of build script

The single cheapest win. The source has about 150 tuning values like these:

```js
const SHADE_STRENGTH = 1.1;
const SHADE_BLUR_COARSE = 3;
const SHADE_MAP_RES = 2;
```

You'd expect uglify to inline them. It doesn't when a constant is read inside a `function` declaration: functions are hoisted, so as far as uglify knows the function could run before the `const` line, and it leaves the variable in place. Switching to `var` made it 18 bytes *worse*.

[tools/inline.cjs](../tools/inline.cjs) fixes it with uglify's own parser. It finds every top-level `const UPPER_CASE = number`, drops the declaration and puts the number at each use. Then uglify can fold the arithmetic too: `(SHADE_BLUR_COARSE + 2) * SHADE_MAP_RES` becomes `10`. All 154 constants together saved about 380 zip bytes (450 gzip). The source keeps its names, and the dev build is unchanged.

Use the syntax tree, not a regex. The first regex version broke when a constant's name appeared in another constant's comment.

## 2. Rename the properties too: about 280 zip bytes for one flag

`--mangle --toplevel` renames variables and functions, but not properties: `this.attackTime`, `cam.zoom` and `player.maxHp` stay as they are. Adding `--mangle-props` to uglify renames those as well, about 70 names in this game. It keeps names in its list of DOM properties, so `fillStyle` and `onpointerdown` still work.

The catch is a property reached through a string. Uglify renames `cam.zoom` but can't see the `"zoom"` in `tween(cam, "zoom", …)`, so those names must be reserved. Here [tools/inline.cjs](../tools/inline.cjs) first renames both the property and the string to one letter, and those are reserved: `--mangle-props "reserved=[x,y,Z,F,B]"`. Check for anything else that turns names into strings, like `Object.keys`, `for…in`, `JSON.stringify` of an object or `o[name]`. Here the save is a plain array, so only the `tween()` keys needed reserving. A missed name only breaks the packed build, so play the real zip once after adding it.

Keeping every DOM name has a cost: `size`, `target`, `level`, `update` and about 25 more of our own names are also DOM properties somewhere, so uglify left them long. [tools/names.cjs](../tools/names.cjs) has a list of them, `tools/inline.cjs` adds a `_` to each, and then uglify renames them too: about 125 more bytes, and about 17 for the `tween()` keys.

The zip went from 13,206 to 12,923 bytes with the flag alone. Renaming by hand would cost readability for a few dozen more bytes at most: uglify already gives the most used properties the shortest names.

**A class with one instance is still a cost.** Even renamed, every `engine.add(o)` is `E.a(o)`, and the class needs its constructor, `this.` everywhere and `requestAnimationFrame(this.loop.bind(this))`. Turning the engine into plain functions and globals (`engineAdd`, `engineKeys`, `engineClick` …, prefixed so they still read as one module) saved about 70 zip bytes (12,923 to 12,856). Classes with many instances, like monsters and particles, stay classes: without them `this.hp` would just become `o.hp`. Deleting every `this.` from the minified build, which can't run but gives an upper bound, saved only about 107 bytes, so there was nothing more to win there.

**Turning a class's methods into functions can make the zip bigger.** There is only one player, so its methods could be plain functions using the global `player`. Tried 2026-12-25 on the 8 methods only the player has (`updateWalk`, `attack`, `leaveLair` …): the minified JS got 240 characters shorter, but the zip about 32 bytes bigger. With `player.` instead of `this.` in the methods left in the class too, it was 435 characters shorter and still 28 bytes bigger. These are means of 8 real `-O2` builds with the functions in different orders, and both versions were bigger in all 8. Probably `this.` is so common that roadroller predicts it almost for free, and `player.` adds a second pattern for the same thing. De-classing everything wasn't tried.

## 3. A procedural island instead of a map

The whole world is one height function: a few octaves of value noise (fbm), domain-warped, made ridged for rivers, pushed into a squarish island shape, with terraced cliffs. Seven height thresholds turn it into sea, beach, grass, forest, mountain and snow. A blurred copy of the heights gives sun shading and darker valleys.

The same function also drives the gameplay:

- each lair's terrain decides which monsters live in it (a bit mask per monster kind),
- the island is split into a 3×3 grid of realms that open one by one,
- terrain is sampled in fractions of the world, so every screen size gets the same island with the same lairs.

The game ships one hardcoded seed, which means no fallback code for "what if this seed has no lair on water": we checked the one island that ships. The full island, with shading, realm lines and shape, is roughly 1 KB of the zip.

## 4. 2-bit tiles and palettes

All sprites are 15×15 pixels with 4 colours (transparent plus light, mid, dark), drawn in a single indexed image. At runtime a palette gives the three colours. One orc tile is also a red, blue or grey orc.

- **Tiles ship as a string, not a PNG.** [tools/tiles.cjs](../tools/tiles.cjs) writes the used tiles as one character per pixel (`"0012330…"`). That looks wasteful, but roadroller and deflate pack it much better than a PNG: the zip went from 10,336 to 9,668 bytes, **−668**. Storing each tile column by column instead of row by row saved about 35 more. Only the tiles in a `USED` list ship, so unused art in the source image costs nothing.
- **Palettes are one string of 3-digit hex colours:** `"df9 9b5 351," + "fdd d55 511," + …`. Going from 6 to 3 hex digits saved about 57 bytes. One string split at load is smaller than an array of strings.
- **Harder monster versions don't store palettes.** One formula per version darkens, greys and adds contrast to every palette, so 18 hand-picked palettes give 54.
- **Each tile and palette is drawn once** into a small cached canvas, then scaled with one `drawImage`.

The 34 tiles cost roughly 24 to 62 zip bytes each (the first 30 were about 990 together), and the 19 palettes about 120.

### One frame per monster: they dance

Each monster is a single carefully hand-drawn tile, with no animation frames. Instead they dance: every step the sprite flips left and right, faster for faster monsters, and a hit makes it take a step too. Bats flip upside down instead (it reads as flapping), and the mist and storm cloud pulse in size (they share the magic missile's tile). It all comes from one small function returning `[flipX, flipY, scale]` for the current step:

```js
function monsterGetDancePose(tile, step) {
	return tile == SPRITE_BAT ? [1, step, 1] : tile == SPRITE_MISSILE ? [1, 1, 1 + step / 10] : [step, 1, 1];
}
```

The dance costs about 55 zip bytes. A second frame for each of the 18 monster tiles would have cost around 18 × 24–62 bytes, several hundred. And it gives the game its style: a lair full of dancing monsters looks alive, and less like an animation that's missing frames. Only the player has extra frames (a step and an attack).

## 5. Generated music

There's no song data. [music.js](../src/js/music.js) builds a tune per realm from a seeded random generator in about 620 zip bytes, including the player:

- one random bar-long **motif** in a Dorian scale (steps of −2 to +2), with one of 8 rhythms (6/8 or 4/4),
- a **song form** built only from that motif: intro, then A A2 B A2. A ends open, A2 lands on the tonic, and B is the motif upside down and higher,
- a drone on the root and fifth, a frame drum that gets busier in later realms, a random lead instrument (flute, lyre or fiddle) and a key of A, D or E.

The sounds come from a trimmed ZzFX (about 435 bytes). The instruments, the 9 sound effects and the 7 base monster voices are ZzFX parameter arrays.

**The same trick for sounds:** 37 monster kinds don't have 37 voices. They share 7 base voices, and a seeded random generator per monster kind changes the pitch, length and slide, with bigger monsters lower and longer. That's about 190 bytes for every monster's voice.

## 6. Fewer digits

When the code was done, the data still had more precision than anyone can see or hear:

- **Palette and terrain hex digits snapped to 0 1 3 5 7 9 b d f.** Fewer distinct characters means more repeats for the compressor. Ties were rounded up, so changed colours got a little brighter.
- **Sound parameters rounded** to one or two significant digits.

Together that was about 85 bytes, with no visible or audible difference. Watch for uglify folding maths into long numbers too: a normalised sun direction became 16-digit floats until it was rounded by hand (`SUN_XY = -0.54`).

## 7. Derive it, don't store it

Every column in a data table is paid for 37 times. Anything that follows from another value goes:

- **Monster damage is 1 / its hp multiplier**, so tough monsters hit softly and fragile ones hit hard. One column fewer.
- **Monster versions** (normal, hard, elite, legendary) are a level multiplier `[1, 2, 5, 12]` plus a darkened palette, so 37 kinds give 148 monsters.
- **Burst particles are pixels of the creature's own sprite**, in its colours. No particle art and no particle colours. Each pixel is a small `Creature` with a height above the ground, so the engine gives it a shadow and sorts it by depth like everything else. That 3D version made the zip about 35 bytes smaller than one object drawing flat pixels in two modes (2026-12-25).
- **Repeated text is built:** `"Temple of " + name` once, not five full headings.

## 8. Small code idioms

- `const { min, max, floor, random } = Math`: those four names are used often enough to pay off. Aliasing more Math names made it bigger.
- **Keys as `keyCode` numbers** (named `KEY_LEFT` etc., which inline for free), with WASD and ZQSD mapped onto the arrows. Together with the Math aliases, about 34 bytes.
- **Repeat the same idiom everywhere.** Roadroller and deflate reward code that looks alike, so a pattern already used elsewhere is often smaller than a "cleverer" one-off.
- **No defensive code.** No null checks, try/catch or fallbacks for cases that can't happen with the fixed seed and evergreen browsers.

## Measuring

Most guesses about size were wrong, sometimes in sign. Inlining small helpers by hand usually made the zip bigger.

- **Quick proxy:** uglify plus `gzip -9` of the result takes seconds and moves roughly in step with the final zip. Use it to rank candidates, then confirm the winners with roadroller.
- **Fix the noise.** Roadroller's search gives about ±20 bytes between runs of the same source, and uglify renames everything when one thing changes. For exact comparisons we reused the base build's names (`uglify --name-cache`) and ran roadroller with fixed parameters, so a change of a few bytes is real.
- **Measure by removal.** [SIZE.md](SIZE.md) lists what each feature costs, measured by deleting it and rebuilding. That shows where the bytes are. For example, all UI text is about 530 bytes, the Temple of Knowledge about 380, and the burst particles about 330.

## Gotchas

- **Top-level calls survive.** A debug-only `const DEFAULTS = JSON.stringify({…})` stayed in the build, because uglify can't prove a call has no side effects. That was 166 bytes of minified JS. Debug data goes inside a function.
- **Roadroller's unpacker leaves globals.** A top-level `var player` started out as a leftover from the unpacker instead of `undefined`, and that only broke the packed build. Test the real zip (we serve it unzipped from `tmp/`), not only the dev build.

## Testing the packed build: a bot that plays the game

Every size trick above changes the code after you've tested it: constants get inlined, names and properties renamed, and the whole thing packed. A missed `tween()` key or a leftover global only breaks the zip build, and playing the whole game by hand after every change takes too long. So the game has an autoplay mode, [autoplay.js](../src/js/autoplay.js).

- **It plays like a player would,** by tapping: it sets the same pointer position a real tap does. It walks, enters lairs and temples by tapping the player, fights next to monsters so the sword reaches, picks up the gold, donates to the temple of its lowest stat, pages through the Temple of Knowledge, turns the music off and on at Home, and leaves by double-tapping the screen edge. So it tests the game's own code, not shortcuts.
- **It covers the special cases:** it walks into monsters until it's hurt, dies on the next hit (death animation, thrown out of the lair), and is then invulnerable. It kills a monster properly, then everything with one hit.
- **It's fast:** 20 updates per frame, so the whole game, all 9 realms and 35 lairs, takes about 35 seconds.
- **It reports:** realms, lairs, temples, levels, kills, deaths and errors at the end. It stops early with "STUCK going to Beach lair in realm 1" when nothing moves the game forward for 120 game seconds (about 6 s), and with "DIED TWICE" when it dies after it should be invulnerable. Count real progress (lairs cleared, temples, levels), not just activity: our first version only checked whether anything changed, and missed a loop of walking into a lair, dying and walking back in.

**It costs nothing in the zip.** Every hook is behind an `if (AUTOPLAY)`, and the compo build sets `AUTOPLAY` to 0 (in `tools/closure.cjs`), which strips the hooks and then drops the unused functions. The same pipeline with `AUTOPLAY=2` gives `make zip-autoplay`: the minified, renamed, roadrolled game with the bot inside, which starts by itself after a second. An external test script couldn't do that, as every name it would need has been renamed. The one change to the game code was splitting the frame's update into `engineUpdate()`, so the bot can run it 19 more times.

## Tried and rejected

- **A `rand(from, to)` helper:** about 23 bytes alone, but nothing on top of the Math aliases.
- **Mirroring symmetric tiles:** only 5 of 28 tiles were symmetric.
- **Generated monster palettes**, 30–50 bytes: the hand-picked ones look much better.
- **Monster stats from a lucky seed:** the best of 900 million seeds was still far from the hand-made table. The whole story is in [size_optimization.md](size_optimization.md#monsters-from-a-lucky-seed-2026-12-21).
- **Tile pixels played as music:** tried, never sounded as good as the generator.
