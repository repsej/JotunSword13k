/** @format */

// Drawn over everything during the game (not on the title screen): the gold counter in the top right corner,
// the combat log in the bottom left (a terminal of short lived lines), and the texts in a temple.
const HUD_LOG_LINES = 6; // most lines shown
const HUD_LOG_TIME = 3; // seconds a line lives. It fades out in the last second.
/** @type {[string, number][]} [text, time added in ms] */
let hudLog = [];

/** Adds a line to the combat log */
function hudSay(text) {
	hudLog.push([text, engine.last]);
}

/** White text with a hard drop shadow, so it reads on light ground like snow. size = the font size in canvas pixels. */
function hudText(ctx, text, x, y, size, align = "center") {
	ctx.font = "bold " + size + "px monospace";
	ctx.textAlign = align;
	ctx.fillStyle = "#000";
	ctx.fillText(text, x + size / 8, y + size / 8);
	ctx.fillStyle = "#fff";
	ctx.fillText(text, x, y);
}

/** @param {CanvasRenderingContext2D} ctx */
function hudDraw(ctx) {
	if (!player) return;

	const s = Math.min(W, H) / 15; // icon size, and the text height
	const dropShadow = s / 10; // for the gold counter

	drawTile(ctx, SPRITE_GOLD, PAL_BLACK, W - s * 1.5 + dropShadow, s / 2 + dropShadow, s / TILE_SIZE);
	drawTile(ctx, SPRITE_GOLD, PAL_GOLD, W - s * 1.5, s / 2, s / TILE_SIZE);

	hudText(ctx, player.gold, W - s * 1.7, s * 1.4, s * 0.8, "right");

	// In a temple once zoomed in: its name and stat level at the top (under the gold counter), the price under the altar
	const t = player.lair;
	if (t.temple && monstersShown()) {
		const [name] = STATS[t.stat];
		hudText(ctx, "Temple of " + name, W / 2, s * 3, s * 0.8);
		hudText(ctx, "Your current " + name.toLowerCase() + " is " + player.lvl[t.stat], W / 2, s * 3.8, s / 2);
		hudText(ctx, "Donate " + templePrice(t) + " gold to improve", W / 2, H * (0.5 + ALTAR_DOWN) + s * 2, s / 2);
	}

	// Combat log: newest line at the bottom
	hudLog = hudLog.filter(([, time]) => engine.last - time < HUD_LOG_TIME * 1000).slice(-HUD_LOG_LINES);
	const h = s / 2; // line height
	ctx.font = h * 0.8 + "px monospace";
	ctx.textAlign = "left";
	hudLog.forEach(([text, time], i) => {
		const y = H - h * (hudLog.length - i + 0.5);
		ctx.globalAlpha = clamp(HUD_LOG_TIME - (engine.last - time) / 1000);
		ctx.fillStyle = "#000a";
		ctx.fillRect(h / 2, y - h * 0.8, ctx.measureText(text).width + h / 2, h);
		ctx.fillStyle = "#8f8";
		ctx.fillText(text, h * 0.75, y);
	});
	ctx.globalAlpha = 1;
}
