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

// Level multipliers of normal, hard and elite. An elite war pig (4 x 5) is as strong as a normal demon (20).
const MONSTER_VERSIONS = [1, 2, 5, 12];
const MONSTER_VERSION_NAMES = ["", "hard ", "elite ", "legendary "];
// Highest level, times the start level: each version reaches up to the next, legendaries to twice their own
const MONSTER_TOP = 24;
const MONSTER_HP = 30; // at level 1
const MONSTER_DAMAGE = 10;
const MONSTER_GROW = 0.09; // size grows with (level / start level) ** this
const MONSTER_VERSION_GROW = 0.1; // and jumps this much for hard, twice for elite and legendary
const MONSTER_DEAD = 0.35; // seconds
const MONSTER_DEAD_GROW = 0.3; // a killed monster inflates by this much of its size, faster towards the burst

// Share of the time between attacks a hit monster stands still, so faster attacks can't hold it in place
const MONSTER_PAUSE = 0.6;
const MONSTER_DANCE_STEP = 0.5; // seconds at speed 0, faster for faster monsters. A hit takes a step too.
const MONSTER_SPAWN_LEFT = 0.05; // screen widths from the lair centre, away from the player

// Hurt voices: bigger monsters sound lower and longer, harder versions lower
const MONSTER_VOICE_DOWN = 2; // semitones per version

const OUCH_DELAY = 0.12; // seconds: the ouch is the response to the damage

// For size 1
// prettier-ignore
const MONSTER_VOICES = [
	[1, 0.2, 600, 0.05, 0.12, 0.12, 2, 0.5, 50, , 10, 0.12, 0.02, , 20, 0.12, , , , 0.5, 5e3], // 0 squawk
	[.7,.1,50,.02,.2,.2,2,1.3,,,,,,2,,,.03,1,.02,,-200], // 1 orc, bear, wolf, ice bear, troll, ogre, ice giant, titan, jotun
	[0.4, 0.1, 800, 0.02, 0.08, 0.1, 3, , , , , , , , , , , 0.7, , , 2e3], // 2 hiss, check
	[0.6, 0.1, 160, 0.03, 0.08, 0.1, 2, 1, -0.5, , , , , 0.2, , , , 0.8, , , 900], // 3 groan, check
    [2,.01,2700,.05,,.05,2,1.7,,,,,,,,.05,.05,.6,.05,.2,-1500], // 4 bat, war pig, imp, giant bat, wood demon, elder demon
	[.7,.1,220,.01,.05,,3,.5,,-0.1,,,.03,.4,30,.3,,.6,.01,.7], // 5 croak
	[0.7, 0.1, 250, 0.01, 0.12, 0.1, 0, 1, 15, , , , 0.06, , , , , 0.8, , 0.5], // 6 gurgle
];

/** @type {Sound[]} */
const monsterVoices = [];

function monsterVoice(kind) {
	const monster = MONSTERS[kind],
		size = monster[MONSTER_COL_SIZE];
	if (!monsterVoices[kind]) {
		const rng = new RandomGenerator(monster[MONSTER_COL_TILE] * 999 + 7),
			p = MONSTER_VOICES[monster[MONSTER_COL_VOICE]].slice();
		p[2] *= rng.float(0.7, 1.4) / size ** 1.2; // pitch
		p[4] = (p[4] || 0) * rng.float(0.7, 1.4) * size ** 0.5; // length
		p[8] = (p[8] || 0) * rng.float(0.5, 1.5); // slide
		monsterVoices[kind] = new Sound(p);
	}
	return monsterVoices[kind];
}

// Start levels are spread so every terrain has versions near every lair level: a level 1 monster, and the next ones at
// most about 4 times stronger
const MONSTER_COL_TILE = 0;
const MONSTER_COL_SIZE = 1;
const MONSTER_COL_LEVEL = 2; // start level
const MONSTER_COL_HP = 3; // times MONSTER_HP, and damage is divided by it
const MONSTER_COL_SPEED = 4;
const MONSTER_COL_TERRAINS = 5;
const MONSTER_COL_PAL = 6; // darkened for harder versions
const MONSTER_COL_NAME = 7;
const MONSTER_COL_VOICE = 8; // in MONSTER_VOICES

/** @type {[number, number, number, number, number, number, number, string, number][]} */
// prettier-ignore
const MONSTERS = [
	//t, s, lvl,  hpx, sp,  terrains,                        pal, name, voice
	[21, 0.8, 1,  1,   0.25, T_WATER,                          2, "fish", 5],
	[4,  1,   1,  1,   0.15, T_GRASS | T_JUNGLE,               0, "orc", 1],
	[8,  1,   1,  0.8, 0.2,  T_MOUNTAIN | T_SNOW,              9, "skeleton", 5],
	[11, 0.8, 1,  1,   0.2,  T_WATER,                          1, "crab", 2],
	[12, 0.8, 1,  1.4, 0.1,  T_GRASS | T_JUNGLE,              15, "slime", 6],
	[23, 1.3, 2,  0.7, 0.1,  T_GRASS | T_JUNGLE | T_MOUNTAIN,  3, "dodo", 0],
	[13, 0.8, 2,  0.7, 0.42, T_JUNGLE | T_MOUNTAIN | T_SNOW,   5, "bat", 4],
	[14, 0.9, 2,  0.8, 0.26, T_JUNGLE,                         9, "spider", 2],
	[20, 1,   3,  0.9, 0.2,  T_WATER,                         15, "eel", 2],
	[19, 1,   4,  1,   0.25, T_GRASS | T_JUNGLE,              14, "war pig", 4],
	[10, 0.8, 4,  0.7, 0.3,  T_MOUNTAIN | T_SNOW,              1, "imp", 4],
	[7,  1.3, 5,  1.2, 0.1,  T_GRASS | T_JUNGLE,               7, "bear", 1],
	[6,  1.2, 6,  1.2, 0.12, T_WATER,                          3, "octopus", 6],
	[16, 1.1, 7,  0.9, 0.35, T_MOUNTAIN | T_SNOW,              5, "wolf", 1],
	[15, 1.4, 8,  0.9, 0.3,  T_WATER,                          2, "shark", 3],
	[7,  1.3, 9,  1.2, 0.15, T_SNOW,                           8, "ice bear", 1],
	[13, 1.3, 9,  0.6, 0.35, T_JUNGLE | T_MOUNTAIN | T_SNOW,   3, "giant bat", 4],
	[9,  1.6, 10, 1.7, 0.08, T_JUNGLE,                         0, "treant", 3],
	[5,  1.4, 11, 1.3, 0.1,  T_MOUNTAIN | T_SNOW,              0, "troll", 1],
	[5,  1.5, 12, 1.3, 0.1,  T_GRASS,                          0, "ogre", 1],
	[20, 1.8, 13, 0.9, 0.25, T_WATER,                          0, "serpent", 2],
	[27, 1.2, 14, 0.9, 0.1,  T_JUNGLE,                         8, "mist", 2],
	[10, 1,   16, 0.5, 0.3,  T_GRASS | T_MOUNTAIN | T_SNOW,   10, "mage", 3],
	[5,  1.8, 17, 1.2, 0.08, T_SNOW,                          15, "ice giant", 1],
	[22, 2,   18, 1,   0.12, T_WATER,                         10, "sea demon", 5],
	[22, 2,   20, 1,   0.12, T_JUNGLE,                        10, "wood demon", 4],
	[22, 2,   22, 1,   0.12, T_GRASS,                          9, "gold demon", 5],
	[22, 2,   25, 0.9, 0.15, T_MOUNTAIN,                       6, "fire demon", 2],
	[27, 1.8, 36, 0.9, 0.15, T_WATER | T_MOUNTAIN | T_SNOW,    2, "storm", 3],
	[8,  1.4, 45, 0.7, 0.2,  T_GRASS | T_MOUNTAIN | T_SNOW,    3, "lich", 3],
	[6,  2.2, 50, 1.4, 0.1,  T_WATER,                          3, "kraken", 6],
	[9,  2.2, 55, 1.6, 0.06, T_JUNGLE,                         7, "elder treant", 3],
	[5,  2.2, 60, 1.3, 0.08, T_MOUNTAIN | T_SNOW,              5, "titan", 1],
	[22, 2.4, 70, 0.9, 0.2,  T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW,  9, "elder demon", 4],
	[12, 2.4, 150, 1.6, 0.08, T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW, 13, "shoggoth", 6],
	[21, 2.4, 150, 1.2, 0.2,  T_WATER,                         10, "deep one", 5],
	[22, 2.6, 150, 1.2, 0.12,T_GRASS | T_MOUNTAIN | T_SNOW,  8, "jotun", 1],
];

// ---------- monster ----------

class Monster extends Creature {
	/**
	 * @param {Lair} lair
	 * @param {number} kind MONSTERS index
	 * @param {number} version 0 normal, 1 hard, 2 elite, 3 legendary
	 * @param {number} level
	 */
	constructor(lair, kind, version, level) {
		const [tile, _size, _startLevel, hp, speed, _terrains, _pal, name] = MONSTERS[kind];
		super(
			...lairSpot(lair, MONSTER_SPAWN_LEFT),
			tile,
			monsterPal(kind, version),
			monsterSize(kind, version, level),
			MONSTER_HP * hp * level
		);
		this.level = level;
		this.name = (MONSTER_VERSION_NAMES[version] + name).toUpperCase();
		this.damage = (MONSTER_DAMAGE * level) / hp; // tough ones hit softer
		this.swing = 0; // the player's last swing that hit it
		this.pause = 0;
		this.lair = lair;
		this.speed = speed;
		this.danceStep = 1;
		this.danceTime = random(); // so they don't all step together
		this.voice = monsterVoice(kind);
		this.pitch = -MONSTER_VOICE_DOWN * version;
		this.legendary = version > 2;
		this.kind = kind; // for the Temple of Knowledge
		this.version = version;
		this.shoot = monsterShoots(kind, version) && missileWait(this);
	}

	update(dt) {
		super.update(dt);
		if (this.legendary) this.pal = engineLast % 500 < 250 ? PAL_GOLD : PAL_GOLD_BRIGHT;
		if (!camZoomedToLair()) return;

		// The last one drops several sacks, so kill the strongest last
		if (!this.hp) {
			this.grow = 1 + MONSTER_DEAD_GROW * (1 - this.flash / MONSTER_DEAD) ** 5;
			if (this.flash <= 0) {
				this.size *= this.grow; // the burst starts from the inflated sprite
				engineRemove(this);
				burstDeath(this);
				sound_explode.play();
				player.killed[this.kind] |= 1 << this.version;
				const last = !engineObjects.some((o) => o instanceof Monster);
				for (let i = monsterSacks(last); i--;) engineAdd(new Gold(this, i));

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
			const damage = AUTOPLAY && autoplayOn && autoplayOneHit ? this.hp : playerStat(STAT_STRENGTH);
			this.swing = player.swing;
			this.hit(damage, this.hp > damage ? CREATURE_FLASH : MONSTER_DEAD);
			// Each monster hit by this swing replaces the message with chance 1 / hits, so a random one is named
			if (random() * ++player.hits < 1) hudSay(this.name + " - level " + this.level);
			engineAdd(new FloatText(this, damage, this.pal));
			burstHit(this, damage);
			this.pause = MONSTER_PAUSE / playerStat(STAT_HASTE);
			this.target = 0;
			this.danceNext();

			this.voice.playNotePure(this.pitch, 0, 1, audioContext.currentTime + OUCH_DELAY + random() * OUCH_DELAY);
			sound_monster_hit.play();
		}

		monsterHurtsPlayer(this);

		// 0 for those that never shoot
		if (this.shoot) {
			this.shoot -= dt;
			if (this.shoot <= 0) {
				const angle = Math.atan2(player.y - this.y, player.x - this.x),
					damage = this.damage / 7 + MISSILE_DAMAGE_ADD;

				// legendary monster have the oposite shooting behaviour of their kind: if the kind shoots three, the legendary shoots one, and vice versa
				if (this.legendary != THREESHOT_TILES.includes(this.tile)) {
					const MISSILE_SPREAD = 0.3;
					// three weaker shots
					for (let i = -1; i < 2; i++) engineAdd(new Missile(this, angle + i * MISSILE_SPREAD, damage / 2));
				} else {
					// single hard shot
					engineAdd(new Missile(this, angle, damage));
				}

				//engineAdd(new Missile(this, angle, damage));
				sound_explode.playNotePure(12, 0, 0.3);
				this.shoot = missileWait(this);
				this.pause = MISSILE_STOP;
				this.target = 0;
			}
		}

		[this.dir, this.flipY, this.grow] = monsterDance(this.tile, this.danceStep);

		this.pause -= dt;
		if (this.pause > 0) return;
		this.danceTime += dt * monsterDanceRate(this.tile, this.speed);
		if (this.danceTime > 1) this.danceNext();
		if (!this.target) {
			this.target = lairSpot(this.lair);

			// Attack player
			if (random() < 0.3) this.target = [player.x, player.y];
		}

		const [dx, dy] = this.stepToTarget(creatureStep(this.speed, dt));
		this.x += dx;
		this.y += dy;
	}

	danceNext() {
		this.danceStep = -this.danceStep;
		this.danceTime = 0;
	}

	draw() {
		if (camZoomedToLair()) super.draw();
	}
}

function monsterSize(kind, version, level) {
	const [_tile, size, startLevel] = MONSTERS[kind];
	return size * (level / startLevel) ** MONSTER_GROW * (1 + min(version, 2) * MONSTER_VERSION_GROW);
}

/** @param {Monster | Missile} c */
function monsterHurtsPlayer(c) {
	if (player.flash <= 0 && c.touches(player) && !(AUTOPLAY && autoplayOn && autoplayDeaths)) {
		const damage = AUTOPLAY && autoplayOn && autoplayHurt ? player.hp : c.damage;
		player.hit(damage, PLAYER_SAFE);
		if (AUTOPLAY && autoplayOn && !player.hp) autoplayDeaths++;
		engineAdd(new FloatText(player, Math.round(damage), player.pal));
		burstHit(player, damage);
		sound_player_hurt.playNotePure(0, 0, 1, audioContext.currentTime + OUCH_DELAY);
		return 1;
	}
}

/** Only legendaries are gold */
/** @returns {number} */
function monsterShoots(kind, version) {
	return +(version > 2 || MISSILE_TILES.includes(MONSTERS[kind][MONSTER_COL_TILE]));
}

function monsterKilled(kind, version) {
	return (player.killed[kind] >> version) & 1;
}

function monsterPal(kind, version) {
	return version > 2 ? PAL_GOLD : MONSTERS[kind][MONSTER_COL_PAL] + version * PAL_COUNT;
}

function monsterSacks(last) {
	const luck = playerStat(STAT_LUCK);
	return last ? floor(GOLD_LAST + luck + random() * (GOLD_LAST_MORE + 1)) : +(random() < 1 - (1 - GOLD_CHANCE) ** luck);
}

/** Dance steps per second: faster monsters dance faster, bats twice as fast */
function monsterDanceRate(tile, speed) {
	return ((1 + speed * 2) * (tile == SPRITE_BAT ? 2 : 1)) / MONSTER_DANCE_STEP;
}

/** What a dance step (1 or -1) looks like: most turn left and right, bats flap upside down, mists pulse. Returns [dir, flipY, grow]. */
function monsterDance(tile, step) {
	return tile == SPRITE_BAT ? [1, step, 1] : tile == SPRITE_MISSILE ? [1, 1, 1 + step / 10] : [step, 1, 1];
}

/** Dying ones don't count */
function monstersAlive() {
	return engineObjects.some((o) => o instanceof Monster && o.hp);
}
