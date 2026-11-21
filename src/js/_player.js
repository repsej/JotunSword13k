/** @format */

// Fractions of the shorter screen side, so the game looks the same on every screen size, portrait or landscape
const PLAYER_SIZE = 0.15; // sprite height when zoomed in on a part. On the overview map it's 2 / 3 of this.
const PLAYER_SPEED = 0.25; // per second, at every zoom level
const EDGE_CLICK = 0.1; // zoomed in, a click this close to the screen edge walks there and zooms out

class Player extends GameObject {
	constructor() {
		super(...islandPartCentre(START_PART), tileSprite(SPRITE_PLAYER), PAL_FIRE);
		this.zoomedIn = false;
		this.camPart = -1; // the part the camera is zoomed in on

		this.idleCanvas = this.canvas;
		this.attackCanvas = tileSprite(SPRITE_PLAYER_ATTACK).render(PAL_FIRE, 10);
		this.attackTime = 0; // seconds left of the current attack
		this.dir = 1; // 1 = facing right, -1 = facing left
		this.swordSize = 1; // sword scale, can grow later
		engine.click = 0; // ignore the title screen click
		/** @type {number[] | 0} world position to walk to (click/touch), 0 = none */
		this.target = 0;
	}

	update(dt, engine) {
		// Same speed on screen at every zoom level
		const step = (PLAYER_SPEED * Math.min(W, H) * dt) / PIXEL_SIZE / cam.zoom;

		// Action (Space or click/touch the player): attack, and zoom in when on the overview map
		let action = engine.keyWasPressed(" ");

		let dx = 0;
		let dy = 0;
		if (engine.keyWasPressed("ArrowLeft")) this.dir = -1;
		if (engine.keyWasPressed("ArrowRight")) this.dir = 1;
		if (engine.keys["ArrowLeft"]) dx -= step;
		if (engine.keys["ArrowRight"]) dx += step;
		if (engine.keys["ArrowUp"]) dy -= step;
		if (engine.keys["ArrowDown"]) dy += step;
		if (dx || dy) this.target = 0; // the keys cancel click-to-move

		if (engine.click) {
			const [sx, sy] = islandWorldToScreen(this.x, this.y);
			const [cx, cy] = engine.click;
			const target = islandScreenToWorld(cx, cy);
			const m = EDGE_CLICK * Math.min(W, H);

			if (Math.hypot(cx - sx, cy - sy) < this.scale * 8) action = true;
			// Click/touch a revealed spot to walk there
			else if (islandPartRevealed(islandPartAt(...target))) {
				this.target = target;
				this.dir = target[0] < this.x ? -1 : 1;
				this.leave = this.zoomedIn && (cx < m || cy < m || cx > W - m || cy > H - m);
			}
			engine.click = 0;
		}

		if (action) {
			if (!this.zoomedIn) {
				this.zoomedIn = true;
				this.camPart = islandPartAt(this.x, this.y);
				islandZoomToPart(this.camPart);
			}
			if (this.attackTime <= 0) {
				this.attackTime = 0.5;
				sound_score.play();
			}
		}
		this.attackTime -= dt;
		this.canvas = this.attackTime > 0 ? this.attackCanvas : this.idleCanvas;

		let leave = false; // arrived at an edge click
		if (this.target) {
			const tx = this.target[0] - this.x;
			const ty = this.target[1] - this.y;
			const f = Math.min(1, step / Math.hypot(tx, ty)); // 1 = arrives this frame
			dx = tx * f;
			dy = ty * f;
			if (f == 1) {
				this.target = 0;
				leave = this.leave;
			}
		}

		// Zoomed in and walking off the edge of the part: zoom out
		if (this.zoomedIn && (leave || islandPartAt(this.x + dx, this.y + dy) != this.camPart)) {
			this.zoomedIn = false;
			islandZoomOut();
		}

		const oldX = this.x;
		const oldY = this.y;

		// Only walk on revealed parts. Each axis separately, so you can slide along a border.
		if (islandPartRevealed(islandPartAt(this.x + dx, this.y))) this.x += dx;
		if (islandPartRevealed(islandPartAt(this.x, this.y + dy))) this.y += dy;
		if (this.x == oldX && this.y == oldY) this.target = 0; // blocked, give up
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y);
		const attacking = this.attackTime > 0;
		const scale = (this.scale = (PLAYER_SIZE * Math.min(W, H) * (cam.zoom + GRID)) / (2 * GRID) / 15); // canvas pixels per sprite pixel. Grows with the zoom.

		ctx.save();

		// Small cross on the ground where the player is walking to, in sprite pixels
		if (this.target) {
			const [cx, cy] = islandWorldToScreen(...this.target);
			ctx.save();
			ctx.translate(cx, cy);
			ctx.scale(scale, scale);
			ctx.strokeStyle = this.leave && this.zoomedIn ? "#f00b" : "#fffa"; // red = leave the part
			ctx.lineWidth = 0.8;
			ctx.beginPath();
			ctx.moveTo(-1.5, -1.5);
			ctx.lineTo(1.5, 1.5);
			ctx.moveTo(-1.5, 1.5);
			ctx.lineTo(1.5, -1.5);
			ctx.stroke();
			ctx.restore();
		}

		ctx.translate(Math.round(sx), Math.round(sy));
		ctx.scale(-this.dir * scale, scale); // the sprites face left, so flip when facing right. 1 unit = 1 sprite pixel.
		ctx.imageSmoothingEnabled = false; // reset when the canvas resizes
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
