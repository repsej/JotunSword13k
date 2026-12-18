/** @format */

// A tile's number is its place in tools/tiles.cjs's USED list, not its place in the xcf
const TILE_SIZE = 15;

const SPRITE_LOGO = 0; // 2 tiles wide
const SPRITE_GOLD = 2;
const SPRITE_LAIR = 3;
const SPRITE_ORC = 4;
const SPRITE_CRAB = 11;
const SPRITE_SLIME = 12;
const SPRITE_BAT = 13;
const SPRITE_SPIDER = 14;
const SPRITE_PLAYER = 17;
const SPRITE_PLAYER_ATTACK = 18;
const SPRITE_TEMPLE = 24;
const SPRITE_ALTAR = 25;
const SPRITE_HOME = 26;
const SPRITE_MISSILE = 27;
const SPRITE_ARROW = 28; // points right
const SPRITE_MUSIC = 29;
const SPRITE_MARK = 30;
const SPRITE_PLAYER_STEP = 31; // the player's second frame
const SPRITE_OFF = 32; // a slash
const SPRITE_SHADOW = 33;

// By tile: from its centre down to its shadow, times its size. The others' 0.5 is the bottom of the tile.
const SHADOW_DOWN = { [SPRITE_SPIDER]: 0.2, [SPRITE_SLIME]: 0.35, [SPRITE_CRAB]: 0.3 };

const SHADOW_SIZE = 0.75; // times the size of what casts it

/** @type {Record<string, HTMLCanvasElement>} by tile and palette */
const tileCanvases = {};

/** The tile in the palette, drawn once. A wide one is the tiles after it too. */
function tileCanvas(tile, pal, tilesWide = 1) {
	const w = TILE_SIZE * tilesWide,
		key = [tile, pal, tilesWide].join();
	let c = tileCanvases[key];
	if (!c) {
		c = tileCanvases[key] = document.createElement("canvas");
		c.width = w;
		c.height = TILE_SIZE;
		const cx = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
		for (let py = 0; py < TILE_SIZE; py++)
			for (let px = 0; px < w; px++) {
				// Column by column, so the next tile of a wide one follows on
				const i = +TILESET[(tile * TILE_SIZE + px) * TILE_SIZE + py];
				if (i) {
					cx.fillStyle = palColour(pal, i - 1);
					cx.fillRect(px, py, 1, 1);
				}
			}
	}
	return c;
}

/** Centred on (x, y), size canvas pixels high. A negative flipX or flipY mirrors it. */
function drawTile(tile, pal, x, y, size, flipX = 1, flipY = 1, tilesWide = 1) {
	engineCtx.save();
	engineCtx.translate(x, y);
	engineCtx.scale((flipX * size) / TILE_SIZE, (flipY * size) / TILE_SIZE);
	engineCtx.drawImage(tileCanvas(tile, pal, tilesWide), (-TILE_SIZE * tilesWide) / 2, -TILE_SIZE / 2);
	engineCtx.restore();
}

/** (x, y) is where it touches the ground, size how big the thing is, in canvas pixels */
function drawShadow(x, y, size, alpha = 1) {
	engineCtx.globalAlpha = alpha;
	drawTile(SPRITE_SHADOW, PAL_SHADOW, x, y, SHADOW_SIZE * size);
	engineCtx.globalAlpha = 1;
}
