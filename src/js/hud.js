/** @format */

// Drawn over everything during the game (not on the title screen): the gold counter in the top right corner,
// and the combat log in the bottom left: a terminal of short lived lines.
let hudGoldCanvas;
const HUD_LOG_LINES = 6; // most lines shown
const HUD_LOG_TIME = 3; // seconds a line lives. It fades out in the last second.
/** @type {[string, number][]} [text, time added in ms] */
let hudLog = [];

/** Adds a line to the combat log */
function hudSay(text) {
	hudLog.push([text, engine.last]);
}

/** @param {CanvasRenderingContext2D} ctx */
function hudDraw(ctx) {
	if (!player) return;
	hudGoldCanvas ||= tileSprite(SPRITE_GOLD).render(PAL_GOLD);

	const s = Math.min(W, H) / 20; // icon size, and the text height
	ctx.imageSmoothingEnabled = false;
	ctx.drawImage(hudGoldCanvas, W - s * 1.5, s / 2, s, s);
	ctx.font = "bold " + s * 0.8 + "px monospace";
	ctx.textAlign = "right";
	ctx.fillStyle = "#fff";
	ctx.fillText(player.gold, W - s * 1.7, s * 1.25);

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
