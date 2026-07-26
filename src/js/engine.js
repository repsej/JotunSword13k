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

		this.objects = [];

		this.last = 0;
		this.bgFunction = undefined;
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
		const dt = time - this.last;
		this.last = time;

		tweenUpdate(dt);

		this.update(dt / 1000);
		this.render();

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
	}
}
