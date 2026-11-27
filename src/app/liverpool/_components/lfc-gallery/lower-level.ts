import * as THREE from "three";

import { createAnfieldTunnel } from "./anfield-tunnel";
import {
  ANFIELD_LOWER_DOOR,
  floorElevation,
  LOWER,
  LOWER_DOORS,
  LOWER_ELEVATION,
  LOWER_PITCH_DOOR,
  LOWER_STAIR_DOOR,
  PITCH_LANDING,
  PITCH_RAMP,
  PITCH_TUNNEL,
  PITCH_TUNNEL_GATE,
  ROOMS,
  STAIR_DOOR,
  STAIR_FLIGHT,
  STAIRS,
  TUNNEL_TURN,
} from "./layout";
import { buildRoom } from "./room";
import { roundedBox } from "./surfaces";
import type { Surfaces } from "./surfaces";
import type { Painter } from "./textures";
import type { LowerRoom, Obstacle, Vec3 } from "./type";

export const createLowerLevel = (painter: Painter, surfaces: Surfaces) => {
  const group = new THREE.Group();
  group.name = "lfc-lower-level";
  const fixtures = new THREE.Group();
  fixtures.position.y = LOWER_ELEVATION;
  const amenities = new THREE.Group();
  amenities.position.set(0, LOWER_ELEVATION, LOWER.maxZ - 25.4);
  group.add(fixtures, amenities);
  const lampPositions: THREE.Vector3[] = [];
  // Keep the shader's light count fixed while using only the lamps nearest the visitor.
  const lights = Array.from({ length: 4 }, () => new THREE.PointLight("#ffe1c3", 0, 8, 1.65));
  group.add(...lights);
  const obstacles: Obstacle[] = [];
  const finish = (color: string, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const plaster = surfaces.material("plaster", "#c8beb1", 2);
  const shell = surfaces.material("concrete", "#a39c93", 3);
  const wainscot = surfaces.material("wood", "#795544", 1.5);
  const brass = finish("#b99761", 0.35, 0.6);
  const dark = finish("#24252b");
  const concrete = surfaces.material("concrete", "#c2bcb1", 2);
  const wood = surfaces.material("wood", "#c6b197", 1.5);
  const red = surfaces.material("leather", "#c2a19c", 0.8);
  const steel = finish("#777b88", 0.44, 0.62);
  const porcelain = finish("#eee1d4", 0.4);
  const light = new THREE.MeshBasicMaterial({ color: "#fff0d8", toneMapped: false });

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, parent = amenities) => {
    const geometry = parent === amenities ? roundedBox(w, h, d) : new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const block = (x: number, z: number, w: number, d: number) => {
    const centreZ = z + amenities.position.z;
    obstacles.push({ kind: "box", minX: x - w / 2, maxX: x + w / 2, minZ: centreZ - d / 2, maxZ: centreZ + d / 2 });
  };
  const sign = (label: string, x: number, y: number, z: number, yaw = Math.PI, parent = fixtures) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.35),
      new THREE.MeshBasicMaterial({ map: painter.sign(label), toneMapped: false }));
    mesh.rotation.y = yaw;
    mesh.position.set(x, y, z);
    parent.add(mesh);
  };
  const lamp = (x: number, y: number, z: number, width: number, parent = fixtures) => {
    box(width, 0.035, 0.18, x, y, z, light, parent);
    lampPositions.push(new THREE.Vector3(x, y + parent.position.y - 0.16, z + parent.position.z));
  };
  const opening = ({ x, halfWidth, height }: { x: number; halfWidth: number; height: number }) =>
    ({ at: x, halfWidth, height });
  const exteriorWalls = {
    lower: ["north", "west", "east"],
    dining: ["west", "south"],
    gym: ["south"],
    recovery: ["east", "south"],
  } satisfies Record<"lower" | LowerRoom, NonNullable<Parameters<typeof buildRoom>[1]["exterior"]>["walls"]>;
  const makeRoom = (id: "lower" | LowerRoom, floorColor: string, openings: Parameters<typeof buildRoom>[1]["openings"]) => {
    const room = buildRoom(`lfc-${id}`, {
      ...ROOMS[id],
      wall: plaster,
      lower: wainscot,
      ceiling: dark,
      floor: surfaces.material(id === "gym" ? "rubber" : "tile", floorColor, 2),
      wainscot: 0.82,
      openings,
      exterior: { material: shell, walls: exteriorWalls[id] },
    }, brass);
    group.add(room);
    room.position.y = LOWER_ELEVATION;
  };

  const lowerStairOpening = LOWER_STAIR_DOOR;
  makeRoom("lower", "#c6aaa1", {
    north: [opening(lowerStairOpening)],
    south: [...Object.values(LOWER_DOORS).map((door) => ({ ...opening(door), casing: "through" as const })), opening(ANFIELD_LOWER_DOOR)],
    east: [{ at: LOWER_PITCH_DOOR.z, halfWidth: LOWER_PITCH_DOOR.halfWidth, height: LOWER_PITCH_DOOR.height }],
  });
  for (const [id, color] of [["dining", "#c29a75"], ["gym", "#777783"], ["recovery", "#c4b8ad"]] as const) {
    const door = LOWER_DOORS[id];
    makeRoom(id, color, { north: [{ ...opening(door), casing: "none" }] });
    sign(door.label, door.x, 2.73, LOWER.maxZ - 0.055);
    lamp(door.x, 3.01, 29, 3.3, amenities);
    lamp(door.x, 3.01, 32.4, 2.5, amenities);
  }
  for (const x of [-10.2, -1.6, 6.5]) lamp(x, 3.01, 23, 4);
  lamp(8.1, 3.01, LOWER_PITCH_DOOR.z, 2.8);
  sign("SÂN MINI", LOWER_PITCH_DOOR.x - 0.07, 2.85, LOWER_PITCH_DOOR.z, -Math.PI / 2);
  sign("SÂN ANFIELD", ANFIELD_LOWER_DOOR.x, 2.84, ANFIELD_LOWER_DOOR.z - 0.055);
  const anfieldTunnel = createAnfieldTunnel(painter, surfaces);
  group.add(anfieldTunnel.group);
  obstacles.push(...anfieldTunnel.obstacles);
  lampPositions.push(...anfieldTunnel.lamps);

  const shaftWidth = STAIRS.maxX - STAIRS.minX;
  const shaftDepth = STAIRS.maxZ - STAIRS.minZ;
  const shaftZ = (STAIRS.maxZ + STAIRS.minZ) / 2;
  const shaftHeight = STAIRS.height - LOWER_ELEVATION;
  const shaftY = (STAIRS.height + LOWER_ELEVATION) / 2;
  for (const x of [STAIRS.minX, STAIRS.maxX]) {
    box(0.1, shaftHeight, shaftDepth, x, shaftY, shaftZ, plaster, group);
  }
  box(shaftWidth, 0.12, shaftDepth, STAIR_DOOR.x, STAIRS.height, shaftZ, dark, group);
  const lowerDoorTop = LOWER_ELEVATION + lowerStairOpening.height;
  box(shaftWidth, STAIRS.height - lowerDoorTop, 0.1, STAIR_DOOR.x,
    (STAIRS.height + lowerDoorTop) / 2, STAIRS.maxZ, plaster, group);
  box(shaftWidth, -LOWER_ELEVATION, 0.1, STAIR_DOOR.x, LOWER_ELEVATION / 2, STAIRS.minZ, plaster, group);

  const tread = (STAIR_FLIGHT.bottom - STAIR_FLIGHT.top) / STAIR_FLIGHT.steps;
  const slab = (from: number, to: number, height: number) =>
    box(shaftWidth, 0.14, to - from, STAIR_DOOR.x, height - 0.07, (from + to) / 2, concrete, group);
  slab(STAIRS.minZ, STAIR_FLIGHT.top, 0);
  slab(STAIR_FLIGHT.bottom, STAIRS.maxZ, LOWER_ELEVATION);
  for (let step = 0; step < STAIR_FLIGHT.steps; step += 1) {
    const z = STAIR_FLIGHT.top + step * tread;
    const height = floorElevation("stairs", { x: STAIR_DOOR.x, z: z + tread / 2 });
    box(shaftWidth, 0.23, tread, STAIR_DOOR.x, height - 0.115, z + tread / 2, concrete, group);
    box(shaftWidth - 0.18, 0.014, 0.034, STAIR_DOOR.x, height + 0.008, z + tread - 0.04, brass, group);
  }
  const flightLength = STAIR_FLIGHT.bottom - STAIR_FLIGHT.top;
  for (const x of [STAIRS.minX + 0.16, STAIRS.maxX - 0.16]) {
    const rail = box(0.055, 0.055, Math.hypot(flightLength, LOWER_ELEVATION), x,
      0.92 + LOWER_ELEVATION / 2, STAIR_FLIGHT.top + flightLength / 2, steel, group);
    rail.rotation.x = Math.atan2(-LOWER_ELEVATION, flightLength);
    for (const fraction of [0.03, 0.34, 0.66, 0.97]) {
      const z = STAIR_FLIGHT.top + flightLength * fraction;
      box(0.045, 0.91, 0.045, x, floorElevation("stairs", { x, z }) + 0.455, z, steel, group);
    }
  }
  for (const [z, y] of [[13.4, 2.95], [16.6, 1.35], [19.6, -0.28]]) lamp(STAIR_DOOR.x, y, z, 1.65, group);

  const tunnelZ = LOWER_PITCH_DOOR.z;
  const tunnelWidth = PITCH_TUNNEL.maxZ - PITCH_TUNNEL.minZ;
  const tunnelFloor = (x: number) => floorElevation("pitchTunnel", { x, z: tunnelZ });
  const panel = (from: number, to: number, height: number, depth: number, y: number, z: number, material: THREE.Material) => {
    const length = to - from;
    const grade = (tunnelFloor(to) - tunnelFloor(from)) / length;
    const centre = (from + to) / 2;
    const mesh = box(length, height, depth, centre, tunnelFloor(centre) + y, z, material, group);
    if (grade === 0) return;
    const positions = mesh.geometry.attributes.position;
    for (let index = 0; index < positions.count; index += 1) {
      positions.setY(index, positions.getY(index) + positions.getX(index) * grade);
    }
    mesh.geometry.computeVertexNormals();
  };
  for (const [from, to] of [
    [PITCH_TUNNEL.minX, PITCH_RAMP.start],
    [PITCH_RAMP.start, PITCH_RAMP.end],
    [PITCH_RAMP.end, PITCH_TUNNEL.maxX],
  ]) {
    panel(from, to, 0.12, tunnelWidth, -0.06, tunnelZ, concrete);
    panel(from, to, 0.12, tunnelWidth, PITCH_TUNNEL.height + 0.06, tunnelZ, dark);
    panel(from, to, 0.012, 0.085, 0.006, tunnelZ + 0.85, red);
    panel(from, to, PITCH_TUNNEL.height, 0.1, PITCH_TUNNEL.height / 2, PITCH_TUNNEL.maxZ, plaster);
    panel(from, Math.min(to, from === PITCH_RAMP.end ? PITCH_LANDING.minX : to),
      PITCH_TUNNEL.height, 0.1, PITCH_TUNNEL.height / 2, PITCH_TUNNEL.minZ, plaster);
    panel(from, to, 0.052, 0.055, 0.92, PITCH_TUNNEL.maxZ - 0.12, brass);
  }
  box(0.1, PITCH_TUNNEL.height, tunnelWidth, PITCH_TUNNEL.maxX,
    PITCH_TUNNEL.height / 2, tunnelZ, plaster, group);

  group.add(buildRoom("lfc-pitch-landing", {
    ...PITCH_LANDING,
    wall: plaster,
    lower: wainscot,
    ceiling: dark,
    floor: concrete,
    wainscot: 0.82,
    exterior: { material: shell, walls: ["west", "east"] },
    openings: { north: [opening(PITCH_TUNNEL_GATE)], south: [opening(TUNNEL_TURN)] },
  }, brass));
  for (const x of [13.5, 18, 23, 28, TUNNEL_TURN.x]) {
    lamp(x, tunnelFloor(x) + 3.02, tunnelZ, 2.2, group);
  }
  sign("← SÂN MINI", PITCH_TUNNEL.maxX - 0.065, 2.42, tunnelZ, -Math.PI / 2, group);
  sign("TẦNG DƯỚI", PITCH_TUNNEL_GATE.x, 2.94, PITCH_TUNNEL_GATE.z - 0.065, Math.PI, group);

  // Dining tables and a counter with crockery.
  for (const x of [-12.5, -7.5]) {
    const z = 29.5;
    box(2.38, 0.09, 1.05, x, 0.82, z, wood);
    for (const offset of [-0.86, 0.86]) box(0.12, 0.78, 0.65, x + offset, 0.39, z, steel);
    for (const side of [-1, 1]) {
      box(2.15, 0.11, 0.4, x, 0.49, z + side * 0.9, red);
      box(2, 0.43, 0.24, x, 0.215, z + side * 0.9, wood);
    }
    for (const offset of [-0.72, 0, 0.72]) box(0.24, 0.035, 0.24, x + offset, 0.886, z, porcelain);
    block(x, z, 2.38, 2.2);
  }
  box(6.8, 0.95, 0.78, -10, 0.475, 33.25, wood);
  box(7, 0.08, 0.9, -10, 0.99, 33.25, porcelain);
  for (const x of [-12.6, -12.25, -11.9, -7.1, -6.75]) box(0.19, 0.17, 0.21, x, 1.1, 33.25, porcelain);
  block(-10, 33.25, 7, 0.9);

  // Treadmills on one side, weight bench and rack on the other.
  for (const x of [-3.6, -2.25]) {
    box(0.88, 0.17, 1.86, x, 0.085, 31.55, steel);
    box(0.68, 0.04, 1.61, x, 0.191, 31.48, dark);
    for (const side of [-1, 1]) box(0.065, 1.03, 0.07, x + side * 0.34, 0.65, 32.22, steel);
    box(0.76, 0.19, 0.24, x, 1.19, 32.22, dark);
    box(0.32, 0.04, 0.095, x, 1.299, 32.22, light);
    block(x, 31.55, 0.88, 1.86);
  }
  box(0.66, 0.15, 1.68, 2.1, 0.49, 31.45, red);
  box(0.48, 0.42, 0.99, 2.1, 0.21, 31.45, steel);
  box(2.45, 0.66, 0.52, 1.55, 0.33, 33.32, dark);
  for (const x of [0.75, 1.25, 1.75, 2.25]) {
    box(0.36, 0.04, 0.07, x, 0.79, 33.32, steel);
    for (const side of [-1, 1]) box(0.09, 0.24, 0.23, x + side * 0.16, 0.79, 33.32, dark);
  }
  block(2.1, 31.45, 0.66, 1.68);
  block(1.55, 33.32, 2.45, 0.52);

  for (const x of [6.8, 8.9]) {
    box(1.05, 0.16, 2.1, x, 0.73, 30.65, red);
    box(0.88, 0.67, 1.72, x, 0.335, 30.65, steel);
    box(0.79, 0.13, 0.41, x, 0.875, 31.32, porcelain);
    block(x, 30.65, 1.05, 2.1);
  }
  box(3.1, 0.86, 0.61, 8.1, 0.43, 33.42, wood);
  box(3.18, 0.07, 0.69, 8.1, 0.895, 33.42, porcelain);
  block(8.1, 33.42, 3.18, 0.69);

  // Rounded crockery, towels, cabinet fronts and weight plates at human scale.
  const cylinder = (radius: number, height: number, x: number, y: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 32), material);
    mesh.position.set(x, y, z);
    amenities.add(mesh);
    return mesh;
  };
  for (const x of [-12.5, -7.5]) {
    for (const offset of [-0.72, 0, 0.72]) {
      cylinder(0.18, 0.023, x + offset, 0.91, 29.5, porcelain);
      cylinder(0.055, 0.12, x + offset + 0.22, 0.95, 29.7, porcelain);
    }
  }
  for (const x of [-12.6, -11.3, -10, -8.7, -7.4]) {
    box(1.19, 0.77, 0.025, x, 0.47, 32.84, wood);
    box(0.32, 0.025, 0.04, x, 0.72, 32.805, steel);
  }
  for (const x of [0.75, 1.25, 1.75, 2.25]) {
    for (const side of [-1, 1]) {
      const weight = cylinder(0.15, 0.09, x + side * 0.17, 0.82, 33.32, dark);
      weight.rotation.z = Math.PI / 2;
    }
  }
  for (const x of [6.8, 8.9]) {
    for (let towel = 0; towel < 3; towel += 1) box(0.38, 0.045, 0.28, x, 0.99 + towel * 0.046, 33.35, porcelain);
  }
  const mirror = new THREE.MeshStandardMaterial({ color: "#c0ccd3", metalness: 1, roughness: 0.06 });
  box(0.035, 1.5, 4.1, -4.91, 1.5, 30.8, mirror);

  const viewpoint = new THREE.Vector3();
  return {
    group,
    obstacles,
    updateLighting: (position: Vec3 | null) => {
      if (!position) {
        for (const light of lights) light.intensity = 0;
        return;
      }
      viewpoint.set(position.x, position.y, position.z);
      lampPositions.sort((a, b) => a.distanceToSquared(viewpoint) - b.distanceToSquared(viewpoint));
      lights.forEach((light, index) => {
        light.position.copy(lampPositions[index]);
        light.intensity = 15;
      });
    },
  };
};
