/** @format */

const CAM_ZOOM_TIME = 1000; // ms to zoom in/out to a zone

let W, H;
let widthInPixels, heightInPixels, aspectRatio;

let PIXEL_SIZE = 10;
let WARP_FACTOR = 2; // higher for more warping (can be edited runtime)
let SCALE = 300; // lower for more small features (can be edited runtime)

// ---------- shading (sun from top left) ----------
let SHADE_STRENGTH = 1.1; // how strongly slopes are lit/shadowed
let SHADE_MAX = 0.5; // max darken/lighten amount (soft limit)
let SUN_HEIGHT = 1.2; // lower = sun closer to the horizon = stronger, longer shading
let HEIGHT_EXAGGERATION = 5; // how steep the terrain is treated when lighting it
let SHADE_BLUR_FINE = 1; // blur radius (pixels) for the small-scale lighting
let SHADE_BLUR_COARSE = 3; // blur radius (pixels) for the large-scale lighting
let VALLEY_DARKEN = 1.5; // darken pixels lower than their surroundings (valleys, rivers), lighten ridges
let WATER_SHADE = 0.3; // how much of the shading is applied to water pixels
let SHADE_MAP_RES = 2; // light map samples per world pixel (higher = sharper shading when zoomed in, slower start)

// ---------- island shape ----------
let ISLAND_SQUARENESS = 50; // 2 = round island, higher = squarer (more land in the corners)
let ISLAND_FALLOFF = 35; // how fast the land sinks towards the edge. Lower = more land, higher = smaller island
let SEA_SLOPE = 10; // higher = wider band of shallow water along the coast
let TERRAIN_GENTLE = 0.1; // height scale at the south edge: low = flat grassland
let TERRAIN_WILD = 1.0; // height scale at the north edge: high = mountains and snow
let CLIFFS = 0.8; // 0 = smooth slopes, 1 = flat terraces with sheer cliffs (in the north, fading out to the south)
let CLIFF_STEP = 0.3; // height between terraces

// ---------- deterministic noise ----------

let seed = 1795551194344;

function hash(x, y) {
	let h = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453;
	return h - Math.floor(h);
}

function smoothNoise(x, y) {
	let xi = Math.floor(x);
	let yi = Math.floor(y);

	let xf = x - xi;
	let yf = y - yi;

	let a = hash(xi, yi);
	let b = hash(xi + 1, yi);
	let c = hash(xi, yi + 1);
	let d = hash(xi + 1, yi + 1);

	let u = xf * xf * (3 - 2 * xf);
	let v = yf * yf * (3 - 2 * yf);

	return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm(x, y) {
	const OCTAVES = 10; // started w 6

	let value = 0;
	let amplitude = 0.5;
	let sum = 0;

	for (let i = 0; i < OCTAVES; i++) {
		sum += amplitude;
		value += amplitude * smoothNoise(x, y);
		x *= 2;
		y *= 2;
		amplitude *= 0.5;
	}

	return value / sum;
}

// let minn = 1;
// let maxn = 0;

function landscapeValue(x, y) {
	// coordinate warp
	let warpX = fbm(x * 0.8 + 50, y * 0.8);
	let warpY = fbm(x * 0.8, y * 0.8 + 50);
	x += (warpX - 0.5) * WARP_FACTOR;
	y += (warpY - 0.5) * WARP_FACTOR;

	let n = fbm(x, y);
	// minn = Math.min(minn, n);
	// maxn = Math.max(maxn, n);

	// Ridge the noise (for pseudo nice rivers)
	n -= 0.5;
	if (n < 0) n = -n / 2; // One ridge part pushed down to make it more varied
	n *= 2;

	// n = n ** 2;

	return n;
}

// Deep ocean, shallow water, beach, grass, forest, mountains, snow, and white above all thresholds.
// 3 digit hex, turned into [r, g, b] for writing pixels straight into ImageData.
let terrainColors = "158 39b ec8 5a5 263 888 ddd fff".split(" ").map((c) => [...c].map((d) => parseInt(d, 16) * 17));

let terrainThresholds = [
	0.01, // deep ocean
	0.04, // shallow water
	0.1, // beach
	0.25, // grass
	0.5, // forest
	0.9, // mointains
	1.0, // snow
];

/**
 * @param {Number} h
 * @returns {[number[], number]} [r, g, b] and how far below the band's top h is
 */
function convertToColor(h) {
	for (let i = 0; i < terrainThresholds.length; i++) {
		if (h <= terrainThresholds[i]) {
			return [terrainColors[i], terrainThresholds[i] - h];
		}
	}

	return [terrainColors[7], 0];
}

// ---------- camera ----------

let cam = {
	x: 0,
	y: 0,
	zoom: 1,
};

// World coordinates are island pixels: at zoom 1 with the camera at 0,0, world (x, y) is shown at
// canvas pixel (x * PIXEL_SIZE, y * PIXEL_SIZE). cam.x/cam.y is the offset of the view, and the point
// at world (cam.x + widthInPixels / 2, cam.y + heightInPixels / 2) is always in the centre of the screen.

/** World position -> canvas pixel position */
function islandWorldToScreen(x, y) {
	return [
		((x - cam.x - widthInPixels / 2) * cam.zoom + widthInPixels / 2) * PIXEL_SIZE,
		((y - cam.y - heightInPixels / 2) * cam.zoom + heightInPixels / 2) * PIXEL_SIZE,
	];
}

/** Canvas pixel position -> world position */
function islandScreenToWorld(sx, sy) {
	return [
		(sx / PIXEL_SIZE - widthInPixels / 2) / cam.zoom + cam.x + widthInPixels / 2,
		(sy / PIXEL_SIZE - heightInPixels / 2) / cam.zoom + cam.y + heightInPixels / 2,
	];
}

/** True while the camera moves to a new screen */
function islandZooming() {
	return tweens.some((t) => t.obj == cam);
}

/** Moves the camera so world position (x, y) is in the centre of the screen, and zooms to `zoom` */
function islandSetCam(x, y, zoom) {
	// A new screen: clear the feedback message, and the lair the player stands on until it's found again
	hudSay("");
	lairOver = 0;
	const ms = CAM_ZOOM_TIME,
		r = zoom / cam.zoom;
	// Constant zoom rate, and the pan keeps one screen point fixed, so it reads as a single smooth zoom
	const ez = r == 1 ? easeLinear : (p) => (r ** p - 1) / (r - 1);
	const ep = r == 1 ? easeLinear : (p) => (1 - r ** -p) / (1 - 1 / r);
	tween(cam, "zoom", cam.zoom, zoom, ms, ez);
	tween(cam, "x", cam.x, x - widthInPixels / 2, ms, ep);
	tween(cam, "y", cam.y, y - heightInPixels / 2, ms, ep);
}

// ---------- world zones ----------

// The world is split into a GRID x GRID grid of zones. Only revealed zones are shown, the rest is fog.
// Clearing a zone reveals the next one in REVEAL_ORDER.
// Zones are indexed left to right, top to bottom: index = row * GRID + column (0-8).
const GRID = 3;

// Order the zones are revealed in, numbered 1-9 from top left to bottom right:
//   1 2 3
//   4 5 6
//   7 8 9
// Bottom row left to right, up the right side, top row right to left, down to 4 and end in the centre.
const REVEAL_ORDER = [7, 8, 9, 6, 5, 4, 1, 2, 3].map((n) => n - 1); // -> indices
const START_ZONE = REVEAL_ORDER[0];
const ZONE_FADE_MS = 1500; // how long the fog takes to fade away when a zone is revealed
const ZONE_LINE_WIDTH = 2; // canvas pixels
const ZONE_LINE_COLOR = "0,0,0"; // r,g,b
const ZONE_LINE_ALPHA = 0.35; // on the overview map. Fades out when zooming in on a zone.

/**
 * fade goes 0 (fog) -> 1 (visible). open: its temple has been shown open (after the zone was cleared).
 * @type {{revealed: number, cleared: number, fade: number, open: number}[]}
 */
let zones = [];
for (let i = 0; i < GRID * GRID; i++) zones.push({ revealed: 0, cleared: 0, fade: 0, open: 0 });
zones[START_ZONE].revealed = 1;
zones[START_ZONE].fade = 1;

/** Index of the zone at world position (x, y), or -1 if outside the world */
function islandZoneAt(x, y) {
	let cx = Math.floor((x / widthInPixels) * GRID);
	let cy = Math.floor((y / heightInPixels) * GRID);
	if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID) return -1;
	return cy * GRID + cx;
}

/** World position of the centre of zone i */
function islandZoneCentre(i) {
	return [((i % GRID) + 0.5) * (widthInPixels / GRID), (Math.floor(i / GRID) + 0.5) * (heightInPixels / GRID)];
}

function islandZoneRevealed(i) {
	return i >= 0 && zones[i].revealed;
}

/** Reveals zone i. The player sees it later, on the overview map (islandZonesShow). */
function islandZoneOpen(i) {
	zones[i].revealed = 1;
}

/** On the overview map: zones revealed since the player last saw it lose their fog, with a sound and sparkles */
function islandZonesShow() {
	zones.forEach((z, i) => {
		if (z.revealed && !z.fade) {
			tween(z, "fade", 0, 1, ZONE_FADE_MS, easeInOut);
			sound_appear.play();
			const w = widthInPixels / GRID,
				h = heightInPixels / GRID;
			engine.add(new Sparkle((i % GRID) * w, Math.floor(i / GRID) * h, w, h, ZONE_FADE_MS / 1000));
		}
	});
}

/**
 * Marks zone i as cleared and reveals the next hidden zone in REVEAL_ORDER.
 * Clearing an already cleared zone does nothing.
 * @returns {number} the newly revealed zone, or -1 if nothing was revealed
 */
function islandClearZone(i) {
	if (zones[i].cleared) return -1;
	zones[i].cleared = 1;

	let next = REVEAL_ORDER.find((j) => !zones[j].revealed);
	if (next === undefined) return -1;

	islandZoneOpen(next);
	return next;
}

/** Zooms in so zone i fills the screen */
function islandZoomToZone(i) {
	let [x, y] = islandZoneCentre(i);
	islandSetCam(x, y, GRID);
	musicInit(REVEAL_ORDER.indexOf(i) + 1); // each zone has its own music, numbered in reveal order (1-9)
}

/** Zooms out to show the whole world */
function islandZoomOut() {
	islandSetCam(widthInPixels / 2, heightInPixels / 2, 1);
	musicInit(0); // overworld music
}

// ---------- blur ----------

/**
 * Separable box blur of radius r (above 0). Edges are clamped.
 * @param {Float32Array} src
 * @param {number} w
 * @param {number} h
 * @param {number} r
 * @returns {Float32Array}
 */
function blurHeights(src, w, h, r) {
	let a = new Float32Array(src.length);
	let b = new Float32Array(src.length);
	let n = 2 * r + 1;

	// horizontal: src -> b
	for (let y = 0; y < h; y++) {
		let row = y * w;
		for (let x = 0; x < w; x++) {
			let sum = 0;
			for (let k = -r; k <= r; k++) sum += src[row + Math.min(w - 1, Math.max(0, x + k))];
			b[row + x] = sum / n;
		}
	}
	// vertical: b -> a
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			let sum = 0;
			for (let k = -r; k <= r; k++) sum += b[Math.min(h - 1, Math.max(0, y + k)) * w + x];
			a[y * w + x] = sum / n;
		}
	}

	return a;
}

/**
 * Lifts blurred heights back up to the original where the blur lowered them (peaks and ridges),
 * so only valleys and slopes get smoothed.
 * @param {Float32Array} blurred modified in place
 * @param {Float32Array} original
 * @returns {Float32Array}
 */
function keepPeaks(blurred, original) {
	for (let i = 0; i < blurred.length; i++) blurred[i] = Math.max(blurred[i], original[i]);
	return blurred;
}

/**
 * Lambert lighting of a height field at index i, relative to flat ground.
 * Positive = lit, negative = shadowed.
 */
function lightAt(field, i, stride, scale, lx, ly, lz) {
	let dx = (field[i + 1] - field[i - 1]) * 0.5 * scale;
	let dy = (field[i + stride] - field[i - stride]) * 0.5 * scale;
	// normal = (-dx, -dy, 1) normalized
	let lambert = (-dx * lx - dy * ly + lz) / Math.sqrt(dx * dx + dy * dy + 1);
	return lambert - lz;
}

// ---------- terrain ----------

/**
 * Terrain height at world position (x, y), in world pixels (screen pixels at zoom 1).
 * @returns {number} height. Below 0 is open sea.
 */
function terrainHeight(x, y) {
	let h = landscapeValue((x * PIXEL_SIZE) / SCALE / aspectRatio, (y * PIXEL_SIZE) / SCALE) * 5;

	// Mask out the island
	let nx = x / widthInPixels - 0.5;
	let ny = y / heightInPixels - 0.5;

	// Rounded square island (superellipse): exponent 2 = circle, higher = squarer, fills the corners more
	let dist = (Math.abs(nx) ** ISLAND_SQUARENESS + Math.abs(ny) ** ISLAND_SQUARENESS) ** (1 / ISLAND_SQUARENESS);

	// Lower the terrain towards the edge (instead of scaling it), so the coast follows the hills and valleys:
	// ridges reach out as headlands, valleys become bays. Below 0 is open sea: how far below says how deep.
	h -= dist ** 4 * ISLAND_FALLOFF;

	// Wild north, gentle south. wild is 1 at the top edge and 0 at the bottom.
	// Only the land is scaled, after the coast falloff and from the shallow water line up, so the coastline is the same
	// in the north and south.
	// The south is flattened into low rolling hills (grass and forest). The north is raised and pulled into
	// terraces: flat shelves with steep steps between them, which the lighting shows as cliffs.
	let wild = (0.5 - ny) ** 2;
	let coast = terrainThresholds[1];
	if (h > coast) {
		h = coast + (h - coast) * (TERRAIN_GENTLE + (TERRAIN_WILD - TERRAIN_GENTLE) * wild);
		h += (Math.round(h / CLIFF_STEP) * CLIFF_STEP - h) * wild * CLIFFS;
	}

	if (h > 0.07) h += smoothNoise(x * 5, y * 5) * 0.2; // a little randomness

	return h;
}

// ---------- light map cache ----------

// Lighting is computed once in world space and reused every frame (and at every zoom level).
// Rebuilt only when the canvas size or the seed changes.
// heightMap holds the terrain heights on the same grid, so islandDraw samples them instead of calling terrainHeight
// for every pixel every frame (its noise is the slow part).
let lightMap = null;
let heightMap = null;
let lightMapKey = "";
let lightMapW, lightMapH, lightMapMargin;

function lightMapSettingsKey() {
	return [W, H, seed].join(); // after tweaking a setting from the console, call buildLightMap()
}

function buildLightMap() {
	const R = SHADE_MAP_RES;
	const M = (SHADE_BLUR_COARSE + 2) * R; // margin so blurs are correct at the edges

	// The island fits inside [0, widthInPixels] x [0, heightInPixels] in world pixels
	let w = Math.ceil(widthInPixels * R) + 2 * M;
	let h = Math.ceil(heightInPixels * R) + 2 * M;

	let waterLevel = terrainThresholds[1];
	heightMap = new Float32Array(w * h);
	let heights = new Float32Array(w * h); // water flattened

	for (let my = 0; my < h; my++) {
		for (let mx = 0; mx < w; mx++) {
			let th = (heightMap[my * w + mx] = terrainHeight((mx - M) / R, (my - M) / R));
			heights[my * w + mx] = Math.max(th, waterLevel);
		}
	}

	// Blurred copies of the heights for smooth, less local lighting (radii in world pixels)
	// The coarse blur keeps the peaks and ridges of the fine one (not the raw heights, which are noisy)
	let fine = blurHeights(heights, w, h, SHADE_BLUR_FINE * R);
	let coarse = keepPeaks(blurHeights(heights, w, h, SHADE_BLUR_COARSE * R), fine);

	// Direction towards the sun: top left and up
	let lLen = Math.sqrt(2 + SUN_HEIGHT * SUN_HEIGHT);
	let lx = -1 / lLen;
	let ly = -1 / lLen;
	let lz = SUN_HEIGHT / lLen;

	// Slopes per world pixel
	let slopeScale = HEIGHT_EXAGGERATION * R;

	let light = new Float32Array(w * h);
	for (let my = 1; my < h - 1; my++) {
		for (let mx = 1; mx < w - 1; mx++) {
			let i = my * w + mx;
			light[i] =
				lightAt(coarse, i, w, slopeScale, lx, ly, lz) +
				// Valleys (lower than the surroundings) get darker, ridges lighter
				(fine[i] - coarse[i]) * VALLEY_DARKEN;
		}
	}

	lightMap = light;
	lightMapW = w;
	lightMapH = h;
	lightMapMargin = M;
}

/** Bilinear lookup in map (lightMap or heightMap) at world position (x, y). Outside the map = 0. */
function sampleMap(map, x, y) {
	let fx = x * SHADE_MAP_RES + lightMapMargin;
	let fy = y * SHADE_MAP_RES + lightMapMargin;

	let x0 = Math.floor(fx);
	let y0 = Math.floor(fy);
	if (x0 < 0 || y0 < 0 || x0 >= lightMapW - 1 || y0 >= lightMapH - 1) return 0;

	let tx = fx - x0;
	let ty = fy - y0;
	let i = y0 * lightMapW + x0;

	let top = map[i] * (1 - tx) + map[i + 1] * tx;
	let bottom = map[i + lightMapW] * (1 - tx) + map[i + lightMapW + 1] * tx;
	return top * (1 - ty) + bottom * ty;
}

// ---------- renderer ----------

// The island drawn at one pixel per island pixel, scaled up onto the screen by islandDraw
const islandCanvas = document.createElement("canvas");
const islandCtx = /** @type {CanvasRenderingContext2D} */ (islandCanvas.getContext("2d"));

/** Thin lines between the zones, visible on the overview map and fading out when zooming in */
function drawZoneLines(ctx) {
	let alpha = ZONE_LINE_ALPHA * Math.max(0, Math.min(1, (GRID - cam.zoom) / (GRID - 1)));
	if (alpha <= 0) return;

	ctx.fillStyle = `rgba(${ZONE_LINE_COLOR},${alpha})`;

	let [left, top] = islandWorldToScreen(0, 0);
	let [right, bottom] = islandWorldToScreen(widthInPixels, heightInPixels);
	let half = ZONE_LINE_WIDTH / 2;

	for (let k = 1; k < GRID; k++) {
		let x = Math.round(left + ((right - left) * k) / GRID - half);
		let y = Math.round(top + ((bottom - top) * k) / GRID - half);
		ctx.fillRect(x, top, ZONE_LINE_WIDTH, bottom - top);
		ctx.fillRect(left, y, right - left, ZONE_LINE_WIDTH);
	}
}

/** [r, g, b] of the cloudy fog at world (x, y): dark, a little blue */
function fogColor(x, y) {
	const v = 20 + 25 * smoothNoise(x * 0.3, y * 0.3) + 8 * smoothNoise(x * 2000, y * 2000);
	return [v, v + 6, v + 14];
}

/** New ImageData with one pixel per island pixel, covering the screen */
function islandPixels() {
	// From the canvas, not widthInPixels: the title screen draws before islandPrepare sees a resize
	return new ImageData(Math.ceil(engine.canvas.width / PIXEL_SIZE), Math.ceil(engine.canvas.height / PIXEL_SIZE));
}

/**
 * Draws img (from islandPixels) scaled up to the screen in one drawImage, with hard edged pixels.
 * Much faster than a fillRect per pixel. ctx.globalAlpha applies, as with any drawImage.
 */
function drawPixels(ctx, img) {
	islandCanvas.width = img.width;
	islandCanvas.height = img.height;
	islandCtx.putImageData(img, 0, 0);
	ctx.imageSmoothingEnabled = false; // reset by every canvas resize, so set each time
	ctx.drawImage(islandCanvas, 0, 0, img.width * PIXEL_SIZE, img.height * PIXEL_SIZE);
}

// Screen size globals and the (slow) light map. Rebuilds only when the size or settings change.
// Called from the title screen too, so the first game frame isn't slow.
function islandPrepare() {
	// World coordinates follow the screen size. When it changes, scale the camera and creatures so they stay put on the island.
	const sx = engine.canvas.width / W,
		sy = engine.canvas.height / H;
	if (W && (sx != 1 || sy != 1)) {
		cam.x *= sx;
		cam.y *= sy;
		for (const o of engine.objects) {
			o.x *= sx;
			o.y *= sy;
			o.target = 0;
		}
	}

	W = engine.canvas.width;
	H = engine.canvas.height;
	aspectRatio = W / H;
	widthInPixels = W / PIXEL_SIZE;
	heightInPixels = H / PIXEL_SIZE;

	let key = lightMapSettingsKey();
	if (key !== lightMapKey) {
		buildLightMap();
		lightMapKey = key;
	}
}

function islandDraw() {
	//console.log(cam.zoom);
	let ctx = engine.ctx;

	islandPrepare();

	//zoom = zoom * 0.9 + zoomTarget * 0.1;

	// if (zoom != zoomTarget)
	// {
	// 	let diff = zoomTarget - zoom;

	// 	if (diff < 0)
	// 		zoom += Math.max(diff, -.1);
	// 	else
	// 		zoom += Math.min(diff, .1);
	// }

	// One pixel per island pixel, scaled up by drawPixels. Each pixel is mixed by hand as the layers would blend:
	// the terrain colour over black, then the hillshading, then the fog.
	const img = islandPixels();
	const cols = img.width;
	const rows = img.height;

	let waterLevel = terrainThresholds[1];

	for (let py = 0; py < rows; py++) {
		for (let px = 0; px < cols; px++) {
			let x = (px - widthInPixels / 2) / cam.zoom + cam.x + widthInPixels / 2;
			let y = (py - heightInPixels / 2) / cam.zoom + cam.y + heightInPixels / 2;

			// Hidden zones are fog only (and skip the expensive terrain calculation)
			let zone = islandZoneAt(x, y);
			let fade = zone < 0 ? 1 : zones[zone].fade;
			let rgb = [0, 0, 0];

			if (fade > 0) {
				let h = sampleMap(heightMap, x, y); // precomputed (buildLightMap), not terrainHeight: much faster

				// Under water: a gentle slope down from the shallow water line, so the shallow band follows the coast
				if (h < terrainThresholds[1]) h = Math.max(0, terrainThresholds[1] + (h - terrainThresholds[1]) / SEA_SLOPE);

				let [col, diff] = convertToColor(h);

				let alpha = 0.65 + 0.2 * smoothNoise(x * 2000, y * 2000); // "Noisy" alpha

				if (h > terrainThresholds[4]) diff = 0.2 - diff; // reverse diff for mountian and snow

				if (h < terrainThresholds[1]) diff = 0.1 - diff; // reverse diff for water

				alpha = clamp(alpha + diff); // fade terrains into each other

				// Hillshading from the cached light map
				let light = sampleMap(lightMap, x, y);

				// Soft limit instead of a hard clamp, so strong slopes don't all look the same
				let shade = SHADE_MAX * Math.tanh((light * SHADE_STRENGTH) / SHADE_MAX);

				// Water is flat, so only a hint of the surrounding terrain's shading (keeps rivers visible)
				if (h < waterLevel) shade *= WATER_SHADE;

				// Lit slopes: white over it at 0.6 x shade. Shaded slopes: black at -shade.
				const lit = Math.max(shade, 0) * 0.6;
				rgb = col.map((c) => c * alpha * (1 - lit) * (1 + Math.min(shade, 0)) + 255 * lit);
			}

			// Hidden or being revealed: fog over it, fading away as the zone is revealed
			if (fade < 1) {
				const fog = fogColor(x, y);
				rgb = rgb.map((c, k) => c * fade + fog[k] * (1 - fade));
			}

			const i = (py * cols + px) * 4;
			img.data.set(rgb, i);
			img.data[i + 3] = 255;
		}
	}

	drawPixels(ctx, img);

	drawZoneLines(ctx);
	lairsDraw(ctx);

	//console.log("n = [" + minn + ", " + maxn + "]");
}
