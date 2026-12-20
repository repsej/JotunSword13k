/** @format */

const HUD_TEXT = 1.3;
// hudText modes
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
		engineCtx.strokeText(text, x + d, y + d);
		engineCtx.fillText(text, x + d, y + d);
	}
}

function hudDraw() {
	const icon = screenShortSide / 15;
	if (!musicOn) {
		drawTile(SPRITE_MUSIC, PAL_BROWN, icon, icon, icon);
		drawTile(SPRITE_OFF, PAL_RED, icon, icon, icon);
	}
	if (!player) return;
	const dropShadow = icon / 10;
	const drag = engineDrag;
	if (drag) {
		const [hx, hy] = /** @type {number[]} */ (engineHeld);
		drawTile(SPRITE_MARK, PAL_GREY, hx, hy, JOYSTICK_FULL * 2 * screenShortSide);
		drawTile(SPRITE_MARK, PAL_GREY, drag[0], drag[1], icon);
	}

	drawTile(SPRITE_GOLD, PAL_BLACK, screenWidth - icon + dropShadow, icon + dropShadow, icon);
	drawTile(SPRITE_GOLD, PAL_GOLD, screenWidth - icon, icon, icon);

	hudText(player.gold, screenWidth - icon * 1.7, icon * 1.4, icon * 0.8, "right");
	if (player.won)
		hudText("WILD" + (DEBUG ? " " + player.wild : ""), icon / 2, screenHeight - icon / 2, icon * 0.8, "left");

	templeButtonsDraw();
	templeTextDraw(icon);

	hudText(hudMessage, screenWidth / 2, screenHeight - icon * 0.8, icon / 2);
}
