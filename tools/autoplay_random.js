// Loaded before the game on the dev page and the make zip-autoplay page, never in make zip. The game reads Math.random
// once, at load, so this replaces it first. After seedRandom(seed) it repeats (Park-Miller), so an autoplay seed replays
// the same game; until then it's the browser's own.
var randomState = 0,
	browserRandom = Math.random;
function seedRandom(seed) {
	randomState = seed % 2147483646 || 1;
}
Math.random = () => (randomState ? ((randomState = (randomState * 16807) % 2147483647) - 1) / 2147483646 : browserRandom());
