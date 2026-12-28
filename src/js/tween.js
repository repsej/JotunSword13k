/** @format */

const easeLinear = (t) => t;
const easeInOut = (t) => t * t * (3 - 2 * t);

let tweens = [];

/** onStep gets 0 to 1 */
function tween(ms, onStep) {
	tweens.push({ ms, onStep, t: 0 });
}

function tweenUpdate(dt) {
	for (const tw of tweens) {
		tw.t += dt;
		const p = min(tw.t / tw.ms, 1);
		if (p == 1) tweens = tweens.filter((t) => t != tw); // first, so a tween it starts waits for the next update
		tw.onStep(p);
	}
}
