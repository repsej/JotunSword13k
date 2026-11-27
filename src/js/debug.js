/** @format */

// ---------- debug tables ----------

// Debug only: scrollable HTML tables over the game. "m" shows every monster in every version, "l" every lair.
// Click a column header to sort by it, again to reverse. Only called behind `if (DEBUG)`, so uglify drops it all.
let debugDiv;
let debugOpen; // name of the open table

const DEBUG_VERSIONS = ["normal", "hard", "extreme"];
const DEBUG_VERSION_COLORS = ["#fff", "#fa8", "#f66"];
const DEBUG_TERRAINS = ["Water", "Grass", "Jungle", "Mountain", "Snow"]; // the T_ bits, and the letters in "WGJMS"
const DEBUG_BANDS = ["deep water", "shallow water", "beach", "grass", "forest", "mountain", "snow"]; // terrainThresholds

/**
 * Toggles table `name`, or switches to it from the other one.
 * A cell is a value, or {v: sort value, html, tip: hover text}. Strings are left aligned.
 * @param {string} name
 * @param {(string | string[])[]} heads column titles, or [title, hover text]
 * @param {() => any[][]} makeRows
 * @param {number} sortCol column sorted by at first
 * @param {(row: any[]) => string} color text colour of a row
 * @param {[string, () => void]} [button] a button in the top right corner: [label, action]. The rows are made again after it.
 * @param {(row: any[]) => void} [rowClick] called with the row clicked (not on the column titles)
 */
function debugTable(name, heads, makeRows, sortCol, color = () => "#fff", button, rowClick) {
	debugDiv?.remove();
	if (debugOpen == name) return (debugOpen = debugDiv = null);
	debugOpen = name;
	let rows = makeRows();
	const value = (c) => (c?.html == null ? c : c.v);
	let sortDir = 1; // 1 ascending, -1 descending

	const draw = () => {
		// Stable sort, so equal values keep the previous order
		rows.sort((a, b) => {
			const [x, y] = [value(a[sortCol]), value(b[sortCol])];
			return (x < y ? -1 : x > y ? 1 : 0) * sortDir;
		});
		debugDiv.innerHTML =
			"<style>table{margin:1em}td,th{padding:2px 12px;text-align:right}td{position:relative}" +
			"th{position:sticky;top:0;z-index:2;background:#000;color:#ff8;cursor:pointer}" +
			"[data-tip]:hover:after{content:attr(data-tip);position:absolute;right:0;top:100%;z-index:1;" +
			"background:#335;color:#fff;padding:4px 8px;white-space:nowrap;pointer-events:none}" +
			// Hovering a sprite shows a big copy next to it. The tooltips and big sprites ignore the mouse, so they can't be hovered.
			".s{position:relative;display:inline-block}img{width:30px;image-rendering:pixelated}" +
			".big{display:none;position:absolute;left:100%;top:50%;z-index:1;transform:translateY(-50%);width:150px;" +
			"background:#335;padding:8px;pointer-events:none}.s:hover>.big{display:block}" +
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
	debugDiv.style.cssText = "position:fixed;inset:0;overflow:auto;background:#000e;color:#fff;font:16px monospace";
	debugDiv.onclick = (e) => {
		const target = /** @type {HTMLElement} */ (e.target);
		const { col, button: pressed } = target.dataset;
		const tr = /** @type {HTMLTableRowElement} */ (target.closest("tr"));
		if (rowClick && tr?.rowIndex) return rowClick(rows[tr.rowIndex - 1]); // row 0 is the column titles
		if (pressed) {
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

/** Sprite cell html of a monster version (MONSTERS index, version), with a big copy shown on hover */
function debugSprite(type, version) {
	const c = document.createElement("canvas");
	c.width = c.height = TILE_SIZE;
	const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
	drawTile(ctx, MONSTERS[type][0], /** @type {number} */ (MONSTERS[type][7 + version]), 0, 0);
	// drawTile fills each pixel 1.15 wide (against seams), which leaves faint half-transparent pixels on the
	// right/bottom edges. Upscaled they show as ghost pixels, so clear them.
	const img = ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
	for (let i = 3; i < img.data.length; i += 4) if (img.data[i] < 255) img.data[i] = 0;
	ctx.putImageData(img, 0, 0);
	const src = c.toDataURL();
	return `<span class=s><img src=${src}><img class=big src=${src}></span>`;
}

/** Stats of a monster version, the same numbers as the Monster constructor */
function debugMonster(type, version) {
	const [, size, base, hp, damage, speed, terrains, , , , name] = MONSTERS[type];
	const level = base * MONSTER_VERSIONS[version];
	return {
		level,
		name,
		hp: Math.round(MONSTER_HP * hp * level),
		damage: Math.round(MONSTER_DAMAGE * damage * level),
		speed,
		size: Math.round(size * (1 + version * MONSTER_GROW) * 100) / 100,
		terrains,
	};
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
		// Clicking a monster plays its hurt voice, as in the game
		(row) => monsterVoice(MONSTERS[row[0].type]).playNotePure(-MONSTER_VOICE_DOWN * row[3].v, 0, 1)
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
			["random", "New random monsters every time it's entered (LAIR_RANDOM)"],
			"found",
			"cleared",
			["", "Number of monsters"],
			"monsters",
		],
		() =>
			lairs
				.filter((l) => !l.temple)
				.map((l) => {
					const monsters = l.monsters.map(([type, version]) => debugMonster(type, version));
					const names = l.monsters.map(([type, version]) => MONSTER_VERSION_NAMES[version] + MONSTERS[type][10]);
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
						{ v: +l.random, html: l.random ? "yes" : "" },
						{ v: l.found, html: l.found ? "yes" : "" },
						{ v: l.cleared, html: l.cleared ? "yes" : "" },
						{ v: monsters.length, html: l.monsters.map(([type, version]) => debugSprite(type, version)).join("") },
						// Repeated names counted, e.g. "hard orc, 4× orc"
						[...new Set(names)]
							.map((n) => {
								const count = names.filter((m) => m == n).length;
								return (count > 1 ? count + "× " : "") + n;
							})
							.join(", "),
					];
				}),
		0,
		(row) => (row[10].v ? "#888" : "#fff"), // cleared lairs grey
		// The random lairs pick new monsters, as when they're entered
		[
			"Reroll random lairs",
			() => lairs.forEach((l) => l.random && lairPick(l, new RandomGenerator(Math.random() * 1e9))),
		]
	);
}

// ---------- fps counter ----------

let debugFrames = 0; // frames since the last update of the shown fps
let debugFpsTime = 0; // performance.now() at that update
let debugFpsText = "";

/** Draws the frame rate in the top left corner, averaged over half a second. Called after everything else is drawn. */
function debugFps(ctx) {
	const now = performance.now();
	debugFrames++;
	if (now - debugFpsTime > 500) {
		debugFpsText = Math.round((debugFrames * 1000) / (now - debugFpsTime)) + " fps";
		debugFrames = 0;
		debugFpsTime = now;
	}
	const h = Math.min(W, H) / 20; // line height, scaled with the screen like the HUD
	ctx.font = h * 0.8 + "px monospace";
	ctx.textAlign = "left";
	ctx.fillStyle = "#000a";
	ctx.fillRect(0, 0, ctx.measureText(debugFpsText).width + h / 2, h);
	ctx.fillStyle = "#ff0";
	ctx.fillText(debugFpsText, h / 4, h * 0.75);
}
