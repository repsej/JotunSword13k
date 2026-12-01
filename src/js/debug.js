/** @format */

// Only called behind `if (DEBUG)`, so uglify drops it all
let debugDiv;
let debugOpen;

const DEBUG_VERSIONS = ["normal", "hard", "extreme", "legendary"];
const DEBUG_BLINK = "lg 500ms steps(1) infinite";
const DEBUG_VERSION_COLORS = ["#000", "#a50", "#c00", "#860"]; // on light grey
const DEBUG_TERRAINS = ["Water", "Grass", "Jungle", "Mountain", "Snow"]; // the T_ bits
const DEBUG_BANDS = ["deep water", "shallow water", "beach", "grass", "forest", "mountain", "snow"];

/**
 * A cell is a value, or {v: sort value, html, tip: hover text}
 * @param {string} name
 * @param {(string | string[])[]} heads column titles, or [title, hover text]
 * @param {() => any[][]} makeRows
 * @param {number} sortCol column sorted by at first
 * @param {(row: any[]) => string} color text colour of a row
 * @param {[string, () => void]} [button] a button in the top right corner: [label, action]. The rows are made again after it.
 * @param {(row: any[], target: HTMLElement) => any} [rowClick] called with the row and element clicked (not on the column
 * titles). The rows are made again if it returns true.
 */
function debugTable(name, heads, makeRows, sortCol, color = () => "#000", button, rowClick) {
	debugDiv?.remove();
	if (debugOpen == name) return (debugOpen = debugDiv = null);
	debugOpen = name;
	let rows = makeRows();
	const value = (c) => (c?.html == null ? c : c.v);
	let sortDir = 1;

	const draw = () => {
		rows.sort((a, b) => {
			const [x, y] = [value(a[sortCol]), value(b[sortCol])];
			return (x < y ? -1 : x > y ? 1 : 0) * sortDir;
		});
		debugDiv.innerHTML =
			"<style>table{margin:1em}td,th{padding:2px 12px;text-align:right}td{position:relative}" +
			"th{position:sticky;top:0;z-index:2;background:#000;color:#ff8;cursor:pointer}" +
			"[data-tip]:hover:after{content:attr(data-tip);position:absolute;right:0;top:100%;z-index:1;" +
			"background:#bbb;color:#000;border:1px solid #000;padding:4px 8px;white-space:nowrap;pointer-events:none}" +
			// The tooltips and big sprites ignore the mouse, so they can't be hovered
			".s{position:relative;display:inline-block}img{width:30px;image-rendering:pixelated}" +
			".big{display:none;position:absolute;left:100%;top:50%;z-index:1;transform:translateY(-50%);" +
			"background:#bbb;border:1px solid #000;padding:8px;pointer-events:none}.big img{width:150px;display:block}.s:hover>.big{display:block}" +
			// The dances of Monster.update, only while hovered. The big sprite's frame is its own span, so it stays put.
			".s:not(:hover) img{animation:none!important}.s:not(:hover) .g{display:none}" +
			"@keyframes lg{50%{opacity:0}}.g{position:absolute;left:0;top:0}.big .g{left:8px;top:8px}" +
			"@keyframes fx{50%{scale:-1 1}}@keyframes fy{50%{scale:1 -1}}" +
			"@keyframes fg{0%{scale:1.1}50%{scale:.9}}" +
			"</style>" +
			(button ? `<button data-button=1 style=position:fixed;top:8px;right:24px;z-index:3>${button[0]}</button>` : "") +
			"<table><tr>" +
			heads
				.map((head, i) => {
					const [title, tip] = [head].flat();
					return (
						`<th data-col=${i}${tip ? ` data-tip="${tip}"` : ""}>` +
						title +
						(i == sortCol ? (sortDir > 0 ? " ▲" : " ▼") : "")
					);
				})
				.join("") +
			rows
				.map(
					(row) =>
						`<tr style=color:${color(row)}>` +
						row
							.map((c) => {
								const html = c?.html ?? c;
								return (
									`<td${c?.tip ? ` data-tip="${c.tip}"` : ""}` +
									`${typeof html == "string" ? " style=text-align:left" : ""}>${html}`
								);
							})
							.join("")
				)
				.join("") +
			"</table>";
	};

	debugDiv = document.createElement("div");
	// Opaque light grey, so the dark palettes show
	debugDiv.style.cssText = "position:fixed;inset:0;overflow:auto;background:#bbb;color:#000;font:16px monospace";
	debugDiv.onclick = (e) => {
		const target = /** @type {HTMLElement} */ (e.target);
		const { col, button: pressed } = target.dataset;
		const tr = /** @type {HTMLTableRowElement} */ (target.closest("tr"));
		if (rowClick && tr?.rowIndex) {
			if (!rowClick(rows[tr.rowIndex - 1], target)) return;
			rows = makeRows();
		} else if (pressed) {
			button[1]();
			rows = makeRows();
		} else if (col) {
			sortDir = +col == sortCol ? -sortDir : 1;
			sortCol = +col;
		} else return;
		draw();
	};
	draw();
	document.body.append(debugDiv);
}

function debugSprite(type, version) {
	const draw = (pal) => {
		const c = document.createElement("canvas");
		c.width = c.height = TILE_SIZE;
		const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
		drawTile(ctx, MONSTERS[type][0], pal, 0, 0);
		// drawTile's overlap against seams leaves faint ghost pixels on the right and bottom edges
		const img = ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
		for (let i = 3; i < img.data.length; i += 4) if (img.data[i] < 255) img.data[i] = 0;
		ctx.putImageData(img, 0, 0);
		return c.toDataURL();
	};
	const [tile, , , , speed] = MONSTERS[type],
		ms = 1000 / (1 + speed * 2) / (tile == SPRITE_BAT ? 2 : 1),
		dance = `${tile == SPRITE_BAT ? "fy" : tile == SPRITE_MISSILE ? "fg" : "fx"} ${ms}ms steps(1) infinite ${-Math.random() * ms}ms`,
		img = (src, blink) =>
			`<img ${blink ? "class=g " : ""}style="animation:${dance}${blink ? "," + DEBUG_BLINK : ""}" src=${src}>`,
		// Legendaries: a bright copy on top blinks, as their palette does in the game
		sprite =
			img(draw(/** @type {number} */ (monsterPal(MONSTERS[type], version)))) +
			(version > 2 ? img(draw(PAL_GOLD_BRIGHT), 1) : "");
	return `<span class=s>${sprite}<span class=big>${sprite}</span></span>`;
}

/** The same numbers as the Monster constructor */
/** level: the version's start level if not given */
function debugMonster(type, version, level = MONSTERS[type][2] * MONSTER_VERSIONS[version]) {
	const [, size, , hp, speed, terrains, , name] = MONSTERS[type];
	return {
		level,
		name,
		hp: Math.round(MONSTER_HP * hp * level),
		damage: Math.round((MONSTER_DAMAGE * level) / hp),
		speed,
		size:
			Math.round(
				size * (level / MONSTERS[type][2]) ** MONSTER_GROW * (1 + Math.min(version, 2) * MONSTER_VERSION_GROW) * 100
			) / 100,
		terrains,
	};
}

/** Variants, then lairs, monsters, then off */
function debugTablesNext() {
	(
		({ variants: debugLairsToggle, lairs: debugMonstersToggle, monsters: debugMonstersToggle })[debugOpen] ||
		debugVariantsToggle
	)();
}

/** Each monster in its 4 versions side by side, to compare the palettes. Click a row to hear it. */
function debugVariantsToggle() {
	debugTable(
		"variants",
		["lvl", "name", ...DEBUG_VERSIONS, "palette"],
		() =>
			MONSTERS.map(([, , level, , , , pal, name], type) => [
				level,
				name,
				...MONSTER_VERSIONS.map((_, version) => ({ v: version, html: debugSprite(type, version), type })),
				pal,
			]),
		0,
		undefined,
		undefined,
		(row) => {
			monsterVoice(MONSTERS[row[2].type]).playNotePure(0, 0, 1);
		}
	);
}

/**
 * In a lair its monsters die. In a zone, or over one on the overview map, its lairs are found and cleared, with the
 * gold they would drop. On the overview map the gold then buys all the levels it can at that zone's temple.
 */
function debugWin() {
	const zone = player.place ? player.camZone : islandZoneAt(player.x, player.y);
	let gold = player.gold,
		levels = 0;
	templeLogZone(zone);
	if (player.place == PLACE_LAIR)
		for (const o of engine.objects) if (o instanceof Monster && o.hp) o.hit(o.hp, MONSTER_DEAD);
	if (player.place < PLACE_LAIR)
		for (const l of lairs)
			if (l.zone == zone && !l.temple) {
				l.found = 1;
				for (const [type, version] of l.monsters) player.killed[type] |= 1 << version;
				l.monsters.forEach(
					([, , level], i) => (player.gold += monsterSacks(i == l.monsters.length - 1) * goldAmount(level))
				);
				lairClear(l);
			}
	gold = player.gold - gold;
	const t = lairs.find((t) => t.temple && t.stat >= 0 && t.zone == zone);
	while (!player.place && t && player.gold >= templePrice(t)) {
		player.gold -= templePrice(t);
		player.lvl[t.stat]++;
		levels++;
	}
	if (!player.place) {
		const say = (text, pal, up) => {
			const f = new FloatText(player, text, pal, FLOAT_SIZE, 2);
			f.oy = up;
			engine.add(f);
		};
		// Read top down: the gold, then what it bought
		say("gold +" + gold, PAL_GOLD, 1.6);
		if (t) say(STATS[t.stat][0] + " " + (player.lvl[t.stat] + 1) + " (+" + levels + ")", t.pal, 1);
	}
}

function debugMonstersToggle() {
	debugTable(
		"monsters",
		["", "lvl", "name", "version", "hp", "dmg", "speed", "size", ["terrain", DEBUG_TERRAINS.join(", ")]],
		() =>
			MONSTERS.flatMap((_, type) =>
				MONSTER_VERSIONS.map((_, version) => {
					const m = debugMonster(type, version);
					return [
						{ v: MONSTERS[type][0], html: debugSprite(type, version), type },
						m.level,
						m.name,
						{ v: version, html: DEBUG_VERSIONS[version] },
						m.hp,
						m.damage,
						m.speed,
						m.size,
						{
							v: m.terrains,
							html: "WGJMS".replace(/./g, (c, i) => (m.terrains & (1 << i) ? c : ".")),
							tip: DEBUG_TERRAINS.filter((_, i) => m.terrains & (1 << i)).join(" & "),
						},
					];
				})
			),
		1,
		(row) => DEBUG_VERSION_COLORS[row[3].v],
		undefined,
		(row) => {
			monsterVoice(MONSTERS[row[0].type]).playNotePure(-MONSTER_VOICE_DOWN * row[3].v, 0, 1);
		}
	);
}

function debugLairsToggle() {
	debugTable(
		"lairs",
		[
			"lvl",
			"zone",
			["step", "Zone reveal order: the zone level is 2 ^ step"],
			["terrain", "The height band at the lair, as in lairsCreate"],
			["budget", "Monster levels may add up to this"],
			["used", "Sum of the monster levels"],
			"hp",
			"dmg",
			["", "Number of monster versions it picks from"],
			["choices", "The monsters it picks from on every visit, and their levels here (lairChoices)"],
			"found",
			"cleared",
			["shoot", "Shooters it wants on each visit. 0: none, nor legendaries, in its choices"],
			["", "Number of monsters"],
			"monsters",
		],
		() =>
			lairs
				.filter((l) => !l.temple && (!player.place || l.zone == player.camZone)) // the zone's, all on the map
				.map((l) => {
					const monsters = l.monsters.map(([type, version, level]) => debugMonster(type, version, level));
					const names = l.monsters.map(([type, version]) => MONSTER_VERSION_NAMES[version] + MONSTERS[type][7]);
					const sum = (key) => monsters.reduce((s, m) => s + m[key], 0);
					const band = terrainThresholds.findIndex(
						(t) => terrainHeight(l.x * widthInPixels, l.y * heightInPixels) <= t
					);
					return [
						l.level,
						l.zone,
						REVEAL_ORDER.indexOf(l.zone),
						{ v: (band + 7) % 7, html: DEBUG_BANDS.at(band) },
						LAIR_BUDGET * (l.level + 1),
						sum("level"),
						sum("hp"),
						sum("damage"),
						l.choices.length,
						{
							v: l.choices.length,
							html: l.choices.map(([type, low, high]) => debugSprite(type, 0) + low + "-" + high + " ").join(""),
						},
						{ v: l.found, html: l.found ? "yes" : "" },
						{ v: l.cleared, html: l.cleared ? "yes" : "" },
						{ v: l.shooters, html: l.shooters || "<b style=color:#c00>NO SHOOT</b>" },
						{ v: monsters.length, html: l.monsters.map(([type, version]) => debugSprite(type, version)).join("") },
						[...new Set(names)]
							.map((n) => {
								const count = names.filter((m) => m == n).length;
								return (count > 1 ? count + "× " : "") + n;
							})
							.join(", "),
					];
				}),
		0,
		(row) => (row[11].v ? "#666" : "#000"),
		["Pick again", () => lairs.forEach((l) => !l.temple && lairPick(l, new RandomGenerator(Math.random() * 1e9)))]
	);
}

// ---------- tuning ----------

// Minutes from first entering each realm to first entering the next, the last to the Temple of Victory: 30 for an expert
const DEBUG_TARGET = [1.4, 1.7, 2.1, 2.5, 3, 3.6, 4.3, 5.2, 6.2];

/** Minutes in realm i against its target, from the realm log */
function debugRealmTarget(i) {
	const next = templeLog[i + 1]?.[0] ?? (player.won || player.time),
		minutes = (next - templeLog[i][0]) / 60;
	return minutes.toFixed(1).padStart(4) + "/" + DEBUG_TARGET[i].toFixed(1) + " min";
}

/** For copying to Claude: also on winning, and with "3" */
function debugStatsLog() {
	const text = [
		"realm, entered (s), gold collected, minutes / target",
		...templeLog.map((e, i) => e && [i + 1, Math.round(e[0]), e[1], debugRealmTarget(i)].join(", ")),
		"won (s): " + Math.round(player.won) + ", played (s): " + Math.round(player.time) + ", gold: " + player.gold,
		"levels: " + STATS.map(([name], i) => name + " " + (player.lvl[i] + 1)).join(", "),
		"LAIR_LEVELS: " + LAIR_LEVELS.join(", ") + ", GOLD_SOFT: " + GOLD_SOFT,
	].join("\n");
	console.log(text);
	navigator.clipboard?.writeText(text).catch(() => {});
}

// ---------- stats ----------

/** The player's stat levels, with − and + buttons, and the gold they cost in all */
function debugStatsToggle() {
	const cost = (i, level = player.lvl[i]) => (STATS[i][4] * level * (level + 1)) / 2,
		button = (step, label) => `<button data-step=${step}>${label}</button>`;
	debugTable(
		"stats",
		["stat", "level", "", "value", ["next", "Price of the next level"], ["gold", "Gold for this many levels"]],
		() => [
			...STATS.map(([name], i) => [
				{ v: i, html: name },
				player.lvl[i] + 1,
				{ v: 0, html: button(-10, "−10") + button(-1, "−") + button(1, "+") + button(10, "+10") },
				round2(playerStat(i)),
				(player.lvl[i] + 1) * STATS[i][4],
				cost(i),
			]),
			[{ v: 9, html: "All" }, "", "", "", "", STATS.reduce((s, _, i) => s + cost(i), 0)],
		],
		0,
		(row) => (row[0].v > 8 ? "#00a" : "#000"),
		["All to 1", () => player.lvl.fill(0)],
		(row, target) => {
			const step = +(target.dataset.step || 0),
				i = row[0].v;
			if (!step || i > 8) return;
			player.lvl[i] = Math.max(0, player.lvl[i] + step);
			player.hp = player.maxHp = playerStat(STAT_HEALTH);
			return true;
		}
	);
}

/** On the map, found or not: the lairs that want no shooters (wild mode wants them everywhere) */
function debugNoShootDraw(ctx, fade) {
	const s = spriteScale() * TILE_SIZE;
	ctx.globalAlpha = fade;
	for (const l of lairs)
		if (!l.temple && !l.shooters) {
			const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
			hudText(ctx, "NO SHOOT " + l.level, sx, sy + s, s / 3);
		}
	ctx.globalAlpha = 1;
}

// ---------- monster voice editor ----------

// The ZzFX parameters: name, slider min, max, step, default. Index 1 is the Sound class's pitch randomness.
const DEBUG_ZZFX = [
	["volume", 0, 3, 0.05, 1],
	["randomness", 0, 1, 0.01, 0],
	["frequency", 20, 3000, 1, 220],
	["attack", 0, 1, 0.01, 0],
	["sustain", 0, 1, 0.01, 0],
	["release", 0, 1, 0.01, 0.1],
	["shape", 0, 3, 1, 0],
	["shapeCurve", 0, 5, 0.1, 1],
	["slide", -100, 100, 0.5, 0],
	["deltaSlide", -200, 200, 1, 0],
	["pitchJump", -1000, 1000, 10, 0],
	["pitchJumpTime", 0, 1, 0.01, 0],
	["repeatTime", 0, 0.5, 0.005, 0],
	["noise", 0, 5, 0.1, 0],
	["modulation", -200, 200, 1, 0],
	["bitCrush", 0, 1, 0.01, 0],
	["delay", 0, 0.5, 0.005, 0],
	["sustainVolume", 0, 1, 0.01, 1],
	["decay", 0, 0.5, 0.01, 0],
	["tremolo", 0, 1, 0.01, 0],
	["filter", -5000, 5000, 10, 0],
];
let debugVoiceDiv;

/**
 * "5": sliders for MONSTER_VOICES. A change plays the voice, goes live in the game and is
 * logged in the console, ready to paste. The buttons play it as each monster that has it, in each version.
 */
function debugVoicesToggle() {
	if (debugVoiceDiv) return (debugVoiceDiv = debugVoiceDiv.remove());
	let voice = 1;
	const div = (debugVoiceDiv = document.createElement("div")),
		users = (v) => MONSTERS.filter((type) => type[8] == v).map((type) => type[7]),
		text = (p) =>
			"[" +
			p
				.map((v, i) => (v == DEBUG_ZZFX[i][4] ? "" : String(+v.toFixed(3)).replace(/^(-?)0\./, "$1.")))
				.join(",")
				.replace(/,+$/, "") +
			"]",
		values = () =>
			[...div.querySelectorAll("input[type=number]")]
				.map((el) => /** @type {HTMLInputElement} */ (el))
				.map((el) => +el.value),
		play = () => new Sound(values()).playNotePure(0, 0, 1),
		draw = () => {
			const p = DEBUG_ZZFX.map(([, , , , def], i) => MONSTER_VOICES[voice][i] ?? def);
			div.innerHTML =
				"<select>" +
				MONSTER_VOICES.map((_, v) => `<option${v == voice ? " selected" : ""}>${v} ${users(v).join(", ")}`).join("") +
				"</select> <button data-play=1>play</button><table>" +
				DEBUG_ZZFX.map(
					([name, min, max, step], i) =>
						`<tr><td>${name}<td><input type=range data-i=${i} min=${min} max=${max} step=${step} value=${p[i]}>` +
						`<td><input type=number data-i=${i} step=${step} value=${p[i]} style=width:6em>`
				).join("") +
				"</table>" +
				MONSTERS.map(([, , , , , , , name, v], type) =>
					v == voice
						? `<div>${name} ` +
							DEBUG_VERSIONS.map(
								(n, version) => `<button data-type=${type} data-version=${version}>${n}</button>`
							).join("") +
							"</div>"
						: ""
				).join("");
		};
	div.style.cssText =
		"position:fixed;top:0;right:0;max-height:100%;overflow:auto;background:#bbb;color:#000;font:14px monospace;padding:8px";
	// Typing in the fields mustn't walk the player
	div.onkeydown = div.onkeyup = (e) => e.stopPropagation();
	// While dragging, only the other field of the parameter follows. The sound plays on release.
	div.oninput = (e) => {
		const t = /** @type {HTMLInputElement} */ (e.target);
		for (const el of div.querySelectorAll(`[data-i="${t.dataset.i}"]`))
			/** @type {HTMLInputElement} */ (el).value = t.value;
	};
	div.onchange = (e) => {
		const t = /** @type {HTMLSelectElement} */ (e.target);
		if (t.tagName == "SELECT") {
			voice = t.selectedIndex;
			return draw();
		}
		const p = values();
		MONSTER_VOICES[voice] = p;
		monsterVoices.length = 0;
		console.log(text(p) + ", // " + voice + " " + users(voice).join(", "));
		play();
	};
	div.onclick = (e) => {
		const { play: playIt, type, version } = /** @type {HTMLElement} */ (e.target).dataset;
		if (playIt) play();
		if (type) monsterVoice(MONSTERS[+type]).playNotePure(-MONSTER_VOICE_DOWN * +version, 0, 1);
	};
	draw();
	document.body.append(div);
}

function round2(v) {
	return Math.round(v * 100) / 100;
}

// ---------- fps counter ----------

let debugPaused = 0;

/** "p" stops everything but drawing, also the play time and the stats */
function debugPause(engine) {
	if (engine.keyWasPressed("p")) debugPaused ^= 1;
	if (debugPaused) engine.keysLast = { ...engine.keys }; // update does this, but doesn't run
	return debugPaused;
}

let debugFrames = 0;
let debugFpsTime = 0;
let debugFpsText = "";

function debugFps(ctx) {
	const now = performance.now();
	debugFrames++;
	if (now - debugFpsTime > 500) {
		debugFpsText = Math.round((debugFrames * 1000) / (now - debugFpsTime)) + " fps";
		debugFrames = 0;
		debugFpsTime = now;
	}
	const h = Math.min(W, H) / 20;
	ctx.font = h * 0.8 + "px monospace";
	ctx.textAlign = "left";
	ctx.fillStyle = "#000a";
	ctx.fillRect(0, 0, ctx.measureText(debugFpsText).width + h / 2, h);
	ctx.fillStyle = "#ff0";
	ctx.fillText(debugFpsText, h / 4, h * 0.75);
}
