/** @format */

// Nordic folk: a drone, a Dorian tune and a frame drum. Later realms are faster with busier drums.

const MUSIC_KEY = "jotun13kMusic";
const MUSIC_VOLUME = 0.5;
// Quieter while fighting, so the monsters' ouches don't clash with the music
const MUSIC_FIGHT_VOLUME = 0.15;
// On the audio clock, not the frame rate: each frame schedules the beats starting within MUSIC_LOOKAHEAD
const MUSIC_LOOKAHEAD = 0.1;

/** Plays a beat of the song at an audioContext time */
let musicPlayBeat = (beat, when) => {};

const MUSIC_INTRO = 4; // bars without the tune

const MUSIC_SCALE = [0, 2, 3, 5, 7, 9, 10];

// Eighth notes: 6 = 6/8, 8 = 4/4. Gaps give the tune a recognisable rhythm.
const MUSIC_RHYTHMS = [
	[1, 0, 1, 1, 0, 1],
	[1, 0, 1, 1, 0, 0],
	[1, 1, 0, 1, 0, 0],
	[1, 0, 0, 1, 0, 1],
	[1, 0, 0, 1, 0, 0, 1, 0],
	[1, 0, 1, 1, 1, 0, 0, 0],
	[1, 1, 1, 0, 1, 0, 0, 0],
	[1, 0, 1, 0, 1, 1, 1, 0],
];

function musicGetSemitone(d) {
	return floor(d / 7) * 12 + MUSIC_SCALE[d % 7];
}

function musicInit(level) {
	const rng = randomGenerator(117234 + (level + 1) * 9999);
	const pick = (a) => a[randInt(rng, a.length)];

	const intensity = Math.ceil(level / 3); // 0 overworld, 1-3
	musicTempo = 3 + intensity * 0.6 + rng(0, 0.6); // eighth notes per second
	// The overworld is in A. Realms in A, D or E, so coming back to the overworld feels like coming home.
	const key = level ? pick([0, 5, -5]) : 0;
	const rhythm = pick(MUSIC_RHYTHMS);
	const bar = rhythm.length;
	const beatLength = bar == 6 ? 3 : 2; // eighth notes per drum beat

	// Flute, lyre or fiddle
	const leadShape = randInt(rng, 3),
		playDrone = createSound([0.1, 0, 110, 0.2, bar / musicTempo, 0.5, 2, 1, , , , , , , , , , , , , -700]), // A2
		playLead = createSound(
			[0.6, 0, 220, leadShape == 1 ? 0.002 : 0.04, 0, 0.3, leadShape, 1.5, , , , , , , , , , 0.4, 0.08, , -2500] // A3
		),
		playDrum = createSound([0.75, 0, 120, 0.002, 0.03, 0.2, , , -0.5, , , , , 0.3]);

	// One bar, in scale degrees from its first note
	let step = 0;
	const motif = rhythm.map((hit) => {
		if (!hit) return;
		const note = step;
		step = clamp(step + pick([-1, -1, 1, 1, -2, 2, 0]), -3, 3);
		return note;
	});
	const inverted = motif.map((o) => -o);

	const play = (m, d) => m.map((o) => clamp(d + o, -3, 10));
	const hold = (d) => [d, ...Array(bar - 1)];

	// Intro, then A A2 B A2, four bars each, all from the one motif. A ends open, A2 lands on the tonic, B is higher
	// and upside down.
	const start = pick([0, 2, 4]);
	const move = pick([-2, -1, 1, 2, 3]);
	const high = pick([4, 5, 7]);
	const a = [...play(motif, start), ...play(motif, start + move), ...play(motif, start), ...hold(pick([2, 4]))];
	const a2 = [...a.slice(0, 2 * bar), ...play(motif, start - move), ...hold(0)];
	const b = [...play(inverted, high), ...play(inverted, high - 1), ...play(motif, high - 2), ...hold(4)];
	const tune = [...Array(MUSIC_INTRO * bar), ...a, ...a2, ...b, ...a2];

	const bRoot = pick([0, 3, 6]); // the drone in B: I, IV or VII

	musicPlayBeat = (beat, when) => {
		const i = beat % tune.length,
			pos = i % bar,
			d = tune[i],
			root = floor((i / bar - MUSIC_INTRO) / 4) == 2 ? bRoot : 0,
			volume = musicFighting ? MUSIC_FIGHT_VOLUME : MUSIC_VOLUME;
		// Rests are undefined or NaN
		if (!isNaN(d)) playLead(key + musicGetSemitone(d + 7), 0.1, volume, when);
		if (!pos) {
			playDrone(key + musicGetSemitone(root), -0.1, volume, when);
			playDrone(key + musicGetSemitone(root + 4), -0.1, volume, when);
		}
		if ((intensity && !pos) || (intensity > 1 && !(pos % beatLength)) || (intensity > 2 && rng() < 0.3))
			playDrum(0, 0, volume, when);
	};
	musicRestart();
}

let musicOn = +(localStorage[MUSIC_KEY] ?? 1);

/** Turned on, the song starts from the beginning */
function musicToggle() {
	musicOn = +!musicOn;
	localStorage[MUSIC_KEY] = musicOn;
	if (musicOn) musicRestart();
}

let musicStartTime = 0;

function musicRestart() {
	musicStartTime = audioContext.currentTime;
	musicLastPlayedBeat = -1;
}

let musicFighting = 0;

let musicLastPlayedBeat = -1;
let musicTempo = 5;

function musicUpdate() {
	let timeSinceStart = audioContext.currentTime - musicStartTime + MUSIC_LOOKAHEAD;

	let beat = floor(timeSinceStart * musicTempo);
	if (beat == musicLastPlayedBeat) return;
	musicLastPlayedBeat = beat;

	if (musicOn) musicPlayBeat(beat, musicStartTime + beat / musicTempo);
}
