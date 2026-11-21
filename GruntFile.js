/** @format */

// NOTE: To uglify, roadroll and pack everything run the ./build.sh script

module.exports = function (grunt) {
	const path = require("path");

	// Load Grunt tasks declared in the package.json file
	require("matchdep").filterDev("grunt-*").forEach(grunt.loadNpmTasks);

	// Project configuration.
	grunt.initConfig({
		watch: {
			scripts: {
				files: ["GruntFile.js", "src/js/**/*.js", "src/gfx/**/*.xcf", "src/html/*"],
				tasks: ["build"],
				options: {
					interrupt: true,
					reload: true,
					//livereload: true,
				},
			},
			pages: {
				files: ["src/html/*.*"],
				tasks: ["concat:dev"],
				options: {
					//livereload: true,
				},
			},
		},

		"http-server": {
			dev: {
				root: "dist",
				port: 3216,
				runInBackground: true,
				cache: 0,
			},
		},

		image: {
			dev: {
				options: {
					optipng: true,
					pngquant: false,
					zopflipng: false,
				},
				files: {
					"dist/rpg-tileset.png": "src/gfx/rpg-tileset.png",
				},
			},
			prod: {
				options: {
					optipng: ["-o 7", "-zc 7"],
					//pngquant: ['-s1', '--quality=40-60'],
					pngquant: ["-s1"],
					zopflipng: ["-m"],
				},
				files: {
					"dist/rpg-tileset.png": "src/gfx/rpg-tileset.png",
				},
			},
		},

		closureCompiler: {
			options: {
				compilerFile: "node_modules/google-closure-compiler-java/compiler.jar",
				compilerOpts: {
					compilation_level: "ADVANCED",
					language_out: "ECMASCRIPT_2021",
					jscomp_off: "*",
					assume_function_wrapper: true,
				},
			},
			targetName: {
				src: "dist/js/index_prod.js",
				dest: "dist/i.js",
			},
		},

		clean: ["dist/*.html", "dist/*.zip", "dist/*.js", "dist/*.png", "dist/js/"],

		concat: {
			dev: {
				files: {
					"dist/index.html": ["src/html/index_dev.html"],
				},
			},
			shared: {
				files: {
					"dist/index.js": ["src/js/**/*.js"],
				},
			},
			prod: {
				files: {
					"dist/index.html": ["src/html/index_prod.html"],
					"dist/js/index_prod.js": ["dist/index.js"],
				},
			},
		},

		obfuscator: {
			options: {
				compact: true,
				controlFlowFlattening: false,
				deadCodeInjection: false,
				debugProtection: false,
				debugProtectionInterval: false,
				disableConsoleOutput: false,
				identifierNamesGenerator: "hexadecimal",
				log: false,
				renameGlobals: false,
				rotateStringArray: true,
				selfDefending: true,
				stringArray: false, // changed from high performace settings
				stringArrayEncoding: ["none"],
				stringArrayThreshold: 0.75,
				unicodeEscapeSequence: false,
			},
			task1: {
				files: {
					"dist/index.js": ["dist/js/index_closure.js"],
				},
			},
		},
	});

	// Exports src/gfx/rpg-tileset.xcf to src/gfx/rpg-tileset.png with GIMP 3, when the xcf is newer.
	// Set the GIMP env var to the gimp-console binary if it isn't in the default macOS location.
	grunt.registerTask("xcf", "Export the tileset xcf to png", function () {
		const fs = require("fs");
		const xcf = "src/gfx/rpg-tileset.xcf";
		const png = "src/gfx/rpg-tileset.png";
		if (fs.existsSync(png) && fs.statSync(png).mtimeMs >= fs.statSync(xcf).mtimeMs) return;

		const gimp = process.env.GIMP || "/Applications/GIMP.app/Contents/MacOS/gimp-console";
		const script = [
			"from gi.repository import Gimp, Gio",
			`img = Gimp.file_load(Gimp.RunMode.NONINTERACTIVE, Gio.File.new_for_path("${xcf}"))`,
			"img.flatten()",
			`Gimp.file_save(Gimp.RunMode.NONINTERACTIVE, img, Gio.File.new_for_path("${png}"), None)`,
			"img.delete()",
		].join("\n");
		require("child_process").execFileSync(gimp, ["-i", "--quit", "--batch-interpreter=python-fu-eval", "-b", script], {
			stdio: "ignore",
		});
		grunt.log.ok(xcf + " -> " + png);
	});

	// These plugins provide necessary tasks.
	grunt.loadNpmTasks("grunt-contrib-watch");

	grunt.registerTask("dev", ["watch"]);

	grunt.registerTask("build", ["xcf", "clean", "concat:dev", "concat:shared", "image:dev"]);

	grunt.registerTask("default", ["build", "http-server", "dev"]);

	grunt.registerTask("prod", ["xcf", "clean", "image:prod", "concat:shared", "concat:prod"]);

	grunt.registerTask("web", ["http-server", "dev"]);
};
