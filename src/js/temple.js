/** @format */

// Temples and the home are lairs too (temple: 1), so finding, entering, leaving and saving work the same.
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

/** Drawn with the HUD, so the buttons are in front of the player. s: the HUD's icon size */
function templeDraw(t, s) {
	// Altars blink to draw the player there
	for (const [tile, side, usable] of templeGetButtons(t))
		drawTile(
			tile,
			!usable
				? PAL_GREY
				: (playerSpot && playerSpot[BUTTON_COL_SIDE] == side) || (tile == SPRITE_ALTAR && engineIsBlinkOn(ALTAR_BLINK))
					? PAL_YELLOW
					: t.pal,
			...templeGetButtonSpot(side),
			ALTAR_SIZE * getSpriteSize(),
			side || 1
		);

	if (t.temple == TEMPLE_HOME) {
		hudDrawText("Home", screenWidth / 2, s * 2.5, s * 0.8);
		// The font is monospaced, so padded lines make columns
		const row = (i, name, value) =>
			hudDrawText(name.padEnd(9) + (value + "").padStart(7), screenWidth / 2, s * (3.8 + i * 0.7), s / 2);
		// Temples open in order, so there are no gaps
		STATS.forEach(([name], i) => {
			if (i < realmsOpen) row(i, name, player.statLevels[i] + 1);
		});
		if (realmsOpen >= KNOWLEDGE_REALM) row(STATS.length, "Monsters", knowledgeCountKilled() + "/" + KNOWLEDGE.length);
		if (player.winTime) row(STATS.length + 1, "Wild", player.wild);
		const [x, y] = templeGetButtonSpot(0);
		hudDrawText("Music " + (musicOn ? "ON" : "OFF"), x, y - s * 1.2, s / 2);
	} else {
		// Until templeWin, after the zoom: no best time may exist yet
		if (t.temple == VICTORY_REALM && !player.winTime) return;
		// Higher in the Temple of Knowledge, above its monster boxes
		hudDrawText("Temple of " + t.name, screenWidth / 2, s * (t.temple == KNOWLEDGE_REALM ? 2.3 : 3), s * 0.8);
		if (t.temple == VICTORY_REALM) {
			hudDrawText("You won in " + templeFormatTime(player.winTime), screenWidth / 2, s * 4, s / 2);
			hudDrawText("Best time " + templeFormatTime(localStorage[BEST_KEY]), screenWidth / 2, s * 5, s / 2);
			// From a realm opening to the next opening, the last's to winning. A realm is missing if the game was closed
			// after clearing the one before, but before its temple opened. Older saves have no deaths.
			templeLog.slice(1).forEach((end, i) => {
				const start = templeLog[i];
				if (end && start) {
					const died = start[LOG_COL_DEATHS] || 0;
					hudDrawText(
						"Realm " +
							(i + 1) +
							" " +
							templeFormatTime(end[LOG_COL_TIME] - start[LOG_COL_TIME]) +
							(end[LOG_COL_GOLD] - start[LOG_COL_GOLD] + "").padStart(9) +
							" gold" +
							(died ? died + DEATHS : "").padStart(6),
						screenWidth / 2,
						s * (6 + i * 0.6),
						s * 0.4
					);
				}
			});
			// The levels on winning. Saves that won before they were logged show NaN.
			hudDrawText(
				STATS.map(([name], i) => name + " " + (templeLog[GRID * GRID]?.[i + LOG_COL_STATS] + 1)).join(", "),
				screenWidth / 2,
				s * 11.3,
				s * 0.3
			);
		} else if (t.temple == KNOWLEDGE_REALM) templeKnowledgeDraw(s);
		else {
			hudDrawText("Level " + (player.statLevels[t.temple - 1] + 1), screenWidth / 2, s * 4, s / 2);
			hudDrawText("Donate " + templeGetPrice(t) + " gold to level up.", screenWidth / 2, s * 5, s / 2);
		}
	}
}

/** Seconds as h:mm:ss */
function templeFormatTime(seconds) {
	return new Date(seconds * 1000).toISOString().slice(12, 19);
}
