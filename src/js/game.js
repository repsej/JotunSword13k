/** @format */

const engine = new Engine(document.getElementById("game"));

// The files after this one aren't set up until the whole script has run
onload = () => {
	titleStart();
	engine.start();
};

// let, not var: roadroller's unpacker leaves short globals behind (o, M, x ...) and evals the game, so a mangled
// `var` without a value would start as one of those.
let player;

function gameStart() {
	lairsCreate();
	gameSaveLoad();
	if (DEBUG && titleOpenAll) for (const z of zones) z.revealed = z.fade = 1;

	engine.add(player);
	engine.setBgFunction(islandDraw);
}

function gameSaveLoad() {
	if (!player) player = new Player();

	saveLoad(player);
}
