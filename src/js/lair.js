/** @format */

// 4 lairs per realm, seeded. A lair's monsters live in its terrain, and their levels add up to about LAIR_BUDGET times
// its level. Temples and the home are in the same list.
// Per realm, in reveal order. A lair gets up to LAIR_LEVEL_SPREAD more.
const LAIR_LEVELS = [1, 2, 4, 7, 20, 40, 85, 400, 1400];

const LAIR_LEVEL_SPREAD = 0.3;
const LAIR_BUDGET = 2;
const LAIR_RANGE = 4; // monster levels down to the lair level / this
const LAIR_GROUP = 0.5; // chance of one kind of monster with a leader
// Monsters on a visit, if the budget allows
const LAIR_MIN = 2;
const LAIR_MAX = 5;
// Different monsters a lair picks from: few, so it has a personality
const LAIR_KINDS_MIN = 2;
const LAIR_KINDS_MAX = 4;
const LAIR_SHOOTERS = 4; // most shooting monsters a lair wants on each visit
const LAIR_LEVEL_UPS = 30; // tries to spend the budget
// The lair without shooters has no legendaries (they shoot), but a higher level: slow, but a way into a new realm
const LAIR_NO_SHOOT_LEVEL = 1.5;
const LAIR_TRIES = 30;
const LAIR_ZOOM = GRID * 10;
const LAIR_GROW = 30;
const LAIR_FIND = 1.2; // sprite sizes
const LAIR_NEAR = 1.0;

/**
 * x, y in fractions of the world, so they survive resizes. monsters: [MONSTERS index, version, level].
 * @typedef {{x: number, y: number, zone: number, level?: number, choices?: number[][], monsters?: number[][], found: number, cleared: number, temple?: number, home?: number, stat?: number, win?: number, know?: number, name?: string, shooters?: number, pal?: number}} Lair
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
	islandPrepare(); // lairBand needs the island size
	for (let zone = 0; zone < GRID * GRID; zone++) {
		const rng = new RandomGenerator(seed + zone * 9999);
		// One per quarter, away from the edges so the zoomed in view stays inside the realm
		const step = REVEAL_ORDER.indexOf(zone);
		for (let q = 0; q < 4; q++) {
			// Best: well inside one land terrain, else well inside the sea, else land. Not on a border, as the name and
			// the monsters follow the terrain. Sea is bands 0 and 1, snow is -1.
			/** @type {Lair} */
			let l = /** @type {any} */ (0);
			for (let t = LAIR_TRIES, best = -1; t-- && best < 3;) {
				/** @type {Lair} */
				const c = {
					x: ((zone % GRID) + (q % 2) / 2 + 0.175 + rng.float(0.15)) / GRID,
					y: (floor(zone / GRID) + (q >> 1) / 2 + 0.175 + rng.float(0.15)) / GRID,
					zone,
					found: step ? 0 : 1,
					cleared: 0,
				};
				const band = lairBand(c),
					score = (lairInside(c) ? 2 : 0) + (band < 0 || band > 1 ? 1 : 0);
				if (score > best) {
					l = c;
					best = score;
				}
			}
			if (!q && step + 1 == HOME_REALM)
				Object.assign(l, { temple: 1, home: 1, pal: PAL_BROWN, monsters: [], found: 1, cleared: 1 });
			else {
				// One lair per realm without shooters, in a different quarter in each realm. Home is in quarter 0 of realm 6.
				// None in the first realm: it makes a lair harder
				const noShoot = q == zone % 4 && zone != START_ZONE;

				l.level = Math.round(
					LAIR_LEVELS[step] * (1 + rng.float(LAIR_LEVEL_SPREAD)) * (noShoot ? LAIR_NO_SHOOT_LEVEL : 1)
				);

				// From its place, not rng, so the lairs after it stay where they were
				l.shooters = noShoot ? 0 : 1 + (Math.round(l.x * 1e4) % LAIR_SHOOTERS);
				lairChoices(l, rng);
				// Not from rng: the next lairs stay where they are, whatever lairPick draws. Picked again on entering.
				lairPick(l, new RandomGenerator(random() * 1e9));
			}
			lairs.push(l);
		}
		templeCreate(zone, step);
	}
}

/**
 * The lair's own choice of monsters, from the seed: LAIR_KINDS_MIN to LAIR_KINDS_MAX of those that live on its terrain
 * and can have a level that fits it. Each: [MONSTERS index, lowest level, highest level] in this lair.
 * Wild: any of its terrain at any of their levels, and shooters allowed. A lair without shooters gets no kinds that
 * shoot, nor legendary levels (they shoot too). With the fixed seed, every lair still gets some.
 * @param {Lair} l
 * @param {RandomGenerator} rng
 * @param {number} [wild]
 */
function lairChoices(l, rng, wild) {
	const terrain = TERRAIN_BITS.at(lairBand(l)),
		low = wild ? 0 : Math.ceil(l.level / LAIR_RANGE),
		high = wild ? 1e9 : l.level,
		fit = [];
	if (wild) l.shooters = LAIR_SHOOTERS;
	MONSTERS.forEach((monster, kind) => {
		const startLevel = monster[MONSTER_COL_LEVEL],
			top = min(high, startLevel * (l.shooters ? MONSTER_TOP : MONSTER_VERSIONS[3]) - 1);
		if (
			monster[MONSTER_COL_TERRAINS] & terrain &&
			startLevel <= high &&
			top >= low &&
			(l.shooters || !monsterShoots(kind, 0))
		)
			fit.push([kind, max(startLevel, low), top]);
	});
	for (let i = fit.length; i > 1;) {
		const j = rng.int(i--);
		[fit[i], fit[j]] = [fit[j], fit[i]];
	}
	l.choices = fit.slice(0, LAIR_KINDS_MIN + rng.int(LAIR_KINDS_MAX - LAIR_KINDS_MIN + 1));
}

/**
 * Monsters [MONSTERS index, version, level] for a visit. First LAIR_MIN to LAIR_MAX of the choices at their lowest
 * levels, but below legendary, so the shooters the lair wants fit: they come first. Then random level-ups spend the
 * budget. Where the monsters can't go higher, as in the first realms, more come instead, up to LAIR_MAX.
 * The level decides the version. At most one legendary.
 * A group is one kind of monster, its leader at twice the level. A shooting group stops at the shooters wanted.
 * @param {Lair} l
 * @param {RandomGenerator} rng
 * @param {number} [level] sets the budget
 */
function lairPick(l, rng, level = l.level) {
	const pick = (list) => list[rng.int(list.length)],
		shooting = l.choices.filter(([kind]) => monsterShoots(kind, 0)),
		melee = l.choices.filter(([kind]) => !monsterShoots(kind, 0)),
		count = LAIR_MIN + rng.int(LAIR_MAX - LAIR_MIN + 1),
		// Room for one that doesn't shoot. If all its kinds shoot, all are shooters.
		shooters = melee.length ? min(l.shooters, count - 1) : LAIR_MAX,
		/** @type {number[][]} [MONSTERS index, level, highest level here, highest below legendary] */
		picked = [];
	let group = rng.float() < LAIR_GROUP && pick(shooters && shooting.length ? shooting : l.choices),
		budget = LAIR_BUDGET * (level + 1),
		/** @type {number[] | 0} */
		legendary = 0;
	/** @returns {number} 0 if over the budget */
	const add = () => {
		const shoot = picked.length < shooters && shooting.length;
		if (!shoot && group && monsterShoots(group[0], 0)) group = 0;
		const [kind, low, high] = group || pick(shoot ? shooting : melee),
			top = MONSTERS[kind][MONSTER_COL_LEVEL] * MONSTER_VERSIONS[3] - 1;
		let start = min(low, top);
		if (group && !picked.length) start = min(2 * start, high, top);
		if (start > budget) return 0;
		picked.push([kind, start, high, top]);
		budget -= start;
		return 1;
	};
	while (picked.length < count) {
		if (!add()) break;
	}
	for (let tries = 0; tries < LAIR_LEVEL_UPS && budget >= 1; tries++) {
		const m = pick(picked),
			[, now, high, top] = m,
			raised = min(now + 1 + rng.int(budget), high, legendary && legendary != m ? top : high);
		if (raised > now) {
			budget -= raised - now;
			m[1] = raised;
			if (raised > top) legendary = m;
		} else if (picked.length < LAIR_MAX) add();
	}
	l.monsters = picked.map(([kind, level]) => {
		const startLevel = MONSTERS[kind][MONSTER_COL_LEVEL];
		let version = 3;
		while (startLevel * MONSTER_VERSIONS[version] > level) version--;
		return [kind, version, level];
	});
}

const LAIR_NAMES = ["Sea", "Sea", "Beach", "Plains", "Jungle", "Mountain", "Snow"];

/** Index in terrainThresholds, -1 = snow */
function lairBand(l, dx = 0, dy = 0) {
	// Not the height map: that one is built at the screen's resolution, and lairs must be the same on every screen
	const h = terrainHeight((l.x + dx) * widthInPixels, (l.y + dy) * heightInPixels, 1);
	return terrainThresholds.findIndex((t) => h <= t);
}

/** Well inside one terrain: the points near the sprite's corners in the centre's band */
function lairInside(l) {
	const d = PLAYER_SIZE / GRID / 4;
	let same = 0;
	for (const dx of [-d, d]) for (const dy of [-d, d]) if (lairBand(l, dx, dy) == lairBand(l)) same++;
	return same > 3;
}

function lairName(l) {
	return l.home
		? "Home"
		: l.temple
			? "Temple of " + l.name + (templeOpen(l) ? "" : " (closed)")
			: LAIR_NAMES.at(lairBand(l)) + " lair" + (l.cleared ? " (cleared)" : "");
}

function lairsHint(zone) {
	const here = lairs.filter((l) => l.zone == zone && !l.temple);
	return here.some((l) => !l.found) ? "Find the hidden lairs" : here.some((l) => !l.cleared) ? "Clear the lairs" : "";
}

/** In sprite sizes, from screen pixels */
function playerFeetDistance(x, y) {
	const [px, py] = playerFeet();
	return Math.hypot(x - px, y - py) / spriteSize();
}

function lairsFind() {
	/** @type {Lair | 0} */
	let over = 0;
	for (const l of lairs) {
		const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
		const d = playerFeetDistance(sx, sy);
		if (d < LAIR_FIND) {
			over = l;
			if (!l.found) {
				sound_appear.play();
				sparkleLair(l);
			}
			l.found = 1;
		}
		if (d < LAIR_NEAR && (!l.temple || templeOpen(l))) lairLit = l;
	}
	lairOver = over;
}

function lairOutside(l, x, y) {
	return max(Math.abs(x / widthInPixels - l.x), Math.abs(y / heightInPixels - l.y)) > 0.5 / LAIR_ZOOM;
}

/** left: screen widths from the centre, -0.35 for the whole view */
function lairSpot(l, left = -0.35) {
	return [
		(l.x + (left + random() * (0.35 - left)) / LAIR_ZOOM) * widthInPixels,
		(l.y + (random() - 0.5) * (0.7 / LAIR_ZOOM)) * heightInPixels,
	];
}

function lairEnter(l) {
	lairIn = player.lair = l;
	player.place = l.home ? PLACE_HOME : l.temple ? PLACE_TEMPLE : PLACE_LAIR;
	player.hp = player.maxHp = playerStat(STAT_HEALTH);
	templeEnter();
	islandSetCam(l.x * widthInPixels, l.y * heightInPixels, LAIR_ZOOM);
	if (!l.temple) {
		musicFighting = 1;
		const rng = new RandomGenerator(random() * 1e9);
		// Wild mode, after winning: new kinds each visit, and lairs grow with the player's levels
		if (player.won) lairChoices(l, rng, 1);
		lairPick(l, rng, l.level + (player.won ? player.lvl.reduce((sum, n) => sum + n) : 0));
	}
	for (const [kind, version, level] of l.monsters) engineAdd(new Monster(l, kind, version, level));
}

function lairClear(l) {
	l.cleared = 1;
	hudSay("Lair cleared");
	musicFighting = 0;
	if (!zones[l.zone].cleared && lairs.every((m) => m.zone != l.zone || m.cleared)) {
		islandClearZone(l.zone);
	}
}

function lairLeave() {
	engineObjects = [player];
	player.lair = /** @type {any} */ (0);
}

function lairsDraw() {
	const s = spriteSize(),
		fade = clamp(1 - Math.abs(cam.zoom - GRID)); // only in the realm view
	for (const l of lairs)
		if (l.found) {
			const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
			// Zooming in, it grows in one movement: grow goes 0 to 1 evenly in time. A skull grows past the screen and
			// fades out, a temple stays as the background.
			const into = l == lairIn && cam.zoom > GRID,
				grow = Math.log(cam.zoom / GRID) / Math.log(LAIR_ZOOM / GRID),
				z = into ? s * (l.temple ? (TEMPLE_SIZE * screenShortSide) / s : LAIR_GROW) ** grow : s;
			engineCtx.globalAlpha = into ? (l.temple ? 1 : clamp(2 - 2 * grow)) : fade;
			drawTile(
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
				sx,
				sy,
				z
			);
			engineCtx.globalAlpha = 1;
		}
	if (DEBUG) debugNoShootDraw(fade);
}
