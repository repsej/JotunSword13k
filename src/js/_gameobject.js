/** @format */

const CREATURE_FLASH = 0.2; // seconds
const CREATURE_RADIUS = 0.3; // sprite sizes
class Creature {
	constructor(x, y, tile, palette, size = 1, hp = 100) {
		this.x = x;
		this.y = y;
		this.size = size;
		this.hp = this.maxHp = hp;
		this.dir = 1; // -1 = left
		this.flash = 0;
		/** @type {number[] | 0} */
		this.target = 0;
		this.tile = tile;
		this.pal = palette;
		this.flipY = this.grow = 1;
	}

	hit(damage, time = CREATURE_FLASH) {
		this.hp = max(0, this.hp - damage);
		this.flash = this.flashStart = time;
	}

	/**
	 * In sprite sizes. reach moves this point forward, e.g. to the sword.
	 */
	distance(o, reach = 0) {
		const [x1, y1] = islandWorldToScreen(this.x, this.y);
		const [x2, y2] = islandWorldToScreen(o.x, o.y);
		const s = spriteScale() * TILE_SIZE;
		return Math.hypot(x2 - x1 - this.dir * reach * s, y2 - y1) / s;
	}

	touches(o) {
		return this.distance(o) < (this.size + o.size) * CREATURE_RADIUS;
	}

	/**
	 * @returns {[number, number, boolean]} dx, dy, arrived
	 */
	stepToTarget(step) {
		const tx = this.target[0] - this.x;
		const ty = this.target[1] - this.y;
		const f = min(1, step / Math.hypot(tx, ty));
		if (f == 1) this.target = 0;
		return [tx * f, ty * f, f == 1];
	}

	update(dt) {
		this.flash -= dt;
	}

	/** In flipped sprite pixels */
	drawHeld(ctx) {}

	/** @returns {number | boolean} */
	barShown() {
		return this.hp > 0;
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y);
		const s = spriteScale() * this.size;

		ctx.save();
		ctx.translate(Math.round(sx), Math.round(sy));
		ctx.scale(s, s);

		ctx.save();
		ctx.scale(-this.dir * this.grow, this.flipY * this.grow); // the sprites face left
		ctx.translate(0, this.tile == SPRITE_PLAYER_STEP && -PLAYER_STEP_UP);

		// White right after a hit, though the player's flash lasts longer (safe time). A killed monster pauses longer
		// (MONSTER_DEAD), its own colour again before it bursts.
		const white = this.flash > this.flashStart - CREATURE_FLASH;

		drawTile(ctx, this.tile, white ? PAL_HIT : this.pal, -7.5, -7.5);
		this.drawHeld(ctx);
		ctx.restore();

		if (this.barShown()) {
			ctx.fillStyle = "#000a";
			ctx.fillRect(-6, -10, 12, 1.5);
			ctx.fillStyle = "#4d4";
			ctx.fillRect(-6, -10, (12 * this.hp) / this.maxHp, 1.5);
		}

		ctx.restore();
	}
}

/** Grows from size at value first towards max, as a ball's radius grows with its volume. Below first it stays size. */
function creatureGrow(size, max, first, value) {
	return max - (max - size) * min(1, Math.cbrt(first / value));
}

/** World pixels this frame. speed: screen sides per second, at every zoom. */
function creatureStep(speed, dt) {
	return (speed * min(W, H) * dt) / pixelSize / cam.zoom;
}
