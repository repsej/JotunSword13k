/** @format */

// Key 7 on the title: a bot plays the whole game, fast, to test it. It plays through engineClick like a tapping
// player: walking, entering, fighting, picking up gold, donating, leaving. It walks into the monsters until it's hurt,
// dies on the next hit and then can't be hurt. After that it kills one monster properly, then everything with one hit.
// Only called behind `if (AUTOPLAY)`: on in the dev build and make zip-autoplay, stripped from make zip.

const AUTOPLAY_SPEED = 20; // updates per frame
const AUTOPLAY_WAIT = 1000; // ms on the title before it starts by itself (make zip-autoplay)
const AUTOPLAY_STUCK = 30; // game seconds without progress
const AUTOPLAY_MAX = 3600; // game seconds: a loop that keeps changing things never looks stuck. A run takes about 700.
const AUTOPLAY_STAND = 0.85; // sprite sizes beside a monster, where the sword hits
const AUTOPLAY_NEAR = 0.15; // sprite sizes: close enough to a spot, so it doesn't click again and turn around

let autoplayOn = 0;
let autoplayHurt = 0; // the next hit kills, then it can't be hurt (autoplayDeaths)
let autoplayOneHit = 0;
/** @type {Lair[]} temples entered */
let autoplayVisited = [];
let autoplayHomePresses = 0;
let autoplayDeaths = 0; // counted at the hit: the player's update, and so autoplayTick, stops while dying
/** @type {string[]} */
let autoplayErrors = [];
let autoplayProgress = "";
let autoplayProgressTime = 0;
let autoplayStartMs = 0;
let autoplayBest;
let autoplayStatus = "";
/** @type {string[]} shown when it's done */
let autoplayReport = [];

/** AUTOPLAY 2 (make zip-autoplay) starts by itself, 1 (the dev build) on key 7 */
function autoplayListen() {
	if (AUTOPLAY > 1) setTimeout(autoplayStart, AUTOPLAY_WAIT);
	// Capture, so it runs before the title's own key handler
	addEventListener(
		"keydown",
		(e) => {
			if (e.keyCode != 55 || engineBgFunction != titleDraw) return;
			e.stopPropagation();
			autoplayStart();
		},
		true
	);
}

function autoplayStart() {
	if (autoplayOn || engineBgFunction != titleDraw) return;
	onkeydown = engineCanvas.onpointerup = null;
	delete localStorage[SAVE_KEY];
	autoplayBest = localStorage[BEST_KEY];
	autoplayOn = 1;
	autoplayStartMs = performance.now();
	addEventListener("error", (e) => autoplayErrors.push(e.message));
	audioContext.resume(); // only plays after a key or click: browsers block audio until then
	musicInit(0);
	fadeScreen(gameStart);
	tween(titleAnim, "boom", 0, 5, 500, easeInOut);
}

/** The rest of the frame's updates, after the normal one */
function autoplayFast(dt) {
	if (autoplayOn) for (let i = AUTOPLAY_SPEED; --i;) engineUpdate(dt);
}

function autoplaySize() {
	return spriteScale() * TILE_SIZE;
}

/** Walks the player's centre to screen position (x, y): the click is lower, as the feet walk to it */
function autoplayWalk(x, y) {
	const [px, py] = islandWorldToScreen(player.x, player.y);
	if (Math.hypot(x - px, y - py) > AUTOPLAY_NEAR * autoplaySize())
		engineClick = [x, y + (TILE_SIZE / 2) * spriteScale()];
}

function autoplayWalkWorld(x, y) {
	autoplayWalk(...islandWorldToScreen(x, y));
}

/** A tap on the player: zooms in, enters the lit lair, or presses the lit temple button */
function autoplayTapPlayer() {
	const [px, py] = islandWorldToScreen(player.x, player.y);
	engineClick = [px, py + (TILE_SIZE / 2) * spriteScale()];
}

/** A tap on the screen's left edge leaves the lair, temple or realm */
function autoplayLeave() {
	engineClick = [1, islandWorldToScreen(player.x, player.y)[1]];
}

/** The next temple or lair to go to */
function autoplayGoal() {
	const open = lairs.filter((l) => l.temple && templeOpen(l)),
		here = islandZoneAt(player.x, player.y),
		stats = open.filter((l) => l.stat >= 0).sort((a, b) => player.lvl[a.stat] - player.lvl[b.stat]);
	return (
		open.find((l) => !l.win && !autoplayVisited.includes(l)) ||
		// Between realms: back to the temple of the lowest stat, if there's gold for it
		(!lairs.some((l) => l.zone == here && !l.cleared) && stats[0] && player.gold >= templePrice(stats[0])
			? stats[0]
			: 0) ||
		REVEAL_ORDER.flatMap((z) => (zones[z].revealed ? lairs.filter((l) => l.zone == z && !l.cleared) : []))[0] ||
		open.find((l) => l.win)
	);
}

/** Called at the start of the player's update */
function autoplayTick() {
	if (player.hp < player.maxHp) autoplayHurt = 1;
	if (autoplayDeaths && player.killed.some((k) => k)) autoplayOneHit = 1;
	autoplayCheckStuck();
	if (islandZooming() || player.dying || !autoplayOn) return;

	const goal = autoplayGoal(),
		s = autoplaySize();
	if (!goal) return;
	autoplayStatus = goal ? lairName(goal) + " in realm " + (REVEAL_ORDER.indexOf(goal.zone) + 1) : "";

	if (player.place == PLACE_OVERWORLD) {
		// Realm by realm in reveal order, as neighbours in it share a side, so the path never crosses a hidden realm
		const from = REVEAL_ORDER.indexOf(islandZoneAt(player.x, player.y)),
			to = REVEAL_ORDER.indexOf(goal.zone);
		if (from == to) autoplayTapPlayer();
		else autoplayWalkWorld(...islandZoneCentre(REVEAL_ORDER[from + Math.sign(to - from)]));
	} else if (player.place == PLACE_ZONE) {
		if (goal.zone != player.camZone) return autoplayLeave();
		if (lairLit == goal) return autoplayTapPlayer();
		autoplayWalkWorld(goal.x * widthInPixels, goal.y * heightInPixels);
	} else if (player.place == PLACE_LAIR) {
		const monsters = engineObjects.filter((o) => o instanceof Monster && o.hp),
			sacks = engineObjects.filter((o) => o instanceof Gold);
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
	} else autoplayTemple(player.lair);
}

/** In a temple or Home: press its button until done, then leave */
function autoplayTemple(t) {
	if (!camZoomedToLair()) return;
	if (!autoplayVisited.includes(t)) autoplayVisited.push(t);
	// The button's place: -1 left, 0 middle, 1 right. undefined leaves.
	let place;
	if (t.win) {
		if (!player.won) return;
		if (templeReset) return autoplayEnd("Done"); // the first offering only asks, the second would restart
		place = 0;
	} else if (t.home)
		place = autoplayHomePresses < 2 ? 0 : undefined; // music off and on again
	else if (t.know) place = templePage < KNOWLEDGE.length / KNOWLEDGE_PAGE - 1 ? 1 : undefined;
	else place = player.gold >= templePrice(t) ? 0 : undefined;

	if (place == undefined) return autoplayLeave();
	const i = templeButtons(t).findIndex((b) => b[1] == place);
	if (templeLit == i + 1) {
		autoplayTapPlayer();
		if (t.home) autoplayHomePresses++;
	} else autoplayWalk(...templeButtonSpot(t, place));
}

/** Stops with a report when nothing changes for AUTOPLAY_STUCK game seconds */
function autoplayCheckStuck() {
	const progress = JSON.stringify([
		player.place,
		player.camZone,
		Math.round(player.x * 10),
		Math.round(player.y * 10),
		lairs.map((l) => l.cleared + l.found),
		player.gold,
		player.lvl,
		templePage,
		autoplayVisited.length,
		autoplayHomePresses,
		engineObjects.length,
		engineObjects.reduce((sum, o) => sum + (o.hp || 0), 0),
	]);
	if (progress != autoplayProgress) {
		autoplayProgress = progress;
		autoplayProgressTime = player.time;
	} else if (autoplayOn && player.time - autoplayProgressTime > AUTOPLAY_STUCK)
		autoplayEnd("STUCK going to " + autoplayStatus + ", place " + player.place);
	if (autoplayOn && player.time > AUTOPLAY_MAX) autoplayEnd("TOO SLOW, going to " + autoplayStatus);
}

function autoplayEnd(result) {
	autoplayOn = 0;
	// Not a human's time. With none before, the bot's stays: the Temple of Victory shows it while the bot stands there.
	if (autoplayBest) localStorage[BEST_KEY] = autoplayBest;
	const fights = lairs.filter((l) => !l.temple);
	autoplayReport = [
		"Autoplay: " + result + (autoplayDeaths ? "" : ", but it never died"),
		"Game time " + templeTime(player.time) + ", " + Math.round((performance.now() - autoplayStartMs) / 1000) + " s",
		"Realms open " + zones.filter((z) => z.open).length + " / " + zones.length,
		"Lairs cleared " + fights.filter((l) => l.cleared).length + " / " + fights.length,
		"Temples entered " + autoplayVisited.length + " / " + (lairs.length - fights.length),
		"Levels " + player.lvl.map((n) => n + 1).join(" ") + ", gold " + player.gold,
		"Monsters killed " + KNOWLEDGE.filter(([, type, version]) => (player.killed[type] >> version) & 1).length,
		"Deaths " + autoplayDeaths,
		"Errors " + autoplayErrors.length + (autoplayErrors.length ? ": " + autoplayErrors[0] : ""),
	];
	console.log(autoplayReport.join("\n"));
}

function autoplayDraw(ctx) {
	const s = min(W, H) / 40;
	(autoplayOn ? ["Autoplay x" + AUTOPLAY_SPEED + ": " + autoplayStatus] : autoplayReport).forEach((line, i) =>
		hudText(ctx, line, s, H - s * (autoplayOn ? 5 : 14 - i * 1.2), s, "left", i ? "#fff" : "#ff0")
	);
}
