/** @format */

// Temples: one per stat, in the realm STATS gives (_player.js), a little above the zone centre. They're lairs too
// (temple: 1, in the lairs list), so finding, lighting up, entering, leaving and saving work as for lairs (lair.js).
// Unlike lairs they're always shown, and closed (grey) until every lair in their zone is cleared.
// Inside, a temple has no monsters: its big picture stays as the background, with an altar lower down. The altar lights
// up when the player is close and has the gold, and the action then donates the gold and raises the temple's stat.
// The home is a temple too (home: 1), in the HOME_REALM in place of its top left lair (lairsCreate): always open,
// no altar, and inside it lists all the stats.
const HOME_REALM = 1; // 1-9 in reveal order, like the temples' realms in STATS
const ALTAR_DOWN = 0.25; // in a temple, the altar is this far below the temple's spot (the screen centre), in screen heights

/**
 * Adds the temple of zone to lairs, if a stat has its temple in that realm. step is the zone's place in REVEAL_ORDER.
 * Its own palette: the same lightness for all temples, the hue from the stat. cleared: 1 so lairClear skips it.
 */
function templeCreate(zone, step) {
	const stat = STATS.findIndex((s) => s[3] == step + 1);
	if (stat >= 0)
		lairs.push({
			x: ((zone % GRID) + 0.5) / GRID,
			y: (Math.floor(zone / GRID) + 0.4) / GRID, // above the centre, where the player starts in the first zone
			zone,
			temple: 1,
			stat,
			pal: PALETTES.push([80, 55, 25].map((l) => `hsl(${stat * 60} 60% ${l}%)`)) - 1,
			monsters: [],
			found: 1,
			cleared: 1,
		});
}

/** True when temple t is open: the home always, a temple once the player has seen its zone cleared */
function templeOpen(t) {
	return t.home || zones[t.zone].open;
}

/** In the zone view of zone: if it was cleared since the player last saw it, its temple opens with a sound and sparkles */
function templeShow(zone) {
	const z = zones[zone],
		t = lairs.find((t) => t.temple && !t.home && t.zone == zone);
	if (z.cleared && !z.open && (z.open = 1) && t) {
		sound_appear.play();
		sparkleLair(t);
	}
}

/** Gold the next level of temple t's stat costs: its gold per level times the shown level */
function templePrice(t) {
	return (player.lvl[t.stat] + 1) * STATS[t.stat][4];
}

/** Action at the lit altar of temple t: the gold goes, the stat goes up a level */
function templeDonate(t) {
	player.gold -= templePrice(t);
	player.lvl[t.stat]++;
	sound_pickup.play();
	engine.add(new Burst(player, t.pal, 24, 2));
}

/** Inside temple t once zoomed in: its altar, lit or not. sx, sy = the temple's spot on screen, s = the sprite size. */
function templeAltarDraw(ctx, t, sx, sy, s) {
	if (monstersShown())
		drawTile(
			ctx,
			SPRITE_ALTAR,
			t == lairLit ? PAL_YELLOW : t.pal,
			sx - s / 2,
			sy + H * ALTAR_DOWN - s / 2,
			s / TILE_SIZE
		);
}

/**
 * Inside a temple once zoomed in: its name and stat level at the top (under the gold counter). The price is in the
 * feedback message (see the player's update). s = the HUD's icon size.
 */
function templeTextDraw(ctx, s) {
	const t = player.lair;
	if (t.home && monstersShown()) {
		hudText(ctx, "Home", W / 2, s * 3, s * 0.8);
		STATS.forEach(([name], i) =>
			hudText(ctx, name + " level " + (player.lvl[i] + 1), W / 2, s * (3.8 + i * 0.7), s / 2)
		);
	} else if (t.temple && monstersShown()) {
		const [name] = STATS[t.stat];
		hudText(ctx, "Temple of " + name, W / 2, s * 3, s * 0.8);
		hudText(ctx, "Current level is " + (player.lvl[t.stat] + 1), W / 2, s * 3.8, s / 2);
	}
}
