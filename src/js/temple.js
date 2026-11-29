/** @format */

// Temples and the home are lairs too (temple: 1), so finding, entering, leaving and saving work the same.
// A temple stays closed until its zone is cleared.
const HOME_REALM = 1;
const KNOWLEDGE_REALM = 8;
const KNOWLEDGE_COLUMNS = 7; // of monsters
const TEMPLE_SIZE = 0.8; // of the screen's shorter side
const ALTAR_SIZE = 0.6; // sprite sizes
const BEST_KEY = "jotun13kBest"; // not in the save, so it survives starting over
const WIN_SPARKLE = 3; // seconds
const WIN_SPARKLE_DENSITY = 30;
const WIN_NOTES = [0, 4, 7, 12, 16, 19, 24]; // semitones
const WIN_NOTE_TIME = 0.1; // seconds
let templeReset = 0; // the first offering at the Temple of Victory only asks
/** [time, all gold collected] on first entering each realm, in REVEAL_ORDER, for tuning */
let templeLog = [];

/** Screen pixels from the temple's centre, so the altar stands on its bottom edge */
function templeAltarDown() {
	return (TEMPLE_SIZE * Math.min(W, H) - ALTAR_SIZE * spriteScale() * TILE_SIZE) / 2;
}

/** step: the zone's place in REVEAL_ORDER. The last zone has the Temple of Victory. */
function templeCreate(zone, step) {
	const stat = STATS.findIndex((s) => s[3] == step + 1),
		win = +(step == GRID * GRID - 1),
		know = +(step == KNOWLEDGE_REALM - 1);
	if (stat >= 0 || win || know)
		lairs.push({
			x: ((zone % GRID) + 0.5) / GRID,
			y: (Math.floor(zone / GRID) + 0.4) / GRID, // where the player starts in the first zone
			zone,
			temple: 1,
			stat,
			win,
			know,
			name: win ? "Victory" : know ? "Knowledge" : STATS[stat][0],
			pal: win ? PAL_GOLD : know ? PAL_ICE : PALETTES.push([80, 55, 25].map((l) => `hsl(${stat * 50} 60% ${l}%)`)) - 1,
			monsters: [],
			found: 1,
			cleared: 1,
		});
}

function templeOpen(t) {
	return t.home || zones[t.zone].open;
}

/** Opens it once the player sees the cleared zone */
function templeShow(zone) {
	const z = zones[zone],
		t = lairs.find((t) => t.temple && !t.home && t.zone == zone);
	if (z.cleared && !z.open && (z.open = 1) && t) {
		sound_appear.play();
		sparkleLair(t);
	}
}

function templePrice(t) {
	// Knowledge is free but has no altar: never affordable, so its altar is never lit
	return t.win ? 0 : t.know ? 1 / 0 : (player.lvl[t.stat] + 1) * STATS[t.stat][4];
}

function templeLogZone(zone) {
	templeLog[REVEAL_ORDER.indexOf(zone)] ||= [player.time, playerGoldTotal()];
}

function templeEnter() {
	templeReset = 0;
}

/** The first visit to the Temple of Victory stops the clock, once the camera is there */
function templeWin() {
	localStorage[BEST_KEY] = Math.min(localStorage[BEST_KEY] || 1e9, (player.won = player.time));
	if (DEBUG) debugStatsLog();
	WIN_NOTES.map((n, i) => sound_appear.playNotePure(n, 0, 1, audioContext.currentTime + i * WIN_NOTE_TIME));
	const [x, y] = islandScreenToWorld(0, 0);
	engine.add(new Sparkle(x, y, widthInPixels / cam.zoom, heightInPixels / cam.zoom, WIN_SPARKLE, WIN_SPARKLE_DENSITY));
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
	engine.add(new Burst(player, t.pal, 24, 2));
}

/** Drawn with the HUD, so it's in front of the player */
function templeAltarDraw(ctx) {
	const t = player.lair;
	if (camZoomedToLair() && player.place == PLACE_TEMPLE && !t.know) {
		const [sx, sy] = islandWorldToScreen(t.x * widthInPixels, t.y * heightInPixels),
			s = ALTAR_SIZE * spriteScale() * TILE_SIZE;
		drawTile(
			ctx,
			SPRITE_ALTAR,
			// Blinks to draw the player there
			player.gold < templePrice(t) ? PAL_GREY : t == lairLit || engine.last % 600 < 300 ? PAL_YELLOW : t.pal,
			sx - s / 2,
			sy + templeAltarDown() - s / 2,
			s / TILE_SIZE
		);
	}
}

/** s: the HUD's icon size */
function templeTextDraw(ctx, s) {
	const t = player.lair;
	if (player.place == PLACE_HOME && camZoomedToLair()) {
		hudText(ctx, "Home", W / 2, s * 2.5, s * 0.8);
		// Realms are revealed in order, so there are no gaps
		STATS.forEach(([name, , , realm], i) => {
			if (zones[REVEAL_ORDER[realm - 1]].revealed)
				hudText(ctx, name + " level " + (player.lvl[i] + 1), W / 2, s * (3.8 + i * 0.7), s / 2);
		});
	} else if (player.place == PLACE_TEMPLE && camZoomedToLair() && t.win) {
		hudText(ctx, "Temple of Victory", W / 2, s * 3, s * 0.8);
		hudText(ctx, "You won in " + templeTime(player.won), W / 2, s * 4, s / 2);
		hudText(ctx, "Best time " + templeTime(localStorage[BEST_KEY]), W / 2, s * 5, s / 2);
		// Saves from before the log have nulls for the realms entered then
		templeLog.forEach(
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
	} else if (player.place == PLACE_TEMPLE && camZoomedToLair() && t.know) {
		hudText(ctx, "Temple of Knowledge", W / 2, s * 3, s * 0.8);
		// The monsters met, in their strongest version yet, and shadows of the rest
		MONSTERS.forEach(([tile], i) =>
			drawTile(
				ctx,
				tile,
				player.seen[i] ? monsterPal(MONSTERS[i], player.seen[i] - 1) : PAL_BLACK,
				W / 2 + s * 1.2 * ((i % KNOWLEDGE_COLUMNS) - KNOWLEDGE_COLUMNS / 2) + s * 0.1,
				s * (3.8 + 1.2 * Math.floor(i / KNOWLEDGE_COLUMNS)),
				s / TILE_SIZE
			)
		);
	} else if (player.place == PLACE_TEMPLE && camZoomedToLair()) {
		hudText(ctx, "Temple of " + t.name, W / 2, s * 3, s * 0.8);
		hudText(ctx, "Current level is " + (player.lvl[t.stat] + 1), W / 2, s * 4, s / 2);
		hudText(ctx, "Donate " + templePrice(t) + " gold to level up.", W / 2, s * 5, s / 2);
	}
}

/** Seconds as h:mm:ss */
function templeTime(seconds) {
	return new Date(seconds * 1000).toISOString().slice(12, 19);
}
