/** @format */

// Nordic folk: a drone, a Dorian tune and a frame drum. Later zones are faster with busier drums.

let patterns = [[]]; // [instrument, pan, semitone or undefined (rest) per step...]
let musicSongLength = 0;

let instrumentParamaters = [
	[0.1, 0, 110, 0.2, 1, 0.5, 2, 1, , , , , , , , , , 1, , , -700], // drone, A2
	[0.6, 0, 220, 0.002, 0, 0.3, 1, 1.5, , , , , , , , , , 0.4, 0.08, , -2500], // lead, A3
	[0.75, 0, 120, 0.002, 0.03, 0.2, 0, 1, -0.5, , , , , 0.3], // frame drum
];

let instrumentList = [];

const MUSIC_INTRO = 4; // bars without the tune

// Seconds of silence between play-throughs, so the music comes and goes
const MUSIC_PAUSE_MIN = 20;
const MUSIC_PAUSE_MAX = 90;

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

function musicNote(d) {
	const octave = Math.floor(d / 7);
	return octave * 12 + MUSIC_SCALE[d - octave * 7];
}

function createMusic(level) {
	const rng = new RandomGenerator(117234 + (level + 1) * 9999);
	const pick = (a) => a[rng.int(a.length)];

	const intensity = Math.ceil(level / 3); // 0 overworld, 1-3
	musicTempo = 3 + intensity * 0.6 + rng.float(0, 0.6); // eighth notes per second
	// The overworld is in A. Zones in A, D or E, so coming back to the overworld feels like coming home.
	const key = level ? pick([0, 5, -5]) : 0;
	const rhythm = pick(MUSIC_RHYTHMS);
	const bar = rhythm.length;
	const beat = bar == 6 ? 3 : 2; // eighth notes per drum beat

	// Flute, lyre or fiddle
	const lead = instrumentParamaters[1].slice();
	lead[6] = rng.int(3);
	lead[3] = lead[6] == 1 ? 0.002 : 0.04;
	const drone = instrumentParamaters[0].slice();
	drone[4] = bar / musicTempo;
	instrumentList = [new Sound(drone), new Sound(lead), new Sound(instrumentParamaters[2])];

	// One bar, in scale degrees from its first note
	let step = 0;
	const motif = rhythm.map((hit) => {
		if (!hit) return;
		const note = step;
		step = clamp(step + pick([-1, -1, 1, 1, -2, 2, 0]), -3, 3);
		return note;
	});
	const inverted = motif.map((o) => o && -o);

	const play = (m, d) => m.map((o) => (o == undefined ? o : clamp(d + o, -3, 10)));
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

	const melody = [1, 0.1];
	const droneRoot = [0, -0.1];
	const droneFifth = [0, -0.1];
	const drum = [2, 0];

	tune.forEach((d, i) => {
		const pos = i % bar;
		const root = Math.floor((i / bar - MUSIC_INTRO) / 4) == 2 ? bRoot : 0;
		melody.push(d == undefined ? undefined : key + musicNote(d + 7));
		droneRoot.push(pos ? undefined : key + musicNote(root));
		droneFifth.push(pos ? undefined : key + musicNote(root + 4));
		drum.push(
			(intensity && !pos) || (intensity > 1 && !(pos % beat)) || (intensity > 2 && rng.float() < 0.3) ? 0 : undefined
		);
	});

	patterns = [[melody, droneRoot, droneFifth, drum]];
	musicSongLength = melody.length - 2;
}

const MUSIC_VOLUME = 0.5;
const MUSIC_KEY = "jotun13kMusic";
let musicOn = +(localStorage[MUSIC_KEY] ?? 1);

/** Turned on, the song starts from the beginning */
function musicToggle() {
	if ((localStorage[MUSIC_KEY] = musicOn = +!musicOn)) {
		musicStartTime = audioContext.currentTime;
		musicLastPlayedBeat = -1;
	}
}

// On the audio clock, not the frame rate: each frame schedules the beats starting within MUSIC_LOOKAHEAD
const MUSIC_LOOKAHEAD = 0.1;
let musicStartTime = 0;

function musicInit(level) {
	createMusic(level);
	musicStartTime = audioContext.currentTime;
	musicLastPlayedBeat = -1;
}

let musicLastPlayedBeat = -1;
let musicTempo = 5;

function musicUpdate() {
	let timeSinceStart = audioContext.currentTime - musicStartTime + MUSIC_LOOKAHEAD;

	if (timeSinceStart < 0) return;

	let beat = Math.floor(timeSinceStart * musicTempo);
	if (beat == musicLastPlayedBeat) return;
	musicLastPlayedBeat = beat;

	// The pause: timeSinceStart is negative until the song starts again
	if (beat >= musicSongLength) {
		musicStartTime += musicSongLength / musicTempo + rand(MUSIC_PAUSE_MIN, MUSIC_PAUSE_MAX);
		musicLastPlayedBeat = -1;
		return;
	}

	let when = musicStartTime + beat / musicTempo;

	if (!musicOn) return;

	for (const pat of patterns[0]) {
		let instrument = instrumentList[pat[0]];
		let pan = pat[1];
		let semitone = pat[(beat % (pat.length - 2)) + 2];

		if (typeof semitone == "number" && !isNaN(semitone)) {
			instrument.playNotePure(semitone, pan, MUSIC_VOLUME, when);
		}
	}
}
