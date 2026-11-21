/** @format */

// ---------- tileset ----------

// The tileset is a 2 bit (4 colour) image of TILE_SIZE x TILE_SIZE tiles, laid out left to right, top to bottom.
// Colour index: 0 = transparent, 1 = light, 2 = mid, 3 = dark.
// Tile 0 holds the palette swatch: its first 4 pixels are the colours for index 0, 1, 2 and 3.
const TILE_SIZE = 15;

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

/**
 * Sprite from the tileset. Tile 0 is the palette swatch, so actual sprites start at 1.
 * @param {number} index
 * @param {number} tilesWide for sprites spanning several tiles to the right (e.g. the logo)
 * @returns {Sprite}
 */
function tileSprite(index, tilesWide = 1) {
	const w = TILE_SIZE * tilesWide;
	const tilesPerRow = Math.floor(tilesetWidth / TILE_SIZE);
	const startX = (index % tilesPerRow) * TILE_SIZE;
	const startY = Math.floor(index / tilesPerRow) * TILE_SIZE;

	const pixels = [];
	for (let y = 0; y < TILE_SIZE; y++)
		for (let x = 0; x < w; x++) pixels.push(tilesetIndices[(startY + y) * tilesetWidth + startX + x]);

	return new Sprite(w, TILE_SIZE, pixels);
}

// ---------- sprite ----------

class Sprite {
	constructor(w, h, pixels) {
		this.w = w;
		this.h = h;
		this.pixels = pixels; // 0-3
	}

	/**
	 * @param {string[]} palette colours for index 1, 2 and 3 (light, mid, dark). Index 0 is transparent.
	 * @param {number} scale
	 */
	render(palette, scale = 1) {
		const c = document.createElement("canvas");
		c.width = this.w * scale;
		c.height = this.h * scale;

		const ctx = c.getContext("2d");
		if (!ctx) return;

		for (let y = 0; y < this.h; y++)
			for (let x = 0; x < this.w; x++) {
				let i = this.pixels[y * this.w + x];
				if (i > 0) {
					ctx.fillStyle = palette[i - 1];
					ctx.fillRect(x * scale, y * scale, scale, scale);
				}
			}

		return c;
	}
}
