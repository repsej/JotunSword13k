/** @format */

// Sizes are fractions of the shorter screen side, so portrait and landscape look the same
const PLAYER_SIZE = 0.15; // zoomed in on a zone
const EDGE_CLICK = 0.1;
const TOUCH_LIFT = 5; // sprite pixels, so the finger doesn't cover the player
const PLAYER_SAFE = 1; // seconds
const PLAYER_LAIR_START = 0.3; // left of the lair's centre, away from the monsters. 0.5 = the screen edge.
const SWING_TIME = 0.5; // seconds
// Top of the grip, in sprite pixels from the sprite's centre: [in front, down]
const SWORD_HAND_IDLE = [2.5, -5];
const SWORD_HAND = [8, 0.5]; // attack
// Hit circles along the blade, in sprite pixels from the hand. Both scale with Reach, so the hit area follows the drawn sword.
const SWORD_HITS = [2, 4, 6, 8];
const SWORD_RADIUS = 0.15; // sprite sizes
const PLAYER_DEATH = 1.5; // seconds
const PLAYER_BURST = 60;
const PLAYER_BURST_REACH = 1.5;
const PLAYER_BURST_HIGH = 3;

// 0 for the overview map, so `if (this.place)` means zoomed in. PLACE_LAIR and up are inside player.lair.
const PLACE_OVERWORLD = 0;
const PLACE_ZONE = 1;
const PLACE_LAIR = 2;
const PLACE_TEMPLE = 3;
const PLACE_HOME = 4;

// Levels (player.lvl) start at 0 but are shown as 1. Temple realms are 1-9 in REVEAL_ORDER.
/** @type {[string, number, number, number, number][]} */
// prettier-ignore
const STATS = [
	// name, start value, gain per level, temple realm, gold per level
	["Strength", 10, 5, 1, 100],
	["Health", 50, 50, 2, 100],
	["Movement", 0.3, 0.025, 3, 100], // screen sides per second
	["Length", 1, 0.5, 4, 100], // of the sword
	["Fury", 1.5, 0.1, 5, 100], // attacks per second
	["Luck", 1, 0.05, 6, 100], // see GOLD_CHANCE
	["Healing", 0, 0.5, 7, 100], // max health per second, in percent
];
const STAT_STRENGTH = 0;
const STAT_HEALTH = 1;
const STAT_AGILITY = 2;
const STAT_REACH = 3;
const STAT_HASTE = 4;
const STAT_LUCK = 5;
const STAT_HEALING = 6;

function playerStat(i) {
	return STATS[i][1] + STATS[i][2] * player.lvl[i];
}

/** Canvas pixels per sprite pixel. Stops growing at the zone view. */
function spriteScale() {
	return (PLAYER_SIZE * Math.min(W, H) * (Math.min(cam.zoom, GRID) + GRID)) / (2 * GRID) / TILE_SIZE;
}

/** What's left and what the temples got, worked out from the levels so it survives a reload */
function playerGoldTotal() {
	return STATS.reduce((sum, stat, i) => sum + (stat[4] * player.lvl[i] * (player.lvl[i] + 1)) / 2, player.gold);
}

class Player extends Creature {
	constructor() {
		super(...islandZoneCentre(START_ZONE), SPRITE_PLAYER, PAL_PLAYER);
		this.place = PLACE_OVERWORLD;
		this.camZone = -1;
		/** @type {Lair} 0 outside. Typed without the 0, so its properties can be read. */
		this.lair = /** @type {any} */ (0);

		this.attackTime = 0;
		this.swing = 0; // so a swing hits each monster only once
		this.hits = 0; // monsters hit by this swing
		this.lvl = [0, 0, 0, 0, 0, 0, 0];
		this.attackWait = 0;
		this.dying = 0;
		this.gold = 0;
		this.time = 0; // seconds played
		this.won = 0; // time of the first visit to the Temple of Victory
		/** @type {number[]} per monster type: a bit for each version killed (Temple of Knowledge) */
		this.killed = JSON.parse(localStorage[BOOK_KEY] || "[]");
		engine.click = 0; // the title screen click
	}

	update(dt, engine) {
		super.update(dt);
		this.time += dt;

		// The flash also keeps the monsters from hurting it while dying
		if (!this.hp && !this.dying) {
			this.dying = this.flash = PLAYER_DEATH;
			this.attackTime = 0; // update stops here while dying, so the swing would keep hitting
			this.tile = SPRITE_PLAYER;
			sound_explode.play();
			engine.add(new Burst(this, this.pal, PLAYER_BURST, PLAYER_BURST_REACH, PLAYER_BURST_HIGH));
			hudSay("You died");
		}
		if (this.dying) {
			this.dying = Math.max(0, this.dying - dt);
			if (!this.dying) {
				this.hp = this.maxHp;
				if (this.place == PLACE_LAIR) this.leaveLair();
			}
			return;
		}
		this.hp = Math.min(this.maxHp, this.hp + (this.maxHp * playerStat(STAT_HEALING) * dt) / 100);

		const zooming = islandZooming();
		const step = zooming ? 0 : creatureStep(playerStat(STAT_AGILITY), dt);
		const fighting = this.place == PLACE_LAIR;

		let action = engine.keyWasPressed(" ");

		if (DEBUG && engine.keyWasPressed("g")) this.gold += 500;
		if (DEBUG && engine.keyWasPressed("h")) this.hit(10);
		if (DEBUG && engine.keyWasPressed("l")) debugTablesNext();
		if (DEBUG && engine.keyWasPressed("2")) debugStatsToggle();
		if (DEBUG && engine.keyWasPressed("1")) debugWin();
		if (DEBUG && engine.keyWasPressed("3")) debugStatsLog();
		if (engine.keyWasPressed("m")) musicToggle();

		let dx = 0;
		let dy = 0;
		// Holding Space keeps the facing, so you can back away while still hitting what's in front
		if (!engine.keys[" "]) {
			if (engine.keys["ArrowLeft"]) this.dir = -1;
			if (engine.keys["ArrowRight"]) this.dir = 1;
		}
		if (engine.keys["ArrowLeft"]) dx -= step;
		if (engine.keys["ArrowRight"]) dx += step;
		if (engine.keys["ArrowUp"]) dy -= step;
		if (engine.keys["ArrowDown"]) dy += step;
		if (dx || dy) this.target = 0;

		// Dragging keeps the facing, so you can walk around while hacking at a group of monsters
		if (zooming) engine.click = engine.drag = 0;
		const click = engine.click;
		if (click || engine.drag) {
			const [sx, sy] = islandWorldToScreen(this.x, this.y);
			const [cx, cy] = click || engine.drag;
			const m = EDGE_CLICK * Math.min(W, H);
			// Only a click on the edge leaves. A drag keeps it, as a tap jitters a little.
			const leave = (click || this.leave) && this.place && (cx < m || cy < m || cx > W - m || cy > H - m);
			// The feet walk to the click, but not when leaving
			const lift = leave ? 0 : TILE_SIZE / 2 + (engine.touch ? TOUCH_LIFT : 0);
			const ty = cy - lift * spriteScale();
			const target = islandScreenToWorld(cx, ty);

			if (click && !fighting && Math.hypot(cx - sx, ty - sy) < spriteScale() * 8) action = true;
			if (islandZoneRevealed(islandZoneAt(...target))) {
				this.target = target;
				if (click) this.dir = target[0] < this.x ? -1 : 1;
				this.leave = leave;
				this.lift = lift;
			}
			engine.click = engine.drag = 0;
		}

		if (action) {
			if (!fighting && this.attackTime <= 0) this.attack();
			if (this.place == PLACE_OVERWORLD) {
				this.place = PLACE_ZONE;
				this.camZone = islandZoneAt(this.x, this.y);
				islandZoomToZone(this.camZone);
				templeLogZone(this.camZone);
				camSwoosh(sound_enter);
			} else if (this.place >= PLACE_TEMPLE) {
				templePress();
			} else if (lairLit) {
				const l = lairLit,
					x = l.x * widthInPixels,
					y = l.y * heightInPixels,
					// Temples and home: stays where it was next to it, on the screen, as the camera zooms in
					near = GRID / LAIR_ZOOM;
				lairEnter(l);
				camSwoosh(sound_enter);
				if (l.temple) {
					this.x = x + (this.x - x) * near;
					this.y = y + (this.y - y) * near;
				} else {
					this.x = x - (PLAYER_LAIR_START / LAIR_ZOOM) * widthInPixels;
					this.y = y;
					this.dir = 1;
				}
				this.target = 0;
			}
		}
		this.attackWait -= dt;
		if (this.place == PLACE_LAIR && camZoomedToLair() && monstersAlive() && this.attackWait <= 0) {
			this.attack();
			this.attackWait = 1 / playerStat(STAT_HASTE);
		}
		this.attackTime -= dt;
		this.tile = this.attackTime > 0 ? SPRITE_PLAYER_ATTACK : SPRITE_PLAYER;

		let leave = false;
		if (this.target) {
			let arrived;
			[dx, dy, arrived] = this.stepToTarget(step);
			leave = arrived && this.leave;
		}
		if (!zooming && engine.keyWasPressed("Escape")) leave = true;

		if (this.place >= PLACE_LAIR) {
			if (leave || lairOutside(this.lair, this.x + dx, this.y + dy)) this.leaveLair();
		} else if (this.place == PLACE_ZONE && (leave || islandZoneAt(this.x + dx, this.y + dy) != this.camZone)) {
			this.place = PLACE_OVERWORLD;
			islandZoomOut();
			camSwoosh(sound_leave);
		}

		const oldX = this.x;
		const oldY = this.y;

		// Each axis separately, so you can slide along a border
		if (islandZoneRevealed(islandZoneAt(this.x + dx, this.y))) this.x += dx;
		if (islandZoneRevealed(islandZoneAt(this.x, this.y + dy))) this.y += dy;
		if (this.x == oldX && this.y == oldY) this.target = 0;

		// Waits for the camera, so the player sees it. The zoom tween ends exactly on GRID.
		lairLit = 0;
		if (this.place == PLACE_ZONE && cam.zoom == GRID) templeShow(this.camZone);
		if (this.lair.win && !this.won && !islandZooming()) templeWin();
		if (!this.place && cam.zoom == 1) islandZonesShow();
		if (this.place >= PLACE_TEMPLE && camZoomedToLair()) templeButtonsFind();
		if (this.place == PLACE_ZONE && cam.zoom == GRID) lairsFind(this.x, this.y);

		this.hint();
	}

	hint() {
		if (islandZooming()) return;
		const leave = "Move to screen edge to leave",
			price = this.place == PLACE_TEMPLE && templePrice(this.lair);
		switch (this.place) {
			case PLACE_OVERWORLD:
				hudSay("Realm of " + templeOf(islandZoneAt(this.x, this.y)).name);
				break;
			case PLACE_ZONE:
				hudSay(lairOver ? lairName(lairOver) : lairsHint(this.camZone));
				break;
			case PLACE_LAIR:
				if (!engine.objects.some((o) => o instanceof Monster || o instanceof Gold)) hudSay(leave);
				break;
			case PLACE_TEMPLE:
				hudSay(
					this.lair.win
						? templeLit
							? templeReset
								? "Offer again to start over"
								: "Offer to start over"
							: "Move to altar to start over"
						: this.lair.know
							? "Move to an arrow to turn the page"
							: this.gold < price
								? leave
								: templeLit
									? "Donate to level up"
									: "Move to altar to donate"
				);
				break;
			case PLACE_HOME:
				hudSay(templeLit ? "Turn music " + (musicOn ? "off" : "on") : leave);
		}
	}

	attack() {
		this.attackTime = Math.min(SWING_TIME, 0.5 / playerStat(STAT_HASTE));
		this.swing++;
		this.hits = 0;
		sound_swing.play();
	}

	barShown() {
		return this.place == PLACE_LAIR;
	}

	leaveLair() {
		camSwoosh(sound_leave);
		this.hp = this.maxHp;
		this.place = PLACE_ZONE;
		lairLeave();
		islandSetCam(...islandZoneCentre(this.camZone), GRID);
	}

	draw(ctx) {
		if (this.dying) return;
		// Walk target cross
		if (this.target) {
			const [cx, cy] = islandWorldToScreen(...this.target);
			const scale = spriteScale();
			ctx.save();
			ctx.translate(cx, cy);
			ctx.scale(scale, scale);
			ctx.translate(0, this.lift && TILE_SIZE / 2);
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

		super.draw(ctx);
	}

	drawHeld(ctx) {
		const attacking = this.attackTime > 0,
			[x, y] = attacking ? SWORD_HAND : SWORD_HAND_IDLE;
		ctx.translate(-x, y); // the sprite faces left
		if (attacking) ctx.rotate(-Math.PI / 2);
		const reach = playerStat(STAT_REACH);
		for (const [colour, x, y, w, h, growLong, growWide] of SWORD_SHAPES) {
			const wide = reach ** growWide,
				long = reach ** growLong;
			ctx.fillStyle = colour;
			ctx.fillRect(x * wide, (y + 1) * long - 1, w * wide, h * long); // the blade grows up from the crossguard
		}
	}
}

// In sprite pixels from the hand, pointing up. Then how they grow with Reach, as powers of it: longer, wider.
/** @type {[string, number, number, number, number, number, number][]} */
const SWORD_SHAPES = [
	["#ddf", -0.5, -9, 1, 8, 1, 1], // blade
	["#bbf", -0.5, -9, 0.5, 8, 1, 1], // blade highlight
	["#b84", -2, -1, 4, 1, 0, 0.5], // crossguard
	["#642", -0.5, 0, 1, 2, 0, 0], // grip
];
