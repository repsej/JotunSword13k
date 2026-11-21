/** @format */

// ---------- title screen ----------

let logo; // canvas with the logo at 1 pixel per tileset pixel

function titleStart() {
	logo = tileSprite(SPRITE_LOGO, 2).render(PAL_LOGO);
	engine.setBgFunction(titleDraw);

	onclick = () => {
		onclick = null;
		gameStart();
	};
}

function titleDraw() {
	const ctx = engine.ctx;
	const w = engine.canvas.width;
	const h = engine.canvas.height;
	const t = engine.last / 1000; // seconds

	// Drifting fog noise. Whole pixel steps, so the fine grain moves along instead of flickering.
	for (let py = 0; py < h / PIXEL_SIZE; py++)
		for (let px = 0; px < w / PIXEL_SIZE; px++) drawFog(ctx, px, py, px + Math.floor(t * 4), py + Math.floor(t), 1);

	// Logo, scaled up in whole pixels
	const s = Math.floor(Math.min(w / 40, h / 30));
	ctx.imageSmoothingEnabled = false; // reset when the canvas resizes, so set it every frame
	ctx.drawImage(logo, (w - logo.width * s) / 2, h * 0.4 - (logo.height * s) / 2, logo.width * s, logo.height * s);

	ctx.textAlign = "center";
	ctx.fillStyle = "#aab";
	ctx.font = s * 1.2 + "px monospace";
	ctx.fillText("A Js13kGames entry by Jesper Rasmussen", w / 2, h * 0.75);

	if (t % 1 < 0.7) {
		ctx.fillStyle = "#fff";
		ctx.font = "bold " + s * 1.6 + "px monospace";
		ctx.fillText("Click to play", w / 2, h * 0.88);
	}
}
