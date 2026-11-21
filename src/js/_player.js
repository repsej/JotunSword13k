/** @format */

class Player extends GameObject {
	constructor() {
		super(...islandPartCentre(START_PART), tileSprite(SPRITE_PLAYER), PAL_FIRE);
		this.speed = 250; // screen pixels per second
		this.zoomedIn = false;
		this.camPart = -1; // the part the camera is zoomed in on

		this.idleCanvas = this.canvas;
		this.attackCanvas = tileSprite(SPRITE_PLAYER_ATTACK).render(PAL_FIRE, 10);
		this.attackTime = 0; // seconds left of the current attack
		this.dir = 1; // 1 = facing right, -1 = facing left
		this.swordSize = 1; // sword scale, can grow later
	}

	update(dt, engine) {
		// Same speed on screen at every zoom level
		const step = (this.speed * dt) / PIXEL_SIZE / cam.zoom;

		let dx = 0;
		let dy = 0;
		if (engine.keyWasPressed("ArrowLeft")) this.dir = -1;
		if (engine.keyWasPressed("ArrowRight")) this.dir = 1;
		if (engine.keys["ArrowLeft"]) dx -= step;
		if (engine.keys["ArrowRight"]) dx += step;

		if (engine.keyWasPressed(" ") && this.attackTime <= 0) this.attackTime = 1;
		this.attackTime -= dt;
		this.canvas = this.attackTime > 0 ? this.attackCanvas : this.idleCanvas;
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
		// if (this.zoomedIn && part != this.camPart) {
		// 	this.zoomedIn = false;
		// 	islandZoomOut();
		// }
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y);
		const attacking = this.attackTime > 0;

		ctx.save();
		ctx.translate(Math.round(sx), Math.round(sy));
		ctx.scale(-this.dir * 10, 10); // the sprites face left, so flip when facing right. 1 unit = 1 sprite pixel.
		ctx.drawImage(this.canvas, -7.5, -7.5, 15, 15);

		// Sword in the raised hand while idle; during an attack it swings from up to straight forward
		ctx.translate(attacking ? -7 : -5, attacking ? -0.5 : -3);
		ctx.rotate(attacking ? (-Math.PI / 2) * 1 : 0);
		ctx.scale(this.swordSize, this.swordSize);
		for (const [colour, x, y, w, h] of SWORD_SHAPES) {
			ctx.fillStyle = colour;
			ctx.fillRect(x, y, w, h);
		}
		ctx.restore();
	}
}

// Sword drawn with primitives, in sprite pixels. Origin is the hand, pointing up.
const SWORD_SHAPES = [
	["#dde", -0.5, -9, 1, 8], // blade
	["#fff", -0.5, -9, 0.5, 8], // blade highlight
	["#b84", -2, -1, 4, 1], // crossguard
	["#642", -0.5, 0, 1, 2], // grip
];
