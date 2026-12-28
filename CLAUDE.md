# Notes for Claude Code

One-page static site: Jamahl McMurran's application to Nous Research for Product Manager, Hermes Agent. Plain HTML, CSS and JavaScript. No framework, no build step.

Preview: `npx serve .` (or `python3 -m http.server`), then check at 1440px and 390px wide.

## Where things are
- Words, links and section order: `index.html`. Most layout styles are inline on the elements.
- Colours: the variables at the top of `css/style.css`. The canvas art has its own colours inside the shaders in `js/engine.js` and `NOTE_FS` in `js/main.js`.
- Page order: flight (`data-ref="track"`), letter (`letter`), work 1-2-3 (`work`), five ideas (`ideas`), Hermes note (`.fl-note`), footer (`.fl-foot`).
- Full-screen artwork: `FableArt` in `js/engine.js`. In `js/main.js`, `new Component({ art: 1 })` picks it: 1 wing, 2 Hermes close-up, 3 sunrise.
- Opening flight: `Flight` in `js/engine.js`. Its timing is in `tick()` in `js/main.js`; its scroll length is the `height: 400vh` on the track.

## Keep these working
- `data-ref` and `data-click` attributes connect the HTML to `js/main.js`. Don't rename or remove them.
- The page scrolls inside `.fl-scroll`, not the window.
- If `images/wing-poses.webp`, `clouds.webp` or `hermes-halftone.webp` changes, update the copies in `js/offline-art.js` too.
- Reduced-motion and no-WebGL fallbacks must still show a complete, readable page.

## Writing
Australian English, first person, plain words. The Hermes note is a quote, so leave its wording alone. See BUILD.md for running, publishing and the artwork.
