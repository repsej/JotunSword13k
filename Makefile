# Jotun Sword 13k build
#
#   make                 dev build in dist/ (index.html, index.js, t.png)
#   make dev             dev build + http://localhost:3216 + rebuild and browser reload on changes (Ctrl-C stops)
#   make zip             production dist/a.zip, checked against the 13,312 byte limit
#   make zip RRSECS=600  same, but lets roadroller search for 600 s (-OO) instead of -O2. For the final build.
#   make clean
#
# Needs: npm install, plus pngquant and zopflipng (brew install pngquant zopfli).
# GIMP 3 is only needed when the xcf is newer than the png. Override its path with GIMP=...

BIN := node_modules/.bin
GIMP ?= /Applications/GIMP.app/Contents/MacOS/gimp-console
JS := $(shell find src/js -name '*.js' | LC_ALL=C sort)
P := dist/prod
LIMIT := 13312

all: dist/stamp

# The dev page polls this file and reloads when it changes
dist/stamp: dist/index.html dist/index.js dist/t.png
	date > $@

# All js files concatenated alphabetically into one script (_-prefixed files sort first)
dist/index.js: $(JS) Makefile
	for f in $(JS); do cat $$f; echo; done > $@

dist/index.html: src/html/index_dev.html
	cp $< $@

dist/t.png: src/gfx/rpg-tileset.png
	cp $< $@

# Export the tileset xcf with GIMP 3. Edit the xcf, not the png.
src/gfx/rpg-tileset.png: src/gfx/rpg-tileset.xcf
	$(GIMP) -i --quit --batch-interpreter=python-fu-eval -b 'from gi.repository import Gimp, Gio; \
	img = Gimp.file_load(Gimp.RunMode.NONINTERACTIVE, Gio.File.new_for_path("$<")); img.flatten(); \
	Gimp.file_save(Gimp.RunMode.NONINTERACTIVE, img, Gio.File.new_for_path("$@"), None); img.delete()' >/dev/null 2>&1
	test $@ -nt $<

dev: all
	@$(BIN)/http-server dist -p 3216 -c-1 -s & pid=$$!; trap 'kill $$pid; exit' INT TERM; \
	echo "http://localhost:3216"; while sleep 1; do $(MAKE) -s --no-print-directory all; done

# Debug code (if (DEBUG) ...) is stripped: the dev page sets DEBUG, uglify defines it as false.
# Always rebuilds everything: uglify -> roadroller -> js inlined in index.html -> png -> zip + advzip.
# index_prod.html ends with an open <script>, so the roadrolled js goes right after it.
zip: dist/index.js src/gfx/rpg-tileset.png
	rm -rf $(P) dist/a.zip && mkdir -p $(P)
	$(BIN)/uglifyjs dist/index.js --compress unsafe,passes=3 --define DEBUG=false --mangle --toplevel > $(P)/i.ugly.js
	if [ -n "$(RRSECS)" ]; then \
		$(BIN)/roadroller -D -OO $(P)/i.ugly.js -o $(P)/i.js & pid=$$!; sleep $(RRSECS); kill -INT $$pid; wait $$pid; \
	else $(BIN)/roadroller -D -O2 $(P)/i.ugly.js -o $(P)/i.js; fi
	{ tr -d '\n' < src/html/index_prod.html; cat $(P)/i.js; printf '</script>'; } > $(P)/index.html
	pngquant -s1 --force --output $(P)/q.png src/gfx/rpg-tileset.png
	zopflipng -m -y $(P)/q.png $(P)/t.png >/dev/null
	cd $(P) && zip -qX9 ../a.zip index.html t.png && ../../$(BIN)/advzip --recompress -4 -i 1000 ../a.zip
	@z=$$(wc -c < dist/a.zip); echo; echo "zip: $$((z)) bytes, $$(($(LIMIT) - z)) left of $(LIMIT)"; test $$z -le $(LIMIT)

clean:
	rm -rf dist/index.html dist/index.js dist/t.png dist/stamp dist/a.zip $(P)

.PHONY: all dev zip clean
