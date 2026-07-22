/** @format */

class Engine {
	constructor(canvas) {
		this.canvas = canvas;
		this.ctx = canvas.getContext("2d");

		this.resize();
		window.addEventListener("resize", () => this.resize());

		this.keys = {};

		window.addEventListener("keydown", (e) => (this.keys[e.key] = true));
		window.addEventListener("keyup", (e) => (this.keys[e.key] = false));

		this.objects = [];

		this.last = 0;
		this.bgFunction = undefined;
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
		const dt = (time - this.last) / 1000;
		this.last = time;

		this.update(dt);
		this.render();

		requestAnimationFrame(this.loop.bind(this));
	}

	update(dt) {
		for (const obj of this.objects) obj.update?.(dt, this);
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
