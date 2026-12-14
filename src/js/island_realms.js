/** @format */

// Realms are indexed row * GRID + column
const GRID = 3;

// Numbered 1-9 from the top left: along the bottom, up the right, back along the top, and end in the centre
const REVEAL_ORDER = [7, 8, 9, 6, 5, 4, 1, 2, 3].map((n) => n - 1);
const START_ZONE = REVEAL_ORDER[0];
const ZONE_FADE_MS = 1500;
const ZONE_LINE_DARK = 0.25; // on the overview map, fading out zooming in: pixels whose next one up-right is in another realm,
// so each realm's top and right lines are on its own land

/**
 * fade: 0 fog, 1 visible. open: its temple has been shown open.
 * @type {{revealed: number, cleared: number, fade: number, open: number}[]}
 */
let zones = [];
for (let i = 0; i < GRID * GRID; i++) zones.push({ revealed: 0, cleared: 0, fade: 0, open: 0 });
zones[START_ZONE].revealed = 1;
zones[START_ZONE].fade = 1;

/** -1 outside the world */
function islandZoneAt(x, y) {
	let cx = floor((x / widthInPixels) * GRID);
	let cy = floor((y / heightInPixels) * GRID);
	if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID) return -1;
	return cy * GRID + cx;
}

function islandZoneCentre(i) {
	return [((i % GRID) + 0.5) * (widthInPixels / GRID), (floor(i / GRID) + 0.5) * (heightInPixels / GRID)];
}

function islandZoneRevealed(i) {
	return i >= 0 && zones[i].revealed;
}

/** The fog lifts later, when the player sees it on the overview map (islandZonesShow) */
function islandZoneOpen(i) {
	zones[i].revealed = 1;
}

function islandZonesShow() {
	zones.forEach((z, i) => {
		if (z.revealed && !z.fade) {
			tween(z, "fade", 0, 1, ZONE_FADE_MS, easeInOut);
			templeLog[REVEAL_ORDER.indexOf(i)] = [player.time, playerGoldTotal(), 0];
			sound_appear.play();
			const w = widthInPixels / GRID,
				h = heightInPixels / GRID;
			engineAdd(new Sparkle((i % GRID) * w, floor(i / GRID) * h, w, h, ZONE_FADE_MS / 1000));
		}
	});
}

/** @returns {number} the newly revealed realm, or -1 */
function islandClearZone(i) {
	if (zones[i].cleared) return -1;
	zones[i].cleared = 1;

	let next = REVEAL_ORDER.find((j) => !zones[j].revealed);
	if (next === undefined) return -1;

	islandZoneOpen(next);
	return next;
}

function islandZoomToZone(i) {
	let [x, y] = islandZoneCentre(i);
	islandSetCam(x, y, GRID);
	musicInit(REVEAL_ORDER.indexOf(i) + 1);
}

function islandZoomOut() {
	islandSetCam(widthInPixels / 2, heightInPixels / 2, 1);
	musicInit(0);
}
