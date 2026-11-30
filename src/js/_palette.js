/** @format */

// Hard and extreme monsters have their palette darkened and greyer, with more contrast so it stays recognisable. The
// light colour stays as it is. By version: each digit becomes a * digit + b * the colour's grey + c. Brightness f,
// contrast k (around 7.5) and saturation s give a = f k s, b = f k (1 - s), c = 7.5 f (1 - k).
// Hard: f .7, k 1.3, s .7. Extreme: f .45, k 1.6, s .4.
const PALETTE_DARK = [
	[1, 0, 0],
	[0.64, 0.27, -1.6],
	[0.29, 0.43, -2],
];
const PAL_COUNT = 19; // in the string. Darkened copies follow, PAL_COUNT apart.

// [light, mid, dark] for tileset colours 1, 2 and 3. One string, as that's fewer bytes.
// prettier-ignore
const PALETTES = PALETTE_DARK.flatMap(([a, b, o]) => (
	"de9 9a4 341," + // 0 green
	"fcc c45 411," + // 1 red
	"abf 25a 006," + // 2 blue
	"ece 75b 212," + // 3 purple, soft: the player is the strong one
	"ff8 ed3 880," + // 4 yellow
	"bbb 777 333," + // 5 grey
	"fb8 d63 831," + // 6 fire
	"db8 853 321," + // 7 brown
	"fff 9ce 479," + // 8 ice
	"ffd dc9 764," + // 9 bone
	"888 223 000," + // 10 shadow
	"9ed 398 132," + // 11 sea
	"fe9 d92 740," + // 12 gold
	"ddd ddd ddd," + // 13 hit
	"000 000 000," + // 14 black
	"fcd b6a 634," + // 15 pink, soft: the player is the strong one
	"aef 49c 136," + // 16 cyan
	"fff ff8 db4,"  + // 17 bright gold, legendaries blink to it
	"fca e3c 516" // 18 player only: strong magenta, unlike any monster
)
	.split(",")
	.map((p) => p.split(" ").map((c, i) => {
		const v = [...c].map((d) => parseInt(d, 16)),
			grey = (v[0] + v[1] + v[2]) / 3;
		return "#" + (i ? v.map((d) => (clamp(a * d + b * grey + o, 0, 15) | 0).toString(16)).join("") : c);
	})));

const PAL_RED = 1;
const PAL_YELLOW = 4;
const PAL_GREY = 5;
const PAL_FIRE = 6;
const PAL_HOME = 7; // brown
const PAL_GOLD = 12;
const PAL_GOLD_BRIGHT = 17;
const PAL_HIT = 13;
const PAL_BLACK = 14;
const PAL_PLAYER = 18;
