/** @format */

// Bursts are pixels of the creature's sprite, in its colours. Falling ones (hits, deaths) land around its feet and lie
// there a while. Each pixel has its own life and fades out at the end of it.

// Seconds each pixel lives
const BURST_TIME_MIN = 1;
const BURST_TIME_MAX = 5;

const BURST_FADE = 0.3; // last share of a pixel's life

const BURST_GRAVITY = 12; // sprite sizes per second squared
const BURST_HIT = 10; // for a hit taking all the health

const BURST_DEATH_ALL = 1; // experiment: every pixel of the sprite falls, not BURST_DEATH of them
const BURST_DEATH = 12;
const BURST_DEATH_HP = 4; // more each time max health doubles over MONSTER_HP
const BURST_DEATH_REACH = 0.6; // times the monster's size
const BURST_DEATH_HIGH = 1.2;

const SPARKLE_DENSITY = 10; // per 100 x 100 screen pixels
const SPARKLE_LIFE = 0.2; // seconds
const SPARKLE_PIXEL = 1; // sprite pixels
const SPARKLE_RISE = 2; // sprite pixels
const SPARKLE_LAIR = 1.5; // sprite sizes

class Burst extends Effect {
	/**
	 * n pixels of the sprite at random, or all of them if n is 0. reach: sprite sizes out. fall: jump about fall / 3
	 * sprite sizes high, 0 = don't fall.
	 * @param {Creature} o
	 */
	constructor(o, pal, n = 8, reach = 1, fall = 0) {
		super(o, BURST_TIME_MAX);
		this.size = o.size;

		// Column by column
		const tile = o.tile * TILE_SIZE * TILE_SIZE,
			solid = [...Array(TILE_SIZE * TILE_SIZE).keys()].filter((i) => +TILESET[tile + i]);

		/** @type {any[][]} each: start (sprite sizes from the centre), speed (falling) or end point, colour, when it lands, its life */
		this.parts = (n ? [...Array(n)].map(() => solid[floor(random() * solid.length)]) : solid).map((i) => {
			const a = random() * 7,
				r = reach * (0.3 + random() * 0.7),
				// Flipped as Creature.draw flips it
				start = [
					((7 - floor(i / TILE_SIZE)) * o.dir * o.size) / TILE_SIZE,
					(((i % TILE_SIZE) - 7) * o.size) / TILE_SIZE,
				],
				colour = PALETTES[pal][+TILESET[tile + i] - 1],
				life = rand(BURST_TIME_MIN, BURST_TIME_MAX);

			if (!fall) return [...start, Math.cos(a) * r, Math.sin(a) * r, colour, 0, life];

			const vx = Math.cos(a) * r * 2,
				vy = -Math.sqrt(fall) * (2 + random() * 2),
				ground = (0.2 + random() * 0.3) * fall;

			// Lands when vy t + g t² / 2 = ground
			return [...start, vx, vy, colour, (-vy + Math.sqrt(vy * vy + 2 * BURST_GRAVITY * ground)) / BURST_GRAVITY, life];
		});
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			p = spriteScale(),
			s = p * TILE_SIZE,
			w = p * this.size; // as big as the sprite's pixels
		for (const [x0, y0, x, y, colour, land, life] of this.parts) {
			const t = min(1, this.time / life),
				f = min(this.time, land),
				[dx, dy] = land ? [x * f, y * f + (BURST_GRAVITY * f * f) / 2] : [x * t * (2 - t), y * t * (2 - t)];
			ctx.globalAlpha = clamp((1 - this.time / life) / BURST_FADE);
			ctx.fillStyle = colour;
			ctx.fillRect(sx + (x0 + dx) * s - w / 2, sy + (y0 + dy) * s - w / 2, w, w);
		}
		ctx.globalAlpha = 1;
	}
}

/** Bigger the more of its health it takes */
function burstHit(o, damage) {
	const f = min(1, damage / o.maxHp);
	const r = o.size * (0.3 + 0.5 * f);
	engineAdd(new Burst(o, o.pal, Math.ceil(BURST_HIT * f), r, r));
}

function burstDeath(m) {
	const n = BURST_DEATH + BURST_DEATH_HP * max(0, Math.log2(m.maxHp / MONSTER_HP));
	engineAdd(
		new Burst(m, m.pal, BURST_DEATH_ALL ? 0 : Math.round(n), BURST_DEATH_REACH * m.size, BURST_DEATH_HIGH * m.size)
	);
}

class Sparkle extends Effect {
	/** Over a world rectangle */
	constructor(x, y, w, h, life, density = SPARKLE_DENSITY) {
		super({ x, y }, life);
		const z = (pixelSize * cam.zoom) / 100; // hundreds of screen pixels per world pixel
		this.parts = [...Array(Math.ceil(density * w * h * z * z))].map(() => [
			x + random() * w,
			y + random() * h,
			random() * (life - SPARKLE_LIFE),
		]);
	}

	draw(ctx) {
		const p = spriteScale();
		ctx.fillStyle = "#fff";
		for (const [x, y, start] of this.parts) {
			const t = (this.time - start) / SPARKLE_LIFE;
			if (t > 0 && t < 1) {
				const [sx, sy] = islandWorldToScreen(x, y),
					w = p * SPARKLE_PIXEL * Math.sin(t * Math.PI);
				ctx.fillRect(sx - w / 2, sy - t * p * SPARKLE_RISE - w / 2, w, w);
			}
		}
	}
}

function sparkleLair(l) {
	const s = (SPARKLE_LAIR * spriteScale() * TILE_SIZE) / pixelSize / cam.zoom;
	engineAdd(new Sparkle(l.x * widthInPixels - s / 2, l.y * heightInPixels - s / 2, s, s, ZONE_FADE_MS / 1000));
}
