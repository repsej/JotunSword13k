/** @format */

// ---------- monster data ----------

// Beach counts as grass, forest as jungle
const T_WATER = 1;
const T_GRASS = 2;
const T_JUNGLE = 4;
const T_MOUNTAIN = 8;
const T_SNOW = 16;

// By terrainThresholds band
const TERRAIN_BITS = [T_WATER, T_WATER, T_GRASS, T_GRASS, T_JUNGLE, T_MOUNTAIN, T_SNOW];

// Level multipliers of normal, hard and extreme. An extreme war pig (4 x 5) is as strong as a normal demon (20).
const MONSTER_VERSIONS = [1, 2, 5, 12];
const MONSTER_VERSION_NAMES = ["", "hard ", "extreme ", "legendary "];
// Highest level, times the start level: each version reaches up to the next, legendaries to twice their own
const MONSTER_TOP = 24;
const MONSTER_HP = 30; // at level 1
const MONSTER_DAMAGE = 10;
const MONSTER_GROW = 0.09; // size grows with (level / start level) ** this
const MONSTER_DEAD = 0.4; // seconds
// Share of the time between attacks a hit monster stands still, so faster attacks can't hold it in place
const MONSTER_PAUSE = 0.6;
const MONSTER_SPAWN_LEFT = 0.05; // screen widths from the lair centre, away from the player

// Hurt voices: bigger monsters sound lower and longer, harder versions lower
const MONSTER_VOICE_DOWN = 2; // semitones per version
// imp, eel, demons, dodo, mists. Also all legendaries.
const MISSILE_TILES = [10, 20, 22, 23, 27];
const MISSILE_EVERY = 2; // seconds, plus up to MISSILE_EVERY_MORE
const MISSILE_EVERY_MORE = 3;
const MISSILE_RATE_MAX = 3; // times more often, growing with the damage like the speed
const MISSILE_STOP = 0.5; // seconds the monster stands still after shooting
const MISSILE_SIZE = 0.3; // the first ones
const MISSILE_SIZE_MAX = 1;
const MISSILE_DAMAGE_FIRST = 2.5; // about the first ones' damage

// Screen sides per second, growing with the damage like the size: early on the player is close to the monsters
const MISSILE_SPEED = 0.4;
const MISSILE_SPEED_MAX = 1.5;
const MISSILE_WAIT = 0.3; // seconds before it flies, as a warning

// For size 1
// prettier-ignore
const MONSTER_VOICES = [
	SQUARK, // 0 squawk
	[0.6, 0.1, 150, 0.02, 0.08, 0.1, 2, 2, -5, , , , 0.04, 0.6, 5, 0.2, , 0.8, , 0.4, 1500], // 1 growl
	[0.4, 0.1, 800, 0.02, 0.08, 0.1, 4, , , , , , , , , , , 0.7, , , 2e3], // 2 hiss
	[0.6, 0.1, 160, 0.03, 0.08, 0.12, 2, 1, -0.5, , , , , 0.2, , , , 0.8, , , 900], // 3 groan
	[0.5, 0.1, 1100, 0.01, 0.05, 0.1, 1, 1, 80, , 200, 0.05, 0.03, , 40, , , 0.7, , 0.3], // 4 screech
	[0.7, 0.1, 220, 0.01, 0.06, 0.1, 2, 0.5, , , , , 0.025, 0.3, 30, 0.3, , 0.6, , 0.7], // 5 croak
	[0.7, 0.1, 250, 0.01, 0.12, 0.1, 0, 1, 15, , , , 0.06, , , , , 0.8, , 0.5], // 6 gurgle
];
/** @type {Sound[]} */
const monsterVoices = [];

function monsterVoice(type) {
	const i = MONSTERS.indexOf(type),
		size = type[1];
	if (type[0] == SPRITE_DODO) return sound_squark;
	if (!monsterVoices[i]) {
		const rng = new RandomGenerator(type[0] * 999 + 7),
			p = MONSTER_VOICES[type[11]].slice();
		p[2] *= rng.float(0.7, 1.4) / size ** 1.2; // pitch
		p[4] *= rng.float(0.7, 1.4) * size ** 0.5; // length
		p[8] = (p[8] || 0) * rng.float(0.5, 1.5); // slide
		monsterVoices[i] = new Sound(p);
	}
	return monsterVoices[i];
}

// Start levels are spread so every terrain has versions near every lair level: a level 1 monster, and the next ones at
// most about 4 times stronger
/** @typedef {[number, number, number, number, number, number, number, number, number, number, string, number]} MonsterType */
/** @type {MonsterType[]} */
// prettier-ignore
const MONSTERS = [
	// tile, size, start level, hp ×, damage ×, speed, terrains, palettes: normal, hard, extreme, name, voice
	//t, s, lvl,  hpx, damx, sp,  terrains,                        pn, ph, pe, 
	[21, 0.8, 1,  1,   1,   0.3,  T_WATER,                         2, 11, 10, "fish", 5],
	[4,  1,   1,  1,   1,   0.15, T_GRASS | T_JUNGLE,              0, 1, 10, "orc", 1],
	[8,  1,   1,  0.8, 1.2, 0.2,  T_MOUNTAIN | T_SNOW,             9, 7, 10, "skeleton", 5],
	[11, 0.8, 1,  1,   1,   0.2,  T_WATER,                         1, 6, 10, "crab", 2],
	[12, 0.8, 1,  1.4, 0.7, 0.1,  T_GRASS | T_JUNGLE,             19, 11, 10, "slime", 6],
	[23, 1.3, 2,  0.7, 1.4, 0.1,  T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW,  3, 6, 10, "dodo", 0],
	[13, 0.8, 2,  0.7, 1.4, 0.5,  T_JUNGLE | T_MOUNTAIN | T_SNOW,   5, 2, 10, "bat", 4],
	[14, 0.9, 2,  0.8, 1.3, 0.3,  T_JUNGLE,                         9, 19, 10, "spider", 2],
	[20, 1,   3,  0.9, 1.1, 0.2,  T_WATER,                        19, 0, 10, "eel", 2],
	[19, 1,   4,  1,   1,   0.25, T_GRASS | T_JUNGLE,             18, 1, 10, "war pig", 4],
	[10, 0.8, 4,  0.7, 1.4, 0.3,  T_MOUNTAIN | T_SNOW,             1, 18, 10, "imp", 4],
	[7,  1.3, 5,  1.2, 0.9, 0.1, T_GRASS | T_JUNGLE,               7, 6, 10, "bear", 1],
	[6,  1.2, 6,  1.2, 0.8, 0.12, T_WATER,                         3, 1, 10, "octopus", 6],
	[16, 1.1, 7,  0.9, 1.1, 0.35, T_MOUNTAIN | T_SNOW,             5, 7, 10, "wolf", 1],
	[15, 1.4, 8,  0.9, 1.2, 0.3,  T_WATER,                         2, 5, 10, "shark", 3],
	[7,  1.3, 9,  1.2, 0.9, 0.15, T_SNOW,                           8, 5, 10, "ice bear", 1],
	[13, 1.3, 9,  0.6, 1.6, 0.35, T_JUNGLE | T_MOUNTAIN | T_SNOW,   3, 1, 10, "vampire bat", 4],
	[9,  1.6, 10, 1.7, 0.6, 0.08, T_JUNGLE,                        0, 7, 10, "treant", 3],
	[5,  1.4, 11, 1.3, 0.8, 0.1,  T_MOUNTAIN | T_SNOW,              0, 9, 10, "troll", 1],
	[5,  1.5, 12, 1.3, 0.8, 0.1,  T_GRASS,                         0, 1, 10, "ogre", 1],
	[20, 1.8, 13, 0.9, 1.1, 0.25, T_WATER,                         0, 7, 10, "sea serpent", 2],
	[27, 1.2, 14, 0.9, 1.1, 0.1,  T_JUNGLE,                        8, 5, 10, "mist", 2],
	[10, 1,   16, 0.5, 1.9, 0.3,  T_GRASS | T_MOUNTAIN | T_SNOW,  11, 18, 10, "warlock", 3],
	[5,  1.8, 17, 1.2, 0.8, 0.08, T_SNOW,                          19, 8, 10, "frost giant", 1],
	[22, 2,   18, 1,   1,   0.12, T_WATER,                        11, 1, 10, "water demon", 5],
	[22, 2,   20, 1,   1,   0.12, T_JUNGLE,                        11, 0, 10, "wood demon", 4],
	[22, 2,   22, 1,   1,   0.12, T_GRASS,                          9, 6, 10, "golden demon", 5],
	[22, 2,   25, 0.9, 1.1, 0.15, T_MOUNTAIN,                       6, 1, 10, "fire demon", 2],
	[27, 1.8, 36, 0.9, 1.2, 0.15, T_WATER | T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW,  2, 19, 10, "storm cloud", 3],
	[8,  1.4, 45, 0.7, 1.4, 0.2,  T_GRASS | T_MOUNTAIN | T_SNOW,   3, 18, 10, "lich", 3],
	[6,  2.2, 50, 1.4, 0.7, 0.1,  T_WATER,                          3, 2, 10, "kraken", 6],
	[9,  2.2, 55, 1.6, 0.6, 0.06, T_JUNGLE,                        7, 0, 10, "elder treant", 3],
	[5,  2.2, 60, 1.3, 0.8, 0.08, T_MOUNTAIN | T_SNOW,              5, 8, 10, "titan", 1],
	[22, 2.4, 70, 0.9, 1.1, 0.2,  T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW,  9, 3, 10, "elder demon", 4],
	[22, 2.6, 150, 1.2, 0.9, 0.12, T_WATER | T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW,  8, 19, 10, "jotun", 1],
];

// ---------- monster ----------

class Monster extends Creature {
	/**
	 * @param {Lair} lair
	 * @param {MonsterType} type
	 * @param {number} version 0 normal, 1 hard, 2 extreme, 3 legendary
	 * @param {number} level
	 */
	constructor(lair, type, version, level) {
		const [tile, size, , hp, damage, speed, terrains, , , , name] = type;
		super(
			...lairSpot(lair, MONSTER_SPAWN_LEFT),
			tile,
			monsterPal(type, version),
			size * (level / type[2]) ** MONSTER_GROW,
			MONSTER_HP * hp * level
		);
		this.level = level;
		this.name = MONSTER_VERSION_NAMES[version] + name;
		this.damage = MONSTER_DAMAGE * damage * level;
		this.swing = 0; // the player's last swing that hit it
		this.pause = 0;
		this.lair = lair;
		this.speed = speed;
		this.phase = Math.random() * 2; // so they don't all flip at the same time
		this.voice = monsterVoice(type);
		this.pitch = -MONSTER_VOICE_DOWN * version;
		this.legendary = version > 2;
		this.shoot = monsterShoots(type, version) && this.nextShot();
	}

	nextShot() {
		return (
			(MISSILE_EVERY + Math.random() * MISSILE_EVERY_MORE) /
			creatureGrow(1, MISSILE_RATE_MAX, MISSILE_DAMAGE_FIRST, this.damage / 5)
		);
	}

	update(dt) {
		super.update(dt);
		if (this.legendary) this.pal = engine.last % 500 < 250 ? PAL_GOLD : PAL_GOLD_BRIGHT;
		if (!camZoomedToLair()) return;

		// The last one drops several sacks, so kill the strongest last
		if (!this.hp) {
			if (this.flash <= 0) {
				engine.objects = engine.objects.filter((o) => o != this);
				const last = !engine.objects.some((o) => o instanceof Monster);
				for (let i = monsterSacks(last); i--;) engine.add(new Gold(this, i));

				if (last) lairClear(this.lair);
			}
			return;
		}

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
			// Each monster hit by this swing replaces the message with chance 1 / hits, so a random one is named
			if (Math.random() * ++player.hits < 1) hudSay("Hit " + this.name + " (level " + this.level + ")");
			engine.add(new FloatText(this, damage, this.pal));
			burstHit(this, damage);
			this.pause = MONSTER_PAUSE / playerStat(STAT_HASTE);
			this.target = 0;

			this.voice.playNotePure(this.pitch, 0, 1, audioContext.currentTime + OUCH_DELAY);
			sound_monster_hit.play();
		}

		monsterHurtsPlayer(this);

		if (this.shoot && (this.shoot -= dt) <= 0) {
			engine.add(new Missile(this));
			this.shoot = this.nextShot();
			this.pause = MISSILE_STOP;
			this.target = 0;
		}

		this.pause -= dt;
		if (this.pause > 0) return;
		if (!this.target) this.target = lairSpot(this.lair);
		const [dx, dy] = this.stepToTarget(creatureStep(this.speed, dt));
		this.x += dx;
		this.y += dy;

		// Dancing: most flip left and right, bats flap upside down, mists pulse
		const t = (engine.last * (1 + this.speed * 2)) / 500 + this.phase,
			flip = t % 2 < 1 ? 1 : -1;
		if (this.tile == SPRITE_BAT) this.flipY = flip;
		else if (this.tile == SPRITE_MISSILE) this.grow = 1 + flip / 10;
		else this.dir = flip;
	}

	draw(ctx) {
		if (camZoomedToLair()) super.draw(ctx);
	}
}

/** Flies straight at where the player was */
class Missile extends Creature {
	/** @param {Monster} m */
	constructor(m) {
		super(m.x, m.y, SPRITE_MISSILE, PAL_RED);
		this.damage = m.damage / 5;
		this.size = creatureGrow(MISSILE_SIZE, MISSILE_SIZE_MAX, MISSILE_DAMAGE_FIRST, this.damage);
		this.speed = creatureGrow(MISSILE_SPEED, MISSILE_SPEED_MAX, MISSILE_DAMAGE_FIRST, this.damage);
		this.lair = m.lair;
		const dx = player.x - m.x,
			dy = player.y - m.y,
			d = Math.hypot(dx, dy);
		this.vx = dx / d;
		this.vy = dy / d;
		this.wait = MISSILE_WAIT;
		sound_explode.playNotePure(12, 0, 0.3);
	}

	update(dt) {
		this.pal = engine.last % 100 < 50 ? PAL_YELLOW : PAL_FIRE;
		if ((this.wait -= dt) > 0) return;
		const step = creatureStep(this.speed, dt);
		this.x += this.vx * step;
		this.y += this.vy * step;
		const hit = monsterHurtsPlayer(this);
		if (hit) sound_explode.play();
		if (hit || lairOutside(this.lair, this.x, this.y)) engine.objects = engine.objects.filter((o) => o != this);
	}

	barShown() {
		return 0;
	}
}

/** @param {Monster | Missile} c */
function monsterHurtsPlayer(c) {
	if (player.flash <= 0 && c.touches(player)) {
		player.hit(c.damage, PLAYER_SAFE);
		engine.add(new FloatText(player, Math.round(c.damage), player.pal));
		burstHit(player, c.damage);
		sound_player_hurt.playNotePure(0, 0, 1, audioContext.currentTime + OUCH_DELAY);
		return 1;
	}
}

/** Only legendaries are gold */
/** @returns {number} */
function monsterShoots(type, version) {
	return +(version > 2 || MISSILE_TILES.includes(type[0]));
}

function monsterPal(type, version) {
	return version > 2 ? PAL_GOLD : type[7 + version];
}

function monsterSacks(last) {
	const luck = playerStat(STAT_LUCK);
	return last
		? Math.floor(GOLD_LAST + Math.random() * (GOLD_LAST_MORE + 1 + luck))
		: +(Math.random() < 1 - (1 - GOLD_CHANCE) ** luck);
}

function camZoomedToLair() {
	return cam.zoom > LAIR_ZOOM * 0.9;
}

/** Dying ones don't count */
function monstersAlive() {
	return engine.objects.some((o) => o instanceof Monster && o.hp);
}
