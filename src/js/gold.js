/** @format */

// A sack of gold dropped by a killed monster. Walking over it picks it up. Gold left in a lair is lost when leaving.
const SPRITE_GOLD = 4;
const PAL_GOLD = ["#fff3a0", "#e0b030", "#7a5010"];
const GOLD_CHANCE = 0.5; // chance a killed monster drops gold
// The last monster in a lair drops GOLD_LAST to GOLD_LAST + GOLD_LAST_MORE sacks
const GOLD_LAST = 3;
const GOLD_LAST_MORE = 2;
const GOLD_SPREAD = 1; // sacks land up to this far from the monster, in sprite sizes
const GOLD_SIZE = 0.6; // times the player's size

class Gold extends Creature {
	/** @param {Monster} m the monster that dropped it. The amount is its level. */
	constructor(m) {
		// A little scattered, so several sacks don't land on top of each other (world pixels per sprite size)
		const s = (spriteScale() * TILE_SIZE * GOLD_SPREAD) / PIXEL_SIZE / cam.zoom;
		super(m.x + (Math.random() - 0.5) * s, m.y + (Math.random() - 0.5) * s, SPRITE_GOLD, PAL_GOLD, GOLD_SIZE);
		this.dir = -1; // as drawn in the tileset (Creature flips sprites facing right)
		this.amount = m.level; // a coin per level of the monster
	}

	update(dt) {
		super.update(dt);
		if (this.touches(player)) {
			player.gold += this.amount;
			hudSay("+" + this.amount + " gold");
			engine.objects = engine.objects.filter((o) => o != this);
			sound_exit.play();
		}
	}

	barShown() {
		return 0;
	}
}
