// node tools/inline.cjs dist/index.js > inlined.js
// Puts the numbers of top-level constants (const UPPER_CASE = number;) where they are used and drops the declarations,
// so uglify can fold the arithmetic. Uglify won't do it itself: a function reading one could, as far as it knows, run
// before the declaration.

const fs = require("fs");
const declaration = /^const ([A-Z][A-Z_0-9]+) = (-?[\d.]+(?:e-?\d+)?);.*$/gm;
let code = fs.readFileSync(process.argv[2], "utf8");
const constants = [...code.matchAll(declaration)];
code = code.replace(declaration, "");
for (const [, name, value] of constants) code = code.replace(new RegExp(`(?<![.\\w])${name}\\b`, "g"), `(${value})`);
process.stdout.write(code);
