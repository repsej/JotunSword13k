/** @format */

// Shooting monsters' missiles

// imp, eel, demons, dodo, mists. Also all legendaries.
const MISSILE_TILES = [10, 20, 22, 23, 27];
const MISSILE_EVERY = 4; // seconds, plus up to MISSILE_EVERY_MORE
const MISSILE_EVERY_MORE = 4;
const MISSILE_RATE_MAX = 8; // times more often, growing with the damage like the speed

const MISSILE_STOP = 0.5; // seconds the monster stands still after shooting
const MISSILE_SIZE = 0.3; // the first ones
const MISSILE_SIZE_MAX = 1;
const MISSILE_DAMAGE_FIRST = 6; // about the first ones' damage (a level 2 dodo), so they start at the lowest size, speed and rate

// Screen sides per second, growing with the damage like the size: early on the player is close to the monsters
const MISSILE_SPEED = 0.5;
const MISSILE_SPEED_MAX = 0.8;
const MISSILE_WAIT = 0.3; // seconds before it flies, as a warning
const MISSILE_HIT = 0.8; // of the distance a creature touches at, so they are easier to dodge

/** Seconds to the monster's next shot */
function missileWait(m) {
	return (
		(MISSILE_EVERY + Math.random() * MISSILE_EVERY_MORE) /
		creatureGrow(1, MISSILE_RATE_MAX, MISSILE_DAMAGE_FIRST, m.damage / 10)
	);
}

/** Flies straight at where the player was */
class Missile extends Creature {
	/** @param {Monster} m */
	constructor(m) {
		super(m.x, m.y, SPRITE_MISSILE, PAL_RED);
		this.damage = m.damage / 7;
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
		if (hit || lairOutside(this.lair, this.x, this.y)) engineRemove(this);
	}

	touches(o) {
		return this.distance(o) < (this.size + o.size) * CREATURE_RADIUS * MISSILE_HIT;
	}

	barShown() {
		return 0;
	}
}
