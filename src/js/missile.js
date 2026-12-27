/** @format */

// Shooting monsters' missiles

// Imp and mage, spider, eel and serpent, demons and jotun, dodo, mist and storm. Also all legendaries.
const MISSILE_TILES = [10, 14, 20, 22, 23, 27];

// Imp and mage, eel and serpent, demons and jotun. Legendaries do the opposite of their kind.
const THREESHOT_TILES = [10, 20, 22];

const MISSILE_EVERY = 4; // seconds, plus up to MISSILE_EVERY_MORE
const MISSILE_EVERY_MORE = 4;
const MISSILE_RATE_PART = 5; // of the touch damage, sets the rate. Tuned apart from the shot's real damage, on purpose.
const MISSILE_RATE_MAX = 9; // times more often, growing with the damage like the speed

const MISSILE_SPREAD = 0.3; // radians between the three shots
const MISSILE_STOP = 0.5; // seconds the monster stands still after shooting
const MISSILE_SIZE = 0.3; // up to MISSILE_DAMAGE_FIRST
const MISSILE_SIZE_DOUBLE = 0.08; // added each time the damage doubles, so late shots still differ. About 1 in the last realm.
const MISSILE_DAMAGE_FIRST = 12; // about the first ones' damage (a level 2 dodo), so they start at the lowest size, speed and rate
const MISSILE_DAMAGE_PART = 7; // a shot does a seventh of the monster's touch damage, plus MISSILE_DAMAGE_ADD
const MISSILE_DAMAGE_ADD = 8; // to a monster's shots, before splitting in three: early ones hurt, late ones hardly change

// Screen sides per second, growing with the damage: early on the player is close to the monsters
const MISSILE_SPEED = 0.5;
const MISSILE_SPEED_MAX = 0.9;
const MISSILE_WAIT = 0.3; // seconds before it flies, as a warning
const MISSILE_BLINK = 100; // ms
const MISSILE_HIT = 0.7; // of the distance a creature touches at, so they are easier to dodge
const MISSILE_BURST = 6; // player pixels, as burstHit alone gives about one for a shot's low damage
const MISSILE_BURST_REACH = 0.5; // sprite sizes

/** Seconds to the monster's next shot */
function missileGetWait(m) {
	return (
		(MISSILE_EVERY + random() * MISSILE_EVERY_MORE) /
		creatureGrow(1, MISSILE_RATE_MAX, MISSILE_DAMAGE_FIRST, m.damage / MISSILE_RATE_PART)
	);
}

/** Flies straight on at the angle it was shot */
class Missile extends Creature {
	/** @param {Monster} m */
	constructor(m, angle, damage) {
		super(m.x, m.y, SPRITE_MISSILE, PAL_RED);
		this.damage = damage;
		this.size = MISSILE_SIZE + MISSILE_SIZE_DOUBLE * max(0, Math.log2(damage / MISSILE_DAMAGE_FIRST));
		this.speed = creatureGrow(MISSILE_SPEED, MISSILE_SPEED_MAX, MISSILE_DAMAGE_FIRST, this.damage);
		this.lair = m.lair;
		this.vx = Math.cos(angle);
		this.vy = Math.sin(angle);
		this.wait = MISSILE_WAIT;
	}

	update(dt) {
		this.pal = engineIsBlinkOn(MISSILE_BLINK) ? PAL_YELLOW : PAL_FIRE;
		this.wait -= dt;
		if (this.wait > 0) return;
		const step = creatureGetStep(this.speed, dt);
		this.x += this.vx * step;
		this.y += this.vy * step;
		const hit = monsterTryHitPlayer(this);
		if (hit) {
			soundExplode();
			burstDeath(this);
			burst(player, player.pal, MISSILE_BURST, MISSILE_BURST_REACH, MISSILE_BURST_REACH);
		}
		if (hit || lairIsPointOutside(this.lair, this.x, this.y)) engineRemove(this);
	}

	touches(o) {
		return this.getDistance(o) < (this.size + o.size) * CREATURE_RADIUS * MISSILE_HIT;
	}

	/** Far down, so they are drawn above all creatures: seeing them matters more */
	getFeetOffset() {
		return 1e4;
	}

	/** They fly, at the height of a size 1 creature's centre */
	castShadow() {
		super.castShadow(0, 0.5);
	}

	hasBar() {
		return 0;
	}
}
