// node tools/closure.cjs inlined.js autoplay version > closured.js
// Closure Compiler before uglify: it finds rewrites uglify doesn't, about 80 bytes of zip. SIMPLE, not ADVANCED, which
// gave only half of that and renames properties too, so names.cjs couldn't check them.

const { execFileSync } = require("child_process");
const fs = require("fs");
const U = require("uglify-js");

const [file, autoplay, version] = process.argv.slice(2);

// Without the debug code and autoplay, so Closure doesn't have to work around code that never ships
const shipped = U.minify(fs.readFileSync(file, "utf8"), {
	mangle: false,
	toplevel: true,
	compress: {
		booleans: false,
		inline: 0,
		reduce_vars: false,
		collapse_vars: false,
		global_defs: { DEBUG: false, AUTOPLAY: +autoplay, VERSION: version },
	},
	output: { beautify: true },
});
if (shipped.error) throw shipped.error;

// Closure would paste the tile string in everywhere it's used, so it gets a call instead
const TILES_CALL = "tiles_()";
const [tiles] = shipped.code.match(/"[0-3]{5000,}"/);
const compiled = execFileSync(
	"node_modules/.bin/google-closure-compiler",
	[
		"--compilation_level=SIMPLE",
		"--language_in=ECMASCRIPT_NEXT",
		"--language_out=ECMASCRIPT_NEXT",
		"--assume_function_wrapper=true",
		"--warning_level=QUIET",
		"--jscomp_off=undefinedVars",
	],
	{ input: shipped.code.replace(tiles, TILES_CALL), encoding: "utf8", maxBuffer: 1e8, stdio: "pipe" }
);
if (compiled.split(TILES_CALL).length != 2) throw new Error("Closure didn't keep exactly one " + TILES_CALL);

// Closure makes every top-level let a var. Back to let: see the comment at `let player` in game.js.
const ast = U.parse(compiled);
ast.body = ast.body.map((s) => {
	if (!(s instanceof U.AST_Var)) return s;
	for (const d of s.definitions) if (d.name instanceof U.AST_SymbolVar) d.name = new U.AST_SymbolLet(d.name);
	return new U.AST_Let(s);
});
process.stdout.write(ast.print_to_string().replace(TILES_CALL, () => tiles));
