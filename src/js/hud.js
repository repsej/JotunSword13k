/** @format */

// Floating numbers fade out and shrink in the second half of their time
const FLOAT_TIME = 0.6; // seconds
const FLOAT_WHITE = 0.15;
const FLOAT_SIZE = 0.5; // sprite sizes
const FLOAT_GOLD_SIZE = 0.3;
const FLOAT_GOLD_TIME = 1.2;
const FLOAT_SPREAD = 0.3; // so numbers from quick hits don't land on top of each other

const HUD_TEXT = 1.3;

let hudMessage = "";

function hudSay(text) {
	hudMessage = text;
}

/** outline: a thicker outline and no drop shadow */
function hudText(ctx, text, x, y, size, align = "center", colour = "#fff", outline = 0) {
	size *= HUD_TEXT;
	ctx.font = "bold " + size + "px Courier New,monospace";
	ctx.textAlign = align;
	ctx.strokeStyle = "#000";
	ctx.lineJoin = "round";
	ctx.lineWidth = size / (outline ? 5 : 10);
	// The shadow is outlined too, so it's as big as the text
	for (const d of outline ? [0] : [size / 8, 0]) {
		ctx.fillStyle = d ? "#000" : colour;
		ctx.strokeText(text, x + d, y + d);
		ctx.fillText(text, x + d, y + d);
	}
}

class Effect {
	constructor(o, life) {
		this.x = o.x;
		this.y = o.y;
		this.life = life;
		this.time = 0;
	}

	update(dt) {
		if ((this.time += dt) > this.life) engineRemove(this);
	}
}

class FloatText extends Effect {
	constructor(o, text, pal, size = FLOAT_SIZE, life = FLOAT_TIME) {
		super(o, life);
		this.text = text;
		this.colour = PALETTES[pal][0];
		this.size = size;
		this.ox = (random() - 0.5) * FLOAT_SPREAD;
		this.oy = (random() - 0.5) * FLOAT_SPREAD;
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			s = spriteScale() * TILE_SIZE,
			f = clamp((2 * this.time) / this.life - 1);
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

	const s = min(W, H) / 15; // icon size
	const dropShadow = s / 10;

	drawTile(ctx, SPRITE_GOLD, PAL_BLACK, W - s * 1.5 + dropShadow, s / 2 + dropShadow, s / TILE_SIZE);
	drawTile(ctx, SPRITE_GOLD, PAL_GOLD, W - s * 1.5, s / 2, s / TILE_SIZE);

	hudText(ctx, player.gold, W - s * 1.7, s * 1.4, s * 0.8, "right");
	if (player.won) hudText(ctx, "WILD", s / 2, s * 1.4, s * 0.8, "left");

	templeButtonsDraw(ctx);
	templeTextDraw(ctx, s);

	hudText(ctx, hudMessage, W / 2, H - s * 0.8, s / 2);

	if (!musicOn) {
		drawTile(ctx, SPRITE_MUSIC, PAL_BROWN, s * 0.5, s * 0.5, s / TILE_SIZE);
		drawTile(ctx, SPRITE_CROSS, PAL_BROWN, s * 0.5, s * 0.5, s / TILE_SIZE);
	}
}
