/** @format */

// ---------- tileset ----------

// The tileset is a 2 bit (4 colour) image of TILE_SIZE x TILE_SIZE tiles, laid out left to right, top to bottom.
// Colour index: 0 = transparent, 1 = light, 2 = mid, 3 = dark.
// Tile 0 holds the palette swatch: its first 4 pixels are the colours for index 0, 1, 2 and 3.
const TILE_SIZE = 15;

// Tile indexes of the sprites
const SPRITE_LOGO = 1; // 2 tiles wide
const SPRITE_ORC = 2;
const SPRITE_GOLD = 4;
const SPRITE_LAIR = 6;
const SPRITE_PLAYER = 34;
const SPRITE_PLAYER_ATTACK = 35;
const SPRITE_DODO = 40;

let tilesetIndices; // Uint8Array of colour indices (0-3), one per tileset pixel
let tilesetWidth;

/**
 * Loads the tileset and converts it to colour indices, then calls onLoad.
 * @param {string} src
 * @param {() => void} onLoad
 */
function loadTileset(src, onLoad) {
	const img = new Image();
	img.onload = () => {
		const c = document.createElement("canvas");
		c.width = img.width;
		c.height = img.height;

		const ctx = c.getContext("2d");
		if (ctx == null) return;

		ctx.drawImage(img, 0, 0);
		const data = ctx.getImageData(0, 0, img.width, img.height).data;

		// Palette swatch in the top left corner
		const swatch = [];
		for (let i = 0; i < 4; i++) swatch.push(data.slice(i * 4, i * 4 + 4));

		tilesetWidth = img.width;
		tilesetIndices = new Uint8Array(img.width * img.height);

		for (let p = 0; p < tilesetIndices.length; p++) {
			// Nearest swatch colour (exact match for an unmodified 2 bit tileset)
			let best = 0;
			let bestDist = Infinity;
			for (let s = 0; s < 4; s++) {
				let dist = 0;
				for (let k = 0; k < 4; k++) dist += (data[p * 4 + k] - swatch[s][k]) ** 2;
				if (dist < bestDist) {
					bestDist = dist;
					best = s;
				}
			}
			tilesetIndices[p] = best;
		}

		onLoad();
	};
	img.src = src;
}

// ---------- drawing ----------

/**
 * Draws a tile from the tileset in palette pal (an index into PALETTES), top left at x, y. No caching: it's drawn
 * pixel by pixel every frame, as there are only a few sprites on screen.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} tile tileset index. Tile 0 is the palette swatch, so actual sprites start at 1.
 * @param {number} pal
 * @param {number} s canvas pixels per sprite pixel
 * @param {number} tilesWide for sprites spanning several tiles to the right (e.g. the logo)
 */
function drawTile(ctx, tile, pal, x, y, s = 1, tilesWide = 1) {
	const tilesPerRow = Math.floor(tilesetWidth / TILE_SIZE); // the tileset is trimmed, so not a whole number of tiles
	const start = Math.floor(tile / tilesPerRow) * TILE_SIZE * tilesetWidth + (tile % tilesPerRow) * TILE_SIZE;
	for (let py = 0; py < TILE_SIZE; py++)
		for (let px = 0; px < TILE_SIZE * tilesWide; px++) {
			const i = tilesetIndices[start + py * tilesetWidth + px];
			if (i) {
				ctx.fillStyle = PALETTES[pal][i - 1];
				ctx.fillRect(x + px * s, y + py * s, s * 1.05, s * 1.05); // a bit bigger, so anti-aliasing leaves no seams
			}
		}
}
