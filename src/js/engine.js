/** @format */

// Keys are keyCodes: fewer bytes than key names
const KEY_ESC = 27;
const KEY_SPACE = 32;
const KEY_LEFT = 37;
const KEY_UP = 38;
const KEY_RIGHT = 39;
const KEY_DOWN = 40;
const KEY_M = 77;
// WASD walk too, and ZQSD for French keyboards (keyCodes follow the letter, not the key's place): W Z, A Q, S, D
const ENGINE_KEYS = { 87: KEY_UP, 90: KEY_UP, 65: KEY_LEFT, 81: KEY_LEFT, 83: KEY_DOWN, 68: KEY_RIGHT };

function engineRemove(obj) {
	engine.objects = engine.objects.filter((o) => o != obj);
}

class Engine {
	constructor(canvas) {
		this.canvas = canvas;
		this.ctx = canvas.getContext("2d");

		this.resize();
		onresize = () => this.resize();

		this.keys = {};
		this.keysLast = {};

		window.addEventListener("keydown", (e) => {
			const key = ENGINE_KEYS[e.keyCode] || e.keyCode;
			// Only arrows: Cmd + arrow goes back or forward in the browser. Other keys stay the browser's (F12, Cmd+R).
			if (key >= KEY_LEFT && key <= KEY_DOWN) e.preventDefault();
			this.keys[key] = true;
		});

		onkeyup = (e) => (this.keys[ENGINE_KEYS[e.keyCode] || e.keyCode] = false);
		window.onblur = () => (this.keys = {}); // no keyup comes while another window has focus

		// Canvas pixels. Kept until something uses it and sets it to 0.
		/** @type {number[] | 0} */
		this.click = 0;
		/** @type {number[] | 0} */
		this.drag = 0;
		this.touch = false;
		canvas.onpointerdown = (e) => {
			this.click = [e.x, e.y];
			this.touch = e.pointerType == "touch";
		};
		canvas.onpointermove = (e) => e.buttons && (this.drag = [e.x, e.y]);
		canvas.oncontextmenu = (e) => e.preventDefault(); // a long press would open it
		canvas.ontouchstart = (e) => e.preventDefault(); // no iOS text selection, loupe or double-tap zoom

		this.objects = [];

		this.last = 0;
		this.fade = undefined;
	}

	keyWasPressed(key) {
		return !this.keysLast[key] && this.keys[key];
	}

	resize() {
		this.canvas.width = window.innerWidth;
		this.canvas.height = window.innerHeight;
		this.ctx.imageSmoothingEnabled = false; // reset by every canvas resize
	}

	add(obj) {
		this.objects.push(obj);
	}

	start() {
		requestAnimationFrame(this.loop.bind(this));
	}

	loop(time) {
		const dt = min(time - this.last, 50), // so slow frames don't skip tweens
			// Portrait is too narrow to fight in: the sword only hits to the sides. Off in debug, for tall dev windows.
			paused = (!DEBUG && H > W) || (DEBUG && debugPause(this));
		// Paused, the clock stands still too, so blinking stops
		if (!paused) {
			this.last = time;
			tweenUpdate(dt);
			this.update(dt / 1000);
		}
		this.render();

		if (!paused) musicUpdate();

		requestAnimationFrame(this.loop.bind(this));
	}

	update(dt) {
		for (const obj of this.objects) obj.update?.(dt, this);

		this.keysLast = { ...this.keys };
	}

	render() {
		this.bgFunction?.();

		for (const obj of this.objects) obj.draw?.(this.ctx);
		hudDraw(this.ctx);

		if (this.fade) {
			this.ctx.globalAlpha = this.fade;
			this.ctx.fillStyle = "#000";
			this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
			this.ctx.globalAlpha = 1;
		}

		if (!DEBUG && H > W) hudText(this.ctx, "Turn screen", W / 2, H / 2, W / 12);
		if (DEBUG) debugFps(this.ctx);
		if (DEBUG && debugPaused) hudText(this.ctx, "PAUSE", W / 2, H / 2, min(W, H) / 10);
	}
}

// Eased, so it slows into and out of black instead of bouncing off it
function fadeScreen(onBlack, ms = 500) {
	tween(engine, "fade", 0, 1, ms, easeInOut, () => {
		onBlack();
		tween(engine, "fade", 1, 0, ms * 2, easeInOut);
	});
}
