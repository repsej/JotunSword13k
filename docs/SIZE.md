# What each feature costs in the zip

> Working notes, written along the way. They show how I got here, and may not match where the project ended.

Measured 2026-11-30 at commit 4e2d803 (zip about 13,200–13,270 bytes of 13,312).

## How it was measured

Each feature was removed from a copy of `src/js` and the zip was rebuilt without it. The number is the bytes saved. Same pipeline as `make zip`, but uglify reused the base build's top-level names (`--name-cache`) and roadroller ran with fixed parameters, so a change doesn't reshuffle names or search luck: the results repeat exactly. Tiles and texts were cut from the finished minified code instead. Base: 13,269.

These are marginal costs, one feature at a time, so they don't add up exactly. The real `make zip` (`-O2`) varies about ±20 bytes between runs of the same source.

## Costs

| Area | Feature | Bytes |
|---|---|---|
| **Fixed** | zip + HTML shell + roadroller's decoder | ~690 |
| **Graphics ~1,110** | 30 tiles (24–62 each, gold sack 61, arrow 54, player 50) | ~990 |
| | 19 palettes | ~120 |
| **Audio ~1,460** | Music generator + player | ~620 |
| | ZzFX synth | ~435 |
| | 11 sound-effect definitions | ~215 |
| | Monster voices (7 base voices, varied per monster) | ~190 |
| **Effects** | Burst particles (falling with landing, and spreading) | ~330 |
| | Sparkles | ~130 |
| | Floating damage numbers | ~100 |
| | Title screen fog + logo boom | ~100 |
| | Monster dance | ~55 |
| | Legendary blink | ~30 |
| | Fade to black | ~25 |
| | White hit flash | ~8 |
| **Island** | Shading / light map | ~235 |
| | Realm lines | ~115 |
| | Island shape (warp, ridges, cliffs, wild north) | ~95 |
| | Keeping positions on resize | ~55 |
| | Terrain colour blending | ~45 |
| | Exponential zoom easing | ~45 |
| | Realm fog | ~10 |
| **Monsters & lairs** | Monster table, 35 rows at ~13 each, incl. ~135 of names | ~455 |
| | Lair monster picking (groups, leaders, legendary cap, palettes, shooter quota) | ~235 |
| | Missiles | ~185 |
| | Lair monster choices | ~125 |
| | Lair placement scoring | ~80 |
| **Temples & meta** | Temple of Knowledge (code + texts + arrow tile) | ~380 |
| | Hints, incl. ~130 of text | ~285 |
| | Save/load | ~185 |
| | Victory realm log | ~100 |
| | Temple buttons | ~65 |
| | WILD mode | ~65 |
| | Victory fanfare + sparkle | ~65 |
| | Home screen text | ~60 |
| | Best time | ~35 |
| **Player** | Sword drawing | ~145 |
| | Pointer/touch input | ~105 |
| | Walk target cross | ~80 |
| | WASD | ~50 |
| | Health bars | ~30 |
| **Everything else** | Engine, movement, combat, island noise and drawing, camera, realms, lairs, temples, gold, HUD, tweens | ~5,500–6,000 |

All UI text together: about 530 bytes (monster names ~135, hints ~130, credits line ~30).

## Optional features

- **Temple of Knowledge, ~380:** the biggest feature that could go. It comes out cleanly: the page drawing, the arrow buttons and tile, `player.killed` and its save slot, and `KNOWLEDGE`. But realm 8 then has no temple, and the realm's name ("Realm of Knowledge") comes from its temple, so realm 8 needs something else.
- **WILD mode, ~65:** cheap for the replay value after winning.

## Simpler versions to try

Estimates, not measured:

1. **Music (~620):** the A/B tune with an inverted motif, 8 rhythms, drone root + fifth, drum intensity and pauses. A simpler song structure might save 200–300.
2. **Burst (~330):** two particle modes, one with landing physics. One mode might save 100–150. Done 2026-12-25, with shadows and depth sorting added: about 35 smaller.
3. **Monster voices (~190):** one voice pitched by size instead of 7 base voices, ~120. Changes the sound.
4. **Realm lines (~115):** drawn in the island's pixel loop instead, maybe half.
5. **Lair monster picking (~235):** the group, leader, legendary, palette and shooter rules could be simplified. This is game balance.
6. **Monster types:** each one dropped saves ~13, plus 30–60 if its tile goes too.
