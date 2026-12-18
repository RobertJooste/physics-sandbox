# Physics Playground

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20me-ff5e5b?logo=ko-fi&logoColor=white)](https://ko-fi.com/robertjooste)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**[Try it live](https://robertjooste.github.io/physics-sandbox/)**

A small, browser-based physics sandbox for dropping shapes, nudging them around,
changing gravity, and connecting objects with springs. It runs locally in your
browser: there is no account, backend, analytics, or upload.

![Physics Playground with two balls joined by a spring and a block](docs/screenshots/playground.png)

## Run locally

Requires Node.js 22.12+ (or 24+) and npm. The test runner (Vitest 5) is what
sets this minimum; Vite alone would also run on Node 20.19+.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. To verify a release build:

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

`npm run build` also runs the type check first.

## Play

- **Drop a ball / Drop a block:** add a shape to the stage.
- **Drag a shape:** move it with a mouse, pen, or touch.
- **Make a spring:** choose two different shapes. Use **Cancel spring** or
  `Escape` to cancel while choosing.
- **Gravity:** adjust strength from 0% (weightless) to 200% (double the default).
- **Pause / Resume:** stop and restart the simulation. `Space` also toggles it
  while the stage has keyboard focus.
- **Reset:** restore the starter scene and default gravity.
- **Clear:** remove all shapes and springs.
- **Keyboard:** select a shape from “In your scene,” focus the stage, then use
  arrow keys to nudge it. Hold `Shift` for a larger nudge; press `Escape` to
  deselect.

The scene is intentionally temporary and resets when the page is reloaded.
There is an 80-shape limit per scene to keep the simulation responsive.

## Project notes

- TypeScript, Vite, and Matter.js power the app. Matter.js provides rigid-body
  collision and spring constraints; the app draws the world on a 2D canvas.
- GitHub Actions runs the type check, unit tests and production build (Node 22
  and 24) on pushes to `main` and on pull requests.
- `decisions.md` records implementation choices and trade-offs.
- The application source is released under the MIT License in `LICENSE`.
- Matter.js is also MIT-licensed; its license is in `node_modules/matter-js`.

## Current limitations

- This is a playful approximation, not an engineering-grade simulator.
- Springs and shapes cannot be removed individually; use **Clear** to remove
  them all.
- Scenes are not saved or exported.
- Browser support targets current browsers with Canvas 2D, pointer events,
  `ResizeObserver`, and modern JavaScript support.

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/RobertJooste/physics-sandbox/issues) and say which browser and device you used.

## Support

If you enjoy it, you can [support me on Ko-fi](https://ko-fi.com/robertjooste). The app itself shows a footer link to the same page; it is a plain external link and sends nothing from the app.
