/** @format */

const GOLD_CHANCE = 0.5; // at Luck 1. More Luck nears 1 but never reaches it.

// From the last monster in a lair
const GOLD_LAST = 5;
const GOLD_LAST_MORE = 4;
const GOLD_SPREAD = 1; // sprite sizes, times the square root of the sack number
const GOLD_SIZE = 0.4; // at the least gold, GOLD_FACTOR
const GOLD_SIZE_MAX = 1;

const GOLD_FACTOR = 5; // gold per monster level, until levels near GOLD_SOFT
const GOLD_SOFT = 200; // a monster level. Above it gold grows with the square root of the level, so late realms pay less.

function goldAmount(level) {
	return Math.round((level / Math.sqrt(1 + level / GOLD_SOFT)) * GOLD_FACTOR);
}

class Gold extends Creature {
	/**
	 * @param {Monster} m
	 * @param {number} i sack number: 0 lands where the monster died, later ones further out
	 */
	constructor(m, i) {
		const s = (spriteScale() * TILE_SIZE * GOLD_SPREAD * Math.sqrt(i)) / PIXEL_SIZE / cam.zoom;
		super(m.x + (Math.random() - 0.5) * s, m.y + (Math.random() - 0.5) * s, SPRITE_GOLD, PAL_GOLD);
		this.dir = -1; // unflipped
		this.amount = goldAmount(m.level);
		this.size = creatureGrow(GOLD_SIZE, GOLD_SIZE_MAX, GOLD_FACTOR, this.amount);
		this.wait = 0.1 + Math.random() * 0.2; // seconds
	}

	update(dt) {
		if (this.wait > 0) {
			if ((this.wait -= dt) <= 0) {
				sound_ping.play();
				engine.add(new Burst(this, PAL_GOLD, 6, 0.6));
			}
			return;
		}
		super.update(dt);
		if (this.touches(player)) {
			player.gold += this.amount;
			engine.objects = engine.objects.filter((o) => o != this);
			sound_ping.play();
			sound_pickup.play();

			engine.add(new Burst(this, PAL_GOLD, 10));
			engine.add(new FloatText(this, "+" + this.amount + " gold", this.pal, FLOAT_GOLD_SIZE, FLOAT_GOLD_TIME));
		}
	}

	draw(ctx) {
		if (this.wait <= 0) super.draw(ctx);
	}

	barShown() {
		return 0;
	}
}
