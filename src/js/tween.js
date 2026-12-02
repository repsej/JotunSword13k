/** @format */

const easeLinear = (t) => t;
const easeIn = (t) => t * t;
const easeOut = (t) => t * (2 - t);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

const tweens = [];

// key is a property name as a string: the zip build renames properties, so the Makefile must reserve each one used
function tween(obj, key, from, to, ms, ease = (t) => t, done) {
	for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].obj === obj && tweens[i].key === key) tweens.splice(i, 1);

	tweens.push({
		obj,
		key,
		from,
		d: to - from,
		ms,
		t: 0,
		ease,
		done,
	});
}

function tweenUpdate(dt) {
	for (let i = tweens.length - 1; i >= 0; i--) {
		const tw = tweens[i];
		tw.t += dt;
		const p = min(tw.t / tw.ms, 1);
		tw.obj[tw.key] = tw.from + tw.d * tw.ease(p);
		if (p === 1) {
			tweens.splice(i, 1); // before done(), which may start a new tween on the same property
			tw.done?.();
		}
	}
}
