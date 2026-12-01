/** @format */

const CAM_ZOOM_TIME = 1000; // ms at Movement level 1, shorter with more: it's the player moving
const CAM_ZOOM_MIN = 200;

let W, H;
let widthInPixels, heightInPixels;
let pixelSize; // screen pixels per island pixel, whole so they stay crisp

// Across the screen's shorter side, at any resolution. The island is the same on every screen: its noise is sampled
// in fractions of the world, so lairs get the same terrain on every device.
const ISLAND_PIXELS = 90;
const WARP_FACTOR = 2;
const ISLAND_FEATURES = 3; // noise units across the world, higher = smaller features

// ---------- shading (sun from top left) ----------
const SHADE_STRENGTH = 1.1;
const SHADE_MAX = 0.5; // soft limit
// Light direction (x = y), normalised: a sun height of 1.2. Rounded, as uglify folds the maths into 16-digit numbers.
const SUN_XY = -0.54;
const SUN_Z = 0.65; // higher = shorter shading
const HEIGHT_EXAGGERATION = 5;
const SHADE_BLUR_FINE = 1; // world pixels
const SHADE_BLUR_COARSE = 3;
const VALLEY_DARKEN = 1.5;
const WATER_SHADE = 0.3;
const SHADE_MAP_RES = 2; // samples per world pixel: sharper when zoomed in, slower start

// ---------- island shape ----------
const ISLAND_SQUARENESS = 50; // 2 = round
const ISLAND_FALLOFF = 35; // higher = smaller island
const SEA_SLOPE = 10; // higher = wider shallow water
const TERRAIN_GENTLE = 0.1; // height scale in the south
const TERRAIN_WILD = 1.0; // and in the north
const CLIFFS = 0.8; // 0 = smooth slopes, 1 = terraces with sheer cliffs
const CLIFF_STEP = 0.3;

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
	const OCTAVES = 10;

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

function landscapeValue(x, y) {
	let warpX = fbm(x * 0.8 + 50, y * 0.8);
	let warpY = fbm(x * 0.8, y * 0.8 + 50);
	x += (warpX - 0.5) * WARP_FACTOR;
	y += (warpY - 0.5) * WARP_FACTOR;

	let n = fbm(x, y);

	// Ridged, for rivers. One side pushed down to make it more varied.
	n -= 0.5;
	if (n < 0) n = -n / 2;
	n *= 2;

	return n;
}

// Deep ocean, shallow water, beach, grass, forest, mountains, snow, and white above all thresholds
let terrainColors = "158 39b ec8 5a5 263 888 ddd fff".split(" ").map((c) => [...c].map((d) => parseInt(d, 16) * 17));

let terrainThresholds = [0.01, 0.04, 0.1, 0.25, 0.5, 0.9, 1.0];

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
	return Math.max(CAM_ZOOM_MIN, (CAM_ZOOM_TIME * STATS[STAT_AGILITY][1]) / playerStat(STAT_AGILITY));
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

// ---------- world zones ----------

// Zones are indexed row * GRID + column
const GRID = 3;

// Numbered 1-9 from the top left: along the bottom, up the right, back along the top, and end in the centre
const REVEAL_ORDER = [7, 8, 9, 6, 5, 4, 1, 2, 3].map((n) => n - 1);
const START_ZONE = REVEAL_ORDER[0];
const ZONE_FADE_MS = 1500;
const ZONE_LINE_DARK = 0.25; // on the overview map, fading out zooming in: pixels whose next one up-right is in another zone,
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
	let cx = Math.floor((x / widthInPixels) * GRID);
	let cy = Math.floor((y / heightInPixels) * GRID);
	if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID) return -1;
	return cy * GRID + cx;
}

function islandZoneCentre(i) {
	return [((i % GRID) + 0.5) * (widthInPixels / GRID), (Math.floor(i / GRID) + 0.5) * (heightInPixels / GRID)];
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
			sound_appear.play();
			const w = widthInPixels / GRID,
				h = heightInPixels / GRID;
			engine.add(new Sparkle((i % GRID) * w, Math.floor(i / GRID) * h, w, h, ZONE_FADE_MS / 1000));
		}
	});
}

/** @returns {number} the newly revealed zone, or -1 */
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

// ---------- blur ----------

/**
 * Separable box blur, edges clamped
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

	for (let y = 0; y < h; y++) {
		let row = y * w;
		for (let x = 0; x < w; x++) {
			let sum = 0;
			for (let k = -r; k <= r; k++) sum += src[row + Math.min(w - 1, Math.max(0, x + k))];
			b[row + x] = sum / n;
		}
	}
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
 * So only valleys and slopes get smoothed
 * @param {Float32Array} blurred modified in place
 * @param {Float32Array} original
 * @returns {Float32Array}
 */
function keepPeaks(blurred, original) {
	for (let i = 0; i < blurred.length; i++) blurred[i] = Math.max(blurred[i], original[i]);
	return blurred;
}

/** Lambert lighting relative to flat ground: positive = lit, negative = shadowed */
function lightAt(field, i, stride, scale, lx, ly, lz) {
	let dx = (field[i + 1] - field[i - 1]) * 0.5 * scale;
	let dy = (field[i + stride] - field[i - stride]) * 0.5 * scale;
	let lambert = (-dx * lx - dy * ly + lz) / Math.sqrt(dx * dx + dy * dy + 1);
	return lambert - lz;
}

// ---------- terrain ----------

/** Below 0 is open sea. area: the pixel texture evened out, for the terrain of the area around */
function terrainHeight(x, y, area) {
	const fx = x / widthInPixels,
		fy = y / heightInPixels;
	let h = landscapeValue(fx * ISLAND_FEATURES, fy * ISLAND_FEATURES) * 5;

	let nx = fx - 0.5;
	let ny = fy - 0.5;

	// Superellipse
	let dist = (Math.abs(nx) ** ISLAND_SQUARENESS + Math.abs(ny) ** ISLAND_SQUARENESS) ** (1 / ISLAND_SQUARENESS);

	// Lowered rather than scaled, so the coast follows the hills: ridges become headlands, valleys bays
	h -= dist ** 4 * ISLAND_FALLOFF;

	// Wild north, gentle south. Only land above the shallow water line, so the coastline stays the same.
	let wild = (0.5 - ny) ** 2;
	let coast = terrainThresholds[1];
	if (h > coast) {
		h = coast + (h - coast) * (TERRAIN_GENTLE + (TERRAIN_WILD - TERRAIN_GENTLE) * wild);
		h += (Math.round(h / CLIFF_STEP) * CLIFF_STEP - h) * wild * CLIFFS;
	}

	// About 5 per island pixel on a 1440 x 900 screen. The area gets its average.
	if (h > 0.07) h += (area ? 0.5 : smoothNoise(fx * 720, fy * 450)) * 0.2;

	return h;
}

// ---------- light map cache ----------

// Built once per screen size: terrainHeight's noise is too slow to call per pixel per frame
let lightMap = null;
let heightMap = null;
let lightMapKey = "";
let lightMapW, lightMapH, lightMapMargin;

function lightMapSettingsKey() {
	return [W, H, seed].join(); // after tweaking a setting from the console, call buildLightMap()
}

function buildLightMap() {
	const R = SHADE_MAP_RES;
	const M = (SHADE_BLUR_COARSE + 2) * R; // so blurs are correct at the edges

	let w = Math.ceil(widthInPixels * R) + 2 * M;
	let h = Math.ceil(heightInPixels * R) + 2 * M;

	let waterLevel = terrainThresholds[1];
	heightMap = new Float32Array(w * h);
	let heights = new Float32Array(w * h);

	for (let my = 0; my < h; my++) {
		for (let mx = 0; mx < w; mx++) {
			let th = (heightMap[my * w + mx] = terrainHeight((mx - M) / R, (my - M) / R));
			heights[my * w + mx] = Math.max(th, waterLevel);
		}
	}

	// The coarse blur keeps the peaks of the fine one, not of the raw heights, which are noisy
	let fine = blurHeights(heights, w, h, SHADE_BLUR_FINE * R);
	let coarse = keepPeaks(blurHeights(heights, w, h, SHADE_BLUR_COARSE * R), fine);

	let lx = SUN_XY;
	let ly = SUN_XY;
	let lz = SUN_Z;

	let slopeScale = HEIGHT_EXAGGERATION * R;

	let light = new Float32Array(w * h);
	for (let my = 1; my < h - 1; my++) {
		for (let mx = 1; mx < w - 1; mx++) {
			let i = my * w + mx;
			light[i] = lightAt(coarse, i, w, slopeScale, lx, ly, lz) + (fine[i] - coarse[i]) * VALLEY_DARKEN;
		}
	}

	lightMap = light;
	lightMapW = w;
	lightMapH = h;
	lightMapMargin = M;
}

/** Bilinear, 0 outside the map */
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

const islandCanvas = document.createElement("canvas");
const islandCtx = /** @type {CanvasRenderingContext2D} */ (islandCanvas.getContext("2d"));

function fogColor(x, y) {
	const v = 20 + 25 * smoothNoise(x * 0.3, y * 0.3) + 8 * smoothNoise(x * 2000, y * 2000);
	return [v, v + 6, v + 14];
}

/** One pixel per island pixel */
function islandPixels() {
	return new ImageData(Math.ceil(widthInPixels), Math.ceil(heightInPixels));
}

/** Scaled up in one drawImage, much faster than a fillRect per pixel */
function drawPixels(ctx, img) {
	islandCanvas.width = img.width;
	islandCanvas.height = img.height;
	islandCtx.putImageData(img, 0, 0);
	ctx.drawImage(islandCanvas, 0, 0, img.width * pixelSize, img.height * pixelSize);
}

/** From the canvas, also on the title screen */
function islandSize() {
	W = engine.canvas.width;
	H = engine.canvas.height;
	pixelSize = Math.max(1, Math.round(Math.min(W, H) / ISLAND_PIXELS));
	widthInPixels = W / pixelSize;
	heightInPixels = H / pixelSize;
}

// Called from the title screen too, so the first game frame isn't slow
function islandPrepare() {
	// World coordinates follow the screen size, so things stay put on the island
	const oldW = widthInPixels,
		oldH = heightInPixels;
	islandSize();
	const sx = widthInPixels / oldW,
		sy = heightInPixels / oldH;
	if (oldW && (sx != 1 || sy != 1)) {
		cam.x *= sx;
		cam.y *= sy;
		for (const o of engine.objects) {
			o.x *= sx;
			o.y *= sy;
			o.target = 0;
		}
	}

	let key = lightMapSettingsKey();
	if (key !== lightMapKey) {
		buildLightMap();
		lightMapKey = key;
	}
}

function islandDraw() {
	let ctx = engine.ctx;

	islandPrepare();

	// Each pixel mixed by hand as the layers would blend: terrain colour, hillshading, fog
	const img = islandPixels();
	const cols = img.width;
	const rows = img.height;

	let waterLevel = terrainThresholds[1];
	const lineLight = 1 - ZONE_LINE_DARK * clamp((GRID - cam.zoom) / (GRID - 1));
	// Clamped into the world: the screen's last part pixel can have its centre just outside it
	const zoneAt = (x, y) => islandZoneAt(clamp(x, 0, widthInPixels - 0.01), clamp(y, 0, heightInPixels - 0.01));

	for (let py = 0; py < rows; py++) {
		for (let px = 0; px < cols; px++) {
			// Each pixel's centre, so one on a zone border goes to the zone covering most of it, the same on every side
			let x = (px + 0.5 - widthInPixels / 2) / cam.zoom + cam.x + widthInPixels / 2;
			let y = (py + 0.5 - heightInPixels / 2) / cam.zoom + cam.y + heightInPixels / 2;

			let zone = zoneAt(x, y);
			let fade = zones[zone].fade;
			let rgb = [0, 0, 0];

			if (fade > 0) {
				let h = sampleMap(heightMap, x, y);

				// A gentle slope down from the shallow water line, so the shallow band follows the coast
				if (h < terrainThresholds[1]) h = Math.max(0, terrainThresholds[1] + (h - terrainThresholds[1]) / SEA_SLOPE);

				let [col, diff] = convertToColor(h);

				let alpha = 0.65 + 0.2 * smoothNoise(x * 2000, y * 2000);

				// Fade terrains into each other. Mountains, snow and water fade the other way.
				if (h > terrainThresholds[4]) diff = 0.2 - diff;
				if (h < terrainThresholds[1]) diff = 0.1 - diff;
				alpha = clamp(alpha + diff);

				let light = sampleMap(lightMap, x, y);

				// Soft limit, so strong slopes don't all look the same
				let shade = SHADE_MAX * Math.tanh((light * SHADE_STRENGTH) / SHADE_MAX);

				// Only a hint on water, which keeps rivers visible
				if (h < waterLevel) shade *= WATER_SHADE;

				const lit = Math.max(shade, 0) * 0.6;
				rgb = col.map((c) => c * alpha * (1 - lit) * (1 + Math.min(shade, 0)) + 255 * lit);
			}

			if (fade < 1) {
				const fog = fogColor(x, y);
				rgb = rgb.map((c, k) => c * fade + fog[k] * (1 - fade));
			}

			// One screen pixel on, so the line stays as thin while zooming
			if (zoneAt(x + 1 / cam.zoom, y - 1 / cam.zoom) != zone) rgb = rgb.map((c) => c * lineLight);

			const i = (py * cols + px) * 4;
			img.data.set(rgb, i);
			img.data[i + 3] = 255;
		}
	}

	drawPixels(ctx, img);

	lairsDraw(ctx);
}
