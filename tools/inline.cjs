// node tools/inline.cjs dist/index.js > inlined.js
// Puts the numbers of top-level constants (const UPPER_CASE = number) where they are used and drops the declarations,
// so uglify can fold the arithmetic. Uglify won't do it itself: a function reading one could, as far as it knows, run
// before the declaration. Works on uglify's syntax tree, so strings and comments are left alone.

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

const inlined = ast.transform(
	new U.TreeTransformer((node) =>
		node instanceof U.AST_SymbolRef && numbers.has(node.definition()) ? numbers.get(node.definition()).clone(true) : undefined
	)
);
process.stdout.write(inlined.print_to_string());
