# Ideas for other projects

> Working notes, written along the way. They show how I got here, and may not match where the project ended.

## Sound effects in key with the music

Pitched sound effects (hurt voices, pickups) sound better when they fit the music. Snap each pitch to the nearest note of a fixed set rather than following the key of the music.

If the songs are in A, D or E Dorian (or minor), the notes all three keys share are **A B D E G**: the E minor pentatonic (or G major pentatonic), in semitones from A `[0, 2, 5, 7, 10]`. One fixed set then fits every song. A pentatonic has no half steps, so it rarely clashes with drones or chords. It only rubs a little when the music sits on C or F.

```js
const IN_KEY = [0, 2, 5, 7, 10]; // A B D E G
// semitones from A, snapped to the nearest note of IN_KEY
function inKey(tone) {
	const d = Math.round((tone * 5) / 12),
		octave = Math.floor(d / 5);
	return octave * 12 + IN_KEY[d - octave * 5];
}
// sound.playNotePure(inKey(tone) - tone, ...) where tone = 12 * Math.log2(frequency / 220)
```

Tried in Jotun Sword 13k (December 2026), following each realm's key. 

I found that it didn't sound good and was too costly in bytes for js13k.  

I went with a simpler solution: just turn down the music when in a fight.
