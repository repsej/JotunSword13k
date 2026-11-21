/** @format */

// ---------- title screen ----------

let logo, logoShadow; // canvases with the logo at 1 pixel per tileset pixel

function titleStart() {
	logo = tileSprite(SPRITE_LOGO, 2).render(PAL_LOGO);
	logoShadow = tileSprite(SPRITE_LOGO, 2).render(["#0001", "#0001", "#0001"]); //  semi-transparent black
	engine.setBgFunction(titleDraw);
	islandPrepare(); // precalc the island light map now, not on the first game frame

	// Click, touch or any key starts the game
	onclick = onkeydown = () => {
		onclick = onkeydown = null;
		fadeScreen(gameStart);
	};
}

function titleDraw() {
	const ctx = engine.ctx;
	const w = engine.canvas.width;
	const h = engine.canvas.height;
	const t = engine.last / 1000; // seconds

	// Drifting fog noise. Whole pixel steps, so the fine grain moves along instead of flickering.
	for (let py = 0; py < h / PIXEL_SIZE; py++)
		for (let px = 0; px < w / PIXEL_SIZE; px++) drawFog(ctx, px, py, px + t, py - t / 2, 0.1);

	// Logo, scaled up in whole pixels
	const s = Math.floor(Math.min(w / 40, h / 30));
	ctx.imageSmoothingEnabled = false; // reset when the canvas resizes, so set it every frame
	const x = (w - logo.width * s) / 2;
	const y = h * 0.4 - (logo.height * s) / 2;

	ctx.drawImage(logoShadow, x + s / 2, y + s / 2, logo.width * s, logo.height * s); // drop shadow, half a logo pixel down right
	ctx.drawImage(logo, x, y, logo.width * s, logo.height * s);

	ctx.textAlign = "center";
	ctx.fillStyle = "#aab";
	ctx.font = s * 1.2 + "px monospace";
	ctx.fillText("A 2027 Js13kGames entry by Jesper Rasmussen", w / 2, h * 0.75);

	if (t % 1 < 0.7) {
		ctx.fillStyle = "#fff";
		ctx.font = "bold " + s * 1.6 + "px monospace";
		ctx.fillText("Click to play", w / 2, h * 0.88);
	}
}
