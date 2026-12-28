/** @format */

// Keys are keyCodes: fewer bytes than key names
const KEY_ESC = 27;
const KEY_SPACE = 32;
const KEY_LEFT = 37;
const KEY_UP = 38;
const KEY_RIGHT = 39;
const KEY_DOWN = 40;
const KEY_0 = 48; // the other digits follow
const KEY_M = 77;
const KEY_P = 80;
const TURN_DARK = 0.85; // the game dimmed behind "Turn screen"

// The play room across is the same on every screen, as the sword only hits to the sides: wider screens get bigger sprites
const SCREEN_ASPECT = 2;
// WASD walk too, and ZQSD for French keyboards (keyCodes follow the letter, not the key's place): W Z, A Q, S, D
const ENGINE_KEYS = { 87: KEY_UP, 90: KEY_UP, 65: KEY_LEFT, 81: KEY_LEFT, 83: KEY_DOWN, 68: KEY_RIGHT };

const ISLAND_PIXELS = 90; // across the screen's shorter side, at any resolution
let widthInPixels, heightInPixels; // the island's, on the screen
let pixelSize; // screen pixels per island pixel, whole so they stay crisp

let screenWidth, screenHeight, screenShortSide, screenUnit; // canvas pixels. screenUnit sizes the game, the others the layout.

/** @type {HTMLCanvasElement} */
let engineCanvas;
/** @type {CanvasRenderingContext2D} */
let engineCtx;
let engineKeys = {};
let engineKeyPressed = 0; // until the next update
// Canvas pixels. Kept until something uses it and sets it to 0.
/** @type {number[] | 0} */
let engineClick = 0;
/** @type {number[] | 0} */
let engineDrag = 0;
let engineTouch = false;
let engineKeyboard = false; // the last input was a key, not a click or tap
let engineHeld = false;
let engineObjects = [];
let engineLast = 0;
/** Set by the title and the game @type {(() => void) | undefined} */
let engineBgFunction;
let engineFade = 0; // 1 is black

function engineRemove(obj) {
	engineObjects = engineObjects.filter((o) => o != obj);
}

/** The window's onkeydown once the game starts: until then the title has its own */
function engineKeyDown(e) {
	const key = ENGINE_KEYS[e.keyCode] || e.keyCode;
	// Only arrows: Cmd + arrow goes back or forward in the browser. Other keys stay the browser's (F12, Cmd+R).
	if (key >= KEY_LEFT && key <= KEY_DOWN) e.preventDefault();
	if (!engineKeys[key]) engineKeyPressed = key;
	engineKeys[key] = engineKeyboard = true;
}

/** @param {HTMLCanvasElement} canvas */
function engineInit(canvas) {
	engineCanvas = canvas;
	engineCtx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));

	engineResize();
	onresize = engineResize;

	onkeyup = (e) => (engineKeys[ENGINE_KEYS[e.keyCode] || e.keyCode] = false);
	window.onblur = () => (engineKeys = {}); // no keyup comes while another window has focus

	canvas.onpointerdown = (e) => {
		engineClick = [e.x, e.y];
		engineTouch = e.pointerType == "touch";
		engineHeld = true;
		engineKeyboard = false;
	};
	// On the window, as the title uses the canvas's, and a release outside the canvas counts too
	onpointerup = () => (engineHeld = false);
	canvas.onpointermove = (e) => {
		if (e.buttons) engineDrag = [e.x, e.y];
	};
	canvas.oncontextmenu = (e) => e.preventDefault(); // a long press would open it
	canvas.ontouchstart = (e) => e.preventDefault(); // no iOS text selection, loupe or double-tap zoom
}

function engineKeyWasPressed(key) {
	return engineKeyPressed == key;
}

function engineResize() {
	screenWidth = engineCanvas.width = innerWidth;
	screenHeight = engineCanvas.height = innerHeight;
	screenShortSide = min(screenWidth, screenHeight);
	screenUnit = screenWidth / SCREEN_ASPECT;
	pixelSize = max(1, Math.round(screenShortSide / ISLAND_PIXELS));
	widthInPixels = screenWidth / pixelSize;
	heightInPixels = screenHeight / pixelSize;
	engineCtx.imageSmoothingEnabled = false; // reset by every canvas resize
}

function engineAdd(obj) {
	engineObjects.push(obj);
}

function engineStart() {
	requestAnimationFrame(engineLoop);
}

/** On for the first half of every period. Stands still while paused. */
function engineIsBlinkOn(ms) {
	return engineLast % ms < ms / 2;
}

/** @param {number} dt ms */
function engineUpdate(dt) {
	tweenUpdate(dt);
	for (const obj of engineObjects) obj.update?.(dt / 1000);
	engineKeyPressed = 0;
}

function engineLoop(time) {
	const dt = AUTOPLAY && autoplayOn ? AUTOPLAY_DT : min(time - engineLast, 50), // so slow frames don't skip tweens
		// Portrait is too narrow to fight in: the sword only hits to the sides. Off in debug, for tall dev windows.
		turn = !DEBUG && screenHeight > screenWidth,
		paused = turn || (DEBUG && debugUpdatePause());
	// Paused, the clock stands still too, so blinking stops
	if (!paused) {
		engineLast = time;
		engineUpdate(dt);
		if (AUTOPLAY) autoplayRunUpdates(dt);
	}

	engineBgFunction?.();
	// All shadows first, then the creatures by their feet, the lowest in front. Effects stay on top.
	const depth = (o) => (o.getFeetOffset ? islandWorldToScreen(o.x, o.y)[1] + o.getFeetOffset() * getSpriteSize() : 1e9);
	const shown = engineObjects.filter((o) => !o.isHidden?.());
	for (const obj of shown) obj.castShadow?.();
	for (const obj of shown.sort((a, b) => depth(a) - depth(b))) obj.draw?.();
	hudDraw();

	const dark = max(engineFade, turn ? TURN_DARK : 0);
	if (dark) {
		engineCtx.globalAlpha = dark;
		engineCtx.fillStyle = "#000";
		engineCtx.fillRect(0, 0, screenWidth, screenHeight);
		engineCtx.globalAlpha = 1;
	}

	if (turn) hudDrawText("Turn screen", screenWidth / 2, screenHeight / 2, screenWidth / 12);
	if (AUTOPLAY) autoplayDraw();
	if (DEBUG && debugFpsOn) debugDrawFps();
	if (DEBUG)
		hudDrawText(
			"1 tables, 2 stats, 3 win, 4 log, 5 voices, 6 saves, 7 autoplay on/off, 8 save, 9 fps, P pause",
			screenWidth / 2,
			screenShortSide / 30,
			screenShortSide / 60
		);
	if (DEBUG && debugPaused) hudDrawText("PAUSE", screenWidth / 2, screenHeight / 2, screenShortSide / 10);

	if (!paused) musicUpdate();

	requestAnimationFrame(engineLoop);
}

// Eased, so it slows into and out of black instead of bouncing off it
function fadeScreen(onBlack, ms = 500) {
	tween(ms, (t) => {
		engineFade = easeInOut(t);
		if (t < 1) return;
		onBlack();
		tween(ms * 2, (t) => {
			engineFade = easeInOut(1 - t);
		});
	});
}
