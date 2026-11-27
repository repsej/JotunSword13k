/** @format */

// Particles: bursts of big square pixels from a spot, each one of the palette's three shades.
// Normal bursts fly out, slow to a stop and shrink away (gold, lairs showing up ...).
// Falling bursts (hits, deaths) jump up, fall with gravity and land around the creature's feet, lie there for a
// while, then shrink away.
const BURST_TIME = 0.5; // seconds a burst lasts
const BURST_PIXEL = 1.5; // size of a particle at the start, in sprite pixels
const BURST_FALL_TIME = 1.5; // seconds a falling burst lasts. Its particles shrink away in the last BURST_TIME.
const BURST_GRAVITY = 12; // sprite sizes per second squared
const BURST_HIT = 8; // most particles from a hit (taking all the creature's health). Fewer for less.
const BURST_DEATH = 12; // particles when a monster dies,
const BURST_DEATH_HP = 4; // plus this many each time its max health doubles over MONSTER_HP
const BURST_DEATH_REACH = 0.6; // how far out they fly,
const BURST_DEATH_HIGH = 1.5; // and how high they jump (see Burst), times the monster's size

class Burst extends Effect {
	/**
	 * n particles in palette pal from creature o (or anything with a world x, y), reach sprite sizes out.
	 * fall: they jump up about fall / 3 sprite sizes high and fall to the ground (0 = they don't fall).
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
				vy = -Math.sqrt(fall) * (2 + Math.random() * 2),
				ground = (0.2 + Math.random() * 0.3) * fall; // below the centre, around the feet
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

/** Falling burst for a hit of damage on creature o: more and faster particles the bigger share of its health it takes */
function burstHit(o, damage) {
	const f = Math.min(1, damage / o.maxHp);
	const r = o.size * (0.3 + 0.5 * f);
	engine.add(new Burst(o, o.pal, Math.ceil(BURST_HIT * f), r, r));
}

/** Falling burst for monster m dying: bigger the more health it had */
function burstDeath(m) {
	const n = BURST_DEATH + BURST_DEATH_HP * Math.max(0, Math.log2(m.maxHp / MONSTER_HP));
	engine.add(new Burst(m, m.pal, Math.round(n), BURST_DEATH_REACH * m.size, BURST_DEATH_HIGH * m.size));
}

const SPARKLE_COUNT = 60; // white particles over a zone being revealed
const SPARKLE_RISE = 8; // how far each rises, in sprite pixels

/** White particles over all of zone i while its fog fades: each pops up at a random moment, rises a bit and shrinks */
class Sparkle extends Effect {
	constructor(i) {
		super({ x: 0, y: 0 }, ZONE_FADE_MS / 1000);
		// Each: world x, y somewhere in the zone, and when it starts (share of the time)
		this.parts = [...Array(SPARKLE_COUNT)].map(() => [
			((i % GRID) + Math.random()) * (widthInPixels / GRID),
			(Math.floor(i / GRID) + Math.random()) * (heightInPixels / GRID),
			Math.random() / 2,
		]);
	}

	draw(ctx) {
		const p = spriteScale();
		ctx.fillStyle = "#fff";
		for (const [x, y, start] of this.parts) {
			const t = (this.time / this.life - start) * 2; // 0 -> 1 over half the time, from its start
			if (t > 0 && t < 1) {
				const [sx, sy] = islandWorldToScreen(x, y),
					w = p * BURST_PIXEL * Math.sin(t * Math.PI); // grows, then shrinks away
				ctx.fillRect(sx - w / 2, sy - t * p * SPARKLE_RISE - w / 2, w, w);
			}
		}
	}
}
