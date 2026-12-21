/** @format */

// Trimmed from LittleJS's utilities: only what the game uses

const PI = Math.PI;

// The most used Math functions by short names, which the minifier shortens further. Fewer bytes than Math.x.
const { min, max, floor, random } = Math;

function abs(value) {
	return Math.abs(value);
}

function sign(value) {
	return Math.sign(value);
}

function clamp(value, min = 0, max = 1) {
	return value < min ? min : value > max ? max : value;
}

/** Between valueB and valueA */
function rand(valueA = 1, valueB = 0) {
	return valueB + random() * (valueA - valueB);
}

/** Seeded xorshift: the same seed gives the same numbers. Returns a function that works like rand. */
function randomGenerator(seed) {
	return (valueA = 1, valueB = 0) => {
		seed ^= seed << 13;
		seed ^= seed >>> 17;
		seed ^= seed << 5;
		return valueB + ((valueA - valueB) * abs(seed % 1e9)) / 1e9;
	};
}

/** Whole numbers from 0 to n - 1. rng: rand or a randomGenerator */
function randInt(rng, n) {
	return floor(rng(n));
}
