/** @format */

// Only what the player changed. Everything from the seed is made again.
// Each zone and lair is one number: bit 0 = revealed/found, bit 1 = cleared.
const SAVE_KEY = "jotun13k";
const BOOK_KEY = "jotun13kBook"; // the monsters killed, kept when starting over at the Temple of Victory

function saveLoad(p) {
	const s = localStorage[SAVE_KEY];
	if (s) {
		const [z, l, place, x, y, camZone, lair, gold, lvl, time, won, log, killed] = JSON.parse(s);
		p.gold = gold || 0; // older saves have no gold
		p.time = time || 0;
		p.won = won || 0;
		templeLog = log || [];
		p.killed = killed || [];
		Object.assign(p.lvl, lvl); // or fewer stats
		z.map((v, i) => Object.assign(zones[i], { revealed: v & 1, cleared: v >> 1, fade: v & 1, open: v >> 1 }));
		l.map((v, i) => Object.assign(lairs[i], { found: v & 1, cleared: v >> 1 }));
		// Fractions of the world, so it survives a different screen size
		p.x = x * widthInPixels;
		p.y = y * heightInPixels;
		// A broken save puts the player in a hidden zone. Returns before the save handler is set, so the reload doesn't
		// save it again.
		if (!islandZoneRevealed(islandZoneAt(p.x, p.y))) {
			delete localStorage[SAVE_KEY];
			return location.reload();
		}
		if (place) islandZoomToZone((p.camZone = camZone));
		p.place = place;
		if (place >= PLACE_LAIR) lairEnter(lairs[lair]); // sets the place from the lair, also for older saves
	}
	document.onvisibilitychange = () =>
		(localStorage[SAVE_KEY] = JSON.stringify([
			zones.map((v) => v.revealed + 2 * v.cleared),
			lairs.map((v) => v.found + 2 * v.cleared),
			p.place,
			p.x / widthInPixels,
			p.y / heightInPixels,
			p.camZone,
			lairs.indexOf(p.lair),
			p.gold,
			p.lvl,
			p.time,
			p.won,
			templeLog,
			p.killed,
		]));
}
