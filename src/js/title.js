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
	const ctx = engineCtx;
	// Sets W and H too, so the turn-screen check in engineLoop sees the title's size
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
	ctx.globalAlpha = 0.1;
	drawPixels(ctx, img);
	ctx.globalAlpha = 1;

	const s = floor(min(W / 40, H / 30));
	const ls = s * (1 + titleAnim.boom / 2);
	const x = W / 2 - TILE_SIZE * ls; // 2 tiles wide
	const y = H * 0.4 - (TILE_SIZE * ls) / 2;

	drawTile(ctx, SPRITE_LOGO, PAL_BLACK, x + ls / 2, y + ls / 2, ls, 2);
	drawTile(ctx, SPRITE_LOGO, PAL_GOLD_BRIGHT, x, y, ls, 2);

	ctx.globalAlpha = titleAnim.boom && 1 - titleAnim.boom;
	drawTile(ctx, SPRITE_LOGO, PAL_HIT, x, y, ls, 2);
	ctx.globalAlpha = 1;

	hudText(ctx, "Js13kGames 2027 by Jesper Rasmussen", W / 2, H * 0.75, s * 0.9, "center", "#aab");
	if (VERSION) hudText(ctx, VERSION, s * 3, H * 0.9, s * 2, "center");

	if (localStorage[BEST_KEY]) hudText(ctx, "Best time " + templeTime(localStorage[BEST_KEY]), W / 2, H * 0.8, s);

	hudText(ctx, "m - toggle music", W / 2, H - s * 1.2, s * 0.9, "center", "#aab");
	if (DEBUG) {
		hudText(ctx, titleDebugClear, W / 2, H - s * 4, s * 0.9, "center", "#aab");
		hudText(ctx, titleDebugOpenAll, W / 2, H - s * 2.6, s * 0.9, "center", "#aab");
	}

	if (t % 1 < 0.7) hudText(ctx, titleText, W / 2, H * 0.88, s * 1.2);
}
