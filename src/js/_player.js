/** @format */

// Fractions of the shorter screen side, so the game looks the same on every screen size, portrait or landscape
const PLAYER_SIZE = 0.15; // sprite height when zoomed in on a zone. On the overview map it's 2 / 3 of this.
const PLAYER_SPEED = 0.35; // per second, at every zoom level
const EDGE_CLICK = 0.1; // zoomed in, a click this close to the screen edge walks there and zooms out

// Where the player is (player.place). Later also home, smithy and magic shop.
const PLACE_OVERWORLD = 0; // the overview map. 0, so `if (this.place)` means zoomed in somewhere.
const PLACE_ZONE = 1; // zoomed in on a zone
const PLACE_LAIR = 2; // inside a lair

/** Canvas pixels per sprite pixel. Grows with the zoom up to the zone view (stays that size in a lair). */
function spriteScale() {
	return (PLAYER_SIZE * Math.min(W, H) * (Math.min(cam.zoom, GRID) + GRID)) / (2 * GRID) / TILE_SIZE;
}

class Player extends GameObject {
	constructor() {
		super(...islandZoneCentre(START_ZONE), tileSprite(SPRITE_PLAYER), PAL_FIRE);
		this.place = PLACE_OVERWORLD;
		this.camZone = -1; // the zone the camera is zoomed in on
		/** @type {(typeof lairs)[number] | 0 | undefined} */
		this.lair = 0; // the lair we're in, when place is PLACE_LAIR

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

		// Debug: "s" on the overview map picks a new random island (the light map rebuilds by itself when the seed changes)
		if (DEBUG && !this.place && engine.keyWasPressed("s")) {
			seed = Date.now();
			console.log("SEED: ", seed);
			lairs = [];
			lairsCreate();
		}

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
			else if (islandZoneRevealed(islandZoneAt(...target))) {
				this.target = target;
				this.dir = target[0] < this.x ? -1 : 1;
				this.leave = this.place && (cx < m || cy < m || cx > W - m || cy > H - m);
			}
			engine.click = 0;
		}

		if (action) {
			if (this.place == PLACE_OVERWORLD) {
				this.place = PLACE_ZONE;
				this.camZone = islandZoneAt(this.x, this.y);
				islandZoomToZone(this.camZone);
			} else if (lairLit) {
				this.place = PLACE_LAIR;
				lairEnter((this.lair = lairLit));
				// Stand on the lair, or we could be outside its zoomed in view and leave it again right away
				this.x = lairLit.x * widthInPixels;
				this.y = lairLit.y * heightInPixels;
				this.target = 0;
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

		// In a lair and walking off the screen: back to the zone view
		if (this.place == PLACE_LAIR) {
			if (leave || lairOutside(this.lair, this.x + dx, this.y + dy)) {
				this.place = PLACE_ZONE;
				islandSetCam(...islandZoneCentre(this.camZone), GRID);
			}
		}
		// Zoomed in and walking off the edge of the zone: zoom out
		else if (this.place == PLACE_ZONE && (leave || islandZoneAt(this.x + dx, this.y + dy) != this.camZone)) {
			this.place = PLACE_OVERWORLD;
			islandZoomOut();
			// Dev: leaving a zone clears it and opens the next, so you don't have to do its lairs
			if (DEBUG) islandClearZone(this.camZone);
		}

		const oldX = this.x;
		const oldY = this.y;

		// Only walk on revealed zones. Each axis separately, so you can slide along a border.
		if (islandZoneRevealed(islandZoneAt(this.x + dx, this.y))) this.x += dx;
		if (islandZoneRevealed(islandZoneAt(this.x, this.y + dy))) this.y += dy;
		if (this.x == oldX && this.y == oldY) this.target = 0; // blocked, give up

		// Find and light up lairs. Only in the zone view, so never while inside a lair.
		lairLit = 0;
		if (this.place == PLACE_ZONE) lairsFind(this.x, this.y);
	}

	draw(ctx) {
		const [sx, sy] = islandWorldToScreen(this.x, this.y);
		const attacking = this.attackTime > 0;
		const scale = (this.scale = spriteScale());

		ctx.save();

		// Small cross on the ground where the player is walking to, in sprite pixels
		if (this.target) {
			const [cx, cy] = islandWorldToScreen(...this.target);
			ctx.save();
			ctx.translate(cx, cy);
			ctx.scale(scale, scale);
			ctx.strokeStyle = this.leave && this.place ? "#f00b" : "#fffa"; // red = leave the zone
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
