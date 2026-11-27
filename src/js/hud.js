/** @format */

// Drawn over everything during the game (not on the title screen): the gold counter in the top right corner,
// the feedback message in the bottom centre, and the texts in a temple (temple.js).
// The feedback message helps the player along. The last one stays, until the next or a screen change clears it.
// Damage shows as numbers floating up from the creature (FloatText), in its palette's colour.
const FLOAT_TIME = 1; // seconds a floating number lives. It rises half a sprite and fades out in the second half.

let hudMessage = "";

/** Shows the feedback message (until the next one, or a screen change) */
function hudSay(text) {
	hudMessage = text;
}

/**
 * Text with a hard drop shadow (or a black outline), so it reads on light ground like snow.
 * size = the font size in canvas pixels.
 */
function hudText(ctx, text, x, y, size, align = "center", colour = "#fff", outline = 0) {
	ctx.font = "bold " + size + "px monospace";
	ctx.textAlign = align;
	ctx.fillStyle = ctx.strokeStyle = "#000";
	ctx.lineWidth = size / 5;
	ctx.lineJoin = "round";
	if (outline) ctx.strokeText(text, x, y);
	else ctx.fillText(text, x + size / 8, y + size / 8);
	ctx.fillStyle = colour;
	ctx.fillText(text, x, y);
}

/** A number floating up from creature o (e.g. damage), in the light colour of palette pal */
class FloatText {
	constructor(o, text, pal) {
		this.x = o.x;
		this.y = o.y;
		this.text = text;
		this.colour = PALETTES[pal][0];
		this.time = 0;
	}

	update(dt) {
		if ((this.time += dt) > FLOAT_TIME) engine.objects = engine.objects.filter((o) => o != this);
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y),
			s = spriteScale() * TILE_SIZE,
			t = this.time / FLOAT_TIME;
		ctx.globalAlpha = clamp(2 - 2 * t);
		hudText(ctx, this.text, sx, sy - s * (0.5 + t / 2), s / 3, "center", this.colour, 1);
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

	templeTextDraw(ctx, s);

	hudText(ctx, hudMessage, W / 2, H - s * 0.8, s / 2);
}
