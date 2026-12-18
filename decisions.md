# Implementation Decisions

This file records the decisions made while building the Physics Playground
v1, including their rationale and known trade-offs.

## Product and scope

- **A local browser app:** the sandbox has no server, user account, analytics,
  external data service, or network dependency at runtime. It is a standalone
  static app and keeps the scene in memory only.
- **Playful, not scientific:** the goal is a satisfying toy rather than a
  precision engineering simulator. The UI exposes only a gravity control and
  the physics parameters needed for the core interactions.
- **Focused v1 interactions:** create balls and blocks, drag and select them,
  connect pairs with springs, adjust gravity, pause/resume, reset, and clear.
  Individual object/spring deletion, saving, export, and advanced material
  settings are out of scope.
- **80 shapes per scene:** a modest cap makes performance more predictable on
  ordinary devices. The UI disables add buttons at the cap and explains why.
- **Starter scene:** start with two balls connected by a spring and a block so
  that movement and connection behavior are apparent immediately. Reset
  restores these shapes, the spring, and 100% gravity. Clear leaves an empty
  stage and preserves the current gravity setting.

## Technology

- **TypeScript + Vite:** provide static browser delivery, fast local
  development, and compile-time checks without a UI framework for this small
  interface.
- **Matter.js 0.20.x:** use its established collision and constraint solver
  instead of implementing rigid-body physics from scratch. Its package is
  MIT-licensed. The app uses Matter.js only for simulation; it draws objects
  itself to keep the visual style and canvas interactions under app control.
- **Native Canvas 2D rendering:** render the background, shapes, selection
  outline, springs, and floor in one responsive canvas. This avoids additional
  rendering dependencies and keeps the visual layer separate from physics.
- **System fonts and local assets only:** avoid remote fonts, images, or
  services so the running app makes no third-party network requests.
- **Relative production asset base:** build with relative asset paths so the
  static site can be hosted at a domain root or a repository subpath without
  changing generated references.
- **npm lockfile:** commit `package-lock.json` so dependency installs can be
  reproduced with `npm ci`. The package is marked private to avoid accidental
  publication to the npm registry; that does not prevent publishing its source
  repository.

## Simulation behavior

- **Fixed 60 Hz updates:** accumulate frame time and advance Matter.js in
  fixed-size steps rather than tying physics directly to monitor refresh rate.
  A frame contributes at most 100 ms to avoid a large catch-up after a tab is
  suspended.
- **Speed guard:** cap an object's Matter.js per-step velocity at 36 world
  units to reduce extreme velocities and tunneling during ordinary play. This
  is a stability guard, not a guarantee against every high-speed collision.
- **Gravity range:** the slider changes vertical gravity from 0% to 200% in
  5-point increments; 100% is Matter.js's normal downward gravity value for
  this world.
- **World boundaries:** static side, ceiling, and floor bodies keep objects in
  the stage. Resizing rebuilds the boundaries and clamps objects into the new
  area.
- **Spring connections:** connect two distinct sandbox objects once per pair.
  The current separation becomes the spring's rest length. Matter.js constraints
  provide the spring-like response; detailed tuning of force constants is not
  exposed to users.
- **Pointer dragging:** use a temporary damped Matter.js constraint so shapes
  move naturally and return to normal simulation when released. Pointer
  capture and cancellation handlers clean up interrupted drags. The grab
  offset is stored as a world-space offset because Matter.js rotates a
  constraint's anchor along with the body itself. Only the primary pointer
  can start a drag.
- **Defensive state handling:** reject non-finite user input, cap scene size,
  reset non-finite physics state, and bound body velocity. A body whose
  position, velocity or angle becomes NaN/Infinity is rebuilt in place (state
  overwritten, vertices regenerated) and put back near the top of the stage;
  `Body.setPosition` alone cannot repair NaN geometry.

## Interaction and accessibility

- **Pointer and touch:** use Pointer Events on the canvas and disable page
  scrolling only while interacting with the stage.
- **Keyboard selection:** expose each shape as a labeled button in the scene
  list. After selecting one, focus the stage and use arrow keys to nudge it;
  `Shift` increases the nudge distance, `Space` toggles pause, and `Escape`
  cancels spring creation or clears selection.
- **Keyboard spring creation:** while spring mode is active, activate two
  shape buttons in the scene list to connect them; the same workflow works with
  pointer clicks on the stage.
- **Status feedback:** use a polite live region to announce selection, spring
  creation, pause state, and other outcomes.
- **Reduced motion:** honor the system preference for decorative UI
  transitions. The physics animation remains active because it is the core
  function; the user can pause it at any time.
- **Responsive layout:** keep the stage primary on large screens and move
  controls below it on narrower screens. Cap canvas pixel density at 2x for
  rendering performance; the canvas is re-sized when the pixel ratio changes
  (for example moving the window to another display).

## Testing and quality

- **Vitest:** cover starter/reset behavior, gravity range, fixed-step motion,
  floor collision, spring validation, drag cleanup, clear behavior, and resize
  clamping.
- **TypeScript build:** run `tsc --noEmit` (`npm run typecheck`) before the Vite
  production build. `noUncheckedIndexedAccess` is enabled so array lookups must
  handle `undefined`.
- **Browser checks:** manually exercise pointer and keyboard interactions,
  desktop/mobile layout, and pause/reset/clear behavior in a real browser.
- **Static hosting:** build output is plain static files. A GitHub Actions
  workflow (`.github/workflows/pages.yml`) builds and publishes it to GitHub
  Pages on every push to `main`.

## Release and licensing

- The project is released under the MIT license, selected for permissive reuse
  of the original application source and assets. The only bundled asset is
  `public/favicon.svg`, which is original artwork.
- Matter.js remains under its own MIT license; dependency attribution is
  documented in the README and installed package.
- A live demo is hosted on GitHub Pages: https://robertjooste.github.io/physics-sandbox/
