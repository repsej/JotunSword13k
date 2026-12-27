/** @format */

// Bursts are pixels of the creature's sprite, in its colours. Each is a small creature of its own, so the engine gives
// it a shadow and sorts it by depth. They land around the creature's feet, lie there a while and fade out.

// Seconds each pixel lives
const BURST_TIME_MIN = 4;
const BURST_TIME_MAX = 10;

const BURST_FADE = 2; // last seconds of a pixel's life

const BURST_SHADOW = 1.5; // times the pixel's size
const BURST_SHADOW_THIN = 3; // how fast it gets more transparent with height. One sprite size up it's 1 / (1 + this).

const BURST_GRAVITY = 12; // sprite sizes per second squared
const BURST_HIT = 10; // for a hit taking all the health

const BURST_DEATH_REACH = 0.6; // times the monster's size
const BURST_DEATH_HIGH = 1.2;

const SPARKLE_DENSITY = 10; // per 100 x 100 screen pixels
const SPARKLE_LIFE = 0.2; // seconds
const SPARKLE_PIXEL = 1; // sprite pixels
const SPARKLE_RISE = 2; // sprite pixels
const SPARKLE_LAIR = 1.5; // sprite sizes

/**
 * n pixels of the sprite at random, or all of them if n is 0. reach: sprite sizes out. fall: how high they jump.
 * @param {Creature} o
 */
function burst(o, pal, n = 8, reach = 1, fall = reach) {
	// Column by column
	const tile = o.tile * TILE_SIZE * TILE_SIZE,
		solid = [...Array(TILE_SIZE * TILE_SIZE).keys()].filter((i) => +TILESET[tile + i]);
	for (const i of n ? [...Array(n)].map(() => solid[floor(random() * solid.length)]) : solid)
		engineAdd(new Particle(o, i, paletteGetColour(pal, +TILESET[tile + i] - 1), reach, fall));
}

/** x and y are its spot on the ground, up its height in sprite sizes */
class Particle extends Creature {
	constructor(o, i, colour, reach, fall) {
		const world = getSpriteSize() / pixelSize / cam.zoom, // world pixels per sprite size
			size = o.size / TILE_SIZE,
			a = random() * 7,
			r = reach * (0.3 + random() * 0.7) * world;
		// Flipped as Creature.draw flips it. The ground isn't o.getFeetOffset(), as a missile's are far down.
		super(
			o.x + (7 - floor(i / TILE_SIZE)) * o.dir * size * world,
			o.y + (o.size / 2) * world,
			0,
			0,
			size * BURST_SHADOW
		);
		this.colour = colour;
		this.up = (TILE_SIZE - 0.5 - (i % TILE_SIZE)) * size;
		this.vx = Math.cos(a) * r * 2;
		this.vy = Math.sin(a) * r; // half as far, as the ground is seen at an angle
		this.vz = Math.sqrt(fall) * (2 + random() * 2);
		this.life = rand(BURST_TIME_MIN, BURST_TIME_MAX);
	}

	update(dt) {
		this.life -= dt;
		if (this.life < 0) engineRemove(this);
		if (this.up > 0) {
			this.x += this.vx * dt;
			this.y += this.vy * dt;
			this.vz -= BURST_GRAVITY * dt;
			this.up = max(0, this.up + this.vz * dt);
		}
		this.shadowAlpha = min(1, this.life / BURST_FADE) / (1 + this.up * BURST_SHADOW_THIN);
	}

	draw() {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			s = getSpriteSize(),
			w = (s * this.size) / BURST_SHADOW; // size is the shadow's
		engineCtx.globalAlpha = min(1, this.life / BURST_FADE);
		engineCtx.fillStyle = this.colour;
		// Landed, it stands on the middle of its shadow
		engineCtx.fillRect(sx - w / 2, sy + (this.getFeetOffset() - this.up) * s - w, w, w);
		engineCtx.globalAlpha = 1;
	}
}

/** Bigger the more of its health it takes */
function burstHit(o, damage) {
	const f = min(1, damage / o.maxHp);
	const r = o.size * (0.3 + 0.5 * f);
	burst(o, o.pal, Math.ceil(BURST_HIT * f), r, r);
}

function burstDeath(m) {
	burst(m, m.pal, 0, BURST_DEATH_REACH * m.size, BURST_DEATH_HIGH * m.size);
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
		const p = getSpriteSize() / TILE_SIZE;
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
	const s = (SPARKLE_LAIR * getSpriteSize()) / pixelSize / cam.zoom;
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
		this.colour = paletteGetColour(pal, 0);
		this.size = size;
		this.ox = (random() - 0.5) * FLOAT_SPREAD;
		this.oy = (random() - 0.5) * FLOAT_SPREAD;
	}

	draw() {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			s = getSpriteSize(),
			f = clamp((2 * this.time) / this.life - 1);
		engineCtx.globalAlpha = 1 - f;
		hudDrawText(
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
