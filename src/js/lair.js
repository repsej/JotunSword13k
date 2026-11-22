/** @format */

// Monster lairs: 3-4 per part, seeded. Only seen and found when zoomed in on a part.
// Hidden until the player walks over one, then the skull stays (grey when cleared).
// Action on a lair enters it: the camera zooms in further on it. Walking off the screen leaves it again.
// For now entering a lair clears it. Clearing all lairs in a part opens the next part.
const SPRITE_LAIR = 9;
const LAIR_ZOOM = GRID * 10;
const LAIR_NEAR = 0.05; // in fractions of the world: walking this close finds a lair, and action enters it

/** @type {{x: number, y: number, part: number, found: number, cleared: number}[]} x, y in fractions of the world (0-1), so they survive resizes */
let lairs = [];
let lairCanvas, lairClearedCanvas;

function lairsCreate() {
	lairCanvas = tileSprite(SPRITE_LAIR).render(PAL_RED);
	lairClearedCanvas = tileSprite(SPRITE_LAIR).render(PAL_GREY);

	for (let part = 0; part < GRID * GRID; part++) {
		const rng = new RandomGenerator(seed + part * 9999);
		// One lair in each quarter of the part, away from the part edges so the zoomed in view stays inside the part.
		// Half the parts skip a random quarter, so they get 3 lairs.
		const skip = rng.int(8);
		for (let q = 0; q < 4; q++) {
			if (q == skip) continue;
			// Try a few spots, preferring land
			let x, y;
			for (let tries = 0; tries < 9; tries++) {
				x = ((part % GRID) + (q % 2) / 2 + 0.175 + rng.float(0.15)) / GRID;
				y = (Math.floor(part / GRID) + (q >> 1) / 2 + 0.175 + rng.float(0.15)) / GRID;
				if (terrainHeight(x * widthInPixels, y * heightInPixels)[0] > terrainThresholds[1]) break;
			}
			lairs.push({ x, y, part, found: 0, cleared: 0 });
		}
	}
}

/** The lair close to world position (x, y), if any */
function lairNear(x, y) {
	return lairs.find((l) => Math.hypot(l.x - x / widthInPixels, l.y - y / heightInPixels) < LAIR_NEAR);
}

/** True if world position (x, y) is outside the zoomed in view of lair l */
function lairOutside(l, x, y) {
	return Math.max(Math.abs(x / widthInPixels - l.x), Math.abs(y / heightInPixels - l.y)) > 0.5 / LAIR_ZOOM;
}

function lairEnter(l) {
	islandSetCam(l.x * widthInPixels, l.y * heightInPixels, LAIR_ZOOM);
	l.cleared = 1; // for now
	if (lairs.every((m) => m.part != l.part || m.cleared)) islandClearPart(l.part);
}

function lairsDraw(ctx) {
	const s = spriteScale() * TILE_SIZE;
	ctx.imageSmoothingEnabled = false;
	ctx.globalAlpha = clamp(1 - Math.abs(cam.zoom - GRID)); // only in the part view: fades out when zooming out to the map or into a lair
	for (const l of lairs)
		if (l.found) {
			const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
			ctx.drawImage(l.cleared ? lairClearedCanvas : lairCanvas, sx - s / 2, sy - s / 2, s, s);
		}
	ctx.globalAlpha = 1;
}
