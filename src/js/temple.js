/** @format */

// Temples and the home are lairs too (temple: its realm's number, or TEMPLE_HOME), so finding, entering, leaving and saving work the same.
// A temple stays closed until its realm is cleared.
const HOME_REALM = 1;
const TEMPLE_HOME = -1;
const VICTORY_REALM = 9;
// By realm: Strength red, Health pink, Movement cyan, Length blue, Fury fire, Luck green, Healing purple, Knowledge ice,
// Victory gold. Not grey (closed), yellow (lit) or brown (Home).
const TEMPLE_PALETTES = [1, 14, 15, 2, 6, 0, 3, 8, 11];
const TEMPLE_ARROW = 0.25; // of the screen's shorter side from the centre
const TEMPLE_SIZE = 0.8; // of the screen's shorter side
const ALTAR_SIZE = 0.6; // sprite sizes
const ALTAR_BLINK = 600; // ms
const BEST_KEY = "jotun13kBest"; // not in the save, so it survives starting over
const WIN_SPARKLE = 3; // seconds
const WIN_SPARKLE_DENSITY = 30;
const WIN_NOTES = [0, 4, 7, 12, 16, 19, 24]; // semitones
const WIN_NOTE_TIME = 0.1; // seconds
const BUTTON_COL_SIDE = 1;
const BUTTON_COL_ACTION = 3;
let templeRestartAsked = 0; // the first offering at the Temple of Victory only asks
const DEATHS = "\u2020"; // a dagger, after the number of deaths. In Courier New, so as wide as the other letters.
// Columns of templeLog
const LOG_COL_TIME = 0;
const LOG_COL_GOLD = 1;
const LOG_COL_DEATHS = 2;
const LOG_COL_STATS = 2; // the first stat level, only on winning
/**
 * [time, all gold collected, deaths] when each realm can be reached, in REVEAL_ORDER: when the temple of the realm before
 * opens, after its last lair's gold is picked up. The deaths count until the next realm's. Then [time, all gold
 * collected, ...stat levels] on winning.
 */
let templeLog = [[0, 0, 0]];

/** Screen pixels from the temple's centre, so the altar stands just above the screen edge where a double tap leaves */
function templeGetAltarOffset() {
	return ((1 - 2 * EDGE_CLICK) * screenShortSide - ALTAR_SIZE * getSpriteSize()) / 2;
}

function templeCreate(zone) {
	const [x, y] = islandZoneCentre(zone);
	lairs.push({
		x,
		y: y + ISLAND_DOWN / GRID,
		zone,
		temple: zone + 1,
		name: ["Knowledge", "Victory"][zone - STATS.length] || STATS[zone][STAT_COL_NAME],
		pal: TEMPLE_PALETTES[zone],
		found: 1,
		cleared: 1,
	});
}

/** Lairs and Home never are */
function templeIsClosed(l) {
	return l.temple > realmsOpen;
}

/** Every realm has one, and it names the realm */
function templeFindInRealm(zone) {
	return lairs.find((t) => t.temple == zone + 1);
}

/** Opens it once the player sees the cleared realm */
function templeOpen(zone) {
	if (zone == realmsOpen && zone < realmsCleared) {
		realmsOpen++;
		templeLog[realmsOpen] = [player.time, playerGetTotalGold(), 0];
		soundAppear();
		sparkleLair(templeFindInRealm(zone));
	}
}

function templeGetPrice(t) {
	return t.temple < KNOWLEDGE_REALM ? (player.statLevels[t.temple - 1] + 1) * STAT_GOLD : 0;
}

/**
 * Each: [tile, side (-1 left, 0 middle, 1 right), usable, action]
 * @returns {[number, number, boolean, () => any][]}
 */
function templeGetButtons(t) {
	return t.temple == TEMPLE_HOME
		? [[SPRITE_MUSIC, 0, true, musicToggle]]
		: t.temple == KNOWLEDGE_REALM
			? templeKnowledgeGetButtons()
			: [[SPRITE_ALTAR, 0, player.gold >= templeGetPrice(t), () => templeDonate(t)]];
}

/** Screen position: low in the temple, above the screen edge */
function templeGetButtonSpot(side) {
	const [sx, sy] = lairGetScreenPosition(player.lair);
	return [sx + side * TEMPLE_ARROW * screenShortSide, sy + templeGetAltarOffset()];
}

/** The first visit to the Temple of Victory stops the clock, once the camera is there */
function templeWin() {
	player.winTime = player.time;
	localStorage[BEST_KEY] = min(localStorage[BEST_KEY] || 1e9, player.winTime);
	templeLog[GRID * GRID] = [player.winTime, playerGetTotalGold(), ...player.statLevels];
	if (DEBUG) debugStatsLog();
	WIN_NOTES.forEach((n, i) => soundAppear(n, 0, 1, audioContext.currentTime + i * WIN_NOTE_TIME));
	sparkle(0, 0, screenWidth, screenHeight, WIN_SPARKLE, WIN_SPARKLE_DENSITY);
}

function templeDonate(t) {
	if (t.temple == VICTORY_REALM) {
		if (templeRestartAsked) {
			document.onvisibilitychange = null; // or it saves again while reloading
			delete localStorage[SAVE_KEY];
			location.reload();
		}
		templeRestartAsked = 1;
		soundAppear();
		return;
	}
	player.gold -= templeGetPrice(t);
	player.statLevels[t.temple - 1]++;
	soundPickup();
	burst(player, t.pal, 24, 2);
}

/** Undefined where only leaving is left */
function templeGetHint(t) {
	if (t.temple == TEMPLE_HOME) return playerSpot && "Turn music " + (musicOn ? "off" : "on");
	if (t.temple == VICTORY_REALM)
		return playerSpot ? "Offer " + (templeRestartAsked ? "again " : "") + "to restart" : "Move to altar to restart";
	if (t.temple != KNOWLEDGE_REALM && player.gold >= templeGetPrice(t))
		return playerSpot ? "Donate to level up" : "Move to altar to donate";
}

/** A centred line. y and size are in HUD icon sizes, the screen's shorter side is 15. */
function templeDrawText(text, y, size = 0.5) {
	const s = hudGetIconSize();
	hudDrawText(text, screenWidth / 2, s * y, s * size);
}

/** Drawn with the HUD, so the buttons are in front of the player */
function templeDraw(t) {
	// Altars blink to draw the player there
	for (const [tile, side, usable] of templeGetButtons(t)) {
		const lit =
			(playerSpot && playerSpot[BUTTON_COL_SIDE] == side) || (tile == SPRITE_ALTAR && engineIsBlinkOn(ALTAR_BLINK));
		drawTile(
			tile,
			!usable ? PAL_GREY : lit ? PAL_YELLOW : t.pal,
			...templeGetButtonSpot(side),
			ALTAR_SIZE * getSpriteSize(),
			side || 1
		);
	}

	if (t.temple == TEMPLE_HOME) templeDrawHome();
	else if (t.temple == KNOWLEDGE_REALM) templeKnowledgeDraw(t);
	else if (t.temple == VICTORY_REALM) templeDrawVictory(t);
	else {
		templeDrawText(lairGetName(t), 3, 0.8);
		templeDrawText("Level " + (player.statLevels[t.temple - 1] + 1), 4);
		templeDrawText("Donate " + templeGetPrice(t) + " gold to level up.", 5);
	}
}

function templeDrawHome() {
	templeDrawText("Home", 2.5, 0.8);
	// The font is monospaced, so padded lines make columns
	const drawRow = (i, name, value) => templeDrawText(name.padEnd(9) + (value + "").padStart(7), 3.8 + i * 0.7);
	// Temples open in order, so there are no gaps
	STATS.slice(0, realmsOpen).forEach(([name], i) => drawRow(i, name, player.statLevels[i] + 1));
	if (realmsOpen >= KNOWLEDGE_REALM) drawRow(STATS.length, "Monsters", knowledgeCountKilled() + "/" + KNOWLEDGE.length);
	if (player.winTime) drawRow(STATS.length + 1, "Wild", player.wild);
	const [x, y] = templeGetButtonSpot(0),
		s = hudGetIconSize();
	hudDrawText("Music " + (musicOn ? "ON" : "OFF"), x, y - s * 1.2, s / 2);
}

function templeDrawVictory(t) {
	// Until templeWin, after the zoom: no best time may exist yet
	if (!player.winTime) return;
	templeDrawText(lairGetName(t), 3, 0.8);
	templeDrawText("You won in " + templeFormatTime(player.winTime), 4);
	templeDrawText("Best time " + templeFormatTime(localStorage[BEST_KEY]), 5);
	// From a realm opening to the next opening, the last's to winning. A realm is missing if the game was closed after
	// clearing the one before, but before its temple opened. Older saves have no deaths.
	templeLog.slice(1).forEach((end, i) => {
		const start = templeLog[i];
		if (!end || !start) return;
		const died = start[LOG_COL_DEATHS] || 0;
		templeDrawText(
			"Realm " +
				(i + 1) +
				" " +
				templeFormatTime(end[LOG_COL_TIME] - start[LOG_COL_TIME]) +
				(end[LOG_COL_GOLD] - start[LOG_COL_GOLD] + "").padStart(9) +
				" gold" +
				(died ? died + DEATHS : "").padStart(6),
			6 + i * 0.6,
			0.4
		);
	});
	// The levels on winning. Saves that won before they were logged show NaN.
	templeDrawText(
		STATS.map(([name], i) => name + " " + (templeLog[GRID * GRID]?.[i + LOG_COL_STATS] + 1)).join(", "),
		11.3,
		0.3
	);
}

/** Seconds as h:mm:ss */
function templeFormatTime(seconds) {
	return new Date(seconds * 1000).toISOString().slice(12, 19);
}
