# Speed ideas

> Working notes, written along the way. They show how I got here, and may not match where the project ended.

Ideas on hold until device testing shows a real problem. Desktop runs at a solid 60 fps since the island moved to ImageData and precomputed heights.

## Cache the rendered island

**Cost:** about 40-60 bytes in the zip (about 120 bytes of source).

**Win:** while playing (overview, realm or lair), the island's per-pixel loop stops running, since the camera stays still. That leaves frame time for monsters and effects on slow phones, and saves battery and heat. Transitions don't get faster: zooms and fog reveals still compute every pixel every frame, so the worst-case frame is the same, it just happens less often.

**Why it works:** the island picture depends only on the camera (`cam.x`, `cam.y`, `cam.zoom`), the screen size and the realms' fog `fade` values. The camera only moves in the `islandSetCam` tweens and on resize, and the fades only change in the reveal tween. Walking doesn't move the camera. Nothing in the loop is animated over time.

**Code:** in `islandDraw` ([island.js](../src/js/island.js)). The realm lines and lairs are drawn after it, so they stay live:

```js
let islandKey, islandImg; // camera, size and fog fades of the island drawn last, and its pixels

const key = [cam.x, cam.y, cam.zoom, W, H, ...zones.map((z) => z.fade)].join();
if (key != islandKey) {
	islandKey = key;
	islandImg = islandPixels();
	// ... the existing per-pixel loop, writing into islandImg ...
}
drawPixels(ctx, islandImg);
```

## Build the light map over several frames

`buildLightMap` (heights, blurs, lighting) takes about 1 s. Measured in Node with the settings at the time:

| Screen (CSS pixels) | Time | Samples |
|---|---|---|
| Desktop 1920x1080 | ~1080 ms | 95k |
| Laptop 1440x900 | ~690 ms | 62k |
| Phone 412x915 | ~240 ms on a desktop CPU, probably 0.7-1.2 s on a phone | 21k |

**Already done:** the start-up build runs 99 ms after the title screen starts (`setTimeout` in `titleStart`), so the title shows before the freeze instead of a blank page. The title still freezes for about a second right after it appears.

**Still freezes:** every resize during the game rebuilds it. Dragging a window edge on desktop stutters the whole drag. On phones: rotation, and maybe the address bar showing or hiding.

**Idea:** make `buildLightMap` a generator (`function*`) that yields after each row of heights. The height loop is the slow part; the blurs and lighting at the end are quick.

- The title screen steps it a few ms per frame, e.g. `while (performance.now() - t < 8 && !gen.next().done);`. The title never freezes, and the build is done long before anyone clicks.
- `islandPrepare` finishes whatever is left in one go when the island is needed (a fast click, or a resize in the game).

**Cost:** about 100-150 bytes of source, 50-80 in the zip. Fixes the start-up freeze only. Fixing the resize freezes too needs something to show while the new map builds (the old map, or fog), which is noticeably more code.

## Fewer noise octaves

**Cost:** 0 bytes (`OCTAVES` 10 -> 7 in `fbm`).

**Win:** about 30% fewer noise calls in `getTerrainHeight`. Since the precomputed heights, that's mostly the start-up light map (`buildLightMap`), which can be slow on phones now that the viewport meta gives the canvas full resolution.

**Catch:** octaves 8-10 add at most about 1/128 of the height, invisible except up close. The terrain still changes very slightly everywhere. Lairs pick spots well inside one terrain, but a lair could still change spot, terrain, and so its monsters, which changes the balance and the realm notes in [knowledge.md](knowledge.md).
