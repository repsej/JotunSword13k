// node tools/inline.cjs dist/index.js > inlined.js
// Puts the numbers of top-level constants (const UPPER_CASE = number) where they are used and drops the declarations,
// so uglify can fold the arithmetic. Uglify won't do it itself: a function reading one could, as far as it knows, run
// before the declaration. Works on uglify's syntax tree, so strings and comments are left alone.
//
// Also renames our own properties that a DOM API has too (OWN), as uglify --mangle-props leaves every DOM name alone.
// Add new ones here. Never a name we also use on a browser object, like width or e.key.
//
// And true and false become 1 and 0, as uglify would write !0 and !1. So never compare with === true.

const OWN =
	"target size play time update float level dir seed wait touches speed pause grow open name attack mark flipY version voice pitch hint from done kind text ms pan";
// Also reached as strings, the keys in tween(), so the strings are renamed too. Reserved in the Makefile's uglify call.
const TWEENED = new Map([["zoom", "Z"], ["fade", "F"], ["boom", "B"]]);
const RENAMED = new Map([...OWN.split(" ").map((name) => [name, name + "_"]), ...TWEENED]);

const fs = require("fs");
const U = require("uglify-js");

const ast = U.parse(fs.readFileSync(process.argv[2], "utf8"));
ast.figure_out_scope();

/** @type {Map<any, any>} each constant's definition -> its number node */
const numbers = new Map();
const isNumber = (v) => v instanceof U.AST_Number || (v instanceof U.AST_UnaryPrefix && v.operator == "-" && v.expression instanceof U.AST_Number);
for (const s of ast.body)
	if (s instanceof U.AST_Const)
		s.definitions = s.definitions.filter((d) => {
			const inline = /^[A-Z][A-Z_0-9]+$/.test(d.name.name) && isNumber(d.value);
			if (inline) numbers.set(d.name.definition(), d.value);
			return !inline;
		});
ast.body = ast.body.filter((s) => !(s instanceof U.AST_Const) || s.definitions.length);

ast.walk(
	new U.TreeWalker((node) => {
		if (node instanceof U.AST_Dot) node.property = RENAMED.get(node.property) || node.property;
		if (node instanceof U.AST_ObjectProperty || node instanceof U.AST_ClassProperty || node instanceof U.AST_DestructuredKeyVal)
			node.key = RENAMED.get(node.key) || node.key;
		if (node instanceof U.AST_String) node.value = TWEENED.get(node.value) || node.value;
	})
);

const inlined = ast.transform(
	new U.TreeTransformer((node) => {
		if (node instanceof U.AST_SymbolRef && numbers.has(node.definition())) return numbers.get(node.definition()).clone(true);
		if (node instanceof U.AST_Boolean) return new U.AST_Number({ value: +(node instanceof U.AST_True) });
	})
);
process.stdout.write(inlined.print_to_string());
