/** @format */

// Fractions of the shorter screen side, so the game looks the same on every screen size, portrait or landscape
const PLAYER_SIZE = 0.15; // sprite height when zoomed in on a zone. On the overview map it's 2 / 3 of this.
const EDGE_CLICK = 0.1; // zoomed in, a click this close to the screen edge walks there and zooms out
const TOUCH_LIFT = 5; // with touch, the feet walk to this many sprite pixels above the finger, so it doesn't cover the player
const PLAYER_SAFE = 1; // seconds the player blinks and can't be hurt again after a monster hit
const PLAYER_LAIR_START = 0.3; // entering a lair, the player starts this far left of its centre (0.5 = the screen edge)
const SWING_TIME = 0.5; // seconds the sword swing shows (shorter if attacks come faster)
// The hand holding the sword (the top of the grip), in sprite pixels from the sprite's centre: [in front, down].
// Idle the sword points up from the raised hand. During an attack it points forward from the stretched arm.
const SWORD_HAND_IDLE = [3.5, -3.5];
const SWORD_HAND = [7.5, 0.5]; // attack
// The attack hits with SWORD_HITS circles along the blade (sprite pixels from the hand, times Reach), each SWORD_RADIUS
// sprite sizes (times Reach) wide, so the hit area grows with the drawn sword.
const SWORD_HITS = [2, 4, 6, 8];
const SWORD_RADIUS = 0.15;
const PLAYER_DEATH = 1.5; // seconds the player is gone after exploding, before waking up in the zone view
// Its explosion: particles, how far out they fly and how high they jump (see Burst), in sprite sizes
const PLAYER_BURST = 60;
const PLAYER_BURST_REACH = 1.5;
const PLAYER_BURST_HIGH = 3;

// Where the player is (player.place). Later also smithy and magic shop.
// 0 for the overview map, so `if (this.place)` means zoomed in somewhere. PLACE_LAIR and up are inside a lair of the
// lairs list (player.lair), entered with lairEnter.
const PLACE_OVERWORLD = 0; // the overview map
const PLACE_ZONE = 1; // zoomed in on a zone
const PLACE_LAIR = 2; // inside a lair with monsters
const PLACE_TEMPLE = 3; // inside a temple
const PLACE_HOME = 4; // inside the home

// The stats raised at the temples. The player's levels (player.lvl) start at 0 (shown to the player as 1), and a stat
// is its start value plus its gain per level. Each stat has one temple, in the realm given here (1-9 in reveal order,
// see REVEAL_ORDER), and the next level costs its gold per level times the shown level.
/** @type {[string, number, number, number, number][]} */
// prettier-ignore
const STATS = [
	// name, start value, gain per level, realm of its temple, gold per level
	["Strength", 10, 5, 1, 100], // sword damage
	["Health", 50, 25, 2, 100], // max hp
	["Movement", 0.35, 0.05, 3, 100], // move speed: fractions of the shorter screen side per second, at every zoom level
	["Sword Size", 1, 0.5, 4, 100], // sword size
	["Fury", 1.5, 0.1, 5, 100], // attacks per second in a lair (automatic)
	["Luck", 1, 0.1, 6, 100], // times the gold drop chance, and the number of sacks from the last monster
];
const STAT_STRENGTH = 0;
const STAT_HEALTH = 1;
const STAT_AGILITY = 2;
const STAT_REACH = 3;
const STAT_HASTE = 4;
const STAT_LUCK = 5;

/** The player's current value of stat i (STAT_*) */
function playerStat(i) {
	return STATS[i][1] + STATS[i][2] * player.lvl[i];
}

/** Canvas pixels per sprite pixel. Grows with the zoom up to the zone view (stays that size in a lair). */
function spriteScale() {
	return (PLAYER_SIZE * Math.min(W, H) * (Math.min(cam.zoom, GRID) + GRID)) / (2 * GRID) / TILE_SIZE;
}

class Player extends Creature {
	constructor() {
		super(...islandZoneCentre(START_ZONE), SPRITE_PLAYER, PAL_FIRE);
		this.place = PLACE_OVERWORLD;
		this.camZone = -1; // the zone the camera is zoomed in on
		/** @type {Lair} the lair (or temple or home) we're in when place is PLACE_LAIR or up, else 0. Typed without the 0, so its properties can be read. */
		this.lair = /** @type {any} */ (0);

		this.attackTime = 0; // seconds left of the current attack
		this.swing = 0; // counts the attacks, so a swing hits each monster only once
		this.lvl = [0, 0, 0, 0, 0, 0]; // level of each stat (STATS), raised at the temples. Shown as 1 higher.
		this.attackWait = 0; // seconds until the next automatic attack
		this.dying = 0; // seconds left of the death animation, 0 = alive
		this.gold = 0; // spent at the temples
		engine.click = 0; // ignore the title screen click
	}

	update(dt, engine) {
		super.update(dt);

		// Out of health: explodes like a monster and is gone for a while, then wakes up in the zone view with full
		// health. The lair stays uncleared. The flash the whole time also keeps the monsters from hurting it.
		if (!this.hp && !this.dying) {
			this.dying = this.flash = PLAYER_DEATH;
			this.attackTime = 0; // end the swing (update stops here while dying, so it would stay out and keep hitting)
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

		// No moving or clicking while the camera moves to a new screen
		const zooming = tweens.some((t) => t.obj == cam);
		const step = zooming ? 0 : creatureStep(playerStat(STAT_AGILITY), dt);
		const fighting = this.place == PLACE_LAIR;

		// Action (Space, or click/touch the player outside a lair): attack, and zoom in when on the overview map
		let action = engine.keyWasPressed(" ");

		// Debug: "s" on the overview map picks a new random island (the light map rebuilds by itself when the seed changes)
		// if (DEBUG && !this.place && engine.keyWasPressed("s")) {
		// 	seed = Date.now();
		// 	console.log("SEED: ", seed);
		// 	lairs = [];
		// 	lairsCreate();
		// }

		// Debug: "g" gives gold, to test the temples
		if (DEBUG && engine.keyWasPressed("g")) this.gold += 500;

		// Debug: "h" hits the player, to test the blink and health bar
		if (DEBUG && engine.keyWasPressed("h")) this.hit(10);

		// Debug: "m" toggles the monster table, "l" the lair table (debug.js)
		if (DEBUG && engine.keyWasPressed("m")) debugMonstersToggle();
		if (DEBUG && engine.keyWasPressed("l")) debugLairsToggle();

		let dx = 0;
		let dy = 0;
		// Holding Space keeps the facing, so you can back away while still hitting what's in front
		if (!engine.keys[" "]) {
			if (engine.keyWasPressed("ArrowLeft")) this.dir = -1;
			if (engine.keyWasPressed("ArrowRight")) this.dir = 1;
		}
		if (engine.keys["ArrowLeft"]) dx -= step;
		if (engine.keys["ArrowRight"]) dx += step;
		if (engine.keys["ArrowUp"]) dy -= step;
		if (engine.keys["ArrowDown"]) dy += step;
		if (dx || dy) this.target = 0; // the keys cancel click-to-move

		// Click/touch, or drag while held. Dragging moves the walk target but keeps the facing, so you can walk
		// around while hacking away at a group of monsters.
		if (zooming) engine.click = engine.drag = 0;
		const click = engine.click;
		if (click || engine.drag) {
			const [sx, sy] = islandWorldToScreen(this.x, this.y);
			const [cx, cy] = click || engine.drag;
			const m = EDGE_CLICK * Math.min(W, H);
			// Only a click on the edge leaves. Dragging keeps it while still on the edge (a tap jitters a little).
			const leave = (click || this.leave) && this.place && (cx < m || cy < m || cx > W - m || cy > H - m);
			// The feet walk to the click (sprite pixels from the centre down to them), higher with touch.
			// Not on the edge, so leaving walks right to it.
			const lift = leave ? 0 : TILE_SIZE / 2 + (engine.touch ? TOUCH_LIFT : 0);
			const ty = cy - lift * spriteScale();
			const target = islandScreenToWorld(cx, ty);

			// Action when the click would walk the player to where it already is (on the player, offset by the lift)
			if (click && !fighting && Math.hypot(cx - sx, ty - sy) < spriteScale() * 8) action = true;
			// Click/touch a revealed spot to walk there, also when it's the action
			if (islandZoneRevealed(islandZoneAt(...target))) {
				this.target = target;
				if (click) this.dir = target[0] < this.x ? -1 : 1;
				this.leave = leave;
				this.lift = lift;
			}
			engine.click = engine.drag = 0;
		}

		if (action) {
			// Outside lairs the action swings the sword, also when it enters a zone or a lair, or donates at an altar.
			// Inside a lair, it attacks by itself.
			if (!fighting && this.attackTime <= 0) this.attack();
			if (this.place == PLACE_OVERWORLD) {
				this.place = PLACE_ZONE;
				this.camZone = islandZoneAt(this.x, this.y);
				islandZoomToZone(this.camZone);
			} else if (lairLit && this.place == PLACE_TEMPLE) {
				templeDonate(lairLit); // at the lit altar
			} else if (lairLit) {
				lairEnter(lairLit);
				// Start on the left side of the lair (the monsters spawn on the right), so we don't get hit right away
				this.x = (lairLit.x - PLAYER_LAIR_START / LAIR_ZOOM) * widthInPixels;
				this.y = lairLit.y * heightInPixels;
				this.dir = 1;
				this.target = 0;
			}
		}
		// Automatic attacks in a lair, once the monsters show and while any is alive
		this.attackWait -= dt;
		if (this.place == PLACE_LAIR && camZoomedToLair() && monstersAlive() && this.attackWait <= 0) {
			this.attack();
			this.attackWait = 1 / playerStat(STAT_HASTE);
		}
		this.attackTime -= dt;
		this.tile = this.attackTime > 0 ? SPRITE_PLAYER_ATTACK : SPRITE_PLAYER;

		let leave = false; // arrived at an edge click
		if (this.target) {
			let arrived;
			[dx, dy, arrived] = this.stepToTarget(step);
			leave = arrived && this.leave;
		}

		// In a lair, temple or home and walking off the screen: back to the zone view
		if (this.place >= PLACE_LAIR) {
			if (leave || lairOutside(this.lair, this.x + dx, this.y + dy)) this.leaveLair();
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

		// Find and light up lairs. Only in the zone view once the camera is done zooming (in from the overview map, or
		// out of a lair), so never while inside a lair. The zoom tween ends exactly on GRID.
		// Inside a temple once zoomed in, it lights up the altar (on the temple's own spot).
		lairLit = 0;
		// Once the player can see them: the temple of a newly cleared zone opens, newly revealed zones show
		if (this.place == PLACE_ZONE && cam.zoom == GRID) templeShow(this.camZone);
		if (!this.place && cam.zoom == 1) islandZonesShow();
		if (this.place == PLACE_TEMPLE ? camZoomedToLair() : this.place == PLACE_ZONE && cam.zoom == GRID)
			lairsFind(this.x, this.y);

		// Feedback hints. The message is cleared on every new screen (islandSetCam).
		this.hint();
	}

	/** Feedback hints for each place, once the camera is done zooming */
	hint() {
		const leave = "Move to screen edge to leave",
			price = this.place == PLACE_TEMPLE && templePrice(this.lair);
		switch (this.place) {
			case PLACE_ZONE:
				// The name of the lair, temple or home the player stands on, else what to do in the zone
				hudSay(lairOver ? lairName(lairOver) : lairsHint(this.camZone));
				break;
			case PLACE_LAIR:
				if (camZoomedToLair() && !engine.objects.some((o) => o instanceof Monster || o instanceof Gold)) hudSay(leave);
				break;
			case PLACE_TEMPLE:
				// Can afford it (the price is shown above): to the altar, then at the lit altar, donate
				if (camZoomedToLair())
					hudSay(this.gold < price ? leave : lairLit ? "Donate to level up" : "Move to altar to donate");
				break;
			case PLACE_HOME:
				if (camZoomedToLair()) hudSay(leave);
		}
	}

	attack() {
		this.attackTime = Math.min(SWING_TIME, 0.5 / playerStat(STAT_HASTE));
		this.swing++;
		sound_swing.play();
	}

	/** Health only shows in a lair */
	barShown() {
		return this.place == PLACE_LAIR;
	}

	/** Back to the zone view, with full health (after winning, leaving or dying). Its monsters go away. */
	leaveLair() {
		// Dev: leaving a lair clears it, so you don't have to fight it (as leaving a zone clears the zone)
		if (DEBUG && this.place == PLACE_LAIR && !this.lair.cleared) lairClear(this.lair);
		this.hp = this.maxHp;
		this.place = PLACE_ZONE;
		lairLeave();
		islandSetCam(...islandZoneCentre(this.camZone), GRID);
	}

	draw(ctx) {
		if (this.dying) return; // exploded
		// Small cross on the ground where the player is walking to (at the feet, unless leaving), in sprite pixels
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

	// Sword in the raised hand while idle; during an attack it swings from up to straight forward
	drawHeld(ctx) {
		const attacking = this.attackTime > 0,
			[x, y] = attacking ? SWORD_HAND : SWORD_HAND_IDLE;
		ctx.translate(-x, y); // the sprite faces left
		if (attacking) ctx.rotate(-Math.PI / 2);
		const reach = playerStat(STAT_REACH);
		ctx.scale(reach, reach);
		for (const [colour, x, y, w, h] of SWORD_SHAPES) {
			ctx.fillStyle = colour;
			ctx.fillRect(x, y, w, h);
		}
	}
}

// Sword drawn with primitives, in sprite pixels. Origin is the hand, pointing up.
const SWORD_SHAPES = [
	["#ddf", -0.5, -9, 1, 8], // blade
	["#bbf", -0.5, -9, 0.5, 8], // blade highlight
	["#b84", -2, -1, 4, 1], // crossguard
	["#642", -0.5, 0, 1, 2], // grip
];
