# Browser and phone notes

> Working notes, written along the way. They show how I got here, and may not match where the project ended.

Known cross-browser issues that aren't fixed yet. Unless noted, none of them have been tested on a real device. Done so far: the long-press context menu (`oncontextmenu`), stuck keys on window blur (`onblur`), the viewport meta tag, and the two iPhone fixes under "Fixed on a real iPhone".

## Fixed on a real iPhone

Tested by a tester on an iPhone 13, through itch.io.

- **Taps didn't reach the window as clicks,** so the game was stuck on the title screen. iOS Safari doesn't send taps on non-clickable elements up to `window` as clicks. Fixed by listening on the canvas (`canvas.onclick`, [title.js](../src/js/title.js)).
- **A long press offered "Select All".** Fixed with `-webkit-user-select:none` on the page's body ([index_prod.html](../src/html/index_prod.html)), about 35 bytes. `-webkit-touch-callout:none` wasn't needed. If a later iOS shows the callout, adding it costs about nothing.

## Not the game's: Safari loses the save on itch.io

Seen on an iPhone 13 and on a Mac. On itch.io the game runs in a frame from another domain, and Safari keeps an embedded frame's storage only for the browser session: a reload keeps the save, quitting Safari clears it. The save itself works ([save.js](../src/js/save.js) saves on `visibilitychange`). Chrome and Firefox keep it. Safari testers can play from the frame's own address (right-click the game, "Open frame in new tab", or the iframe's `src`), or from a host where the game is the page itself. js13kGames opens the game's own page, so there it should last, apart from Safari deleting a site's storage after about a week without a visit.

## Check on a real iPhone

- **The mute switch silences Web Audio.** With the ring/silent switch on silent, the game has no sound. Safari 17+ can opt out with `navigator.audioSession.type = "playback"` (about 40 bytes).

## Low risk

- **Embedded in an iframe:** keys only work once the frame has focus. The title screen needs a click anyway, so that's covered. The arrows and WASD can't scroll the outer page (`preventDefault` in the keydown handler), but space still could.
- **Sandboxed iframe without `allow-same-origin`:** reading `localStorage` throws and the game stops at start ([save.js](../src/js/save.js)). Only matters if the game is ever embedded that way.
- **High-density screens:** the canvas uses CSS pixels, not `devicePixelRatio`, so it's a bit soft on phones. A choice rather than a bug: fixing it costs bytes and speed.
- **Viewport meta added:** phones now render the canvas at full CSS resolution instead of about 980px wide. Check that `islandPrepare` (the light map) is still fast enough on a phone.

## Already fine

- Audio unlocks on the first click/key, and `playSamples` resumes a suspended context (e.g. after an iPhone call).
- Movement uses `dt` with a cap, so 120/144 Hz screens and slow frames are fine.
- `touch-action:none` on the page's body stops scrolling, pinch zoom and pull-to-refresh. Pointer events cover mouse, touch and pen.
- The save uses `visibilitychange`, which fires reliably on phones, also when the page closes.
- `resize` fires on rotation and when the phone's address bar shows or hides.
