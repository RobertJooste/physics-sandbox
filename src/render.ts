import type { PhysicsBody, SandboxSimulation } from "./physics";

type Point = { x: number; y: number };

function drawSpring(
  context: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  emphasized: boolean,
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return;

  const normalX = -dy / length;
  const normalY = dx / length;
  const coilCount = Math.max(3, Math.floor(length / 11));
  const amplitude = Math.min(7, length * 0.075);

  context.save();
  context.lineWidth = emphasized ? 3 : 2.5;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = emphasized ? "#d46e42" : "#597e75";
  context.shadowColor = "rgba(35, 57, 48, 0.12)";
  context.shadowBlur = 4;
  context.beginPath();
  context.moveTo(from.x, from.y);
  for (let index = 1; index < coilCount; index += 1) {
    const progress = index / coilCount;
    const direction = index % 2 === 0 ? 1 : -1;
    context.lineTo(
      from.x + dx * progress + normalX * amplitude * direction,
      from.y + dy * progress + normalY * amplitude * direction,
    );
  }
  context.lineTo(to.x, to.y);
  context.stroke();
  context.restore();
}

function traceBody(
  context: CanvasRenderingContext2D,
  body: PhysicsBody,
): void {
  const [first, ...rest] = body.vertices;
  if (!first) return;

  context.beginPath();
  context.moveTo(first.x, first.y);
  for (const vertex of rest) {
    context.lineTo(vertex.x, vertex.y);
  }
  context.closePath();
}

export function drawSandbox(
  context: CanvasRenderingContext2D,
  simulation: SandboxSimulation,
  width: number,
  height: number,
  selectedBody?: PhysicsBody,
  hoveredBody?: PhysicsBody,
  springStart?: PhysicsBody,
  pointerPreview?: Point,
): void {
  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#fbfaf6");
  background.addColorStop(1, "#f2f0e8");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  // One path for the whole dot grid: hundreds of separate fills per frame add up.
  context.fillStyle = "rgba(104, 127, 112, 0.13)";
  context.beginPath();
  for (let x = 20; x < width; x += 32) {
    for (let y = 20; y < height - 20; y += 32) {
      context.moveTo(x + 1, y);
      context.arc(x, y, 1, 0, Math.PI * 2);
    }
  }
  context.fill();

  const floorY = simulation.floorY;
  context.fillStyle = "#e7e5d9";
  context.fillRect(0, floorY, width, height - floorY);
  context.strokeStyle = "#9ca996";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, floorY);
  context.lineTo(width, floorY);
  context.stroke();
  context.strokeStyle = "rgba(117, 129, 111, 0.24)";
  context.lineWidth = 1;
  context.beginPath();
  for (let x = 10; x < width; x += 24) {
    context.moveTo(x, floorY + 1);
    context.lineTo(x - 5, height);
  }
  context.stroke();

  for (const spring of simulation.springConnections) {
    // Springs attach at body centres (no anchor offsets).
    drawSpring(
      context,
      spring.bodyA.position,
      spring.bodyB.position,
      spring.bodyA === selectedBody || spring.bodyB === selectedBody,
    );
  }

  if (springStart && pointerPreview) {
    drawSpring(
      context,
      springStart.position,
      pointerPreview,
      true,
    );
  }

  for (const record of simulation.bodies) {
    traceBody(context, record.body);
    context.fillStyle = record.color;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = "#34433b";
    context.stroke();

    if (record.kind === "ball") {
      context.beginPath();
      context.fillStyle = "rgba(255, 255, 255, 0.34)";
      context.arc(
        record.body.position.x - 7,
        record.body.position.y - 8,
        5,
        0,
        Math.PI * 2,
      );
      context.fill();
    }

    if (record.body === selectedBody || record.body === hoveredBody) {
      traceBody(context, record.body);
      context.lineWidth = record.body === selectedBody ? 3 : 2;
      context.strokeStyle =
        record.body === selectedBody ? "#315f9c" : "#ffffff";
      context.setLineDash(record.body === selectedBody ? [] : [5, 4]);
      context.stroke();
      context.setLineDash([]);
    }
  }
}
