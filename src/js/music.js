/** @format */

// Generated Nordic folk music: a drone (root + fifth), a modal folk tune in AABA form and a frame drum.
// Zones get darker modes, faster tempos and busier drums the further you get. The overworld (0) is calm, with no drum.

let patterns = [[]]; // [instrument, pan, semitone or undefined (rest) per step...]
let musicSongLength = 0;

// ZzFX parameters
let instrumentParamaters = [
	[0.1, 0, 110, 0.2, 1, 0.5, 2, 1, , , , , , , , , , 1, , , -700], // 0 drone (filtered saw), A2. Sustain = one bar.
	[0.6, 0, 220, 0.002, 0, 0.3, 1, 1.5, , , , , , , , , , 0.4, 0.08, , -2500], // 1 lead, A3. Shape and envelope vary.
	[1, 0, 120, 0.002, 0.03, 0.2, 0, 1, -0.5, , , , , 0.3], // 2 frame drum: low thump, pitch falls to about half, a little noise
];

let instrumentList = [];

// Modes from bright to dark, semitones from the tonic
const MUSIC_MODES = [
	[0, 2, 4, 5, 7, 9, 10], // Mixolydian
	[0, 2, 3, 5, 7, 9, 10], // Dorian
	[0, 2, 3, 5, 7, 8, 10], // Aeolian
	[0, 1, 3, 5, 7, 8, 10], // Phrygian
];
let musicScale;

// Which steps of a bar the tune plays. Steps are eighth notes: 6 = 6/8, 8 = 4/4.
const MUSIC_RHYTHMS = [
	[1, 0, 1, 1, 0, 1], // jig: long short, long short
	[1, 1, 1, 1, 1, 1],
	[1, 0, 0, 1, 0, 1],
	[1, 0, 1, 1, 1, 0, 1, 0],
	[1, 1, 1, 1, 1, 1, 1, 1],
	[1, 0, 0, 1, 1, 0, 1, 1],
];

/** Semitone of scale degree d */
function musicNote(d) {
	const octave = Math.floor(d / 7);
	return octave * 12 + musicScale[d - octave * 7];
}

function createMusic(level) {
	const rng = new RandomGenerator(4242 + (level + 1) * 9999);
	const pick = (a) => a[rng.int(a.length)];

	const intensity = Math.ceil(level / 3); // 0 overworld, 1-3 for zones 1-3, 4-6 and 7-9
	musicTempo = 3 + intensity * 0.6 + rng.float(0, 0.6); // eighth notes per second
	musicScale = MUSIC_MODES[Math.min(3, Math.floor(level / 3))];
	const key = rng.int(-4, 5); // semitones from A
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

	// A two bar phrase: a mostly stepwise walk on the scale (degrees above the tonic)
	const phrase = (d) => {
		const notes = [];
		for (let i = 0; i < 2 * bar; i++) {
			notes.push(rhythm[i % bar] ? d : undefined);
			if (rhythm[i % bar]) d = clamp(d + pick([-1, -1, 1, 1, -2, 2, 0]), -2, 9);
		}
		return notes;
	};

	// Copy of a phrase with its last note changed to `end`
	const ending = (notes, end) => {
		notes = notes.slice();
		let i = notes.length;
		while (notes[--i] == undefined);
		notes[i] = end;
		return notes;
	};

	// AABA, two bars each: A ends open (on the 3rd or 5th), A2 is the same but ends home on the tonic, B is higher up
	const a = ending(phrase(pick([0, 2, 4])), pick([2, 4]));
	const a2 = ending(a, 0);
	const b = ending(phrase(pick([4, 5, 7])), 4);
	const tune = [...a, ...a2, ...b, ...a2];

	const bRoot = pick([0, 3, 6]); // the drone moves to IV or VII in the B part (or stays)

	const melody = [1, 0.1];
	const droneRoot = [0, -0.1];
	const droneFifth = [0, -0.1];
	const drum = [2, 0];

	tune.forEach((d, i) => {
		const pos = i % bar;
		const root = i >= 4 * bar && i < 6 * bar ? bRoot : 0; // B part = bars 4 and 5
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

let vol = 0.2;
let musicOn = true;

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

	let beatCount = Math.floor(timeSinceStart * musicTempo); // beats since the start
	if (beatCount == musicLastPlayedBeat) return;
	musicLastPlayedBeat = beatCount;

	let when = musicStartTime + beatCount / musicTempo; // exact start time of this beat
	let beat = beatCount % musicSongLength;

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
