/** @format */

// Sprite palettes: [light, mid, dark], matching tileset colour index 1, 2 and 3. A sprite is drawn with an index into
// PALETTES. Kept as one string of hex colours (3, 4 or 6 digits), "," between palettes, as that's fewer bytes.
// prettier-ignore
const PALETTES = (
	"e0f0a0 a0b048 383c10," + // 0 green (olive, apart from the grass and forest)
	"ffc0c8 e03040 580010," + // 1 red
	"8888ff 12347a 080462," + // 2 blue
	"e6b4ff 7c32d9 1e0032," + // 3 purple
	"ffff90 e8e030 8a8000," + // 4 yellow
	"bbb 777 333," + // 5 grey
	"ffc080 f06020 983008," + // 6 fire
	"e0c090 8a5a30 3a2410," + // 7 brown
	"fff a0d0f0 4070a0," + // 8 ice
	"fff8d8 d8c8a0 786848," + // 9 bone
	"808088 282830 000," + // 10 shadow
	"a0f0e0 30a090 103028," + // 11 sea
	"ffe8a0 e0a020 704000," + // 12 gold
	"fff fff fff," + // 13 white: hit blink, logo flash
	"fff aab fc4," + // 14 logo: sword white, letters gold
	"0001 0001 0001," + // 15 logo shadow: semi-transparent black
	"000 000 000" // 16 black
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
const PAL_BLACK = 16;
