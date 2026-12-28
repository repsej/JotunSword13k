/** @format */

// Key 7 on the title: a bot plays the whole game, fast, to test it. 7 in a game takes over from there (see
// autoplayTakeOver), 7 while it plays stops it with a report. It plays through the input like a player: walking,
// entering, fighting, picking up gold, donating, leaving. It walks into the monsters until it's hurt, dies on the next
// hit and then can't be hurt. After that it kills one monster properly, then everything with one hit.
// To find more bugs it plays a bit randomly: taps, touches, drags or keys, taps a little off, leaves by a random edge,
// takes detours to random spots and taps during zooms. Less of it as realms are cleared, so it gets to the end.
// Replays: #seed in the URL, in a window of the same size, plays the same game again. The seed drives the bot's choices
// and the game's Math.random (seedRandom, tools/autoplay_random.js), and every update is AUTOPLAY_DT long.
// It plays over and over, each run on a freshly loaded page with a new seed, until a run fails or 7 stops
// it. A failed run's seed stays in the URL, so a reload replays it.
// Only called behind `if (AUTOPLAY)`: on in the dev build and make zip-autoplay, stripped from make zip.

const AUTOPLAY_SPEED = 20; // updates per frame
// With ?fast in the URL (tools/play.cjs): drawing is most of the time, and a game plays the same at any speed
const AUTOPLAY_SPEED_FAST = 100;
const AUTOPLAY_DT = 1000 / 60; // ms per update, not the frame's real time, so a replay does the same
const AUTOPLAY_WAIT = 1000; // ms on the title before it starts by itself (make zip-autoplay)
// Game seconds without a step forward. Steps are lairs found and cleared, kills, deaths, temples, levels and button
// presses; the longest gap in a run is a fight or a walk across the island, well under this.
const AUTOPLAY_STUCK = 120;
const AUTOPLAY_MAX = 3600; // game seconds: a loop that keeps changing things never looks stuck. A run takes about 700.
const AUTOPLAY_STAND = 0.85; // sprite sizes beside a monster, where the sword hits
const AUTOPLAY_NEAR = 0.15; // sprite sizes: close enough to a spot, so it doesn't click again and turn around
const AUTOPLAY_ROLL = 1; // game seconds between new random choices: input, offset, edge, detour
const AUTOPLAY_JITTER = 0.3; // sprite sizes off target, at most
const AUTOPLAY_DETOUR = 0.05; // chance per roll
const AUTOPLAY_DETOUR_TIME = 3; // game seconds, at most
const AUTOPLAY_ZOOM_TAP = 0.02; // chance per update while zooming
const AUTOPLAY_INPUTS = ["tap", "touch", "drag", "keys"];
// Indexes in AUTOPLAY_INPUTS
const INPUT_TOUCH = 1;
const INPUT_DRAG = 2;
const INPUT_KEYS = 3;
const AUTOPLAY_LOOP_KEY = "jotun13kAutoplay"; // sessionStorage, so per tab: "runs passed" while looping
const AUTOPLAY_NEXT = 2000; // ms the report shows before the next run

let autoplayOn = 0;
let autoplaySpeed = AUTOPLAY_SPEED;
let autoplayHurt = 0; // the next hit kills, then it can't be hurt (autoplayDeaths)
let autoplayOneHit = 0;
/** @type {Lair[]} temples entered */
let autoplayVisited = [];
let autoplayHomePresses = 0;
let autoplayKills = 0;
let autoplayShopped = 0; // realms cleared when it last bought: it spends all its gold in one temple per realm
let autoplayDeaths = 0; // counted at the hit: the player's update, and so autoplayUpdate, stops while dying
/** @type {string[]} */
let autoplayErrors = [];
let autoplayProgress = "";
let autoplayProgressTime = 0;
let autoplayStartMs = 0;
let autoplayBest;
let autoplayStatus = "";
/** @type {string[]} shown when it's done */
let autoplayReport = [];
let autoplaySeed = 0;
/** @type {typeof rand} */
let autoplayRng;
let autoplayRollTime = 0;
let autoplayInput = 0; // in AUTOPLAY_INPUTS
let autoplayInputCounts = [0, 0, 0, 0]; // no .map(): the build can't drop a top-level call, so it would ship in the zip
let autoplayJitter = [0, 0]; // sprite sizes
let autoplayEdge = 0; // left, right, top, bottom, or -1 for the nearest
/** @type {number[] | 0} screen position */
let autoplayDetour = 0;
let autoplayDetourEnd = 0;
let autoplayDetours = 0;
let autoplayZoomTaps = 0;
let autoplayKeysLast = {};

/** AUTOPLAY 2 (make zip-autoplay) starts by itself, 1 (the dev build) on key 7 or while looping */
function autoplayListen() {
	if (AUTOPLAY > 1 || sessionStorage[AUTOPLAY_LOOP_KEY]) setTimeout(autoplayStart, AUTOPLAY_WAIT);
	// Capture, so it runs before the title's own key handler
	addEventListener(
		"keydown",
		(e) => {
			// Not when typing in a debug field
			if (e.keyCode != KEY_0 + 7 || /** @type {HTMLElement} */ (e.target).tagName == "INPUT") return;
			e.stopPropagation();
			if (autoplayOn) autoplayEnd("Stopped with 7");
			else if (engineBgFunction == titleDraw) autoplayStart();
			else autoplayTakeOver();
		},
		true
	);
}

function autoplayStart() {
	if (autoplayOn || engineBgFunction != titleDraw) return;
	engineCanvas.onpointerup = null;
	onkeydown = engineKeyDown;
	delete localStorage[SAVE_KEY];
	autoplayBest = localStorage[BEST_KEY];
	autoplayOn = 1;
	autoplaySpeed = location.search == "?fast" ? AUTOPLAY_SPEED_FAST : AUTOPLAY_SPEED;
	autoplaySeed = +location.hash.slice(1) || (1 + random() * 1e6) | 0;
	autoplayRng = randomGenerator(autoplaySeed);
	seedRandom(autoplaySeed);
	location.hash = "" + autoplaySeed; // so a reload replays it
	sessionStorage[AUTOPLAY_LOOP_KEY] ||= "0 0";
	autoplayStartMs = performance.now();
	addEventListener("error", (e) => autoplayErrors.push(e.message));
	audioContext.resume(); // only plays after a key or click: browsers block audio until then
	musicInit(0);
	fadeScreen(gameStart);
	tween(titleAnim, "boom", 0, 5, 500, easeInOut);
}

/** Plays on from the current game, which it saves as it goes. It skips dying once: it can't be hurt and kills with one hit. */
function autoplayTakeOver() {
	autoplayOn = autoplayDeaths = autoplayOneHit = 1;
	autoplayBest = localStorage[BEST_KEY];
	autoplayRng = randomGenerator(Date.now());
	autoplayStartMs = performance.now();
	autoplayReport = [];
}

/** The rest of the frame's updates, after the normal one */
function autoplayRunUpdates(dt) {
	if (autoplayOn) for (let i = autoplaySpeed; --i;) engineUpdate(dt);
}

/** Feet to centre, in canvas pixels: a tap walks the feet to it, so the bot taps lower */
function autoplayGetLift() {
	return ((TILE_SIZE / 2 + (engineTouch ? TOUCH_LIFT : 0)) * getSpriteSize()) / TILE_SIZE;
}

/** 1 at the start, down to 1/9 in the last realm */
function autoplayGetRandomness() {
	return 1 - zones.filter((z) => z.cleared).length / zones.length;
}

/** Never on the screen edge, where a double click leaves: a lair or altar low on the screen would make it walk out */
function autoplayKeepInside(x, y) {
	const m = EDGE_CLICK * screenShortSide;
	return [clamp(x, m, screenWidth - m), clamp(y, m, screenHeight - m)];
}

/**
 * A key goes down if it was up: held, it wouldn't press again
 * @returns {boolean} pressed
 */
function autoplayPress(key) {
	if (autoplayKeysLast[key]) return false;
	engineKeyPressed = key;
	return (engineKeys[key] = true);
}

/**
 * Walks the player's centre to near screen position (x, y), with the input of the moment
 * @returns {boolean} there already
 */
function autoplayWalk(x, y) {
	const [px, py] = islandWorldToScreen(player.x, player.y),
		s = getSpriteSize(),
		near = AUTOPLAY_NEAR * s,
		dx = x + autoplayJitter[0] * s - px,
		dy = y + autoplayJitter[1] * s - py;
	if (Math.hypot(dx, dy) < near) return true;
	if (autoplayInput == INPUT_KEYS) {
		if (Math.abs(dx) > near) engineKeys[dx < 0 ? KEY_LEFT : KEY_RIGHT] = true;
		if (Math.abs(dy) > near) engineKeys[dy < 0 ? KEY_UP : KEY_DOWN] = true;
	} else if (autoplayInput == INPUT_DRAG) engineDrag = autoplayKeepInside(px + dx, py + dy + autoplayGetLift());
	else engineClick = autoplayKeepInside(px + dx, py + dy + autoplayGetLift());
	return false;
}

function autoplayWalkWorld(x, y) {
	autoplayWalk(...islandWorldToScreen(x, y));
}

/**
 * Space, or a tap on the player: zooms in, enters the lit lair, or presses the lit temple button
 * @returns {boolean} pressed
 */
function autoplayTapPlayer() {
	// Still walking to the last tap. A new one would be off the feet again, ahead of them, so it would never arrive. Space
	// now would act twice, as the tap acts on arrival.
	if (player.act) return false;
	if (autoplayInput == INPUT_KEYS) return autoplayPress(KEY_SPACE);
	const [px, py] = islandWorldToScreen(player.x, player.y),
		s = getSpriteSize() / 2; // the tap must stay on the player
	engineClick = autoplayKeepInside(px + autoplayJitter[0] * s, py + autoplayJitter[1] * s + autoplayGetLift());
	return true;
}

/** Escape, or a double tap on a screen edge: leaves the lair, temple or realm */
function autoplayLeave() {
	if (autoplayInput == INPUT_KEYS) return autoplayPress(KEY_ESC);
	const [px, py] = islandWorldToScreen(player.x, player.y),
		e = (EDGE_CLICK * screenShortSide) / 2,
		edges = [
			[e, py],
			[screenWidth - e, py],
			[px, e],
			[px, screenHeight - e],
		],
		away = [px, screenWidth - px, py, screenHeight - py];
	engineClick = edges[autoplayEdge < 0 ? away.indexOf(min(...away)) : autoplayEdge];
}

/** New random choices every AUTOPLAY_ROLL game seconds */
function autoplayRoll() {
	if (player.time < autoplayRollTime) return;
	autoplayRollTime = player.time + AUTOPLAY_ROLL;
	const rng = autoplayRng;
	autoplayInput = randInt(rng, AUTOPLAY_INPUTS.length);
	autoplayInputCounts[autoplayInput]++;
	engineTouch = autoplayInput == INPUT_TOUCH;
	engineKeyboard = autoplayInput == INPUT_KEYS;
	const jitter = AUTOPLAY_JITTER * autoplayGetRandomness();
	autoplayJitter = [rng(-1, 1) * jitter, rng(-1, 1) * jitter];
	autoplayEdge = rng() < autoplayGetRandomness() ? randInt(rng, 4) : -1;
	// Not in the Temple of Victory: a tap on its altar after the first would restart the game
	if (!autoplayDetour && !player.lair.win && rng() < AUTOPLAY_DETOUR * autoplayGetRandomness()) {
		autoplayDetour = [rng(screenWidth), rng(screenHeight)];
		autoplayDetourEnd = player.time + AUTOPLAY_DETOUR_TIME;
		autoplayDetours++;
	}
}

/** The next temple or lair to go to */
function autoplayFindGoal() {
	const open = lairs.filter((l) => l.temple && templeIsOpen(l)),
		here = islandZoneAt(player.x, player.y),
		cleared = zones.filter((z) => z.cleared).length,
		stats = open.filter((l) => l.stat >= 0).sort((a, b) => player.statLevels[a.stat] - player.statLevels[b.stat]);
	return (
		open.find((l) => !l.win && !autoplayVisited.includes(l)) ||
		// Between realms: back to the temple of the lowest stat, if there's gold for it and it hasn't bought since the
		// last realm was cleared
		(autoplayShopped != cleared &&
		!lairs.some((l) => l.zone == here && !l.cleared) &&
		stats[0] &&
		player.gold >= templeGetPrice(stats[0])
			? stats[0]
			: 0) ||
		REVEAL_ORDER.flatMap((z) => (zones[z].revealed ? lairs.filter((l) => l.zone == z && !l.cleared) : []))[0] ||
		// Also before it opens: that waits until the player sees the cleared realm, and the bot is still in its last lair
		lairs.find((l) => l.win && zones[l.zone].cleared)
	);
}

/** Called at the start of the player's update */
function autoplayUpdate() {
	if (!autoplayOn) return;
	autoplayCheckStuck();
	if (player.hp < player.maxHp) autoplayHurt = 1;
	if (autoplayDeaths && player.killed.some((k) => k)) autoplayOneHit = 1;
	autoplayKeysLast = engineKeys;
	engineKeys = {}; // only what the bot presses now
	autoplayRoll();
	if (camIsZooming()) {
		// The player ignores taps while zooming
		if (autoplayRng() < AUTOPLAY_ZOOM_TAP * autoplayGetRandomness()) {
			engineClick = [autoplayRng(screenWidth), autoplayRng(screenHeight)];
			autoplayZoomTaps++;
		}
		return;
	}

	const goal = autoplayFindGoal(),
		s = getSpriteSize();
	if (!goal) return autoplayEnd("NO GOAL: no open temple or uncleared lair left");
	autoplayStatus = lairGetName(goal) + " in realm " + (REVEAL_ORDER[goal.zone] + 1);

	// A random spot, then a tap on the player wherever it got to
	if (autoplayDetour) {
		autoplayStatus = "detour, then " + autoplayStatus;
		if (autoplayWalk(...autoplayDetour) || player.time > autoplayDetourEnd) {
			autoplayDetour = 0;
			autoplayTapPlayer();
		}
		return;
	}

	if (player.place == PLACE_OVERWORLD) {
		// Realm by realm in reveal order, as neighbours in it share a side, so the path never crosses a hidden realm
		const from = REVEAL_ORDER[islandZoneAt(player.x, player.y)],
			to = REVEAL_ORDER[goal.zone];
		if (from == to) autoplayTapPlayer();
		else autoplayWalkWorld(...islandZoneCentre(REVEAL_ORDER[from + Math.sign(to - from)]));
	} else if (player.place == PLACE_ZONE) {
		if (goal.zone != player.camZone) return autoplayLeave();
		if (lairInReach == goal) return autoplayTapPlayer();
		autoplayWalkWorld(goal.x * widthInPixels, goal.y * heightInPixels);
	} else if (player.place == PLACE_LAIR) {
		const monsters = engineObjects.filter((o) => o instanceof Monster && o.hp),
			// Only those on screen, which is the lair: one dropped past its edge can't be seen or reached
			sacks = engineObjects.filter((o) => o instanceof Gold && !lairIsPointOutside(player.lair, o.x, o.y));
		const [px, py] = islandWorldToScreen(player.x, player.y);
		const near = (list) =>
			list
				.map((o) => islandWorldToScreen(o.x, o.y))
				.sort((a, b) => Math.hypot(a[0] - px, a[1] - py) - Math.hypot(b[0] - px, b[1] - py))[0];
		if (monsters.length) {
			// Until it has died once, into it, to be hit. Then beside it on the player's side, facing it, where the sword
			// reaches.
			const [mx, my] = near(monsters);
			autoplayWalk(mx + (autoplayDeaths && (px < mx ? -1 : 1)) * AUTOPLAY_STAND * s, my);
		} else if (sacks.length) autoplayWalk(...near(sacks));
		// Dying monsters stay until their flash ends, then drop their gold
		else if (!engineObjects.some((o) => o instanceof Monster)) autoplayLeave();
	} else autoplayVisitTemple(player.lair);
}

/** In a temple or Home: press its button until done, then leave */
function autoplayVisitTemple(t) {
	if (!camIsAtLair()) return;
	if (!autoplayVisited.includes(t)) autoplayVisited.push(t);
	// The button's place: -1 left, 0 middle, 1 right. undefined leaves.
	let place;
	if (t.win) {
		if (!player.winTime) return;
		if (templeRestartAsked) return autoplayEnd("Done"); // the first offering only asks, the second would restart
		place = 0;
	} else if (t.home)
		place = autoplayHomePresses < 2 ? 0 : undefined; // music off and on again
	else if (t.know) place = templePage < KNOWLEDGE.length / KNOWLEDGE_PAGE - 1 ? 1 : undefined;
	else if (player.gold >= templeGetPrice(t)) {
		place = 0;
		autoplayShopped = zones.filter((z) => z.cleared).length;
	}

	if (place == undefined) return autoplayLeave();
	const i = templeGetButtons(t).findIndex(([_tile, buttonPlace]) => buttonPlace == place);
	if (templeButtonLit == i + 1) {
		if (autoplayTapPlayer() && t.home) autoplayHomePresses++;
	} else autoplayWalk(...templeGetButtonSpot(t, place));
}

/**
 * Stops with a report when nothing moves the game forward for AUTOPLAY_STUCK game seconds. Not when nothing changes: a
 * loop of walking in, dying and walking in again keeps changing things without getting anywhere.
 */
function autoplayCheckStuck() {
	const progress = JSON.stringify([
		lairs.map((l) => l.cleared + l.found),
		zones.map((z) => z.open),
		player.killed,
		player.statLevels,
		templePage,
		autoplayVisited.length,
		autoplayHomePresses,
		autoplayDeaths,
	]);
	if (progress != autoplayProgress) {
		autoplayProgress = progress;
		autoplayProgressTime = player.time;
	} else if (autoplayOn && player.time - autoplayProgressTime > AUTOPLAY_STUCK)
		autoplayEnd("STUCK going to " + autoplayStatus + ", place " + player.place);
	// It can't be hurt after the first death
	if (autoplayOn && autoplayDeaths > 1) autoplayEnd("DIED TWICE, going to " + autoplayStatus);
	if (autoplayOn && player.time > AUTOPLAY_MAX) autoplayEnd("TOO SLOW, going to " + autoplayStatus);
}

function autoplayEnd(result) {
	autoplayOn = 0;
	const passed = result == "Done" && autoplayDeaths == 1 && !autoplayErrors.length,
		loop = sessionStorage[AUTOPLAY_LOOP_KEY];
	// Not a human's time. With none before, the bot's stays: the Temple of Victory shows it while the bot stands there.
	if (autoplayBest) localStorage[BEST_KEY] = autoplayBest;
	const fights = lairs.filter((l) => !l.temple);
	autoplayReport = [
		"Autoplay: " + result + (autoplayDeaths ? "" : ", but it never died"),
		"Game time " +
			templeFormatTime(player.time) +
			", " +
			Math.round((performance.now() - autoplayStartMs) / 1000) +
			" s",
		"Realms open " + zones.filter((z) => z.open).length + " / " + zones.length,
		"Lairs cleared " + fights.filter((l) => l.cleared).length + " / " + fights.length,
		"Temples entered " + autoplayVisited.length + " / " + (lairs.length - fights.length),
		"Levels " +
			player.statLevels.map((n) => n + 1).join(" ") +
			", total " +
			player.statLevels.reduce((sum, n) => sum + n + 1, 0),
		"Gold collected " + playerGetTotalGold() + ", left " + player.gold,
		"Monsters killed " + autoplayKills + ", unique " + knowledgeCountKilled() + " / " + KNOWLEDGE.length,
		"Deaths " + autoplayDeaths,
		"Seed " +
			autoplaySeed +
			", window " +
			innerWidth +
			" x " +
			innerHeight +
			": #" +
			autoplaySeed +
			" in the URL replays it",
		"Detours " + autoplayDetours + ", taps while zooming " + autoplayZoomTaps,
		"Inputs " + AUTOPLAY_INPUTS.map((name, i) => name + " " + autoplayInputCounts[i]).join(", "),
		"Errors " + autoplayErrors.length + (autoplayErrors.length ? ": " + autoplayErrors[0] : ""),
	];
	if (loop) {
		const [runs, wins] = loop.split(" ").map(Number);
		autoplayReport.push("Run " + (runs + 1) + ", passed " + (wins + +passed) + (passed ? "" : ": stopped"));
		// One game per page under ?fast (tools/play.cjs): on a busy machine the next game's report could replace this one
		// before it's read, under the wrong seed
		if (passed && location.search != "?fast") {
			sessionStorage[AUTOPLAY_LOOP_KEY] = runs + 1 + " " + (wins + 1);
			setTimeout(() => {
				location.hash = "" + (1 + (Date.now() % 999999));
				location.reload();
			}, AUTOPLAY_NEXT);
		} else delete sessionStorage[AUTOPLAY_LOOP_KEY];
	}
	console.log(autoplayReport.join("\n"));
}

function autoplayDraw() {
	const s = screenShortSide / 40;
	(autoplayOn ? ["Autoplay x" + autoplaySpeed + ": " + autoplayStatus] : autoplayReport).forEach((line, i) =>
		hudDrawText(line, s, screenHeight - s * (autoplayOn ? 5 : 19 - i * 1.2), s, "left", i ? "#fff" : "#ff0")
	);
}
