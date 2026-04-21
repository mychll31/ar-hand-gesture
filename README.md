# HandAR — Neon Hand FX

Browser-based AR demo: webcam + MediaPipe hand tracking + Canvas2D neon/laser visual effects, with 5 switchable themes (Rainbow, Cyberpunk, Lava, Ocean, Galaxy).

No build step. Pure static HTML/JS/CSS. MediaPipe models and runtime load from CDN on first open.

---

## Requirements

- A modern browser with WebGL + `getUserMedia` support (Chrome, Edge, Safari, Firefox).
- A webcam.
- Node.js **only** if you want to use the bundled `serve` dev script. Any static file server works equally well.
- Internet connection on first load (MediaPipe WASM + hand landmark model are fetched from `cdn.jsdelivr.net` and `storage.googleapis.com`).

> Camera access requires **HTTPS or `localhost`**. Opening `index.html` directly via `file://` will **not** work — browsers block `getUserMedia` on file URLs.

---

## Install

Clone or download the project, then from the project root:

```bash
# No dependencies to install — this project has zero npm deps.
# The only "install" step is optional: pre-warm the `serve` binary.
npx --yes serve --version
```

That's it. There is no `node_modules`, no bundler, no compile step.

---

## Run locally

### Option 1 — npm script (uses `serve` via npx)

```bash
npm run dev
```

Then open **http://localhost:3000** and allow camera access when prompted.

### Option 2 — Python (no Node needed)

```bash
python3 -m http.server 3000
```

Open **http://localhost:3000**.

### Option 3 — any other static server

```bash
npx --yes http-server . -p 3000 -c-1
# or
npx --yes live-server --port=3000
```

---

## Usage

1. Open the local URL in your browser.
2. Grant camera permission.
3. Hold your hand(s) in view of the camera.
4. Click any theme pill at the bottom to switch palettes:
   - **Rainbow** — animated full-spectrum hue cycling
   - **Cyberpunk** — magenta + cyan (default)
   - **Lava** — orange + gold
   - **Ocean** — cyan + teal
   - **Galaxy** — purple + pink

The top-left HUD shows live stats:
- **Hands** — number of hands detected (0–2)
- **Points** — total landmarks tracked (21 per hand)
- **Open Hand** — openness estimate (0% closed fist → 100% fully spread)
- **FPS** — render framerate

When both hands are visible, an animated energy arc links their palms.

---

## Project structure

```
handar/
├── index.html        # page shell, HUD, theme selector
├── package.json      # dev script only (no runtime deps)
├── src/
│   ├── main.js       # MediaPipe init, render loop, neon drawing
│   ├── themes.js     # color generators per theme
│   └── styles.css    # HUD + theme-pill styling
└── .gitignore
```

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Error: Permission denied" | Allow camera access in the browser prompt / site settings. |
| Opened `index.html` directly, camera doesn't start | Serve it via `localhost` (see *Run locally*); `file://` blocks `getUserMedia`. |
| Black screen, no effects | Open DevTools → Console. CDN load failures will be reported there. Check your internet connection. |
| Very low FPS | Change `delegate: 'GPU'` to `'CPU'` in `src/main.js`, or close other GPU-heavy tabs. |
| Model download slow on first load | The `.task` file is ~8 MB and is cached by the browser after the first load. |

---

## How it works (brief)

- `@mediapipe/tasks-vision` HandLandmarker runs in the browser (WASM, GPU-delegated), producing 21 normalized 2D landmarks per detected hand.
- Each landmark is projected from normalized video coords into canvas pixel coords, accounting for mirrored `object-fit: cover` display.
- The canvas renders: (a) a two-color neon skeleton with a glowing outer pass + bright core, (b) a web of low-opacity lines between fingertips and MCP joints for density, (c) three projected laser beams cast from the wrist in the palm-forward direction, and (d) a jittery energy arc between both palms when two hands are visible.
- Theme color functions take the hand index and a time value so palettes can animate.
