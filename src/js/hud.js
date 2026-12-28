/** @format */

const HUD_TEXT = 1.3;
const HUD_CORNER = 1.5; // icons from the screen's corners, clear of a phone's rounded ones
// hudDrawText modes
const HUD_TEXT_OUTLINE = 1; // thicker
const HUD_TEXT_SHADOW = 2; // with a thinner outline

let hudMessage = "";

function hudSay(text) {
	hudMessage = text;
}

function hudGetIconSize() {
	return screenShortSide / 15;
}

/** @param {CanvasTextAlign} [align] */
function hudDrawText(text, x, y, size, align = "center", colour = "#fff", mode = HUD_TEXT_SHADOW) {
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
	const icon = hudGetIconSize(),
		corner = icon * HUD_CORNER;
	if (!musicOn) {
		drawTile(SPRITE_MUSIC, PAL_BROWN, corner, corner, icon);
		drawTile(SPRITE_OFF, PAL_RED, corner, corner, icon);
	}
	if (!player) return;
	const dropShadow = icon / 10;

	drawTile(SPRITE_GOLD, PAL_BLACK, screenWidth - corner + dropShadow, corner + dropShadow, icon);
	drawTile(SPRITE_GOLD, PAL_GOLD, screenWidth - corner, corner, icon);

	hudDrawText(player.gold, screenWidth - corner - icon * 0.7, corner + icon * 0.4, icon * 0.8, "right");
	if (player.winTime)
		hudDrawText(
			"WILD" + (DEBUG ? " " + player.wild : ""),
			corner - icon / 2,
			screenHeight - corner + icon / 2,
			icon * 0.8,
			"left"
		);

	if (player.place == PLACE_TEMPLE && camIsAtLair()) templeDraw(player.lair);

	hudDrawText(hudMessage, screenWidth / 2, screenHeight - icon * 0.8, icon / 2);
}
