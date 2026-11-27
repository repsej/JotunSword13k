/** @format */

// Particles: bursts of big square pixels from a spot, each one of the palette's three shades.
// Normal bursts fly out, slow to a stop and shrink away (gold, lairs showing up ...).
// Falling bursts (hits, deaths) jump up, fall with gravity and land around the creature's feet, lie there for a
// while, then shrink away.
const BURST_TIME = 0.5; // seconds a burst lasts
const BURST_PIXEL = 1.5; // size of a particle at the start, in sprite pixels
const BURST_FALL_TIME = 1.5; // seconds a falling burst lasts. Its particles shrink away in the last BURST_TIME.
const BURST_GRAVITY = 12; // sprite sizes per second squared

class Burst extends Effect {
	/**
	 * n particles in palette pal from creature o (or anything with a world x, y), reach sprite sizes out.
	 * fall: they jump up and fall to the ground.
	 * @param {{x: number, y: number}} o
	 */
	constructor(o, pal, n = 8, reach = 1, fall = 0) {
		super(o, fall ? BURST_FALL_TIME : BURST_TIME);
		this.pal = pal;
		// Each: x and y speed (falling) or end point (not falling) in sprite sizes, its shade, and when it lands
		this.parts = [...Array(n)].map(() => {
			const a = Math.random() * 7,
				r = reach * (0.3 + Math.random() * 0.7);
			if (!fall) return [Math.cos(a) * r, Math.sin(a) * r, Math.floor(Math.random() * 3), 0];
			const vx = Math.cos(a) * r * 2,
				vy = -Math.sqrt(reach) * (2 + Math.random() * 2), // so it jumps about reach / 3 high
				ground = (0.2 + Math.random() * 0.3) * reach; // below the centre, around the feet
			// Lands when vy t + g t² / 2 = ground
			return [
				vx,
				vy,
				Math.floor(Math.random() * 3),
				(-vy + Math.sqrt(vy * vy + 2 * BURST_GRAVITY * ground)) / BURST_GRAVITY,
			];
		});
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			p = spriteScale(), // canvas pixels per sprite pixel
			s = p * TILE_SIZE,
			t = this.time / this.life,
			w = p * BURST_PIXEL * clamp((this.life - this.time) / BURST_TIME); // shrinks in the last BURST_TIME
		for (const [x, y, c, land] of this.parts) {
			ctx.fillStyle = PALETTES[this.pal][c];
			// Falling: thrown, until it lands. Else: eases out to its end point, fast at first and stops at the end.
			const f = Math.min(this.time, land),
				[dx, dy] = land ? [x * f, y * f + (BURST_GRAVITY * f * f) / 2] : [x * t * (2 - t), y * t * (2 - t)];
			ctx.fillRect(sx + dx * s - w / 2, sy + dy * s - w / 2, w, w);
		}
	}
}
