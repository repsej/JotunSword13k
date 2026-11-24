/** @format */

// ---------- monster data ----------

// Terrains a monster lives in (bits), matching the island's height bands. Beach counts as grass, forest as jungle.
const T_WATER = 1;
const T_GRASS = 2;
const T_JUNGLE = 4;
const T_MOUNTAIN = 8;
const T_SNOW = 16;
// Terrain bit of each band in terrainThresholds: deep and shallow water, beach and grass, forest, mountain, snow
const TERRAIN_BITS = [T_WATER, T_WATER, T_GRASS, T_GRASS, T_JUNGLE, T_MOUNTAIN, T_SNOW];

// Palettes for the monster table: [light, mid, dark]
const MONSTER_PALETTES = [
	PAL_GREEN, // 0
	PAL_RED, // 1
	PAL_BLUE, // 2
	PAL_PURPLE, // 3
	PAL_YELLOW, // 4
	PAL_GREY, // 5
	PAL_FIRE, // 6
	["#e0c090", "#8a5a30", "#3a2410"], // 7 brown
	["#ffffff", "#a0d0f0", "#4070a0"], // 8 ice
	["#f0f0e0", "#b0b0a0", "#505048"], // 9 bone
	["#a0a0a0", "#404048", "#101018"], // 10 shadow
	["#a0f0e0", "#30a090", "#105048"], // 11 sea
];

// A monster's level is its base level times 1, 2 or 4 for the normal, hard and extreme version.
// Its hp and damage grow with its level, and the hard and extreme versions are a bit bigger.
const MONSTER_HP = 30; // hp of a level 1 monster with hp multiplier 1 (the player has 100)
const MONSTER_DAMAGE = 10; // damage to the player from a level 1 monster with damage multiplier 1
const MONSTER_GROW = 0.1; // size added per version step
const MONSTER_PAUSE = 0.4; // seconds a monster stands still when hit, before it walks somewhere new
const MONSTER_SPAWN_LEFT = 0.05; // monsters spawn right of this (in screen widths from the lair centre), away from the player

// Tiles 17-33 (second row) are dancing monsters: they flip once a second.
// Tiles 34 and up (third row) are directional: they face the way they walk.
// Some monsters appear several times with other terrains, palettes and stats (e.g. water and wood dragon).
// Base levels are on the lair scale, which doubles per zone (1, 2, 4 ... 256). Every terrain has a level 1 monster,
// and a monster every 8 levels or so, so a lair always finds monsters close to its level. Keep the rows sorted by level.
// prettier-ignore
const MONSTERS = [
	// tile, size, base level, hp ×, damage ×, speed, terrains, palettes: normal, hard, extreme, name (in the combat log)
	[17, 1,   1,   1,   1,   0.15, T_GRASS | T_JUNGLE,              0, 1, 10, "orc"],
	[36, 1,   1,   0.8, 0.8, 0.25, T_GRASS | T_JUNGLE,              7, 1, 10, "war pig"],
	[21, 1,   1,   0.8, 1.2, 0.2,  T_GRASS | T_MOUNTAIN | T_SNOW,   9, 4, 10, "skeleton"],
	[37, 1,   1,   0.7, 0.8, 0.3,  T_WATER,                        11, 0, 10, "eel"],
	[38, 0.8, 1,   0.5, 0.5, 0.3,  T_WATER,                         2, 11, 10, "fish"],
	[19, 1.2, 4,   1.5, 1,   0.12, T_WATER,                         3, 1, 10, "octopus"],
	[20, 1.3, 4,   2,   1.5, 0.15, T_GRASS | T_JUNGLE,              7, 1, 10, "bear"],
	[20, 1.3, 8,   2,   1.5, 0.15, T_SNOW,                          8, 2, 10, "ice bear"],
	[18, 1.4, 16,  2.5, 1.5, 0.1,  T_GRASS | T_MOUNTAIN | T_SNOW,   5, 7, 10, "troll"],
	[22, 1.6, 16,  3,   1,   0.08, T_JUNGLE,                        0, 7, 10, "treeant"],
	[23, 1,   32,  1,   2.5, 0.18, T_GRASS | T_MOUNTAIN | T_SNOW,   3, 1, 10, "warlock"],
	[39, 2,   32,  5,   3,   0.12, T_WATER,                        11, 2, 10, "water dragon"],
	[39, 2,   64,  5,   3,   0.12, T_JUNGLE,                        0, 7, 10, "wood dragon"],
	[39, 2,   128, 5,   3,   0.12, T_GRASS | T_MOUNTAIN | T_SNOW,   6, 1, 10, "fire dragon"],
];

// ---------- monster ----------

class Monster extends Creature {
	/**
	 * @param {(typeof lairs)[number]} lair the lair it lives in: it wanders inside the lair's view
	 * @param {number[]} type a row of MONSTERS
	 * @param {number} version 0 normal, 1 hard, 2 extreme
	 */
	constructor(lair, type, version) {
		const [tile, size, base, hp, damage, speed, terrains, normal, hard, extreme, name] = type;
		const level = base * 2 ** version;
		super(
			...lairSpot(lair, MONSTER_SPAWN_LEFT),
			tile,
			MONSTER_PALETTES[[normal, hard, extreme][version]],
			size * (1 + version * MONSTER_GROW),
			MONSTER_HP * hp * level
		);
		this.level = level;
		this.name = name;
		this.damage = MONSTER_DAMAGE * damage * level;
		this.swing = 0; // the player's last swing that hit it
		this.pause = 0; // seconds left standing still after a hit
		this.lair = lair;
		this.speed = speed;
		this.dancing = tile < 34;
		this.phase = Math.random() * 2; // so the dancers don't all flip at the same time
	}

	update(dt) {
		super.update(dt);
		if (!monstersShown()) return; // wait while the camera zooms in

		// Dead: blinks until the hit blink ends, then goes away. The last one clears the lair.
		if (!this.hp) {
			if (this.flash <= 0) {
				engine.objects = engine.objects.filter((o) => o != this);
				hudSay("You killed " + this.name);
				if (Math.random() < GOLD_CHANCE) engine.add(new Gold(this));
				if (!engine.objects.some((o) => o instanceof Monster)) lairClear(this.lair);
			}
			return;
		}

		// Hit by the sword, once per swing
		if (
			player.attackTime > 0 &&
			player.swing != this.swing &&
			player.distance(this, SWORD_REACH * player.swordSize) < this.size * CREATURE_RADIUS + SWORD_RADIUS * player.swordSize
		) {
			this.swing = player.swing;
			this.hit(SWORD_DAMAGE);
			hudSay("You hit " + this.name + " for " + SWORD_DAMAGE + " damage");
			this.pause = MONSTER_PAUSE;
			this.target = 0; // walk somewhere new after the pause
			sound_splat.play();
		}

		// Touching the player hurts it, then it's safe for a moment
		if (player.flash <= 0 && this.touches(player)) {
			player.hit(this.damage, PLAYER_SAFE);
			hudSay("You take " + Math.round(this.damage) + " damage from " + this.name);
			sound_squark.play();
		}

		// Wander: walk to a random spot in the lair, then pick a new one
		this.pause -= dt;
		if (this.pause > 0) return;
		if (!this.target) this.target = lairSpot(this.lair);
		const [dx, dy] = this.stepToTarget(creatureStep(this.speed, dt));
		this.x += dx;
		this.y += dy;

		// Dancing monsters flip once a second, directional ones face the way they walk
		if (this.dancing) this.dir = (engine.last / 1000 + this.phase) % 2 < 1 ? 1 : -1;
		else if (dx) this.dir = Math.sign(dx);
	}

	draw(ctx) {
		if (monstersShown()) super.draw(ctx);
	}
}

/** Monsters show (and act) once the camera has (almost) zoomed into the lair, not around the growing skull */
function monstersShown() {
	return cam.zoom > LAIR_ZOOM * 0.9;
}
