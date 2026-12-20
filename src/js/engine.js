/** @format */

// Keys are keyCodes: fewer bytes than key names
const KEY_ESC = 27;
const KEY_SPACE = 32;
const KEY_LEFT = 37;
const KEY_UP = 38;
const KEY_RIGHT = 39;
const KEY_DOWN = 40;
const KEY_M = 77;
const TURN_DARK = 0.85; // the game dimmed behind "Turn screen"
// WASD walk too, and ZQSD for French keyboards (keyCodes follow the letter, not the key's place): W Z, A Q, S, D
const ENGINE_KEYS = { 87: KEY_UP, 90: KEY_UP, 65: KEY_LEFT, 81: KEY_LEFT, 83: KEY_DOWN, 68: KEY_RIGHT };

let screenWidth, screenHeight, screenShortSide; // canvas pixels

/** @type {HTMLCanvasElement} */
let engineCanvas;
/** @type {CanvasRenderingContext2D} */
let engineCtx;
let engineKeys = {};
let engineKeysLast = {};
// Canvas pixels. Kept until something uses it and sets it to 0.
/** @type {number[] | 0} */
let engineClick = 0;
// The joystick: where the press started, and where the pointer is. Both kept until released, as a finger held still
// sends no moves.
/** @type {number[] | 0} */
let engineHeld = 0;
/** @type {number[] | 0} */
let engineDrag = 0;
let engineTouch = false;
let engineKeyboard = false; // the last input was a key, not a click or tap
let engineObjects = [];
let engineLast = 0;
/** Set by the title and the game @type {(() => void) | undefined} */
let engineBgFunction;
// An object, as tween() needs one
const engineFade = { fade: 0 };

function engineRemove(obj) {
	engineObjects = engineObjects.filter((o) => o != obj);
}

/** @param {HTMLCanvasElement} canvas */
function engineInit(canvas) {
	engineCanvas = canvas;
	engineCtx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));

	engineResize();
	onresize = engineResize;

	window.addEventListener("keydown", (e) => {
		const key = ENGINE_KEYS[e.keyCode] || e.keyCode;
		// Only arrows: Cmd + arrow goes back or forward in the browser. Other keys stay the browser's (F12, Cmd+R).
		if (key >= KEY_LEFT && key <= KEY_DOWN) e.preventDefault();
		engineKeys[key] = engineKeyboard = true;
	});

	onkeyup = (e) => (engineKeys[ENGINE_KEYS[e.keyCode] || e.keyCode] = false);
	window.onblur = () => (engineKeys = {}); // no keyup comes while another window has focus

	canvas.onpointerdown = (e) => {
		engineClick = engineHeld = [e.x, e.y];
		engineTouch = e.pointerType == "touch";
		engineKeyboard = false;
	};
	// On the window, as the title uses the canvas's, and a release outside the canvas counts too
	onpointerup = () => (engineHeld = engineDrag = 0);
	canvas.onpointermove = (e) => {
		if (e.buttons) {
			engineDrag = [e.x, e.y];
			// Held with no press since the last release, like a finger still down when another lifts
			if (!engineHeld) engineHeld = engineDrag;
		}
	};
	canvas.oncontextmenu = (e) => e.preventDefault(); // a long press would open it
	canvas.ontouchstart = (e) => e.preventDefault(); // no iOS text selection, loupe or double-tap zoom
}

function engineKeyWasPressed(key) {
	return !engineKeysLast[key] && engineKeys[key];
}

function engineResize() {
	screenWidth = engineCanvas.width = innerWidth;
	screenHeight = engineCanvas.height = innerHeight;
	screenShortSide = min(screenWidth, screenHeight);
	engineCtx.imageSmoothingEnabled = false; // reset by every canvas resize
}

function engineAdd(obj) {
	engineObjects.push(obj);
}

function engineStart() {
	requestAnimationFrame(engineLoop);
}

/** @param {number} dt ms */
function engineUpdate(dt) {
	tweenUpdate(dt);
	for (const obj of engineObjects) obj.update?.(dt / 1000);
	engineKeysLast = { ...engineKeys };
}

function engineLoop(time) {
	const dt = AUTOPLAY && autoplayOn ? AUTOPLAY_DT : min(time - engineLast, 50), // so slow frames don't skip tweens
		// Portrait is too narrow to fight in: the sword only hits to the sides. Off in debug, for tall dev windows.
		turn = !DEBUG && screenHeight > screenWidth,
		paused = turn || (DEBUG && debugPause());
	// Paused, the clock stands still too, so blinking stops
	if (!paused) {
		engineLast = time;
		engineUpdate(dt);
		if (AUTOPLAY) autoplayFast(dt);
	}

	engineBgFunction?.();
	// All shadows first, then the creatures by their feet, the lowest in front. Effects stay on top.
	const depth = (o) => (o.feet ? o.y + (o.feet() * spriteSize()) / pixelSize / cam.zoom : 1e9);
	const shown = engineObjects.filter((o) => !o.isHidden?.());
	for (const obj of shown) obj.shadow?.();
	for (const obj of shown.sort((a, b) => depth(a) - depth(b))) obj.draw?.();
	hudDraw();

	const dark = max(engineFade.fade, turn ? TURN_DARK : 0);
	if (dark) {
		engineCtx.globalAlpha = dark;
		engineCtx.fillStyle = "#000";
		engineCtx.fillRect(0, 0, screenWidth, screenHeight);
		engineCtx.globalAlpha = 1;
	}

	if (turn) hudText("Turn screen", screenWidth / 2, screenHeight / 2, screenWidth / 12);
	if (AUTOPLAY) autoplayDraw();
	//if (DEBUG) debugFps();
	if (DEBUG)
		hudText(
			"1 tables, 2 stats, 3 win, 4 log, 5 voices, 6 saves, 7 autoplay on/off, 8 save, P pause",
			screenWidth / 2,
			screenShortSide / 30,
			screenShortSide / 60
		);
	if (DEBUG && debugPaused) hudText("PAUSE", screenWidth / 2, screenHeight / 2, screenShortSide / 10);

	if (!paused) musicUpdate();

	requestAnimationFrame(engineLoop);
}

// Eased, so it slows into and out of black instead of bouncing off it
function fadeScreen(onBlack, ms = 500) {
	tween(engineFade, "fade", 0, 1, ms, easeInOut, () => {
		onBlack();
		tween(engineFade, "fade", 1, 0, ms * 2, easeInOut);
	});
}
