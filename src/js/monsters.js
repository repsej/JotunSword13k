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

// Every monster type has a start level for its normal version. The hard and extreme versions are 2 and 5 times that,
// so an extreme war pig (4 x 5) is as strong as a normal demon (20).
// Its hp and damage grow with its level, and the hard and extreme versions are a bit bigger.
const MONSTER_VERSIONS = [1, 2, 5]; // level times this for the normal, hard and extreme version
const MONSTER_VERSION_NAMES = ["", "hard ", "extreme "];
const MONSTER_HP = 30; // hp of a level 1 monster with hp multiplier 1 (the player has 100)
const MONSTER_DAMAGE = 10; // damage to the player from a level 1 monster with damage multiplier 1
const MONSTER_GROW = 0.1; // size added per version step
const MONSTER_DEAD = 0.4; // seconds a killed monster stays, shown as hit, before it goes
// Share of the time between the player's attacks a monster stands still when hit, before it walks somewhere new.
// Follows Fury, so faster attacks can't hold a monster in place.
const MONSTER_PAUSE = 0.6;
const MONSTER_SPAWN_LEFT = 0.05; // monsters spawn right of this (in screen widths from the lair centre), away from the player

// Hurt voices: each monster type gets its own, made once from its kind of animal voice (the voice column of MONSTERS),
// changed by its size with a little seeded variation: bigger monsters sound lower and longer.
// Hard and extreme versions play it MONSTER_VOICE_DOWN semitones lower per version. The dodo has the squark itself.
const MONSTER_VOICE_DOWN = 4;
// ZzFX parameters of the kinds of voice, pitched for a monster of size 1
// prettier-ignore
const MONSTER_VOICES = [
	SQUARK, // 0 squawk: beaky, like a bird
	[0.6, 0.1, 150, 0.02, 0.08, 0.1, 2, 2, -5, , , , 0.04, 0.6, 5, 0.2, , 0.8, , 0.4, 1500], // 1 growl: low, rough pulses
	[0.4, 0.1, 800, 0.02, 0.08, 0.1, 4, , , , , , , , , , , 0.7, , , 2e3], // 2 hiss: noise, like a snake or a cat
	[0.6, 0.1, 160, 0.03, 0.08, 0.12, 2, 1, -0.5, , , , , 0.2, , , , 0.8, , , 900], // 3 groan: a muffled, breathy "uh"
	[0.5, 0.1, 1100, 0.01, 0.05, 0.1, 1, 1, 80, , 200, 0.05, 0.03, , 40, , , 0.7, , 0.3], // 4 screech: high, rising, jumping
	[0.7, 0.1, 220, 0.01, 0.06, 0.1, 2, 0.5, , , , , 0.025, 0.3, 30, 0.3, , 0.6, , 0.7], // 5 croak: a short rattle, like a frog
	[0.7, 0.1, 250, 0.01, 0.12, 0.1, 0, 1, 15, , , , 0.06, , , , , 0.8, , 0.5], // 6 gurgle: wet bubbles, each rising
];
/** @type {Sound[]} by MONSTERS index */
const monsterVoices = [];

/** The hurt voice of MONSTERS row type */
function monsterVoice(type) {
	const i = MONSTERS.indexOf(type),
		size = type[1];
	if (type[0] == SPRITE_DODO) return sound_squark;
	if (!monsterVoices[i]) {
		const rng = new RandomGenerator(i * 999 + 7),
			p = MONSTER_VOICES[type[11]].slice();
		p[2] *= rng.float(0.7, 1.4) / size ** 1.2; // pitch: lower when big
		p[4] *= rng.float(0.7, 1.4) * size ** 0.5; // length: longer when big
		p[8] = (p[8] || 0) * rng.float(0.5, 1.5); // slide
		monsterVoices[i] = new Sound(p);
	}
	return monsterVoices[i];
}

// All monsters are dancing monsters: they flip from side to side.
// Some sprites are used for several monsters with other sizes, terrains, palettes and stats (e.g. the demons).
// Start levels are spread so every terrain has versions near every lair level (1, 2, 4 ... about 330):
// each terrain has a level 1 monster, and the next ones at most about 4 times stronger.
/** @typedef {[number, number, number, number, number, number, number, number, number, number, string, number]} MonsterType a row of MONSTERS */
/** @type {MonsterType[]} */
// prettier-ignore
const MONSTERS = [
	// tile (TILESET number), size, start level, hp ×, damage ×, speed, terrains, palettes (PALETTES index): normal, hard, extreme, name, voice (MONSTER_VOICES index)
	//t, s, lvl,  hpx, damx, sp,  terrains,                        pn, ph, pe, 
	[21, 0.8, 1,  0.5, 0.5, 0.3,  T_WATER,                         2, 11, 10, "fish", 5],
	[4,  1,   1,  1,   1,   0.15, T_GRASS | T_JUNGLE,              0, 1, 10, "orc", 1],
	[8,  1,   1,  0.8, 1.2, 0.2,  T_MOUNTAIN | T_SNOW,             9, 4, 10, "skeleton", 5],
	[11, 0.8, 1,  0.8, 0.8, 0.2,  T_WATER,                         1, 12, 10, "crab", 2],
	[12, 0.8, 1,  1.2, 0.6, 0.1,  T_GRASS | T_JUNGLE,              0, 3, 10, "slime", 6],
	[23, 1.3, 2,  1.5,   2, 0.15, T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW,  3, 4, 10, "dodo", 0],
	[13, 0.8, 2,  0.5, 1,   0.35, T_MOUNTAIN | T_SNOW,             5, 3, 10, "bat", 4],
	[14, 0.9, 2,  0.7, 1.2, 0.3,  T_JUNGLE,                        3, 1, 10, "spider", 2],
	[20, 1,   3,  0.7, 0.8, 0.3,  T_WATER,                        11, 0, 10, "eel", 2],
	[19, 1,   4,  0.8, 0.8, 0.25, T_GRASS | T_JUNGLE,              7, 1, 10, "war pig", 4],
	[10, 0.8, 4,  0.6, 1.2, 0.25, T_MOUNTAIN | T_SNOW,             1, 3, 10, "imp", 4],
	[7,  1.3, 6,  2,   1.5,  0.1, T_GRASS | T_JUNGLE,              7, 1, 10, "bear", 1],
	[6,  1.2, 6,  1.5, 1,   0.12, T_WATER,                         3, 1, 10, "octopus", 6],
	[7,  1.3, 8,  2,   1.5, 0.15, T_SNOW,                          8, 2, 10, "ice bear", 1],
	[15, 1.4, 8,  1.5, 2,   0.3,  T_WATER,                         2, 5, 10, "shark", 3],
	[16, 1.1, 8,  1.2, 1.5, 0.35, T_MOUNTAIN | T_SNOW,             5, 7, 10, "wolf", 1],
	[9,  1.6, 10, 3,   1,   0.08, T_JUNGLE,                        0, 7, 10, "treant", 3],
	[5,  1.4, 12, 2.5, 1.5, 0.1,  T_MOUNTAIN | T_SNOW,             5, 7, 10, "troll", 1],
	[5,  1.5, 12, 2.5, 1.5, 0.1,  T_GRASS,                         0, 1, 10, "ogre", 1],
	[20, 1.8, 12, 2,   1.5, 0.2,  T_WATER,                        11, 2, 10, "sea serpent", 2],
	[10, 1,   16, 1,   2.5, 0.18, T_GRASS | T_MOUNTAIN | T_SNOW,   3, 1, 10, "warlock", 3],
	[5,  1.8, 20, 3,   2,   0.08, T_SNOW,                          8, 2, 10, "frost giant", 1],
	[22, 2,   20, 3,   2,   0.12, T_WATER,                        11, 2, 10, "water demon", 5],
	[22, 2,   20, 3,   2,   0.12, T_JUNGLE,                        0, 7, 10, "wood demon", 4],
	[22, 2,   22, 3,   2,   0.12, T_GRASS,                         4, 1, 10, "golden demon", 5],
	[22, 2,   25, 3,   2.5, 0.12, T_MOUNTAIN,                      1, 4, 10, "fire demon", 2],
	[8,  1.4, 45, 1.5, 3,   0.2,  T_GRASS | T_MOUNTAIN | T_SNOW,   3, 1, 10, "lich", 3],
	[6,  2.2, 50, 4,   2,   0.1,  T_WATER,                         3, 2, 10, "kraken", 6],
	[9,  2.2, 50, 4,   1.5, 0.06, T_JUNGLE,                        7, 0, 10, "elder treant", 3],
	[5,  2.2, 60, 4,   2.5, 0.08, T_MOUNTAIN | T_SNOW,             5, 8, 10, "titan", 1],
	[22, 2.4, 70, 4,   3,   0.12, T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW, 1, 3, 10, "elder demon", 4],
];

// ---------- monster ----------

class Monster extends Creature {
	/**
	 * @param {Lair} lair the lair it lives in: it wanders inside the lair's view
	 * @param {MonsterType} type a row of MONSTERS
	 * @param {number} version 0 normal, 1 hard, 2 extreme
	 */
	constructor(lair, type, version) {
		const [tile, size, base, hp, damage, speed, terrains, normal, hard, extreme, name] = type;
		const level = base * MONSTER_VERSIONS[version];
		super(
			...lairSpot(lair, MONSTER_SPAWN_LEFT),
			tile,
			[normal, hard, extreme][version],
			size * (1 + version * MONSTER_GROW),
			MONSTER_HP * hp * level
		);
		this.level = level;
		this.name = MONSTER_VERSION_NAMES[version] + name;
		this.damage = MONSTER_DAMAGE * damage * level;
		this.swing = 0; // the player's last swing that hit it
		this.pause = 0; // seconds left standing still after a hit
		this.lair = lair;
		this.speed = speed;
		this.phase = Math.random() * 2; // so the dancers don't all flip at the same time
		this.voice = monsterVoice(type);
		this.pitch = -MONSTER_VOICE_DOWN * version;
	}

	update(dt) {
		super.update(dt);
		if (!monstersShown()) return; // wait while the camera zooms in

		// Dead: blinks until the hit blink ends, then goes away and maybe drops gold.
		// The last one drops several sacks (so kill the strongest last) and clears the lair.
		if (!this.hp) {
			if (this.flash <= 0) {
				engine.objects = engine.objects.filter((o) => o != this);
				const last = !engine.objects.some((o) => o instanceof Monster);
				// Sacks to drop: the last one drops several, the others maybe one. Luck raises both.
				const luck = playerStat(STAT_LUCK);
				const sacks = last
					? Math.floor((GOLD_LAST + Math.random() * (GOLD_LAST_MORE + 1)) * luck)
					: +(Math.random() < GOLD_CHANCE * luck);
				for (let i = 0; i < sacks; i++) engine.add(new Gold(this));

				if (last) lairClear(this.lair);
			}
			return;
		}

		// Hit by the sword, once per swing
		if (
			player.attackTime > 0 &&
			player.swing != this.swing &&
			SWORD_HITS.some(
				(p) =>
					player.distance(this, (SWORD_HAND[0] + p * playerStat(STAT_REACH)) / TILE_SIZE) <
					this.size * CREATURE_RADIUS + SWORD_RADIUS * playerStat(STAT_REACH)
			)
		) {
			const damage = playerStat(STAT_STRENGTH);
			this.swing = player.swing;
			this.hit(damage, this.hp > damage ? CREATURE_FLASH : MONSTER_DEAD);
			if (!this.hp) {
				burstDeath(this);
				sound_explode.play();
			}
			hudSay("Hit " + this.name + " (level " + this.level + ")");
			engine.add(new FloatText(this, damage, this.pal));
			burstHit(this, damage);
			this.pause = MONSTER_PAUSE / playerStat(STAT_HASTE);
			this.target = 0; // walk somewhere new after the pause

			this.voice.playNotePure(this.pitch, 0, 1, audioContext.currentTime + OUCH_DELAY);
			sound_monster_hit.play();
		}

		// Touching the player hurts it, then it's safe for a moment
		if (player.flash <= 0 && this.touches(player)) {
			player.hit(this.damage, PLAYER_SAFE);
			engine.add(new FloatText(player, Math.round(this.damage), player.pal));
			burstHit(player, this.damage);
			sound_player_hurt.playNotePure(0, 0, 1, audioContext.currentTime + OUCH_DELAY);
		}

		// Wander: walk to a random spot in the lair, then pick a new one
		this.pause -= dt;
		if (this.pause > 0) return;
		if (!this.target) this.target = lairSpot(this.lair);
		const [dx, dy] = this.stepToTarget(creatureStep(this.speed, dt));
		this.x += dx;
		this.y += dy;

		// All monster are dancing ie. flipping
		this.dir = ((engine.last * (1 + this.speed * 2)) / 500 + this.phase) % 2 < 1 ? 1 : -1;
	}

	draw(ctx) {
		if (monstersShown()) super.draw(ctx);
	}
}

/** Monsters show (and act) once the camera has (almost) zoomed into the lair, not around the growing skull */
function monstersShown() {
	return cam.zoom > LAIR_ZOOM * 0.9;
}

/** True while a monster in the lair is still alive (dying ones don't count) */
function monstersAlive() {
	return engine.objects.some((o) => o instanceof Monster && o.hp);
}
