/** @format */

// Shared base for the player and the monsters.
// x, y is the world (island) position of the centre. Drawn from a tileset sprite at spriteScale() * size,
// flipped by dir (the sprites face left), with a health bar over the head and a white blink when hit.
class Creature {
	constructor(x, y, tile, palette, size = 1, hp = 100) {
		this.x = x;
		this.y = y;
		this.size = size; // times the player's size
		this.hp = this.maxHp = hp;
		this.dir = 1; // 1 = facing right, -1 = facing left
		this.flash = 0; // seconds left of the white blink
		this.angle = 0; // rotation of the sprite (radians), e.g. spinning when dying
		/** @type {number[] | 0} world position to walk to, 0 = none */
		this.target = 0;
		this.canvases = creatureCanvases(tile, palette); // [normal, white]
	}

	/** Takes damage and blinks white for `time` seconds */
	hit(damage, time = CREATURE_FLASH) {
		this.hp = Math.max(0, this.hp - damage);
		this.flash = time;
	}

	/**
	 * Distance to creature o in sprite sizes on screen.
	 * reach first moves this point forward (the way it faces) by that many sprite sizes, e.g. to the sword.
	 */
	distance(o, reach = 0) {
		const [x1, y1] = islandWorldToScreen(this.x, this.y);
		const [x2, y2] = islandWorldToScreen(o.x, o.y);
		const s = spriteScale() * TILE_SIZE;
		return Math.hypot(x2 - x1 - this.dir * reach * s, y2 - y1) / s;
	}

	/** True if this and creature o overlap */
	touches(o) {
		return this.distance(o) < (this.size + o.size) * CREATURE_RADIUS;
	}

	/**
	 * Step towards target this frame (step in world pixels). Clears target on arrival.
	 * @returns {[number, number, boolean]} dx, dy, arrived
	 */
	stepToTarget(step) {
		const tx = this.target[0] - this.x;
		const ty = this.target[1] - this.y;
		const f = Math.min(1, step / Math.hypot(tx, ty)); // 1 = arrives this frame
		if (f == 1) this.target = 0;
		return [tx * f, ty * f, f == 1];
	}

	update(dt) {
		this.flash -= dt;
	}

	/** Drawn in the flipped sprite pixels after the sprite, e.g. the player's sword */
	drawHeld(ctx) {}

	/** True if the health bar is drawn */
	barShown() {
		return 1;
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y);
		const s = spriteScale() * this.size;

		ctx.save();
		ctx.translate(Math.round(sx), Math.round(sy));
		ctx.scale(s, s); // 1 unit = 1 sprite pixel

		ctx.save();
		ctx.rotate(this.angle);
		ctx.scale(-this.dir, 1); // the sprites face left, so flip when facing right
		ctx.imageSmoothingEnabled = false; // reset when the canvas resizes
		// Blinks between white and normal while hit
		ctx.drawImage(this.canvases[+(this.flash > 0 && (this.flash * 20) % 2 < 1)], -7.5, -7.5, 15, 15);
		this.drawHeld(ctx);
		ctx.restore();

		// Health bar over the head
		if (this.barShown()) {
			ctx.fillStyle = "#000a";
			ctx.fillRect(-6, -10, 12, 1.5);
			ctx.fillStyle = "#4d4";
			ctx.fillRect(-6, -10, (12 * this.hp) / this.maxHp, 1.5);
		}

		ctx.restore();
	}
}

const CREATURE_FLASH = 0.3; // seconds of white blinking when hit
const CREATURE_RADIUS = 0.3; // hit circle radius in sprite sizes (times size): a bit inside the 15x15 tile

/** World pixels to move this frame at speed (fractions of the shorter screen side per second), the same on screen at every zoom */
function creatureStep(speed, dt) {
	return (speed * Math.min(W, H) * dt) / PIXEL_SIZE / cam.zoom;
}

/** [normal, all white] canvases of a tile, 1 canvas pixel per sprite pixel */
function creatureCanvases(tile, palette) {
	return [tileSprite(tile).render(palette), tileSprite(tile).render(PAL_WHITE)];
}
