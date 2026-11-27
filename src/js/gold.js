/** @format */

// A sack of gold dropped by a killed monster. Walking over it picks it up. Gold left in a lair is lost when leaving.
const GOLD_CHANCE = 0.5; // chance a killed monster drops gold. Luck (STAT_LUCK) multiplies it and the sacks below.

// The last monster in a lair drops GOLD_LAST to GOLD_LAST + GOLD_LAST_MORE sacks
const GOLD_LAST = 3;
const GOLD_LAST_MORE = 4;
const GOLD_SPREAD = 2; // sacks land up to this far from the monster, in sprite sizes
const GOLD_SIZE = 0.6; // times the player's size

const GOLD_FACTOR = 5; // easy tweak for how much gold the player gets. The monster's level is multiplied by this to get the amount of gold in a sack.

class Gold extends Creature {
	/** @param {Monster} m the monster that dropped it. The amount is its level. */
	constructor(m) {
		// A little scattered, so several sacks don't land on top of each other (world pixels per sprite size)
		const s = (spriteScale() * TILE_SIZE * GOLD_SPREAD) / PIXEL_SIZE / cam.zoom;
		super(m.x + (Math.random() - 0.5) * s, m.y + (Math.random() - 0.5) * s, SPRITE_GOLD, PAL_GOLD, GOLD_SIZE);
		this.dir = -1; // as drawn in the tileset (Creature flips sprites facing right)
		this.amount = m.level * GOLD_FACTOR; // a coin per level of the monster
		this.wait = 0.1 + Math.random() * 0.2; // seconds until it shows
	}

	update(dt) {
		// Hidden while waiting, then shows with a sound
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
