/** @format */

// Saves the game in localStorage when the page is hidden (tab switch, reload, close), and loads it on start:
// the zones (revealed, cleared), the lairs and temples (found, cleared), where the player is, its gold and stat levels.
// Only what the player changed is saved. Everything generated from the seed (lair positions, monsters) is made again.
// Each zone and lair is saved as one number: bit 0 = revealed/found, bit 1 = cleared.
const SAVE_KEY = "jotun13k";

/** Loads the saved game into the zones, the lairs and player p, then keeps saving it */
function saveLoad(p) {
	const s = localStorage[SAVE_KEY];
	if (s) {
		const [z, l, place, x, y, camZone, lair, gold, lvl] = JSON.parse(s);
		p.gold = gold || 0; // saves from before gold have none
		Object.assign(p.lvl, lvl); // nor stat levels. Older saves can have fewer stats: the new ones stay at level 0.
		z.map((v, i) => Object.assign(zones[i], { revealed: v & 1, cleared: v >> 1, fade: v & 1, open: v >> 1 })); // shown right away
		l.map((v, i) => Object.assign(lairs[i], { found: v & 1, cleared: v >> 1 }));
		// Position in fractions of the world, so it survives a different screen size
		p.x = x * widthInPixels;
		p.y = y * heightInPixels;
		// A broken save (e.g. an old format) puts the player in a hidden zone: delete it and start over.
		// Returns before the save handler is set, so the reload doesn't save it again.
		if (!islandZoneRevealed(islandZoneAt(p.x, p.y))) {
			delete localStorage[SAVE_KEY];
			return location.reload();
		}
		// Zoom from the overview map back to where the player was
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
		]));
}
