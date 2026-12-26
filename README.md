# Jotun Sword 13k

A small action RPG in 13 KB of plain JavaScript: the whole game, with graphics, music and sound, is one zip of at most 13,312 bytes.

**[Play it here](https://repsej.github.io/jotun-sword/)** (also on [itch.io](https://onelifeleft.itch.io/jotunsword))

![Jotun Sword](docs/jotunsword.gif)

## Inspiration

A modern 13k tribute to the classic 2008 Flash game "Ginormo Sword" by Babarageo 

Ginormo Sword is still one of the very best games I've ever played on any platform.  

The way it starts out so very deceptively simple ... and then slowly opens up in complexity (and time demand) is just brilliant, hypnotic and addictive game design.

[Try it here](https://archive.org/details/ginormo-sword).

## My take

A much shorter and simpler game - aiming for about two hours of play for a beginner.

With more focus on having fun speedrunning after the first play thru (stats on the win screen). 

Controlled with arrow keys, mouse click or touch. Hero is auto attacking in combat.

I've chosen to stick to the Js13kGames game jam rules.  Everything must be zipped down to less than 13k.  I love that format.  

I saw it as a nice challenge to see how much I could fit into 13k ... and a concrete project for getting better at using gen AI.

It took about a month of work, the same time frame as the Js13kGames jam itself.

## Features

 - A fun simple action RPG
 - About two hours of play for a beginner
 - Zoomable procedurally generated map of an island, built from fractal noise, with shores, beaches, green hills, rivers, lakes, forests, mountains and snowy peaks. 
 - 37 different monsters in 4 levels of difficulty (normal, hard, elite and legendary). 148 monsters in all. 
 - Simple 2 bit graphics with palettes for monster variability.  Each palette is 3 colours (0 is transparent).
 - Hand drawn monsters that animate by simple flipping.
 - Procedurally generated music per realm.
 - Synthesized sound effects.
 - Particle effects.

Stats, raised by donating gold at the temples (one temple per stat):
 - Strength (sword damage)
 - Health (max hp)
 - Movement (move speed)
 - Length (sword length)
 - Fury (attack speed)
 - Luck (gold drops)
 - Heal (hp regain over time)

## Screens

 - Title screen with logo

 - Map screen:
    - One overview map of the whole island.
    - Divided into 9 realms, opened one by one from the bottom left, snaking up to the top right.
	- Game ends on the mountain top.

  - Realm screen:
    - bg: Zoomed in realm of map.
	- 4 hidden lairs, found by walking close (the first realm has the home in place of one, and its lairs are shown from the start). 
	- A temple in all realms, closed until all its lairs are cleared.
	- Clearing all lairs also opens the next realm.
 
 - Lair screen:
    - bg: Very zoomed in map.
	- Fight monsters
	- Collect gold
 
 - Temple screen:
	- See the stat's level
	- Donate gold at the altar to raise it

 - Temple of Knowledge:
	- See all monsters in the game that you've killed

 - Temple of Victory:
    - Total time: x:y:z
    - Stats per realm


## Tech

Pure JS and html. 

All build into one file: index.html, with the JS and the tile data inlined, after const inlining + Closure Compiler + uglify + roadroller + zip/advzip.

Build with GNU Make: `npm install` once, then `make dev`.

For all used compression tricks see [this](docs/TRICKS.md).

## Working with Claude Code

Getting better at working with AI was one of my main goals for this project. 

I decided which ways to go, what the game should be and look like, what tricks to try, and reviewed the code Claude wrote.

Most of the code was written by/together with Claude Code, and it also wrote most of the commit messages.

At times I felt more like a director than a programmer :)

To ensure a tight product the game was made in the same development sequence that I would have done without AI: 
 1) Copy project structure and build files from my old "The Way of the Dodo" game.
 1) Get the foundational tech working: The zooming procedurally generated island and the 2 bit palettized sprites.
 1) Copy in the ZzFX synth.
 1) Make a simple version of the game.
 1) While zip is less than 13k:
    1) Compress the project as much as possible.
    1) Add content: draw monsters, add sounds, add effects, etc.
    1) Polish and tweak
	1) Repeat

### Its strength

Claude Code helped me experiment and test out game play and optimization ideas much faster than I could have done alone.

Examples:

- I got the interesting idea that maybe the sprite graphics could be reused for generating music.  In just two hours we tried out a couple of different ways ... and they all sounded much worse than the nice generative music I already had.  So I could safely scrap that idea.

- When I started applying harder compression tricks, it often broke the game. So I had Claude make a debug-only bot that quickly plays through the packed game (with some cheats enabled). Run it with make zip-autoplay. That build is over 13k, because of the bot.

- I had Claude make debug overlays with monster and lair stats to help me fine tune the overall game.

- I instructed Claude to go thru the public github folders of the recent years entries of the Js13kGames compo to see if there were any compression tricks I wasn't using.  That alone won me about 400 zip bytes.  

### Lessons Learned

1) I had to keep Claude Code on a tight leash.  It all too easily made quite messy and unmaintainable code.  So I wrote rules for it, reviewed its changes and had it clean up (or did so myself).  The rules it worked by are in [CLAUDE.md](CLAUDE.md).

1) Also, I quickly realised that I needed to prevent it from trying to judge how things look, sounds or plays.  I need to do that :) Claude is very fast, but it has very poor taste - and it is totally unaware of it (a bit human in that respect? :D ).

1) For my next project I will add a new rule that (while developing the game) simple and clean code is more important that short code.  Simple and clean code is tweakable and fluid.  We can always "code golf" clean code later.  But going for "clever" code compression tricks too early leads to messy code that just gets worse and worse.  


## External code

Only external code used:
- The nice simple synth ZzFX (from littlejs)
- A few littlejs helper functions
- The music player from my old Js13kGames entry "The Way of the Dodo".
