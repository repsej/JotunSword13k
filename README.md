# Jotun Sword 13k

## Inspiration

A modern 13k tribute to the classic 2008 Flash game "Ginormo Sword" by Babarageo 

Ginormo Sword is still one of the very best games I've ever played on any platform.  

The way it starts out so very deceptively simple ... and then slowly opens up in complexity (and time demand) is just brilliant hypnotic and addictive game design.

[Try it here](https://archive.org/details/ginormo-sword).

## My take

A much shorter and simpler game - aiming for about one hour of play for a beginners first run.  

With more focus on having fun speed running after the first play thru (stats on the win screen). 

Controlled with arrow keys, mouse click or touch. Hero is auto attacking in combat.

I've chosen to stick to the Js13kGames game jam rules.  Everything must be zipped down to less than 13k.  I love that format.  

I saw it as a nice challenge to see how much I could fit into 13k.

## Features

 - A fun simple action RPG with simple controls
 - Zoomable fractal map of an island with: shores, beaches, green hills, rivers, lakes, forests, mountains and snowy peaks. 
 - A lot of monsters: currently 37 different monsters in 4 levels of difficulty (normal, hard, elite and legendary) = 148 :) 
 - Simple 2 bit graphics with palettes for monster variability.  Each palette is 3 colours (0 is transparent).
 - All monsters are "dancing": Most flip horizontally for animation.
 - Generated music per realm.
 - Nice sound effects
 - Particle effects
 - Monster voices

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

All build into one file: index.html, with the JS and the tile data inlined, after minify + const inlining + roadroller + zip/advzip.

Claude Code helped me experiment and test out ideas much faster than I could have done alone.

Build with GNU Make.

Only external code used:
- The nice simple synth ZzFX (from littlejs)
- A few littlejs helper functions
- The music player from my old Js13kGames entry "The Way of the Dodo".

For all used compression tricks see [this](TRICKS.md).

