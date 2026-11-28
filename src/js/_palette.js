/** @format */

// Sprite palettes: [light, mid, dark], matching tileset colour index 1, 2 and 3. A sprite is drawn with an index into
// PALETTES. Kept as one string of hex colours (3, 4 or 6 digits), "," between palettes, as that's fewer bytes.
// prettier-ignore
const PALETTES = (
	"de9 9a4 341," + // 0 green (olive, apart from the grass and forest)
	"fbc d34 501," + // 1 red
	"88f 137 006," + // 2 blue
	"ebf 73d 203," + // 3 purple
	"ff8 ed3 880," + // 4 yellow
	"bbb 777 333," + // 5 grey
	"fb8 e62 930," + // 6 fire
	"db8 853 321," + // 7 brown
	"fff 9ce 479," + // 8 ice
	"ffd dc9 764," + // 9 bone
	"888 223 000," + // 10 shadow
	"9ed 398 132," + // 11 sea
	"fe9 d92 740," + // 12 gold
	"ddd ddd ddd," + // 13 hit blink, logo flash
	"fff aab fc4," + // 14 logo: sword white, letters gold
	"0001 0001 0001," + // 15 logo shadow: semi-transparent black
	"000 000 000," + // 16 black
	"497 964 321" // 17 home
)
	.split(",")
	.map((p) => p.split(" ").map((c) => "#" + c));

const PAL_RED = 1;
const PAL_YELLOW = 4;
const PAL_GREY = 5;
const PAL_FIRE = 6;
const PAL_HOME = 17;
const PAL_GOLD = 12;
const PAL_HIT = 13;
const PAL_LOGO = 14;
const PAL_LOGO_SHADOW = 15;
const PAL_BLACK = 16;
