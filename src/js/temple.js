/** @format */

// Temples and the home are lairs too (temple: 1), so finding, entering, leaving and saving work the same.
// A temple stays closed until its realm is cleared.
const HOME_REALM = 1;
// By realm: Strength red, Health pink, Movement cyan, Length blue, Fury fire, Luck green, Healing purple, Knowledge ice,
// Victory gold. Not grey (closed), yellow (lit) or brown (Home).
const TEMPLE_PALETTES = [1, 14, 15, 2, 6, 0, 3, 8, 11];
const KNOWLEDGE_REALM = 8;
const KNOWLEDGE_COLUMNS = 4;
const KNOWLEDGE_PAGE = 12; // monsters
const KNOWLEDGE_TOP = 4.6; // HUD icon sizes: the first row's centre
const KNOWLEDGE_GAP = 2.8;
const KNOWLEDGE_SIZE = 1.5;
const KNOWLEDGE_BOX = 1.8; // grey square for each monster
const KNOWLEDGE_MARGIN = 0.4; // above the first boxes, in the dark area behind them all
const TEMPLE_ARROW = 0.25; // of the screen's shorter side from the centre
const TEMPLE_SIZE = 0.8; // of the screen's shorter side
const ALTAR_SIZE = 0.6; // sprite sizes
const BEST_KEY = "jotun13kBest"; // not in the save, so it survives starting over
const WIN_SPARKLE = 3; // seconds
const WIN_SPARKLE_DENSITY = 30;
const WIN_NOTES = [0, 4, 7, 12, 16, 19, 24]; // semitones
const WIN_NOTE_TIME = 0.1; // seconds
let templeReset = 0; // the first offering at the Temple of Victory only asks
let templeLit = 0; // the button the player is at, plus 1
let templePage = 0; // Temple of Knowledge
/** [start level, MONSTERS index, version] of every monster, weakest first */
const KNOWLEDGE = MONSTERS.flatMap(([, , level], type) =>
	MONSTER_VERSIONS.map((times, version) => [level * times, type, version])
).sort((a, b) => a[0] - b[0]);
/** [time, all gold collected] on first entering each realm, in REVEAL_ORDER, then on winning with the stat levels after */
let templeLog = [];

/** Screen pixels from the temple's centre, so the altar stands on its bottom edge */
function templeAltarDown() {
	return (TEMPLE_SIZE * min(W, H) - ALTAR_SIZE * spriteScale() * TILE_SIZE) / 2;
}

/** step: the realm's place in REVEAL_ORDER. The last realm has the Temple of Victory. */
function templeCreate(zone, step) {
	const stat = STATS.findIndex((s) => s[3] == step + 1),
		win = +(step == GRID * GRID - 1),
		know = +(step == KNOWLEDGE_REALM - 1);
	if (stat >= 0 || win || know)
		lairs.push({
			x: ((zone % GRID) + 0.5) / GRID,
			y: (floor(zone / GRID) + 0.4) / GRID, // where the player starts in the first realm
			zone,
			temple: 1,
			stat,
			win,
			know,
			name: win ? "Victory" : know ? "Knowledge" : STATS[stat][0],
			pal: TEMPLE_PALETTES[step],
			monsters: [],
			found: 1,
			cleared: 1,
		});
}

function templeOpen(t) {
	return t.home || zones[t.zone].open;
}

/** Every realm has one, and it names the realm */
function templeOf(zone) {
	return lairs.find((t) => t.temple && !t.home && t.zone == zone);
}

/** Opens it once the player sees the cleared realm */
function templeShow(zone) {
	const z = zones[zone],
		t = templeOf(zone);
	if (z.cleared && !z.open && (z.open = 1) && t) {
		sound_appear.play();
		sparkleLair(t);
	}
}

function templePrice(t) {
	return t.stat < 0 ? 0 : (player.lvl[t.stat] + 1) * STATS[t.stat][4];
}

function templeLogZone(zone) {
	templeLog[REVEAL_ORDER.indexOf(zone)] ||= [player.time, playerGoldTotal()];
}

function templeEnter() {
	templeReset = templeLit = 0;
}

/**
 * Each: [tile, place (-1 left, 0 middle, 1 right), usable, action]
 * @returns {[number, number, boolean, () => any][]}
 */
function templeButtons(t) {
	const turn = (step) => {
		templePage += step;
		sound_ping.play();
	};
	return t.home
		? [[SPRITE_MUSIC, 0, true, musicToggle]]
		: t.know
			? [
					[SPRITE_ARROW, -1, templePage > 0, () => turn(-1)],
					[SPRITE_ARROW, 1, templePage < KNOWLEDGE.length / KNOWLEDGE_PAGE - 1, () => turn(1)],
				]
			: [[SPRITE_ALTAR, 0, player.gold >= templePrice(t), () => templeDonate(t)]];
}

/** Screen position: on the temple's bottom edge */
function templeButtonSpot(t, place) {
	const [sx, sy] = islandWorldToScreen(t.x * widthInPixels, t.y * heightInPixels);
	return [sx + place * TEMPLE_ARROW * min(W, H), sy + templeAltarDown()];
}

function templeButtonsFind() {
	const [px, py] = playerFeet();
	templeLit =
		templeButtons(player.lair).findIndex(([, place, usable]) => {
			const [x, y] = templeButtonSpot(player.lair, place);
			return usable && Math.hypot(x - px, y - py) / spriteScale() / TILE_SIZE < LAIR_NEAR;
		}) + 1;
}

function templePress() {
	if (templeLit) templeButtons(player.lair)[templeLit - 1][3]();
}

/** The first visit to the Temple of Victory stops the clock, once the camera is there */
function templeWin() {
	localStorage[BEST_KEY] = min(localStorage[BEST_KEY] || 1e9, (player.won = player.time));
	templeLog[GRID * GRID] = [player.won, playerGoldTotal(), ...player.lvl];
	if (DEBUG) debugStatsLog();
	WIN_NOTES.map((n, i) => sound_appear.playNotePure(n, 0, 1, audioContext.currentTime + i * WIN_NOTE_TIME));
	const [x, y] = islandScreenToWorld(0, 0);
	engineAdd(new Sparkle(x, y, widthInPixels / cam.zoom, heightInPixels / cam.zoom, WIN_SPARKLE, WIN_SPARKLE_DENSITY));
}

function templeDonate(t) {
	if (t.win) {
		if (templeReset) {
			document.onvisibilitychange = null; // or it saves again while reloading
			delete localStorage[SAVE_KEY];
			location.reload();
		}
		templeReset = 1;
		return sound_appear.play();
	}
	player.gold -= templePrice(t);
	player.lvl[t.stat]++;
	sound_pickup.play();
	engineAdd(new Burst(player, t.pal, 24, 2));
}

/** Drawn with the HUD, so they're in front of the player. Altars blink to draw the player there. */
function templeButtonsDraw(ctx) {
	const t = player.lair;
	if (camZoomedToLair() && player.place >= PLACE_TEMPLE)
		templeButtons(t).forEach(([tile, place, usable], i) =>
			drawTileCentred(
				ctx,
				tile,
				!usable
					? PAL_GREY
					: i + 1 == templeLit || (tile == SPRITE_ALTAR && engineLast % 600 < 300)
						? PAL_YELLOW
						: t.pal,
				...templeButtonSpot(t, place),
				ALTAR_SIZE * spriteScale() * TILE_SIZE,
				place || 1
			)
		);
}

/** s: the HUD's icon size */
function templeTextDraw(ctx, s) {
	const t = player.lair;
	if (player.place == PLACE_HOME && camZoomedToLair()) {
		hudText(ctx, "Home", W / 2, s * 2.5, s * 0.8);
		// Realms are revealed in order, so there are no gaps
		// The font is monospaced, so padded lines make columns
		STATS.forEach(([name, , , realm], i) => {
			if (zones[REVEAL_ORDER[realm - 1]].revealed)
				hudText(ctx, name.padEnd(9) + (player.lvl[i] + 1 + "").padStart(4), W / 2, s * (3.8 + i * 0.7), s / 2);
		});
		const [x, y] = templeButtonSpot(t, 0);
		hudText(ctx, "Music " + (musicOn ? "ON" : "OFF"), x, y - s * 1.2, s / 2);
	} else if (player.place == PLACE_TEMPLE && camZoomedToLair()) {
		if (t.win && !player.won) return; // until templeWin, after the zoom: no best time may exist yet
		// Higher in the Temple of Knowledge, above its monster boxes
		hudText(ctx, "Temple of " + t.name, W / 2, s * (t.know ? 2.3 : 3), s * 0.8);
		if (t.win) {
			hudText(ctx, "You won in " + templeTime(player.won), W / 2, s * 4, s / 2);
			hudText(ctx, "Best time " + templeTime(localStorage[BEST_KEY]), W / 2, s * 5, s / 2);
			// Each realm's end: entering the next, the last's winning. Saves from before the log have nulls for the realms
			// entered then.
			templeLog
				.slice(1)
				.forEach(
					(e, i) =>
						e &&
						hudText(
							ctx,
							"Realm " + (i + 1) + " " + templeTime(e[0]) + (e[1] + "").padStart(7) + " gold",
							W / 2,
							s * (6 + i * 0.6),
							s * 0.4
						)
				);
			// The levels on winning. Saves that won before they were logged show NaN.
			hudText(
				ctx,
				STATS.map(([name], i) => name + " " + (templeLog[GRID * GRID]?.[i + 2] + 1)).join(", "),
				W / 2,
				s * 11.5,
				s * 0.3
			);
		} else if (t.know) {
			hudText(
				ctx,
				"Monsters killed " +
					KNOWLEDGE.filter(([, type, version]) => (player.killed[type] >> version) & 1).length +
					" / " +
					KNOWLEDGE.length,
				W / 2,
				s * 3.1,
				s * 0.4
			);
			const [px, py] = templeButtonSpot(t, 0);
			hudText(ctx, templePage + 1 + " / " + Math.ceil(KNOWLEDGE.length / KNOWLEDGE_PAGE), px, py + s / 4, s / 2);
			// One cell per monster, KNOWLEDGE_GAP square, its box near the top and its name below
			ctx.fillStyle = "#333";
			ctx.fillRect(
				W / 2 - (s * KNOWLEDGE_GAP * KNOWLEDGE_COLUMNS) / 2,
				s * (KNOWLEDGE_TOP - KNOWLEDGE_BOX / 2 - KNOWLEDGE_MARGIN),
				s * KNOWLEDGE_GAP * KNOWLEDGE_COLUMNS,
				(s * KNOWLEDGE_GAP * KNOWLEDGE_PAGE) / KNOWLEDGE_COLUMNS
			);
			// The monsters killed dance as in the lairs, the others' boxes stay empty
			KNOWLEDGE.slice(templePage * KNOWLEDGE_PAGE, (templePage + 1) * KNOWLEDGE_PAGE).forEach(
				([, type, version], i) => {
					const [tile, , , , speed, , , name] = MONSTERS[type],
						[dir, flipY, grow] = monsterDance(
							tile,
							floor((engineLast / 1000) * monsterDanceRate(tile, speed) + i) % 2 ? -1 : 1
						),
						x = W / 2 + s * KNOWLEDGE_GAP * ((i % KNOWLEDGE_COLUMNS) - (KNOWLEDGE_COLUMNS - 1) / 2),
						y = s * (KNOWLEDGE_TOP + KNOWLEDGE_GAP * floor(i / KNOWLEDGE_COLUMNS)),
						box = s * KNOWLEDGE_BOX;
					ctx.fillStyle = "#666";
					ctx.fillRect(x - box / 2, y - box / 2, box, box);
					if ((player.killed[type] >> version) & 1) {
						drawTileCentred(
							ctx,
							tile,
							version > 2 && engineLast % 500 < 250 ? PAL_GOLD_BRIGHT : monsterPal(MONSTERS[type], version),
							x,
							y,
							s * KNOWLEDGE_SIZE * grow,
							-dir,
							flipY
						);
						hudText(ctx, name, x, y + s, s * 0.3);
						hudText(ctx, MONSTER_VERSION_NAMES[version], x, y + s * 1.35, s * 0.3);
					}
				}
			);
		} else {
			hudText(ctx, "Level " + (player.lvl[t.stat] + 1), W / 2, s * 4, s / 2);
			hudText(ctx, "Donate " + templePrice(t) + " gold to level up.", W / 2, s * 5, s / 2);
		}
	}
}

/** Seconds as h:mm:ss */
function templeTime(seconds) {
	return new Date(seconds * 1000).toISOString().slice(12, 19);
}
