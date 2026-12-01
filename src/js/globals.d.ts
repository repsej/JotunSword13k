// Editor-only declarations (not part of the build, which only concatenates *.js).

/** Debug code on. Set by the dev page (index_dev.html). The zip build defines it as false, so uglify strips `if (DEBUG)` code. */
declare var DEBUG: number;

/** After the credits: " v12" in uploads to itch (make itch), "" in the competition zip, " dev" on the dev page */
declare var VERSION: string;

/** Set by the title and the game, so only declared here. Merges with the class in engine.js. */
interface Engine {
	bgFunction?: () => void;
}
