/** @format */

// ---------- title screen ----------

let logo, logoShadow, logoWhite; // canvases with the logo at 1 pixel per tileset pixel
const titleAnim = { boom: 0 }; // 0 -> 1 when clicked: the logo grows and flashes white
let titleText = "Click for sound";
let titleDebugClear = "c - clear savegame"; // debug only
let titleDebugOpenAll = "o - open all zones"; // debug only
let titleOpenAll; // debug only: "o" was pressed, so gameStart() opens all zones

// DEBUG is set by the dev page (index_dev.html). The zip build defines it as false, so uglify strips the debug code.

function titleStart() {
	logo = tileSprite(SPRITE_LOGO, 2).render(PAL_LOGO);
	logoShadow = tileSprite(SPRITE_LOGO, 2).render(["#0001", "#0001", "#0001"]); //  semi-transparent black
	logoWhite = tileSprite(SPRITE_LOGO, 2).render(["#eee", "#eee", "#eee"]);
	engine.setBgFunction(titleDraw);
	islandPrepare(); // precalc the island light map now, not on the first game frame

	// Debug: "c" clears the savegame. Runs before the title's own key handler (capture) and hides the key from it.
	// @ts-ignore
	if (DEBUG)
		addEventListener(
			"keydown",
			(e) => {
				if (engine.bgFunction != titleDraw) return;

				// Only a flag: gameStart() opens the zones after loading the save, which would otherwise undo it
				if (e.key == "o") {
					e.stopPropagation();
					titleOpenAll = 1;
					titleDebugOpenAll = "all zones will open";
				}

				if (e.key == "c") {
					e.stopPropagation();
					delete localStorage[SAVE_KEY];
					titleDebugClear = "savegame cleared";
				}
			},
			true
		);

	// Browsers block audio until the player clicks, touches or presses a key.
	// So the first one starts the music, the next one starts the game.
	onclick = onkeydown = () => {
		audioContext.resume();
		musicInit(0);
		sound_score.play();
		titleText = "Click to play";

		onclick = onkeydown = () => {
			onclick = onkeydown = null;
			fadeScreen(gameStart);
			sound_score.play();
			tween(titleAnim, "boom", 0, 5, 500, easeInOut);
		};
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

	// Logo, scaled up in whole pixels (until it grows when clicked)
	const s = Math.floor(Math.min(w / 40, h / 30));
	const ls = s * (1 + titleAnim.boom / 2); // logo scale
	ctx.imageSmoothingEnabled = false; // reset when the canvas resizes, so set it every frame
	const x = (w - logo.width * ls) / 2;
	const y = h * 0.4 - (logo.height * ls) / 2;

	ctx.drawImage(logoShadow, x + ls / 2, y + ls / 2, logo.width * ls, logo.height * ls); // drop shadow, half a logo pixel down right
	ctx.drawImage(logo, x, y, logo.width * ls, logo.height * ls);

	// White flash: full white right after the click, fading back to the logo colours
	ctx.globalAlpha = titleAnim.boom && 1 - titleAnim.boom;
	ctx.drawImage(logoWhite, x, y, logo.width * ls, logo.height * ls);
	ctx.globalAlpha = 1;

	ctx.textAlign = "center";
	ctx.fillStyle = "#aab";
	ctx.font = s * 1.2 + "px monospace";
	ctx.fillText("A 2027 Js13kGames entry by Jesper Rasmussen", w / 2, h * 0.75);

	// @ts-ignore
	if (DEBUG) {
		ctx.fillText(titleDebugClear, w / 2, h * 0.95);
		ctx.fillText(titleDebugOpenAll, w / 2, h * 0.97);
	}

	if (t % 1 < 0.7) {
		ctx.fillStyle = "#fff";
		ctx.font = "bold " + s * 1.6 + "px monospace";
		ctx.fillText(titleText, w / 2, h * 0.88);
	}
}
