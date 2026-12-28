/** @format */

// The Temple of Knowledge: a book of every monster version, the ones killed shown dancing

const KNOWLEDGE_REALM = 8;
const KNOWLEDGE_COLUMNS = 5;
const KNOWLEDGE_PAGE = 10; // monsters
// In HUD icon sizes, the screen's shorter side is 15
const KNOWLEDGE_TOP = 4.9; // the first row's centre
const KNOWLEDGE_GAP = 2.8; // between columns, wide enough for the long names
const KNOWLEDGE_ROW = 4;
const KNOWLEDGE_SIZE = 0.75; // of a size 1 monster. The biggest, 3.9, stands out of its box.
const KNOWLEDGE_BOX = 2.4; // grey square for each monster
const KNOWLEDGE_MARGIN = 0.4; // above the first boxes, in the dark area behind them all
const KNOWLEDGE_DOT = 0.2; // the terrain dots at the bottom of a box
let templePage = 0;
/** [start level, MONSTERS index, version] of every monster, weakest first */
const KNOWLEDGE = MONSTERS.flatMap((monster, kind) =>
	MONSTER_VERSIONS.map((times, version) => [monster[MONSTER_COL_LEVEL] * times, kind, version])
).sort(([levelA], [levelB]) => levelA - levelB);

function knowledgeCountKilled() {
	return KNOWLEDGE.filter(([level, kind, version]) => monsterWasKilled(kind, version)).length;
}

/**
 * Two arrows that turn the pages, as in templeGetButtons
 * @returns {[number, number, boolean, () => any][]}
 */
function templeKnowledgeGetButtons() {
	const turn = (step) => {
		templePage += step;
		soundPing();
	};
	return [
		[SPRITE_ARROW, -1, templePage > 0, () => turn(-1)],
		[SPRITE_ARROW, 1, templePage < KNOWLEDGE.length / KNOWLEDGE_PAGE - 1, () => turn(1)],
	];
}

function templeKnowledgeDraw(t) {
	const s = hudGetIconSize(),
		width = s * KNOWLEDGE_GAP * KNOWLEDGE_COLUMNS,
		[x, y] = templeGetButtonSpot(0);
	templeDrawText(lairGetName(t), 2.3, 0.8);
	templeDrawText("Monsters " + knowledgeCountKilled() + "/" + KNOWLEDGE.length, 3.1, 0.4);
	hudDrawText(templePage + 1 + "/" + Math.ceil(KNOWLEDGE.length / KNOWLEDGE_PAGE), x, y + s / 4, s / 2);
	engineCtx.fillStyle = "#333";
	engineCtx.fillRect(
		(screenWidth - width) / 2,
		s * (KNOWLEDGE_TOP - KNOWLEDGE_BOX / 2 - KNOWLEDGE_MARGIN),
		width,
		(s * KNOWLEDGE_ROW * KNOWLEDGE_PAGE) / KNOWLEDGE_COLUMNS
	);
	KNOWLEDGE.slice(templePage * KNOWLEDGE_PAGE, (templePage + 1) * KNOWLEDGE_PAGE).forEach(knowledgeDrawMonster);
}

/** Killed, it dances in its box as in the lairs, else the box is empty but for the level and where it lives */
function knowledgeDrawMonster([level, kind, version], i) {
	const s = hudGetIconSize(),
		terrains = MONSTERS[kind][MONSTER_COL_TERRAINS],
		x = screenWidth / 2 + s * KNOWLEDGE_GAP * ((i % KNOWLEDGE_COLUMNS) - (KNOWLEDGE_COLUMNS - 1) / 2),
		y = s * (KNOWLEDGE_TOP + KNOWLEDGE_ROW * floor(i / KNOWLEDGE_COLUMNS)),
		box = s * KNOWLEDGE_BOX;
	engineCtx.fillStyle = "#666";
	engineCtx.fillRect(x - box / 2, y - box / 2, box, box);
	if (monsterWasKilled(kind, version)) {
		const [tile, _size, _startLevel, _hp, speed, _terrains, _pal, name] = MONSTERS[kind],
			step = floor((engineLast / 1000) * monsterGetDanceRate(tile, speed) + i) % 2 ? -1 : 1,
			[dir, flipY, grow] = monsterGetDancePose(tile, step),
			size = s * KNOWLEDGE_SIZE * monsterGetSize(kind, version, level);
		drawShadow(x, y + size * getShadowDown(tile), size);
		drawTile(
			tile,
			version == VERSION_LEGENDARY && engineIsBlinkOn(MONSTER_BLINK)
				? PAL_GOLD_BRIGHT
				: monsterGetPalette(kind, version),
			x,
			y,
			size * grow,
			-dir,
			flipY
		);
		hudDrawText(MONSTER_VERSION_NAMES[version].trim(), x, y + s * 1.9, s * 0.3);
		hudDrawText(name, x, y + s * (version ? 2.25 : 1.9), s * 0.3);
	}
	// Where it lives, in the island's colours, over the monster. One dot per terrain, in its top band's colour: shallow
	// water, not deep, and grass, not beach.
	TERRAIN_HEX.filter(
		(_, band) => terrains & TERRAIN_BITS[band] && TERRAIN_BITS[band] != TERRAIN_BITS[band + 1]
	).forEach((colour, k, lives) => {
		engineCtx.fillStyle = "#" + colour;
		engineCtx.fillRect(
			x + s * KNOWLEDGE_DOT * (2 * k - lives.length + 0.5),
			y + s * 0.9,
			s * KNOWLEDGE_DOT,
			s * KNOWLEDGE_DOT
		);
	});
	hudDrawText("Level " + level, x, y + s * 1.55, s * 0.3);
}
