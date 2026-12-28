/** @format */

// Only what the player changed. Everything from the seed is made again.
// Each lair is one number: bit 0 = found, bit 1 = cleared. The realms follow from them.
const SAVE_KEY = "jotun13k";

function saveLoad() {
	const p = player;
	const s = localStorage[SAVE_KEY];
	if (s) {
		const [_zones, l, place, x, y, _zone, lair, gold, statLevels, time, winTime, log, killed, wild] = JSON.parse(s);
		p.gold = gold;
		p.time = time;
		p.winTime = winTime;
		p.wild = wild || 0;
		templeLog = log;
		p.killed = killed;
		Object.assign(p.statLevels, statLevels); // or fewer stats
		l.forEach((v, i) => Object.assign(lairs[i], { found: v & 1, cleared: v >> 1 }));
		realmsUpdateCleared();
		realmsOpen = realmsCleared;
		realmsShown = realmsCleared + 1;
		// Fractions of the world, so it survives a different screen size
		p.x = x;
		p.y = y;
		// A broken save puts the player in a hidden realm. Returns before the save handler is set, so the reload doesn't
		// save it again.
		if (!islandZoneRevealed(islandZoneAt(p.x, p.y))) {
			delete localStorage[SAVE_KEY];
			location.reload();
			return;
		}
		if (place) {
			p.camZone = islandZoneAt(x, y);
			islandZoomToZone(p.camZone);
		}
		p.place = place;
		if (place >= PLACE_LAIR) lairEnter(lairs[lair]); // sets the place from the lair, also for older saves
	}
	document.onvisibilitychange = () => {
		localStorage[SAVE_KEY] = JSON.stringify([
			0, // two places older saves used
			lairs.map((v) => v.found + 2 * v.cleared),
			p.place,
			p.x,
			p.y,
			0,
			lairs.indexOf(p.lair),
			p.gold,
			p.statLevels,
			p.time,
			p.winTime,
			templeLog,
			p.killed,
			p.wild,
		]);
	};
}
