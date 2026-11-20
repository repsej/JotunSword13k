/** @format */

let zooms = [1, 6];

class Player extends GameObject {
	constructor() {
		super(22.5, 20, tileSprite(SPRITE_PLAYER), PAL_FIRE);
		this.speed = 250; // screen pixels per second
		this.zoomLevel = 0;
	}

	update(dt, engine) {
		// Same speed on screen at every zoom level
		const step = (this.speed * dt) / PIXEL_SIZE / cam.zoom;

		if (engine.keys["ArrowLeft"]) this.x -= step;
		if (engine.keys["ArrowRight"]) this.x += step;
		if (engine.keys["ArrowUp"]) this.y -= step;
		if (engine.keys["ArrowDown"]) this.y += step;

		if (engine.keyWasPressed("Enter")) {
			this.zoomLevel++;

			// Centre the island camera on the player
			islandSetCam(this.x, this.y, zooms[this.zoomLevel % zooms.length]);
		}
	}
}
