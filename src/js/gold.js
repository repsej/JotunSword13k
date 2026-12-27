/** @format */

const GOLD_CHANCE = 0.5; // at Luck 1. More Luck nears 1 but never reaches it.

// From the last monster in a lair
const GOLD_LAST = 5;
const GOLD_LAST_MORE = 4;
const GOLD_SPREAD = 1; // sprite sizes, times the square root of the sack number
const GOLD_SIZE = 0.4; // at the least gold, GOLD_FACTOR
const GOLD_SIZE_MAX = 1;

const GOLD_FACTOR = 7; // gold per monster level, until levels near GOLD_SOFT
const GOLD_SOFT = 200; // a monster level. Above it gold grows with the square root of the level, so late realms pay less.

function goldGetAmount(level) {
	return Math.round((level / Math.sqrt(1 + level / GOLD_SOFT)) * GOLD_FACTOR);
}

class Gold extends Creature {
	/**
	 * @param {Monster} m
	 * @param {number} i sack number: 0 lands where the monster died, later ones further out
	 */
	constructor(m, i) {
		const s = getSpriteSize(),
			[sx, sy] = islandWorldToScreen(m.x, m.y);
		// The whole sack stays on the screen
		const spot = (at, end) => clamp(at + (random() - 0.5) * s * GOLD_SPREAD * Math.sqrt(i), s / 2, end - s / 2);
		const [x, y] = islandScreenToWorld(spot(sx, screenWidth), spot(sy, screenHeight));
		super(x, y, SPRITE_GOLD, PAL_GOLD);
		this.dir = -1; // unflipped
		this.amount = goldGetAmount(m.level);
		this.size = creatureGrow(GOLD_SIZE, GOLD_SIZE_MAX, GOLD_FACTOR, this.amount);
		this.wait = 0.1 + random() * 0.2; // seconds
	}

	update(dt) {
		if (this.wait > 0) {
			this.wait -= dt;
			if (this.wait <= 0) {
				soundPing();
				burst(this, PAL_GOLD, 6, 0.6);
			}
			return;
		}
		super.update(dt);
		if (this.touches(player, 1.5)) {
			player.gold += this.amount;
			engineRemove(this);
			soundPing();
			soundPickup();

			burst(this, PAL_GOLD, 10);
			engineAdd(new FloatText(this, "+" + this.amount, this.pal, FLOAT_GOLD_SIZE, FLOAT_GOLD_TIME));
		}
	}

	isHidden() {
		return this.wait > 0;
	}

	hasBar() {
		return 0;
	}
}
