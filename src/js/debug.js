/** @format */

// Only called behind `if (DEBUG)`, so uglify drops it all
let debugDiv;
let debugOpen;

const DEBUG_VERSIONS = ["normal", "hard", "extreme", "legendary"];
const DEBUG_BLINK = "lg 500ms steps(1) infinite";
const DEBUG_VERSION_COLORS = ["#fff", "#fa8", "#f66", "#fd4"];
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
function debugTable(name, heads, makeRows, sortCol, color = () => "#fff", button, rowClick) {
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
			"background:#335;color:#fff;padding:4px 8px;white-space:nowrap;pointer-events:none}" +
			// The tooltips and big sprites ignore the mouse, so they can't be hovered
			".s{position:relative;display:inline-block}img{width:30px;image-rendering:pixelated}" +
			".big{display:none;position:absolute;left:100%;top:50%;z-index:1;transform:translateY(-50%);" +
			"background:#335;padding:8px;pointer-events:none}.big img{width:150px;display:block}.s:hover>.big{display:block}" +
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
	debugDiv.style.cssText = "position:fixed;inset:0;overflow:auto;background:#000e;color:#fff;font:16px monospace";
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

/** Variants, then lairs, monsters, balance, then off */
function debugTablesNext() {
	(
		({
			variants: debugLairsToggle,
			lairs: debugMonstersToggle,
			monsters: debugBalanceToggle,
			balance: debugBalanceToggle,
		})[debugOpen] || debugVariantsToggle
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
		(row) => (row[11].v ? "#888" : "#fff"),
		["Pick again", () => lairs.forEach((l) => !l.temple && lairPick(l, new RandomGenerator(Math.random() * 1e9)))]
	);
}

// ---------- balance ----------

const DEBUG_VISITS = 200; // per lair
// Wanted stat levels relative to each other: Strength, Health, Movement, Length, Fury, Luck, Healing. The simulated player
// buys the open stat furthest below its share, and saves up for it when it can't pay.
const DEBUG_BUY = [30, 20, 20, 10, 30, 30, 20];
// Ready for a realm when clearing one of its lairs takes at most this long on average, retries included
const DEBUG_READY_SECONDS = 60;
// Touches a good player takes per minute of fighting. A clear fails if the player dies; it then retries.
const DEBUG_TOUCHES_PER_MIN = 1;
const DEBUG_WALK = 15; // seconds per visit at Movement level 1, for walking in, collecting gold and leaving
const DEBUG_GRIND_MAX = 5000; // visits, then it shows ∞

/**
 * Plays through the realms without fighting. Before a realm, the player revisits the lairs of the last one until it is
 * ready for it (the grind). Each clear pays the gold of an average visit, which buys levels at the open temples. Gold
 * picked up before dying is ignored, and seconds ignore hitting several monsters in one swing.
 */
function debugBalanceToggle() {
	const avg = (list) => list.reduce((s, v) => s + v, 0) / list.length,
		round = (v) => (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)),
		spread = (list) => ({
			v: avg(list),
			html: `${round(avg(list))} <small style=color:#888>${round(Math.min(...list))}-${round(Math.max(...list))}</small>`,
			tip: "Average, lowest-highest over " + DEBUG_VISITS + " visits",
		}),
		minutes = (s) => round(s / 60);
	debugTable(
		"balance",
		[
			["realm", "Reveal order"],
			"lvl",
			["levels", "Player stat levels (shown as in the game) while in this realm: " + STATS.map((s) => s[0]).join(", ")],
			["dps", "Strength x Fury"],
			"health",
			["monsters", "Monsters per visit"],
			["level sum", "Sum of the monster levels per visit"],
			["fight", "Seconds: total monster hp / dps"],
			["hits", "Health / average monster damage: touches the player can take"],
			["tries", "Visits per clear, at " + DEBUG_TOUCHES_PER_MIN + " touches per minute of fighting"],
			["clear", "Seconds per clear: walking, fighting and retries"],
			["gold", "Gold per clear"],
			["grind", "Visits to the last realm's lairs before the player is ready for this one"],
			"grind min",
			["played min", "Minutes played before the grind"],
			["grind / played", "Above 1, players may give up"],
		],
		() => {
			const saved = player.lvl,
				lvl = (player.lvl = saved.map(() => 0)),
				rows = [],
				dps = () => playerStat(STAT_STRENGTH) * playerStat(STAT_HASTE),
				// Sacks per monster at the current Luck: [not last, last]
				sacks = () => [0, 1].map((last) => avg([...Array(DEBUG_VISITS)].map(() => monsterSacks(last)))),
				// Per visit, at the current stats
				fight = (v) => v.hp / dps(),
				walk = () => (DEBUG_WALK * STATS[STAT_AGILITY][1]) / playerStat(STAT_AGILITY),
				hits = (v) => playerStat(STAT_HEALTH) / v.damage,
				// 1 / the chance of fewer touches than kill, with touches Poisson distributed
				tries = (v) => {
					const touches = (fight(v) * DEBUG_TOUCHES_PER_MIN) / 60;
					let chance = 0;
					for (let k = 0, term = Math.exp(-touches); k < hits(v); term *= touches / ++k) chance += term;
					return Math.min(1e3, 1 / chance);
				},
				// A failed try dies halfway through the fight
				clear = (v) => walk() + fight(v) + (tries(v) - 1) * (walk() + fight(v) / 2),
				gold = (v, s) => v.rest * s[0] + v.last * s[1],
				lairAvg = (l, f) => avg(l.visits.map(f)),
				realmLairs = [];
			let money = 0,
				played = 0;

			// The monsters don't depend on the player, so each lair's visits are picked once
			for (let step = 0; step < GRID * GRID; step++)
				realmLairs.push(
					lairs
						.filter((l) => l.zone == REVEAL_ORDER[step] && !l.temple)
						.map((l) => {
							const kept = l.monsters,
								visits = [];
							for (let i = DEBUG_VISITS; i--;) {
								lairPick(l, new RandomGenerator(Math.random() * 1e9));
								const monsters = l.monsters.map(
									([type, version, level]) => new Monster(l, MONSTERS[type], version, level)
								);
								const sum = (f) => monsters.reduce((s, m) => s + f(m), 0);
								visits.push({
									count: monsters.length,
									levels: sum((m) => m.level),
									hp: sum((m) => m.maxHp),
									damage: sum((m) => m.damage) / monsters.length,
									// Gold, before the sacks
									last: goldAmount(monsters.at(-1).level),
									rest: sum((m) => goldAmount(m.level)) - goldAmount(monsters.at(-1).level),
								});
							}
							l.monsters = kept;
							return { l, visits };
						})
				);

			const buy = (step) => {
				for (;;) {
					const stat = STATS.map((s, i) => i)
						.filter((i) => STATS[i][3] <= step)
						.sort((a, b) => (lvl[a] + 1) / DEBUG_BUY[a] - (lvl[b] + 1) / DEBUG_BUY[b])[0];
					if (stat == null || money < (lvl[stat] + 1) * STATS[stat][4]) return;
					money -= (lvl[stat] + 1) * STATS[stat][4];
					lvl[stat]++;
				}
			};

			for (let step = 0; step < GRID * GRID; step++) {
				const here = realmLairs[step],
					playedBefore = played;
				let grind = 0,
					grindTime = 0;
				// Revisit the last realm's lairs in turn
				while (step && avg(here.map((r) => lairAvg(r, clear))) > DEBUG_READY_SECONDS && grind < DEBUG_GRIND_MAX) {
					const r = realmLairs[step - 1][grind++ % realmLairs[step - 1].length],
						s = sacks();
					grindTime += lairAvg(r, clear);
					money += lairAvg(r, (v) => gold(v, s));
					buy(step);
				}
				played += grindTime;
				const s = sacks(),
					ratio = grindTime / playedBefore;
				for (const r of here) {
					const column = (f) => spread(r.visits.map(f));
					rows.push([
						step + 1,
						r.l.level,
						{ v: step, html: lvl.map((n) => n + 1).join(" ") },
						round(dps()),
						playerStat(STAT_HEALTH),
						column((v) => v.count),
						column((v) => v.levels),
						column(fight),
						column(hits),
						column(tries),
						column(clear),
						column((v) => gold(v, s)),
						grind < DEBUG_GRIND_MAX ? grind : "∞",
						minutes(grindTime),
						minutes(playedBefore),
						{ v: ratio || 0, html: `<span style=color:${ratio > 1 ? "#f66" : "#8f8"}>${round(ratio || 0)}</span>` },
					]);
					played += lairAvg(r, clear);
					money += lairAvg(r, (v) => gold(v, s));
				}
				// Its temple opens once the realm is cleared
				buy(step + 1);
			}
			player.lvl = saved;
			return rows;
		},
		0,
		(row) => (row[0] % 2 ? "#fff" : "#adf"),
		["Simulate again", () => {}]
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
		(row) => (row[0].v > 8 ? "#ff8" : "#fff"),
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
