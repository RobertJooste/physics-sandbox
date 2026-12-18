import "./style.css";
import { drawSandbox } from "./render";
import { SandboxSimulation, type PhysicsBody, type ShapeKind } from "./physics";

function getElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing required app element: ${selector}`);
  return element;
}

const app = getElement<HTMLDivElement>("#app");
app.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="./" aria-label="Physics Playground home">
        <span class="brand-mark" aria-hidden="true">
          <span></span><span></span><span></span>
        </span>
        <span>little lab</span>
      </a>
      <div class="local-badge"><span aria-hidden="true"></span> A LOCAL PLAYGROUND</div>
    </header>

    <main>
      <section class="intro" aria-labelledby="page-title">
        <div>
          <p class="eyebrow">A tiny world, your rules</p>
          <h1 id="page-title">Physics Playground<span>.</span></h1>
          <p class="intro-copy">Drop a few shapes, give them a nudge, and see what happens.</p>
        </div>
        <div class="intro-note">
          <span class="spark" aria-hidden="true">✳</span>
          <span>Nothing to break.<br>Everything to play with.</span>
        </div>
      </section>

      <section class="workspace" aria-label="Physics sandbox">
        <div class="stage-card">
          <div class="stage-topline">
            <div class="stage-name"><span class="live-dot" aria-hidden="true"></span><span>THE PLAYGROUND</span></div>
            <p id="scene-metrics" class="scene-metrics">0 shapes · 0 springs</p>
          </div>
          <div id="canvas-wrap" class="canvas-wrap">
            <canvas
              id="world"
              tabindex="0"
              aria-label="Interactive physics area. Select a shape, then use arrow keys to move it. Press Space to pause or resume and Escape to deselect."
            >Your browser needs canvas support to run this physics playground.</canvas>
            <div id="empty-hint" class="empty-hint" hidden>
              <span class="empty-orbit" aria-hidden="true">○</span>
              <span>Your stage is clear.</span>
              <span class="empty-hint-small">Add a shape to get things moving.</span>
            </div>
          </div>
          <div class="stage-footer">
            <p id="mode-label">Move mode <span>·</span> drag shapes around</p>
            <p class="keyboard-hint"><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> nudge selected shape</p>
          </div>
        </div>

        <aside class="control-card" aria-label="Sandbox controls">
          <div class="control-heading">
            <div>
              <p class="eyebrow">Make a mess</p>
              <h2>Controls</h2>
            </div>
            <span class="control-stamp" aria-hidden="true">✳</span>
          </div>

          <section class="control-section" aria-labelledby="shapes-heading">
            <h3 id="shapes-heading">Add a shape</h3>
            <div class="shape-buttons">
              <button id="add-ball" class="shape-button" type="button">
                <span class="shape-icon ball-icon" aria-hidden="true"></span>
                <span><strong>Drop a ball</strong><small>round &amp; bouncy</small></span>
                <span class="button-plus" aria-hidden="true">+</span>
              </button>
              <button id="add-block" class="shape-button" type="button">
                <span class="shape-icon block-icon" aria-hidden="true"></span>
                <span><strong>Drop a block</strong><small>solid &amp; steady</small></span>
                <span class="button-plus" aria-hidden="true">+</span>
              </button>
            </div>
          </section>

          <section class="control-section spring-section" aria-labelledby="spring-heading">
            <div class="section-title-row">
              <h3 id="spring-heading">Connect things</h3>
              <span class="spring-glyph" aria-hidden="true">⌁</span>
            </div>
            <button id="spring-mode" class="secondary-button spring-button" type="button" aria-pressed="false">
              <span class="button-spring-icon" aria-hidden="true">⌁</span>
              <span>Make a spring</span>
            </button>
            <button id="cancel-spring" class="text-button" type="button" hidden>Cancel spring</button>
            <p class="helper-copy">Choose two shapes to give them a springy connection.</p>
          </section>

          <section class="control-section gravity-section" aria-labelledby="gravity-heading">
            <div class="section-title-row">
              <h3 id="gravity-heading">Gravity</h3>
              <output id="gravity-output" for="gravity">100%</output>
            </div>
            <label class="sr-only" for="gravity">Gravity strength</label>
            <input id="gravity" type="range" min="0" max="200" step="5" value="100">
            <div class="range-ends"><span>floaty</span><span>extra heavy</span></div>
          </section>

          <section class="control-section motion-section" aria-label="Simulation playback">
            <button id="pause" class="primary-button" type="button">
              <span id="pause-icon" aria-hidden="true">Ⅱ</span><span id="pause-label">Pause</span>
            </button>
            <div class="utility-buttons">
              <button id="reset" class="utility-button" type="button" aria-label="Reset to starter scene">
                <span aria-hidden="true">↻</span> Reset
              </button>
              <button id="clear" class="utility-button" type="button" aria-label="Clear all shapes">
                <span aria-hidden="true">⌫</span> Clear
              </button>
            </div>
          </section>

          <section class="object-section" aria-labelledby="objects-heading">
            <div class="section-title-row">
              <h3 id="objects-heading">In your scene</h3>
              <span id="object-count" class="count-pill">0</span>
            </div>
            <ul id="object-list" class="object-list" aria-label="Select a shape"></ul>
            <p id="objects-empty" class="objects-empty">Your new friends will show up here.</p>
          </section>

          <p id="status" class="status-message" role="status" aria-live="polite">Ready when you are.</p>
        </aside>
      </section>

      <footer class="page-footer">
        <span>Made for curious hands <span aria-hidden="true">✳</span></span>
        <span>Runs right here in your browser · no sign-in, no uploads</span>
        <a class="kofi-link" href="https://ko-fi.com/robertjooste" target="_blank" rel="noopener noreferrer">Support on Ko-fi</a>
      </footer>
    </main>
  </div>
`;

const canvas = getElement<HTMLCanvasElement>("#world");
const canvasWrap = getElement<HTMLDivElement>("#canvas-wrap");
const context = canvas.getContext("2d");
if (!context) throw new Error("This browser could not create a 2D canvas context.");

const addBallButton = getElement<HTMLButtonElement>("#add-ball");
const addBlockButton = getElement<HTMLButtonElement>("#add-block");
const springButton = getElement<HTMLButtonElement>("#spring-mode");
const cancelSpringButton = getElement<HTMLButtonElement>("#cancel-spring");
const pauseButton = getElement<HTMLButtonElement>("#pause");
const pauseLabel = getElement<HTMLSpanElement>("#pause-label");
const pauseIcon = getElement<HTMLSpanElement>("#pause-icon");
const gravitySlider = getElement<HTMLInputElement>("#gravity");
const gravityOutput = getElement<HTMLOutputElement>("#gravity-output");
const resetButton = getElement<HTMLButtonElement>("#reset");
const clearButton = getElement<HTMLButtonElement>("#clear");
const statusElement = getElement<HTMLParagraphElement>("#status");
const modeLabel = getElement<HTMLParagraphElement>("#mode-label");
const sceneMetrics = getElement<HTMLParagraphElement>("#scene-metrics");
const objectCount = getElement<HTMLSpanElement>("#object-count");
const objectList = getElement<HTMLUListElement>("#object-list");
const objectsEmpty = getElement<HTMLParagraphElement>("#objects-empty");
const emptyHint = getElement<HTMLDivElement>("#empty-hint");

// Listeners on window/document/matchMedia outlive the app's DOM, so they share
// one AbortSignal that `dispose` triggers (see the HMR hook at the bottom).
const lifecycle = new AbortController();
const { signal } = lifecycle;

const initialRect = canvasWrap.getBoundingClientRect();
const simulation = new SandboxSimulation(initialRect.width, initialRect.height);
simulation.reset();

let selectedBody: PhysicsBody | undefined;
let hoveredBody: PhysicsBody | undefined;
let springStart: PhysicsBody | undefined;
let springMode = false;
let pointerId: number | undefined;
let dragging = false;
let pointerPosition: { x: number; y: number } | undefined;
let spawnIndex = 0;
let previousFrame = 0;
let frameHandle = 0;
let pixelRatioQuery: MediaQueryList | undefined;
let lastMetricsUpdate = 0;
let stageWidth = Math.max(320, initialRect.width);
let stageHeight = Math.max(260, initialRect.height);

function setStatus(message: string): void {
  statusElement.textContent = message;
}

function showGravity(percent: number): void {
  gravitySlider.value = String(percent);
  gravityOutput.textContent = `${percent}%`;
}

function updateCursorClasses(): void {
  canvas.classList.toggle("spring-cursor", springMode);
  canvas.classList.toggle("is-hovering", !springMode && !dragging && !!hoveredBody);
  canvas.classList.toggle("is-dragging", dragging);
}

function stopDragging(): void {
  simulation.endDrag();
  pointerId = undefined;
  dragging = false;
  updateCursorClasses();
}

function bodyName(body: PhysicsBody | undefined): string {
  return body ? simulation.getRecord(body)?.name ?? "Shape" : "Shape";
}

function updateObjectSelection(): void {
  const selectedRecord = selectedBody
    ? simulation.getRecord(selectedBody)
    : undefined;
  for (const button of objectList.querySelectorAll<HTMLButtonElement>(
    ".object-select",
  )) {
    const selected = Number(button.dataset.bodyId) === selectedRecord?.id;
    button.setAttribute("aria-pressed", String(selected));
    const marker = button.querySelector<HTMLElement>(".selected-mark");
    if (marker) marker.textContent = selected ? "selected" : "";
  }
}

function renderObjectList(): void {
  objectCount.textContent = String(simulation.bodies.length);
  objectsEmpty.hidden = simulation.bodies.length > 0;
  emptyHint.hidden = simulation.bodies.length > 0;
  objectList.replaceChildren();

  for (const record of simulation.bodies) {
    const item = document.createElement("li");
    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.className = "object-select";
    selectButton.dataset.bodyId = String(record.id);
    selectButton.setAttribute(
      "aria-pressed",
      String(record.body === selectedBody),
    );
    selectButton.setAttribute("aria-label", `Select ${record.name}`);

    const swatch = document.createElement("span");
    swatch.className = `object-swatch ${record.kind === "ball" ? "ball-swatch" : "block-swatch"}`;
    swatch.style.backgroundColor = record.color;
    swatch.setAttribute("aria-hidden", "true");

    const name = document.createElement("span");
    name.className = "object-name";
    name.textContent = record.name;
    const selectedMark = document.createElement("span");
    selectedMark.className = "selected-mark";
    selectedMark.setAttribute("aria-hidden", "true");
    selectedMark.textContent = record.body === selectedBody ? "selected" : "";

    selectButton.append(swatch, name, selectedMark);
    selectButton.addEventListener("click", () => {
      if (springMode) {
        chooseSpringEndpoint(record.body);
        return;
      }
      selectedBody = record.body;
      updateObjectSelection();
      canvas.focus({ preventScroll: true });
      setStatus(`${record.name} selected. Use the arrow keys to nudge it.`);
    });
    item.append(selectButton);
    objectList.append(item);
  }
}

function syncControls(): void {
  const count = simulation.bodies.length;
  addBallButton.disabled = count >= simulation.objectLimit;
  addBlockButton.disabled = count >= simulation.objectLimit;
  pauseLabel.textContent = simulation.isPaused ? "Resume" : "Pause";
  pauseIcon.textContent = simulation.isPaused ? "▶" : "Ⅱ";
  pauseButton.setAttribute(
    "aria-label",
    simulation.isPaused ? "Resume simulation" : "Pause simulation",
  );
  springButton.setAttribute("aria-pressed", String(springMode));
  springButton.classList.toggle("is-active", springMode);
  cancelSpringButton.hidden = !springStart;
  modeLabel.innerHTML = springMode
    ? "Spring mode <span>·</span> choose two shapes"
    : "Move mode <span>·</span> drag shapes around";
  updateCursorClasses();
  renderMetrics();
  renderObjectList();
}

function setCanvasSize(width: number, height: number): void {
  stageWidth = Math.max(320, Math.round(width));
  stageHeight = Math.max(260, Math.round(height));
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(stageWidth * pixelRatio);
  canvas.height = Math.round(stageHeight * pixelRatio);
  context?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  simulation.resize(stageWidth, stageHeight);
}

// Moving the window to a screen with another pixel density changes
// devicePixelRatio without necessarily resizing the stage, so watch it.
function watchPixelRatio(): void {
  pixelRatioQuery?.removeEventListener("change", handlePixelRatioChange);
  pixelRatioQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
  pixelRatioQuery.addEventListener("change", handlePixelRatioChange, { signal });
}

function handlePixelRatioChange(): void {
  setCanvasSize(stageWidth, stageHeight);
  watchPixelRatio();
}

function canvasPoint(event: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * stageWidth,
    y: ((event.clientY - rect.top) / rect.height) * stageHeight,
  };
}

function addShape(kind: ShapeKind): void {
  const columns = Math.max(1, Math.floor((stageWidth - 48) / 68));
  const column = spawnIndex % columns;
  // Keep spawn rows in the upper part of the stage so new shapes do not
  // appear inside piles that have settled near the floor.
  const maxRows = Math.max(1, Math.floor((stageHeight * 0.45 - 42) / 60) + 1);
  const row = Math.floor(spawnIndex / columns) % maxRows;
  const x = Math.min(stageWidth - 32, 48 + column * 68);
  const y = Math.min(stageHeight - 38, 42 + row * 60);
  const record = simulation.addObject(kind, x, y);

  if (!record) {
    setStatus(`The playground is full (${simulation.objectLimit} shapes max). Clear some shapes to add more.`);
    return;
  }

  spawnIndex += 1;
  selectedBody = record.body;
  syncControls();
  canvas.focus({ preventScroll: true });
  setStatus(`${record.name} added. Drag it, or use arrow keys to nudge it.`);
}

function cancelPendingSpring(): void {
  if (springStart) {
    springStart = undefined;
    setStatus("Spring cancelled.");
  }
  cancelSpringButton.hidden = true;
  updateObjectSelection();
}

function chooseSpringEndpoint(body: PhysicsBody): void {
  if (!springStart) {
    springStart = body;
    selectedBody = body;
    cancelSpringButton.hidden = false;
    updateObjectSelection();
    setStatus(`${bodyName(body)} selected. Now choose a different shape.`);
    return;
  }
  if (springStart === body) {
    setStatus("Choose a different shape for the other end of the spring.");
    return;
  }

  const firstName = bodyName(springStart);
  const secondName = bodyName(body);
  const connection = simulation.addSpring(springStart, body);
  if (!connection) {
    setStatus("Those shapes already have a spring.");
    return;
  }

  springStart = undefined;
  selectedBody = body;
  cancelSpringButton.hidden = true;
  updateObjectSelection();
  setStatus(`Spring connected between ${firstName} and ${secondName}.`);
}

function toggleSpringMode(): void {
  springMode = !springMode;
  springStart = undefined;
  syncControls();
  setStatus(
    springMode
      ? "Spring mode on. Choose the first shape."
      : "Move mode on. Drag shapes around.",
  );
}

function renderMetrics(): void {
  sceneMetrics.textContent =
    `${simulation.bodies.length} ${simulation.bodies.length === 1 ? "shape" : "shapes"} · ` +
    `${simulation.springConnections.length} ${simulation.springConnections.length === 1 ? "spring" : "springs"}`;
}

function updateMetrics(timestamp: number): void {
  if (timestamp - lastMetricsUpdate < 400) return;
  lastMetricsUpdate = timestamp;
  renderMetrics();
}

function frame(timestamp: number): void {
  // Schedule first so one thrown error cannot permanently stop the loop.
  frameHandle = requestAnimationFrame(frame);
  const elapsed = previousFrame === 0 ? 0 : timestamp - previousFrame;
  previousFrame = timestamp;
  simulation.advance(elapsed);

  if (context) {
    drawSandbox(
      context,
      simulation,
      stageWidth,
      stageHeight,
      selectedBody,
      hoveredBody,
      springStart,
      springMode ? pointerPosition : undefined,
    );
  }
  updateMetrics(timestamp);
}

function handlePointerDown(event: PointerEvent): void {
  // Ignore extra fingers/pens while one pointer already owns the interaction.
  if (event.button !== 0 || !event.isPrimary) return;
  const point = canvasPoint(event);
  pointerPosition = point;
  pointerId = event.pointerId;
  canvas.setPointerCapture(event.pointerId);

  const body = simulation.bodyAt(point.x, point.y);
  if (springMode) {
    if (!body) {
      setStatus("Choose a shape to start the spring. Press Escape to cancel.");
      return;
    }
    chooseSpringEndpoint(body);
    return;
  }

  if (!body) return;
  selectedBody = body;
  dragging = simulation.beginDrag(body, point.x, point.y);
  canvas.focus({ preventScroll: true });
  updateObjectSelection();
  updateCursorClasses();
  setStatus(`${bodyName(body)} selected. Drag to move it.`);
}

function handlePointerMove(event: PointerEvent): void {
  const point = canvasPoint(event);
  pointerPosition = point;

  if (dragging && pointerId === event.pointerId) {
    simulation.moveDrag(point.x, point.y);
    return;
  }

  // Hover feedback in both modes; the cursor itself is set by CSS classes.
  hoveredBody = simulation.bodyAt(point.x, point.y);
  updateCursorClasses();
}

function handlePointerLeave(event: PointerEvent): void {
  if (pointerId === event.pointerId) return;
  hoveredBody = undefined;
  pointerPosition = undefined;
  updateCursorClasses();
}

function handlePointerUp(event: PointerEvent): void {
  if (pointerId !== event.pointerId) return;
  stopDragging();
  if (canvas.hasPointerCapture(event.pointerId)) {
    canvas.releasePointerCapture(event.pointerId);
  }
  if (event.pointerType !== "mouse") {
    // Touch/pen have no hover: do not leave a stale outline or preview line.
    hoveredBody = undefined;
    pointerPosition = undefined;
    updateCursorClasses();
  }
}

addBallButton.addEventListener("click", () => addShape("ball"));
addBlockButton.addEventListener("click", () => addShape("block"));
springButton.addEventListener("click", toggleSpringMode);
cancelSpringButton.addEventListener("click", cancelPendingSpring);

function togglePause(): void {
  simulation.setPaused(!simulation.isPaused);
  syncControls();
  setStatus(simulation.isPaused ? "Simulation paused." : "Back in motion.");
}

pauseButton.addEventListener("click", togglePause);

gravitySlider.addEventListener("input", () => {
  const value = simulation.setGravity(Number(gravitySlider.value));
  showGravity(value);
});

resetButton.addEventListener("click", () => {
  stopDragging();
  springMode = false;
  springStart = undefined;
  selectedBody = undefined;
  hoveredBody = undefined;
  spawnIndex = 0;
  simulation.reset();
  showGravity(simulation.gravityPercent);
  syncControls();
  setStatus("Starter scene restored. Try stretching the spring.");
});

clearButton.addEventListener("click", () => {
  stopDragging();
  springMode = false;
  springStart = undefined;
  selectedBody = undefined;
  hoveredBody = undefined;
  spawnIndex = 0;
  simulation.clear();
  syncControls();
  setStatus("Scene cleared. Add a shape whenever you like.");
});

canvas.addEventListener("pointerdown", handlePointerDown);
canvas.addEventListener("pointermove", handlePointerMove);
canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointerleave", handlePointerLeave);
canvas.addEventListener("pointercancel", stopDragging);
canvas.addEventListener("lostpointercapture", stopDragging);

canvas.addEventListener("keydown", (event: KeyboardEvent) => {
  if (event.key === "Escape") {
    if (springStart) {
      cancelPendingSpring();
    } else {
      selectedBody = undefined;
      syncControls();
      setStatus("Selection cleared.");
    }
    return;
  }

  if (event.code === "Space") {
    event.preventDefault();
    // Holding Space must not flicker between paused and running.
    if (!event.repeat) togglePause();
    return;
  }

  if (!selectedBody) return;
  const nudge = event.shiftKey ? 28 : 10;
  const deltas: Record<string, [number, number]> = {
    ArrowUp: [0, -nudge],
    ArrowDown: [0, nudge],
    ArrowLeft: [-nudge, 0],
    ArrowRight: [nudge, 0],
  };
  const delta = deltas[event.key];
  if (!delta) return;
  event.preventDefault();
  simulation.nudge(selectedBody, delta[0], delta[1]);
});

document.addEventListener(
  "keydown",
  (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !springStart) return;
    event.preventDefault();
    cancelPendingSpring();
  },
  { signal },
);

window.addEventListener("blur", stopDragging, { signal });

const resizeObserver = new ResizeObserver((entries) => {
  const entry = entries[0];
  if (!entry) return;
  setCanvasSize(entry.contentRect.width, entry.contentRect.height);
});
resizeObserver.observe(canvasWrap);
setCanvasSize(initialRect.width, initialRect.height);

showGravity(simulation.gravityPercent);
syncControls();
watchPixelRatio();
frameHandle = requestAnimationFrame(frame);

function dispose(): void {
  lifecycle.abort();
  cancelAnimationFrame(frameHandle);
  resizeObserver.disconnect();
  pixelRatioQuery?.removeEventListener("change", handlePixelRatioChange);
  simulation.endDrag();
}

// Re-run this module on edit during `vite dev` without stacking up listeners
// or animation loops from the previous copy.
if (import.meta.hot) {
  import.meta.hot.dispose(dispose);
  import.meta.hot.accept();
}
