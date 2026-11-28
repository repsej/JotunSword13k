/** @format */

// Drawn over everything during the game (not on the title screen): the gold counter in the top right corner,
// the feedback message in the bottom centre, and the texts in a temple (temple.js).
// The feedback message helps the player along. The last one stays, until the next or a screen change clears it.
// Damage shows as numbers floating up from the creature (FloatText), in its palette's colour.
// Seconds a floating number lives. It shows white for FLOAT_WHITE seconds, then stays still in
// its colour, and fades out and shrinks to half its size in the second half.
const FLOAT_TIME = 0.6;
const FLOAT_WHITE = 0.15;
const FLOAT_SIZE = 0.5; // font size at the start, in sprite sizes
const FLOAT_GOLD_SIZE = 0.3; // gold pickups: smaller,
const FLOAT_GOLD_TIME = 1.2; // and longer
const FLOAT_SPREAD = 0.3; // random offset from the creature, up to this many sprite sizes across

const HUD_TEXT = 1.3; // all texts are this much bigger than their given size

let hudMessage = "";

/** Shows the feedback message (until the next one, or a screen change) */
function hudSay(text) {
	hudMessage = text;
}

/**
 * Text with a black outline, so it reads on light ground like snow. Unless outline is set, the outline is thinner and
 * the text has a hard drop shadow. size = the font size in canvas pixels, before HUD_TEXT.
 */
function hudText(ctx, text, x, y, size, align = "center", colour = "#fff", outline = 0) {
	size *= HUD_TEXT;
	ctx.font = "bold " + size + "px Courier New,monospace";
	ctx.textAlign = align;
	ctx.strokeStyle = "#000";
	ctx.lineJoin = "round";
	ctx.lineWidth = size / (outline ? 5 : 10);
	// The shadow first (black, outlined too so it's as big as the text), then the text
	for (const d of outline ? [0] : [size / 8, 0]) {
		ctx.fillStyle = d ? "#000" : colour;
		ctx.strokeText(text, x + d, y + d);
		ctx.fillText(text, x + d, y + d);
	}
}

/** A short effect at the spot of creature o (world position). It goes away after life seconds. */
class Effect {
	constructor(o, life) {
		this.x = o.x;
		this.y = o.y;
		this.life = life;
		this.time = 0;
	}

	update(dt) {
		if ((this.time += dt) > this.life) engine.objects = engine.objects.filter((o) => o != this);
	}
}

/** A number at creature o (e.g. damage), in the light colour of palette pal */
class FloatText extends Effect {
	/** size = font size at the start, in sprite sizes. life = seconds it shows. */
	constructor(o, text, pal, size = FLOAT_SIZE, life = FLOAT_TIME) {
		super(o, life);
		this.text = text;
		this.colour = PALETTES[pal][0];
		this.size = size;
		// Random offset in sprite sizes, so numbers from quick hits don't land on top of each other
		this.ox = (Math.random() - 0.5) * FLOAT_SPREAD;
		this.oy = (Math.random() - 0.5) * FLOAT_SPREAD;
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			s = spriteScale() * TILE_SIZE,
			f = clamp((2 * this.time) / this.life - 1); // 0 in the first half, then 0 -> 1 while it fades and shrinks
		ctx.globalAlpha = 1 - f;
		hudText(
			ctx,
			this.text,
			sx + s * this.ox,
			sy - s * (0.5 + this.oy),
			s * this.size * (1 - f / 2),
			"center",
			this.time < FLOAT_WHITE ? "#fff" : this.colour,
			1
		);
		ctx.globalAlpha = 1;
	}
}

/** @param {CanvasRenderingContext2D} ctx */
function hudDraw(ctx) {
	if (!player) return;

	const s = Math.min(W, H) / 15; // icon size, and the text height
	const dropShadow = s / 10; // for the gold counter

	drawTile(ctx, SPRITE_GOLD, PAL_BLACK, W - s * 1.5 + dropShadow, s / 2 + dropShadow, s / TILE_SIZE);
	drawTile(ctx, SPRITE_GOLD, PAL_GOLD, W - s * 1.5, s / 2, s / TILE_SIZE);

	hudText(ctx, player.gold, W - s * 1.7, s * 1.4, s * 0.8, "right");

	templeAltarDraw(ctx);
	templeTextDraw(ctx, s);

	hudText(ctx, hudMessage, W / 2, H - s * 0.8, s / 2);
}
