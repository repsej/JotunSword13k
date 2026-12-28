/** @format */

// Sizes are fractions of the shorter screen side, so portrait and landscape look the same
const PLAYER_SIZE = 0.15; // zoomed in on a realm
const EDGE_CLICK = 0.15;
// Seconds between the two taps on the screen edge that leave. Less than the half second iOS takes to hand a drag over
// its home bar back as a new touch at the edge.
const EDGE_DOUBLE_TAP = 0.4;
const TOUCH_LIFT = 5; // sprite pixels, so the finger doesn't cover the player
const PLAYER_DIAGONAL = 0.7; // of the speed each way, about 1/√2, or diagonals would be faster
const PLAYER_SAFE = 1; // seconds
const PLAYER_LAIR_START = 0.3; // left of the lair's centre, away from the monsters. 0.5 = the screen edge.
const PLAYER_START_DOWN = 0.1; // realms below the centre, where the first temple stands, so it isn't lit at the start
const SWING_TIME = 0.5; // seconds
// Top of the grip, in sprite pixels from the sprite's centre: [in front, down]
const SWORD_HAND_IDLE = [2.5, -5];
const SWORD_HAND = [8, 0.5]; // attack
// In sprite pixels. The blade grows with Length, the hit area follows it: points every SWORD_STEP from the tip, as wide
// as the blade plus SWORD_MARGIN, so a long sword doesn't reach further past its edges than a short one.
const SWORD_LENGTH = 8; // at Length 1
const SWORD_STEP = 5;
const SWORD_MARGIN = 1.75;
// In sprite pixels from the hand, pointing up. Then how they grow with Reach, as powers of it: longer, wider.
/** @type {[string, number, number, number, number, number, number][]} */
const SWORD_SHAPES = [
	["#ddf", -0.5, -1 - SWORD_LENGTH, 1, SWORD_LENGTH, 1, 1], // blade
	["#bbf", -0.5, -1 - SWORD_LENGTH, 0.5, SWORD_LENGTH, 1, 1], // blade highlight
	["#b84", -2, -1, 4, 1, 0, 0.5], // crossguard
	["#642", -0.5, 0, 1, 2, 0, 0], // grip
];
const PLAYER_DEATH = 1.5; // seconds
const PLAYER_MARK = 0.6; // sprite sizes, the walk target mark
const MARK_POP = 0.5; // seconds the mark shrinks from twice its size, on a click that will do something
const MARK_FLASH = 0.1; // seconds it's white at the start of the pop
const MARK_LEAVE_PITCH = -7; // semitones, the sound of a click that leaves
const PLAYER_FRAME = 0.3; // seconds per frame, swapping between SPRITE_PLAYER and SPRITE_PLAYER_STEP (not auto attacking)
const PLAYER_SHADOW = -0.1; // sprite sizes forward. Attacking he stands in the middle of his tile, else a bit back.
const PLAYER_STEP_UP = 5; // sprite pixels, the player and the sword on the second frame
const PLAYER_BURST_REACH = 1.5;
const PLAYER_BURST_HIGH = 3;

// 0 for the overview map, so `if (this.place)` means zoomed in. PLACE_LAIR and up are inside player.lair.
const PLACE_OVERWORLD = 0;
const PLACE_ZONE = 1;
const PLACE_LAIR = 2;
const PLACE_TEMPLE = 3;
const PLACE_HOME = 4;

// Levels (player.statLevels) start at 0 but are shown as 1. Temple realms are 1-9 in REVEAL_ORDER.
const STAT_COL_NAME = 0;
const STAT_COL_START = 1;
const STAT_COL_GAIN = 2; // per level
const STAT_COL_REALM = 3; // of its temple
const STAT_COL_GOLD = 4; // per level
/** @type {[string, number, number, number, number][]} */
// prettier-ignore
const STATS = [
	["Strength", 10, 5, 1, 100],
	["Health", 50, 50, 2, 100],
	["Movement", 0.3, 0.025, 3, 100], // screen sides per second
	["Length", 1, 0.5, 4, 100], // of the sword
	["Fury", 1.5, 0.1, 5, 100], // attacks per second
	["Luck", 1, .2, 6, 100], // see GOLD_CHANCE
	["Heal", 0, 0.5, 7, 100], // max health per second, in percent
];
const STAT_STRENGTH = 0;
const STAT_HEALTH = 1;
const STAT_MOVEMENT = 2;
const STAT_REACH = 3;
const STAT_HASTE = 4;
const STAT_LUCK = 5;
const STAT_HEALING = 6;

function playerGetStat(i) {
	return STATS[i][STAT_COL_START] + STATS[i][STAT_COL_GAIN] * player.statLevels[i];
}

/** What's left and what the temples got, worked out from the levels so it survives a reload */
function playerGetTotalGold() {
	return STATS.reduce(
		(sum, stat, i) => sum + (stat[STAT_COL_GOLD] * player.statLevels[i] * (player.statLevels[i] + 1)) / 2,
		player.gold
	);
}

/** Screen position of the player's feet: they walk to the click, and find lairs and temple buttons */
function playerGetFeet() {
	const [x, y] = islandWorldToScreen(player.x, player.y);
	return [x, y + getSpriteSize() / 2];
}

class Player extends Creature {
	constructor() {
		const [x, y] = islandZoneCentre(START_ZONE);
		super(x, y + ((PLAYER_START_DOWN + ISLAND_DOWN) * heightInPixels) / GRID, SPRITE_PLAYER, PAL_PLAYER);
		this.place = PLACE_OVERWORLD;
		this.camZone = -1;
		/** @type {Lair} 0 outside. Typed without the 0, so its properties can be read. */
		this.lair = /** @type {any} */ (0);
		/** @type {number[] | 0} the last target, for the mark */
		this.mark = 0;
		/** @type {number[] | 0 | false} the click, to act on arrival */
		this.act = 0;

		this.attackTime = 0;
		this.swing = 0; // so a swing hits each monster only once
		this.hits = 0; // monsters hit by this swing
		this.statLevels = [0, 0, 0, 0, 0, 0, 0];
		this.attackWait = 0;
		this.dying = 0;
		this.gold = 0;
		this.time = 0; // seconds played
		this.winTime = 0; // time of the first visit to the Temple of Victory
		this.wild = 0; // lairs cleared since
		/** @type {number[]} per monster type: a bit for each version killed (Temple of Knowledge) */
		this.killed = [];
		this.edgeTime = 0; // of the last click on the screen edge
		this.popTime = 0; // of the last click that will do something
		engineClick = 0; // the title screen click
	}

	update(dt) {
		super.update(dt);
		this.time += dt;

		if (!this.hp && !this.dying) this.updateDie();
		if (this.dying) {
			this.dying = max(0, this.dying - dt);
			if (!this.dying) {
				this.hp = this.maxHp;
				if (this.place == PLACE_LAIR) this.leaveLair();
			}
			return;
		}
		this.hp = min(this.maxHp, this.hp + (this.maxHp * playerGetStat(STAT_HEALING) * dt) / 100);

		const zooming = camIsZooming();
		const step = zooming ? 0 : creatureGetStep(playerGetStat(STAT_MOVEMENT), dt);
		const autoAttack = this.place == PLACE_LAIR && camIsAtLair() && monstersAreAlive();

		// A cleared realm's temple opens once the camera is there, so the player sees it. Before the keys and taps: leaving
		// in this update would skip it, and the temple would stay closed until the next visit.
		if (this.place == PLACE_ZONE && cam.zoom == GRID) templeOpen(this.camZone);
		if (AUTOPLAY) autoplayUpdate(); // before the keys are read
		let action = !zooming && engineKeyWasPressed(KEY_SPACE);
		if (DEBUG) debugCheckKeys();
		if (engineKeyWasPressed(KEY_M)) musicToggle();
		const keys = engineKeys;
		let dx = step * ((keys[KEY_RIGHT] | 0) - (keys[KEY_LEFT] | 0)),
			dy = step * ((keys[KEY_DOWN] | 0) - (keys[KEY_UP] | 0));
		if (dx && dy) {
			dx *= PLAYER_DIAGONAL;
			dy *= PLAYER_DIAGONAL;
		}
		// While fighting the arrows keep the facing and Space turns around, so you can back away while hitting what's in front
		if (dx && !autoAttack) this.dir = Math.sign(dx);
		if (action && autoAttack) this.dir = -this.dir;
		if (dx || dy) this.target = this.act = 0;

		if (!zooming && (engineClick || engineDrag)) this.updateClickDrag(engineClick, engineDrag);
		engineClick = engineDrag = 0;

		if (this.act && !this.target) {
			action = true;
			this.act = 0;
		}
		// Space, or a tap on arrival: enters what's here, or presses the temple button
		if (action) {
			this.mark = 0;
			if (this.place != PLACE_LAIR && this.attackTime <= 0) this.attack();
			if (this.place == PLACE_OVERWORLD) {
				this.place = PLACE_ZONE;
				this.camZone = islandZoneAt(this.x, this.y);
				islandZoomToZone(this.camZone);
				camPlaySwoosh(soundEnter);
			} else if (this.place >= PLACE_TEMPLE) {
				templePress();
			} else if (lairInReach) {
				lairEnter(lairInReach);
				camPlaySwoosh(soundEnter);
				this.x = (lairInReach.x - (lairInReach.temple ? 0 : PLAYER_LAIR_START / LAIR_ZOOM)) * widthInPixels;
				this.y = lairInReach.y * heightInPixels;
				this.dir = 1;
				this.target = 0;
			}
		}

		this.attackWait -= dt;
		// Before the attack: with a lot of Fury a swing is shorter than a frame, and would end before it hits anything
		this.attackTime -= dt;
		if (autoAttack && this.attackWait <= 0) {
			this.attack();
			this.attackWait = 1 / playerGetStat(STAT_HASTE);
		}
		this.tile =
			this.attackTime > 0
				? SPRITE_PLAYER_ATTACK
				: !autoAttack && floor(this.time / PLAYER_FRAME) % 2
					? SPRITE_PLAYER_STEP
					: SPRITE_PLAYER;

		let leave = false;
		if (this.target) {
			let arrived;
			[dx, dy, arrived] = this.stepToTarget(step);
			leave = arrived && this.leave;
		}
		if (!zooming && engineKeyWasPressed(KEY_ESC)) leave = true;

		if (leave) this.updateLeave();

		this.updateWalk(dx, dy);

		// Waits for the camera, so the player sees it. The zoom tween ends exactly on GRID.
		lairInReach = 0;
		if (this.lair.win && !this.winTime && !camIsZooming()) templeWin();
		if (!this.place && cam.zoom == 1) islandZonesShow();
		if (this.place >= PLACE_TEMPLE && camIsAtLair()) templeButtonsFind();
		if (this.place == PLACE_ZONE && cam.zoom == GRID) lairsFind();

		this.updateHint();
	}

	updateDie() {
		// The flash also keeps the monsters from hurting it while dying
		this.dying = this.flash = PLAYER_DEATH;
		this.attackTime = 0; // update stops here while dying, so the swing would keep hitting
		this.tile = SPRITE_PLAYER;
		soundExplode();
		burst(this, this.pal, 0, PLAYER_BURST_REACH, PLAYER_BURST_HIGH);
		// For the realm being worked on: the last to open. The win's entry holds the levels instead.
		if (!this.winTime) templeLog[templeLog.length - 1][LOG_COL_DEATHS]++;
	}

	/** Where to walk, from a click or drag, and what to do on arrival (leave, act) */
	updateClickDrag(click, drag) {
		const [cx, cy] = /** @type {number[]} */ (click || drag);
		const m = EDGE_CLICK * screenShortSide,
			s = getSpriteSize();
		// A tap on a temple's altar or arrows is for them, also where it reaches into the edge
		const button =
			this.place >= PLACE_TEMPLE &&
			templeGetButtons(this.lair).some(([_tile, place]) => {
				const [bx, by] = templeGetButtonSpot(this.lair, place);
				return Math.hypot(cx - bx, cy - by) < ALTAR_SIZE * s;
			});
		const edge = !button && (cx < m || cy < m || cx > screenWidth - m || cy > screenHeight - m);
		// Only a double click on the edge leaves. A drag keeps it, as a tap jitters a little.
		const leave = this.place && edge && (click ? this.time - this.edgeTime < EDGE_DOUBLE_TAP : this.leave);
		if (click && edge) this.edgeTime = this.time;
		// A click acts on arrival: enters, or presses at the temple. A drag past half a tile cancels it, as a tap jitters.
		const act = click
			? leave || this.place == PLACE_LAIR
				? 0
				: click
			: this.act && Math.hypot(cx - this.act[0], cy - this.act[1]) < s / 2
				? this.act
				: 0;
		// The feet walk to the click, but not when leaving
		const lift = leave ? 0 : TILE_SIZE / 2 + (engineTouch ? TOUCH_LIFT : 0);
		const ty = cy - (lift * s) / TILE_SIZE;
		const target = islandScreenToWorld(cx, ty);
		// Where the feet will stand, as lairsFind and templeButtonsFind measure it
		const near = (x, y) => Math.hypot(x - cx, y - ty - s / 2) < LAIR_NEAR * s;
		// The world map enters the realm on any click
		const acts =
			leave ||
			(act &&
				(!this.place ||
					(this.place >= PLACE_TEMPLE &&
						templeGetButtons(this.lair).some(
							([_tile, place, usable]) => usable && near(...templeGetButtonSpot(this.lair, place))
						)) ||
					(this.place == PLACE_ZONE &&
						lairs.some((l) => l.found && lairCanEnter(l) && near(...lairGetScreenPosition(l))))));

		// The spot clicked, not the lifted target: near the top that's above the realm or the world
		if (islandZoneRevealed(islandZoneAt(...islandScreenToWorld(cx, cy)))) {
			this.target = this.mark = target;
			// Dragging keeps the facing, so you can walk around while hacking at a group of monsters
			if (click) this.dir = target[0] < this.x ? -1 : 1;
			this.leave = leave;
			this.act = act;
			this.lift = lift;
			if (click && acts) {
				this.popTime = this.time;
				soundAct(leave ? MARK_LEAVE_PITCH : 0);
			}
		}
	}

	updateLeave() {
		if (this.place >= PLACE_LAIR) this.leaveLair();
		else if (this.place == PLACE_ZONE) {
			this.place = PLACE_OVERWORLD;
			islandZoomOut();
			camPlaySwoosh(soundLeave);
		}
	}

	updateWalk(dx, dy) {
		const oldX = this.x;
		const oldY = this.y;
		// Walking never leaves: only Esc or a click on the screen edge does
		const free = (x, y) =>
			this.place >= PLACE_LAIR
				? !lairIsPointOutside(this.lair, x, y)
				: this.place
					? islandZoneAt(x, y) == this.camZone
					: islandZoneRevealed(islandZoneAt(x, y));

		// Each axis separately, so you can slide along a border
		if (free(this.x + dx, this.y)) this.x += dx;
		if (free(this.x, this.y + dy)) this.y += dy;
		if (this.x == oldX && this.y == oldY) this.target = 0;
	}

	updateHint() {
		if (camIsZooming()) return;
		const leave = engineKeyboard
				? "Press Esc to leave"
				: (engineTouch ? "Double-tap" : "Double-click") + " screen edge to leave",
			price = this.place == PLACE_TEMPLE && templeGetPrice(this.lair);
		switch (this.place) {
			case PLACE_OVERWORLD:
				hudSay("Realm of " + templeFindInRealm(islandZoneAt(this.x, this.y)).name);
				break;
			case PLACE_ZONE:
				hudSay(lairNearby ? lairGetName(lairNearby) : lairsGetHint(this.camZone) || leave);
				break;
			case PLACE_LAIR:
				if (!engineObjects.some((o) => o instanceof Monster || o instanceof Gold)) hudSay(leave);
				break;
			case PLACE_TEMPLE:
				hudSay(
					this.lair.win
						? templeButtonLit
							? templeRestartAsked
								? "Offer again to restart"
								: "Offer to restart"
							: "Move to altar to restart"
						: this.lair.know || this.gold < price
							? leave
							: templeButtonLit
								? "Donate to level up"
								: "Move to altar to donate"
				);
				break;
			case PLACE_HOME:
				hudSay(templeButtonLit ? "Turn music " + (musicOn ? "off" : "on") : leave);
		}
	}

	attack() {
		this.attackTime = min(SWING_TIME, 0.5 / playerGetStat(STAT_HASTE));
		this.swing++;
		this.hits = 0;
		soundSwing();
	}

	swordTouches(o) {
		const reach = playerGetStat(STAT_REACH),
			radius = o.size * CREATURE_RADIUS + (SWORD_MARGIN + reach / 2) / TILE_SIZE;
		for (let p = SWORD_LENGTH * reach + 1; p > 0; p -= SWORD_STEP)
			if (this.getDistance(o, (SWORD_HAND[0] + p) / TILE_SIZE) < radius) return true;
	}

	hasBar() {
		return this.place == PLACE_LAIR;
	}

	leaveLair() {
		camPlaySwoosh(soundLeave);
		this.hp = this.maxHp;
		this.place = PLACE_ZONE;
		lairLeave();
		musicFighting = 0;
		islandSetCam(...islandZoneCentre(this.camZone), GRID);
	}

	castShadow() {
		super.castShadow(this.attackTime > 0 ? 0 : PLAYER_SHADOW);
	}

	isHidden() {
		return this.dying;
	}

	draw() {
		// Stays while the touch or click is held, also after arriving
		const mark = this.target || (engineHeld && this.mark);
		if (mark) {
			const [cx, cy] = islandWorldToScreen(...mark),
				s = getSpriteSize(),
				pop = (this.time - this.popTime) / MARK_POP; // 0 to 1 while it pops
			// Red: leave the realm
			drawTile(
				SPRITE_MARK,
				(this.leave && this.place ? PAL_RED : PAL_GREY) + (pop < MARK_FLASH / MARK_POP ? PAL_BRIGHT : 0),
				cx,
				cy + (this.lift && s / 2),
				s * PLAYER_MARK * (1 + max(0, 1 - pop))
			);
		}

		super.draw();
		lairsDraw(1);
	}

	drawHeld() {
		const attacking = this.attackTime > 0,
			[x, y] = attacking ? SWORD_HAND : SWORD_HAND_IDLE;
		engineCtx.translate(-x, y); // the sprite faces left
		if (attacking) engineCtx.rotate(-Math.PI / 2);
		const reach = playerGetStat(STAT_REACH);
		for (const [colour, x, y, w, h, growLong, growWide] of SWORD_SHAPES) {
			const wide = reach ** growWide,
				long = reach ** growLong;
			engineCtx.fillStyle = colour;
			engineCtx.fillRect(x * wide, (y + 1) * long - 1, w * wide, h * long); // the blade grows up from the crossguard
		}
	}
}
