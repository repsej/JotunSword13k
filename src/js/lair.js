/** @format */

// Monster lairs: 4 per zone (in the home's zone one is the home), seeded. Only seen and found when zoomed in on a zone.
// Hidden until the player walks close to one, then the skull stays (grey when cleared).
// The lair the player is close to lights up, and only a lit lair can be entered.
// Action on a lit lair enters it: the camera zooms in further on it. Walking off the screen leaves it again.
// Killing all its monsters clears a lair. Clearing all lairs in a zone opens the next zone.
// Each lair has a level and the terrain it sits on. The level doubles per zone (1, 2, 4 ... 256), with a little variation.
// Its monsters live in that terrain (lairs on water only have water monsters), and their levels add up to about
// LAIR_BUDGET times the lair's level: a lot of small monsters, or a single big one.
// Some lairs are one kind of monster with a leader (the same monster, one version up). The rest are mixed.
// The group is picked from the seed when the lairs are created, so it's the same every visit,
// except in random lairs (LAIR_RANDOM), which pick a new group every time they're entered.
// Temples (temple.js) are in the same list, and share the finding, lighting up, entering, leaving and drawing.
const LAIR_LEVEL_SPREAD = 0.3; // lair level is the zone's level times 1 to 1 + this
const LAIR_BUDGET = 2; // monster levels add up to this times the lair level, plus LAIR_BUDGET
const LAIR_RANGE = 4; // monsters are picked from levels down to the lair level / this
const LAIR_GROUP = 0.5; // chance a lair is one kind of monster with a leader
const LAIR_MAX = 8; // most monsters in a lair
const LAIR_RANDOM = 0.3; // chance a lair gets new random monsters every time it's entered (the rest are always the same)
const LAIR_TRIES = 30; // spots tried per lair to find one well inside a land terrain
const LAIR_ZOOM = GRID * 10;
const LAIR_GROW = 30; // zooming into a lair, its skull grows to this many times its size
// Distances in sprite sizes on screen
const LAIR_FIND = 1.2; // walking this close finds a lair
const LAIR_NEAR = 1.0; // walking this close lights it up, so action enters it

/**
 * A lair or a temple. x, y in fractions of the world (0-1), so they survive resizes. monsters: [MONSTERS index, version].
 * Temples: stat is a STATS index, pal its own palette.
 * @typedef {{x: number, y: number, zone: number, level?: number, random?: boolean, monsters?: number[][], found: number, cleared: number, temple?: number, home?: number, stat?: number, pal?: number}} Lair
 */
/** @type {Lair[]} */
let lairs = [];
/** @type {Lair | 0 | undefined} the lair the player is close to (lit up), set by the player */
let lairLit;
/** @type {Lair | 0} the lair the player stands on, as last announced in the feedback message */
let lairOver = 0;
/** @type {Lair | undefined} the lair entered last. Its skull grows to fill the screen while zooming into it. */
let lairIn;

function lairsCreate() {
	islandPrepare(); // the height map, which lairBand reads
	for (let zone = 0; zone < GRID * GRID; zone++) {
		const rng = new RandomGenerator(seed + zone * 9999);
		// One lair in each quarter of the zone, away from the zone edges so the zoomed in view stays inside the zone.
		// In the home's zone, the top left one is the home.
		const step = REVEAL_ORDER.indexOf(zone);
		for (let q = 0; q < 4; q++) {
			// Prefers land: tries up to LAIR_TRIES spots in the quarter and keeps the best: well inside one land terrain,
			// else on land, else the sea. The sea is height bands 0 and 1 (snow is -1, so unsigned it's big).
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
				Object.assign(l, { temple: 1, home: 1, pal: PAL_BROWN, monsters: [], found: 1, cleared: 1 }); // wooden
			else {
				l.level = Math.round(2 ** step * (1 + rng.float(LAIR_LEVEL_SPREAD)));
				l.random = rng.float() < LAIR_RANDOM;
				lairPick(l, rng);
			}
			lairs.push(l);
		}
		templeCreate(zone, step);
	}
}

/**
 * Picks lair l's monsters with rng: versions [MONSTERS index, version, level] of the lair's terrain, not above its
 * level and close to it. If none is close, the strongest.
 * @param {Lair} l
 * @param {RandomGenerator} rng
 */
function lairPick(l, rng) {
	// Terrain bit of the height band at the lair (threshold index -1 = above all = snow). Looked up at every pick, not
	// stored, so it always matches where the lair is.
	const terrain = TERRAIN_BITS.at(lairBand(l));
	const here = [];
	MONSTERS.forEach((m, type) =>
		MONSTER_VERSIONS.forEach(
			(f, version) => m[6] & terrain && m[2] * f <= l.level && here.push([type, version, m[2] * f])
		)
	);
	here.sort((a, b) => a[2] - b[2]);
	let close = here.filter((m) => m[2] * LAIR_RANGE >= l.level);
	if (!close.length) close.push(here.at(-1));
	const pick = () => close[rng.int(close.length)];
	const pal = (m) => MONSTERS[m[0]][7 + m[1]];

	// A group: a leader one version up (if the budget leaves room for a follower), then the same monster until the
	// budget runs out
	let budget = LAIR_BUDGET * (l.level + 1);
	const group = rng.float() < LAIR_GROUP && pick();
	const monsters = (l.monsters = []);
	if (group && group[1] < 2) {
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

/** Lair names by height band (as terrainThresholds, -1 = above all = snow) */
const LAIR_NAMES = ["Sea", "Sea", "Beach", "Grassland", "Jungle", "Mountain", "Snow"];

/** Height band at lair l (index in terrainThresholds, -1 = above all = snow). Looked up, not stored, so it always matches. */
function lairBand(l, dx = 0, dy = 0) {
	// From the height map, as islandDraw draws it (terrainHeight has fine noise between the map's samples)
	const h = sampleMap(heightMap, (l.x + dx) * widthInPixels, (l.y + dy) * heightInPixels);
	return terrainThresholds.findIndex((t) => h <= t);
}

/**
 * True when the lair's sprite is (mostly) on one terrain: at least 3 of the 4 points a quarter of a sprite in from its
 * corners are in the same height band as its centre. Sprite size in fractions of the world, the same on every screen
 * (fixed lairs).
 */
function lairInside(l) {
	const d = PLAYER_SIZE / GRID / 4;
	let same = 0;
	for (const dx of [-d, d]) for (const dy of [-d, d]) same += +(lairBand(l, dx, dy) == lairBand(l));
	return same > 2;
}

/** Name of lair l for the feedback message, e.g. "Jungle lair (cleared)" or "Temple of Strength (closed)" */
function lairName(l) {
	return l.home
		? "Home"
		: l.temple
			? "Temple of " + STATS[l.stat][0] + (templeOpen(l) ? "" : " (closed)")
			: LAIR_NAMES.at(lairBand(l)) + " lair" + (l.cleared ? " (cleared)" : "");
}

/**
 * Feedback for zone: what to do next there, or "" when its lairs are all found and cleared.
 * Shown when there's no other message.
 */
function lairsHint(zone) {
	const here = lairs.filter((l) => l.zone == zone && !l.temple);
	return here.some((l) => !l.found)
		? "Search for hidden lairs"
		: here.some((l) => !l.cleared)
			? "Enter and clear lairs"
			: "";
}

/**
 * Finds the lairs close to world position (x, y) and lights up the one we're on (lairLit).
 * In the zone view, it names the lair the player walks onto (or finds) in the feedback message.
 */
function lairsFind(x, y) {
	const [px, py] = islandWorldToScreen(x, y);
	/** @type {Lair | 0} */
	let over = 0;
	for (const l of lairs) {
		const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
		// Inside a temple, its spot is the altar, lower down
		const d = Math.hypot(sx - px, sy + (l == player.lair ? templeAltarDown() : 0) - py) / spriteScale() / TILE_SIZE;
		if (d < LAIR_FIND) {
			over = l;
			if (!l.found) {
				sound_appear.play();
				sparkleLair(l);
				hudSay("Found " + lairName(l).toLowerCase());
				lairOver = l; // already announced
			}
			l.found = 1;
		}
		// A temple opens when its zone is cleared. Inside it, its spot is the altar: lit only with enough gold.
		if (
			d < LAIR_NEAR &&
			(!l.temple ||
				(templeOpen(l) &&
					(player.place == PLACE_ZONE || (player.place == PLACE_TEMPLE && player.gold >= templePrice(l)))))
		)
			lairLit = l;
	}
	if (over != lairOver && (lairOver = over) && player.place == PLACE_ZONE) hudSay(lairName(over));
}

/** True if world position (x, y) is outside the zoomed in view of lair l */
function lairOutside(l, x, y) {
	return Math.max(Math.abs(x / widthInPixels - l.x), Math.abs(y / heightInPixels - l.y)) > 0.5 / LAIR_ZOOM;
}

/**
 * Random world position inside the zoomed in view of lair l, away from the screen edges.
 * left is the leftmost x, from -0.35 (the whole view) to 0.35, in screen widths from the centre.
 */
function lairSpot(l, left = -0.35) {
	return [
		(l.x + (left + Math.random() * (0.35 - left)) / LAIR_ZOOM) * widthInPixels,
		(l.y + (Math.random() - 0.5) * (0.7 / LAIR_ZOOM)) * heightInPixels,
	];
}

/** The player enters lair l (a temple or the home too) */
function lairEnter(l) {
	lairIn = player.lair = l;
	player.place = l.home ? PLACE_HOME : l.temple ? PLACE_TEMPLE : PLACE_LAIR;
	player.hp = player.maxHp = playerStat(STAT_HEALTH); // the max hp may have grown since the last lair
	islandSetCam(l.x * widthInPixels, l.y * heightInPixels, LAIR_ZOOM);
	if (l.random) lairPick(l, new RandomGenerator(Math.random() * 1e9));
	for (const [type, version] of l.monsters) engine.add(new Monster(l, MONSTERS[type], version));
}

/** The last monster of lair l died. Clearing every lair in a zone opens the next zone and its temple (in dev, leaving the zone also clears it). */
function lairClear(l) {
	l.cleared = 1;
	hudSay("Lair cleared");
	if (!zones[l.zone].cleared && lairs.every((m) => m.zone != l.zone || m.cleared)) {
		islandClearZone(l.zone); // its temple opens and the next zone shows when the player sees them
	}
}

/** Leaving a lair: its monsters and gold go away (the group spawns again next time) */
function lairLeave() {
	engine.objects = [player];
	player.lair = /** @type {any} */ (0);
}

function lairsDraw(ctx) {
	const s = spriteScale() * TILE_SIZE,
		fade = clamp(1 - Math.abs(cam.zoom - GRID)); // only in the zone view: fades out when zooming out to the map or into a lair
	for (const l of lairs)
		if (l.found) {
			const [sx, sy] = islandWorldToScreen(l.x * widthInPixels, l.y * heightInPixels);
			// Zooming into this lair: it grows in one movement for the whole zoom (grow goes 0 to 1, evenly in time).
			// The skull grows LAIR_GROW times, past the screen, and fades out in the second half.
			// A temple grows to TEMPLE_SIZE of the screen and stays as the background, with its altar on top.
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
