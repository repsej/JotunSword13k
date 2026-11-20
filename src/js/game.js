/** @format */

const engine = new Engine(document.getElementById("game"));

// Tileset sprites (tile 0 is the palette swatch)
const SPRITE_PLAYER = 1;
const SPRITE_ORC = 2;

loadTileset("rpg-tileset.png", () => {
	// let orc1 = new GameObject(100, 100, tileSprite(SPRITE_ORC), PAL_GREEN);
	// let orc2 = new GameObject(200, 150, tileSprite(SPRITE_ORC), PAL_RED);

	// engine.add(orc1);
	// engine.add(orc2);

	let player = new Player(tileSprite(SPRITE_PLAYER));

	engine.add(player);

	engine.setBgFunction(() => {
		islandDraw();
	});

	console.log("GAME START");

	engine.start();
});
