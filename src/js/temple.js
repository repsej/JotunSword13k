/** @format */

// Temples: one per stat, in the realm STATS gives (_player.js), a little above the zone centre. They're lairs too
// (temple: 1, in the lairs list), so finding, lighting up, entering, leaving and saving work as for lairs (lair.js).
// Unlike lairs they're always shown, and closed (grey) until every lair in their zone is cleared.
// Inside, a temple has no monsters: its big picture stays as the background, with an altar lower down. The altar lights
// up when the player is close and has the gold, and the action then donates the gold and raises the temple's stat.
// The home is a temple too (home: 1), in the HOME_REALM in place of its top left lair (lairsCreate): always open,
// no altar, and inside it lists all the stats.
const HOME_REALM = 1; // 1-9 in reveal order, like the temples' realms in STATS
const TEMPLE_SIZE = 0.8; // inside a temple, its picture is this share of the screen (of its shorter side)
const ALTAR_SIZE = 0.6; // the altar's size, in sprite sizes (a monster of size 1)

/** Inside a temple: screen distance from its spot (the screen centre) down to the altar's centre, so the altar stands on the temple's bottom edge */
function templeAltarDown() {
	return (TEMPLE_SIZE * Math.min(W, H) - ALTAR_SIZE * spriteScale() * TILE_SIZE) / 2;
}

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

/** Inside a temple once zoomed in: its altar (grey, blinking or lit). Drawn with the HUD, so it's in front of the player. */
function templeAltarDraw(ctx) {
	const t = player.lair;
	if (camZoomedToLair() && player.place == PLACE_TEMPLE) {
		const [sx, sy] = islandWorldToScreen(t.x * widthInPixels, t.y * heightInPixels),
			s = ALTAR_SIZE * spriteScale() * TILE_SIZE;
		drawTile(
			ctx,
			SPRITE_ALTAR,
			// Grey when the player can't pay, lit at the altar, else blinking to draw the player there
			player.gold < templePrice(t) ? PAL_GREY : t == lairLit || engine.last % 600 < 300 ? PAL_YELLOW : t.pal,
			sx - s / 2,
			sy + templeAltarDown() - s / 2,
			s / TILE_SIZE
		);
	}
}

/**
 * Inside a temple once zoomed in: its name and stat level at the top (under the gold counter). The price is in the
 * feedback message (see the player's update). s = the HUD's icon size.
 */
function templeTextDraw(ctx, s) {
	const t = player.lair;
	if (player.place == PLACE_HOME && camZoomedToLair()) {
		hudText(ctx, "Home", W / 2, s * 2.5, s * 0.8);
		// Only stats whose temple's realm is revealed. Realms are revealed in order, so there are no gaps.
		STATS.forEach(([name, , , realm], i) => {
			if (zones[REVEAL_ORDER[realm - 1]].revealed)
				hudText(ctx, name + " level " + (player.lvl[i] + 1), W / 2, s * (3.8 + i * 0.7), s / 2);
		});
	} else if (player.place == PLACE_TEMPLE && camZoomedToLair()) {
		const [name] = STATS[t.stat];
		hudText(ctx, "Temple of " + name, W / 2, s * 3, s * 0.8);
		hudText(ctx, "Current level is " + (player.lvl[t.stat] + 1), W / 2, s * 4, s / 2);
		hudText(ctx, "Donate " + templePrice(t) + " gold to level up.", W / 2, s * 5, s / 2);
	}
}
