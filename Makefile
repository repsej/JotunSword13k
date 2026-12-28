# Jotun Sword 13k build
#
#   make                 dev build in dist/ (index.html, index.js)
#   make dev             dev build + http://localhost:3216 + rebuild and browser reload on changes (Ctrl-C stops)
#   make zip             production dist/a.zip, checked against the 13,312 byte limit, with the next release's
#                        version number on the title (v1, v2 ...). Every zip build is logged in builds.txt.
#   make zip RRSECS=600  same, but lets roadroller search for 600 s (-OO) instead of -O2. For the final build.
#   make itch            build dist/a.zip like make zip and upload it to itch.io, with a
#                        warning if it's over the limit (test builds). Marked itch in builds.txt, or release by make release.
#   make itch-login      log butler in to itch.io, once
#   make release         make itch, which also moves on to the next version number, then copy the game and its app files
#                        (src/portfolio) to the portfolio project (PORTFOLIO), in jotun-sword/, commit and push it
#                        there, which publishes the live site. Stops before building if the portfolio has anything
#                        uncommitted or unpushed. make release RRSECS=600 for the final one.
#   make portfolio-test  what the portfolio would get, served on http://localhost:3220, to test installing and offline
#   make zip-cheat      the zip build (rebuilt if the source changed) with an all-open save (tools/cheat.html), served on http://localhost:3217/cheat.html
#   make zip-autoplay    the zip build's pipeline with autoplay in (starts by itself), served on http://localhost:3218/autoplay.html
#   make check           type-check src/js (tsconfig.json) with tsc, check the property names and that every monster has a lair
#   make play            the autoplay bot plays two games in a hidden Chrome and fails if it gets stuck or hits an error
#   make play SEEDS="1 2"  same, with these seeds, e.g. to replay a failed one
#   make play COUNT=1000 STOP=1  1000 random games, 4 at a time (PARALLEL=4), stopping at the first failure
#   make format          format the sources with Prettier (.prettierrc.json: only files starting with /** @format */)
#   make clean
#
# Needs: npm install.
# GIMP 3 is only needed when the xcf is newer than the png. Override its path with GIMP=...
# make itch needs butler (itch.io's upload tool, from itch.io/docs/butler) at BUTLER, logged in once: make itch-login

BIN := node_modules/.bin
GIMP ?= /Applications/GIMP.app/Contents/MacOS/gimp-console
CHROME ?= /Applications/Google Chrome.app/Contents/MacOS/Google Chrome
# The tileset data is generated, so it may not exist yet: added by name. $(sort) also drops the duplicate.
TILES := src/js/_tiles_GEN.js
JS := $(sort $(shell find src/js -name '*.js') $(TILES))
P := dist/prod
LIMIT := 13312
# Where roadroller's search starts: each number is a bit mask of how far back to look, bit 0 = the last character. Its
# own search stops at 9 back. 16384 and 24579 look 15 back, where a tile's neighbouring pixel is, as tiles are 15 high.
RRCONTEXTS := -S0,1,2,3,6,7,13,21,25,42,16384,24579
ITCH ?= onelifeleft/jotunsword
BUTLER ?= /Applications/butler-darwin-amd64/butler
BUILD_LOG := builds.txt
PORTFOLIO ?= ../Portfolio
ICONS := dist/icon-192.png dist/icon-512.png
# The next release's number, on the title of every zip build. Only make release moves it on, so the builds before a release
# share its number.
NEXT_VERSION = $(shell awk '$$NF == "release" { v = substr($$1, 2) } END { print v + 1 }' $(BUILD_LOG))
# "-dirty" if there are uncommitted changes, other than the log's own
COMMIT = $$(git describe --always)$$(git diff --quiet HEAD -- . ':!$(BUILD_LOG)' || echo -dirty)
# What make itch writes at the end of the build's line, after the upload
UPLOAD_TYPE := itch

all: dist/stamp

# The dev page polls this file and reloads when it changes
dist/stamp: dist/index.html dist/index.js dist/autoplay_random.js
	date > $@

# All js files concatenated alphabetically into one script (_-prefixed files sort first)
dist/index.js: $(JS) Makefile
	for f in $(JS); do cat $$f; echo; done > $@

dist/index.html: src/html/index_dev.html
	cp $< $@

# Seeded Math.random for autoplay replays, loaded before the game. Not in make zip.
dist/autoplay_random.js: tools/autoplay_random.js
	cp $< $@

# The used tiles of the tileset as a JS string (see tools/tiles.cjs). Shipped inside the js, so the zip has one file.
# Through a temporary file, so a failed run (e.g. a PNG still being written) can't leave a broken one that looks new.
$(TILES): src/gfx/rpg-tileset.png tools/tiles.cjs
	node tools/tiles.cjs $< > $@.tmp && mv $@.tmp $@

# Export the tileset xcf with GIMP 3. Edit the xcf, not the png.
src/gfx/rpg-tileset.png: src/gfx/rpg-tileset.xcf
	$(GIMP) -i --quit --batch-interpreter=python-fu-eval -b 'from gi.repository import Gimp, Gio; \
	img = Gimp.file_load(Gimp.RunMode.NONINTERACTIVE, Gio.File.new_for_path("$<")); img.flatten(); \
	Gimp.file_save(Gimp.RunMode.NONINTERACTIVE, img, Gio.File.new_for_path("$@"), None); img.delete()' >/dev/null 2>&1
	test $@ -nt $<

# Type-check (no output files; the build itself never type-checks), the property names the zip build renames, and that
# every monster has a lair
check: $(TILES) dist/index.js
	$(BIN)/tsc -p .
	node tools/names.cjs dist/index.js
	node tools/lairs.cjs dist/index.js

# The dev build, so not the renamed code: that's make zip-autoplay. Two random seeds, or SEEDS, or COUNT random ones.
# caffeinate (macOS only, left out elsewhere) keeps the Mac from sleeping with the screen off, which fails the games in play
play: all
	PARALLEL="$(PARALLEL)" COUNT="$(COUNT)" STOP="$(STOP)" $(shell command -v caffeinate >/dev/null && echo caffeinate -i) node tools/play.cjs "$(CHROME)" $(SEEDS)

# Only files with the /** @format */ pragma are touched (requirePragma), so generated files stay as they are
format:
	$(BIN)/prettier --write --log-level warn "src/js/**/*.{js,ts}" "tools/**/*.{js,cjs}"

dev: all
	@$(BIN)/http-server dist -p 3216 -c-1 -s & pid=$$!; trap 'kill $$pid; exit' INT TERM; \
	echo "http://localhost:3216"; while sleep 1; do $(MAKE) -s --no-print-directory all; done

# Debug code (if (DEBUG) ...) and autoplay (if (AUTOPLAY) ...) are stripped: the dev page sets them, closure.cjs defines
# them as false.
# Numeric constants inlined (tools/inline.cjs) -> Closure Compiler (tools/closure.cjs) -> uglify -> roadroller -> js
# inlined in index.html -> zip + advzip.
# Our property names are renamed too. Uglify keeps the DOM's names, so inline.cjs first renames ours that clash, and the
# tween() keys, as they are also strings: to Z, F and B, reserved here with x and y. names.cjs has the lists, and stops
# the build if they don't fit the code. hoist_funs puts all functions first, which packs better.
# index_prod.html ends with an open <script>, so the roadrolled js goes right after it.
# The page declares no charset, so uglify writes any non-ASCII character as a \u escape.
# $(call PROD,dir,autoplay 0/1,version,roadroller seconds or empty,roadroller -O level): the steps up to dir/index.html.
# With seconds, roadroller searches with -OO for that long instead.
define PROD
	rm -rf $(1) && mkdir -p $(1)
	node tools/names.cjs dist/index.js
	node tools/lairs.cjs dist/index.js
	node tools/inline.cjs dist/index.js > $(1)/i.inline.js
	node tools/closure.cjs $(1)/i.inline.js $(2) "$(3)" > $(1)/i.closure.js
	$(BIN)/uglifyjs $(1)/i.closure.js --compress unsafe,unsafe_comps,passes=3,hoist_funs,inline=1 --mangle --toplevel -O ascii_only=true --mangle-props "reserved=[x,y,Z,F,B]" > $(1)/i.ugly.js
	if [ -n "$(4)" ]; then \
		$(BIN)/roadroller -D $(RRCONTEXTS) -OO $(1)/i.ugly.js -o $(1)/i.js & pid=$$!; sleep $(4); kill -INT $$pid; wait $$pid; \
	else $(BIN)/roadroller -D $(RRCONTEXTS) $(5) $(1)/i.ugly.js -o $(1)/i.js; fi
	{ tr -d '\n' < src/html/index_prod.html; cat $(1)/i.js; printf '</script>'; } > $(1)/index.html
endef

# Each build writes its line in BUILD_LOG: version, date, size, bytes left, commit, and after an upload its type.
# Only rebuilt when the source changed. make zip always rebuilds it (roadroller sizes vary from run to run).
dist/a.zip: dist/index.js src/html/index_prod.html Makefile
	rm -f dist/a.zip
	$(call PROD,$(P),0, v$(NEXT_VERSION),$(RRSECS),-O2)
	cd $(P) && zip -qX9 ../a.zip index.html && ../../$(BIN)/advzip --recompress -4 -i 1000 ../a.zip
	@z=$$(($$(wc -c < dist/a.zip))); \
	echo "v$(NEXT_VERSION)	$$(date '+%Y-%m-%d %H:%M')	$$z bytes	$$(($(LIMIT) - z)) left	$(COMMIT)" >> $(BUILD_LOG)

zip:
	rm -f dist/a.zip && $(MAKE) --no-print-directory dist/a.zip
	@z=$$(wc -c < dist/a.zip); echo; echo "zip: $$((z)) bytes, $$(($(LIMIT) - z)) left of $(LIMIT)"; test $$z -le $(LIMIT)

# The build's version number is shown after the title's credits (" v12"). The upload adds its type to the build's line,
# the last one in BUILD_LOG.
itch:
	@v=$(NEXT_VERSION); \
	rm -f dist/a.zip && $(MAKE) --no-print-directory dist/a.zip && \
	z=$$(($$(wc -c < dist/a.zip))) && echo "v$$v zip: $$z bytes, $$(($(LIMIT) - z)) left of $(LIMIT)" && \
	{ test $$z -le $(LIMIT) || echo "WARNING: over the limit. Uploaded anyway, as a test build."; } && \
	c=$(COMMIT) && $(BUTLER) push dist/a.zip $(ITCH):html --userversion v$$v-$$c && \
	sed '$$s/$$/	$(UPLOAD_TYPE)/' $(BUILD_LOG) > dist/builds.tmp && mv dist/builds.tmp $(BUILD_LOG) && \
	echo "Uploaded v$$v"

itch-login:
	$(BUTLER) login

# The portfolio gets the zip itch got, and the page in it as an app that can be installed and works offline: that part is
# src/portfolio, only added there, as it would use up bytes in the zip. jotun-sword/ in the portfolio is all written from
# here, but a file removed from src/portfolio has to be deleted there by hand.
release:
	@$(MAKE) --no-print-directory portfolio-check
	@$(MAKE) --no-print-directory $(ICONS) # before the upload, so a failure stops the whole release
	$(MAKE) --no-print-directory itch UPLOAD_TYPE=release
	@$(MAKE) --no-print-directory portfolio-publish

# Pushing publishes the live site, so nothing but the release may be waiting there
portfolio-check:
	@stop() { echo "Release stopped: the portfolio ($(PORTFOLIO)) $$1"; exit 1; }; \
	cd $(PORTFOLIO) || stop "is missing"; \
	branch=$$(git branch --show-current); \
	test "$$branch" = main || stop "is on '$$branch', not main"; \
	changes=$$(git status --porcelain) || stop "can't be read by git"; \
	test -z "$$changes" || { echo "$$changes"; stop "has uncommitted changes"; }; \
	git fetch -q origin main || stop "could not be fetched from origin"; \
	test "$$(git rev-parse HEAD)" = "$$(git rev-parse origin/main)" || \
	stop "isn't level with origin/main: $$(git rev-list --count origin/main..HEAD) to push, $$(git rev-list --count HEAD..origin/main) to pull"

# The app's icons, drawn by gameDrawIcon() in game.js
dist/icon-%.png: dist/index.js tools/icon.cjs
	node tools/icon.cjs "$(CHROME)" $< $* $@

# From the zip as it is, never rebuilt here: a rebuild would differ from itch's and may have the next version number.
# head.html goes first, as Chrome only looks for the manifest in the page's head.
portfolio-build: $(ICONS)
	rm -rf dist/portfolio && mkdir -p dist/portfolio
	cp src/portfolio/*.* $(ICONS) dist/portfolio/ && rm dist/portfolio/head.html
	cat src/portfolio/head.html $(P)/index.html > dist/portfolio/index.html
	cp dist/a.zip dist/portfolio/jotun-sword-13k.zip

# Its own port, so its saves and service worker don't mix with the other builds'
portfolio-test: dist/a.zip
	@$(MAKE) --no-print-directory portfolio-build
	@echo "http://localhost:3220 (Ctrl-C stops)"; $(BIN)/http-server dist/portfolio -p 3220 -c-1 -s

# The last part of make release. Alone it publishes the last build again, e.g. after a new icon: only right after a
# release, as a later make zip isn't what itch has. Not over the limit: the portfolio says 13 kB.
portfolio-publish: portfolio-check portfolio-build
	@test $$(wc -c < dist/a.zip) -le $(LIMIT) || { echo "Over the limit: not copied to the portfolio"; exit 1; }
	mkdir -p $(PORTFOLIO)/jotun-sword && cp dist/portfolio/* $(PORTFOLIO)/jotun-sword/
	@v=$$(tail -1 $(BUILD_LOG) | cut -f1); cd $(PORTFOLIO) && \
	git add jotun-sword && git commit -q -m "Jotun Sword $$v" -- jotun-sword && \
	{ git push -q origin main || { echo "$$v is committed in $(PORTFOLIO) but not pushed: push it there by hand"; exit 1; }; } && \
	echo "$$v committed and pushed in $(PORTFOLIO): the live site updates in a moment"

# For testing locally only: the zip build, rebuilt first if the source changed, with a save from tools/cheat.html. So
# it can't be uploaded by mistake, the page is cheat.html, not index.html, and random padding puts its zip far over
# the limit. Its own port, so its saves don't mix with ./ziptest.sh's.
zip-cheat: dist/a.zip
	rm -rf dist/cheat dist/cheat-NOT-FOR-UPLOAD.zip && mkdir -p dist/cheat
	{ cat tools/cheat.html $(P)/index.html; printf '<!--'; head -c 14000 /dev/urandom | base64; printf '%s' '-->'; } > dist/cheat/cheat.html
	cd dist/cheat && zip -qX9 ../cheat-NOT-FOR-UPLOAD.zip cheat.html
	@echo "dist/cheat-NOT-FOR-UPLOAD.zip: $$(wc -c < dist/cheat-NOT-FOR-UPLOAD.zip) bytes (over $(LIMIT) on purpose)"
	@echo "http://localhost:3217/cheat.html (Ctrl-C stops)"; $(BIN)/http-server dist/cheat -p 3217 -c-1 -s

# For testing locally only: the zip build's pipeline with autoplay compiled in (it starts after a second on the title, or
# key 7), so the bot plays
# the minified, renamed code. Just a page, no zip: autoplay.html. Roadroller's quick search, as size doesn't matter.
# Its own port, so it doesn't wipe the other builds' saves.
zip-autoplay: dist/index.js src/html/index_prod.html tools/autoplay_random.js
	$(call PROD,dist/autoplay,2, autoplay,,-O1)
	{ printf '<script>'; cat tools/autoplay_random.js; printf '</script>'; cat dist/autoplay/index.html; } > dist/autoplay/autoplay.html
	rm dist/autoplay/index.html
	@echo "http://localhost:3218/autoplay.html, starts by itself (Ctrl-C stops)"; $(BIN)/http-server dist/autoplay -p 3218 -c-1 -s

clean:
	rm -rf dist/index.html dist/index.js dist/stamp dist/a.zip $(TILES) $(P) dist/cheat dist/cheat-NOT-FOR-UPLOAD.zip dist/autoplay dist/portfolio $(ICONS)

.PHONY: all dev zip itch itch-login release portfolio-check portfolio-build portfolio-test portfolio-publish zip-cheat zip-autoplay check play format clean
