
// TODO
// - Shade pixel according to neighbours.  Put h values into 2d array.  

// const canvas = document.getElementById("canvas");
// const ctx = canvas.getContext("2d");

let W, H;
let widthInPixels, heightInPixels, aspectRatio;
let lastMouseX, lastMouseY;

let PIXEL_SIZE = 10;
let WARP_FACTOR = 2; // higher for more warping (can be edited runtime)
let SCALE = 300; // lower for more small features (can be edited runtime)

// widthInPixels = W/PIXEL_SIZE;
// heightInPixels = H/PIXEL_SIZE;
// aspectRatio = W / H;

// function resize(){
//     W = canvas.width = innerWidth;
//     H = canvas.height = innerHeight;
// 	aspectRatio = W / H;

// 	widthInPixels = W/PIXEL_SIZE;
// 	heightInPixels = H/PIXEL_SIZE;

// 	console.log("aspectRation:", aspectRatio)

// }
// resize();
// window.onresize = resize;


// ---------- deterministic noise ----------

let seed = new Date().getTime();

//seed = 1784557116301

console.log("SEED: ", seed);

function hash(x,y){
    let h = Math.sin(x*127.1 + y*311.7 + seed) * 43758.5453;
    return h - Math.floor(h);
}

function smoothNoise(x,y){

    let xi = Math.floor(x);
    let yi = Math.floor(y);

    let xf = x-xi;
    let yf = y-yi;

    let a = hash(xi,yi);
    let b = hash(xi+1,yi);
    let c = hash(xi,yi+1);
    let d = hash(xi+1,yi+1);

    let u = xf*xf*(3-2*xf);
    let v = yf*yf*(3-2*yf);

    return (
        a*(1-u)*(1-v) +
        b*u*(1-v) +
        c*(1-u)*v +
        d*u*v
    );
}


function fbm(x,y){

	const OCTAVES = 10;  // started w 6

    let value = 0;
    let amplitude = 0.5;
	let sum = 0;

    for(let i=0;i<OCTAVES;i++){ 
		sum += amplitude;
		value += amplitude * smoothNoise(x,y);
        x *= 2;
        y *= 2;
        amplitude *= 0.5;
    }

    return value / sum;
}


function landscapeValue(x,y){

    // coordinate warp
	if (WARP_FACTOR > 0) {
		let warpX = fbm(x*0.8+50,y*0.8);
		let warpY = fbm(x*0.8,y*0.8+50);

		x += (warpX-0.5)*WARP_FACTOR;
		y += (warpY-0.5)*WARP_FACTOR;
	}

    let n = fbm(x,y);

	// Ridge the noise
	n -= .5;
	if (n<0) n = -n/2; // Half one part to make it more varied

	//n = Math.abs(n-0.5); // here we make the ridges :)

    return n * 2;
}

let terrainColors = [
	"#145c85", // deep ocean
	"#3b9db5", // shallow water
	"#e7d28a", // beach
	"#55a84f", // grass
	"#286b38", // forest
	"#888888", // mointains
	"#ffffff", // snow
];

let terrainThresholds = [
	0.01, // deep ocean
	0.04, // shallow water
	0.10, // beach
	0.25, // grass
	0.5,  // forest
	0.9,  // mointains
	1.0 // snow
];

/**
 * @param {Number} h 
 * @returns {[string, number]}
 */
function convertToColor(h)
{
	for (let i = 0; i < terrainThresholds.length; i++) {
		if (h <= terrainThresholds[i])
		{
			return [terrainColors[i], terrainThresholds[i] - h];
		}		
	}

	return ["#ffffff", 0];
}

// ---------- camera ----------

let camX = 0;
let camY = 0;
let zoom = 1;

let mouse = {x:0,y:0};

let dragging = false;

// canvas.onmousedown = e => {
//     dragging = true;
//     lastMouseX = e.clientX;
//     lastMouseY = e.clientY;
// };

// canvas.onmouseup = e => {
//     dragging = false;
// };

// canvas.onmouseleave = e => {
//     dragging = false;
// };

// canvas.onmousemove = e => {

//     mouse.x = e.clientX;
//     mouse.y = e.clientY;

//     if (dragging) {

//         let dx = e.clientX - lastMouseX;
//         let dy = e.clientY - lastMouseY;

//         // move in world coordinates
//         camX -= (dx / zoom) / PIXEL_SIZE;
//         camY -= (dy / zoom) / PIXEL_SIZE;

//         lastMouseX = e.clientX;
//         lastMouseY = e.clientY;
//     }
// };


// canvas.onwheel = e=>{

//     let beforeX =
//         (mouse.x-W/2)/zoom + camX;
		
//     let beforeY =
//         (mouse.y-H/2)/zoom + camY;

//     zoom *= e.deltaY < 0 ? 1.2 : 0.8;

//     let afterX =
//         (mouse.x-W/2)/zoom + camX;

//     let afterY =
//         (mouse.y-H/2)/zoom + camY;

//     camX += (beforeX-afterX) / PIXEL_SIZE;
//     camY += (beforeY-afterY) / PIXEL_SIZE;

//     e.preventDefault();
// };


// ---------- renderer ----------

let riseFactor = -1; // goes from 0 to 1
riseFactor = 1;

function islandDraw(){

    W = engine.canvas.width;
    H = engine.canvas.height;
	aspectRatio = W / H;

	let ctx = engine.ctx;

	riseFactor += .01;
	if (riseFactor > 1) riseFactor = 1;

	//ctx.clearRect(0,0,W,H);
	// Clear to black so we can darken pixels w alpha
	ctx.fillStyle = "black";
	ctx.fillRect(0, 0, W, H);

	widthInPixels = W/PIXEL_SIZE;
	heightInPixels = H/PIXEL_SIZE;

    let p=0;

    for(let py=0;py<heightInPixels;py++){

        for(let px=0;px<widthInPixels;px++){

            let x =
                (px-widthInPixels/2)/zoom + camX + widthInPixels/2;

            let y =
                (py-heightInPixels/2)/zoom + camY + heightInPixels/2;

			let h = landscapeValue(x*PIXEL_SIZE/SCALE/aspectRatio,y*PIXEL_SIZE/SCALE) * 5;
			h *= riseFactor;

			// Mask out the island
			let nx=x/widthInPixels-.5;
			let ny=y/heightInPixels-.5;

			let dist=Math.sqrt(nx*nx+ny*ny);
			let mask=Math.max(0, 1-dist*2);
			h *= mask;


			if (h > .07) h += (smoothNoise(x*5,y*5)) * .2; // a little randomness
			// h *= 1 + (smoothNoise(x*5,y*5)) * .2; // a little randomness
			
			if (h < terrainThresholds[0]) h += (1 - dist)/55; // only deep water in the sea

			let [col, diff] = convertToColor(h);

			let alpha = 1;

			// alpha = .85 + .15 * smoothNoise(x*20,y*20); // "Noisy" alpha
			alpha = .65 + .2 * smoothNoise(x*20,y*20); // "Noisy" alpha

			if (h > terrainThresholds[4]) diff = .2 - diff; // reverse diff for mountian and snow

			if (h < terrainThresholds[1]) diff = (.1 - diff); // reverse diff for water

			alpha += diff; // fade terrains into each other

			if (alpha > 1) alpha = 1;
			if (alpha < 0) alpha = 0;

			//alpha = .5 + h*.5;

			col += (Math.floor(alpha*255)).toString(16);

			ctx.fillStyle = col;
			
			ctx.fillRect(px*PIXEL_SIZE, py*PIXEL_SIZE, PIXEL_SIZE, PIXEL_SIZE);
        }
    }

	//requestAnimationFrame(draw);
}
