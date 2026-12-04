/** @format */

// A tile's number is its place in tools/tiles.cjs's USED list, not its place in the xcf
const TILE_SIZE = 15;

const SPRITE_LOGO = 0; // 2 tiles wide
const SPRITE_GOLD = 2;
const SPRITE_LAIR = 3;
const SPRITE_PLAYER = 17;
const SPRITE_PLAYER_ATTACK = 18;
const SPRITE_PLAYER_STEP = 31; // the player's second frame
const SPRITE_BAT = 13;
const SPRITE_DODO = 23;
const SPRITE_TEMPLE = 24;
const SPRITE_ALTAR = 25;
const SPRITE_HOME = 26;
const SPRITE_MISSILE = 27;
const SPRITE_ARROW = 28; // points right
const SPRITE_MUSIC = 29;
const SPRITE_MARK = 30;
const SPRITE_OFF = 32; // a slash

/** @type {Record<string, HTMLCanvasElement>} by tile and palette */
const tileCanvases = {};

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} tile
 * @param {number} pal
 * @param {number} s canvas pixels per sprite pixel
 * @param {number} tilesWide
 */
function drawTile(ctx, tile, pal, x, y, s = 1, tilesWide = 1) {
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
					cx.fillStyle = PALETTES[pal][i - 1];
					cx.fillRect(px, py, 1, 1);
				}
			}
	}
	ctx.drawImage(c, x, y, w * s, TILE_SIZE * s);
}

/** Centred on (x, y), size canvas pixels wide. A negative fx or fy flips it. */
function drawTileCentred(ctx, tile, pal, x, y, size, fx = 1, fy = 1) {
	ctx.save();
	ctx.translate(x, y);
	ctx.scale((fx * size) / TILE_SIZE, (fy * size) / TILE_SIZE);
	drawTile(ctx, tile, pal, -TILE_SIZE / 2, -TILE_SIZE / 2);
	ctx.restore();
}
