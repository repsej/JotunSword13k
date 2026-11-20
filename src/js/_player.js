/** @format */

let zooms = [1, 2, 4];

class Player extends GameObject {
	constructor() {
		super(150, 125, tileSprite(SPRITE_PLAYER), PAL_FIRE);
		this.speed = 250;
		this.zoomLevel = 0;
	}

	update(dt, engine) {
		if (engine.keys["ArrowLeft"]) this.x -= this.speed * dt;
		if (engine.keys["ArrowRight"]) this.x += this.speed * dt;
		if (engine.keys["ArrowUp"]) this.y -= this.speed * dt;
		if (engine.keys["ArrowDown"]) this.y += this.speed * dt;

		if (engine.keyWasPressed("Enter")) {
			this.zoomLevel++;

			islandSetCam(this.x / 10, this.y / 10, zooms[this.zoomLevel % zooms.length]);
		}
	}
}
