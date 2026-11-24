/** @format */

// Saves the game in localStorage when the page is hidden (tab switch, reload, close), and loads it on start:
// the zones, the lairs (found, cleared), where the player is and its gold.
const SAVE_KEY = "jotun13k";

/** Loads the saved game into the zones, the lairs and player p, then keeps saving it */
function saveLoad(p) {
	const s = localStorage[SAVE_KEY];
	if (s) {
		const [z, l, place, x, y, camZone, lair, gold] = JSON.parse(s);
		p.gold = gold || 0; // saves from before gold have none
		z.map((v, i) => Object.assign(zones[i], v, { fade: +v.revealed })); // the fog could have been fading
		l.map((v, i) => Object.assign(lairs[i], v));
		// Position in fractions of the world, so it survives a different screen size
		p.x = x * widthInPixels;
		p.y = y * heightInPixels;
		// Zoom from the overview map back to where the player was
		if (place) islandZoomToZone((p.camZone = camZone));
		if (place == PLACE_LAIR) lairEnter((p.lair = lairs[lair]));
		p.place = place;
	}
	document.onvisibilitychange = () =>
		(localStorage[SAVE_KEY] = JSON.stringify([
			zones,
			lairs,
			p.place,
			p.x / widthInPixels,
			p.y / heightInPixels,
			p.camZone,
			lairs.indexOf(p.lair),
			p.gold,
		]));
}
