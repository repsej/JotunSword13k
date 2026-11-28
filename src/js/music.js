/** @format */

// Generated Nordic folk music: a drone (root + fifth), a Dorian folk tune and a frame drum.
// All pieces share the mode so they blend. Zones get faster and busier drums the further you get.
// The overworld (0) is calm, with no drum.

let patterns = [[]]; // [instrument, pan, semitone or undefined (rest) per step...]
let musicSongLength = 0;

// ZzFX parameters
let instrumentParamaters = [
	[0.1, 0, 110, 0.2, 1, 0.5, 2, 1, , , , , , , , , , 1, , , -700], // 0 drone (filtered saw), A2. Sustain = one bar.
	[0.6, 0, 220, 0.002, 0, 0.3, 1, 1.5, , , , , , , , , , 0.4, 0.08, , -2500], // 1 lead, A3. Shape and envelope vary.
	[0.75, 0, 120, 0.002, 0.03, 0.2, 0, 1, -0.5, , , , , 0.3], // 2 frame drum: low thump, pitch falls to about half, a little noise
];

let instrumentList = [];

const MUSIC_INTRO = 4; // bars at the start of the song with no tune, only the drone and drums

// Seconds of silence after each play-through, picked at random, so the music comes and goes
const MUSIC_PAUSE_MIN = 20;
const MUSIC_PAUSE_MAX = 90;

// Dorian mode, semitones from the tonic
const MUSIC_SCALE = [0, 2, 3, 5, 7, 9, 10];

// Which steps of a bar the tune plays. Steps are eighth notes: 6 = 6/8, 8 = 4/4.
const MUSIC_RHYTHMS = [
	// Each has gaps so the song gets a recognisable rhythm, not a run of eighth notes
	[1, 0, 1, 1, 0, 1], // jig: long short, long short
	[1, 0, 1, 1, 0, 0], // long short, held
	[1, 1, 0, 1, 0, 0], // short short long, held
	[1, 0, 0, 1, 0, 1],
	[1, 0, 0, 1, 0, 0, 1, 0], // 3 + 3 + 2
	[1, 0, 1, 1, 1, 0, 0, 0],
	[1, 1, 1, 0, 1, 0, 0, 0],
	[1, 0, 1, 0, 1, 1, 1, 0],
];

/** Semitone of scale degree d */
function musicNote(d) {
	const octave = Math.floor(d / 7);
	return octave * 12 + MUSIC_SCALE[d - octave * 7];
}

function createMusic(level) {
	const rng = new RandomGenerator(117234 + (level + 1) * 9999);
	const pick = (a) => a[rng.int(a.length)];

	const intensity = Math.ceil(level / 3); // 0 overworld, 1-3 for zones 1-3, 4-6 and 7-9
	musicTempo = 3 + intensity * 0.6 + rng.float(0, 0.6); // eighth notes per second
	// Semitones from A. The overworld is home (A). Zones use A or its nearest keys: D (fourth up) or E (fifth),
	// so coming back to the overworld feels like coming home.
	const key = level ? pick([0, 5, -5]) : 0;
	const rhythm = pick(MUSIC_RHYTHMS);
	const bar = rhythm.length;
	const beat = bar == 6 ? 3 : 2; // drum beats: two per bar in 6/8, four in 4/4

	// Lead sound: flute (sine, soft attack), lyre (plucked triangle) or fiddle (bowed saw)
	const lead = instrumentParamaters[1].slice();
	lead[6] = rng.int(3);
	lead[3] = lead[6] == 1 ? 0.002 : 0.04;
	const drone = instrumentParamaters[0].slice();
	drone[4] = bar / musicTempo; // hold for a bar
	instrumentList = [new Sound(drone), new Sound(lead), new Sound(instrumentParamaters[2])];

	// One bar motif: a short stepwise figure on the rhythm, as scale degrees relative to its first note
	let step = 0;
	const motif = rhythm.map((hit) => {
		if (!hit) return;
		const note = step;
		step = clamp(step + pick([-1, -1, 1, 1, -2, 2, 0]), -3, 3);
		return note;
	});
	const inverted = motif.map((o) => o && -o); // upside down

	// A bar of motif m starting on degree d (undefined = rest), and a bar of one long note then a pause
	const play = (m, d) => m.map((o) => (o == undefined ? o : clamp(d + o, -3, 10)));
	const hold = (d) => [d, ...Array(bar - 1)];

	// Intro, then A A2 B A2, four bars each, all built from the one motif. A: statement, sequence (moved up or down),
	// statement, long note on the 3rd or 5th (open). A2 answers it and lands home on the tonic.
	// B is higher up, using the motif upside down, and ends on the 5th.
	const start = pick([0, 2, 4]);
	const move = pick([-2, -1, 1, 2, 3]);
	const high = pick([4, 5, 7]);
	const a = [...play(motif, start), ...play(motif, start + move), ...play(motif, start), ...hold(pick([2, 4]))];
	const a2 = [...a.slice(0, 2 * bar), ...play(motif, start - move), ...hold(0)];
	const b = [...play(inverted, high), ...play(inverted, high - 1), ...play(motif, high - 2), ...hold(4)];
	const tune = [...Array(MUSIC_INTRO * bar), ...a, ...a2, ...b, ...a2]; // the intro is rests

	const bRoot = pick([0, 3, 6]); // the drone moves to IV or VII in the B parts (or stays)

	const melody = [1, 0.1];
	const droneRoot = [0, -0.1];
	const droneFifth = [0, -0.1];
	const drum = [2, 0];

	tune.forEach((d, i) => {
		const pos = i % bar;
		const root = Math.floor((i / bar - MUSIC_INTRO) / 4) == 2 ? bRoot : 0; // B part
		melody.push(d == undefined ? undefined : key + musicNote(d + 7));
		droneRoot.push(pos ? undefined : key + musicNote(root));
		droneFifth.push(pos ? undefined : key + musicNote(root + 4));
		// Frame drum: first beat of the bar, then every beat, then extra random hits
		drum.push(
			(intensity && !pos) || (intensity > 1 && !(pos % beat)) || (intensity > 2 && rng.float() < 0.3) ? 0 : undefined
		);
	});

	patterns = [[melody, droneRoot, droneFifth, drum]];
	musicSongLength = melody.length - 2;
}

let vol = 0.3;
let musicOn = !DEBUG; // off in dev builds, the zip build always plays

// Music runs on the audio clock (audioContext.currentTime, seconds), not the frame rate.
// Each frame, beats starting within MUSIC_LOOKAHEAD are scheduled at their exact time.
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

	let beat = Math.floor(timeSinceStart * musicTempo); // beats since the start
	if (beat == musicLastPlayedBeat) return;
	musicLastPlayedBeat = beat;

	// Song over: start it again after a random pause. Until then timeSinceStart is negative.
	if (beat >= musicSongLength) {
		musicStartTime += musicSongLength / musicTempo + rand(MUSIC_PAUSE_MIN, MUSIC_PAUSE_MAX);
		musicLastPlayedBeat = -1;
		return;
	}

	let when = musicStartTime + beat / musicTempo; // exact start time of this beat

	//player?.onNewBeat(beat);

	if (!musicOn) return;

	//console.log("beat", beat);

	for (const pat of patterns[0]) {
		let instrument = instrumentList[pat[0]];
		let pan = pat[1];
		let semitone = pat[(beat % (pat.length - 2)) + 2];

		if (typeof semitone == "number" && !isNaN(semitone)) {
			// console.log("semi", semitone);

			//instrument.playNote(semitone - 12, vec2(cameraPos.x + pan, cameraPos.y), vol);
			instrument.playNotePure(semitone, pan, vol, when);
		}
	}
}
