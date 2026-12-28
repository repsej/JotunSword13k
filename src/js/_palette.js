/** @format */

// Hard and elite monsters have their palette darkened and greyer, with more contrast so it stays recognisable. By
// version: each digit becomes a * digit + b * the colour's grey + c. Brightness f, contrast k (around 7.5) and
// saturation s give a = f k s, b = f k (1 - s), c = 7.5 f (1 - k).
// Hard: f .7, k 1.3, s .7. Elite: f .45, k 1.6, s .4.
const PALETTE_DARK = [
	[1, 0, 0],
	[0.64, 0.27, -1.6],
	[0.29, 0.43, -2],
];
const PAL_COUNT = 19; // in the string. pal + version * PAL_COUNT is its darkened version.
const PAL_BRIGHT = 3 * PAL_COUNT; // pal + PAL_BRIGHT is its hit flash
const PAL_LIT = 2 * PAL_BRIGHT; // pal + PAL_LIT is a sign the player can enter
const HIT_BRIGHT = 0.75; // of the way to white
const LIT_BRIGHT = 0.5; // the same, for signs
const PALETTE_BRIGHT = [0, HIT_BRIGHT, LIT_BRIGHT]; // normal, PAL_BRIGHT, PAL_LIT
const LIGHT_DARKEN = 0.5; // the light colour goes this much of the way, so harder monsters keep a highlight

// [light, mid, dark] for tileset colours 1, 2 and 3. One string, as that's fewer bytes.
// prettier-ignore
const PALETTES = (
	"df9 9b5 351," + // 0 green
	"fdd d55 511," + // 1 red
	"bbf 35b 007," + // 2 blue
	"fdf 75b 535," + // 3 purple, soft: the player is the strong one
	"ff9 fd3 990," + // 4 yellow
	"bbb 777 333," + // 5 grey
	"fb9 d73 931," + // 6 fire
	"db9 953 331," + // 7 brown
	"fff 9df 579," + // 8 ice
	"ffd dd9 775," + // 9 bone
	"9fd 399 133," + // 10 sea
	"ff9 d93 750," + // 11 gold
	"ddd ddd ddd," + // 12 logo
	"000 000 000," + // 13 black
	"fdd b7b 735," + // 14 pink, soft: the player is the strong one
	"bff 59d 137," + // 15 cyan
	"fff ff9 db5,"  + // 16 bright gold, legendaries blink to it
	"fdb f3d 517," + // 17 player only: strong magenta, unlike any monster
	"0002 0004 0005" // 18 shadow: black, the fourth digit is how solid, so it fades out at the edge
)
	.split(",")
	.map((p) => p.split(" ").map((c) => [...c].map((d) => parseInt(d, 16))));

const PAL_RED = 1;
const PAL_YELLOW = 4;
const PAL_GREY = 5;
const PAL_FIRE = 6;
const PAL_BROWN = 7; // home
const PAL_GOLD = 11;
const PAL_GOLD_BRIGHT = 16;
const PAL_LOGO = 12;
const PAL_BLACK = 13;
const PAL_PLAYER = 17;
const PAL_SHADOW = 18;

/** Colour k of palette pal: the base palette darkened by its version, and brightened from PAL_BRIGHT up */
function paletteGetColour(pal, k) {
	const [a, b, o] = PALETTE_DARK[floor(pal / PAL_COUNT) % 3],
		bright = PALETTE_BRIGHT[floor(pal / PAL_BRIGHT)],
		v = PALETTES[pal % PAL_COUNT][k],
		grey = (v[0] + v[1] + v[2]) / 3;
	return (
		"#" +
		v
			.map((d) => {
				const full = clamp(a * d + b * grey + o, 0, 15),
					dark = k ? full : d + (full - d) * LIGHT_DARKEN;
				// 0-15 out as 00-ff, so darkening keeps its in-between steps. The 256 keeps the leading zero.
				return (((dark + (15 - dark) * bright) * 17 + 256) | 0).toString(16).slice(1);
			})
			.join("")
	);
}
