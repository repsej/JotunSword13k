/** @format */

const engine = new Engine(document.getElementById("game"));

// Tileset sprites (tile 0 is the palette swatch)
const SPRITE_PLAYER = 18;
const SPRITE_PLAYER_ATTACK = 19;
const SPRITE_ORC = 2;
const SPRITE_LOGO = 11; // 2 tiles wide

loadTileset("t.png", () => {
	titleStart();
	engine.start();
});

function gameStart() {
	// let orc1 = new GameObject(17.5, 17.5, tileSprite(SPRITE_ORC), PAL_GREEN);
	// let orc2 = new GameObject(27.5, 22.5, tileSprite(SPRITE_ORC), PAL_RED);

	// engine.add(orc1);
	// engine.add(orc2);
	
	lairsCreate();
	const player = new Player();
	saveLoad(player);
	engine.add(player);
	engine.setBgFunction(islandDraw);
}
