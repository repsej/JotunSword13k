/** @format */

// ---------- title screen ----------

const titleAnim = { boom: 0 }; // 0 -> 1 when clicked: the logo grows and flashes white
let titleText = "Click for sound";
let titleDebugClear = "c - clear savegame"; // debug only
let titleDebugOpenAll = "o - open all zones"; // debug only
let titleOpenAll; // debug only: "o" was pressed, so gameStart() opens all zones

// DEBUG is set by the dev page (index_dev.html). The zip build defines it as false, so uglify strips the debug code.

function titleStart() {
	engine.setBgFunction(titleDraw);
	// Precalc the island light map now, not on the first game frame. It takes about a second, so after a short delay:
	// the title shows first, instead of a blank page. (A requestAnimationFrame would still run before the first frame.)
	setTimeout(islandPrepare, 99);

	// Debug: "c" clears the savegame. Runs before the title's own key handler (capture) and hides the key from it.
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
		sound_ping.play();
		titleText = "Click to play";

		onclick = onkeydown = () => {
			onclick = onkeydown = null;
			fadeScreen(gameStart);
			sound_ping.play();
			tween(titleAnim, "boom", 0, 5, 500, easeInOut);
		};
	};
}

function titleDraw() {
	const ctx = engine.ctx;
	const w = engine.canvas.width;
	const h = engine.canvas.height;
	const t = engine.last / 1000; // seconds

	// Drifting fog noise, at 0.1 alpha over the last frame (no clear), so it blends into soft trails
	const img = islandPixels();
	for (let py = 0; py < img.height; py++)
		for (let px = 0; px < img.width; px++) {
			const i = (py * img.width + px) * 4;
			img.data.set(fogColor(px + t, py - t / 2), i);
			img.data[i + 3] = 255;
		}
	ctx.globalAlpha = 0.1;
	drawPixels(ctx, img);
	ctx.globalAlpha = 1;

	// Logo, scaled up in whole pixels (until it grows when clicked)
	const s = Math.floor(Math.min(w / 40, h / 30));
	const ls = s * (1 + titleAnim.boom / 2); // logo scale
	const x = w / 2 - TILE_SIZE * ls; // the logo is 2 tiles wide
	const y = h * 0.4 - (TILE_SIZE * ls) / 2;

	drawTile(ctx, SPRITE_LOGO, PAL_LOGO_SHADOW, x + ls / 2, y + ls / 2, ls, 2); // drop shadow, half a logo pixel down right
	drawTile(ctx, SPRITE_LOGO, PAL_LOGO, x, y, ls, 2);

	// White flash: full white right after the click, fading back to the logo colours
	ctx.globalAlpha = titleAnim.boom && 1 - titleAnim.boom;
	drawTile(ctx, SPRITE_LOGO, PAL_WHITE, x, y, ls, 2);
	ctx.globalAlpha = 1;

	ctx.textAlign = "center";
	ctx.fillStyle = "#aab";
	ctx.font = s * 1.2 + "px Courier New,monospace";
	ctx.fillText("A 2027 Js13kGames entry by Jesper Rasmussen", w / 2, h * 0.75);

	if (DEBUG) {
		ctx.fillText(titleDebugClear, w / 2, h * 0.95);
		ctx.fillText(titleDebugOpenAll, w / 2, h * 0.97);
	}

	if (t % 1 < 0.7) {
		ctx.fillStyle = "#fff";
		ctx.font = "bold " + s * 1.6 + "px Courier New,monospace";
		ctx.fillText(titleText, w / 2, h * 0.88);
	}
}
