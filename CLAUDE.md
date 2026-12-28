# CLAUDE.md

Many of the following rules are for small projects with a hard size limit, like js13k games. In other projects, loosen the ones that are only there to save bytes, such as no defensive code and no libraries. 

From "This project" on, it's about this game only.

## How to work

### Clean code first (most important)

- **Simple, clean code that is easy to change comes first**, before short, clever or fast code. No golfing or optimising until the developer asks for it: clean code can always be golfed later, but golfed code only gets messier.
- **Messy code is a sign that there is a better design.** Look for it, instead of defending the mess or adding another special case.
- **Less code.** Before adding any, ask whether an existing helper can do the job. Prefer small, general functions over special cases, and data tables over branching. Remove dead code.
- **No defensive code** (null checks, input validation, error handling, try/catch) unless it's actually needed.
- **No caches, options or optimisations "just in case".** Simple beats clever unless something is measurably slow.
- **Few comments.** Never say what the code does: the code says that, and such comments drift out of date when the code is tweaked. Good names for variables, functions and constants do the explaining. Comment only intent or a non-obvious reason (a why, a gotcha, a unit). When in doubt, leave it out.
- **Plain control flow.** No assignments inside conditions or calls, no `a && b()` or `map` for side effects, no comma sequences: an `if` and one statement per line.
- **No magic numbers.** A number with a meaning gets a named constant, so it's explained and tweaked in one place. Plain arithmetic, like `/ 2` for a middle or `+ 1` for the next, is fine as it is.
  - **Tweakable constants go at the top of the file,** before the first function or class, grouped by topic. Never between or inside functions.
  - **Data tables** (arrays of rows, like `STATS`): no bare index numbers either. Use the column constant (`STATS[i][STAT_COL_GAIN]`), or unpack the row with a name for every column, also the skipped ones (`[tile, _size, _level, …]`), never empty commas.
- **Splitting a function:** name the parts after it, so `update` becomes `updateWalk`, `updateDie`.

### Naming (very important)

- **When in doubt about a name, ask.** Give the developer two or three suggestions to choose from, also when a name no longer fits what the code does.
- **Functions have a verb** that says what they do or give: `drawTile`, `getPrice`, not `tile` or `price`. If the file has a prefix, the verb comes after it: `lairEnter`, `templeGetPrice`. Yes/no functions read as a question: `isHidden`, `canEnter`, `hasShooter`. Sounds are the exception: `soundPing()` plays the ping.
- **Classes and variables are nouns,** lists in plural, and yes/no variables read like the yes/no functions.
- **One word for one thing,** in code, texts and notes. Don't write colour in one place and color in another (the browser's own names excepted).
- **Whole words,** no home-made abbreviations. Short names like `x`, `i` and `dt` are fine where they are common usage or live for a few lines.

### Working together

- Questions are just questions, answer them, but don't change anything before you have my blessing.
- **Before a larger feature** (a new file, changes across several files, or in what gets saved), suggest a short plan first: what it should do, which existing code it reuses, and the steps. Not for tweaks or quick experiments.
- **After a larger feature,** when the developer is happy with how it plays, suggest running `/simplify` before the commit.
- The developer judges how things look, sound and play. Never take screenshots to judge that: say what to look or listen for.
- Measure before claiming that something is smaller, faster or better.
- Anything that takes over about 30 seconds runs in the background. Say first how long it will take, and ask before long batches.
- Servers and browsers started for testing use a free port of their own and are muted. Stop only processes you started.
- Before saying it's done: run the project's type check, formatter and tests, and leave no warnings in the editor, not even harmless ones, as they hide the real ones.
- **Never read, edit or reference `todo.txt`.** It is the developer's personal file. The one exception: include it in every commit when it has changed.
- Markdown: one line per paragraph or list item. Delete outdated notes rather than correcting them.

### Size rules

- **Measure early, golf last.** Know the zip size from the start, as it decides which features fit. Make room by cutting or simplifying features and improving the build. Changes that make the code uglier wait for a golf pass at the end, when the developer asks for it.
- **Try a redesign and clean-up before golfing.** Simpler designs can save far more than golf, and golfed code is harder to redesign.
- **No libraries or npm runtime deps.** Write everything by hand in plain browser JS (Canvas 2D). Only borrow small pieces (e.g. from LittleJS) and trim them down.
- **No size tricks in the source.** Uglify (`--mangle --toplevel`) and roadroller rename and pack the code, so keep **readable names** in `src/`. Clean ways to save bytes:
  - Repetitive, similar-looking code. Roadroller and zip compress repeated patterns well, so reuse the same idioms everywhere.
  - A number or shared helper instead of string literals and DOM/API names.
- Browser targets are modern evergreen browsers.
- When a change adds a noticeable amount of code, mention the rough size cost. If a cheaper alternative exists, say so.

## This project

**Jotun Sword 13k**: a small action RPG for **Js13kGames**. The final `dist/a.zip` must be **≤ 13,312 bytes** (only index.html, with the JS and the tile data inlined, after minify + roadroller + zip/advzip). Design notes are in [README.md](README.md), and working notes from along the way in [docs/](docs/), which may be outdated.

## Names the zip build renames

The zip build renames our properties, and a mistake breaks only the packed game, not the dev build. Run `make check` after adding or renaming a property: it says what to fix, and [tools/names.cjs](tools/names.cjs) has the lists.

- **It can't see properties reached by a string or a variable** (`o["name"]`, `Object.keys`, `for…in`, saving an object as JSON), so always write `o.name`. Saves are plain arrays for this reason.
- Best is a name no browser API uses (`maxHp`, not `total`).

## Code structure

- All `src/js/**/*.js` files are **concatenated alphabetically into one script**, `dist/index.js`. No modules: everything is a global in one shared scope.
  - The order matters for `class`, `const` and `let`, so base pieces have a `_` prefix to come first. Parts split from a file are named after it (`island_camera.js`), so they come right after it.
  - Code that runs at load time must only use things defined earlier. The game starts in `onload`, in `game.js`.
- **Two screen sizes:** `screenUnit` for sprite sizes, hit distances and speeds, so every screen has the same room across. `screenShortSide` for the layout (HUD, temples, screen edges), so it fits vertically.
- World coordinates are fractions of the island, 0 to 1, so they fit every screen size: convert with `islandWorldToScreen`. `update(dt)` takes seconds, `tweenUpdate` ms.
- **Tables** (`MONSTERS`, `STATS`) have named columns (`MONSTER_COL_*`, `STAT_COL_*`). A monster's `kind` is its index in `MONSTERS`: pass the kind around, and look up the row where it's needed.
- Temples are entries in the `lairs` list, with `temple` as the number of their realm, or `TEMPLE_HOME`.
- **Graphics:** 2-bit (4-colour) 15×15 tiles, recoloured at runtime with palettes. Generate graphics in code rather than adding images. Edit `src/gfx/rpg-tileset.xcf`, never the PNG, and keep it indexed (tile 0 is the swatch). A tile's number in code is its place in `USED` in [tools/tiles.cjs](tools/tiles.cjs), not in the xcf, and only the tiles in `USED` ship.
- The tiles' height (15) is also in `RRCONTEXTS` in the Makefile.
- Debug code goes behind `if (DEBUG)` and the bot's behind `if (AUTOPLAY)`: the zip build strips both.

## Commands

The top of the [Makefile](Makefile) lists them all, and [docs/TRICKS.md](docs/TRICKS.md) explains the zip pipeline.

- `make` builds the dev version into `dist/`. `make dev` also serves it on http://localhost:3216 and rebuilds on changes.
- `make check` and `make format` after editing `src/js`: the build does neither.
- `make play` after changing how the game plays: a bot plays two whole games in about 10 seconds. `make play SEEDS="777 4242"` replays those games. In the browser, key 7 starts and stops the bot.
- `make zip` builds `dist/a.zip` and checks its size. **Only when asked**, as it's slow.
- `make zip-autoplay` has the bot play the minified, renamed code, on http://localhost:3218/autoplay.html.
- `make release` uploads to itch and publishes the portfolio's live page: **only the developer runs it**. Never run `make -n release` or `make -n itch` either: they upload for real.

[index_prod.html](src/html/index_prod.html) is one hand-minified line that ends in an open `<script>`, where the packed JS goes. Keep it minimal.

## Style

- Files start with `/** @format */`, or Prettier skips them.
- Plain functions and small classes, globals by design. JSDoc only where it helps the editor's `checkJs`.
- Keep tuning values as named top-level `const UPPER_CASE = number`: the zip build inlines them.
