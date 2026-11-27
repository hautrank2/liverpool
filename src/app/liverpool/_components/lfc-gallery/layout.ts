import type {
  Box,
  LowerRoom,
  Pose,
  PlayerPosition,
  RoomId,
  Vec2,
  Vec3,
  ZoneId,
} from "./type";

// Liverpool FC's access guide gives the playing area as 110 × 75 yards.
export const ANFIELD_LENGTH = 110 * 0.9144;
export const ANFIELD_WIDTH = 75 * 0.9144;
export const ANFIELD_LEVEL = -11.5;
export const ANFIELD_CENTRE = { x: 16.6, z: 47 + ANFIELD_WIDTH / 2 };
const ANFIELD_NORTH_EDGE = ANFIELD_CENTRE.z - ANFIELD_WIDTH / 2 - 4;
const ANFIELD_TUNNEL_X = 4.5;
const ANFIELD_TUNNEL_HALF_WIDTH = 1.55;

// Every size is in metres so the rooms read at human scale. The gallery and
// the dressing room both open south onto one corridor along z = 9.
export const ROOMS: Record<RoomId, Box & { height: number }> = {
  gallery: { minX: -12, maxX: 12, minZ: -9, maxZ: 9, height: 5.2 },
  corridor: { minX: -8, maxX: 30, minZ: 9, maxZ: 12.6, height: 3.8 },
  dressing: { minX: 16, maxX: 28, minZ: -3, maxZ: 9, height: 3.6 },
  pitch: { minX: 30, maxX: 49, minZ: -2.2, maxZ: 23.8, height: 5.25 },
  vip: { minX: 10.6, maxX: 22.6, minZ: 12.6, maxZ: 25, height: 4.15 },
  stairs: { minX: 6.8, maxX: 9.8, minZ: 12.6, maxZ: 20.4, height: 3.25 },
  lower: { minX: -15, maxX: 10.2, minZ: 20.4, maxZ: 28.5, height: 3.1 },
  pitchTunnel: { minX: 10.2, maxX: 33.35, minZ: 25.55, maxZ: 28.35, height: 3.1 },
  pitchLanding: { minX: 30.55, maxX: 33.35, minZ: 23.8, maxZ: 25.55, height: 3.1 },
  dining: { minX: -15, maxX: -5, minZ: 28.5, maxZ: 37.1, height: 3.1 },
  gym: { minX: -5, maxX: ANFIELD_TUNNEL_X - ANFIELD_TUNNEL_HALF_WIDTH, minZ: 28.5, maxZ: 37.1, height: 3.1 },
  recovery: { minX: ANFIELD_TUNNEL_X + ANFIELD_TUNNEL_HALF_WIDTH, maxX: 10.2, minZ: 28.5, maxZ: 37.1, height: 3.1 },
  anfieldTunnel: {
    minX: ANFIELD_TUNNEL_X - ANFIELD_TUNNEL_HALF_WIDTH,
    maxX: ANFIELD_TUNNEL_X + ANFIELD_TUNNEL_HALF_WIDTH,
    minZ: 28.5,
    maxZ: ANFIELD_NORTH_EDGE,
    height: 2.85,
  },
  anfield: {
    minX: ANFIELD_CENTRE.x - ANFIELD_LENGTH / 2 - 6,
    maxX: ANFIELD_CENTRE.x + ANFIELD_LENGTH / 2 + 6,
    minZ: ANFIELD_NORTH_EDGE,
    maxZ: ANFIELD_CENTRE.z + ANFIELD_WIDTH / 2 + 5,
    height: 20,
  },
};

export const GALLERY = ROOMS.gallery;

export const CORRIDOR = ROOMS.corridor;

export const DRESSING = ROOMS.dressing;
export const PITCH = ROOMS.pitch;
export const VIP = ROOMS.vip;
export const STAIRS = ROOMS.stairs;
export const LOWER = ROOMS.lower;
export const LOWER_ELEVATION = -3.4;
export const STAIR_FLIGHT = { top: STAIRS.minZ + 1.05, bottom: STAIRS.maxZ - 1, steps: 19 };
export const PITCH_TUNNEL = ROOMS.pitchTunnel;
export const PITCH_LANDING = ROOMS.pitchLanding;
export const PITCH_RAMP = { start: 19, end: 29.65 };
export const ANFIELD_TUNNEL = ROOMS.anfieldTunnel;
export const ANFIELD_STAIR_FLIGHT = { top: ANFIELD_TUNNEL.minZ + 1.05, bottom: ANFIELD_TUNNEL.maxZ - 1.1, steps: 45 };

export const ANFIELD_GOAL_FRAME = { halfWidth: 3.66, height: 2.44, depth: 1.65, post: 0.12 };
export const ANFIELD_GOALS = [
  { x: ANFIELD_CENTRE.x - ANFIELD_LENGTH / 2, direction: -1 },
  { x: ANFIELD_CENTRE.x + ANFIELD_LENGTH / 2, direction: 1 },
] as const;

export const ANFIELD_AISLE_HALF_WIDTH = 1.65;
export const ANFIELD_STAND_ROW = { start: 0.7, depth: 0.83, rise: 0.48, tierGap: 0.62 };
export const ANFIELD_SEAT = { width: 0.54, depth: 0.35, height: 0.46, offset: 0.19, spacing: 0.79, backHeight: 0.84 };
export const ANFIELD_STANDS = [
  { name: "Dalglish Stand", axis: "z", edge: ROOMS.anfield.maxZ, centre: ANFIELD_CENTRE.x, direction: 1, yaw: 0, width: 111, tiers: [12, 10] },
  { name: "The Kop", axis: "x", edge: ROOMS.anfield.maxX, centre: ANFIELD_CENTRE.z, direction: 1, yaw: Math.PI / 2, width: 75, tiers: [20] },
  { name: "Anfield Road", axis: "x", edge: ROOMS.anfield.minX, centre: ANFIELD_CENTRE.z, direction: -1, yaw: -Math.PI / 2, width: 75, tiers: [11, 11] },
  { name: "Main Stand", axis: "z", edge: ROOMS.anfield.minZ, centre: ANFIELD_CENTRE.x, direction: -1, yaw: Math.PI, width: 110, tiers: [6, 5, 5] },
] as const;
export type AnfieldStand = (typeof ANFIELD_STANDS)[number];

export const ANFIELD_ROW_WALK_OFFSET = 0.23;
export const ANFIELD_ROW_WALK_HALF_DEPTH = 0.18;

export const anfieldAisleLength = (stand: AnfieldStand) => {
  const length = stand.tiers.reduce<number>((depth, rows) => depth + rows * ANFIELD_STAND_ROW.depth + ANFIELD_STAND_ROW.tierGap, 0);
  return stand.name === "Main Stand" ? Math.min(length, stand.edge - PITCH_TUNNEL.maxZ - 1) : length;
};

export const anfieldAisleRise = (depth: number) =>
  Math.max(0, depth) * ANFIELD_STAND_ROW.rise / ANFIELD_STAND_ROW.depth;

export const anfieldStandPoint = (stand: AnfieldStand, across: number, depth: number): Vec2 => {
  const along = stand.edge + depth * stand.direction;
  const side = stand.centre + across * stand.direction;
  return stand.axis === "x" ? { x: along, z: stand.centre - across * stand.direction } : { x: side, z: along };
};

export const anfieldStandRows = (stand: AnfieldStand) => {
  let depth = ANFIELD_STAND_ROW.start;
  let number = 0;
  return stand.tiers.map((count) => {
    const rows = Array.from({ length: count }, () => {
      const walkDepth = depth - ANFIELD_ROW_WALK_OFFSET;
      const row = { number: ++number, depth, walkDepth, height: anfieldAisleRise(walkDepth) };
      depth += ANFIELD_STAND_ROW.depth;
      return row;
    });
    depth += ANFIELD_STAND_ROW.tierGap;
    return rows;
  });
};

export type AnfieldRow = ReturnType<typeof anfieldStandRows>[number][number];

export const anfieldCanopy = (stand: AnfieldStand) => {
  const row = anfieldStandRows(stand).at(-1)!.at(-1)!;
  return {
    height: row.height + ANFIELD_STAND_ROW.rise + 0.45 + (stand.name === "Main Stand" ? 8.1 : 2.1),
    depth: row.depth + ANFIELD_STAND_ROW.depth + ANFIELD_STAND_ROW.tierGap,
  };
};

const standRoofs = ANFIELD_STANDS.map((stand) => ({ stand, ...anfieldCanopy(stand) }));

export const anfieldRowLimits = (stand: AnfieldStand): [number, number] =>
  // The Main Stand's other section sits above the player tunnel and indoor rooms.
  [-stand.width / 2, stand.name === "Main Stand" ? stand.centre - LOWER.maxX - 0.6 : stand.width / 2];

export const anfieldWalkableRows = ANFIELD_STANDS.map((stand) => ({
  stand,
  rows: anfieldStandRows(stand).flat().filter((row) => row.depth + ANFIELD_STAND_ROW.depth / 2 <= anfieldAisleLength(stand)),
}));

export const anfieldStandAt = (point: Vec2, includeTransitions = false) => {
  for (const { stand, rows } of anfieldWalkableRows) {
    const depth = (point[stand.axis] - stand.edge) * stand.direction;
    if (depth < (includeTransitions ? -0.325 : 0) || depth > anfieldAisleLength(stand)) continue;
    const across = stand.axis === "x" ? (stand.centre - point.z) * stand.direction
      : (point.x - stand.centre) * stand.direction;
    if (Math.abs(across) <= ANFIELD_AISLE_HALF_WIDTH) return { stand, across, depth, row: null };
    const [left, right] = anfieldRowLimits(stand);
    if (across < left || across > right) continue;
    const row = rows.find(({ depth: centre }) => Math.abs(depth - centre) <= ANFIELD_STAND_ROW.depth / 2);
    if (row) return { stand, across, depth, row };
    const last = rows.at(-1);
    if (includeTransitions && last && depth <= last.depth + ANFIELD_STAND_ROW.depth / 2) {
      const nearest = rows.reduce((best, row) => Math.abs(row.depth - depth) < Math.abs(best.depth - depth) ? row : best);
      return { stand, across, depth, row: nearest };
    }
  }
  return null;
};

/** Openings in the shared wall at z = 9, keyed by the room they lead into. */
export const DOORS: Record<"gallery" | "dressing", { x: number; halfWidth: number; height: number }> = {
  gallery: { x: 0, halfWidth: 1.4, height: 3.1 },
  dressing: { x: 22, halfWidth: 1.4, height: 2.8 },
};

/** Daylight opening at the corridor's west end; seen, never walked through. */
export const EXIT = { z: 10.8, halfWidth: 1.1, height: 2.7 } as const;

export const HARBOUR_EXIT: Pose = { x: CORRIDOR.minX + 0.4, z: EXIT.z, yaw: Math.PI / 2 };
// Leave room for the 3.4 m chase camera behind visitors arriving from the port.
export const HARBOUR_ENTRY: Pose = { x: CORRIDOR.minX + 4.8, z: EXIT.z, yaw: -Math.PI / 2 };

export const PITCH_GATE = { x: CORRIDOR.maxX, z: 10.8, halfWidth: 1.32, height: 2.75 } as const;
export const LOWER_PITCH_DOOR = { x: LOWER.maxX, z: 26.95, halfWidth: 1.25, height: 2.55 } as const;
export const TUNNEL_TURN = { x: 31.95, z: PITCH_TUNNEL.minZ, halfWidth: 1.25, height: 2.55 } as const;
export const PITCH_TUNNEL_GATE = { ...TUNNEL_TURN, z: PITCH.maxZ } as const;
export const VIP_DOOR = { x: 16.6, z: CORRIDOR.maxZ, halfWidth: 1.22, height: 2.64 } as const;
export const STAIR_DOOR = { x: 8.3, z: CORRIDOR.maxZ, halfWidth: 1.24, height: 2.64 } as const;
export const LOWER_STAIR_DOOR = { ...STAIR_DOOR, z: STAIRS.maxZ, halfWidth: (STAIRS.maxX - STAIRS.minX) / 2, height: 2.62 } as const;
export const ANFIELD_LOWER_DOOR = { x: ANFIELD_TUNNEL_X, z: LOWER.maxZ, halfWidth: 1.25, height: 2.55 } as const;
export const ANFIELD_GATE = { x: ANFIELD_TUNNEL_X, z: ANFIELD_TUNNEL.maxZ, halfWidth: ANFIELD_TUNNEL_HALF_WIDTH, height: ANFIELD_TUNNEL.height } as const;
export const LOWER_DOORS: Record<LowerRoom, { x: number; z: number; halfWidth: number; height: number; label: string }> = {
  dining: { x: -10, z: LOWER.maxZ, halfWidth: 1.1, height: 2.35, label: "PHÒNG ĂN" },
  gym: { x: -0.25, z: LOWER.maxZ, halfWidth: 1.1, height: 2.35, label: "PHÒNG GYM" },
  recovery: { x: 7.35, z: LOWER.maxZ, halfWidth: 0.9, height: 2.35, label: "HỒI PHỤC" },
};
export const VIP_WINDOW = { x: VIP_DOOR.x, halfWidth: 5.35, sill: 0.18, height: 3.48 } as const;

export const FIELD_CENTRE = { x: 39.65, z: PITCH_GATE.z };
export const FIELD = {
  minX: FIELD_CENTRE.x - 6,
  maxX: FIELD_CENTRE.x + 6,
  minZ: FIELD_CENTRE.z - 9.2,
  maxZ: FIELD_CENTRE.z + 9.2,
};
export const PITCH_GOALS = [
  { z: FIELD.minZ, direction: -1 },
  { z: FIELD.maxZ, direction: 1 },
] as const;
export const GOAL_FRAME = { halfWidth: 1.75, height: 1.65, depth: 1.25, post: 0.085 };

export const PITCH_ENTRY: Pose = { x: PITCH.minX + 3.95, z: PITCH_GATE.z, yaw: -Math.PI / 2 };
export const PITCH_CORRIDOR: Pose = { x: CORRIDOR.maxX - 1.6, z: PITCH_GATE.z, yaw: Math.PI / 2 };
export const VIP_ENTRY: Pose = { x: VIP_DOOR.x, z: 21.2, yaw: Math.PI };
export const VIP_CORRIDOR: Pose = { x: VIP_DOOR.x, z: CORRIDOR.maxZ - 1.55, yaw: Math.PI };
export const LOWER_ENTRY: Pose = { x: 4.8, z: LOWER.minZ + 1.3, yaw: Math.PI };
export const STAIR_CORRIDOR: Pose = { x: STAIR_DOOR.x, z: CORRIDOR.maxZ - 1.55, yaw: Math.PI };
export const ANFIELD_ENTRY: Pose = { x: ANFIELD_GATE.x, z: ANFIELD_GATE.z + 7, yaw: Math.PI };

export const ZONE_ROOM: Record<ZoneId, RoomId> = {
  entrance: "gallery",
  trophies: "gallery",
  timeline: "gallery",
  legends: "gallery",
  memorial: "gallery",
  corridor: "corridor",
  dressing: "dressing",
};

export const EYE_HEIGHT = 1.92;

export const WALKER_RADIUS = 0.35;

export const START_POSE: Pose = { x: 0, z: 5.6, yaw: 0 };

const ARC = { x: 0, z: -1.7, radius: 4.6 } as const;

export const PEDESTAL = { size: 0.8, height: 1.05, caseHeight: 0.95 } as const;

export const CENTER_PEDESTAL = {
  size: 1.1,
  height: 1.1,
  caseHeight: 1.02,
} as const;

export const ANFIELD_TABLE = {
  x: -4.6,
  z: 4.2,
  width: 2.3,
  depth: 1.6,
  height: 0.82,
} as const;

export const FLAME_STAND = { x: -6.5, z: 8.0, radius: 0.32 } as const;

export const WALL_PANEL = { width: 1.3, height: 1.82, y: 1.9 } as const;

export const LOCKER = { width: 0.78, depth: 0.5, height: 2.2, bench: 0.42 } as const;

export const TACTICS_BOARD = { x: 22, z: 1.6, width: 1.8, height: 1.2 } as const;

export const roomAt = (x: number, z: number): RoomId => {
  const inside = (box: Box) =>
    x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
  if (inside(GALLERY)) return "gallery";
  if (inside(DRESSING)) return "dressing";
  if (inside(VIP)) return "vip";
  if (inside(PITCH)) return "pitch";
  if (inside(STAIRS)) return "stairs";
  if (inside(LOWER)) return "lower";
  if (inside(PITCH_TUNNEL)) return "pitchTunnel";
  if (inside(PITCH_LANDING)) return "pitchLanding";
  if (inside(ROOMS.dining)) return "dining";
  if (inside(ROOMS.gym)) return "gym";
  if (inside(ROOMS.recovery)) return "recovery";
  if (inside(ANFIELD_TUNNEL)) return "anfieldTunnel";
  if (inside(ROOMS.anfield) || anfieldStandAt({ x, z }, true)) return "anfield";
  return "corridor";
};

export const isBelowGallery = (room: RoomId) =>
  room === "stairs" || room === "lower" || room === "dining" || room === "gym" || room === "recovery" ||
  room === "pitchTunnel" || room === "pitchLanding" || room === "anfieldTunnel";

export const seesAnfield = (room: RoomId) => room === "vip" || room === "anfield" || room === "anfieldTunnel";

const slopeProgress = (value: number, start: number, end: number) =>
  Math.max(0, Math.min(1, (value - start) / (end - start)));

export const floorElevation = (room: RoomId, { x, z }: Vec2) => {
  if (room === "stairs") {
    return LOWER_ELEVATION * slopeProgress(z, STAIR_FLIGHT.top, STAIR_FLIGHT.bottom);
  }
  if (room === "pitchTunnel") {
    return LOWER_ELEVATION * (1 - slopeProgress(x, PITCH_RAMP.start, PITCH_RAMP.end));
  }
  if (room === "anfieldTunnel") {
    return LOWER_ELEVATION + (ANFIELD_LEVEL - LOWER_ELEVATION) *
      slopeProgress(z, ANFIELD_STAIR_FLIGHT.top, ANFIELD_STAIR_FLIGHT.bottom);
  }
  if (room === "anfield") {
    const point = { x, z };
    const seating = anfieldStandAt(point, true);
    return ANFIELD_LEVEL + (seating?.row?.height ?? anfieldAisleRise(seating?.depth ?? 0));
  }
  if (room === "pitchLanding") return 0;
  return isBelowGallery(room) ? LOWER_ELEVATION : 0;
};

const ceilingHeaders = [
  { door: STAIR_DOOR, axis: "z", base: 0 },
  { door: LOWER_STAIR_DOOR, axis: "z", base: LOWER_ELEVATION },
  { door: ANFIELD_LOWER_DOOR, axis: "z", base: LOWER_ELEVATION },
  { door: ANFIELD_GATE, axis: "z", base: ANFIELD_LEVEL },
  { door: LOWER_PITCH_DOOR, axis: "x", base: LOWER_ELEVATION },
  { door: TUNNEL_TURN, axis: "z", base: 0 },
  { door: PITCH_TUNNEL_GATE, axis: "z", base: 0 },
] as const;

/** Ceiling undersides and stair doorway headers, in world coordinates. */
export const stairCeilingAt = (room: RoomId, point: Vec2) => {
  let ceiling = room === "stairs" ? STAIRS.height - 0.06
    : room === "pitch" || room === "anfield" ? Infinity
      : floorElevation(room, point) + ROOMS[room].height;
  if (room === "anfield") {
    for (const { stand, height, depth } of standRoofs) {
      const along = (point[stand.axis] - stand.edge) * stand.direction;
      const across = stand.axis === "x" ? point.z - stand.centre : point.x - stand.centre;
      if (along >= depth * 0.365 && along <= depth * 1.035 && Math.abs(across) <= (stand.width + 1) / 2) {
        ceiling = Math.min(ceiling, ANFIELD_LEVEL + height - 0.32);
      }
    }
  }
  for (const { door, axis, base } of ceilingHeaders) {
    const across = axis === "z" ? "x" : "z";
    const thickness = door === ANFIELD_GATE ? 0.4 : 0.11;
    if (Math.abs(point[axis] - door[axis]) <= WALKER_RADIUS + thickness &&
      Math.abs(point[across] - door[across]) <= door.halfWidth + WALKER_RADIUS) {
      ceiling = Math.min(ceiling, base + door.height);
    }
  }
  return ceiling;
};

type Spot = { anchor: Vec3; facing: Vec2 };

/** Pedestal on the trophy arc; 0° is the right end, 180° the left end. */
export const arcSpot = (degrees: number): Spot => {
  const angle = (degrees * Math.PI) / 180;
  const x = ARC.x + ARC.radius * Math.cos(angle);
  const z = ARC.z - ARC.radius * Math.sin(angle);

  return {
    anchor: { x, y: 1.42, z },
    facing: { x: (ARC.x - x) / ARC.radius, z: (ARC.z - z) / ARC.radius },
  };
};

export const centreTrophySpot = (x: number): Spot => ({
  anchor: { x, y: 1.55, z: ARC.z },
  facing: { x: 0, z: 1 },
});

export const corridorSpot = (wall: "north" | "south", x: number): Spot => ({
  anchor: {
    x,
    y: WALL_PANEL.y,
    z: wall === "north" ? CORRIDOR.minZ + 0.02 : CORRIDOR.maxZ - 0.02,
  },
  facing: { x: 0, z: wall === "north" ? 1 : -1 },
});

export const wallSpot = (side: "left" | "right", z: number): Spot => ({
  anchor: {
    x: side === "left" ? GALLERY.minX + 0.02 : GALLERY.maxX - 0.02,
    y: WALL_PANEL.y,
    z,
  },
  facing: { x: side === "left" ? 1 : -1, z: 0 },
});

type LockerWall = {
  /** First slot centre and the step to the next, on the floor plane. */
  start: Vec2;
  step: Vec2;
  facing: Vec2;
};

// Keepers and midfielders share the west wall, defenders the north wall,
// forwards the east wall; every wall is filled from the door side.
const LOCKER_WALLS: Record<PlayerPosition, LockerWall & { offset: number }> = {
  GK: {
    start: { x: DRESSING.minX, z: 7.7 },
    step: { x: 0, z: -0.82 },
    facing: { x: 1, z: 0 },
    offset: 0,
  },
  MF: {
    start: { x: DRESSING.minX, z: 7.7 },
    step: { x: 0, z: -0.82 },
    facing: { x: 1, z: 0 },
    offset: 5,
  },
  DF: {
    start: { x: 18.13, z: DRESSING.minZ },
    step: { x: 0.86, z: 0 },
    facing: { x: 0, z: 1 },
    offset: 0,
  },
  FW: {
    start: { x: DRESSING.maxX, z: 6.64 },
    step: { x: 0, z: -0.86 },
    facing: { x: -1, z: 0 },
    offset: 0,
  },
};

export const lockerSlot = (position: PlayerPosition, index: number): Spot => {
  const wall = LOCKER_WALLS[position];
  const slot = wall.offset + index;
  return {
    anchor: {
      x: wall.start.x + wall.step.x * slot,
      y: 1.35,
      z: wall.start.z + wall.step.z * slot,
    },
    facing: wall.facing,
  };
};

/** Centre of a run of lockers, used as the camera target for that group. */
export const lockerGroupSpot = (position: PlayerPosition, count: number): Spot => {
  const first = lockerSlot(position, 0);
  const last = lockerSlot(position, Math.max(0, count - 1));
  return {
    anchor: {
      x: (first.anchor.x + last.anchor.x) / 2,
      y: 1.35,
      z: (first.anchor.z + last.anchor.z) / 2,
    },
    facing: first.facing,
  };
};
