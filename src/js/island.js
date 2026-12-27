/** @format */

let widthInPixels, heightInPixels;
let pixelSize; // screen pixels per island pixel, whole so they stay crisp

// Across the screen's shorter side, at any resolution. The island is the same on every screen: its noise is sampled
// in fractions of the world, so lairs get the same terrain on every device.
const ISLAND_PIXELS = 90;
const NOISE_OCTAVES = 10;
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
// Samples around the map, more than (SHADE_BLUR_COARSE + 1) * SHADE_MAP_RES: blurring and lighting are wrong at the edges
const LIGHT_MAP_MARGIN = 10;

// ---------- island shape ----------
const ISLAND_SQUARENESS = 50; // 2 = round
const ISLAND_DOWN = 0.075; // realms: half a sign, as the signs stand on their lairs. The lairs move along.
const ISLAND_FALLOFF = 35; // higher = smaller island
const SEA_SLOPE = 10; // higher = wider shallow water
const TERRAIN_GENTLE = 0.1; // height scale in the south
const TERRAIN_WILD = 1.0; // and in the north
const CLIFFS = 0.8; // 0 = smooth slopes, 1 = terraces with sheer cliffs
const CLIFF_STEP = 0.3;

// ---------- terrain colours and levels ----------
// Deep ocean, shallow water, beach, grass, forest, mountains, snow, and white above all thresholds
const TERRAIN_HEX = "159 39b fd9 5b5 373 999 ddd fff".split(" ");
let terrainColours = TERRAIN_HEX.map((c) => [...c].map((d) => parseInt(d, 16) * 17));

const WATER_LEVEL = 0.04;
const MOUNTAIN_LEVEL = 0.5;
let terrainThresholds = [0.01, WATER_LEVEL, 0.1, 0.25, MOUNTAIN_LEVEL, 0.9, 1.0];

// ---------- deterministic noise ----------

let seed = 1795551194344;

function hash(x, y) {
	let h = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453;
	return h - floor(h);
}

/** valueAt's values at the four whole points around (x, y), blended */
function blend(valueAt, x, y, ease) {
	const xi = floor(x),
		yi = floor(y),
		u = ease(x - xi),
		v = ease(y - yi),
		row = (y) => valueAt(xi, y) * (1 - u) + valueAt(xi + 1, y) * u;
	return row(yi) * (1 - v) + row(yi + 1) * v;
}

function getSmoothNoise(x, y) {
	return blend(hash, x, y, easeInOut);
}

function fbm(x, y) {
	let value = 0;
	let amplitude = 0.5;
	let sum = 0;

	for (let i = 0; i < NOISE_OCTAVES; i++) {
		sum += amplitude;
		value += amplitude * getSmoothNoise(x, y);
		x *= 2;
		y *= 2;
		amplitude *= 0.5;
	}

	return value / sum;
}

function getLandscapeValue(x, y) {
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

/**
 * @param {Number} h
 * @returns {[number[], number]} [r, g, b] and how far below the band's top h is
 */
function convertToColour(h) {
	for (let i = 0; i < terrainThresholds.length; i++) {
		if (h <= terrainThresholds[i]) {
			return [terrainColours[i], terrainThresholds[i] - h];
		}
	}

	return [terrainColours[7], 0];
}

// ---------- blur ----------

/** Box blur, first along the rows, then the columns. Wrong within r of the edges, see LIGHT_MAP_MARGIN. */
function blurHeights(heights, w, r) {
	for (const stride of [1, w])
		heights = heights.map((_, i) => {
			let sum = 0;
			for (let k = -r; k <= r; k++) sum += heights[i + k * stride];
			return sum / (2 * r + 1);
		});
	return heights;
}

/** Lambert lighting relative to flat ground: positive = lit, negative = shadowed */
function getLightAt(field, i, stride) {
	const scale = HEIGHT_EXAGGERATION * SHADE_MAP_RES;
	let dx = (field[i + 1] - field[i - 1]) * 0.5 * scale;
	let dy = (field[i + stride] - field[i - stride]) * 0.5 * scale;
	let lambert = (SUN_Z - (dx + dy) * SUN_XY) / Math.sqrt(dx * dx + dy * dy + 1);
	return lambert - SUN_Z;
}

// ---------- terrain ----------

/** Below 0 is open sea. area: the pixel texture evened out, for the terrain of the area around */
function getTerrainHeight(x, y, area) {
	const fx = x / widthInPixels,
		fy = y / heightInPixels - ISLAND_DOWN / GRID;
	let h = getLandscapeValue(fx * ISLAND_FEATURES, fy * ISLAND_FEATURES) * 5;

	let nx = fx - 0.5;
	let ny = fy - 0.5;

	// Superellipse
	let dist = (Math.abs(nx) ** ISLAND_SQUARENESS + Math.abs(ny) ** ISLAND_SQUARENESS) ** (1 / ISLAND_SQUARENESS);

	// Lowered rather than scaled, so the coast follows the hills: ridges become headlands, valleys bays
	h -= dist ** 4 * ISLAND_FALLOFF;

	// Wild north, gentle south. Only land above the shallow water line, so the coastline stays the same.
	let wild = (0.5 - ny) ** 2;
	if (h > WATER_LEVEL) {
		h = WATER_LEVEL + (h - WATER_LEVEL) * (TERRAIN_GENTLE + (TERRAIN_WILD - TERRAIN_GENTLE) * wild);
		h += (Math.round(h / CLIFF_STEP) * CLIFF_STEP - h) * wild * CLIFFS;
	}

	// About 5 per island pixel on a 1440 x 900 screen. The area gets its average.
	if (h > 0.07) h += (area ? 0.5 : getSmoothNoise(fx * 720, fy * 450)) * 0.2;

	return h;
}

// ---------- light map cache ----------

// Built once per screen size: getTerrainHeight's noise is too slow to call per pixel per frame
let lightMap = null;
let heightMap = null;
let lightMapKey = "";
let lightMapW;

function getLightMapKey() {
	return [screenWidth, screenHeight, seed].join(); // after tweaking a setting from the console, call buildLightMap()
}

function buildLightMap() {
	const w = Math.ceil(widthInPixels * SHADE_MAP_RES) + 2 * LIGHT_MAP_MARGIN,
		h = Math.ceil(heightInPixels * SHADE_MAP_RES) + 2 * LIGHT_MAP_MARGIN,
		toWorld = (sample) => (sample - LIGHT_MAP_MARGIN) / SHADE_MAP_RES;

	heightMap = new Float32Array(w * h).map((_, i) => getTerrainHeight(toWorld(i % w), toWorld(floor(i / w))));

	const heights = heightMap.map((height) => max(height, WATER_LEVEL)),
		fine = blurHeights(heights, w, SHADE_BLUR_FINE * SHADE_MAP_RES),
		// Keeps the peaks, so only valleys and slopes get smoothed. Those of the fine blur, as the raw heights are noisy.
		coarse = blurHeights(heights, w, SHADE_BLUR_COARSE * SHADE_MAP_RES).map((height, i) => max(height, fine[i]));
	lightMap = coarse.map((height, i) => getLightAt(coarse, i, w) + (fine[i] - height) * VALLEY_DARKEN);
	lightMapW = w;
}

function sampleMap(map, x, y) {
	return blend(
		(x, y) => map[y * lightMapW + x],
		x * SHADE_MAP_RES + LIGHT_MAP_MARGIN,
		y * SHADE_MAP_RES + LIGHT_MAP_MARGIN,
		easeLinear
	);
}

// ---------- renderer ----------

const islandCanvas = document.createElement("canvas");
const islandCtx = /** @type {CanvasRenderingContext2D} */ (islandCanvas.getContext("2d"));

function getFogColour(x, y) {
	const v = 20 + 25 * getSmoothNoise(x * 0.3, y * 0.3) + 8 * getSmoothNoise(x * 2000, y * 2000);
	return [v, v + 6, v + 14];
}

/**
 * One pixel per island pixel, colourAt(x, y) gives its [r, g, b]. Scaled up in one drawImage, much faster than a fillRect
 * per pixel.
 */
function drawPixels(colourAt) {
	const w = Math.ceil(widthInPixels),
		h = Math.ceil(heightInPixels),
		img = new ImageData(w, h);
	for (let i = 0; i < w * h; i++) img.data.set([...colourAt(i % w, floor(i / w)), 255], i * 4);
	islandCanvas.width = w;
	islandCanvas.height = h;
	islandCtx.putImageData(img, 0, 0);
	engineCtx.drawImage(islandCanvas, 0, 0, w * pixelSize, h * pixelSize);
}

/** Also on the title screen, for its fog */
function islandUpdateSize() {
	pixelSize = max(1, Math.round(screenShortSide / ISLAND_PIXELS));
	widthInPixels = screenWidth / pixelSize;
	heightInPixels = screenHeight / pixelSize;
}

// Called from the title screen too, so the first game frame isn't slow
function islandPrepare() {
	// World coordinates follow the screen size, so things stay put on the island
	const oldW = widthInPixels,
		oldH = heightInPixels;
	islandUpdateSize();
	const sx = widthInPixels / oldW,
		sy = heightInPixels / oldH;
	if (oldW && (sx != 1 || sy != 1)) {
		cam.x *= sx;
		cam.y *= sy;
		for (const o of engineObjects) {
			o.x *= sx;
			o.y *= sy;
			o.target = 0;
		}
	}

	let key = getLightMapKey();
	if (key !== lightMapKey) {
		buildLightMap();
		lightMapKey = key;
	}
}

function islandDraw() {
	islandPrepare();

	const lineLight = 1 - ZONE_LINE_DARK * clamp((GRID - cam.zoom) / (GRID - 1));
	// Clamped into the world: the screen's last part pixel can have its centre just outside it
	const zoneAt = (x, y) => islandZoneAt(clamp(x, 0, widthInPixels - 0.01), clamp(y, 0, heightInPixels - 0.01));

	// Each pixel mixed by hand as the layers would blend: terrain colour, hillshading, fog
	drawPixels((px, py) => {
		// Each pixel's centre, so one on a realm border goes to the realm covering most of it, the same on every side
		let x = (px + 0.5 - widthInPixels / 2) / cam.zoom + cam.x + widthInPixels / 2;
		let y = (py + 0.5 - heightInPixels / 2) / cam.zoom + cam.y + heightInPixels / 2;

		let zone = zoneAt(x, y);
		let fade = zones[zone].fade;
		let rgb = [0, 0, 0];

		if (fade > 0) {
			let h = sampleMap(heightMap, x, y);

			// A gentle slope down from the shallow water line, so the shallow band follows the coast
			if (h < WATER_LEVEL) h = max(0, WATER_LEVEL + (h - WATER_LEVEL) / SEA_SLOPE);

			let [col, diff] = convertToColour(h);

			let alpha = 0.65 + 0.2 * getSmoothNoise(x * 2000, y * 2000);

			// Fade terrains into each other. Mountains, snow and water fade the other way.
			if (h > MOUNTAIN_LEVEL) diff = 0.2 - diff;
			if (h < WATER_LEVEL) diff = 0.1 - diff;
			alpha = clamp(alpha + diff);

			let light = sampleMap(lightMap, x, y);

			// Soft limit, so strong slopes don't all look the same
			let shade = SHADE_MAX * Math.tanh((light * SHADE_STRENGTH) / SHADE_MAX);

			// Only a hint on water, which keeps rivers visible
			if (h < WATER_LEVEL) shade *= WATER_SHADE;

			const lit = max(shade, 0) * 0.6;
			rgb = col.map((c) => c * alpha * (1 - lit) * (1 + min(shade, 0)) + 255 * lit);
		}

		if (fade < 1) {
			const fog = getFogColour(x, y);
			rgb = rgb.map((c, k) => c * fade + fog[k] * (1 - fade));
		}

		// One screen pixel on, so the line stays as thin while zooming
		if (zoneAt(x + 1 / cam.zoom, y - 1 / cam.zoom) != zone) rgb = rgb.map((c) => c * lineLight);

		return rgb;
	});

	lairsDraw(0);
}
