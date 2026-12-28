# How to build this website

This is a plain static site: HTML, CSS and JavaScript, with no framework, package manager or build step. The files in this repo are the finished site.

## 1. Run it on your computer

```bash
git clone https://github.com/Jamahl/nous-cover.git
cd nous-cover
python3 -m http.server 8000
```

Open http://localhost:8000. You can also double-click `index.html`; `js/offline-art.js` covers the image files that browsers block when a page is opened from disk.

## 2. Put it online

| Host | What to do |
|---|---|
| Vercel | Import the repo, choose "Other" as the framework, leave the build command empty, output directory `.` |
| Netlify | Import the repo, leave the build command empty, publish directory `.` |
| Cloudflare Pages | Connect the repo, no build command, output directory `/` |
| GitHub Pages | Settings > Pages > Deploy from a branch > `main`, folder `/ (root)`. A private repo needs a paid GitHub plan for this |

## 3. How the page is put together

Top to bottom in `index.html`:

1. **The flight** (`data-ref="track"`). A winged letter above clouds, drawn live in WebGL2 by `Flight` in `js/engine.js`. Scrolling opens the envelope and the sheet fills the screen.
2. **The full-screen artwork** (`data-ref="artc"`). `FableArt` in `js/engine.js` turns grey images into lavender dots on blue. It scans in, holds, then clears into the letter.
3. **The letter** (`data-ref="letter"`).
4. **Hermes, Fraya, Skipper** (`data-ref="work"`). Three expandable rows joined by a line that fills as you scroll.
5. **Five ideas** (`data-ref="ideas"`).
6. **The Hermes note** (`.fl-note`). The halftone portrait is drawn by `Note` in `js/main.js`; the text is a normal `<details>` element.
7. **The footer** (`.fl-foot`).

`js/main.js` reads the scroll position on every frame and passes one progress number, 0 to 1, to the flight and the artwork. The page scrolls inside `.fl-scroll`, not the window.

## 4. Common changes

- **Words and links:** `index.html`.
- **Main colours:** the variables at the top of `css/style.css`. The drawings have their own colours in the shader code: `js/engine.js`, and `NOTE_FS` in `js/main.js`.
- **Length of the opening:** `height: 400vh` on `data-ref="track"` in `index.html`.
- **Which artwork shows:** `new Component({ art: 1 })` at the end of `js/main.js`. 1 is the wing, 2 the Hermes close-up, 3 the sunrise.
- **Fonts:** Oswald and Mona Sans, in `fonts/`, both under the SIL Open Font License. These are Latin-letter files.

## 5. Rebuild the artwork (optional)

The images are already in `images/`. To regenerate them:

```bash
cd art-source
pip install numpy opencv-python-headless
python3 make_art.py
```

You need `gcc`. `rend.c` models and lights the wing in sixteen poses. `make_art.py` packs those into one sheet, builds the cloud bank and makes the grey tones of the portrait. Results go to `art-source/build/`. Copy the ones you want into `images/`, then run `python3 make_art.py --offline` to update the open-from-disk copy.

`winged-letter.webp` (the fallback picture and the stamp) and `hermes.webp` (the portrait) are source images and aren't regenerated.

## 6. Check before you publish a change

- Scroll the whole page at 1440px and 390px wide.
- Turn on "reduce motion" in your system settings: the page should still be complete.
- Turn off WebGL in the browser: the opening should show a still picture of the letter, and all the text should be readable.
- Open and close each row, and the Hermes note.
