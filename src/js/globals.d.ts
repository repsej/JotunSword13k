// Editor-only declarations (not part of the build, which only concatenates *.js).

/** Debug code on. Set by the dev page (index_dev.html). The zip build defines it as false, so uglify strips `if (DEBUG)` code. */
declare var DEBUG: number;

/** Set by the title and the game, so only declared here. Merges with the class in engine.js. */
interface Engine {
	bgFunction?: () => void;
}
