// node tools/names.cjs dist/index.js
// The names the zip build treats specially (inline.cjs uses the lists), and a check that they fit the code, run by make
// check and make zip. Errors would break only the packed game, warnings only cost bytes.

// Our own properties that a DOM API has too. Uglify --mangle-props leaves every DOM name alone, so inline.cjs renames
// these first. Never a name that we also use on a browser object, like width or pan (a StereoPannerNode option).
const OWN =
	"target size play time update float level dir seed wait touches speed pause grow open name attack mark flipY version voice pitch key hint from done kind text ms".split(
		" "
	);

// Keys in tween(), so strings too, and the one letter they become. Reserved in the Makefile's uglify call, with x and y.
const TWEENED = new Map([["zoom", "Z"], ["fade", "F"], ["boom", "B"]]);

module.exports = { OWN, TWEENED };
if (require.main !== module) return;

const fs = require("fs");
const U = require("uglify-js");
const errors = [],
	warnings = [];

const code = fs.readFileSync(process.argv[2], "utf8");
/** f for both f and o.f, else "" */
const nameOf = (node) => (node instanceof U.AST_Dot ? node.property : (node instanceof U.AST_SymbolRef && node.name) || "");
const isString = (node) => node instanceof U.AST_String;
const reserved = `reserved=[x,y,${[...TWEENED.values()]}]`;
if (!fs.readFileSync("Makefile", "utf8").includes(reserved))
	errors.push(`The Makefile's uglify call must have "${reserved}", the letters in TWEENED`);

U.parse(code).walk(
	new U.TreeWalker((node) => {
		if (!(node instanceof U.AST_Call && nameOf(node.expression) == "tween")) return;
		const key = node.args[1].value;
		if (!isString(node.args[1])) errors.push(`tween() key ${node.args[1].print_to_string()}: write it as a plain string`);
		else if (key.length > 1 && !TWEENED.has(key)) errors.push(`tween() key "${key}": add it to TWEENED, and its letter to the Makefile`);
	})
);

// The rest only for the code that ships, without debug and autoplay
const shipped = U.minify(code, {
	mangle: false,
	toplevel: true,
	compress: { booleans: false, global_defs: { DEBUG: false, AUTOPLAY: 0, VERSION: "" } },
});
if (shipped.error) throw shipped.error;
const ast = U.parse(shipped.code);
ast.figure_out_scope();

const ours = new Set();
/** Names used on browser objects */
const browsers = new Set();
/** Variables holding one: the canvas, its context, audio nodes, an event handler's event ... */
const browserVars = new Set();
const isBoolean = (node) => node instanceof U.AST_Boolean;
/** Undeclared means a global of the browser (or of JavaScript: not these), and what comes out of a browser object is one too */
const isBrowser = (node) =>
	node instanceof U.AST_SymbolRef
		? (node.definition().undeclared && !/^(Object|Array|Math|JSON)$/.test(node.name)) || browserVars.has(node.definition())
		: node instanceof U.AST_Assign
			? isBrowser(node.right)
			: (node instanceof U.AST_PropAccess || node instanceof U.AST_Call) && isBrowser(node.expression);
const addHandler = (f) => f.argnames?.[0] instanceof U.AST_SymbolFunarg && browserVars.add(f.argnames[0].definition());

const findBrowserVars = new U.TreeWalker((node) => {
	if (node instanceof U.AST_Call && nameOf(node.expression) == "addEventListener") addHandler(node.args[1]);
	if (node instanceof U.AST_VarDef && node.value && node.name.definition && isBrowser(node.value)) browserVars.add(node.name.definition());
	if (node instanceof U.AST_Assign) {
		if (/^on[a-z]+$/.test(nameOf(node.left))) addHandler(node.right);
		if (node.left instanceof U.AST_SymbolRef && isBrowser(node.right)) browserVars.add(node.left.definition());
	}
});
for (let found = -1; found < browserVars.size; ) {
	found = browserVars.size;
	ast.walk(findBrowserVars);
}

const walker = new U.TreeWalker((node) => {
	if (node instanceof U.AST_Dot) {
		if (isBrowser(node.expression)) browsers.add(node.property);
		if (node.expression instanceof U.AST_This && walker.parent() instanceof U.AST_Assign && walker.parent().left == node) ours.add(node.property);
	}
	if (node instanceof U.AST_ClassProperty) ours.add(node.key);
	// {pan: 1} passed to a browser function or constructor is an option of the browser's
	if (node instanceof U.AST_ObjectProperty) {
		const call = walker.parent(1);
		(call instanceof U.AST_Call && isBrowser(call.expression) ? browsers : ours).add(node.key);
	}
	if (node instanceof U.AST_Binary && /^[!=]==$/.test(node.operator) && (isBoolean(node.left) || isBoolean(node.right)))
		errors.push(`${node.print_to_string().slice(0, 60)}: true and false become 1 and 0 in the zip, so don't compare with === or !==`);
});
ast.walk(walker);

const domNames = new Set(require("uglify-js/tools/domprops.json"));
for (const name of [...OWN, ...TWEENED.keys()]) {
	if (browsers.has(name)) errors.push(`"${name}" is used on a browser object: take it out of OWN or TWEENED, or rename ours`);
	else if (!ours.has(name)) warnings.push(`"${name}" isn't a property of ours any more: take it out of OWN or TWEENED`);
}
for (const name of ours)
	// Number keys, like tile numbers, are never renamed
	if (name.length > 1 && !/^\d+$/.test(name) && name != "constructor" && domNames.has(name) && !OWN.includes(name) && !TWEENED.has(name))
		warnings.push(
			`"${name}" is a DOM name too, so it isn't shortened: ` +
				(browsers.has(name) ? "call ours something else, as we use the browser's too" : "add it to OWN, or call it something else")
		);

for (const w of warnings) console.error("Names, costs bytes: " + w);
for (const e of errors) console.error("Names, BREAKS THE ZIP: " + e);
if (errors.length) process.exit(1);
