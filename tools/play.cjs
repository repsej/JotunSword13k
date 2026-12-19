// node tools/play.cjs path/to/chrome [seed ...]
// The autoplay bot plays the dev build once per seed in a hidden, muted Chrome, run by make play: PARALLEL games at a
// time, the next starting as soon as one ends. Without seeds it plays COUNT random ones. Fails if a game doesn't end as
// it should or the page has an error; STOP=1 ends the run at the first failure. It reads dist/ at the start, so make
// dev can't disturb it, and has its own port and profile, so it doesn't touch anyone's saves.

const WIDTH = 1200; // part of the replay: another size plays another game
const HEIGHT = 800;
const TIMEOUT = 120; // seconds of real time, if the page hangs. The bot itself reports when it's stuck.
// Seconds for Chrome to answer one message. Headless Chrome once stopped answering, at 0% CPU, and the run waited
// forever: desktop Chrome had been started from the same app at the same time.
const ANSWER_TIMEOUT = 30;
const PARALLEL = +process.env.PARALLEL || 4; // measured on 8 cores: 4 beat 3, 5, 6 and 8
const COUNT = +process.env.COUNT || 2;
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const started = new Date();
const clock = (date) => date.toTimeString().slice(0, 8);
const [chromePath, ...seeds] = process.argv.slice(2);
// Up to 2^31 - 3: the bot's generators are 32-bit, and seedRandom takes the seed modulo 2147483646
while (seeds.length < COUNT && !process.argv[3]) seeds.push(1 + Math.floor(Math.random() * 2147483645));

const files = new Map([
	["/", ["text/html", fs.readFileSync("dist/index.html")]],
	["/index.js", ["text/javascript", fs.readFileSync("dist/index.js")]],
	["/autoplay_random.js", ["text/javascript", fs.readFileSync("dist/autoplay_random.js")]],
]);
const server = http.createServer((request, response) => {
	const [type, body] = files.get(request.url.split("?")[0]) || ["text/plain", ""];
	response.writeHead(200, { "Content-Type": type });
	response.end(body);
});

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "jotun-play-"));
const chrome = spawn(
	chromePath,
	[
		"--headless=new",
		"--mute-audio",
		"--no-first-run",
		"--remote-debugging-pipe",
		"--user-data-dir=" + profile,
		// As many frames as it can, in every tab
		"--disable-frame-rate-limit",
		"--disable-gpu-vsync",
		"--disable-renderer-backgrounding",
		"--disable-backgrounding-occluded-windows",
	],
	{ stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] }
);

function removeProfile() {
	fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
function end(code) {
	chrome.once("exit", () => {
		removeProfile();
		process.exit(code);
	});
	chrome.kill();
	setTimeout(() => chrome.kill("SIGKILL"), 5000).unref(); // a hung Chrome ignores the first
}
chrome.on("error", () => {
	removeProfile();
	console.error("Can't start Chrome at " + chromePath + ": use make play CHROME=...");
	process.exit(1);
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => end(1));

// Chrome's debugging protocol: JSON messages ending in a zero byte, over two pipes
const answers = [];
const errors = {}; // by session
let text = "";
chrome.stdio[4].setEncoding("utf8").on("data", (data) => {
	const messages = (text + data).split("\0");
	text = messages.pop();
	for (const message of messages) {
		const { id, result, method, params, sessionId } = JSON.parse(message);
		if (id) answers[id](result);
		if (method == "Runtime.exceptionThrown") {
			const details = params.exceptionDetails;
			(errors[sessionId] ||= []).push(details.exception?.description || details.text);
		}
	}
});
function send(method, params = {}, sessionId = undefined) {
	return new Promise((resolve, reject) => {
		const id = answers.push(resolve) - 1;
		chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
		const fail = () => reject(new Error(`Chrome didn't answer ${method} in ${ANSWER_TIMEOUT} s`));
		setTimeout(fail, ANSWER_TIMEOUT * 1000).unref();
	});
}
answers.push(null); // ids start at 1

let finished = 0;

/** @returns {Promise<boolean>} passed */
async function play(seed) {
	let report = "",
		thrown,
		browserContextId;
	try {
		({ browserContextId } = await send("Target.createBrowserContext")); // its own save
		[report, thrown] = await playGame(seed, browserContextId);
	} catch (e) {
		thrown = [e.message];
		if (e.message.startsWith("Chrome didn't answer")) chromeLost = true;
	}
	// Or a passed game's page would go on playing new ones, as the bot loops
	if (browserContextId) send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
	const passed = /^Autoplay: Done$/m.test(report) && /^Errors 0$/m.test(report) && !thrown.length;
	console.log((report || (thrown.length ? "Autoplay: error" : `Autoplay: no report in ${TIMEOUT} s`)) + "\n" + thrown.slice(0, 3).join("\n"));
	const count = ` (${++finished}/${seeds.length})`;
	const again = passed ? "" : `, again: make play SEEDS=${seed}`;
	console.log(clock(new Date()) + (passed ? " PASSED " : " FAILED ") + seed + count + again + "\n");
	return passed;
}

/** @returns {Promise<[string, string[]]>} the bot's report, empty if none came, and the page's errors */
async function playGame(seed, browserContextId) {
	const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId }),
		{ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }),
		run = async (expression) =>
			(await send("Runtime.evaluate", { expression, returnByValue: true }, sessionId))?.result?.value;
	await send("Runtime.enable", {}, sessionId);
	await send(
		"Emulation.setDeviceMetricsOverride",
		{ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false },
		sessionId
	);
	// ?fast: more updates per frame, see AUTOPLAY_SPEED
	await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/?fast#${seed}` }, sessionId);

	let report = "";
	const timeout = Date.now() + TIMEOUT * 1000;
	// An error in the game's loop stops the game, so no report would come
	while (!report && !errors[sessionId] && Date.now() < timeout) {
		await new Promise((resolve) => setTimeout(resolve, 300));
		// Does nothing until the title is up, and once it plays
		report = await run(`autoplayReport.length || autoplayStart(), autoplayReport.join("\\n")`);
	}
	return [report, errors[sessionId] || []];
}

let chromeLost = false;
server.listen(0, "127.0.0.1", async () => {
	const failed = [];
	let next = 0,
		played = 0,
		stopped = false;
	function finish() {
		if (stopped) return;
		stopped = true;
		const result = failed.length ? ", failed: " + failed.join(" ") : "";
		console.log(`Played ${played}, passed ${played - failed.length}` + result);
		const now = new Date(),
			took = new Date(now - started).toISOString().slice(11, 19);
		console.log(`Started ${clock(started)}, ended ${clock(now)}, took ${took}`);
		end(failed.length ? 1 : 0);
	}
	// Each takes the next seed when its game ends. A lost Chrome fails every game after it, so none start then.
	const lane = async () => {
		while (next < seeds.length && !chromeLost && !stopped) {
			const seed = seeds[next++],
				passed = await play(seed);
			if (stopped) return;
			played++;
			if (!passed) failed.push(seed);
			if (!passed && process.env.STOP) finish();
		}
	};
	await Promise.all([...Array(Math.min(PARALLEL, seeds.length))].map(lane));
	finish();
});
