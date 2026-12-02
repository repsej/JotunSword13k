/** @format */

// Only called behind `if (DEBUG)`, so uglify drops it all

const DEBUG_MUSIC_ACTIONS = ["rest", "same", "hold", "up", "down", "up 2", "down 2"];
const DEBUG_MUSIC_STEPS = [0, 0, 0, 1, -1, 2, -2]; // scale degrees, by action
const DEBUG_MUSIC_ZOOM = 16;
const DEBUG_MUSIC_LENGTH_READ = 6; // the read option "length + note"

let debugMusicDiv;
let debugMusicTimer = 0;
// A function, not a constant: uglify can't drop a top-level call, so it would ship
function debugMusicDefaults() {
	return {
		tile: 4,
		cols: 0,
		first: 0,
		lines: 15,
		map: [0, 1, 3, 4],
		drum: -1,
		drumLines: 1,
		drumFrom: 0,
		start: 0,
		rest16: 1,
		drone: 1,
		tempo: 4,
		lead: 0,
		most: 1,
		flip: 0,
		maxRun: 4,
		read: 2,
	};
}

/**
 * "6": plays tile pixels as music. Read: n pixels make a base 4 number, one eighth note. 0 rests, n is the scale's nth
 * note, 1 being the lead's A. A line (column or row) then has floor(15 / n) notes, and a rest at its end makes 2 pixels a
 * 4/4 bar, 3 a 6/8 bar. Walk: one pixel per note, a 16th rest makes two 4/4 bars, and each colour index is an action.
 * Auto map: 0 rests, the tile's most common other colour is "same", the other two are up and down, picked at random by
 * the tile (flip swaps them). In both, a run of max run or more equal notes rests where it covers steps 3, 7 or 11, so
 * the breaks fall on the grid. The drum lines (one per melody line, looping) hit on non-zero pixels, louder for
 * higher colours, starting at drum offset. Click the big tile to pick the first melody line, shift-click for the first drum line.
 */
function debugMusicToggle() {
	clearInterval(debugMusicTimer);
	debugMusicTimer = 0;
	if (debugMusicDiv) {
		musicOn = +(localStorage[MUSIC_KEY] ?? 1);
		return (debugMusicDiv = debugMusicDiv.remove());
	}
	musicOn = 0;
	// The last settings, with the defaults for any added since
	const s = { ...debugMusicDefaults(), ...JSON.parse(localStorage.debugMusic || "{}") },
		div = (debugMusicDiv = document.createElement("div")),
		big = document.createElement("canvas"),
		pal = (tile) => {
			const m = MONSTERS.find((m) => m[0] == tile);
			return m ? /** @type {number} */ (monsterPal(m, 0)) : PAL_GREY;
		},
		pixel = (line, pos) => +TILESET[(s.tile * TILE_SIZE + (s.cols ? line : pos)) * TILE_SIZE + (s.cols ? pos : line)],
		/** Eighths, but a length + note line can be a bar longer */
		lineLength = () => (s.read == DEBUG_MUSIC_LENGTH_READ ? 8 : notesPerLine() + s.rest16),
		pixelsPerNote = () => (s.read == DEBUG_MUSIC_LENGTH_READ ? 3 : max(1, s.read)),
		notesPerLine = () => floor(TILE_SIZE / pixelsPerNote()),
		/** A note's pixels as a base 4 number, the first one highest */
		value = (line, pos) => {
			let v = 0;
			for (let j = 0; j < pixelsPerNote(); j++) v = v * 4 + pixel(line, pos * pixelsPerNote() + j);
			return v;
		},
		/**
		 * One per eighth. note: its pixel group in the line, -1 for none. length: in eighths on a note's first eighth, else 0.
		 * In length + note, a note's later eighths have value 0, and rests fill the line up to a whole bar. drum: the drum
		 * line, -1 for none.
		 * @returns {[line: number, pos: number, value: number, note: number, length: number, drum: number][]}
		 */
		steps = () => {
			const out = [],
				per = notesPerLine(),
				lengths = s.read == DEBUG_MUSIC_LENGTH_READ,
				eighths = lineLength();
			let bars = 0,
				from = 0;
			const drums = () => {
				for (; from < out.length; from++) out[from][5] = s.drum < 0 ? -1 : (s.drum + (bars % s.drumLines)) % TILE_SIZE;
				bars++;
			};
			for (let l = 0; l < s.lines; l++) {
				const line = (s.first + l) % TILE_SIZE;
				let pos = 0;
				if (lengths) {
					for (let note = 0; note < per; note++) {
						const length = pixel(line, note * 3) + 1,
							v = pixel(line, note * 3 + 1) * 4 + pixel(line, note * 3 + 2);
						for (let j = 0; j < length; j++) out.push([line, pos++, j ? 0 : v, note, j ? 0 : length]);
					}
					while (pos % 8) out.push([line, pos++, 0, -1, 0]);
				} else
					for (; pos < eighths; pos++)
						out.push(pos < per ? [line, pos, value(line, pos), pos, 1] : [line, pos, 0, -1, 0]);
				drums();
				// The missing 16th line: the tune rests, the drone and drum go on
				if (line == TILE_SIZE - 1) {
					for (pos = 0; pos < eighths; pos++) out.push([-1, pos, 0, -1, 0]);
					drums();
				}
			}
			return out;
		},
		/** Of the colours 1-3 */
		mostCommon = () => {
			const counts = [-1, 0, 0, 0];
			for (let i = 0; i < TILE_SIZE * TILE_SIZE; i++) counts[+TILESET[s.tile * TILE_SIZE * TILE_SIZE + i]]++;
			counts[0] = -1;
			return counts.indexOf(max(...counts));
		},
		actions = () => {
			if (!s.most) return s.map;
			const c = mostCommon(),
				others = [1, 2, 3].filter((i) => i != c),
				up = new RandomGenerator(s.tile + 1).int(2) ^ s.flip,
				map = [0, 0, 0, 0];
			map[c] = 1;
			map[others[up]] = 3;
			map[others[1 - up]] = 4;
			return map;
		},
		/** Per step: a scale degree, or undefined (a rest or a held note), and whether a long run broke there */
		melody = () => {
			const map = actions(),
				all = steps(),
				same = (i, j) => all[j]?.[0] == all[i][0] && all[j][2] == all[i][2] && all[j][3] >= 0;
			let degree;
			return all.map(([line, pos, v, note], i) => {
				let from = i,
					to = i;
				while (same(i, from - 1)) from--;
				while (same(i, to + 1)) to++;
				// The last eighth of each half bar
				const broken =
					s.maxRun && s.read != DEBUG_MUSIC_LENGTH_READ && pos % 4 == 3 && note >= 0 && to - from + 1 >= s.maxRun;
				if (s.read) return [line >= 0 && note >= 0 && v && !broken ? v - 8 : undefined, broken];
				const action = line >= 0 && note >= 0 && !broken ? map[v] : 0,
					played = pos ? degree : s.start;
				degree = played + DEBUG_MUSIC_STEPS[action];
				return [action && action != 2 ? played : undefined, broken];
			});
		},
		select = (key, options, value = s[key]) =>
			`<select data-k=${key}>` +
			options.map((o, i) => `<option value=${i}${i == value ? " selected" : ""}>${o}`).join("") +
			"</select>",
		number = (key, min, max, step = 1) =>
			`<input type=number data-k=${key} min=${min} max=${max} step=${step} value=${s[key]} style=width:4em>`,
		tileImage = (tile) => {
			const c = document.createElement("canvas");
			c.width = c.height = TILE_SIZE;
			drawTile(/** @type {CanvasRenderingContext2D} */ (c.getContext("2d")), tile, pal(tile), 0, 0);
			return c.toDataURL();
		},
		draw = () => {
			localStorage.debugMusic = JSON.stringify(s);
			const p = PALETTES[pal(s.tile)],
				swatch = (i) =>
					`<span style="display:inline-block;width:12px;height:12px;border:1px solid #000;background:${
						i ? p[i - 1] : "transparent"
					}"></span>`;
			div.innerHTML =
				"<div style=width:340px;display:flex;flex-wrap:wrap>" +
				[...Array(TILESET.length / TILE_SIZE / TILE_SIZE).keys()]
					.map(
						(t) =>
							`<img data-tile=${t} title=${t} src=${tileImage(t)} style="width:30px;image-rendering:pixelated;` +
							`cursor:pointer;outline:${t == s.tile ? "2px solid #f00" : "none"}">`
					)
					.join("") +
				"</div><div data-big></div><table>" +
				`<tr><td>tile<td>${number("tile", 0, TILESET.length / 225 - 1)} lines are ${select("cols", ["rows", "columns"])}` +
				`<tr><td>melody<td>from ${number("first", 0, 14)} ${number("lines", 1, 15)} lines` +
				`<tr><td>read<td>${select("read", ["walk", "1 pixel", "2 pixels", "3 pixels", "4 pixels", "5 pixels", "length + note"])}` +
				`<tr><td>auto map<td>${select("most", ["no", "yes"])} ${select("flip", ["", "flip"])}` +
				actions()
					.map(
						(a, i) =>
							`<tr><td>colour ${i} ${swatch(i)}<td>` +
							select("map" + i, DEBUG_MUSIC_ACTIONS, a).replace("<select", s.most ? "<select disabled" : "<select") +
							(i == mostCommon() ? " most" : "")
					)
					.join("") +
				`<tr><td>max run<td>${number("maxRun", 0, 15)}` +
				`<tr><td>drum<td>line ${number("drum", -1, 14)} (-1 off) ${number("drumLines", 1, 15)} lines from ${number("drumFrom", 0, 14)}` +
				`<tr><td>start degree<td>${number("start", -14, 14)}` +
				`<tr><td>end rest<td>${select("rest16", ["no", "yes"])} drone ${select("drone", ["off", "on"])}` +
				`<tr><td>tempo<td>${number("tempo", 1, 12, 0.1)} 8ths/s ${select("lead", ["flute", "lyre", "fiddle"])}` +
				"</table><button data-reset=1>reset</button> <button data-play=1>" +
				(debugMusicTimer ? "stop" : "play") +
				"</button><pre style=font-size:11px></pre>";
			/** @type {HTMLElement} */ (div.querySelector("[data-big]")).append(big);
			const all = steps(),
				notes = melody();
			// A broken run's rest shows as "-". Read numbers are 2 wide.
			/** @type {HTMLElement} */ (div.querySelector("pre")).textContent = [...Array(s.lines).keys()]
				.map((l) => {
					const line = (s.first + l) % TILE_SIZE;
					return (
						"line " +
						String(line).padStart(2) +
						": " +
						all
							.map((st, i) =>
								st[0] != line
									? ""
									: notes[i][1]
										? "-"
										: s.read == DEBUG_MUSIC_LENGTH_READ
											? st[4]
												? (st[4] + ":" + st[2]).padStart(5)
												: ""
											: s.read
												? String(st[2]).padStart(3)
												: st[2]
							)
							.join("")
					);
				})
				.join("\n");
			drawBig(-1);
		},
		drawBig = (playing) => {
			const z = DEBUG_MUSIC_ZOOM,
				ctx = /** @type {CanvasRenderingContext2D} */ (big.getContext("2d")),
				box = (line, pos, color, width) => {
					const [x, y] = s.cols ? [line, pos] : [pos, line];
					ctx.strokeStyle = color;
					ctx.lineWidth = width;
					ctx.strokeRect(x * z + width / 2, y * z + width / 2, z - width, z - width);
				},
				lineBox = (line, color, from = 0, length = TILE_SIZE) => {
					const [x, y, w, h] = s.cols ? [line, from, 1, length] : [from, line, length, 1];
					ctx.strokeStyle = color;
					ctx.lineWidth = 2;
					ctx.strokeRect(x * z + 1, y * z + 1, w * z - 2, h * z - 2);
				};
			big.width = big.height = TILE_SIZE * z;
			ctx.fillStyle = "#888";
			ctx.fillRect(0, 0, big.width, big.height);
			ctx.imageSmoothingEnabled = false;
			drawTile(ctx, s.tile, pal(s.tile), 0, 0, z);
			for (let l = 0; l < s.lines; l++) lineBox((s.first + l) % TILE_SIZE, "#ff0");
			if (s.drum >= 0)
				for (let l = 0; l < s.drumLines; l++)
					lineBox((s.drum + l) % TILE_SIZE, "#f0f", s.drumFrom, min(TILE_SIZE - s.drumFrom, lineLength()));
			const st = steps()[playing];
			if (st && st[0] >= 0 && st[3] >= 0)
				for (let j = 0; j < pixelsPerNote(); j++) box(st[0], st[3] * pixelsPerNote() + j, "#fff", 4);
			if (st && st[5] >= 0 && s.drumFrom + st[1] < TILE_SIZE) box(st[5], s.drumFrom + st[1], "#fff", 4);
		},
		play = () => {
			const lead = instrumentParamaters[1].slice(),
				drone = instrumentParamaters[0].slice(),
				notes = melody(),
				all = steps(),
				startTime = audioContext.currentTime + MUSIC_LOOKAHEAD;
			lead[6] = s.lead;
			lead[3] = s.lead == 1 ? 0.002 : 0.04;
			drone[4] = (s.read == DEBUG_MUSIC_LENGTH_READ ? 8 : min(8, notesPerLine() + s.rest16)) / s.tempo;
			const sounds = [new Sound(lead), new Sound(drone), new Sound(instrumentParamaters[2])],
				// Sustained for 1-4 eighths
				leads = [1, 2, 3, 4].map((length) => {
					const p = lead.slice();
					p[4] = (length - 1) / s.tempo;
					return new Sound(p);
				});
			let next = 0;
			console.log("music", JSON.stringify(s), "\n" + /** @type {HTMLElement} */ (div.querySelector("pre")).textContent);
			debugMusicTimer = setInterval(() => {
				const now = audioContext.currentTime;
				for (; startTime + next / s.tempo < now + MUSIC_LOOKAHEAD; next++) {
					const i = next % all.length,
						when = startTime + next / s.tempo,
						[, pos, , , length, drum] = all[i];
					if (notes[i][0] != undefined)
						leads[length - 1].playNotePure(musicNote(notes[i][0] + 7), 0.1, MUSIC_VOLUME, when);
					if (s.drone && pos % 8 == 0)
						for (const d of [0, 4]) sounds[1].playNotePure(musicNote(d), -0.1, MUSIC_VOLUME, when);
					const hit = drum >= 0 && s.drumFrom + pos < TILE_SIZE ? pixel(drum, s.drumFrom + pos) : 0;
					if (hit) sounds[2].playNotePure(0, 0, (MUSIC_VOLUME * hit) / 3, when);
				}
				drawBig(floor((now - startTime) * s.tempo) % all.length);
			}, 25);
		},
		restart = () => {
			const on = debugMusicTimer;
			clearInterval(debugMusicTimer);
			debugMusicTimer = 0;
			if (on) play();
			draw();
		};
	div.style.cssText =
		"position:fixed;top:0;right:0;max-height:100%;overflow:auto;background:#bbb;color:#000;font:14px monospace;padding:8px";
	div.onkeydown = div.onkeyup = (e) => e.stopPropagation();
	div.onchange = (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target),
			k = t.dataset.k || "",
			v = +t.value;
		if (k.startsWith("map")) s.map[+k[3]] = v;
		else s[k] = k == "tile" ? clamp(v, 0, TILESET.length / 225 - 1) : v;
		restart();
	};
	div.onclick = (e) => {
		const t = /** @type {HTMLElement} */ (e.target);
		if (t.dataset.tile) {
			s.tile = +t.dataset.tile;
			restart();
		} else if (t.dataset.reset) {
			Object.assign(s, debugMusicDefaults());
			restart();
		} else if (t.dataset.play) {
			debugMusicTimer ? (clearInterval(debugMusicTimer), (debugMusicTimer = 0)) : play();
			draw();
		} else if (t == big) {
			const x = floor(e.offsetX / DEBUG_MUSIC_ZOOM),
				y = floor(e.offsetY / DEBUG_MUSIC_ZOOM),
				line = s.cols ? x : y;
			if (e.shiftKey) s.drum = s.drum == line ? -1 : line;
			else s.first = line;
			restart();
		}
	};
	draw();
	document.body.append(div);
}
