// node tools/lairs.cjs dist/index.js
// Checks that every monster has a lair, run by make check and make zip. If not, it looks for a LAIR_SEED that has room
// for them all. It runs the game's own code with a fake browser, so it follows any change to the lairs or monsters.

const SEEDS = 1000; // to try
const fs = require("fs");
const vm = require("vm");

/** Stands in for any browser object: every property and call gives itself again */
const fake = new Proxy(function () {}, {
	get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : fake),
	set: () => true,
	apply: () => fake,
	construct: () => fake,
});
const browser = { DEBUG: false, AUTOPLAY: 0, VERSION: "", innerWidth: 1600, innerHeight: 900, localStorage: {} };
for (const name of ["AudioContext", "addEventListener", "document", "game"]) browser[name] = fake;
browser.window = browser;

const game = fs.readFileSync(process.argv[2], "utf8"),
	code = game.replace("const LAIR_SEED =", "let LAIR_SEED =");
if (code == game) {
	console.error("Lairs: can't find LAIR_SEED in the code, so tools/lairs.cjs must be changed too");
	process.exit(1);
}

const { used, homeless, found, never } = vm.runInNewContext(
	code +
		`;(() => {
	islandPrepare = islandUpdateSize; // no light map: slow, and only for drawing
	// The terrain is the same for every seed, and the slow part
	const heights = {},
		height = getTerrainHeight;
	getTerrainHeight = (x, y, area) => (heights[[x, y]] ??= height(x, y, area));

	const names = MONSTERS.map((monster) => monster[MONSTER_COL_NAME]),
		without = () => {
			lairs = [];
			lairsCreate();
			return names.filter((_, kind) => !lairs.some((l) => l.choices?.some((choice) => choice[0] == kind)));
		},
		used = LAIR_SEED,
		homeless = without();
	let never = homeless,
		found = -1;
	for (LAIR_SEED = 0; homeless.length && found < 0 && LAIR_SEED < ${SEEDS}; LAIR_SEED++) {
		const missing = without();
		never = never.filter((name) => missing.includes(name));
		if (!missing.length) found = LAIR_SEED;
	}
	return { used, homeless, found, never };
})()`,
	browser
);

if (homeless.length) {
	console.error(`Lairs: no lair with LAIR_SEED = ${used} for ${homeless.join(", ")}`);
	if (found >= 0) console.error(`LAIR_SEED = ${found} in src/js/lair.js has room for every monster`);
	else if (never.length) console.error(`${never.join(", ")} never got a lair in ${SEEDS} seeds: change the terrain or level`);
	else console.error(`None of ${SEEDS} seeds has room for every monster: give the ones that fit few lairs more terrains`);
	process.exit(1);
}
