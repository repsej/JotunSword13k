/** @format */

// Bursts are pixels of the creature's sprite, in its colours. Falling ones (hits, deaths) land around its feet and lie
// there a while. Each pixel has its own life and fades out at the end of it.

// Seconds each pixel lives
const BURST_TIME_MIN = 1;
const BURST_TIME_MAX = 3;

const BURST_FADE = 0.3; // last share of a pixel's life

const BURST_GRAVITY = 12; // sprite sizes per second squared
const BURST_HIT = 10; // for a hit taking all the health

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
				colour = palColour(pal, +TILESET[tile + i] - 1),
				life = rand(BURST_TIME_MIN, BURST_TIME_MAX);

			if (!fall) return [...start, Math.cos(a) * r, Math.sin(a) * r, colour, 0, life];

			const vx = Math.cos(a) * r * 2,
				vy = -Math.sqrt(fall) * (2 + random() * 2),
				ground = (0.2 + random() * 0.3) * fall;

			// Lands when vy t + g t² / 2 = ground
			return [...start, vx, vy, colour, (-vy + Math.sqrt(vy * vy + 2 * BURST_GRAVITY * ground)) / BURST_GRAVITY, life];
		});
	}

	draw() {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			s = spriteSize(),
			w = (s * this.size) / TILE_SIZE; // as big as the sprite's pixels
		for (const [x0, y0, x, y, colour, land, life] of this.parts) {
			const t = min(1, this.time / life),
				f = min(this.time, land),
				[dx, dy] = land ? [x * f, y * f + (BURST_GRAVITY * f * f) / 2] : [x * t * (2 - t), y * t * (2 - t)];
			engineCtx.globalAlpha = clamp((1 - this.time / life) / BURST_FADE);
			engineCtx.fillStyle = colour;
			engineCtx.fillRect(sx + (x0 + dx) * s - w / 2, sy + (y0 + dy) * s - w / 2, w, w);
		}
		engineCtx.globalAlpha = 1;
	}
}

/** Bigger the more of its health it takes */
function burstHit(o, damage) {
	const f = min(1, damage / o.maxHp);
	const r = o.size * (0.3 + 0.5 * f);
	engineAdd(new Burst(o, o.pal, Math.ceil(BURST_HIT * f), r, r));
}

function burstDeath(m) {
	engineAdd(new Burst(m, m.pal, 0, BURST_DEATH_REACH * m.size, BURST_DEATH_HIGH * m.size));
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

	draw() {
		const p = spriteSize() / TILE_SIZE;
		engineCtx.fillStyle = "#fff";
		for (const [x, y, start] of this.parts) {
			const t = (this.time - start) / SPARKLE_LIFE;
			if (t > 0 && t < 1) {
				const [sx, sy] = islandWorldToScreen(x, y),
					w = p * SPARKLE_PIXEL * Math.sin(t * Math.PI);
				engineCtx.fillRect(sx - w / 2, sy - t * p * SPARKLE_RISE - w / 2, w, w);
			}
		}
	}
}

function sparkleLair(l) {
	const s = (SPARKLE_LAIR * spriteSize()) / pixelSize / cam.zoom;
	// Up from the lair, around its sign
	engineAdd(new Sparkle(l.x * widthInPixels - s / 2, l.y * heightInPixels - s, s, s, ZONE_FADE_MS / 1000));
}

// Floating numbers fade out and shrink in the second half of their time
const FLOAT_TIME = 0.6; // seconds
const FLOAT_WHITE = 0.15;
const FLOAT_SIZE = 0.5; // sprite sizes
const FLOAT_GOLD_SIZE = 0.3;
const FLOAT_GOLD_TIME = 1.2;
const FLOAT_SPREAD = 0.5; // so numbers from quick hits don't land on top of each other

class FloatText extends Effect {
	constructor(o, text, pal, size = FLOAT_SIZE, life = FLOAT_TIME) {
		super(o, life);
		this.text = text;
		this.colour = palColour(pal, 0);
		this.size = size;
		this.ox = (random() - 0.5) * FLOAT_SPREAD;
		this.oy = (random() - 0.5) * FLOAT_SPREAD;
	}

	draw() {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			s = spriteSize(),
			f = clamp((2 * this.time) / this.life - 1);
		engineCtx.globalAlpha = 1 - f;
		hudText(
			this.text,
			sx + s * this.ox,
			sy + s * this.oy,
			s * this.size * (1 - f / 2),
			"center",
			this.time < FLOAT_WHITE ? "#fff" : this.colour,
			HUD_TEXT_OUTLINE
		);
		engineCtx.globalAlpha = 1;
	}
}
