/** @format */

const CAM_ZOOM_TIME = 1000; // ms at Movement level 1, shorter with more: it's the player moving
const CAM_ZOOM_MIN = 200;

let cam = {
	x: 0,
	y: 0,
	zoom: 1,
};

// World coordinates are island pixels: at zoom 1 with the camera at 0,0, world (x, y) is at canvas pixel
// (x * pixelSize, y * pixelSize).

function islandWorldToScreen(x, y) {
	return [
		((x - cam.x - widthInPixels / 2) * cam.zoom + widthInPixels / 2) * pixelSize,
		((y - cam.y - heightInPixels / 2) * cam.zoom + heightInPixels / 2) * pixelSize,
	];
}

function islandScreenToWorld(sx, sy) {
	return [
		(sx / pixelSize - widthInPixels / 2) / cam.zoom + cam.x + widthInPixels / 2,
		(sy / pixelSize - heightInPixels / 2) / cam.zoom + cam.y + heightInPixels / 2,
	];
}

function islandZooming() {
	return tweens.some((t) => t.obj == cam);
}

function camZoomTime() {
	return max(CAM_ZOOM_MIN, (CAM_ZOOM_TIME * STATS[STAT_MOVEMENT][STAT_COL_START]) / playerStat(STAT_MOVEMENT));
}

/** Played faster with a faster zoom, so it's higher and shorter */
function camSwoosh(sound) {
	sound.playNotePure(12 * Math.log2(CAM_ZOOM_TIME / camZoomTime()), 0, 1);
}

/** Centres world position (x, y) on the screen */
function islandSetCam(x, y, zoom) {
	hudSay("");
	lairOver = 0;
	const ms = camZoomTime(),
		r = zoom / cam.zoom;
	// Constant zoom rate, and the pan keeps one screen point fixed, so it reads as a single smooth zoom
	const ez = r == 1 ? easeLinear : (p) => (r ** p - 1) / (r - 1);
	const ep = r == 1 ? easeLinear : (p) => (1 - r ** -p) / (1 - 1 / r);
	tween(cam, "zoom", cam.zoom, zoom, ms, ez);
	tween(cam, "x", cam.x, x - widthInPixels / 2, ms, ep);
	tween(cam, "y", cam.y, y - heightInPixels / 2, ms, ep);
}

/** Canvas pixels per tile. Stops growing at the realm view. */
function spriteSize() {
	return (PLAYER_SIZE * screenShortSide * (min(cam.zoom, GRID) + GRID)) / (2 * GRID);
}

function camZoomedToLair() {
	return cam.zoom > LAIR_ZOOM * 0.9;
}
