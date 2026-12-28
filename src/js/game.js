/** @format */

engineInit(window["game"]);

// The files after this one aren't set up until the whole script has run
onload = () => {
	gameDrawIcon();
	titleStart();
	engineStart();
};

const GAME_ICON = 180; // pixels, iOS's size
const GAME_ICON_SCALE = 7; // icon pixels per sprite pixel

// The home screen icon: the player with its sword. On the title already, as iOS reads it when the page is added.
function gameDrawIcon() {
	engineCanvas.width = engineCanvas.height = GAME_ICON;
	engineCtx.imageSmoothingEnabled = false;
	engineCtx.fillStyle = "#696"; // also background_color in src/portfolio/manifest.json
	engineCtx.fillRect(0, 0, GAME_ICON, GAME_ICON);
	// A new player has the shortest sword. The game makes its own on start.
	player = new Player();
	// Facing right. The sword reaches 14 sprite pixels above the centre, the sprite 7.5 below, so the centre is moved down
	const middle = GAME_ICON / 2;
	drawTile(
		SPRITE_PLAYER,
		PAL_PLAYER,
		middle,
		middle + 3.25 * GAME_ICON_SCALE,
		TILE_SIZE * GAME_ICON_SCALE,
		-1,
		1,
		1,
		player.drawHeld
	);
	window["icon"].href = engineCanvas.toDataURL();
	engineResize();
}

// let, not var: roadroller's unpacker leaves short globals behind (o, M, x ...) and evals the game, so a mangled
// `var` without a value would start as one of those.
let player;

function gameStart() {
	lairsCreate();
	gameCreatePlayer();
	if (DEBUG && titleOpenAll) realmsCleared = realmsOpen = realmsShown = GRID * GRID;

	engineAdd(player);
	engineBgFunction = islandDraw;
}

function gameCreatePlayer() {
	player = new Player();
	saveLoad(player);
}
