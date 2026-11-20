/** @format */

class Player extends GameObject {
	constructor() {
		super(...islandPartCentre(START_PART), tileSprite(SPRITE_PLAYER), PAL_FIRE);
		this.speed = 250; // screen pixels per second
		this.zoomedIn = false;
		this.camPart = -1; // the part the camera is zoomed in on
	}

	update(dt, engine) {
		// Same speed on screen at every zoom level
		const step = (this.speed * dt) / PIXEL_SIZE / cam.zoom;

		let dx = 0;
		let dy = 0;
		if (engine.keys["ArrowLeft"]) dx -= step;
		if (engine.keys["ArrowRight"]) dx += step;
		if (engine.keys["ArrowUp"]) dy -= step;
		if (engine.keys["ArrowDown"]) dy += step;

		// Only walk on revealed parts. Each axis separately, so you can slide along a border.
		if (islandPartRevealed(islandPartAt(this.x + dx, this.y))) this.x += dx;
		if (islandPartRevealed(islandPartAt(this.x, this.y + dy))) this.y += dy;

		let part = islandPartAt(this.x, this.y);

		if (engine.keyWasPressed("Enter")) {
			this.zoomedIn = !this.zoomedIn;

			if (this.zoomedIn) {
				this.camPart = part;
				islandZoomToPart(part);
			} else {
				islandZoomOut();
			}
		}

		// Zoomed in and walked into another part: move the camera there
		if (this.zoomedIn && part != this.camPart) {
			this.camPart = part;
			islandZoomToPart(part);
		}
	}
}
