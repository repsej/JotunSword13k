/** @format */

// ---------- tileset ----------

// The sprites are TILE_SIZE x TILE_SIZE tiles of 2 bit (4 colour) pixels. Colour index: 0 = transparent, 1 = light,
// 2 = mid, 3 = dark. They're drawn in src/gfx/rpg-tileset.xcf, and the build packs the used ones into the string
// TILESET (_tiles_GEN.js, made by tools/tiles.cjs): one tile after another, one character "0"-"3" per pixel.
// A tile's number is its place in tools/tiles.cjs's USED list, not its place in the xcf.
const TILE_SIZE = 15;

// Tile numbers of the sprites
const SPRITE_LOGO = 0; // 2 tiles wide
const SPRITE_GOLD = 2;
const SPRITE_LAIR = 3;
const SPRITE_PLAYER = 17;
const SPRITE_PLAYER_ATTACK = 18;
const SPRITE_DODO = 23;
const SPRITE_TEMPLE = 24;
const SPRITE_ALTAR = 25;
const SPRITE_HOME = 26;

// ---------- drawing ----------

/** @type {Record<string, HTMLCanvasElement>} each tile in each palette drawn once, one canvas pixel per sprite pixel */
const tileCanvases = {};

/**
 * Draws a tile from the tileset in palette pal (an index into PALETTES), top left at x, y. The first time a tile is
 * drawn in a palette, it's drawn pixel by pixel into its own small canvas. After that it's one scaled drawImage.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} tile tile number (see TILESET)
 * @param {number} pal
 * @param {number} s canvas pixels per sprite pixel
 * @param {number} tilesWide for sprites spanning several tiles to the right (e.g. the logo)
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
				// Past the right edge of a tile: the next tile
				const i =
					+TILESET[(tile + Math.floor(px / TILE_SIZE)) * TILE_SIZE * TILE_SIZE + py * TILE_SIZE + (px % TILE_SIZE)];
				if (i) {
					cx.fillStyle = PALETTES[pal][i - 1];
					cx.fillRect(px, py, 1, 1);
				}
			}
	}
	ctx.imageSmoothingEnabled = false; // hard edged pixels (reset by every canvas resize, so set each time)
	ctx.drawImage(c, x, y, w * s, TILE_SIZE * s);
}
