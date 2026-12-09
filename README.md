# Jotun Sword 13k

## Inspiration

This is a modern remake of the classic Flash game "Ginormo Sword" by Babarageo [Try it here](https://archive.org/details/ginormo-sword).

It is still one of the best games I've ever played on any platform.  

The way it starts out so very deceptively simple ... and then slowly opens up in complexity (and time demand) is just brilliant game design.

So hypnotic and addictive.

## My take

Controlled with arrow keys, mouse click or touch. Hero is auto attacking in combat.

A much shorter and simpler game - with more focus on having fun speed running after the first play thru (stats on the win screen). 

I've chosen to stick to the Js13kGames game jam rules.  Everything must be zipped down to less that 13k.  I love that format.  

I saw it as a nice challange to see if I could do it.

Features:
 - A fun simple action RPG with simple controls
 - Zoomable fractal map of an island with: shores, beaches, green hills, rivers, lakes, forests, mountains and snowey peaks. 
 - A lot of monsters: currently 37 different monster in 4 levels of difficulty (normal, hard, elite and legendary).
 - Simple 2 bit graphics with palettes for monster variability.  Each palette is 3 colours as 0 is transparent.
 - All monsters are "dancing": Most flip horizontaly for animation.
 - Generated music.
 - Nice sound effects
 - Particle effects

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
	- 4 hidden lairs, found by walking close (the first realm has the home in place of one). Maybe a boss.
	- A temple in some realms, closed until all its lairs are cleared.
	- Clearing all lairs opens the next realm.
 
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
   - You won in x minutes



## Tech

Pure JS and html. 

In one file: index.html, with the JS and the tile data inlined, after minify + roadroller + zip/advzip.

Claude Code helped my experiment and test out ideas much faster that I could have done it myself alone.

Build with gnu make.

Only external code used:
- The nice simple synth ZzFX (from littlejs)
- A few littlejs helper functions
- My music player from "The Way of the Dodo".

For all my compression trics see [TRICKS.md]

