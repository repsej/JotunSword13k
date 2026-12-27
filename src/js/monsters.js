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
const VERSION_LEGENDARY = 3;
const MONSTER_VERSION_NAMES = ["", "HARD ", "ELITE ", "LEGENDARY "];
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
const MONSTER_BLINK = 500; // ms, the legendaries
const MONSTER_DANCE_STEP = 0.5; // seconds at speed 0, faster for faster monsters. A hit takes a step too.
const MONSTER_CHASE_CHANCE = 0.3; // that it walks at the player next, not to a random spot
const MONSTER_SPAWN_LEFT = 0.05; // screen widths from the lair centre, away from the player

const MONSTERS_FAST_DANCERS = [SPRITE_BAT, SPRITE_SPIDER];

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

/** @type {ReturnType<typeof createSound>[]} */
const monsterVoices = [];

function monsterGetVoice(kind) {
	const monster = MONSTERS[kind],
		size = monster[MONSTER_COL_SIZE];
	if (!monsterVoices[kind]) {
		const rng = randomGenerator(monster[MONSTER_COL_TILE] * 999 + 7),
			p = MONSTER_VOICES[monster[MONSTER_COL_VOICE]].slice();
		p[2] *= rng(0.7, 1.4) / size ** 1.2; // pitch
		p[4] = (p[4] || 0) * rng(0.7, 1.4) * size ** 0.5; // length
		p[8] = (p[8] || 0) * rng(0.5, 1.5); // slide
		monsterVoices[kind] = createSound(p);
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
	[21, 0.8, 1,  1,   0.25, T_WATER,                          2, "FISH", 5],
	[4,  1,   1,  1,   0.15, T_GRASS | T_JUNGLE,               0, "ORC", 1],
	[8,  1,   1,  0.8, 0.2,  T_GRASS | T_MOUNTAIN | T_SNOW,    9, "SKELETON", 5],
	[11, 0.8, 1,  1,   0.2,  T_WATER,                          1, "CRAB", 2],
	[12, 0.8, 1,  1.4, 0.1,  T_GRASS | T_JUNGLE,              15, "SLIME", 6],
	[23, 1.3, 2,  0.7, 0.1,  T_GRASS | T_JUNGLE | T_MOUNTAIN,  3, "DODO", 0],
	[13, 0.8, 2,  0.7, 0.42, T_JUNGLE | T_MOUNTAIN | T_SNOW,   5, "BAT", 4],
	[14, 0.9, 2,  0.8, 0.26, T_JUNGLE,                         9, "SPIDER", 2],
	[20, 1,   3,  0.9, 0.2,  T_WATER,                         15, "EEL", 2],
	[19, 1,   4,  1,   0.25, T_GRASS | T_JUNGLE,              14, "WAR PIG", 4],
	[10, 0.8, 4,  0.7, 0.3,  T_MOUNTAIN | T_SNOW,              1, "IMP", 4],
	[7,  1.3, 5,  1.2, 0.1,  T_GRASS | T_JUNGLE,               7, "BEAR", 1],
	[6,  1.2, 6,  1.2, 0.12, T_WATER,                          3, "OCTOPUS", 6],
	[16, 1.1, 7,  0.9, 0.35, T_MOUNTAIN | T_SNOW,              5, "WOLF", 1],
	[15, 1.4, 8,  0.9, 0.3,  T_WATER,                          2, "SHARK", 3],
	[7,  1.3, 9,  1.2, 0.15, T_SNOW,                           8, "ICE BEAR", 1],
	[13, 1.3, 9,  0.6, 0.35, T_JUNGLE | T_MOUNTAIN | T_SNOW,   3, "GIANT BAT", 4],
	[9,  1.6, 10, 1.7, 0.08, T_JUNGLE,                         0, "TREANT", 3],
	[5,  1.4, 11, 1.3, 0.1,  T_MOUNTAIN | T_SNOW,              0, "TROLL", 1],
	[5,  1.5, 12, 1.3, 0.1,  T_GRASS,                          0, "OGRE", 1],
	[20, 1.8, 13, 0.9, 0.25, T_WATER,                          0, "SERPENT", 2],
	[27, 1.2, 14, 0.9, 0.1,  T_JUNGLE,                         8, "MIST", 2],
	[10, 1,   16, 0.5, 0.3,  T_GRASS | T_MOUNTAIN | T_SNOW,   10, "MAGE", 3],
	[5,  1.8, 17, 1.2, 0.08, T_SNOW,                          15, "ICE GIANT", 1],
	[22, 2,   18, 1,   0.12, T_WATER,                         10, "SEA DEMON", 5],
	[22, 2,   20, 1,   0.12, T_JUNGLE,                         0, "WOOD DEMON", 4],
	[22, 2,   22, 1,   0.12, T_GRASS,                          9, "GOLD DEMON", 5],
	[22, 2,   25, 0.9, 0.15, T_MOUNTAIN,                       6, "FIRE DEMON", 2],
	[27, 1.8, 36, 0.9, 0.15, T_WATER | T_MOUNTAIN | T_SNOW,    2, "STORM", 3],
	[8,  1.4, 45, 0.7, 0.2,  T_GRASS | T_MOUNTAIN | T_SNOW,    3, "LICH", 3],
	[6,  2.2, 50, 1.4, 0.1,  T_WATER,                          3, "KRAKEN", 6],
	[9,  2.2, 55, 1.6, 0.06, T_JUNGLE,                         7, "ELDER TREANT", 3],
	[5,  2.2, 60, 1.3, 0.08, T_MOUNTAIN | T_SNOW,              5, "TITAN", 1],
	[22, 2.4, 70, 0.9, 0.2,  T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW,  9, "ELDER DEMON", 4],
	[12, 2.4, 150, 1.6, 0.08, T_GRASS | T_JUNGLE | T_MOUNTAIN | T_SNOW, 13, "SHOGGOTH", 6],
	[21, 2.4, 150, 1.2, 0.2,  T_WATER,                         10, "DEEP ONE", 5],
	[22, 2.6, 150, 1.2, 0.12,T_GRASS | T_MOUNTAIN | T_SNOW,  8, "JOTUN", 1],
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
			...lairPickSpot(lair, MONSTER_SPAWN_LEFT),
			tile,
			monsterGetPalette(kind, version),
			monsterGetSize(kind, version, level),
			MONSTER_HP * hp * level
		);
		this.level = level;
		this.name = MONSTER_VERSION_NAMES[version] + name;
		this.damage = (MONSTER_DAMAGE * level) / hp; // tough ones hit softer
		this.swing = 0; // the player's last swing that hit it
		this.pause = 0;
		this.lair = lair;
		this.speed = speed;
		this.danceStep = 1;
		this.danceTime = random(); // so they don't all step together
		this.voice = monsterGetVoice(kind);
		this.pitch = -MONSTER_VOICE_DOWN * version;
		this.legendary = version == VERSION_LEGENDARY;
		this.kind = kind; // for the Temple of Knowledge
		this.version = version;
		this.shoot = monsterCanShoot(kind, version) && missileGetWait(this);
	}

	update(dt) {
		super.update(dt);
		if (this.legendary) this.pal = engineIsBlinkOn(MONSTER_BLINK) ? PAL_GOLD : PAL_GOLD_BRIGHT;
		if (!camIsAtLair()) return;

		// The last one drops several sacks, so kill the strongest last
		if (!this.hp) {
			this.grow = 1 + MONSTER_DEAD_GROW * (1 - this.flash / MONSTER_DEAD) ** 5;
			if (this.flash <= 0) {
				this.size *= this.grow; // the burst starts from the inflated sprite
				engineRemove(this);
				burstDeath(this);
				soundExplode();
				player.killed[this.kind] |= 1 << this.version;
				if (AUTOPLAY) autoplayKills++;
				const last = !engineObjects.some((o) => o instanceof Monster);
				for (let i = monsterGetSackCount(last); i--;) engineAdd(new Gold(this, i));

				if (last) lairClear(this.lair);
			}
			return;
		}

		if (player.attackTime > 0 && player.swing != this.swing && player.swordTouches(this)) {
			const damage = AUTOPLAY && autoplayOn && autoplayOneHit ? this.hp : playerGetStat(STAT_STRENGTH);
			this.swing = player.swing;
			this.hit(damage, this.hp > damage ? CREATURE_FLASH : MONSTER_DEAD);
			// Each monster hit by this swing replaces the message with chance 1 / hits, so a random one is named
			if (random() * ++player.hits < 1) hudSay(this.name + " - level " + this.level);
			engineAdd(new FloatText(this, damage, this.pal));
			burstHit(this, damage);
			this.pause = MONSTER_PAUSE / playerGetStat(STAT_HASTE);
			this.target = 0;
			this.danceNext();

			this.voice(this.pitch, 0, 1, audioContext.currentTime + OUCH_DELAY + random() * OUCH_DELAY);
			soundMonsterHit();
		}

		monsterTryHitPlayer(this);

		// 0 for those that never shoot
		if (this.shoot) {
			this.shoot -= dt;
			if (this.shoot <= 0) {
				const angle = Math.atan2(player.y - this.y, player.x - this.x),
					damage = this.damage / MISSILE_DAMAGE_PART + MISSILE_DAMAGE_ADD;

				// legendary monster have the oposite shooting behaviour of their kind: if the kind shoots three, the legendary shoots one, and vice versa
				if (this.legendary != THREESHOT_TILES.includes(this.tile)) {
					const MISSILE_SPREAD = 0.3;
					// three weaker shots
					for (let i = -1; i < 2; i++) engineAdd(new Missile(this, angle + i * MISSILE_SPREAD, damage / 2));
				} else {
					// single hard shot
					engineAdd(new Missile(this, angle, damage));
				}

				soundExplode(12, 0, 0.3);
				this.shoot = missileGetWait(this);
				this.pause = MISSILE_STOP;
				this.target = 0;
			}
		}

		[this.dir, this.flipY, this.grow] = monsterGetDancePose(this.tile, this.danceStep);

		this.pause -= dt;
		if (this.pause > 0) return;
		this.danceTime += dt * monsterGetDanceRate(this.tile, this.speed);
		if (this.danceTime > 1) this.danceNext();
		if (!this.target) {
			this.target = lairPickSpot(this.lair);
			if (random() < MONSTER_CHASE_CHANCE) this.target = [player.x, player.y];
		}

		const [dx, dy] = this.stepToTarget(creatureGetStep(this.speed, dt));
		this.x += dx;
		this.y += dy;
	}

	danceNext() {
		this.danceStep = -this.danceStep;
		this.danceTime = 0;
	}

	isHidden() {
		return !camIsAtLair();
	}
}

function monsterGetSize(kind, version, level) {
	const [_tile, size, startLevel] = MONSTERS[kind];
	return size * (level / startLevel) ** MONSTER_GROW * (1 + min(version, 2) * MONSTER_VERSION_GROW);
}

/** @param {Monster | Missile} c */
function monsterTryHitPlayer(c) {
	if (player.flash <= 0 && c.touches(player) && !(AUTOPLAY && autoplayOn && autoplayDeaths)) {
		const damage = AUTOPLAY && autoplayOn && autoplayHurt ? player.hp : c.damage;
		player.hit(damage, PLAYER_SAFE);
		if (AUTOPLAY && autoplayOn && !player.hp) autoplayDeaths++;
		engineAdd(new FloatText(player, Math.round(damage), player.pal));
		burstHit(player, damage);
		soundPlayerHurt(0, 0, 1, audioContext.currentTime + OUCH_DELAY);
		return 1;
	}
}

/** @returns {number} */
function monsterCanShoot(kind, version) {
	return +(version == VERSION_LEGENDARY || MISSILE_TILES.includes(MONSTERS[kind][MONSTER_COL_TILE]));
}

function monsterWasKilled(kind, version) {
	return (player.killed[kind] >> version) & 1;
}

/** Only legendaries are gold */
function monsterGetPalette(kind, version) {
	return version == VERSION_LEGENDARY ? PAL_GOLD : MONSTERS[kind][MONSTER_COL_PAL] + version * PAL_COUNT;
}

function monsterGetSackCount(last) {
	const luck = playerGetStat(STAT_LUCK);
	return last ? floor(GOLD_LAST + luck + random() * (GOLD_LAST_MORE + 1)) : +(random() < 1 - (1 - GOLD_CHANCE) ** luck);
}

/** Dance steps per second: faster monsters dance faster, bats twice as fast */
function monsterGetDanceRate(tile, speed) {
	return ((1 + speed * 2) * (MONSTERS_FAST_DANCERS.includes(tile) ? 3 : 1)) / MONSTER_DANCE_STEP;
}

/** What a dance step (1 or -1) looks like: most turn left and right, bats flap upside down, mists pulse. Returns [dir, flipY, grow]. */
function monsterGetDancePose(tile, step) {
	return tile == SPRITE_BAT ? [1, step, 1] : tile == SPRITE_MISSILE ? [1, 1, 1 + step / 10] : [step, 1, 1];
}

/** Dying ones don't count */
function monstersAreAlive() {
	return engineObjects.some((o) => o instanceof Monster && o.hp);
}
