// Editor-only declarations (not part of the build, which only concatenates *.js).

/** Debug code on. Set by the dev page (index_dev.html). The zip build defines it as false, so uglify strips `if (DEBUG)` code. */
declare var DEBUG: number;

/** Autoplay (autoplay.js): 1 on the dev page (key 7 on the title), 2 in make zip-autoplay (starts by itself), 0 in make zip */
declare var AUTOPLAY: number;

/** Makes Math.random repeat from this seed, for autoplay replays. Only on the dev and autoplay pages (tools/autoplay_random.js). */
declare function seedRandom(seed: number): void;

/** After the credits: " v12" in uploads to itch (make itch), "" in the competition zip, " dev" on the dev page */
declare var VERSION: string;
