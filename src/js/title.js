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
		soundPing();
		titleText = "Click to play";

		canvas.onpointerup = onkeydown = (/** @type {any} */ e) => {
			if (e.keyCode == KEY_M) return musicToggle();
			// Phones only: desktop players keep their window. iPhones can't, so it's undefined there.
			if (e.pointerType == "touch") document.body.requestFullscreen?.();
			canvas.onpointerup = null;
			onkeydown = engineKeyDown;
			fadeScreen(gameStart);
			soundPing();
			tween(titleAnim, "boom", 0, 5, 500, easeInOut);
		};
	};
}

function titleDraw() {
	islandUpdateSize();
	const t = engineLast / 1000;

	// Drawn faintly over the last frame without clearing, so it blends into soft trails
	engineCtx.globalAlpha = 0.1;
	drawPixels((x, y) => getFogColour(x + t, y - t / 2));
	engineCtx.globalAlpha = 1;

	const s = floor(min(screenWidth / 40, screenHeight / 30));
	const ls = s * (1 + titleAnim.boom / 2);
	const x = screenWidth / 2,
		y = screenHeight * 0.4,
		size = TILE_SIZE * ls;

	drawTile(SPRITE_LOGO, PAL_BLACK, x + ls / 2, y + ls / 2, size, 1, 1, 2);
	drawTile(SPRITE_LOGO, PAL_GOLD_BRIGHT, x, y, size, 1, 1, 2);

	engineCtx.globalAlpha = titleAnim.boom && 1 - titleAnim.boom;
	drawTile(SPRITE_LOGO, PAL_LOGO, x, y, size, 1, 1, 2);
	engineCtx.globalAlpha = 1;

	hudDrawText("A 13k JS Game by Jesper Rasmussen", screenWidth / 2, screenHeight * 0.75, s * 0.9, "center", "#aab");
	if (VERSION) hudDrawText(VERSION, s * 3, screenHeight * 0.9, s * 2, "center");

	if (localStorage[BEST_KEY])
		hudDrawText("Best time " + templeFormatTime(localStorage[BEST_KEY]), screenWidth / 2, screenHeight * 0.8, s);

	hudDrawText("m - toggle music", screenWidth / 2, screenHeight - s * 1.2, s * 0.9, "center", "#aab");
	if (DEBUG) {
		hudDrawText(titleDebugClear, screenWidth / 2, screenHeight - s * 4, s * 0.9, "center", "#aab");
		hudDrawText(titleDebugOpenAll, screenWidth / 2, screenHeight - s * 2.6, s * 0.9, "center", "#aab");
	}

	if (t % 1 < 0.7) hudDrawText(titleText, screenWidth / 2, screenHeight * 0.88, s * 1.2);
}
