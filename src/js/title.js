/** @format */

const titleAnim = { boom: 0 }; // 0 -> 1 when clicked
let titleText = "Click to focus";
let titleDebugClear = "c - clear savegame";
let titleDebugOpenAll = "o - open all zones";
let titleOpenAll;

function titleStart() {
	engineBgFunction = titleDraw;
	// The light map takes about a second. Delayed so the title shows first, not a blank page (a requestAnimationFrame
	// would still run before the first frame).
	setTimeout(islandPrepare, 99);

	if (AUTOPLAY) autoplayListen();

	// Capture, so it runs before the title's own key handler
	if (DEBUG)
		addEventListener(
			"keydown",
			(e) => {
				if (engineBgFunction != titleDraw) return;
				// Before focus they give focus too, like every key. After it they mustn't start the game.
				const stop = () => titleText != "Click to focus" && e.stopPropagation();

				// Only a flag: loading the save would undo it
				if (e.key == "o") {
					stop();
					titleOpenAll = 1;
					titleDebugOpenAll = "all zones will open";
				}

				if (e.key == "c") {
					stop();
					delete localStorage[SAVE_KEY];
					titleDebugClear = "savegame cleared";
				}
			},
			true
		);

	// Browsers block audio until the first click, so that one starts the music and the next the game. On the canvas,
	// as iOS doesn't send taps on it to window. Pointerup, as the canvas cancels touches, so taps send no click.
	const canvas = engineCanvas;
	canvas.onpointerup = onkeydown = () => {
		audioContext.resume();
		musicInit(0);
		sound_ping.play();
		titleText = "Click to play";

		canvas.onpointerup = onkeydown = (/** @type {any} */ e) => {
			if (e.keyCode == KEY_M) return musicToggle();
			canvas.onpointerup = onkeydown = null;
			fadeScreen(gameStart);
			sound_ping.play();
			tween(titleAnim, "boom", 0, 5, 500, easeInOut);
		};
	};
}

function titleDraw() {
	islandSize();
	const t = engineLast / 1000;

	// Drawn faintly over the last frame without clearing, so it blends into soft trails
	const img = islandPixels();
	for (let py = 0; py < img.height; py++)
		for (let px = 0; px < img.width; px++) {
			const i = (py * img.width + px) * 4;
			img.data.set(fogColor(px + t, py - t / 2), i);
			img.data[i + 3] = 255;
		}
	engineCtx.globalAlpha = 0.1;
	drawPixels(img);
	engineCtx.globalAlpha = 1;

	const s = floor(min(screenWidth / 40, screenHeight / 30));
	const ls = s * (1 + titleAnim.boom / 2);
	const x = screenWidth / 2,
		y = screenHeight * 0.4,
		size = TILE_SIZE * ls;

	drawTile(SPRITE_LOGO, PAL_BLACK, x + ls / 2, y + ls / 2, size, 1, 1, 2);
	drawTile(SPRITE_LOGO, PAL_GOLD_BRIGHT, x, y, size, 1, 1, 2);

	engineCtx.globalAlpha = titleAnim.boom && 1 - titleAnim.boom;
	drawTile(SPRITE_LOGO, PAL_HIT, x, y, size, 1, 1, 2);
	engineCtx.globalAlpha = 1;

	hudText("Js13kGames 2027 by Jesper Rasmussen", screenWidth / 2, screenHeight * 0.75, s * 0.9, "center", "#aab");
	if (VERSION) hudText(VERSION, s * 3, screenHeight * 0.9, s * 2, "center");

	if (localStorage[BEST_KEY])
		hudText("Best time " + templeTime(localStorage[BEST_KEY]), screenWidth / 2, screenHeight * 0.8, s);

	hudText("m - toggle music", screenWidth / 2, screenHeight - s * 1.2, s * 0.9, "center", "#aab");
	if (DEBUG) {
		hudText(titleDebugClear, screenWidth / 2, screenHeight - s * 4, s * 0.9, "center", "#aab");
		hudText(titleDebugOpenAll, screenWidth / 2, screenHeight - s * 2.6, s * 0.9, "center", "#aab");
	}

	if (t % 1 < 0.7) hudText(titleText, screenWidth / 2, screenHeight * 0.88, s * 1.2);
}
