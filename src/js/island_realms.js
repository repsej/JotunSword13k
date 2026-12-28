/** @format */

// Realms are indexed row * GRID + column
const GRID = 3;

// Numbered 1-9 from the top left: along the bottom, up the right, back along the top, and end in the centre
const REVEAL_ORDER = [7, 8, 9, 6, 5, 4, 1, 2, 3].map((n) => n - 1);
const ZONE_FADE_MS = 1500;
const ZONE_LINE_DARK = 0.25; // on the overview map, fading out zooming in: pixels whose next one up-right is in another realm,
// so each realm's top and right lines are on its own land

/** The first realm with a lair to clear: it and those before it are open. All 9 after the last. */
let realmsCleared = 0;
let realmsOpen = 0; // whose temple has been shown open
let realmsShown = 1; // out of the fog, in between while the newest fades in

function realmsUpdateCleared() {
	if (DEBUG && titleOpenAll) return;
	realmsCleared = min(...lairs.map((l) => (l.cleared ? GRID * GRID : l.zone)));
}

/** The realm's place in REVEAL_ORDER, none outside the world */
function islandZoneAt(x, y) {
	return REVEAL_ORDER[x < 0 || x >= 1 ? -1 : floor(y * GRID) * GRID + floor(x * GRID)];
}

/** Of the realm's top left corner, in the grid. The order is its own inverse. */
function islandZoneGetCell(zone) {
	return [REVEAL_ORDER[zone] % GRID, floor(REVEAL_ORDER[zone] / GRID)];
}

function islandZoneCentre(zone) {
	return islandZoneGetCell(zone).map((cell) => (cell + 0.5) / GRID);
}

function islandZoneRevealed(zone) {
	return zone <= realmsCleared;
}

/** Lifts the fog from the newest realm, when the player sees it on the overview map */
function islandZonesShow() {
	if (realmsShown == realmsCleared && realmsCleared < GRID * GRID) {
		const [column, row] = islandZoneGetCell(realmsCleared),
			w = screenWidth / GRID,
			h = screenHeight / GRID,
			shown = realmsShown;
		tween(ZONE_FADE_MS, (t) => {
			realmsShown = shown + easeInOut(t);
		});
		soundAppear();
		engineAdd(new Sparkle(column * w, row * h, w, h, ZONE_FADE_MS / 1000));
	}
}

function islandZoomToZone(i) {
	let [x, y] = islandZoneCentre(i);
	islandSetCam(x, y, GRID);
	musicInit(i + 1);
}

function islandZoomOut() {
	islandSetCam(0.5, 0.5, 1);
	musicInit(0);
}
