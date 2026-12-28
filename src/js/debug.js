/** @format */

// Only called behind `if (DEBUG)`, so uglify drops it all
let debugDiv;
let debugOpen;

const DEBUG_VERSIONS = ["normal", "hard", "elite", "legendary"];
const DEBUG_BLINK = "lg 500ms steps(1) infinite";
const DEBUG_VERSION_COLOURS = ["#000", "#a50", "#c00", "#860"]; // on light grey
const DEBUG_TERRAINS = ["Water", "Grass", "Jungle", "Mountain", "Snow"]; // the T_ bits
const DEBUG_BANDS = ["deep water", "shallow water", "beach", "grass", "forest", "mountain", "snow"];

const DEBUG_SAVES_KEY = "jotun13kDebugSaves";
const DEBUG_PLACES = ["map", "realm", "lair"]; // by PLACE_, a temple shows its name
// Minutes from each realm opening to the next opening, the last to the Temple of Victory: 30 for an expert
const DEBUG_TARGET = [1.4, 1.7, 2.1, 2.5, 3, 3.6, 4.3, 5.2, 6.2];

// The ZzFX parameters: name, slider min, max, step, default. Index 1 is createSound's pitch randomness.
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

/**
 * A cell is a value, or {v: sort value, html, tip: hover text}
 * @param {string} name
 * @param {(string | string[])[]} heads column titles, or [title, hover text]
 * @param {() => any[][]} makeRows
 * @param {number} sortCol column sorted by at first
 * @param {(row: any[]) => string} colour text colour of a row
 * @param {[string, () => void]} [button] a button in the top right corner: [label, action]. The rows are made again after it.
 * @param {(row: any[], target: HTMLElement) => any} [rowClick] called with the row and element clicked (not on the column
 * titles). The rows are made again if it returns true.
 * @param {(row: any[], text: string) => void} [rowEdit] called with the row and new text of an edited input field
 */
function debugToggleTable(name, heads, makeRows, sortCol, colour = () => "#000", button, rowClick, rowEdit) {
	debugDiv?.remove();
	if (debugOpen == name) {
		debugOpen = debugDiv = null;
		return;
	}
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
						`<tr style=color:${colour(row)}>` +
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
		const field = editing();
		if (field != target) field?.blur(); // saves it before the click acts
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
	const editing = () => /** @type {HTMLInputElement} */ (debugDiv.querySelector("input:focus"));
	// Leaving a field draws the table again, which would lose the click that left it: onclick leaves it instead
	debugDiv.onmousedown = (e) => {
		const field = editing();
		if (field && /** @type {HTMLElement} */ (e.target).tagName != "INPUT") e.preventDefault();
	};
	// Typing mustn't walk the player, or close the table with a digit
	debugDiv.onkeydown = (e) => {
		const field = editing();
		if (!field) return;
		e.stopPropagation();
		if (e.key == "Enter") field.blur();
	};
	debugDiv.onchange = (e) => {
		const field = /** @type {HTMLInputElement} */ (e.target);
		rowEdit(rows[field.closest("tr").rowIndex - 1], field.value);
		// Once Tab or a click has moved to the next field, which is then selected again in the new table
		setTimeout(() => {
			if (!debugDiv) return;
			const fields = () => [...debugDiv.querySelectorAll("input")];
			const next = fields().indexOf(editing());
			rows = makeRows();
			draw();
			fields()[next]?.select();
		});
	};
	draw();
	document.body.append(debugDiv);
}

function debugGetSprite(kind, version) {
	const [tile, _size, _startLevel, _hp, speed] = MONSTERS[kind],
		draw = (pal) => getTileCanvas(tile, pal).toDataURL(),
		ms = 1000 / (1 + speed * 2) / (tile == SPRITE_BAT ? 2 : 1),
		dance = `${tile == SPRITE_BAT ? "fy" : tile == SPRITE_MISSILE ? "fg" : "fx"} ${ms}ms steps(1) infinite ${-random() * ms}ms`,
		img = (src, blink) =>
			`<img ${blink ? "class=g " : ""}style="animation:${dance}${blink ? "," + DEBUG_BLINK : ""}" src=${src}>`,
		// Legendaries: a bright copy on top blinks, as their palette does in the game
		sprite =
			img(draw(/** @type {number} */ (monsterGetPalette(kind, version)))) +
			(version == VERSION_LEGENDARY ? img(draw(PAL_GOLD_BRIGHT), 1) : "");
	return `<span class=s>${sprite}<span class=big>${sprite}</span></span>`;
}

/** The same numbers as the Monster constructor. level: the version's start level if not given. */
function debugGetMonster(kind, version, level = MONSTERS[kind][MONSTER_COL_LEVEL] * MONSTER_VERSIONS[version]) {
	const [_tile, _size, _startLevel, hp, speed, terrains, _pal, name] = MONSTERS[kind];
	return {
		level,
		name,
		hp: Math.round(MONSTER_HP * hp * level),
		damage: Math.round((MONSTER_DAMAGE * level) / hp),
		speed,
		size: debugRound(monsterGetSize(kind, version, level)),
		terrains,
	};
}

// Capturing: before the voice editor stops the key, and so the game doesn't also leave the lair or realm
if (DEBUG)
	addEventListener(
		"keydown",
		(e) => {
			if (e.keyCode != KEY_ESC || !(debugDiv || debugVoiceDiv)) return;
			e.stopPropagation();
			debugDiv?.remove();
			debugVoiceDiv?.remove();
			debugOpen = debugDiv = debugVoiceDiv = null;
		},
		true
	);

/** 1-6, 8 and 9. 7 is autoplay, P is in debugUpdatePause. */
function debugCheckKeys() {
	const pressed = (digit) => engineKeyWasPressed(KEY_0 + digit);
	if (pressed(1)) debugShowNextTable();
	if (pressed(2)) debugStatsToggle();
	if (pressed(3)) debugWin();
	if (pressed(4)) debugStatsLog();
	if (pressed(5)) debugVoicesToggle();
	if (pressed(6)) debugSavesToggle();
	if (pressed(8)) debugSave();
	if (pressed(9)) debugFpsToggle();
}

/** Variants, then lairs, monsters, then off */
function debugShowNextTable() {
	(
		({ variants: debugLairsToggle, lairs: debugMonstersToggle, monsters: debugMonstersToggle })[debugOpen] ||
		debugVariantsToggle
	)();
}

/** Each monster in its 4 versions side by side, to compare the palettes. Click a row to hear it. */
function debugVariantsToggle() {
	debugToggleTable(
		"variants",
		["lvl", "name", ...DEBUG_VERSIONS, "palette"],
		() =>
			MONSTERS.map(([tile, size, level, hp, speed, terrains, pal, name], kind) => [
				level,
				name,
				...MONSTER_VERSIONS.map((_, version) => ({ v: version, html: debugGetSprite(kind, version), kind })),
				pal,
			]),
		0,
		undefined,
		undefined,
		(row) => {
			monsterGetVoice(row[2].kind)(0, 0, 1);
		}
	);
}

/**
 * In a lair its monsters die. In a realm, or over one on the overview map, its lairs are found and cleared, with the
 * gold they would drop. On the overview map the gold then buys all the levels it can at that realm's temple.
 */
function debugWin() {
	const zone = player.place ? player.camZone : islandZoneAt(player.x, player.y);
	let gold = player.gold,
		levels = 0;
	if (player.place == PLACE_LAIR)
		for (const o of engineObjects) if (o instanceof Monster && o.hp) o.hit(o.hp, MONSTER_DEAD);
	if (player.place < PLACE_LAIR)
		for (const l of lairs)
			if (l.zone == zone && !l.temple) {
				l.found = 1;
				lairAddMonsters(l); // as on entering, so wild lairs pay their real gold
				const monsters = engineObjects.filter((o) => o instanceof Monster);
				monsters.forEach((monster, i) => {
					player.killed[monster.kind] |= 1 << monster.version;
					player.gold += monsterGetSackCount(i == monsters.length - 1) * goldGetAmount(monster.level);
					engineRemove(monster);
				});
				lairClear(l);
			}
	// Now, not once the camera is in the realm: that starts the next realm's log, and on the map it would wait
	if (player.place < PLACE_LAIR) templeOpen(zone);
	gold = player.gold - gold;
	const t = lairs.find((t) => t.temple > 0 && t.temple <= STATS.length && t.zone == zone),
		stat = t && t.temple - 1;
	while (!player.place && t && player.gold >= templeGetPrice(t)) {
		player.gold -= templeGetPrice(t);
		player.statLevels[stat]++;
		levels++;
	}
	if (!player.place) {
		const say = (text, pal, down) => {
			const y = player.y + (down * getSpriteSize()) / screenHeight / cam.zoom;
			floatText({ x: player.x, y }, text, pal, FLOAT_SIZE, 2);
		};
		// Read top down: the gold, then what it bought
		say("gold +" + gold, PAL_GOLD, 1.6);
		if (t) say(STATS[stat][STAT_COL_NAME] + " " + (player.statLevels[stat] + 1) + " (+" + levels + ")", t.pal, 1);
	}
}

function debugMonstersToggle() {
	debugToggleTable(
		"monsters",
		["", "lvl", "name", "version", "hp", "dmg", "speed", "size", ["terrain", DEBUG_TERRAINS.join(", ")]],
		() =>
			MONSTERS.flatMap((monster, kind) =>
				MONSTER_VERSIONS.map((_, version) => {
					const m = debugGetMonster(kind, version);
					return [
						{ v: monster[MONSTER_COL_TILE], html: debugGetSprite(kind, version), kind },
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
		(row) => DEBUG_VERSION_COLOURS[row[3].v],
		undefined,
		(row) => {
			monsterGetVoice(row[0].kind)(-MONSTER_VOICE_DOWN * row[3].v, 0, 1);
		}
	);
}

function debugLairsToggle() {
	debugToggleTable(
		"lairs",
		[
			"lvl",
			"zone",
			["step", "The realm's place in REVEAL_ORDER, from 0. LAIR_LEVELS has its level."],
			["terrain", "The height band at the lair, as in lairsCreate"],
			["budget", "Monster levels may add up to this"],
			["used", "Sum of the monster levels"],
			"hp",
			"dmg",
			["", "Number of monster versions it picks from"],
			["choices", "The monsters it picks from on every visit, and their levels here (lairsChoose)"],
			"found",
			"cleared",
			["shoot", "Shooters it wants on each visit. 0: none, nor legendaries, in its choices"],
			["", "Number of monsters"],
			"monsters",
		],
		() =>
			lairs
				.filter((l) => !l.temple && (!player.place || l.zone == player.camZone)) // the realm's, all on the map
				.map((l) => {
					const monsters = l.monsters.map(([kind, version, level]) => debugGetMonster(kind, version, level));
					const names = l.monsters.map(
						([kind, version]) => MONSTER_VERSION_NAMES[version] + MONSTERS[kind][MONSTER_COL_NAME]
					);
					const sum = (key) => monsters.reduce((s, m) => s + m[key], 0);
					const band = lairGetTerrain(l);
					return [
						l.level,
						REVEAL_ORDER[l.zone],
						l.zone,
						{ v: (band + 7) % 7, html: DEBUG_BANDS.at(band) },
						LAIR_BUDGET * (l.level + 1),
						sum("level"),
						sum("hp"),
						sum("damage"),
						l.choices.length,
						{
							v: l.choices.length,
							html: l.choices.map(([kind, low, high]) => debugGetSprite(kind, 0) + low + "-" + high + " ").join(""),
						},
						{ v: l.found, html: l.found ? "yes" : "" },
						{ v: l.cleared, html: l.cleared ? "yes" : "" },
						{ v: l.shooters, html: l.shooters || "<b style=color:#c00>NO SHOOT</b>" },
						{ v: monsters.length, html: l.monsters.map(([kind, version]) => debugGetSprite(kind, version)).join("") },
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
		[
			"Pick again",
			() => lairs.forEach((l) => !l.temple && (l.monsters = lairPickMonsters(l, randomGenerator(random() * 1e9)))),
		]
	);
}

// ---------- tuning ----------

/** Minutes in realm i against its target, from the realm log */
function debugFormatRealmTime(i) {
	const next = templeLog[i + 1]?.[LOG_COL_TIME] ?? (player.winTime || player.time),
		minutes = (next - templeLog[i][LOG_COL_TIME]) / 60;
	return minutes.toFixed(1).padStart(4) + "/" + DEBUG_TARGET[i].toFixed(1) + " min";
}

/** For copying to Claude: also on winning, and with "3" */
function debugStatsLog() {
	const text = [
		"realm, opened (s), gold collected, deaths, minutes / target",
		...templeLog
			.slice(0, GRID * GRID)
			.map(
				(e, i) =>
					e &&
					[i + 1, Math.round(e[LOG_COL_TIME]), e[LOG_COL_GOLD], e[LOG_COL_DEATHS], debugFormatRealmTime(i)].join(", ")
			),
		"won (s): " + Math.round(player.winTime) + ", played (s): " + Math.round(player.time) + ", gold: " + player.gold,
		"levels: " + STATS.map(([name], i) => name + " " + (player.statLevels[i] + 1)).join(", "),
		"LAIR_LEVELS: " + LAIR_LEVELS.join(", ") + ", GOLD_SOFT: " + GOLD_SOFT,
	].join("\n");
	console.log(text);
	navigator.clipboard?.writeText(text).catch(() => {});
}

// ---------- stats ----------

/** The player's stat levels and the wild number, to type in or step with the buttons, and the gold the levels cost */
function debugStatsToggle() {
	const wildRow = STATS.length,
		allRow = wildRow + 1,
		cost = (i, level = player.statLevels[i]) => (STAT_GOLD * level * (level + 1)) / 2,
		shown = (i) => (i == wildRow ? player.wild : player.statLevels[i] + 1),
		set = (i, number) => {
			if (i == wildRow) player.wild = max(0, number);
			else player.statLevels[i] = max(0, number - 1);
			player.hp = player.maxHp = playerGetStat(STAT_HEALTH);
		},
		field = (i) => ({ v: shown(i), html: `<input size=6 style=font:inherit;text-align:right value=${shown(i)}>` }),
		button = (step, label) => `<button tabindex=-1 data-step=${step}>${label}</button>`,
		buttons = { v: 0, html: button(-10, "−10") + button(-1, "−") + button(1, "+") + button(10, "+10") };
	debugToggleTable(
		"stats",
		["stat", "level", "", "value", ["next", "Price of the next level"], ["gold", "Gold for this many levels"]],
		() => [
			...STATS.map(([name], i) => [
				{ v: i, html: name },
				field(i),
				buttons,
				debugRound(playerGetStat(i)),
				(player.statLevels[i] + 1) * STAT_GOLD,
				cost(i),
			]),
			[{ v: wildRow, html: "Wild", tip: "Lairs cleared since winning" }, field(wildRow), buttons, "", "", ""],
			[{ v: allRow, html: "All" }, "", "", "", "", STATS.reduce((s, _, i) => s + cost(i), 0)],
		],
		0,
		(row) => (row[0].v == allRow ? "#00a" : "#000"),
		["All to 1", () => player.statLevels.fill(0)],
		(row, target) => {
			const step = +(target.dataset.step || 0),
				i = row[0].v;
			if (!step) return;
			set(i, shown(i) + step);
			return true;
		},
		(row, text) => {
			const number = parseInt(text);
			if (number == number) set(row[0].v, number);
		}
	);
}

// ---------- saves ----------

/** @returns {[number, string][]} each: [when (ms), the text in SAVE_KEY] */
function debugGetSaves() {
	return JSON.parse(localStorage[DEBUG_SAVES_KEY] || "[]");
}

/** "8", or the button in the table: a new slot each time */
function debugSave() {
	document.onvisibilitychange(/** @type {any} */ (0)); // the game's own save
	localStorage[DEBUG_SAVES_KEY] = JSON.stringify([...debugGetSaves(), [Date.now(), localStorage[SAVE_KEY]]]);
	floatText(player, "game saved", PAL_GOLD, FLOAT_SIZE, 2);
}

/** "6": the saved games, newest first */
function debugSavesToggle() {
	debugToggleTable(
		"saves",
		[
			"saved",
			"",
			"place",
			"played",
			["realms", "Cleared"],
			["lairs", "Cleared"],
			"gold",
			["levels", STATS.map(([name]) => name).join(", ")],
			["wild", "Lairs cleared since winning"],
		],
		() =>
			debugGetSaves().map(([when, save]) => {
				const [_zones, l, place, _x, _y, _zone, lair, gold, statLevels, time, winTime, _log, _killed, wild] =
						JSON.parse(save),
					isCleared = (i) => l[i] >> 1;
				return [
					{ v: -when, html: new Date(when).toLocaleString(), when, save },
					{ v: 0, html: "<button data-act=load>load</button> <button data-act=delete>delete</button>" },
					place < PLACE_TEMPLE ? DEBUG_PLACES[place] : lairs[lair].name || "Home",
					{ v: time, html: templeFormatTime(time) },
					min(...lairs.map(({ zone }, i) => (isCleared(i) ? GRID * GRID : zone))),
					lairs.filter(({ temple }, i) => !temple && isCleared(i)).length,
					gold,
					statLevels.map((n) => n + 1).join(" "),
					winTime ? wild || 0 : "",
				];
			}),
		0,
		undefined,
		["Save now", debugSave],
		([{ when, save }], target) => {
			const { act } = target.dataset;
			if (act == "load") {
				document.onvisibilitychange = null; // or it saves again while reloading
				localStorage[SAVE_KEY] = save;
				location.reload();
			}
			if (act == "delete") {
				localStorage[DEBUG_SAVES_KEY] = JSON.stringify(debugGetSaves().filter(([savedWhen]) => savedWhen != when));
				return true;
			}
		}
	);
}

// ---------- monster voice editor ----------

let debugVoiceDiv;

/**
 * "5": sliders for MONSTER_VOICES. A change plays the voice, goes live in the game and is
 * logged in the console, ready to paste. The buttons play it as each monster that has it, in each version.
 */
function debugVoicesToggle() {
	if (debugVoiceDiv) {
		debugVoiceDiv.remove();
		debugVoiceDiv = null;
		return;
	}
	let voice = 1;
	const div = (debugVoiceDiv = document.createElement("div")),
		users = (v) =>
			MONSTERS.filter((monster) => monster[MONSTER_COL_VOICE] == v).map((monster) => monster[MONSTER_COL_NAME]),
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
		play = () => createSound(values())(0, 0, 1),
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
				MONSTERS.map(([tile, size, level, hp, speed, terrains, pal, name, v], kind) =>
					v == voice
						? `<div>${name} ` +
							DEBUG_VERSIONS.map(
								(n, version) => `<button data-kind=${kind} data-version=${version}>${n}</button>`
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
		const { play: playIt, kind, version } = /** @type {HTMLElement} */ (e.target).dataset;
		if (playIt) play();
		if (kind) monsterGetVoice(+kind)(-MONSTER_VOICE_DOWN * +version, 0, 1);
	};
	draw();
	document.body.append(div);
}

function debugRound(v) {
	return Math.round(v * 100) / 100;
}

// ---------- title ----------

let debugOpenAll = 0;
let debugTitleClear = "c - clear savegame";
let debugTitleOpenAll = "o - open all realms and temples";

function debugTitleListen() {
	// Capture, so it runs before the title's own key handler
	addEventListener(
		"keydown",
		(e) => {
			if (engineBgFunction != titleDraw || !"co".includes(e.key)) return;
			// Before focus they give focus too, like every key. After it they mustn't start the game.
			if (titleText != "Click to focus") e.stopPropagation();
			if (e.key == "c") {
				delete localStorage[SAVE_KEY];
				debugTitleClear = "savegame cleared";
			} else {
				debugOpenAll = 1; // only a flag: loading the save would undo it
				debugTitleOpenAll = "all realms and temples will open";
			}
		},
		true
	);
}

function debugDrawTitle(s) {
	hudDrawText(debugTitleClear, screenWidth / 2, screenHeight - s * 4, s * 0.9, "center", "#aab");
	hudDrawText(debugTitleOpenAll, screenWidth / 2, screenHeight - s * 2.6, s * 0.9, "center", "#aab");
}

// ---------- over the game ----------

function debugDraw() {
	if (debugFpsOn) debugDrawFps();
	hudDrawText(
		"1 tables, 2 stats, 3 win, 4 log, 5 voices, 6 saves, 7 autoplay on/off, 8 save, 9 fps, P pause",
		screenWidth / 2,
		screenShortSide / 30,
		screenShortSide / 60
	);
	if (debugPaused) hudDrawText("PAUSE", screenWidth / 2, screenHeight / 2, screenShortSide / 10);
}

// ---------- pause ----------

let debugPaused = 0;

/** "p" stops everything but drawing, also the play time and the stats */
function debugUpdatePause() {
	if (engineKeyWasPressed(KEY_P)) debugPaused ^= 1;
	if (debugPaused) engineKeyPressed = 0; // update does this, but doesn't run
	return debugPaused;
}

// ---------- fps counter ----------

let debugFpsOn = 0;
let debugFrames = 0;
let debugFpsTime = 0;
let debugFpsText = "";

/** "9". Starts counting from now. */
function debugFpsToggle() {
	debugFpsOn ^= 1;
	debugFrames = 0;
	debugFpsTime = performance.now();
	debugFpsText = "";
}

function debugDrawFps() {
	const now = performance.now();
	debugFrames++;
	if (now - debugFpsTime > 500) {
		debugFpsText = Math.round((debugFrames * 1000) / (now - debugFpsTime)) + " fps";
		debugFrames = 0;
		debugFpsTime = now;
	}
	const h = screenShortSide / 20;
	engineCtx.font = h * 0.8 + "px monospace";
	engineCtx.textAlign = "left";
	engineCtx.fillStyle = "#000a";
	engineCtx.fillRect(0, 0, engineCtx.measureText(debugFpsText).width + h / 2, h);
	engineCtx.fillStyle = "#ff0";
	engineCtx.fillText(debugFpsText, h / 4, h * 0.75);
}
