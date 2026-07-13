/** @format */

class Player extends GameObject {
	constructor() {
		super(150, 125, sprite, PAL_BLUE);
		this.speed = 250;
	}

	update(dt, engine) {
		if (engine.keys["ArrowLeft"]) this.x -= this.speed * dt;
		if (engine.keys["ArrowRight"]) this.x += this.speed * dt;
		if (engine.keys["ArrowUp"]) this.y -= this.speed * dt;
		if (engine.keys["ArrowDown"]) this.y += this.speed * dt;
	}
}
