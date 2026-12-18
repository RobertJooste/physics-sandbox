import Matter from "matter-js";
import { describe, expect, it } from "vitest";
import { SandboxSimulation } from "./physics";

describe("SandboxSimulation", () => {
  it("starts with a repeatable, connected starter scene", () => {
    const simulation = new SandboxSimulation(640, 480);
    simulation.reset();

    expect(simulation.bodies).toHaveLength(3);
    expect(simulation.springConnections).toHaveLength(1);
    expect(simulation.gravityPercent).toBe(100);

    simulation.setPaused(true);
    simulation.setGravity(175);
    simulation.reset();

    expect(simulation.bodies.map((record) => record.name)).toEqual([
      "Ball 1",
      "Ball 2",
      "Block 3",
    ]);
    expect(simulation.springConnections).toHaveLength(1);
    expect(simulation.gravityPercent).toBe(100);
    expect(simulation.isPaused).toBe(false);
  });

  it("clamps gravity and ignores invalid simulation time", () => {
    const simulation = new SandboxSimulation(500, 400);

    expect(simulation.setGravity(-20)).toBe(0);
    expect(simulation.setGravity(240)).toBe(200);
    expect(simulation.setGravity(Number.NaN)).toBe(100);

    const body = simulation.addObject("ball", 250, 80);
    expect(body).not.toBeNull();
    simulation.advance(Number.NaN);
    simulation.advance(Number.POSITIVE_INFINITY);
    expect(Number.isFinite(body?.body.position.y)).toBe(true);
  });

  it("advances objects under gravity using fixed time steps", () => {
    const simulation = new SandboxSimulation(500, 400);
    const record = simulation.addObject("ball", 250, 80);
    expect(record).not.toBeNull();
    const startY = record?.body.position.y ?? 0;

    for (let frame = 0; frame < 60; frame += 1) {
      simulation.advance(1000 / 60);
    }

    expect(record?.body.position.y).toBeGreaterThan(startY);
  });

  it("keeps a falling object above the floor", () => {
    const simulation = new SandboxSimulation(500, 400);
    const record = simulation.addObject("ball", 250, 80);
    expect(record).not.toBeNull();

    for (let frame = 0; frame < 600; frame += 1) {
      simulation.advance(1000 / 60);
    }

    expect(record?.body.position.y).toBeLessThanOrEqual(370);
    expect(Number.isFinite(record?.body.velocity.y)).toBe(true);
  });

  it("resolves collisions between moving shapes", () => {
    const simulation = new SandboxSimulation(500, 400);
    simulation.setGravity(0);
    const moving = simulation.addObject("ball", 100, 160);
    const target = simulation.addObject("ball", 190, 160);
    expect(moving).not.toBeNull();
    expect(target).not.toBeNull();
    if (!moving || !target) throw new Error("Expected test shapes.");
    Matter.Body.setVelocity(moving.body, { x: 8, y: 0 });

    for (let frame = 0; frame < 60; frame += 1) {
      simulation.advance(1000 / 60);
    }

    const separation = Matter.Vector.magnitude(
      Matter.Vector.sub(target.body.position, moving.body.position),
    );
    expect(separation).toBeGreaterThanOrEqual(45);
  });

  it("creates valid springs once and rejects invalid endpoints", () => {
    const simulation = new SandboxSimulation(500, 400);
    const first = simulation.addObject("ball", 100, 100);
    const second = simulation.addObject("block", 220, 100);
    const otherSimulation = new SandboxSimulation(500, 400);
    const foreign = otherSimulation.addObject("ball", 300, 100);

    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(foreign).not.toBeNull();
    if (!first || !second || !foreign) throw new Error("Expected test shapes.");

    expect(simulation.addSpring(first.body, first.body)).toBeNull();
    expect(simulation.addSpring(first.body, foreign.body)).toBeNull();
    expect(simulation.addSpring(first.body, second.body)).not.toBeNull();
    expect(simulation.addSpring(second.body, first.body)).toBeNull();
    expect(simulation.springConnections).toHaveLength(1);
  });

  it("pulls a stretched spring toward its starting length", () => {
    const simulation = new SandboxSimulation(500, 400);
    simulation.setGravity(0);
    const first = simulation.addObject("ball", 120, 120);
    const second = simulation.addObject("ball", 240, 120);
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    if (!first || !second) throw new Error("Expected test shapes.");
    simulation.addSpring(first.body, second.body);
    Matter.Body.setPosition(second.body, { x: 320, y: 120 });
    const stretchedDistance = Matter.Vector.magnitude(
      Matter.Vector.sub(second.body.position, first.body.position),
    );

    for (let frame = 0; frame < 240; frame += 1) {
      simulation.advance(1000 / 60);
    }

    const settledDistance = Matter.Vector.magnitude(
      Matter.Vector.sub(second.body.position, first.body.position),
    );
    expect(settledDistance).toBeLessThan(stretchedDistance);
    expect(Number.isFinite(settledDistance)).toBe(true);
  });

  it("adds and removes pointer drag constraints cleanly", () => {
    const simulation = new SandboxSimulation(500, 400);
    const record = simulation.addObject("ball", 150, 100);
    expect(record).not.toBeNull();
    if (!record) throw new Error("Expected a test shape.");

    expect(simulation.beginDrag(record.body, 150, 100)).toBe(true);
    expect(simulation.engine.world.constraints).toHaveLength(1);
    for (let frame = 0; frame < 30; frame += 1) {
      simulation.moveDrag(230, 120);
      simulation.advance(1000 / 60);
    }
    expect(record.body.position.x).toBeGreaterThan(150);
    simulation.endDrag();

    expect(simulation.engine.world.constraints).toHaveLength(0);
    expect(simulation.beginDrag(Matter.Bodies.circle(20, 20, 5), 20, 20)).toBe(false);
  });

  it("clears objects, springs, and selection constraints without stale world state", () => {
    const simulation = new SandboxSimulation(500, 400);
    simulation.reset();
    const body = simulation.bodies[0]?.body;
    expect(body).toBeDefined();
    if (!body) throw new Error("Expected a starter shape.");
    simulation.beginDrag(body, body.position.x, body.position.y);

    simulation.clear();

    expect(simulation.bodies).toHaveLength(0);
    expect(simulation.springConnections).toHaveLength(0);
    expect(simulation.engine.world.constraints).toHaveLength(0);
    expect(simulation.addObject("ball", 150, 80)?.name).toBe("Ball 1");
  });

  it("clamps object positions when the stage shrinks", () => {
    const simulation = new SandboxSimulation(700, 500);
    const record = simulation.addObject("block", 650, 200);
    expect(record).not.toBeNull();
    if (!record) throw new Error("Expected a test shape.");

    simulation.resize(320, 260);

    expect(record.body.position.x).toBeLessThan(320);
    expect(record.body.position.y).toBeLessThan(260);
  });

  it("keeps a grabbed point under the pointer for a rotated shape", () => {
    const simulation = new SandboxSimulation(500, 400);
    simulation.setGravity(0);
    const record = simulation.addObject("block", 250, 200);
    if (!record) throw new Error("Expected a test shape.");
    Matter.Body.setAngle(record.body, Math.PI / 2);
    const start = { ...record.body.position };

    // Grab the rotated block away from its centre and hold the pointer still.
    simulation.beginDrag(record.body, start.x + 20, start.y + 10);
    for (let frame = 0; frame < 60; frame += 1) {
      simulation.advance(1000 / 60);
    }

    const drift = Matter.Vector.magnitude(
      Matter.Vector.sub(record.body.position, start),
    );
    expect(drift).toBeLessThan(1);
  });

  it("recovers a body whose state became non-finite", () => {
    const simulation = new SandboxSimulation(500, 400);
    simulation.setGravity(0);
    const record = simulation.addObject("block", 250, 200);
    const partner = simulation.addObject("ball", 350, 200);
    if (!record || !partner) throw new Error("Expected test shapes.");
    simulation.addSpring(record.body, partner.body);

    record.body.position.x = Number.NaN;
    record.body.velocity.y = Number.POSITIVE_INFINITY;
    for (let frame = 0; frame < 120; frame += 1) {
      simulation.advance(1000 / 60);
    }

    for (const { body } of simulation.bodies) {
      expect(Number.isFinite(body.position.x)).toBe(true);
      expect(Number.isFinite(body.position.y)).toBe(true);
      expect(Number.isFinite(body.angle)).toBe(true);
      for (const vertex of body.vertices) {
        expect(Number.isFinite(vertex.x)).toBe(true);
        expect(Number.isFinite(vertex.y)).toBe(true);
      }
    }
    // The recovered block keeps its original size.
    const width = record.body.bounds.max.x - record.body.bounds.min.x;
    expect(width).toBeCloseTo(58, 0);
  });

  it("enforces the object limit", () => {
    const simulation = new SandboxSimulation(800, 600);
    for (let index = 0; index < simulation.objectLimit; index += 1) {
      expect(simulation.addObject("ball", 100 + index, 100)).not.toBeNull();
    }
    expect(simulation.addObject("block", 300, 100)).toBeNull();
    expect(simulation.bodies).toHaveLength(simulation.objectLimit);
  });

  it("does not advance while paused and resumes without a time jump", () => {
    const simulation = new SandboxSimulation(500, 400);
    const record = simulation.addObject("ball", 250, 80);
    if (!record) throw new Error("Expected a test shape.");

    simulation.setPaused(true);
    simulation.advance(100);
    expect(record.body.position.y).toBe(80);

    simulation.setPaused(false);
    simulation.advance(1000 / 60);
    // One fixed step only: no catch-up for the time spent paused.
    expect(record.body.position.y).toBeLessThan(82);
    expect(record.body.position.y).toBeGreaterThan(80);
  });

  it("caps frame time so a suspended tab does not trigger a long catch-up", () => {
    const simulation = new SandboxSimulation(500, 400);
    const record = simulation.addObject("ball", 250, 40);
    if (!record) throw new Error("Expected a test shape.");
    const reference = new SandboxSimulation(500, 400);
    const expected = reference.addObject("ball", 250, 40);
    if (!expected) throw new Error("Expected a test shape.");

    simulation.advance(60_000);
    for (let step = 0; step < 6; step += 1) reference.advance(1000 / 60);

    // A 100 ms cap is at most six fixed steps (five or six depending on float
    // rounding), never the thousands a 60 s gap would imply.
    expect(record.body.position.y).toBeGreaterThan(40);
    expect(record.body.position.y).toBeLessThanOrEqual(expected.body.position.y);
  });

  it("nudges shapes, clears their velocity and keeps them inside the stage", () => {
    const simulation = new SandboxSimulation(500, 400);
    const record = simulation.addObject("ball", 100, 100);
    if (!record) throw new Error("Expected a test shape.");
    Matter.Body.setVelocity(record.body, { x: 5, y: 5 });

    expect(simulation.nudge(record.body, 10, 0)).toBe(true);
    expect(record.body.position.x).toBeCloseTo(110);
    expect(record.body.velocity.x).toBe(0);

    expect(simulation.nudge(record.body, -10_000, 0)).toBe(true);
    expect(record.body.position.x).toBeGreaterThan(0);
    expect(simulation.nudge(record.body, Number.NaN, 0)).toBe(false);
    expect(simulation.nudge(Matter.Bodies.circle(0, 0, 5), 1, 1)).toBe(false);
  });
});

