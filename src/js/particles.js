/** @format */

// Falling bursts (hits, deaths) land around the creature's feet and lie there a while
const BURST_TIME = 0.5; // seconds
const BURST_PIXEL = 1.5; // sprite pixels
const BURST_FALL_TIME = 1.5;
const BURST_GRAVITY = 12; // sprite sizes per second squared
const BURST_HIT = 8; // for a hit taking all the health
const BURST_DEATH = 12;
const BURST_DEATH_HP = 4; // more each time max health doubles over MONSTER_HP
const BURST_DEATH_REACH = 0.6; // times the monster's size
const BURST_DEATH_HIGH = 1.5;

const SPARKLE_DENSITY = 4; // per 100 x 100 screen pixels
const SPARKLE_LIFE = 0.2; // seconds
const SPARKLE_RISE = 2; // sprite pixels
const SPARKLE_LAIR = 2; // sprite sizes

class Burst extends Effect {
	/**
	 * reach: sprite sizes out. fall: jump about fall / 3 sprite sizes high, 0 = don't fall.
	 * @param {{x: number, y: number}} o
	 */
	constructor(o, pal, n = 8, reach = 1, fall = 0) {
		super(o, fall ? BURST_FALL_TIME : BURST_TIME);
		this.pal = pal;
		// Each: speed (falling) or end point, in sprite sizes, its shade, and when it lands
		this.parts = [...Array(n)].map(() => {
			const a = Math.random() * 7,
				r = reach * (0.3 + Math.random() * 0.7);
			if (!fall) return [Math.cos(a) * r, Math.sin(a) * r, Math.floor(Math.random() * 3), 0];
			const vx = Math.cos(a) * r * 2,
				vy = -Math.sqrt(fall) * (2 + Math.random() * 2),
				ground = (0.2 + Math.random() * 0.3) * fall;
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
			p = spriteScale(),
			s = p * TILE_SIZE,
			t = this.time / this.life,
			w = p * BURST_PIXEL * clamp((this.life - this.time) / BURST_TIME);
		for (const [x, y, c, land] of this.parts) {
			ctx.fillStyle = PALETTES[this.pal][c];
			const f = Math.min(this.time, land),
				[dx, dy] = land ? [x * f, y * f + (BURST_GRAVITY * f * f) / 2] : [x * t * (2 - t), y * t * (2 - t)];
			ctx.fillRect(sx + dx * s - w / 2, sy + dy * s - w / 2, w, w);
		}
	}
}

/** Bigger the more of its health it takes */
function burstHit(o, damage) {
	const f = Math.min(1, damage / o.maxHp);
	const r = o.size * (0.3 + 0.5 * f);
	engine.add(new Burst(o, o.pal, Math.ceil(BURST_HIT * f), r, r));
}

function burstDeath(m) {
	const n = BURST_DEATH + BURST_DEATH_HP * Math.max(0, Math.log2(m.maxHp / MONSTER_HP));
	engine.add(new Burst(m, m.pal, Math.round(n), BURST_DEATH_REACH * m.size, BURST_DEATH_HIGH * m.size));
}

class Sparkle extends Effect {
	/** Over a world rectangle */
	constructor(x, y, w, h, life, density = SPARKLE_DENSITY) {
		super({ x, y }, life);
		const z = (PIXEL_SIZE * cam.zoom) / 100; // hundreds of screen pixels per world pixel
		this.parts = [...Array(Math.ceil(density * w * h * z * z))].map(() => [
			x + Math.random() * w,
			y + Math.random() * h,
			Math.random() * (life - SPARKLE_LIFE),
		]);
	}

	draw(ctx) {
		const p = spriteScale();
		ctx.fillStyle = "#fff";
		for (const [x, y, start] of this.parts) {
			const t = (this.time - start) / SPARKLE_LIFE;
			if (t > 0 && t < 1) {
				const [sx, sy] = islandWorldToScreen(x, y),
					w = p * BURST_PIXEL * Math.sin(t * Math.PI);
				ctx.fillRect(sx - w / 2, sy - t * p * SPARKLE_RISE - w / 2, w, w);
			}
		}
	}
}

function sparkleLair(l) {
	const s = (SPARKLE_LAIR * spriteScale() * TILE_SIZE) / PIXEL_SIZE / cam.zoom;
	engine.add(new Sparkle(l.x * widthInPixels - s / 2, l.y * heightInPixels - s / 2, s, s, ZONE_FADE_MS / 1000));
}
