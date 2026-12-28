/** @format */

const CREATURE_FLASH = 0.2; // seconds
const CREATURE_RADIUS = 0.3; // sprite sizes

class Creature {
	constructor(x, y, tile, palette, size = 1, hp = 0) {
		this.x = x;
		this.y = y;
		this.size = size;
		this.hp = this.maxHp = hp;
		this.dir = 1; // -1 = left
		this.flash = 0;
		this.shadowAlpha = 1;
		/** @type {number[] | 0} */
		this.target = 0;
		this.tile = tile;
		this.pal = palette;
		this.flipY = this.grow = 1;
		this.up = 0; // sprite sizes above the ground
	}

	hit(damage, time = CREATURE_FLASH) {
		this.hp = max(0, this.hp - damage);
		this.flash = time;
	}

	/**
	 * In sprite sizes. reach moves this point forward, e.g. to the sword.
	 */
	getDistance(o, reach = 0) {
		const [x, y] = islandWorldToScreen(this.x, this.y);
		return screenGetDistance([x + this.dir * reach * getSpriteSize(), y], islandWorldToScreen(o.x, o.y));
	}

	touches(o, r = 1) {
		return this.getDistance(o) < (this.size + o.size) * CREATURE_RADIUS * r;
	}

	/**
	 * step: sprite sizes. The target is 0 on arrival.
	 * @returns {number[]} dx, dy
	 */
	stepToTarget(step) {
		const [x, y] = /** @type {number[]} */ (this.target),
			f = min(1, step / this.getDistance({ x, y }));
		if (f == 1) this.target = 0;
		return [(x - this.x) * f, (y - this.y) * f];
	}

	/** Sprite sizes */
	move(dx, dy) {
		const [x, y] = creatureGetWorldStep(dx, dy);
		this.x += x;
		this.y += y;
	}

	update(dt) {
		this.flash -= dt;
	}

	/** Sprite sizes down to the bottom of its tile, for who is in front */
	getFeetOffset() {
		return this.size / 2;
	}

	/** forward: sprite sizes, for sprites that aren't in the middle of their tile */
	castShadow(forward = 0, down = this.size * getShadowDown(this.tile)) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			s = getSpriteSize();
		drawShadow(sx + this.dir * forward * s, sy + down * s, s * this.size, this.shadowAlpha);
	}

	draw() {
		const [x, y] = islandWorldToScreen(this.x, this.y).map(Math.round),
			s = getSpriteSize(),
			size = s * this.size,
			// The player is bright for as long as nothing can hurt it. A killed monster gets its own colour back before it bursts.
			bright = this.flash > (this.hp ? 0 : MONSTER_DEAD - CREATURE_FLASH);

		drawTile(
			this.tile,
			bright ? this.pal + PAL_BRIGHT : this.pal,
			x,
			y - s * this.up,
			size,
			-this.dir * this.grow, // the sprites face left
			this.flipY * this.grow,
			1,
			/** @type {any} */ (this).drawHeld
		);

		if (this.hp && player.place == PLACE_LAIR) {
			engineCtx.fillStyle = "#000a";
			engineCtx.fillRect(x - size * 0.4, y - size / 1.5, size * 0.8, size / 10);
			engineCtx.fillStyle = "#4d4";
			engineCtx.fillRect(x - size * 0.4, y - size / 1.5, (size * 0.8 * this.hp) / this.maxHp, size / 10);
		}
	}
}

/**
 * In sprite sizes, between two screen positions
 * @param {number[]} a
 * @param {number[]} b
 */
function screenGetDistance([x1, y1], [x2, y2]) {
	return Math.hypot(x2 - x1, y2 - y1) / getSpriteSize();
}

/** Grows from size at value first towards max, as a ball's radius grows with its volume. Below first it stays size. */
function creatureGrow(size, max, first, value) {
	return max - (max - size) * min(1, Math.cbrt(first / value));
}

/** Sprite sizes this frame. speed: screenUnits per second, at every zoom. */
function creatureGetStep(speed, dt) {
	return (speed * screenUnit * dt) / getSpriteSize();
}

/** From sprite sizes to world coordinates */
function creatureGetWorldStep(dx, dy) {
	const s = getSpriteSize() / cam.zoom;
	return [(dx * s) / screenWidth, (dy * s) / screenHeight];
}

/** draw gets the seconds since it started, until it has lived its life */
function effectAdd(life, draw) {
	let time = 0;
	const effect = {
		update(dt) {
			time += dt;
			if (time > life) engineRemove(effect);
		},
		draw() {
			draw(time);
		},
	};
	engineAdd(effect);
}
