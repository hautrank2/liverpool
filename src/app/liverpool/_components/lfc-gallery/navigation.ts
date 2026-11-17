import {
  ANFIELD_AISLE_HALF_WIDTH,
  ANFIELD_GATE,
  ANFIELD_LOWER_DOOR,
  ANFIELD_ROW_WALK_HALF_DEPTH,
  ANFIELD_STAND_ROW,
  anfieldAisleLength,
  anfieldRowLimits,
  anfieldStandAt,
  anfieldStandPoint,
  anfieldWalkableRows,
  CORRIDOR,
  DOORS,
  isBelowGallery,
  LOWER,
  LOWER_DOORS,
  LOWER_PITCH_DOOR,
  PITCH_GATE,
  PITCH_TUNNEL_GATE,
  roomAt,
  ROOMS,
  STAIR_DOOR,
  TUNNEL_TURN,
  VIP_DOOR,
  WALKER_RADIUS,
} from "./layout";
import type { Box, Obstacle, RoomId, Vec2 } from "./type";

// The rooms plus a short strip through each doorway.
const inset = (box: Box, margin: number): Box => ({
  minX: box.minX + margin, maxX: box.maxX - margin, minZ: box.minZ + margin, maxZ: box.maxZ - margin,
});

const floorFor = (margin: number): Box[] => [
  ...Object.values(ROOMS).map((box) => inset(box, margin)),
  ...Object.values(DOORS).map((door) => ({
    minX: door.x - door.halfWidth + margin,
    maxX: door.x + door.halfWidth - margin,
    minZ: CORRIDOR.minZ - margin - 0.1,
    maxZ: CORRIDOR.minZ + margin + 0.1,
  })),
  ...[VIP_DOOR, STAIR_DOOR, TUNNEL_TURN, PITCH_TUNNEL_GATE, ANFIELD_LOWER_DOOR, ANFIELD_GATE,
    ...Object.values(LOWER_DOORS)].map((door) => ({
    minX: door.x - door.halfWidth + margin,
    maxX: door.x + door.halfWidth - margin,
    minZ: door.z - margin - 0.1,
    maxZ: door.z + margin + 0.1,
  })),
  {
    minX: ROOMS.stairs.minX + margin,
    maxX: ROOMS.stairs.maxX - margin,
    minZ: LOWER.minZ - margin - 0.1,
    maxZ: LOWER.minZ + margin + 0.1,
  },
  ...[PITCH_GATE, LOWER_PITCH_DOOR].map((door) => ({
    minX: door.x - margin - 0.1,
    maxX: door.x + margin + 0.1,
    minZ: door.z - door.halfWidth + margin,
    maxZ: door.z + door.halfWidth - margin,
  })),
];

const standFloors = (margin: number, jumping = false): Box[] => anfieldWalkableRows.flatMap(({ stand, rows }) => {
  const strip = (left: number, right: number, front: number, rear: number): Box => {
    const a = anfieldStandPoint(stand, left, front);
    const b = anfieldStandPoint(stand, right, rear);
    return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
  };
  const halfWidth = ANFIELD_AISLE_HALF_WIDTH - margin;
  const [left, right] = anfieldRowLimits(stand);
  return [
    strip(-halfWidth, halfWidth, -1 + margin, anfieldAisleLength(stand) - margin),
    ...(jumping ? [strip(left + margin, right - margin, -1 + margin,
      (rows.at(-1)?.depth ?? 0) + ANFIELD_STAND_ROW.depth / 2 - 0.1)]
      : rows.map(({ walkDepth }) => strip(left + margin, right - margin,
        walkDepth - ANFIELD_ROW_WALK_HALF_DEPTH, walkDepth + ANFIELD_ROW_WALK_HALF_DEPTH))),
  ];
});

const southDoor = (x: number): [Vec2, Vec2] => [
  { x, z: CORRIDOR.minZ - 0.9 }, { x, z: CORRIDOR.minZ + 1 },
];

type Passage = { parent: RoomId; points: [Vec2, Vec2] };

const eastDoor = ({ x, z }: Vec2): [Vec2, Vec2] =>
  [{ x: x + 0.9, z }, { x: x - 0.9, z }];

const northDoor = ({ x, z }: Vec2): [Vec2, Vec2] =>
  [{ x, z: z + 0.8 }, { x, z: z - 0.8 }];

const PASSAGES: Record<Exclude<RoomId, "corridor">, Passage> = {
  gallery: { parent: "corridor", points: southDoor(DOORS.gallery.x) },
  dressing: { parent: "corridor", points: southDoor(DOORS.dressing.x) },
  vip: { parent: "corridor", points: [
    { x: VIP_DOOR.x, z: VIP_DOOR.z + 0.9 },
    { x: VIP_DOOR.x, z: VIP_DOOR.z - 1 },
  ] },
  pitch: { parent: "corridor", points: eastDoor(PITCH_GATE) },
  stairs: { parent: "corridor", points: [
    { x: STAIR_DOOR.x, z: STAIR_DOOR.z + 0.75 },
    { x: STAIR_DOOR.x, z: STAIR_DOOR.z - 0.9 },
  ] },
  lower: { parent: "stairs", points: [
    { x: STAIR_DOOR.x, z: LOWER.minZ + 0.75 },
    { x: STAIR_DOOR.x, z: LOWER.minZ - 0.65 },
  ] },
  pitchTunnel: { parent: "lower", points: eastDoor(LOWER_PITCH_DOOR) },
  pitchLanding: { parent: "pitchTunnel", points: [
    { x: TUNNEL_TURN.x, z: TUNNEL_TURN.z - 0.75 },
    { x: TUNNEL_TURN.x, z: TUNNEL_TURN.z + 0.75 },
  ] },
  dining: { parent: "lower", points: northDoor(LOWER_DOORS.dining) },
  gym: { parent: "lower", points: northDoor(LOWER_DOORS.gym) },
  recovery: { parent: "lower", points: northDoor(LOWER_DOORS.recovery) },
  anfieldTunnel: { parent: "lower", points: northDoor(ANFIELD_LOWER_DOOR) },
  anfield: { parent: "anfieldTunnel", points: northDoor(ANFIELD_GATE) },
};

const PITCH_VIA_TUNNEL: Passage = {
  parent: "pitchLanding",
  points: [
    { x: PITCH_TUNNEL_GATE.x, z: PITCH_TUNNEL_GATE.z - 0.75 },
    { x: PITCH_TUNNEL_GATE.x, z: PITCH_TUNNEL_GATE.z + 0.75 },
  ],
};

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const shortestTurn = (delta: number) =>
  Math.atan2(Math.sin(delta), Math.cos(delta));

export const lerpAngle = (from: number, to: number, t: number) =>
  from + shortestTurn(to - from) * t;

/** Yaw whose forward vector (-sin, -cos) points from `from` to `to`. */
export const yawToward = (from: Vec2, to: Vec2) =>
  Math.atan2(from.x - to.x, from.z - to.z);

const toWalkable = (floor: Box[], x: number, z: number): Vec2 => {
  if (floor.some((box) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ)) {
    return { x, z };
  }
  let best = { x, z };
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const box of floor) {
    const candidate = { x: clamp(x, box.minX, box.maxX), z: clamp(z, box.minZ, box.maxZ) };
    const distance = Math.hypot(candidate.x - x, candidate.z - z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  }
  return best;
};

const resolveFootprint = (floor: Box[], radius: number, x: number, z: number, obstacles: Obstacle[]): Vec2 => {
  let { x: nextX, z: nextZ } = toWalkable(floor, x, z);

  for (const obstacle of obstacles) {
    if (obstacle.kind === "circle") {
      const dx = nextX - obstacle.x;
      const dz = nextZ - obstacle.z;
      const distance = Math.hypot(dx, dz);
      const minimum = obstacle.r + radius;
      if (distance >= minimum) continue;
      if (distance < 1e-4) {
        nextZ = obstacle.z + minimum;
      } else {
        nextX = obstacle.x + (dx / distance) * minimum;
        nextZ = obstacle.z + (dz / distance) * minimum;
      }
      continue;
    }

    const minX = obstacle.minX - radius;
    const maxX = obstacle.maxX + radius;
    const minZ = obstacle.minZ - radius;
    const maxZ = obstacle.maxZ + radius;
    if (nextX <= minX || nextX >= maxX || nextZ <= minZ || nextZ >= maxZ) continue;

    // Push out along whichever side is closest.
    const [exit] = [
      { axis: "x", value: minX, depth: nextX - minX },
      { axis: "x", value: maxX, depth: maxX - nextX },
      { axis: "z", value: minZ, depth: nextZ - minZ },
      { axis: "z", value: maxZ, depth: maxZ - nextZ },
    ].sort((a, b) => a.depth - b.depth);
    if (exit.axis === "x") nextX = exit.value;
    else nextZ = exit.value;
  }

  return toWalkable(floor, nextX, nextZ);
};

/** Keeps a body of the given radius inside the rooms and out of obstacles. */
export const createFloorCollision = (radius: number, margin = 0.05, options?: { area?: Box; stands?: boolean; jumping?: boolean }) => {
  const padding = radius + margin;
  const floor = options?.area ? [inset(options.area, padding)] : floorFor(padding);
  if (options?.stands) floor.push(...standFloors(padding, options.jumping));
  return (x: number, z: number, obstacles: Obstacle[]) => resolveFootprint(floor, radius, x, z, obstacles);
};

export const resolve = createFloorCollision(WALKER_RADIUS, 0.05, { stands: true });
export const resolveStandMovement = createFloorCollision(WALKER_RADIUS, 0.05, { stands: true, jumping: true });

/** Slide along a wall using only the movement the visitor requested. */
export const walkFrom = (
  from: Vec2, dx: number, dz: number, obstacles: Obstacle[],
  collision = resolve, canOccupy: (point: Vec2) => boolean = () => true,
): Vec2 => {
  const penetration = ({ x, z }: Vec2) => {
    if (!canOccupy({ x, z })) return Number.POSITIVE_INFINITY;
    const corrected = collision(x, z, obstacles);
    return Math.hypot(corrected.x - x, corrected.z - z);
  };
  const target = { x: from.x + dx, z: from.z + dz };
  const targetDepth = penetration(target);
  if (targetDepth < 1e-6) return target;
  const current = penetration(from);
  if (targetDepth < current - 1e-6) return target;
  const canStep = (point: Vec2) => {
    const depth = penetration(point);
    // A moving fan can overlap the visitor, who still needs to be able to step out.
    return depth < 1e-6 || depth < current - 1e-6;
  };

  const across = { x: target.x, z: from.z };
  const along = { x: from.x, z: target.z };
  const alternatives = Math.abs(dx) > Math.abs(dz) ? [across, along] : [along, across];
  return alternatives.find(canStep) ?? from;
};

/** Door waypoints so a route between rooms never cuts through a wall. */
const waypoints = (from: RoomId, to: RoomId): Vec2[] => {
  const atLowerLevel = (room: RoomId) => room !== "stairs" && (isBelowGallery(room) || room === "anfield");
  const useTunnel = atLowerLevel(from) || atLowerLevel(to);
  const path = (room: RoomId) => {
    const passages: Passage[] = [];
    while (room !== "corridor") {
      const passage = room === "pitch" && useTunnel ? PITCH_VIA_TUNNEL : PASSAGES[room];
      passages.push(passage);
      room = passage.parent;
    }
    return passages;
  };
  const leaving = path(from);
  const arriving = path(to);
  while (leaving.length && leaving.at(-1) === arriving.at(-1)) {
    leaving.pop();
    arriving.pop();
  }
  return [
    ...leaving.flatMap(({ points }) => points),
    ...arriving.reverse().flatMap(({ points: [inside, outside] }) => [outside, inside]),
  ];
};

export type Route = { points: Vec2[]; lengths: number[]; total: number };

export const crossesObstacle = (from: Vec2, to: Vec2, obstacle: Obstacle, radius = WALKER_RADIUS) => {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (obstacle.kind === "circle") {
    const squaredLength = dx * dx + dz * dz;
    if (!squaredLength) return false;
    const t = clamp(((obstacle.x - from.x) * dx + (obstacle.z - from.z) * dz) / squaredLength, 0, 1);
    const distance = Math.hypot(from.x + dx * t - obstacle.x, from.z + dz * t - obstacle.z);
    return distance < obstacle.r + radius - 1e-6;
  }

  // A segment enters a box only if it overlaps both axis intervals at once.
  const interval = (start: number, delta: number, min: number, max: number) => {
    const low = min - radius + 1e-6;
    const high = max + radius - 1e-6;
    if (!delta) return start > low && start < high
      ? [-Infinity, Infinity]
      : [Infinity, -Infinity];
    const a = (low - start) / delta;
    const b = (high - start) / delta;
    return [Math.min(a, b), Math.max(a, b)];
  };
  const [enterX, exitX] = interval(from.x, dx, obstacle.minX, obstacle.maxX);
  const [enterZ, exitZ] = interval(from.z, dz, obstacle.minZ, obstacle.maxZ);
  return Math.max(0, enterX, enterZ) < Math.min(1, exitX, exitZ);
};

const detour = (from: Vec2, to: Vec2, obstacles: Obstacle[]): Vec2[] | null => {
  const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
  const clear = (point: Vec2) => distance(point, resolve(point.x, point.z, obstacles)) < 1e-6;
  const connects = (a: Vec2, b: Vec2) => {
    if (obstacles.some((obstacle) => crossesObstacle(a, b, obstacle))) return false;
    const steps = Math.ceil(distance(a, b) / 0.12);
    for (let step = 1; step < steps; step += 1) {
      const t = step / steps;
      const point = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      if (distance(point, resolve(point.x, point.z, [])) > 1e-6) return false;
    }
    return true;
  };
  if (connects(from, to)) return [to];

  // The corners of expanded footprints provide turning points around the cases.
  const gap = WALKER_RADIUS + 0.06;
  const corners = obstacles.flatMap((obstacle) => {
    const box = obstacle.kind === "box" ? obstacle : {
      minX: obstacle.x - obstacle.r, maxX: obstacle.x + obstacle.r,
      minZ: obstacle.z - obstacle.r, maxZ: obstacle.z + obstacle.r,
    };
    return [box.minX - gap, box.maxX + gap].flatMap((x) =>
      [box.minZ - gap, box.maxZ + gap].map((z) => ({ x, z })),
    );
  }).filter(clear);
  const nodes = [from, to, ...corners];
  const remaining = new Set(nodes.keys());
  const costs = nodes.map(() => Number.POSITIVE_INFINITY);
  const previous = nodes.map(() => -1);
  costs[0] = 0;

  while (remaining.size) {
    let current = -1;
    let lowest = Number.POSITIVE_INFINITY;
    for (const node of remaining) {
      const score = costs[node] + distance(nodes[node], to);
      if (score >= lowest) continue;
      lowest = score;
      current = node;
    }
    if (current < 0) return null;
    if (current === 1) {
      const path: Vec2[] = [];
      for (let node = 1; node > 0; node = previous[node]) path.push(nodes[node]);
      return path.reverse();
    }
    remaining.delete(current);
    for (const node of remaining) {
      const cost = costs[current] + distance(nodes[current], nodes[node]);
      if (cost >= costs[node] || !connects(nodes[current], nodes[node])) continue;
      costs[node] = cost;
      previous[node] = current;
    }
  }
  return null;
};

export const routeBetween = (from: Vec2, to: Vec2, obstacles: Obstacle[]): Route | null => {
  const leaving = anfieldStandAt(from);
  const arriving = anfieldStandAt(to);
  const changeStand = leaving?.stand !== arriving?.stand;
  const changeRow = changeStand || leaving?.row !== arriving?.row;
  const stops = [
    ...(changeRow && leaving?.row ? [anfieldStandPoint(leaving.stand, 0, leaving.row.walkDepth)] : []),
    ...(changeStand && leaving ? [anfieldStandPoint(leaving.stand, 0, -0.9)] : []),
    ...waypoints(roomAt(from.x, from.z), roomAt(to.x, to.z)),
    ...(changeStand && arriving ? [anfieldStandPoint(arriving.stand, 0, -0.9)] : []),
    ...(changeRow && arriving?.row ? [anfieldStandPoint(arriving.stand, 0, arriving.row.walkDepth)] : []),
    to,
  ];
  const points = [from];
  for (const stop of stops) {
    const path = detour(points[points.length - 1], stop, obstacles);
    if (!path) return null;
    points.push(...path);
  }
  const lengths = points.slice(1).map((point, index) =>
    Math.hypot(point.x - points[index].x, point.z - points[index].z),
  );
  return {
    points,
    lengths,
    total: Math.max(0.001, lengths.reduce((sum, length) => sum + length, 0)),
  };
};

export const pointAlong = (route: Route, distance: number): Vec2 => {
  let remaining = clamp(distance, 0, route.total);
  for (let index = 0; index < route.lengths.length; index += 1) {
    const length = route.lengths[index];
    const start = route.points[index];
    const end = route.points[index + 1];
    if (remaining <= length || index === route.lengths.length - 1) {
      const t = length > 0 ? remaining / length : 1;
      return {
        x: start.x + (end.x - start.x) * t,
        z: start.z + (end.z - start.z) * t,
      };
    }
    remaining -= length;
  }
  return route.points[route.points.length - 1];
};
