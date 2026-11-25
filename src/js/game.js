/** @format */

const engine = new Engine(document.getElementById("game"));

// Tileset sprites (tile 0 is the palette swatch)
const SPRITE_PLAYER = 34;
const SPRITE_PLAYER_ATTACK = 35;
const SPRITE_ORC = 2;
const SPRITE_LOGO = 1; // 2 tiles wide

loadTileset("t.png", () => {
	titleStart();
	engine.start();
});

// The player object, created in gameStart() after the title screen.
// let, not var: roadroller's unpacker leaves short globals behind (o, M, x ...) and evals the game, so a mangled
// `var` without a value would start as one of those.
let player;

function gameStart() {
	// let orc1 = new GameObject(17.5, 17.5, tileSprite(SPRITE_ORC), PAL_GREEN);
	// let orc2 = new GameObject(27.5, 22.5, tileSprite(SPRITE_ORC), PAL_RED);

	// engine.add(orc1);
	// engine.add(orc2);

	lairsCreate();
	gameSaveLoad();
	if (DEBUG && titleOpenAll) for (let z = 0; z < GRID * GRID; z++) islandZoneOpen(z);

	engine.add(player);
	engine.setBgFunction(islandDraw);
}

function gameSaveLoad() {
	if (!player) player = new Player();

	saveLoad(player);
}
