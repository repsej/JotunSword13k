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
		const s = spriteSize();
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
	drawHeld() {}

	/** @returns {number | boolean} */
	barShown() {
		return this.hp > 0;
	}

	draw() {
		const [sx, sy] = islandWorldToScreen(this.x, this.y);
		const s = (spriteSize() * this.size) / TILE_SIZE;

		engineCtx.save();
		engineCtx.translate(Math.round(sx), Math.round(sy));
		engineCtx.scale(s, s);

		engineCtx.save();
		engineCtx.scale(-this.dir * this.grow, this.flipY * this.grow); // the sprites face left
		engineCtx.translate(0, this.tile == SPRITE_PLAYER_STEP && -PLAYER_STEP_UP);

		// White right after a hit, though the player's flash lasts longer (safe time). A killed monster pauses longer
		// (MONSTER_DEAD), its own colour again before it bursts.
		const white = this.flash > this.flashStart - CREATURE_FLASH;

		drawTile(this.tile, white ? PAL_HIT : this.pal, 0, 0, TILE_SIZE);
		this.drawHeld();
		engineCtx.restore();

		if (this.barShown()) {
			engineCtx.fillStyle = "#000a";
			engineCtx.fillRect(-6, -10, 12, 1.5);
			engineCtx.fillStyle = "#4d4";
			engineCtx.fillRect(-6, -10, (12 * this.hp) / this.maxHp, 1.5);
		}

		engineCtx.restore();
	}
}

/** Grows from size at value first towards max, as a ball's radius grows with its volume. Below first it stays size. */
function creatureGrow(size, max, first, value) {
	return max - (max - size) * min(1, Math.cbrt(first / value));
}

/** World pixels this frame. speed: screen sides per second, at every zoom. */
function creatureStep(speed, dt) {
	return (speed * screenShortSide * dt) / pixelSize / cam.zoom;
}

class Effect {
	constructor(o, life) {
		this.x = o.x;
		this.y = o.y;
		this.life = life;
		this.time = 0;
	}

	update(dt) {
		this.time += dt;
		if (this.time > this.life) engineRemove(this);
	}
}
