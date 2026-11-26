/** @format */

// Sprite palettes: [light, mid, dark], matching tileset colour index 1, 2 and 3. A sprite is drawn with an index into
// PALETTES. Kept as one string of hex colours (3, 4 or 6 digits), "," between palettes, as that's fewer bytes.
// prettier-ignore
const PALETTES = (
	"dff8a6 7fc55d 436b2d," + // 0 green
	"ffd0d0 d66161 7b2d2d," + // 1 red
	"8888ff 12347a 080462," + // 2 blue
	"e6b4ff 7c32d9 1e0032," + // 3 purple
	"ffffa0 d9d661 7b7b2d," + // 4 yellow
	"999 666 333," + // 5 grey
	"ffd0a0 d66140 7b2d20," + // 6 fire
	"e0c090 8a5a30 3a2410," + // 7 brown
	"fff a0d0f0 4070a0," + // 8 ice
	"f0f0e0 b0b0a0 505048," + // 9 bone
	"a0a0a0 404048 101018," + // 10 shadow
	"a0f0e0 30a090 105048," + // 11 sea
	"fff3a0 e0b030 7a5010," + // 12 gold
	"fff fff fff," + // 13 white: hit blink
	"fff aab fc4," + // 14 logo: sword white, letters gold
	"0001 0001 0001," + // 15 logo shadow: semi-transparent black
	"eee eee eee," +// 16 logo flash
	"000 000 000" // 17 black
)
	.split(",")
	.map((p) => p.split(" ").map((c) => "#" + c));
const PAL_RED = 1;
const PAL_YELLOW = 4;
const PAL_GREY = 5;
const PAL_FIRE = 6;
const PAL_GOLD = 12;
const PAL_WHITE = 13;
const PAL_LOGO = 14;
const PAL_LOGO_SHADOW = 15;
const PAL_LOGO_FLASH = 16;
const PAL_BLACK = 17;
