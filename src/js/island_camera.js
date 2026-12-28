/** @format */

const CAM_ZOOM_TIME = 1000; // ms at Movement level 1, shorter with more: it's the player moving
const CAM_ZOOM_MIN = 200;

let cam = {
	x: 0.5,
	y: 0.5,
	zoom: 1,
};

// World coordinates are fractions of the island, 0 to 1. The camera's are the middle of the screen.

function islandWorldToScreen(x, y) {
	return [((x - cam.x) * cam.zoom + 0.5) * screenWidth, ((y - cam.y) * cam.zoom + 0.5) * screenHeight];
}

function islandScreenToWorld(x, y) {
	return [(x / screenWidth - 0.5) / cam.zoom + cam.x, (y / screenHeight - 0.5) / cam.zoom + cam.y];
}

let camZooming = false;

function camGetZoomTime() {
	return max(CAM_ZOOM_MIN, (CAM_ZOOM_TIME * STATS[STAT_MOVEMENT][STAT_COL_START]) / playerGetStat(STAT_MOVEMENT));
}

/** Played faster with a faster zoom, so it's higher and shorter */
function camPlaySwoosh(sound) {
	sound(12 * Math.log2(CAM_ZOOM_TIME / camGetZoomTime()), 0, 1);
}

/** Centres world position (x, y) on the screen */
function islandSetCam(x, y, zoom) {
	hudSay("");
	lairNearby = undefined;
	const ms = camGetZoomTime(),
		r = zoom / cam.zoom;
	// Constant zoom rate, and the pan keeps one screen point fixed, so it reads as a single smooth zoom
	const from = cam;
	camZooming = true;
	tween(ms, (t) => {
		const part = (1 - r ** -t) / (1 - 1 / r);
		cam =
			t < 1
				? { x: from.x + (x - from.x) * part, y: from.y + (y - from.y) * part, zoom: from.zoom * r ** t }
				: { x, y, zoom };
		camZooming = t < 1;
	});
}

/** Canvas pixels per tile. Stops growing at the realm view. */
function getSpriteSize() {
	return (PLAYER_SIZE * screenUnit * (min(cam.zoom, GRID) + GRID)) / (2 * GRID);
}

function camIsAtLair() {
	return cam.zoom > LAIR_ZOOM * 0.9;
}
