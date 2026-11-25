/** @format */

// ---------- debug: monster table ----------

// Debug only: "m" in the game shows a scrollable HTML table of every monster in every version with its stats.
// Click a column header to sort by it, again to reverse. Only called behind `if (DEBUG)`, so uglify drops it.
let debugMonstersDiv;

function debugMonstersToggle() {
	if (debugMonstersDiv) {
		debugMonstersDiv.remove();
		debugMonstersDiv = 0;
		return;
	}

	// One row per monster version: the fields in column order, then the sprite and the terrain tooltip. Same numbers as the Monster constructor.
	const heads = ["lvl", "name", "version", "hp", "dmg", "speed", "size", "terrain"];
	const versions = ["normal", "hard", "extreme"];
	const terrainNames = ["Water", "Grass", "Jungle", "Mountain", "Snow"]; // the letters in the terrain column
	const rows = MONSTERS.flatMap(([tile, size, base, hp, damage, speed, terrains, ...palsAndName]) =>
		MONSTER_VERSIONS.map((times, version) => {
			const level = base * times;
			return [
				level,
				palsAndName[3],
				version,
				Math.round(MONSTER_HP * hp * level),
				Math.round(MONSTER_DAMAGE * damage * level),
				speed,
				Math.round(size * (1 + version * MONSTER_GROW) * 100) / 100,
				"WGJMS".replace(/./g, (c, i) => (terrains & (1 << i) ? c : ".")),
				tileSprite(tile).render(MONSTER_PALETTES[palsAndName[version]]).toDataURL(),
				terrainNames.filter((_, i) => terrains & (1 << i)).join(" & "),
			];
		})
	);
	let sortCol = 0;
	let sortDir = 1; // 1 ascending, -1 descending

	const draw = () => {
		// Stable sort, so equal values keep the previous order
		rows.sort((a, b) => (a[sortCol] < b[sortCol] ? -1 : a[sortCol] > b[sortCol] ? 1 : 0) * sortDir);
		debugMonstersDiv.innerHTML =
			"<style>table{margin:1em}td,th{padding:2px 12px;text-align:right}" +
			"th{position:sticky;top:0;z-index:2;background:#000;color:#ff8;cursor:pointer}td[data-tip],td.sprite{position:relative}" +
			"[data-tip]:hover:after{content:attr(data-tip);position:absolute;right:0;top:100%;z-index:1;" +
			"background:#335;color:#fff;padding:4px 8px;white-space:nowrap;pointer-events:none}" +
			// Hovering a sprite shows a big copy next to it. The tooltips and big sprites ignore the mouse, so they can't be hovered.
			"img{width:30px;image-rendering:pixelated}.big{display:none;position:absolute;left:100%;top:50%;z-index:1;" +
			"transform:translateY(-50%);width:150px;background:#335;padding:8px;pointer-events:none}td:hover>.big{display:block}" +
			"</style><table><tr><th>" +
			heads
				.map(
					(head, i) =>
						`<th data-col=${i}${i == 7 ? ` data-tip="${terrainNames.join(", ")}"` : ""}>` +
						head +
						(i == sortCol ? (sortDir > 0 ? " ▲" : " ▼") : "")
				)
				.join("") +
			rows
				.map(
					([level, name, version, hp, damage, speed, size, terrain, src, terrainTip]) =>
						`<tr style=color:${["#fff", "#fa8", "#f66"][version]}><td class=sprite><img src=${src}><img class=big src=${src}><td>${level}` +
						`<td style=text-align:left>${name}<td>${versions[version]}<td>${hp}<td>${damage}<td>${speed}<td>${size}` +
						`<td data-tip="${terrainTip}">${terrain}`
				)
				.join("") +
			"</table>";
	};

	debugMonstersDiv = document.createElement("div");
	debugMonstersDiv.style.cssText =
		"position:fixed;inset:0;overflow:auto;background:#000e;color:#fff;font:16px monospace";
	debugMonstersDiv.onclick = (e) => {
		const col = /** @type {HTMLElement} */ (e.target).dataset.col;
		if (!col) return;
		sortDir = +col == sortCol ? -sortDir : 1;
		sortCol = +col;
		draw();
	};
	draw();
	document.body.append(debugMonstersDiv);
}
