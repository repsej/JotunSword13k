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
	const gameCtx = engineCtx,
		icon = document.createElement("canvas");
	icon.width = icon.height = GAME_ICON;
	engineCtx = /** @type {CanvasRenderingContext2D} */ (icon.getContext("2d"));
	engineCtx.imageSmoothingEnabled = false;
	engineCtx.fillStyle = "#696"; // also background_color in src/portfolio/manifest.json
	engineCtx.fillRect(0, 0, GAME_ICON, GAME_ICON);
	// The sword reaches 14 sprite pixels above the centre, the sprite 7.5 below, so the centre is moved down
	engineCtx.translate(GAME_ICON / 2, GAME_ICON / 2 + 3.25 * GAME_ICON_SCALE);
	engineCtx.scale(-GAME_ICON_SCALE, GAME_ICON_SCALE); // facing right
	// A new player has the shortest sword. The game makes its own on start.
	player = new Player();
	drawTile(SPRITE_PLAYER, PAL_PLAYER, 0, 0, TILE_SIZE);
	player.drawHeld();
	engineCtx = gameCtx;
	window["icon"].href = icon.toDataURL();
}

// let, not var: roadroller's unpacker leaves short globals behind (o, M, x ...) and evals the game, so a mangled
// `var` without a value would start as one of those.
let player;

function gameStart() {
	lairsCreate();
	gameCreatePlayer();
	if (DEBUG && titleOpenAll) for (const z of zones) z.revealed = z.fade = 1;

	engineAdd(player);
	engineBgFunction = islandDraw;
}

function gameCreatePlayer() {
	player = new Player();
	saveLoad(player);
}
