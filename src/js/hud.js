/** @format */

const HUD_TEXT = 1.3;
const HUD_CORNER = 1.5; // icons from the screen's corners, clear of a phone's rounded ones
// hudText modes
const HUD_TEXT_OUTLINE = 1; // thicker
const HUD_TEXT_SHADOW = 2; // with a thinner outline

let hudMessage = "";

function hudSay(text) {
	hudMessage = text;
}

// 5x5 pixel letters: 0-9, A-Z, then FONT_SYMBOLS. One base 32 digit per row, top row first, its lowest bit the left pixel.
const FONT =
	"ehhhe4644evgv1vvgvgvhhvggv1fgfv1vhvvggggvhvhvvhvgvvhvhhfhfhfv111vfhhhfv1v1vv1v11v1phvhhvhhv444vggghvh979h1111vhrlhhhjlphvhhhvvhv11vhlpvvhv9hv1vgvv4444hhhhvhhha4hhlrhha4ahhhv44v842v0000000e0044v44g8421000040004204040c444c644464v444";
const FONT_SYMBOLS = " -+/.,:()\u2020"; // after 0-9 and A-Z

/** @param {CanvasTextAlign} [align] */
function hudText(text, x, y, size, align = "center", colour = "#fff", mode = HUD_TEXT_SHADOW) {
	const p = Math.round(size / 8);
	text = (text + "").toUpperCase();
	x = Math.round(x - text.length * p * (align == "center" ? 3 : align == "right" ? 6 : 0));
	y = Math.round(y);
	// First black and bigger: the outline, wider down to the right for the shadow
	for (const d of [mode, 0]) {
		engineCtx.fillStyle = d ? "#000" : colour;
		[...text].forEach((c, i) => {
			const symbol = FONT_SYMBOLS.indexOf(c),
				g = symbol < 0 ? parseInt(c, 36) : 36 + symbol,
				o = d ? 1 : 0,
				w = d ? d + 2 : 1;
			for (let px = 0; px < 5; px++)
				for (let py = 0; py < 5; py++)
					if ((parseInt(FONT[g * 5 + py], 32) >> px) & 1)
						engineCtx.fillRect(x + (i * 6 + px - o) * p, y + (py - 5 - o) * p, w * p, w * p);
		});
	}
}

function hudDraw() {
	const icon = screenShortSide / 15,
		corner = icon * HUD_CORNER;
	if (!musicOn) {
		drawTile(SPRITE_MUSIC, PAL_BROWN, corner, corner, icon);
		drawTile(SPRITE_OFF, PAL_RED, corner, corner, icon);
	}
	if (!player) return;
	const dropShadow = icon / 10;

	drawTile(SPRITE_GOLD, PAL_BLACK, screenWidth - corner + dropShadow, corner + dropShadow, icon);
	drawTile(SPRITE_GOLD, PAL_GOLD, screenWidth - corner, corner, icon);

	hudText(player.gold, screenWidth - corner - icon * 0.7, corner + icon * 0.4, icon * 0.8, "right");
	if (player.won)
		hudText(
			"WILD" + (DEBUG ? " " + player.wild : ""),
			corner - icon / 2,
			screenHeight - corner + icon / 2,
			icon * 0.8,
			"left"
		);

	templeButtonsDraw();
	templeTextDraw(icon);

	hudText(hudMessage, screenWidth / 2, screenHeight - icon * 0.8, icon / 2);
}
