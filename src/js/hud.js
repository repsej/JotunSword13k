/** @format */

// Floating numbers fade out and shrink in the second half of their time
const FLOAT_TIME = 0.6; // seconds
const FLOAT_WHITE = 0.15;
const FLOAT_SIZE = 0.5; // sprite sizes
const FLOAT_GOLD_SIZE = 0.3;
const FLOAT_GOLD_TIME = 1.2;
const FLOAT_SPREAD = 0.5; // so numbers from quick hits don't land on top of each other

const HUD_TEXT = 1.3;
// hudText modes
const HUD_TEXT_PLAIN = 0;
const HUD_TEXT_OUTLINE = 1; // thicker
const HUD_TEXT_SHADOW = 2; // with a thinner outline

let hudMessage = "";

function hudSay(text) {
	hudMessage = text;
}

/** @param {CanvasTextAlign} [align] */
function hudText(text, x, y, size, align = "center", colour = "#fff", mode = HUD_TEXT_SHADOW) {
	size *= HUD_TEXT;
	engineCtx.font = "bold " + size + "px Courier New,monospace";
	engineCtx.textAlign = align;
	engineCtx.strokeStyle = "#000";
	engineCtx.lineJoin = "round";
	engineCtx.lineWidth = size / (mode == HUD_TEXT_OUTLINE ? 5 : 10);
	// The shadow is outlined too, so it's as big as the text
	for (const d of mode == HUD_TEXT_SHADOW ? [size / 8, 0] : [0]) {
		engineCtx.fillStyle = d ? "#000" : colour;
		if (mode) engineCtx.strokeText(text, x + d, y + d);
		engineCtx.fillText(text, x + d, y + d);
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

function hudDraw() {
	const icon = screenShortSide / 15;
	if (!musicOn) {
		drawTile(SPRITE_MUSIC, PAL_BROWN, icon, icon, icon);
		drawTile(SPRITE_OFF, PAL_RED, icon, icon * 1.2, icon);
	}
	if (!player) return;
	const dropShadow = icon / 10;

	drawTile(SPRITE_GOLD, PAL_BLACK, screenWidth - icon + dropShadow, icon + dropShadow, icon);
	drawTile(SPRITE_GOLD, PAL_GOLD, screenWidth - icon, icon, icon);

	hudText(player.gold, screenWidth - icon * 1.7, icon * 1.4, icon * 0.8, "right");
	if (player.won) hudText("WILD", icon / 2, screenHeight - icon / 2, icon * 0.8, "left");

	templeButtonsDraw();
	templeTextDraw(icon);

	hudText(hudMessage, screenWidth / 2, screenHeight - icon * 0.8, icon / 2);
}
