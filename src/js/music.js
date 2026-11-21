/** @format */

// Generated baroque-style music: a motif repeated as a sequence over a chord progression,
// a second voice and a broken chord continuo bass. Each level picks its own mode, key, progression, metre,
// rhythm, second voice, lead sound, motif and tempo from the tables below.

let patterns = [[]]; // [instrument, pan, semitone or undefined (rest) per step...]
let musicSongLength = 0;

// ZzFX parameters
let instrumentParamaters = [
	[1, 0, 110, 0.005, 0.05, 0.3, 1], // 0 continuo bass (triangle), A2
	[0.5, 0, 220, 0.002, 0, 0.25, 2, 1.5, , , , , , , , , , 0.4, 0.08, , -2500], // 1 lead (plucked), A3. Shape and release vary per level.
];

let instrumentList = [];

// Semitones from the tonic: natural minor, major
const MUSIC_SCALES = [
	[0, 2, 3, 5, 7, 8, 10],
	[0, 2, 4, 5, 7, 9, 11],
];
let musicScale;

// Chord roots (scale degrees), one bar each
const MUSIC_PROGRESSIONS = [
	[0, 3, 6, 2, 5, 1, 4, 0], // circle of fifths: i iv VII III VI ii° V i
	[0, 0, 3, 4, 0, 3, 4, 0], // i i iv V i iv V i
	[0, 5, 3, 4, 0, 5, 3, 4], // i VI iv V
	[0, 4, 5, 2, 3, 0, 3, 4], // Pachelbel: I V vi iii IV I IV V
];

// Continuo figures: scale degrees above the chord root, one per step
const MUSIC_BASS_FIGURES = [
	[0, 4, 2, 4, 0, 4, 2, 4], // Alberti bass
	[0, 7, 0, 7, 0, 7, 0, 7], // octaves
	[0, , 2, , 4, , 2, ], // broken chord in eighths
];

// Which steps of the bar the melody plays
const MUSIC_RHYTHMS = [
	[1, 1, 1, 1, 1, 1, 1, 1], // running sixteenths
	[1, 0, 1, 0, 1, 0, 1, 0], // eighths
	[1, 0, 0, 1, 1, 0, 0, 1], // dotted
	[1, 1, 1, 0, 1, 1, 1, 0], // gallop
];

/** Semitone of scale degree d. In minor, the 7th on the V chord is raised to a leading tone (harmonic minor). */
function musicNote(d, root) {
	const octave = Math.floor(d / 7);
	const i = d - octave * 7;
	return octave * 12 + musicScale[i] + (root == 4 && musicScale[i] == 10 ? 1 : 0);
}

function createMusic(level) {
	const rng = new RandomGenerator(4242 + (level + 1) * 9999);
	const pick = (a) => a[rng.int(a.length)];

	musicTempo = level ? rng.float(4.5, 8) : 4; // steps per second. The overworld (0) is slower.
	musicScale = pick(MUSIC_SCALES);
	const key = rng.int(-4, 5); // semitones from A
	const chords = pick(MUSIC_PROGRESSIONS);
	const barLength = pick([8, 8, 6]); // 4/4 or 3/4
	const rhythm = pick(MUSIC_RHYTHMS);
	const figure = pick(MUSIC_BASS_FIGURES);
	const voice2 = pick([-2, 2, -7]); // second voice: a third below, a third above or an octave below

	// Lead sound: sine (flute), triangle (organ) or saw (harpsichord)
	const lead = instrumentParamaters[1].slice();
	lead[6] = rng.int(3);
	lead[5] = rng.float(0.15, 0.4);
	instrumentList = [new Sound(instrumentParamaters[0]), new Sound(lead)];

	// Motif: one bar, scale degrees above the chord root. Starts on a chord tone, then mostly steps.
	let d = pick([0, 2, 4]);
	const motif = [];
	for (let i = 0; i < barLength; i++) {
		motif.push(d);
		d = clamp(d + pick([-1, -1, 1, 1, -2, 2]), -2, 9);
	}

	const melody = [1, 0.2];
	const second = [1, -0.2];
	const bass = [0, 0];

	// Twice through the chords. The second time the motif is mirrored around the fifth (chord tones stay chord tones).
	for (let half = 0; half < 2; half++)
		for (const root of chords) {
			const low = root > 3 ? root - 7 : root; // bass root close to the tonic
			for (let i = 0; i < barLength; i++) {
				const m = root + (half ? 4 - motif[i] : motif[i]);
				melody.push(rhythm[i] ? key + musicNote(m + 7, root) : undefined);
				second.push(i % 2 ? undefined : key + musicNote(m + 7 + voice2, root)); // every other step
				bass.push(figure[i] == undefined ? undefined : key + musicNote(low + figure[i], root));
			}
		}

	patterns = [[melody, second, bass]];
	musicSongLength = bass.length - 2;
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

