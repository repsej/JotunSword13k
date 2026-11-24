/** @format */

// Drawn over everything during the game (not on the title screen): the gold counter in the top right corner.
let hudGoldCanvas;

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
}
