# CLAUDE.md

For a new project, copy "How to work" as it is, "Size rules" only if the project has a size limit (js13k), and write the rest anew.

## How to work

### Clean code first (most important)

- **Simple, clean code that is easy to change comes first**, before short, clever or fast code. No golfing or optimising until the developer asks for it: clean code can always be golfed later, but golfed code only gets messier.
- **Messy code is a sign that there is a better design.** Look for it, instead of defending the mess or adding another special case.
- **Less code.** Before adding any, ask whether an existing helper can do the job. Prefer small, general functions over special cases, and data tables over branching. Remove dead code.
- **No defensive code** (null checks, input validation, error handling, try/catch) unless it's actually needed.
- **No caches, options or optimisations "just in case".** Simple beats clever unless something is measurably slow.
- **Few comments.** Never say what the code does: the code says that, and such comments drift out of date when the code is tweaked. Good names for variables, functions and constants do the explaining. Comment only intent or a non-obvious reason (a why, a gotcha, a unit). When in doubt, leave it out.
- **Plain control flow.** No assignments inside conditions or calls, no `a && b()` or `map` for side effects, no comma sequences: an `if` and one statement per line.
- **Splitting a function:** name the parts after it, so `update` becomes `updateWalk`, `updateDie`.

### Working together

- Questions are just questions, answer them, but don't change anything before you have my blessing.
- The developer judges how things look, sound and play. Never take screenshots to judge that: say what to look or listen for.
- Measure before claiming that something is smaller, faster or better.
- Anything that takes over about 30 seconds runs in the background. Say first how long it will take, and ask before long batches.
- Servers and browsers started for testing use a free port of their own and are muted. Stop only processes you started.
- Before saying it's done: run the project's type check, formatter and tests, and leave no warnings in the editor, not even harmless ones, as they hide the real ones.
- **Never read, edit or reference `todo.txt`.** It is the developer's personal file. The one exception: include it in every commit when it has changed.
- Markdown: one line per paragraph or list item. Delete outdated notes rather than correcting them.

## This project

**Jotun Sword 13k**: a small action RPG for **Js13kGames**. The final `dist/a.zip` must be **≤ 13,312 bytes** (only index.html, with the JS and the tile data inlined, after minify + roadroller + zip/advzip). Design notes are in [README.md](README.md), and working notes from along the way in [docs/](docs/), which may be outdated.

## Size rules

- **Measure early, golf last.** Know the zip size from the start, as it decides which features fit. Make room by cutting or simplifying features and improving the build. Changes that make the code uglier wait for a golf pass at the end, when the developer asks for it.
- **No libraries or npm runtime deps.** Write everything by hand in plain browser JS (Canvas 2D). Only borrow small pieces (e.g. from LittleJS) and trim them down.
- **No size tricks in the source.** Uglify (`--mangle --toplevel`) and roadroller rename and pack the code, so keep **readable names** in `src/`. Clean ways to save bytes:
  - Repetitive, similar-looking code. Roadroller and zip compress repeated patterns well, so reuse the same idioms everywhere.
  - Short property and method names where they are used many times. Mangling can't rename all object properties the way it renames locals.
  - A number or shared helper instead of string literals and DOM/API names.
- Browser targets are modern evergreen browsers.
- When a change adds a noticeable amount of code, mention the rough size cost. If a cheaper alternative exists, say so.

## Names the zip build renames

The zip build renames our properties, and a mistake only breaks the packed game, not the dev build. [tools/names.cjs](tools/names.cjs) has the lists and checks them against the code in `make check` and `make zip`: "BREAKS THE ZIP" stops the build, "costs bytes" only warns. Run `make check` after adding or renaming a property.

- **A new property** best has a name no browser API uses (`maxHp`, not `total`). If it does clash (`size`, `level`), add it to `OWN`.
- **Renaming or removing a property in `OWN` or `TWEENED`:** change the list too.
- **Never put a name in `OWN` that we also use on a browser object** (canvas, context, audio nodes, events), nor an option name passed to one, like `pan`.
- **A new `tween()` key** goes in `TWEENED` with an unused capital letter, and that letter in `reserved=[…]` in the Makefile. Always write the key as a plain string in the `tween()` call.
- **Reach our properties only as `o.name`,** never by a string or a variable (`o["name"]`, `Object.keys`, `for…in`, saving an object as JSON): the packed names are different. Saves are plain arrays for this reason.
- **Never compare with `=== true` or `=== false`:** they are 1 and 0 in the zip.
- **The tiles' height (15) is also in `RRCONTEXTS`** in the Makefile. The check can't see that one, but a mismatch only costs bytes.

## Code structure

- **Graphics:** sprites come from the 2-bit (4-colour) tileset, recoloured at runtime with palettes ([_palette.js](src/js/_palette.js)). The terrain is procedural ([island.js](src/js/island.js)). Generate graphics in code rather than adding images. The source is `src/gfx/rpg-tileset.xcf`. The [Makefile](Makefile) exports it to `rpg-tileset.png` with GIMP 3 (`gimp-console`, overridable with `GIMP=...`) whenever the xcf is newer, so edit the xcf, not the PNG. Keep it indexed (4 colours, tile 0 is the swatch). [tools/tiles.cjs](tools/tiles.cjs) then packs the used tiles into the string `TILESET` in `src/js/_tiles_GEN.js` (generated, git-ignored), one character per pixel. Only the tiles in its `USED` list ship, and in code a tile's number is its place in `USED`, not in the xcf: add a new tile to `USED` and use its new number (`SPRITE_*`, the `MONSTERS` tile column).
- All `src/js/**/*.js` files are **concatenated alphabetically into one script** (by the [Makefile](Makefile), into `dist/index.js`). No modules, imports or exports: everything is a global in one shared scope.
  - Concat order matters for `class` and `const`/`let` (no hoisting across order). `_`-prefixed files (`_sprite`, `_gameobject`, `_player`, `_palette`) sort before lowercase files and hold base pieces. `engine.js` comes before `game.js`. Parts split from a file are named after it (`island_camera.js`, `temple_knowledge.js`), so they sort right after it.
  - `game.js` is the entry point. Code that runs at load time must only use things defined earlier, or run inside a callback. The game starts in `onload`, after the whole script has run.
- [engine.js](src/js/engine.js): plain functions and globals, all prefixed `engine` (no class, as that costs bytes), and `screenWidth`, `screenHeight`, `screenShortSide` and `screenUnit` (canvas pixels, set on resize). `screenUnit` is the width at a fixed aspect ratio (`SCREEN_ASPECT`): sprite sizes, hit distances and speeds use it, so every screen has the same room across. The layout (HUD, temples, the edges where a tap leaves) uses `screenShortSide`, so it fits vertically. `engineCtx` is the one drawing context: draw functions use it directly. Canvas, resize, keyboard input (`engineKeys`, `engineKeyWasPressed`), pointer input (`engineClick`, `engineDrag`), the object list (`engineAdd`, `engineRemove`) and the `requestAnimationFrame` loop. `update(dt)` takes seconds; `tweenUpdate` takes ms.
- [_sprite.js](src/js/_sprite.js): the sprite tile numbers (15×15 tiles, data in `TILESET`) and `drawTile(tile, pal, x, y, size, flipX, flipY)`, centred on (x, y), size in canvas pixels. Each tile and palette is drawn once into a small cached canvas (`tileCanvas`, also used by the debug tools), then scaled with one `drawImage`. `pal` is a palette number, its colours from `palColour(pal, k)` ([_palette.js](src/js/_palette.js)): one of the base palettes in `PALETTES`, darkened by its version or brightened for the hit flash.
- [_gameobject.js](src/js/_gameobject.js) / [_player.js](src/js/_player.js): `Creature`, the shared base of the player, monsters, gold, missiles and burst pixels, and `Effect`, the base of the short-lived effects (world position, sprite drawing with flip, bright hit flash, health bar, walking to a target). [_player.js](src/js/_player.js) also has the `STATS` table (columns `STAT_COL_*`) and `playerStat(i)`. World coordinates are island coordinates; convert with `islandWorldToScreen`.
- [island.js](src/js/island.js): procedural island (noise, shading, light map, drawing). [island_camera.js](src/js/island_camera.js): the camera (`cam`, world↔screen, `islandSetCam`, zoom) and `spriteSize()`. [island_realms.js](src/js/island_realms.js): the 3×3 world realms (`GRID`, reveal order, fog). Functions are prefixed `island…`. The tweakable constants at the top are tuning values.
- [lair.js](src/js/lair.js): lairs (placement, monster groups, finding, entering, leaving, drawing). [temple.js](src/js/temple.js): temples, which are entries in the same `lairs` list (`temple: 1`), plus the altar and donating. [temple_knowledge.js](src/js/temple_knowledge.js): the Temple of Knowledge, a book of the monsters killed.
- [monsters.js](src/js/monsters.js): the `MONSTERS` table (columns `MONSTER_COL_*`) and `Monster`. A monster's index in `MONSTERS` is its `kind`: functions, lairs and saves pass the kind, and look up the row where they need it. [missile.js](src/js/missile.js): the monsters' shots. [gold.js](src/js/gold.js): dropped gold sacks.
- [hud.js](src/js/hud.js): gold counter, the bottom feedback message (`hudSay`) and `hudText`. [particles.js](src/js/particles.js): bursts (`burst()`, each pixel a `Particle`), sparkles and floating numbers (`FloatText`).
- [save.js](src/js/save.js): save and load in localStorage. [music.js](src/js/music.js): generated music per realm. [sounds.js](src/js/sounds.js): ZzFX sound effects. [debug.js](src/js/debug.js): debug-only tables (behind `DEBUG`). [autoplay.js](src/js/autoplay.js): key 7 on the title, a bot plays the whole game at 20× speed through `engineClick` and reports what it did, or where it got stuck; key 7 in a game takes over from there, and 7 again stops it (behind `AUTOPLAY`: on in the dev build and `make zip-autoplay`, stripped from `make zip`).
- [title.js](src/js/title.js): title screen (logo from game tiles 0–1, drifting fog noise, credits). Clicking calls `gameStart()` in game.js.
- [tween.js](src/js/tween.js): minimal property tweening with easing.

## Commands

- All builds go through the [Makefile](Makefile). Setup: `npm install` once.
- `make dev` for the dev build + http-server on **http://localhost:3216** + a watcher that rebuilds `dist/` from `src/` every second. Plain `make` does the dev build only.
- `make zip` for the production build (in `dist/prod/`, zip at `dist/a.zip`): numeric constants inlined ([tools/inline.cjs](tools/inline.cjs): top-level `const UPPER_CASE = number`, so uglify can fold them; keep such tuning values `const` and named) and our properties that share a DOM name renamed (see "Names the zip build renames"), `true`/`false` written as 1/0 → Closure Compiler in SIMPLE mode ([tools/closure.cjs](tools/closure.cjs), which also strips the `DEBUG` and `AUTOPLAY` code) → uglifyjs → roadroller `-D -O2` (`RRCONTEXTS` depends on the tile height) → JS inlined in index.html → zip + advzip. It prints the zip size against the 13,312 target and fails if over. `make zip RRSECS=600` lets roadroller search with `-OO` for 600 s instead (for the final build). **Don't run it as part of normal work.** It's slow, and the developer checks the size themselves now and then. To test a change, use the dev build (`make`, served from `dist/`). Only run `make zip` when asked.
- `make zip-autoplay` builds the zip pipeline with autoplay in and serves it on http://localhost:3218/autoplay.html, to test the minified, renamed code. There the bot starts by itself after a second on the title.
- `make play` has the autoplay bot play two whole games of the dev build in a hidden, muted Chrome ([tools/play.cjs](tools/play.cjs), about 10 seconds), and fails if it gets stuck or the page has an error. `make play SEEDS="777 4242"` replays those games. Run it after changing how the game plays.
- `make release` uploads to itch and publishes the portfolio's live page: **only the developer runs it**, and never `make -n release` or `make -n itch`, which upload for real. [src/portfolio/](src/portfolio/) has what only the portfolio's page gets (manifest, service worker, and `head.html`, put before the game; its icons are drawn from `gameIcon()` by [tools/icon.cjs](tools/icon.cjs)), so it costs no zip bytes. `make portfolio-test` serves that page on http://localhost:3220.
- `./ziptest.sh` unzips `dist/a.zip` into `tmp/` and serves it, to test the real packaged build.
- `make check` type-checks the whole project with tsc (tsconfig.json) and checks the property names (`tools/names.cjs`) and that every monster has a lair ([tools/lairs.cjs](tools/lairs.cjs), also in `make zip`; if not, it suggests a `LAIR_SEED`), and `make format` formats the sources with Prettier. Run both after editing `src/js`: the build does neither. There are no tests or linter; otherwise check by running the game in the browser.

Prod page is [src/html/index_prod.html](src/html/index_prod.html): one hand-minified line ending in an open `<script>`; `make zip` appends the roadrolled JS and `</script>`. Keep it minimal. The dev page is `index_dev.html` and loads the unminified `index.js`.

## Style

- Prettier config: tabs, double quotes, semicolons, width 120. Files start with `/** @format */` (Prettier runs with `requirePragma`).
- Plain functions and small classes, globals by design. JSDoc only where it helps the editor's `checkJs`.
- Uglify writes the short forms of plain control flow itself, so they save nothing in the source. Read a table row with its column constant, or destructure it naming every column up to the last one used (no holes to count): uglify drops the unused names.
