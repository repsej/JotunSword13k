/** @format */

// 4 lairs per zone, seeded. Lair levels double per zone. A lair's monsters live in its terrain, and their levels add
// up to about LAIR_BUDGET times its level. Temples and the home are in the same list.
const LAIR_LEVEL_SPREAD = 0.3;
const LAIR_BUDGET = 2;
const LAIR_RANGE = 4; // monster levels down to the lair level / this
const LAIR_GROUP = 0.5; // chance of one kind of monster with a leader
const LAIR_MAX = 8;
// Different monsters a lair picks from: few, so it has a personality
const LAIR_KINDS_MIN = 2;
const LAIR_KINDS_MAX = 4;
const LAIR_TRIES = 30;
const LAIR_ZOOM = GRID * 10;
const LAIR_GROW = 30;
const LAIR_FIND = 1.2; // sprite sizes
const LAIR_NEAR = 1.0;

/**
 * x, y in fractions of the world, so they survive resizes. monsters: [MONSTERS index, version].
 * @typedef {{x: number, y: number, zone: number, level?: number, choices?: number[][], monsters?: number[][], found: number, cleared: number, temple?: number, home?: number, stat?: number, pal?: number}} Lair
 */
/** @type {Lair[]} */
let lairs = [];
/** @type {Lair | 0 | undefined} close enough to enter */
let lairLit;
/** @type {Lair | 0} */
let lairOver = 0;
/** @type {Lair | undefined} entered last */
let lairIn;

function lairsCreate() {
	islandPrepare(); // lairBand needs the height map
	for (let zone = 0; zone < GRID * GRID; zone++) {
		const rng = new RandomGenerator(seed + zone * 9999);
		// One per quarter, away from the edges so the zoomed in view stays inside the zone
		const step = REVEAL_ORDER.indexOf(zone);
		for (let q = 0; q < 4; q++) {
			// Best: well inside one land terrain, else land, else sea. Sea is bands 0 and 1 (snow is -1, big unsigned).
			/** @type {Lair} */
			let l = /** @type {any} */ (0);
			for (let t = LAIR_TRIES, best = -1; t-- && best < 3;) {
				/** @type {Lair} */
				const c = {
					x: ((zone % GRID) + (q % 2) / 2 + 0.175 + rng.float(0.15)) / GRID,
					y: (Math.floor(zone / GRID) + (q >> 1) / 2 + 0.175 + rng.float(0.15)) / GRID,
					zone,
					found: 0,
					cleared: 0,
				};
				const score = (lairBand(c) >>> 0 > 1 ? 2 : 0) + (lairInside(c) ? 1 : 0);
				if (score > best) {
					l = c;
					best = score;
				}
			}
			if (!q && step + 1 == HOME_REALM)
				Object.assign(l, { temple: 1, home: 1, pal: PAL_HOME, monsters: [], found: 1, cleared: 1 });
			else {
				l.level = Math.round(2 ** step * (1 + rng.float(LAIR_LEVEL_SPREAD)));
				lairChoices(l, rng);
				lairPick(l, rng);
			}
			lairs.push(l);
		}
		templeCreate(zone, step);
	}
}

/**
 * @param {Lair} l
 * @param {RandomGenerator} rng
 */
/**
 * The lair's own choice of monsters, from the seed: LAIR_KINDS_MIN to LAIR_KINDS_MAX different monsters, in all their versions that
 * fit its terrain and level.
 * Each visit picks its monsters from these.
 * @param {Lair} l
 * @param {RandomGenerator} rng
 */
function lairChoices(l, rng) {
	const terrain = TERRAIN_BITS.at(lairBand(l));
	const here = [];
	MONSTERS.forEach((m, type) =>
		MONSTER_VERSIONS.forEach(
			(f, version) => m[6] & terrain && m[2] * f <= l.level && here.push([type, version, m[2] * f])
		)
	);
	here.sort((a, b) => a[2] - b[2]);
	const close = here.filter((m) => m[2] * LAIR_RANGE >= l.level);
	if (!close.length) close.push(here.at(-1));
	for (let i = close.length; i > 1;) {
		const j = rng.int(i--);
		[close[i], close[j]] = [close[j], close[i]];
	}
	const kinds = [],
		most = LAIR_KINDS_MIN + rng.int(LAIR_KINDS_MAX - LAIR_KINDS_MIN + 1);
	l.choices = close.filter((m) => kinds.includes(m[0]) || (kinds.length < most && kinds.push(m[0])));
}

/**
 * @param {Lair} l
 * @param {RandomGenerator} rng
 */
function lairPick(l, rng) {
	let close = l.choices;
	const pick = () => close[rng.int(close.length)];
	const pal = (m) => monsterPal(MONSTERS[m[0]], m[1]);

	// A group has a leader one version up, if the budget leaves room for a follower
	let budget = LAIR_BUDGET * (l.level + 1);
	const group = rng.float() < LAIR_GROUP && pick();
	const monsters = (l.monsters = []);
	if (group && group[1] < 3) {
		const leader = MONSTERS[group[0]][2] * MONSTER_VERSIONS[group[1] + 1];
		if (leader + group[2] <= budget) {
			monsters.push([group[0], group[1] + 1]);
			budget -= leader;
		}
	}
	// Different monsters never share a palette: each pick drops the other versions with its palette from the choices
	for (let m; monsters.length < LAIR_MAX && (m = group || pick())[2] <= budget; budget -= m[2]) {
		monsters.push(m.slice(0, 2));
		close = close.filter((c) => c == m || pal(c) != pal(m));
	}
}

const LAIR_NAMES = ["Sea", "Sea", "Beach", "Grassland", "Jungle", "Mountain", "Snow"];

/** Index in terrainThresholds, -1 = snow */
function lairBand(l, dx = 0, dy = 0) {
	// The height map, not terrainHeight, so it matches what islandDraw shows
	const h = sampleMap(heightMap, (l.x + dx) * widthInPixels, (l.y + dy) * heightInPixels);
	return terrainThresholds.findIndex((t) => h <= t);
}

/** Mostly on one terrain: 3 of 4 points near the sprite's corners in the centre's band */
function lairInside(l) {
	const d = PLAYER_SIZE / GRID / 4;
	let same = 0;
	for (const dx of [-d, d]) for (const dy of [-d, d]) same += +(lairBand(l, dx, dy) == lairBand(l));
	return same > 2;
}

function lairName(l) {
	return l.home
		? "Home"
		: l.temple
			? "Temple of " + STATS[l.stat][0] + (templeOpen(l) ? "" : " (closed)")
			: LAIR_NAMES.at(lairBand(l)) + " lair" + (l.cleared ? " (cleared)" : "");
}

function lairsHint(zone) {
	const here = lairs.filter((l) => l.zone == zone && !l.temple);
	return here.some((l) => !l.found)
		? "Search for hidden lairs"
		: here.some((l) => !l.cleared)
			? "Enter and clear lairs"
			: "";
}

function lairsFind(x, y) {
	const [px, py] = islandWorldToScreen(x, y);
	/** @type {Lair | 0} */
	let over = 0;
	for (const l of lairs) {
		const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
		// Inside a temple, the spot is its altar
		const d = Math.hypot(sx - px, sy + (l == player.lair ? templeAltarDown() : 0) - py) / spriteScale() / TILE_SIZE;
		if (d < LAIR_FIND) {
			over = l;
			if (!l.found) {
				sound_appear.play();
				sparkleLair(l);
			}
			l.found = 1;
		}
		if (
			d < LAIR_NEAR &&
			(!l.temple ||
				(templeOpen(l) &&
					(player.place == PLACE_ZONE || (player.place == PLACE_TEMPLE && player.gold >= templePrice(l)))))
		)
			lairLit = l;
	}
	lairOver = over;
}

function lairOutside(l, x, y) {
	return Math.max(Math.abs(x / widthInPixels - l.x), Math.abs(y / heightInPixels - l.y)) > 0.5 / LAIR_ZOOM;
}

/** left: screen widths from the centre, -0.35 for the whole view */
function lairSpot(l, left = -0.35) {
	return [
		(l.x + (left + Math.random() * (0.35 - left)) / LAIR_ZOOM) * widthInPixels,
		(l.y + (Math.random() - 0.5) * (0.7 / LAIR_ZOOM)) * heightInPixels,
	];
}

function lairEnter(l) {
	lairIn = player.lair = l;
	player.place = l.home ? PLACE_HOME : l.temple ? PLACE_TEMPLE : PLACE_LAIR;
	player.hp = player.maxHp = playerStat(STAT_HEALTH);
	islandSetCam(l.x * widthInPixels, l.y * heightInPixels, LAIR_ZOOM);
	if (!l.temple) lairPick(l, new RandomGenerator(Math.random() * 1e9));
	for (const [type, version] of l.monsters) engine.add(new Monster(l, MONSTERS[type], version));
}

function lairClear(l) {
	l.cleared = 1;
	hudSay("Lair cleared");
	if (!zones[l.zone].cleared && lairs.every((m) => m.zone != l.zone || m.cleared)) {
		islandClearZone(l.zone);
	}
}

function lairLeave() {
	engine.objects = [player];
	player.lair = /** @type {any} */ (0);
}

function lairsDraw(ctx) {
	const s = spriteScale() * TILE_SIZE,
		fade = clamp(1 - Math.abs(cam.zoom - GRID)); // only in the zone view
	for (const l of lairs)
		if (l.found) {
			const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
			// Zooming in, it grows in one movement: grow goes 0 to 1 evenly in time. A skull grows past the screen and
			// fades out, a temple stays as the background.
			const into = l == lairIn && cam.zoom > GRID,
				grow = Math.log(cam.zoom / GRID) / Math.log(LAIR_ZOOM / GRID),
				z = into ? s * (l.temple ? (TEMPLE_SIZE * Math.min(W, H)) / s : LAIR_GROW) ** grow : s;
			ctx.globalAlpha = into ? (l.temple ? 1 : clamp(2 - 2 * grow)) : fade;
			drawTile(
				ctx,
				l.home ? SPRITE_HOME : l.temple ? SPRITE_TEMPLE : SPRITE_LAIR,
				l == lairLit && !into
					? PAL_YELLOW
					: l.temple
						? templeOpen(l)
							? l.pal
							: PAL_GREY
						: l.cleared
							? PAL_GREY
							: PAL_RED,
				sx - z / 2,
				sy - z / 2,
				z / TILE_SIZE
			);
			ctx.globalAlpha = 1;
		}
}
