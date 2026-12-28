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
	 * step: sprite sizes
	 * @returns {[number, number, boolean]} dx, dy, arrived
	 */
	stepToTarget(step) {
		const [x, y] = /** @type {number[]} */ (this.target),
			f = min(1, step / this.getDistance({ x, y }));
		if (f == 1) this.target = 0;
		return [(x - this.x) * f, (y - this.y) * f, f == 1];
	}

	/** Sprite sizes */
	move(dx, dy) {
		const s = getSpriteSize() / cam.zoom;
		this.x += (dx * s) / screenWidth;
		this.y += (dy * s) / screenHeight;
	}

	update(dt) {
		this.flash -= dt;
	}

	/** Sprite sizes down to the ground, for the shadow and who is in front */
	getFeetOffset() {
		return this.size * (SHADOW_DOWN[this.tile] || 0.5);
	}

	/** forward: sprite sizes, for sprites that aren't in the middle of their tile */
	castShadow(forward = 0, down = this.getFeetOffset()) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			s = getSpriteSize();
		drawShadow(sx + this.dir * forward * s, sy + down * s, s * this.size, this.shadowAlpha);
	}

	/** In flipped sprite pixels */
	drawHeld() {}

	draw() {
		const [sx, sy] = islandWorldToScreen(this.x, this.y);
		const s = (getSpriteSize() * this.size) / TILE_SIZE;

		engineCtx.save();
		engineCtx.translate(Math.round(sx), Math.round(sy));
		engineCtx.scale(s, s);

		engineCtx.save();
		engineCtx.scale(-this.dir * this.grow, this.flipY * this.grow); // the sprites face left
		engineCtx.translate(0, this.tile == SPRITE_PLAYER_STEP && -PLAYER_STEP_UP);

		// The player is bright for as long as nothing can hurt it. A killed monster gets its own colour back before it bursts.
		const bright = this.flash > (this.hp ? 0 : MONSTER_DEAD - CREATURE_FLASH);

		drawTile(this.tile, bright ? this.pal + PAL_BRIGHT : this.pal, 0, 0, TILE_SIZE);
		this.drawHeld();
		engineCtx.restore();

		if (this.hp && player.place == PLACE_LAIR) {
			engineCtx.fillStyle = "#000a";
			engineCtx.fillRect(-6, -10, 12, 1.5);
			engineCtx.fillStyle = "#4d4";
			engineCtx.fillRect(-6, -10, (12 * this.hp) / this.maxHp, 1.5);
		}

		engineCtx.restore();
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
