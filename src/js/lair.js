/** @format */

// 4 lairs per realm, seeded. A lair's monsters live in its terrain, and their levels add up to about LAIR_BUDGET times
// its level. Temples and the home are in the same list.
// Per realm, in reveal order. A lair gets up to LAIR_LEVEL_SPREAD more.
const LAIR_LEVELS = [1, 2, 6, 14, 32, 100, 260, 700, 3000];

const LAIR_FOUND_REALMS = 3; // the first realms, where the lairs are shown from the start
const LAIR_LEVEL_SPREAD = 0.3;
const LAIR_BUDGET = 2;
const LAIR_RANGE = 4; // monster levels down to the lair level / this
const LAIR_GROUP = 0.5; // chance of one kind of monster with a leader
const LAIR_MAX = 8; // monsters on a visit
// Different monsters a lair picks from: few, so it has a personality
const LAIR_KINDS_MIN = 2;
const LAIR_KINDS_MAX = 4;
const LAIR_SEED = 2; // which monsters live in which lairs. Not every number has room for them all: the dev build warns.
const LAIR_SHOOTERS = 4; // most shooting monsters a lair wants on each visit
// The lair without shooters has no legendaries (they shoot), but a higher level: slow, but a way into a new realm
const LAIR_NO_SHOOT_LEVEL = 1.5;
// Wild mode: the monsters' levels add up to LAIR_WILD * (1 + wild lairs cleared / LAIR_WILD_SLOW) ** 2 * lair level **
// LAIR_WILD_SPREAD. Not from the player's levels, or levelling up would be pointless. Not a percentage per lair either:
// that outgrows the player's health, and every shot kills.
const LAIR_WILD = 2000; // difficulty at the win
const LAIR_WILD_SLOW = 80; // higher: gets harder more slowly
const LAIR_WILD_SPREAD = 0.3; // 0: all lairs are as hard, higher: the later ones are harder
const LAIR_WILD_BUDGET = 1e9; // for the pick: fills the lair, with any version
const LAIR_TRIES = 30;
const LAIR_ZOOM = GRID * 10;
const LAIR_ROOM = 0.7; // screen sizes across, where the monsters walk
const LAIR_GROW = 30;
const LAIR_FIND = 1.2; // sprite sizes
const LAIR_NEAR = 1.0;
// The shot sign, on a lair that can have shooters
const LAIR_SHOT_SIZE = 0.1; // sprite sizes
const LAIR_SHOT_Y = 0.1; // sprite sizes below the lair's centre
const LAIR_SHOT_X = -0.3; // sprite sizes to the right of the lair's centre
const LAIR_SHOT_ALPHA = 0.4;
const TEMPLE_SHADOW = 1.3; // times its size, as it's as wide as its tile at the ground

// By terrainThresholds band
const LAIR_NAMES = ["Sea", "Sea", "Beach", "Plains", "Jungle", "Mountain", "Snow"];

// Columns of a lair's choices and of its monsters, see lairsChoose and lairPickMonsters
const CHOICE_COL_KIND = 0;
const CHOICE_COL_ORDER = 3;
const LAIR_MONSTER_COL_LEVEL = 2;

/**
 * x, y in fractions of the world, so they survive resizes. monsters: [MONSTERS index, version, level].
 * @typedef {{x: number, y: number, zone: number, level?: number, choices?: number[][], monsters?: number[][], found: number, cleared: number, temple?: number, home?: number, stat?: number, win?: number, know?: number, name?: string, shooters?: number, pal?: number}} Lair
 */
/** @type {Lair[]} */
let lairs = [];
/** @type {Lair | 0 | undefined} close enough to enter */
let lairInReach;
/** @type {Lair | 0} */
let lairNearby = 0;
/** @type {Lair | undefined} entered last */
let lairEnteredLast;

function lairsCreate() {
	islandPrepare(); // lairGetTerrain needs the island size
	for (let zone = 0; zone < GRID * GRID; zone++) {
		const rng = randomGenerator(seed + zone * 9999);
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
					x: ((zone % GRID) + (q % 2) / 2 + 0.175 + rng(0.15)) / GRID,
					y: (floor(zone / GRID) + (q >> 1) / 2 + (0.175 + ISLAND_DOWN) + rng(0.15)) / GRID,
					zone,
					found: +(step < LAIR_FOUND_REALMS),
					cleared: 0,
				};
				const band = lairGetTerrain(c),
					score = (lairIsInsideTerrain(c) ? 2 : 0) + (band < 0 || band > 1 ? 1 : 0);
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

				l.level = Math.round(LAIR_LEVELS[step] * (1 + rng(LAIR_LEVEL_SPREAD)) * (noShoot ? LAIR_NO_SHOOT_LEVEL : 1));

				// From its place, not rng, so the lairs after it stay where they were
				l.shooters = noShoot ? 0 : 1 + (Math.round(l.x * 1e4) % LAIR_SHOOTERS);
			}
			lairs.push(l);
		}
		templeCreate(zone, step);
	}
	lairsChoose();
}

/**
 * Each lair's own choice of monsters, from the seed, for the whole game. Each: [MONSTERS index, lowest level, highest
 * level] in this lair: those that live on its terrain and can have a level that fits it. The ones without a lair yet go
 * first, so all can be found, and among them those that live on only one terrain, as they fit the fewest lairs.
 * A lair without shooters gets no kinds that shoot, nor legendary levels (they shoot too).
 */
function lairsChoose() {
	const rng = randomGenerator(seed + LAIR_SEED),
		placed = MONSTERS.map(() => 0);
	for (const l of lairs.filter((l) => !l.temple)) {
		const terrain = TERRAIN_BITS.at(lairGetTerrain(l)),
			low = Math.ceil(l.level / LAIR_RANGE),
			fits = [];
		MONSTERS.forEach((monster, kind) => {
			const startLevel = monster[MONSTER_COL_LEVEL],
				terrains = monster[MONSTER_COL_TERRAINS],
				top = min(l.level, startLevel * (l.shooters ? MONSTER_TOP : MONSTER_VERSIONS[VERSION_LEGENDARY]) - 1);
			if (terrains & terrain && startLevel <= l.level && top >= low && (l.shooters || !monsterCanShoot(kind, 0)))
				fits.push([kind, max(startLevel, low), top, placed[kind] * 2 + +(terrains != terrain) + rng()]);
		});
		l.choices = fits
			.sort((a, b) => a[CHOICE_COL_ORDER] - b[CHOICE_COL_ORDER])
			.slice(0, LAIR_KINDS_MIN + randInt(rng, LAIR_KINDS_MAX - LAIR_KINDS_MIN + 1));
		for (const [kind] of l.choices) placed[kind] = 1;
		// For the shot sign: it may want shooters, but have none to pick
		if (
			!l.choices.some(
				([kind, _low, top]) =>
					monsterCanShoot(kind, 0) || top >= MONSTERS[kind][MONSTER_COL_LEVEL] * MONSTER_VERSIONS[VERSION_LEGENDARY]
			)
		)
			l.shooters = 0;
		if (DEBUG) lairPickMonsters(l, randomGenerator(random() * 1e9)); // for the lairs table, the game picks on entering
	}
	if (DEBUG)
		placed.forEach((found, kind) => {
			if (!found) console.warn(MONSTERS[kind][MONSTER_COL_NAME] + " has no lair: try another LAIR_SEED");
		});
}

/**
 * Monsters [MONSTERS index, version, level] for a visit, at random levels until the budget is spent: the last gets
 * what's left. First one that doesn't shoot, if any can be here, so not all shoot. Then the shooters the lair wants,
 * below legendary if they must, so they fit. The level decides the version. At most one legendary.
 * A group is one kind of monster, its leader at twice the level. A shooting group stops at the shooters wanted.
 * @param {Lair} l
 * @param {typeof rand} rng
 * @param {number} [level] sets the budget
 */
function lairPickMonsters(l, rng, level = l.level) {
	const pick = (list) => list[randInt(rng, list.length)],
		shooting = l.choices.filter(([kind]) => monsterCanShoot(kind, 0)),
		melee = l.choices.filter(([kind]) => !monsterCanShoot(kind, 0)),
		monsters = [];
	let group = rng() < LAIR_GROUP && pick(l.shooters && shooting.length ? shooting : l.choices),
		budget = LAIR_BUDGET * (level + 1),
		legendary = 0,
		shooters = 0;
	while (budget >= 1 && monsters.length < LAIR_MAX) {
		const shoot = shooting.length && (melee.length ? shooters < l.shooters && (group || monsters.length) : 1);
		if (!shoot && group && monsterCanShoot(group[CHOICE_COL_KIND], 0)) group = 0;
		const [kind, low, high] = group || pick(shoot ? shooting : melee),
			startLevel = MONSTERS[kind][MONSTER_COL_LEVEL],
			belowLegendary = startLevel * MONSTER_VERSIONS[VERSION_LEGENDARY] - 1,
			lowest = min(low, belowLegendary),
			highest = legendary ? min(high, belowLegendary) : high;
		let level = lowest + randInt(rng, highest - lowest + 1);
		if (group && !monsters.length) level = min(2 * level, highest);
		level = min(level, budget);
		if (level < startLevel) break;
		let version = VERSION_LEGENDARY;
		while (startLevel * MONSTER_VERSIONS[version] > level) version--;
		monsters.push([kind, version, level]);
		budget -= level;
		if (version == VERSION_LEGENDARY) legendary = 1;
		shooters += monsterCanShoot(kind, version);
	}
	l.monsters = monsters;
}

/** Index in terrainThresholds, -1 = snow */
function lairGetTerrain(l, dx = 0, dy = 0) {
	// Not the height map: that one is built at the screen's resolution, and lairs must be the same on every screen
	const h = getTerrainHeight((l.x + dx) * widthInPixels, (l.y + dy) * heightInPixels, 1);
	return terrainThresholds.findIndex((t) => h <= t);
}

/** Well inside one terrain: the points near the sprite's corners in the centre's band */
function lairIsInsideTerrain(l) {
	const d = PLAYER_SIZE / GRID / 4;
	let same = 0;
	for (const dx of [-d, d]) for (const dy of [-d, d]) if (lairGetTerrain(l, dx, dy) == lairGetTerrain(l)) same++;
	return same > 3;
}

function lairGetName(l) {
	return l.home
		? "Home"
		: l.temple
			? "Temple of " + l.name + (templeIsOpen(l) ? "" : " (closed)")
			: LAIR_NAMES.at(lairGetTerrain(l)) + " lair" + (l.cleared ? " (cleared)" : "");
}

function lairsGetHint(zone) {
	const here = lairs.filter((l) => l.zone == zone && !l.temple);
	const found = here.filter((l) => l.found).length;
	return found < here.length
		? "Lairs found " + found + "/" + here.length
		: here.some((l) => !l.cleared)
			? "Clear the lairs"
			: "";
}

/** In sprite sizes, from screen pixels */
function playerGetFeetDistance(x, y) {
	const [px, py] = playerGetFeet();
	return Math.hypot(x - px, y - py) / getSpriteSize();
}

function lairGetScreenPosition(l) {
	return islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
}

/** In this realm and open. Only in this realm: at its edge the feet reach past it, to a lair that's off the screen. */
function lairCanEnter(l) {
	return l.zone == player.camZone && (!l.temple || templeIsOpen(l));
}

function lairsFind() {
	/** @type {Lair | 0} */
	let over = 0;
	for (const l of lairs) {
		const [sx, sy] = lairGetScreenPosition(l);
		const d = playerGetFeetDistance(sx, sy);
		if (d < LAIR_FIND) {
			over = l;
			if (!l.found) {
				soundAppear();
				sparkleLair(l);
			}
			l.found = 1;
		}
		if (d < LAIR_NEAR && lairCanEnter(l)) lairInReach = l;
	}
	lairNearby = over;
}

function lairIsPointOutside(l, x, y) {
	return max(Math.abs(x / widthInPixels - l.x), Math.abs(y / heightInPixels - l.y)) > 0.5 / LAIR_ZOOM;
}

/** left: screen widths from the centre, by default the whole room */
function lairPickSpot(l, left = -LAIR_ROOM / 2) {
	return [
		(l.x + (left + random() * (LAIR_ROOM / 2 - left)) / LAIR_ZOOM) * widthInPixels,
		(l.y + (random() - 0.5) * (LAIR_ROOM / LAIR_ZOOM)) * heightInPixels,
	];
}

/** New monsters for a visit */
function lairRenewMonsters(l) {
	// Wild mode, after winning: the same kinds, so the player knows where to look, but in every version
	if (player.winTime) {
		l.shooters = LAIR_SHOOTERS;
		l.choices = l.choices.map(([kind]) => {
			const startLevel = MONSTERS[kind][MONSTER_COL_LEVEL];
			return [kind, startLevel, startLevel * MONSTER_TOP - 1];
		});
	}
	// Not a randomGenerator: it favours low numbers, so the shuffle would rarely pick the first kinds, e.g. skeletons
	lairPickMonsters(l, rand, player.winTime ? LAIR_WILD_BUDGET : l.level);
	// Scaled after the pick, so every version can still be found
	const picked = l.monsters.reduce((sum, monster) => sum + monster[LAIR_MONSTER_COL_LEVEL], 0),
		scale = player.winTime
			? (LAIR_WILD * (1 + player.wild / LAIR_WILD_SLOW) ** 2 * l.level ** LAIR_WILD_SPREAD) / picked
			: 1;
	for (const monster of l.monsters)
		monster[LAIR_MONSTER_COL_LEVEL] = Math.ceil(monster[LAIR_MONSTER_COL_LEVEL] * scale);
}

function lairEnter(l) {
	lairEnteredLast = player.lair = l;
	player.place = l.home ? PLACE_HOME : l.temple ? PLACE_TEMPLE : PLACE_LAIR;
	player.hp = player.maxHp = playerGetStat(STAT_HEALTH);
	templeResetButtons();
	islandSetCam(l.x * widthInPixels, l.y * heightInPixels, LAIR_ZOOM);
	if (!l.temple) {
		musicFighting = 1;
		lairRenewMonsters(l);
	}
	for (const [kind, version, level] of l.monsters) engineAdd(new Monster(l, kind, version, level));
}

function lairClear(l) {
	l.cleared = 1;
	if (player.winTime) player.wild++;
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

/**
 * front 0: all the shadows, and those behind the player. 1: those in front of the player, only in the realm view, as a
 * temple is the background once inside.
 */
function lairsDraw(front) {
	const s = getSpriteSize(),
		fade = clamp(1 - Math.abs(cam.zoom - GRID)); // only in the realm view
	for (const l of lairs)
		if (l.found) {
			const [sx, sy] = lairGetScreenPosition(l);
			// Zooming in, it grows in one movement: grow goes 0 to 1 evenly in time. A skull grows past the screen and
			// fades out, a temple stays as the background.
			const into = l == lairEnteredLast && cam.zoom > GRID,
				grow = Math.log(cam.zoom / GRID) / Math.log(LAIR_ZOOM / GRID),
				z = into ? s * (l.temple ? (TEMPLE_SIZE * screenShortSide) / s : LAIR_GROW) ** grow : s,
				alpha = into ? (l.temple ? 1 : clamp(2 - 2 * grow)) : fade,
				// It stands on the lair, where the feet find it
				y = sy - s / 2;
			if (!front) drawShadow(sx, y + z / 2, l.temple ? z * TEMPLE_SHADOW : z, alpha);
			// The same size as the player there, so comparing the centres compares the feet
			if (front != +(cam.zoom <= GRID && y > islandWorldToScreen(player.x, player.y)[1])) continue;
			engineCtx.globalAlpha = alpha;
			drawTile(
				l.home ? SPRITE_HOME : l.temple ? SPRITE_TEMPLE : SPRITE_LAIR,
				l == lairInReach && !into
					? l.cleared
						? PAL_YELLOW
						: PAL_GOLD
					: l.temple
						? templeIsOpen(l)
							? l.pal
							: PAL_GREY
						: l.cleared
							? PAL_GREY
							: PAL_RED,
				sx,
				y,
				z
			);
			// Wild mode has shooters everywhere
			if (!l.temple && (l.shooters || player.winTime)) {
				engineCtx.globalAlpha = fade * LAIR_SHOT_ALPHA;
				drawTile(SPRITE_MISSILE, PAL_GREY, sx + s * LAIR_SHOT_X, y + s * LAIR_SHOT_Y, s * LAIR_SHOT_SIZE);
			}
			engineCtx.globalAlpha = 1;
		}
}
