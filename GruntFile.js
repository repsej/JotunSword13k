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
				files: ["GruntFile.js", "src/js/**/*.js", "src/gfx/**/*", "src/html/*"],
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
					"dist/js/index_prod.js": ["dist/lib/littlejs.js", "dist/index.js"],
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

	// These plugins provide necessary tasks.
	grunt.loadNpmTasks("grunt-contrib-watch");

	grunt.registerTask("dev", ["watch"]);

	grunt.registerTask("build", ["clean", "concat:dev", "concat:shared", "image:dev"]);

	grunt.registerTask("default", ["build", "http-server", "dev"]);

	grunt.registerTask("prod", ["clean", "image:prod", "concat:shared", "concat:prod"]);

	grunt.registerTask("web", ["http-server", "dev"]);
};
