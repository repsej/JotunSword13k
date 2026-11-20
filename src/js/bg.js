/** @format */

const pal = [
	// Original
	[
		[0, 0, 0, 0], // transparent
		[150, 220, 80, 255], // light green
		[40, 120, 40, 255], // dark green
		[0, 0, 0, 255], // black
	],

	// Blue
	[
		[0, 0, 0, 0],
		[180, 220, 255, 255],
		[60, 100, 220, 255],
		[20, 20, 60, 255],
	],

	// Fire
	[
		[0, 0, 0, 0],
		[255, 220, 80, 255],
		[220, 60, 20, 255],
		[80, 20, 0, 255],
	],

	// Purple
	[
		[0, 0, 0, 0],
		[230, 180, 255, 255],
		[120, 50, 220, 255],
		[30, 0, 50, 255],
	],
];

function bg(ctx, w, h, seed, palIndex = 0) {
	if (seed == 0) seed = 42;

	// xorshift RNG
	let rand = (_) => ((seed ^= seed << 13), (seed ^= seed >> 17), (seed ^= seed << 5), (seed >>> 0) / 4294967296);

	ctx.fillStyle = "#111";
	ctx.fillRect(0, 0, w, h);

	const PIXEL_SIZE = 10;

	let f1 = rand() / 2;
	let f2 = rand();
	let f3 = rand() / 2;

	//   let palIndex = Math.floor(R() * pal.length);
	//   if (palIndex == paletteIndex) palIndex = paletteIndex + 1;
	//   let p = pal[palIndex % pal.length];

	let p = pal[palIndex];

	let x, y;

	for (y = 0; y < h / PIXEL_SIZE; y++) {
		for (x = 0; x < w / PIXEL_SIZE; x++) {
			let c = 0;

			//if (R() < f1) c += y * x;
			//if (R() < f3) c += x + y;

			c = x ^ y;
			if (rand() < f2) c = Math.sin(y) + Math.cos(x);

			// c = y * x
			//c = Math.sin(y) + Math.cos(x); // nice

			//ctx.fillStyle = `hsla(${R() * 360},60%,60%,1)`;
			//ctx.fillStyle = `hsla(${(360 + c) % 360},60%,60%,1)`;

			let z = Math.floor(Math.abs(c / f1)) % 4;

			console.log("z", z);

			let col = p[z];

			//console.log("col", col);

			ctx.fillStyle = `rgba(${col})`;

			ctx.fillRect(x * PIXEL_SIZE, y * PIXEL_SIZE, PIXEL_SIZE, PIXEL_SIZE);
		}
	}

	//   ctx.fillStyle = "#111";
	//   ctx.fillRect(0, 0, w, h);

	//   // soft radial blobs
	//   for (i = R() * 40; i > 0; i--) {
	//     x = R() * w;
	//     y = R() * h;
	//     r = 80 + R() * 200;
	//     g = ctx.createRadialGradient(x, y, 0, x, y, r);
	//     c = `hsla(${R() * 360},70%,60%,`;
	//     g.addColorStop(0, c + ".5)");
	//     g.addColorStop(1, c + "0)");
	//     ctx.fillStyle = g;
	//     ctx.fillRect(x - r, y - r, r * 2, r * 2);
	//   }

	//   // translucent circles
	//   for (i = 100 + R() * 200; i > 0; i--) {
	//     ctx.beginPath();
	//     ctx.fillStyle = `hsla(${R() * 360},60%,60%,.04)`;
	//     ctx.arc(R() * w, R() * h, R() * 80, 0, 7);
	//     ctx.fill();
	//   }

	//   // brush strokes
	//   ctx.lineCap = "round";
	//   for (i = 60 + R() * 120; i > 0; i--) {
	//     ctx.strokeStyle = `hsla(${R() * 360},80%,70%,.06)`;
	//     ctx.lineWidth = 2 + R() * 25;
	//     x = R() * w;
	//     y = R() * h;
	//     ctx.beginPath();
	//     ctx.moveTo(x, y);
	//     ctx.quadraticCurveTo(
	//       x + R() * 200 - 100,
	//       y + R() * 200 - 100,
	//       x + R() * 200 - 100,
	//       y + R() * 200 - 100,
	//     );
	//     ctx.stroke();
	//   }
}
