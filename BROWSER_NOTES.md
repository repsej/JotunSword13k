# Browser and phone notes

Known cross-browser issues that aren't fixed yet. None of them have been tested on a real device. Done so far: the
long-press context menu (`oncontextmenu`), stuck keys on window blur (`onblur`) and the viewport meta tag.

## Check on a real iPhone

- **Taps may not reach the window as clicks.** The title screen listens with `onclick` on `window`
  ([title.js](src/js/title.js)). iOS Safari is known for not sending taps on non-clickable elements up to
  `window`/`document` as clicks. If the title screen doesn't respond (and the audio doesn't start), add the click
  handler to the canvas itself, or give the canvas `cursor:pointer`.
- **The mute switch silences Web Audio.** With the ring/silent switch on silent, the game has no sound. Safari 17+
  can opt out with `navigator.audioSession.type = "playback"` (about 40 bytes).
- **A long press can select or magnify.** `oncontextmenu` stops the menu, but Safari can still show the magnifier
  or select the canvas. Fix: `-webkit-user-select:none;-webkit-touch-callout:none` on the canvas (about 50 bytes).

## Low risk

- **Embedded in an iframe:** keys only work once the frame has focus. The title screen needs a click anyway, so
  that's covered. Arrow keys and space could still scroll the outer page. `e.preventDefault()` in the keydown
  handler stops that.
- **Sandboxed iframe without `allow-same-origin`:** reading `localStorage` throws and the game stops at start
  ([save.js](src/js/save.js)). Only matters if the game is ever embedded that way.
- **High-density screens:** the canvas uses CSS pixels, not `devicePixelRatio`, so it's a bit soft on phones. A
  choice rather than a bug: fixing it costs bytes and speed.
- **Viewport meta added:** phones now render the canvas at full CSS resolution instead of about 980px wide. Check
  that `islandPrepare` (the light map) is still fast enough on a phone.

## Already fine

- Audio unlocks on the first click/key, and `playSamples` resumes a suspended context (e.g. after an iPhone call).
- Movement uses `dt` with a cap, so 120/144 Hz screens and slow frames are fine.
- `touch-action:none` on the canvas stops scrolling, pinch zoom and pull-to-refresh. Pointer events cover mouse,
  touch and pen.
- The save uses `visibilitychange`, which fires reliably on phones, also when the page closes.
- `resize` fires on rotation and when the phone's address bar shows or hides.
