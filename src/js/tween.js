/** @format */

const easeLinear = (t) => t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

let tweens = [];

// key is a property name as a string: the zip build renames properties, so add each one to TWEENED in tools/names.cjs
function tween(obj, key, from, to, ms, ease = easeLinear, done) {
	tweens = tweens.filter((t) => t.obj != obj || t.key != key);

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
	for (const tw of tweens) {
		tw.t += dt;
		const p = min(tw.t / tw.ms, 1);
		tw.obj[tw.key] = tw.from + tw.d * tw.ease(p);
		if (p == 1) {
			tweens = tweens.filter((t) => t != tw); // before done(), which may start a new tween on the same property
			tw.done?.();
		}
	}
}
