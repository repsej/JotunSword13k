/** @format */

const GOLD_CHANCE = 0.5; // times Luck, like the sacks below

// From the last monster in a lair
const GOLD_LAST = 3;
const GOLD_LAST_MORE = 4;
const GOLD_SPREAD = 2; // sprite sizes
const GOLD_SIZE = 0.6;

const GOLD_FACTOR = 5; // gold per monster level

class Gold extends Creature {
	/** @param {Monster} m */
	constructor(m) {
		const s = (spriteScale() * TILE_SIZE * GOLD_SPREAD) / PIXEL_SIZE / cam.zoom;
		super(m.x + (Math.random() - 0.5) * s, m.y + (Math.random() - 0.5) * s, SPRITE_GOLD, PAL_GOLD, GOLD_SIZE);
		this.dir = -1; // unflipped
		this.amount = m.level * GOLD_FACTOR;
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
