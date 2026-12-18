import Matter from "matter-js";

export type ShapeKind = "ball" | "block";
export type PhysicsBody = Matter.Body;

export interface ShapeRecord {
  id: number;
  body: PhysicsBody;
  kind: ShapeKind;
  color: string;
  name: string;
}

export interface SpringRecord {
  id: number;
  constraint: Matter.Constraint;
  bodyA: PhysicsBody;
  bodyB: PhysicsBody;
}

const FIXED_STEP_MS = 1000 / 60;
const MAX_FRAME_MS = 100;
const MAX_OBJECTS = 80;
const MAX_BODY_SPEED_PER_STEP = 36;
const DEFAULT_GRAVITY = 100;
const WALL_SIZE = 80;
const FLOOR_INSET = 8;
const BODY_COLORS = ["#f3a77d", "#f0ca6c", "#8db9a4", "#91a4d3", "#d88e9e"] as const;

/**
 * Matter.js body fields that `@types/matter-js` marks read-only or omits.
 * Only used to wipe a corrupted body in `restoreBody`.
 */
interface MutableBodyState {
  position: Matter.Vector;
  positionPrev: Matter.Vector;
  angle: number;
  anglePrev: number;
  velocity: Matter.Vector;
  angularVelocity: number;
  speed: number;
  angularSpeed: number;
  force: Matter.Vector;
  torque: number;
  positionImpulse: Matter.Vector;
  constraintImpulse: { x: number; y: number; angle: number };
}

function isFiniteVector(vector: Matter.Vector): boolean {
  return Number.isFinite(vector.x) && Number.isFinite(vector.y);
}

function hasFiniteState(body: PhysicsBody): boolean {
  return (
    isFiniteVector(body.position) &&
    isFiniteVector(body.velocity) &&
    Number.isFinite(body.angle) &&
    Number.isFinite(body.angularVelocity)
  );
}

function createBody(
  kind: ShapeKind,
  id: number,
  x: number,
  y: number,
): PhysicsBody {
  const options = {
    label: `${kind}-${id}`,
    friction: 0.16,
    frictionStatic: 0.45,
    frictionAir: 0.004,
    restitution: 0.16,
    density: 0.0018,
  } satisfies Matter.IBodyDefinition;

  return kind === "ball"
    ? Matter.Bodies.circle(x, y, 23, options)
    : Matter.Bodies.rectangle(x, y, 58, 48, options);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class SandboxSimulation {
  readonly engine: Matter.Engine;

  private width = 640;
  private height = 480;
  private boundaries: PhysicsBody[] = [];
  private records: ShapeRecord[] = [];
  private springs: SpringRecord[] = [];
  private recordsByBody = new Map<PhysicsBody, ShapeRecord>();
  private dragConstraint: Matter.Constraint | null = null;
  private nextId = 1;
  private nextSpringId = 1;
  private colorIndex = 0;
  private accumulator = 0;
  private paused = false;

  constructor(width: number, height: number) {
    this.engine = Matter.Engine.create({
      enableSleeping: false,
      positionIterations: 8,
      velocityIterations: 6,
      constraintIterations: 4,
    });
    this.setGravity(DEFAULT_GRAVITY);
    this.resize(width, height);
  }

  get bodies(): readonly ShapeRecord[] {
    return this.records;
  }

  get springConnections(): readonly SpringRecord[] {
    return this.springs;
  }

  get gravityPercent(): number {
    return Math.round((this.engine.gravity.y || 0) * 100);
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get objectLimit(): number {
    return MAX_OBJECTS;
  }

  get worldWidth(): number {
    return this.width;
  }

  get worldHeight(): number {
    return this.height;
  }

  /** Y coordinate of the top surface of the floor, in world units. */
  get floorY(): number {
    return this.height - FLOOR_INSET;
  }

  setGravity(percent: number): number {
    const finitePercent = Number.isFinite(percent) ? percent : DEFAULT_GRAVITY;
    const clampedPercent = clamp(Math.round(finitePercent), 0, 200);
    this.engine.gravity.x = 0;
    this.engine.gravity.y = clampedPercent / 100;
    this.engine.gravity.scale = 0.001;
    return clampedPercent;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.accumulator = 0;
  }

  advance(elapsedMs: number): void {
    if (this.paused) return;

    const frameTime = Number.isFinite(elapsedMs)
      ? clamp(elapsedMs, 0, MAX_FRAME_MS)
      : 0;
    this.accumulator += frameTime;

    while (this.accumulator >= FIXED_STEP_MS) {
      Matter.Engine.update(this.engine, FIXED_STEP_MS);
      this.keepBodiesFinite();
      this.accumulator -= FIXED_STEP_MS;
    }
  }

  resize(width: number, height: number): void {
    if (!Number.isFinite(width) || !Number.isFinite(height)) return;

    this.width = Math.max(320, Math.round(width));
    this.height = Math.max(260, Math.round(height));

    for (const boundary of this.boundaries) {
      Matter.Composite.remove(this.engine.world, boundary);
    }
    this.boundaries = [
      Matter.Bodies.rectangle(-WALL_SIZE / 2, this.height / 2, WALL_SIZE, this.height + WALL_SIZE * 2, {
        isStatic: true,
        label: "left-wall",
      }),
      Matter.Bodies.rectangle(this.width + WALL_SIZE / 2, this.height / 2, WALL_SIZE, this.height + WALL_SIZE * 2, {
        isStatic: true,
        label: "right-wall",
      }),
      Matter.Bodies.rectangle(this.width / 2, this.height - FLOOR_INSET + WALL_SIZE / 2, this.width + WALL_SIZE * 2, WALL_SIZE, {
        isStatic: true,
        label: "floor",
      }),
      Matter.Bodies.rectangle(this.width / 2, -WALL_SIZE / 2, this.width + WALL_SIZE * 2, WALL_SIZE, {
        isStatic: true,
        label: "ceiling",
      }),
    ];
    Matter.Composite.add(this.engine.world, this.boundaries);

    for (const record of this.records) {
      this.clampBodyInside(record.body);
    }
  }

  addObject(kind: ShapeKind, x: number, y: number): ShapeRecord | null {
    if (this.records.length >= MAX_OBJECTS) return null;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

    const id = this.nextId++;
    const color = BODY_COLORS[this.colorIndex % BODY_COLORS.length] ?? BODY_COLORS[0];
    this.colorIndex += 1;

    const body = createBody(kind, id, x, y);

    const record: ShapeRecord = {
      id,
      body,
      kind,
      color,
      name: `${kind === "ball" ? "Ball" : "Block"} ${id}`,
    };

    this.records.push(record);
    this.recordsByBody.set(body, record);
    Matter.Composite.add(this.engine.world, body);
    this.clampBodyInside(body);
    return record;
  }

  addSpring(bodyA: PhysicsBody, bodyB: PhysicsBody): SpringRecord | null {
    if (
      bodyA === bodyB ||
      !this.recordsByBody.has(bodyA) ||
      !this.recordsByBody.has(bodyB)
    ) {
      return null;
    }
    if (this.springs.some((spring) =>
      (spring.bodyA === bodyA && spring.bodyB === bodyB) ||
      (spring.bodyA === bodyB && spring.bodyB === bodyA)
    )) {
      return null;
    }

    const distance = Matter.Vector.magnitude(
      Matter.Vector.sub(bodyB.position, bodyA.position),
    );
    const constraint = Matter.Constraint.create({
      label: "spring",
      bodyA,
      bodyB,
      length: Math.max(24, distance),
      stiffness: 0.025,
      damping: 0.08,
    });
    const record: SpringRecord = {
      id: this.nextSpringId++,
      constraint,
      bodyA,
      bodyB,
    };
    this.springs.push(record);
    Matter.Composite.add(this.engine.world, constraint);
    return record;
  }

  getRecord(body: PhysicsBody): ShapeRecord | undefined {
    return this.recordsByBody.get(body);
  }

  bodyAt(x: number, y: number): PhysicsBody | undefined {
    const hits = Matter.Query.point(
      this.records.map((record) => record.body),
      { x, y },
    );
    return hits.at(-1);
  }

  beginDrag(body: PhysicsBody, x: number, y: number): boolean {
    if (
      !this.recordsByBody.has(body) ||
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      return false;
    }
    this.endDrag();

    // Matter keeps `pointB` oriented like the body was when the constraint was
    // created (`angleB`) and rotates it as the body turns, so the grab offset
    // must be a plain world-space offset, not converted into body-local space.
    this.dragConstraint = Matter.Constraint.create({
      label: "pointer-drag",
      bodyB: body,
      pointA: { x, y },
      pointB: { x: x - body.position.x, y: y - body.position.y },
      length: 0,
      stiffness: 0.18,
      damping: 0.12,
    });
    Matter.Composite.add(this.engine.world, this.dragConstraint);
    return true;
  }

  moveDrag(x: number, y: number): void {
    if (!this.dragConstraint || !Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }
    this.dragConstraint.pointA = {
      x: clamp(x, 0, this.width),
      y: clamp(y, 0, this.height),
    };
  }

  endDrag(): void {
    if (!this.dragConstraint) return;
    Matter.Composite.remove(this.engine.world, this.dragConstraint);
    this.dragConstraint = null;
  }

  nudge(body: PhysicsBody, deltaX: number, deltaY: number): boolean {
    if (
      !this.recordsByBody.has(body) ||
      !Number.isFinite(deltaX) ||
      !Number.isFinite(deltaY)
    ) {
      return false;
    }
    Matter.Body.setPosition(
      body,
      {
        x: body.position.x + deltaX,
        y: body.position.y + deltaY,
      },
    );
    Matter.Body.setVelocity(body, { x: 0, y: 0 });
    this.clampBodyInside(body);
    return true;
  }

  clear(): void {
    this.endDrag();
    for (const spring of this.springs) {
      Matter.Composite.remove(this.engine.world, spring.constraint);
    }
    for (const record of this.records) {
      Matter.Composite.remove(this.engine.world, record.body);
    }
    this.springs = [];
    this.records = [];
    this.recordsByBody.clear();
    this.accumulator = 0;
    this.colorIndex = 0;
    this.nextId = 1;
    this.nextSpringId = 1;
  }

  reset(): void {
    this.clear();
    this.setPaused(false);
    this.setGravity(DEFAULT_GRAVITY);

    const first = this.addObject("ball", this.width * 0.34, this.height * 0.29);
    const second = this.addObject("ball", this.width * 0.52, this.height * 0.24);
    this.addObject("block", this.width * 0.68, this.height * 0.3);
    if (first && second) this.addSpring(first.body, second.body);
  }

  private clampBodyInside(body: PhysicsBody): void {
    const halfWidth = (body.bounds.max.x - body.bounds.min.x) / 2;
    const halfHeight = (body.bounds.max.y - body.bounds.min.y) / 2;
    const x = clamp(
      body.position.x,
      halfWidth + 2,
      Math.max(halfWidth + 2, this.width - halfWidth - 2),
    );
    const y = clamp(
      body.position.y,
      halfHeight + 2,
      Math.max(halfHeight + 2, this.height - FLOOR_INSET - halfHeight - 2),
    );
    if (x !== body.position.x || y !== body.position.y) {
      Matter.Body.setPosition(body, { x, y });
    }
  }

  private keepBodiesFinite(): void {
    for (const record of this.records) {
      const { body } = record;
      if (!hasFiniteState(body)) {
        this.restoreBody(record);
        continue;
      }

      const speed = Matter.Vector.magnitude(body.velocity);
      if (speed > MAX_BODY_SPEED_PER_STEP) {
        Matter.Body.setVelocity(
          body,
          Matter.Vector.mult(body.velocity, MAX_BODY_SPEED_PER_STEP / speed),
        );
      }
    }
  }

  /**
   * Recover a body whose state became NaN/Infinity. `Body.setPosition` cannot
   * do this because it translates the vertices by a delta (NaN stays NaN), so
   * the scalar state is overwritten directly and the geometry is rebuilt.
   */
  private restoreBody(record: ShapeRecord): void {
    const { body } = record;
    const x = this.width / 2;
    const y = this.height / 3;
    const state = body as unknown as MutableBodyState;

    state.position = { x, y };
    state.positionPrev = { x, y };
    state.angle = 0;
    state.anglePrev = 0;
    state.velocity = { x: 0, y: 0 };
    state.angularVelocity = 0;
    state.speed = 0;
    state.angularSpeed = 0;
    state.force = { x: 0, y: 0 };
    state.torque = 0;
    state.positionImpulse = { x: 0, y: 0 };
    state.constraintImpulse = { x: 0, y: 0, angle: 0 };

    const template = createBody(record.kind, record.id, x, y);
    Matter.Body.setVertices(body, template.vertices);
    this.clampBodyInside(body);
  }
}
