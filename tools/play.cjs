// node tools/play.cjs path/to/chrome [seed ...]
// The autoplay bot plays the dev build once per seed, all at the same time in a hidden, muted Chrome, run by make play.
// Fails if a game doesn't end as it should or the page has an error. It reads dist/ at the start, so make dev can't
// disturb it, and has its own port and profile, so it doesn't touch anyone's saves.

const WIDTH = 1200; // part of the replay: another size plays another game
const HEIGHT = 800;
const TIMEOUT = 120; // seconds of real time, if the page hangs. The bot itself reports when it's stuck.
// Seconds for Chrome to answer one message. Headless Chrome once stopped answering, at 0% CPU, and the run waited
// forever: desktop Chrome had been started from the same app at the same time.
const ANSWER_TIMEOUT = 30;
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const [chromePath, ...seeds] = process.argv.slice(2);
while (seeds.length < 2 && !process.argv[3]) seeds.push(1 + Math.floor(Math.random() * 1e6));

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

/** @returns {Promise<boolean>} passed */
async function play(seed) {
	let report = "",
		thrown;
	try {
		[report, thrown] = await playGame(seed);
	} catch (e) {
		thrown = [e.message];
	}
	const passed = /^Autoplay: Done$/m.test(report) && /^Errors 0$/m.test(report) && !thrown.length;
	console.log((report || (thrown.length ? "Autoplay: error" : `Autoplay: no report in ${TIMEOUT} s`)) + "\n" + thrown.slice(0, 3).join("\n"));
	console.log((passed ? "PASSED " : "FAILED ") + seed + (passed ? "" : `, again: make play SEEDS=${seed}`) + "\n");
	return passed;
}

/** @returns {Promise<[string, string[]]>} the bot's report, empty if none came, and the page's errors */
async function playGame(seed) {
	const { browserContextId } = await send("Target.createBrowserContext"), // its own save
		{ targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId }),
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

server.listen(0, "127.0.0.1", async () => {
	const passed = await Promise.all(seeds.map(play));
	end(passed.every(Boolean) ? 0 : 1);
});
