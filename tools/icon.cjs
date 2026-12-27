// node tools/icon.cjs path/to/chrome dist/index.js size out.png
// The portfolio app's icons, drawn by the game's own gameDrawIcon() in a hidden Chrome, so they follow game.js. The figure is
// a bit smaller than on the home screen icon, as Android may crop everything outside the middle 80%.

const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const SAFE_SCALE = 1 / 32; // icon pixels per sprite pixel, for each pixel of the icon's size
const TIMEOUT = 30000; // ms. Headless Chrome can freeze if desktop Chrome is started at the same time.

const [chrome, script, size, out] = process.argv.slice(2);
let code = fs.readFileSync(script, "utf8");
for (const [name, value] of [
	["GAME_ICON", +size],
	["GAME_ICON_SCALE", size * SAFE_SCALE],
]) {
	const constant = new RegExp(`^const ${name} = [\\d.]+;`, "m");
	if (!constant.test(code)) throw Error(`No "const ${name} = number;" in ${script}: update tools/icon.cjs`);
	code = code.replace(constant, `const ${name} = ${value};`);
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jotun-icon-"));
try {
	const page = path.join(dir, "index.html");
	fs.writeFileSync(path.join(dir, "index.js"), code);
	fs.writeFileSync(
		page,
		'<link rel=apple-touch-icon id=icon><canvas id=game></canvas><script>var DEBUG = 0, AUTOPLAY = 0, VERSION = ""</script><script src=index.js></script>'
	);
	const dom = execFileSync(
		chrome,
		[
			"--headless=new",
			"--mute-audio",
			"--no-first-run",
			"--user-data-dir=" + path.join(dir, "profile"),
			"--virtual-time-budget=2000",
			"--dump-dom",
			"file://" + page,
		],
		{ encoding: "utf8", timeout: TIMEOUT, killSignal: "SIGKILL", stdio: ["ignore", "pipe", "ignore"] }
	);
	const data = dom.match(/data:image\/png;base64,([\w+/=]+)/);
	if (!data) throw Error("The game drew no icon");
	const png = Buffer.from(data[1], "base64");
	if (png.readUInt32BE(16) != +size) throw Error(`The icon is ${png.readUInt32BE(16)} pixels wide, not ${size}`);
	fs.writeFileSync(out, png);
} finally {
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
