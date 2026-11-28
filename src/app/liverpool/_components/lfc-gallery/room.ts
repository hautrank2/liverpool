import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { CORRIDOR, DOORS, DRESSING, EXIT, GALLERY, PITCH, PITCH_GATE, STAIRS, STAIR_DOOR, VIP, VIP_DOOR, VIP_WINDOW } from "./layout";
import { PALETTE } from "./palette";
import type { Surfaces } from "./surfaces";
import type { Painter } from "./textures";
import type { Box } from "./type";

type Side = "north" | "south" | "west" | "east";

// Rear faces must sit inside their own room, clear of the shared wall plane.
// Otherwise the neighbouring room's trim z-fights with this room's wall.
const WALL_DETAIL_GAP = 0.004;

/** Opening in a wall; `at` is the world x (north/south) or z (west/east). */
type Opening = { at: number; halfWidth: number; height: number; casing?: "through" | "none" };

type RoomSpec = Box & {
  height: number;
  wall: THREE.Material;
  lower: THREE.Material;
  floor: THREE.Material;
  ceiling: THREE.Material;
  wainscot: number;
  openings?: Partial<Record<Side, Opening[]>>;
  exterior?: { material: THREE.Material; walls: Side[] };
  adjoining?: Partial<Record<Side, (Box & { height: number })[]>>;
};

const box = (
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  return mesh;
};

/** Wall frame: local x runs along the wall, local +z points into the room. */
const wallFrame = (room: Box, side: Side) => {
  const centreX = (room.minX + room.maxX) / 2;
  const centreZ = (room.minZ + room.maxZ) / 2;
  const frames = {
    north: { position: [centreX, 0, room.minZ], rotation: 0, length: room.maxX - room.minX, toLocal: (v: number) => v - centreX },
    south: { position: [centreX, 0, room.maxZ], rotation: Math.PI, length: room.maxX - room.minX, toLocal: (v: number) => centreX - v },
    west: { position: [room.minX, 0, centreZ], rotation: Math.PI / 2, length: room.maxZ - room.minZ, toLocal: (v: number) => centreZ - v },
    east: { position: [room.maxX, 0, centreZ], rotation: -Math.PI / 2, length: room.maxZ - room.minZ, toLocal: (v: number) => v - centreZ },
  } as const;
  return frames[side];
};

const buildWall = (spec: RoomSpec, side: Side, trim: THREE.Material) => {
  const frame = wallFrame(spec, side);
  const group = new THREE.Group();
  group.position.set(...frame.position);
  group.rotation.y = frame.rotation;

  const openings = (spec.openings?.[side] ?? [])
    .map((opening) => ({ ...opening, centre: frame.toLocal(opening.at) }))
    .sort((a, b) => a.centre - b.centre);
  const exterior = spec.exterior?.walls.includes(side) ? spec.exterior.material : null;
  const alongX = side === "north" || side === "south";
  const shared = (spec.adjoining?.[side] ?? []).map((neighbour) => {
    const start = frame.toLocal(alongX ? neighbour.minX : neighbour.minZ);
    const end = frame.toLocal(alongX ? neighbour.maxX : neighbour.maxZ);
    return { from: Math.min(start, end), to: Math.max(start, end), height: neighbour.height };
  });
  const clad = (length: number, height: number, x: number, y: number) => {
    if (!exterior) return;
    const left = x - length / 2;
    const right = x + length / 2;
    const bottom = y - height / 2;
    const top = y + height / 2;
    const cuts = [left, right, ...shared.flatMap(({ from, to }) => [from, to]).filter((at) => at > left && at < right)]
      .sort((a, b) => a - b);
    for (let index = 0; index < cuts.length - 1; index += 1) {
      const from = cuts[index];
      const to = cuts[index + 1];
      const centre = (from + to) / 2;
      // Exterior cladding would protrude into the adjacent room along a partition.
      const base = shared.reduce((level, neighbour) =>
        centre > neighbour.from && centre < neighbour.to ? Math.max(level, neighbour.height) : level, bottom);
      if (top - base <= 0.001 || to - from <= 0.001) continue;
      group.add(box([to - from, top - base, 0.12], [centre, (top + base) / 2, -0.061], exterior));
    }
  };

  // Solid stretches between the openings.
  const solids: { from: number; to: number }[] = [];
  let cursor = -frame.length / 2;
  for (const opening of openings) {
    solids.push({ from: cursor, to: opening.centre - opening.halfWidth });
    cursor = opening.centre + opening.halfWidth;
  }
  solids.push({ from: cursor, to: frame.length / 2 });

  for (const { from, to } of solids) {
    const length = to - from;
    if (length <= 0.01) continue;
    const centre = (from + to) / 2;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(length, spec.height), spec.wall);
    face.position.set(centre, spec.height / 2, 0);
    clad(length, spec.height, centre, spec.height / 2);
    group.add(
      face,
      box([length, spec.wainscot, 0.04], [centre, spec.wainscot / 2, 0.02 + WALL_DETAIL_GAP], spec.lower),
      box([length, 0.05, 0.06], [centre, spec.wainscot, 0.03 + WALL_DETAIL_GAP], trim),
      box([length, 0.08, 0.06], [centre, spec.height - 0.2, 0.03 + WALL_DETAIL_GAP], trim),
      box([length, 0.13, 0.065], [centre, 0.065, 0.04], spec.lower),
      box([length, 0.11, 0.16], [centre, spec.height - 0.06, 0.08 + WALL_DETAIL_GAP], spec.ceiling),
    );
    for (let x = from + 1.2; x < to - 0.1; x += 1.2) {
      group.add(box([0.018, spec.wainscot - 0.2, 0.018], [x, spec.wainscot / 2, 0.047], trim));
    }
  }

  for (const opening of openings) {
    const width = opening.halfWidth * 2;
    const lintelHeight = spec.height - opening.height;
    const lintel = new THREE.Mesh(new THREE.PlaneGeometry(width, lintelHeight), spec.wall);
    lintel.position.set(opening.centre, opening.height + lintelHeight / 2, 0);
    clad(width, lintelHeight, opening.centre, opening.height + lintelHeight / 2);
    group.add(lintel);
    if (opening.casing === "none") continue;
    const depth = opening.casing === "through" ? 0.22 : 0.1;
    const z = opening.casing === "through" ? 0 : depth / 2;
    group.add(
      box([width + 0.24, 0.12, depth], [opening.centre, opening.height + 0.06, z], trim),
      box([0.12, opening.height, depth], [opening.centre - opening.halfWidth - 0.06, opening.height / 2, z], trim),
      box([0.12, opening.height, depth], [opening.centre + opening.halfWidth + 0.06, opening.height / 2, z], trim),
    );
  }

  // Opaque static parts share one draw and one shadow draw per material and wall.
  const byMaterial = new Map<THREE.Material, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) continue;
    const meshes = byMaterial.get(child.material) ?? [];
    meshes.push(child);
    byMaterial.set(child.material, meshes);
  }
  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue;
    const pieces = meshes.map((mesh) => {
      mesh.updateMatrix();
      return mesh.geometry.applyMatrix4(mesh.matrix);
    });
    const geometry = mergeGeometries(pieces);
    if (!geometry) {
      for (const mesh of meshes) mesh.geometry.applyMatrix4(mesh.matrix.clone().invert());
      continue;
    }
    group.remove(...meshes);
    pieces.forEach((piece) => piece.dispose());
    group.add(new THREE.Mesh(geometry, material));
  }
  return group;
};

export const buildRoom = (name: string, spec: RoomSpec, trim: THREE.Material) => {
  const group = new THREE.Group();
  group.name = name;
  const width = spec.maxX - spec.minX;
  const depth = spec.maxZ - spec.minZ;
  const centreX = (spec.minX + spec.maxX) / 2;
  const centreZ = (spec.minZ + spec.maxZ) / 2;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), spec.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(centreX, 0, centreZ);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), spec.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(centreX, spec.height, centreZ);
  group.add(floor, ceiling);
  if (spec.exterior) {
    const shell = spec.exterior.material;
    group.add(
      box([width, 0.14, depth], [centreX, spec.height + 0.072, centreZ], shell),
      box([width, 0.12, depth], [centreX, -0.062, centreZ], shell),
    );
  }

  for (const side of ["north", "south", "west", "east"] as const) {
    group.add(buildWall(spec, side, trim));
  }

  return group;
};

const standard = (parameters: THREE.MeshStandardMaterialParameters) =>
  new THREE.MeshStandardMaterial(parameters);

export const createArchitecture = (painter: Painter, surfaces: Surfaces) => {
  const world = new THREE.Group();
  world.name = "lfc-architecture";

  const trim = standard({ color: PALETTE.trim, metalness: 0.9, roughness: 0.32 });
  const lower = surfaces.material("wood", "#665044", 1.4, { roughness: 0.8 });
  const ceiling = surfaces.material("plaster", "#403b38", 2);
  const strip = new THREE.MeshBasicMaterial({ color: PALETTE.light });
  const galleryDoor: Opening = { at: DOORS.gallery.x, halfWidth: DOORS.gallery.halfWidth, height: DOORS.gallery.height };
  const dressingDoor: Opening = { at: DOORS.dressing.x, halfWidth: DOORS.dressing.halfWidth, height: DOORS.dressing.height };
  const vipDoor: Opening = { at: VIP_DOOR.x, halfWidth: VIP_DOOR.halfWidth, height: VIP_DOOR.height };

  const shell = standard({ color: "#4a4545", roughness: 0.95 });
  const exterior: RoomSpec["exterior"] = { material: shell, walls: ["north", "south", "west", "east"] };

  const gallery = buildRoom("lfc-gallery-room", {
    ...GALLERY,
    exterior,
    wall: surfaces.material("plaster", "#78434a", 2),
    lower,
    ceiling,
    floor: surfaces.material("tile", "#a89c8d", 2.4),
    wainscot: 1,
    adjoining: { south: [CORRIDOR] },
    openings: { south: [{ ...galleryDoor, casing: "none" }] },
  }, trim);

  const corridor = buildRoom("lfc-corridor", {
    ...CORRIDOR,
    exterior,
    wall: surfaces.material("plaster", "#b6a999", 2),
    lower,
    ceiling,
    floor: surfaces.material("tile", "#e5ddce", 2.4),
    wainscot: 1.1,
    adjoining: { north: [GALLERY, DRESSING], south: [STAIRS, VIP], east: [PITCH] },
    openings: {
      north: [galleryDoor, dressingDoor].map((door) => ({ ...door, casing: "through" })),
      south: [{ ...vipDoor, casing: "through" }, { at: STAIR_DOOR.x, halfWidth: STAIR_DOOR.halfWidth, height: STAIR_DOOR.height }],
      west: [{ at: EXIT.z, halfWidth: EXIT.halfWidth, height: EXIT.height }],
      east: [{ at: PITCH_GATE.z, halfWidth: PITCH_GATE.halfWidth, height: PITCH_GATE.height }],
    },
  }, trim);

  const dressing = buildRoom("lfc-dressing-room", {
    ...DRESSING,
    exterior,
    wall: surfaces.material("plaster", "#b8b6b0", 2),
    lower,
    ceiling: surfaces.material("plaster", "#b0b0a8", 2),
    floor: surfaces.material("rubber", "#9da4a5", 2),
    wainscot: 0.9,
    adjoining: { south: [CORRIDOR] },
    openings: { south: [{ ...dressingDoor, casing: "none" }] },
  }, trim);

  const vip = buildRoom("lfc-vip-room", {
    ...VIP,
    exterior,
    wall: surfaces.material("plaster", "#c3b5a1", 2),
    lower,
    ceiling,
    floor: surfaces.material("wood", "#c9b394", 2, { roughness: 0.82 }),
    wainscot: 0.75,
    adjoining: { north: [CORRIDOR] },
    openings: {
      north: [{ ...vipDoor, casing: "none" }],
      south: [{ at: VIP_WINDOW.x, halfWidth: VIP_WINDOW.halfWidth, height: VIP_WINDOW.height }],
    },
  }, trim);

  world.add(gallery, corridor, dressing, vip);

  for (const [door, name] of [[VIP_DOOR, "ANFIELD VIP"], [STAIR_DOOR, "TẦNG DƯỚI"]] as const) {
    for (const [label, side] of [[name, -1], ["HÀNH LANG", 1]] as const) {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.85, 0.47),
        new THREE.MeshBasicMaterial({ map: painter.sign(label), toneMapped: false }),
      );
      sign.rotation.y = side === -1 ? Math.PI : 0;
      sign.position.set(door.x, 3.06, door.z + side * 0.06);
      world.add(sign);
    }
  }

  for (const [label, side] of [["SÂN MINI", -1], ["HÀNH LANG", 1]] as const) {
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.45, 0.4),
      new THREE.MeshBasicMaterial({ map: painter.sign(label), toneMapped: false }),
    );
    sign.rotation.y = side * Math.PI / 2;
    sign.position.set(PITCH_GATE.x + side * 0.105, 3.03, PITCH_GATE.z);
    world.add(sign);
  }

  const runner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 6.4),
    standard({ map: painter.runner(), roughness: 0.9 }),
  );
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.004, GALLERY.maxZ - 3.2);

  // A red line down the corridor floor leads from one door to the other.
  const lane = new THREE.Mesh(
    new THREE.PlaneGeometry(CORRIDOR.maxX - CORRIDOR.minX - 1, 0.12),
    new THREE.MeshBasicMaterial({ color: PALETTE.red }),
  );
  lane.rotation.x = -Math.PI / 2;
  lane.position.set((CORRIDOR.minX + CORRIDOR.maxX) / 2 + 0.5, 0.004, (CORRIDOR.minZ + CORRIDOR.maxZ) / 2);
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 2.8),
    new THREE.MeshStandardMaterial({ map: painter.rug(), transparent: true, roughness: 0.9 }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(DOORS.dressing.x, 0.004, 4.6);
  world.add(runner, lane, rug);

  for (const z of [-6, -2, 2, 6]) {
    world.add(box([GALLERY.maxX - GALLERY.minX - 4, 0.04, 0.16], [0, GALLERY.height - 0.03, z], strip));
  }
  world.add(box([CORRIDOR.maxX - CORRIDOR.minX - 1, 0.04, 0.22], [(CORRIDOR.minX + CORRIDOR.maxX) / 2, CORRIDOR.height - 0.03, (CORRIDOR.minZ + CORRIDOR.maxZ) / 2], strip));
  for (const x of [18.5, 22, 25.5]) {
    world.add(box([2.4, 0.04, 1.2], [x, DRESSING.height - 0.03, 3], strip));
  }

  // Recessed ceiling panels, suspended tracks and vents give the rooms depth.
  for (const z of [-6, -2, 2, 6]) {
    world.add(box([20, 0.12, 0.24], [0, GALLERY.height - 0.16, z], lower));
    for (const x of [-8, -4, 0, 4, 8]) {
      const fitting = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.18, 24), trim);
      fitting.position.set(x, GALLERY.height - 0.3, z);
      world.add(fitting);
    }
  }
  for (const room of [GALLERY, CORRIDOR, DRESSING, VIP]) {
    const x = room.maxX - 1;
    const z = (room.minZ + room.maxZ) / 2;
    world.add(box([0.7, 0.06, 1.8], [x, room.height - 0.08, z], lower));
    for (let slot = 0; slot < 12; slot += 1) {
      world.add(box([0.62, 0.025, 0.035], [x, room.height - 0.115, z - 0.77 + slot * 0.14], trim));
    }
  }

  // Fan banners along the corridor's south wall.
  const bannerMaterial = new THREE.MeshBasicMaterial({ map: painter.banner(), toneMapped: false });
  for (const [from, to] of [
    [-7.4, -2.2],
    [2.2, STAIR_DOOR.x - STAIR_DOOR.halfWidth - 0.32],
    [STAIR_DOOR.x + STAIR_DOOR.halfWidth + 0.32, VIP_DOOR.x - VIP_DOOR.halfWidth - 0.32],
    [VIP_DOOR.x + VIP_DOOR.halfWidth + 0.32, 29.4],
  ] as const) {
    const geometry = new THREE.PlaneGeometry(to - from, 0.42);
    // Tile the lettering every 3.4 m instead of stretching it.
    const uv = geometry.attributes.uv;
    for (let index = 0; index < uv.count; index += 1) {
      uv.setX(index, (uv.getX(index) * (to - from)) / 3.4);
    }
    const banner = new THREE.Mesh(geometry, bannerMaterial);
    banner.rotation.y = Math.PI;
    banner.position.set((from + to) / 2, 2.95, CORRIDOR.maxZ - 0.04);
    world.add(banner);
  }

  // Daylight beyond the corridor's west opening.
  const tunnel = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, EXIT.height, EXIT.halfWidth * 2),
    standard({ color: PALETTE.wallLower, side: THREE.BackSide }),
  );
  tunnel.position.set(CORRIDOR.minX - 0.6, EXIT.height / 2, EXIT.z);
  const daylight = new THREE.Mesh(
    new THREE.PlaneGeometry(EXIT.halfWidth * 2, EXIT.height),
    new THREE.MeshBasicMaterial({ color: PALETTE.daylight }),
  );
  daylight.rotation.y = Math.PI / 2;
  daylight.position.set(CORRIDOR.minX - 1.18, EXIT.height / 2, EXIT.z);
  const exitSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.85, 0.42),
    new THREE.MeshBasicMaterial({ map: painter.sign("LỐI RA BẾN CẢNG"), toneMapped: false }),
  );
  exitSign.rotation.y = Math.PI / 2;
  exitSign.position.set(CORRIDOR.minX + 0.065, EXIT.height + 0.35, EXIT.z);
  world.add(tunnel, daylight, exitSign);

  world.add(new THREE.HemisphereLight("#eaf0fa", "#74695b", 0.65));

  // Two soft washes keep the gallery's side walls legible without a light per frame.
  for (const side of [-1, 1]) {
    const wash = new THREE.DirectionalLight(PALETTE.light, 0.55);
    wash.position.set(-side * 4, 4.5, 2);
    wash.target.position.set(side * 12, 1.5, 0);
    world.add(wash, wash.target);
  }

  const lamps: [number, number, number, number][] = [
    [-4, CORRIDOR.height - 0.3, 10.8, 12],
    [6, CORRIDOR.height - 0.3, 10.8, 12],
    [16, CORRIDOR.height - 0.3, 10.8, 12],
    [26, CORRIDOR.height - 0.3, 10.8, 12],
    [19, DRESSING.height - 0.3, 3, 14],
    [25, DRESSING.height - 0.3, 3, 14],
  ];
  for (const [x, y, z, intensity] of lamps) {
    const lamp = new THREE.PointLight(PALETTE.light, intensity, 10, 1.5);
    lamp.position.set(x, y, z);
    world.add(lamp);
  }

  return world;
};
