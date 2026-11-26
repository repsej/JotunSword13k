/** @format */

class Engine {
	constructor(canvas) {
		this.canvas = canvas;
		this.ctx = canvas.getContext("2d");

		this.resize();
		window.addEventListener("resize", () => this.resize());

		this.keys = {};
		this.keysLast = {};

		window.addEventListener("keydown", (e) => (this.keys[e.key] = true));

		window.addEventListener("keyup", (e) => (this.keys[e.key] = false));
		window.onblur = () => (this.keys = {}); // no keyup comes while another window has focus, so keys would stick

		// Last click/touch position in canvas pixels, and where it was dragged to while held.
		// Each is kept until something uses it and sets it to 0.
		/** @type {number[] | 0} */
		this.click = 0;
		/** @type {number[] | 0} */
		this.drag = 0;
		this.touch = false; // the last press was a finger, not a mouse or pen
		canvas.onpointerdown = (e) => {
			this.click = [e.x, e.y];
			this.touch = e.pointerType == "touch";
		};
		canvas.onpointermove = (e) => e.buttons && (this.drag = [e.x, e.y]);
		canvas.oncontextmenu = (e) => e.preventDefault(); // a long press (touch) opens the context menu

		this.objects = [];

		this.last = 0;
		this.bgFunction = undefined;
		this.fade = undefined;
	}

	keyIsHeld(key) {
		return this.keys[key];
	}

	keyWasPressed(key) {
		return !this.keysLast[key] && this.keys[key];
	}

	resize() {
		this.canvas.width = window.innerWidth;
		this.canvas.height = window.innerHeight;
	}

	add(obj) {
		this.objects.push(obj);
	}

	start() {
		requestAnimationFrame(this.loop.bind(this));
	}

	loop(time) {
		const dt = Math.min(time - this.last, 50); // cap, so slow frames (e.g. building the light map) don't skip tweens
		this.last = time;

		tweenUpdate(dt);

		this.update(dt / 1000);
		this.render();

		musicUpdate();

		requestAnimationFrame(this.loop.bind(this));
	}

	update(dt) {
		for (const obj of this.objects) obj.update?.(dt, this);

		this.keysLast = { ...this.keys };
	}

	setBgFunction(bg) {
		this.bgFunction = bg;
	}

	render() {
		if (this.bgFunction) this.bgFunction();

		//this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

		// bg(this.ctx, this.canvas.width, this.canvas.height, this.bgSeed, 0);

		for (const obj of this.objects) obj.draw?.(this.ctx);
		hudDraw(this.ctx);

		// Fade overlay, 0 = clear, 1 = black
		if (this.fade) {
			this.ctx.globalAlpha = this.fade;
			this.ctx.fillStyle = "#000";
			this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
			this.ctx.globalAlpha = 1;
		}

		if (DEBUG) debugFps(this.ctx);
	}
}

// Fades to black, calls onBlack to switch screens, then fades back in.
// Eased, so it slows down into and out of black instead of bouncing off it at full speed.
function fadeScreen(onBlack, ms = 500) {
	tween(engine, "fade", 0, 1, ms, easeInOut, () => {
		onBlack();
		tween(engine, "fade", 1, 0, ms * 2, easeInOut);
	});
}
