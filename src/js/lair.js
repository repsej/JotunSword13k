/** @format */

// Monster lairs: 3-4 per zone, seeded. Only seen and found when zoomed in on a zone.
// Hidden until the player walks close to one, then the skull stays (grey when cleared).
// The lair the player is close to lights up, and only a lit lair can be entered.
// Action on a lit lair enters it: the camera zooms in further on it. Walking off the screen leaves it again.
// Killing all its monsters clears a lair. Clearing all lairs in a zone opens the next zone.
// Each lair has a level (about the same for all lairs in a zone, higher in later zones) and the terrain it sits on.
// Its monsters live in that terrain, so lairs on water only have water monsters.
const SPRITE_LAIR = 6;
const LAIR_ZOOM = GRID * 10;
// Distances in sprite sizes on screen
const LAIR_FIND = 1.2; // walking this close finds a lair
const LAIR_NEAR = 0.5; // walking this close lights it up, so action enters it

/** @type {{x: number, y: number, zone: number, level: number, terrain: number, found: number, cleared: number}[]} x, y in fractions of the world (0-1), so they survive resizes. terrain is a T_ bit. */
let lairs = [];
let lairCanvas, lairClearedCanvas, lairLitCanvas;
/** @type {(typeof lairs)[number] | 0 | undefined} the lair the player is close to (lit up), set by the player */
let lairLit;
/** @type {(typeof lairs)[number] | undefined} the lair entered last. Its skull grows to fill the screen while zooming into it. */
let lairIn;

function lairsCreate() {
	lairCanvas = tileSprite(SPRITE_LAIR).render(PAL_RED);
	lairClearedCanvas = tileSprite(SPRITE_LAIR).render(PAL_GREY);
	lairLitCanvas = tileSprite(SPRITE_LAIR).render(PAL_YELLOW);

	for (let zone = 0; zone < GRID * GRID; zone++) {
		const rng = new RandomGenerator(seed + zone * 9999);
		// One lair in each quarter of the zone, away from the zone edges so the zoomed in view stays inside the zone.
		// Half the zones skip a random quarter, so they get 3 lairs.
		const skip = rng.int(8);
		for (let q = 0; q < 4; q++) {
			if (q == skip) continue;
			const x = ((zone % GRID) + (q % 2) / 2 + 0.175 + rng.float(0.15)) / GRID;
			const y = (Math.floor(zone / GRID) + (q >> 1) / 2 + 0.175 + rng.float(0.15)) / GRID;
			// Terrain band at the spot: the threshold index, with -1 (above all thresholds) = snow
			const band = terrainThresholds.findIndex((t) => terrainHeight(x * widthInPixels, y * heightInPixels) <= t);
			lairs.push({
				x,
				y,
				zone,
				level: REVEAL_ORDER.indexOf(zone) + 1 + rng.int(LAIR_LEVEL_SPREAD + 1), // zone 1-9 in reveal order, plus a little
				terrain: TERRAIN_BITS.at(band),
				found: 0,
				cleared: 0,
			});
		}
	}
}

/** Finds the lairs close to world position (x, y) and lights up the one we're on (lairLit) */
function lairsFind(x, y) {
	const [px, py] = islandWorldToScreen(x, y);
	for (const l of lairs) {
		const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
		const d = Math.hypot(sx - px, sy - py) / spriteScale() / TILE_SIZE;
		if (d < LAIR_FIND) {
			if (l.found == 0) sound_exitAppear.play();

			l.found = 1;
		}
		if (d < LAIR_NEAR) lairLit = l;
	}
}

/** True if world position (x, y) is outside the zoomed in view of lair l */
function lairOutside(l, x, y) {
	return Math.max(Math.abs(x / widthInPixels - l.x), Math.abs(y / heightInPixels - l.y)) > 0.5 / LAIR_ZOOM;
}

const LAIR_MONSTERS = 5; // monsters spawned on enter: this many plus 0-5 more
const LAIR_LEVEL_SPREAD = 1; // lairs in a zone get its level plus 0 to this

/**
 * Random world position inside the zoomed in view of lair l, away from the screen edges.
 * left is the leftmost x, from -0.35 (the whole view) to 0.35, in screen widths from the centre.
 */
function lairSpot(l, left = -0.35) {
	return [
		(l.x + (left + Math.random() * (0.35 - left)) / LAIR_ZOOM) * widthInPixels,
		(l.y + (Math.random() - 0.5) * (0.7 / LAIR_ZOOM)) * heightInPixels,
	];
}

function lairEnter(l) {
	lairIn = l;
	islandSetCam(l.x * widthInPixels, l.y * heightInPixels, LAIR_ZOOM);
	// Spawn monsters living in the lair's terrain, up to its level. If none is low enough, any from its terrain.
	const here = MONSTERS.filter((m) => m[6] & l.terrain);
	const fit = here.filter((m) => m[2] <= l.level);
	const pick = fit.length ? fit : here;
	for (let i = LAIR_MONSTERS + Math.random() * 6; i-- > 1; ) engine.add(new Monster(l, pick[(Math.random() * pick.length) | 0]));
}

/** The last monster of lair l died. Clearing every lair in a zone opens the next zone (in dev, leaving the zone does). */
function lairClear(l) {
	l.cleared = 1;
	if (!DEBUG && lairs.every((m) => m.zone != l.zone || m.cleared)) islandClearZone(l.zone);
}

/** Leaving a lair: its monsters go away (a new group spawns next time) */
function lairLeave() {
	engine.objects = engine.objects.filter((o) => !(o instanceof Monster));
}

function lairsDraw(ctx) {
	const s = spriteScale() * TILE_SIZE,
		fade = clamp(1 - Math.abs(cam.zoom - GRID)); // only in the zone view: fades out when zooming out to the map or into a lair
	ctx.imageSmoothingEnabled = false;
	for (const l of lairs)
		if (l.found) {
			const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
			// Zooming into this lair: the skull grows faster than the zoom, fills the screen and fades out in the second half
			const into = l == lairIn && cam.zoom > GRID,
				z = into ? s * (cam.zoom / GRID) ** 1.5 : s;
			ctx.globalAlpha = into ? clamp((2 * (LAIR_ZOOM - cam.zoom)) / (LAIR_ZOOM - GRID)) : fade;
			ctx.drawImage(
				l == lairLit ? lairLitCanvas : l.cleared ? lairClearedCanvas : lairCanvas,
				sx - z / 2,
				sy - z / 2,
				z,
				z
			);
		}
	ctx.globalAlpha = 1;
}
