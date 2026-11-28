import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createAnfieldAisle } from "./anfield-aisle";
import { createGoalNet } from "./goal-net";
import {
  ANFIELD_AISLE_HALF_WIDTH,
  ANFIELD_CENTRE,
  ANFIELD_GATE,
  ANFIELD_GOAL_FRAME,
  ANFIELD_GOALS,
  ANFIELD_LENGTH,
  ANFIELD_LEVEL,
  ANFIELD_SEAT,
  ANFIELD_STAND_ROW,
  ANFIELD_STANDS,
  ANFIELD_TUNNEL,
  ANFIELD_WIDTH,
  anfieldAisleLength,
  anfieldAisleRise,
  anfieldCanopy,
  anfieldRowLimits,
  anfieldStandAt,
  anfieldStandPoint,
  anfieldStandRows,
  anfieldWalkableRows,
  floorElevation,
} from "./layout";
import type { AnfieldStand } from "./layout";
import { createMatchBoard } from "./match-board";
import { clearStandVolume, standClearance, volumesOverlap } from "./stand-clearance";
import { prepareSurfaces, roundedBox } from "./surfaces";
import type { Surfaces } from "./surfaces";
import type { Painter } from "./textures";
import type { Furniture, Obstacle, Vec2 } from "./type";

const NET_COLOR = new THREE.Color("#eee9dc");
const GOAL_COLOR = new THREE.Color("#ffbf43");
const { width: SEAT_WIDTH, depth: SEAT_DEPTH, height: SEAT_HEIGHT, offset: SEAT_OFFSET } = ANFIELD_SEAT;
const SEAT_COLUMNS_PER_CHUNK = 20;
const SEAT_ROWS_PER_CHUNK = 6;

const mergeParts = (parts: THREE.BufferGeometry[]) => {
  const compatible = parts.map((part) => part.index ? part.toNonIndexed() : part);
  const geometry = mergeGeometries(compatible);
  compatible.forEach((part) => part.dispose());
  parts.forEach((part) => part.dispose());
  return geometry;
};

export const createAnfield = (painter: Painter, surfaces: Surfaces, staged = false, bannerContainer?: HTMLElement, onBoardOpen?: () => void) => {
  const group = new THREE.Group();
  group.name = "lfc-anfield-bowl";
  group.position.set(ANFIELD_CENTRE.x, ANFIELD_LEVEL, ANFIELD_CENTRE.z);
  const obstacles: Obstacle[] = [];
  const seatsByStand = new Map<AnfieldStand, Map<number, { across: number; chair: Furniture }[]>>();
  const seatDetails: { section: THREE.Group; near: THREE.InstancedMesh; far: THREE.InstancedMesh; bounds: THREE.Box3 }[] = [];
  const cameraInStand = new THREE.Vector3();
  const cameraFloors: THREE.Mesh[] = [];
  let matchBoard: ReturnType<typeof createMatchBoard> | undefined;
  const solid = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.67 });
  const concrete = surfaces.material("concrete", "#bbbbbc", 2.5);
  const aisleConcrete = surfaces.material("concrete", "#e0d9c7", 2.5);
  const fascia = solid("#9a162b");
  const roof = new THREE.MeshStandardMaterial({ color: "#79818a", metalness: 0.7, roughness: 0.43 });
  const steel = new THREE.MeshStandardMaterial({ color: "#c3c6c7", metalness: 0.8, roughness: 0.38 });
  const white = solid("#e7ebdf");
  const floodlight = new THREE.MeshBasicMaterial({ color: "#edf4ff", toneMapped: false });
  const lampOff = new THREE.Color("#596270");
  const lampOn = new THREE.Color("#edf4ff");

  const box = (parent: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const apron = surfaces.material("rubber", "#717c70", 3);
  box(group, ANFIELD_LENGTH, 0.14, 4, 0, -0.07, -ANFIELD_WIDTH / 2 - 2, apron);
  box(group, ANFIELD_LENGTH, 0.14, 6, 0, -0.07, ANFIELD_WIDTH / 2 + 3, apron);
  for (const side of [-1, 1]) {
    box(group, 7, 0.14, ANFIELD_WIDTH + 10, side * (ANFIELD_LENGTH / 2 + 3.5), -0.07, 1, apron);
  }

  const stripeWidth = ANFIELD_LENGTH / 12;
  const stripeColors = [new THREE.Color("#73a05c"), new THREE.Color("#86ae68")];
  const stripes = Array.from({ length: 12 }, (_, index) => {
    const stripe = new THREE.PlaneGeometry(stripeWidth, ANFIELD_WIDTH)
      .rotateX(-Math.PI / 2)
      .translate(-ANFIELD_LENGTH / 2 + stripeWidth * (index + 0.5), 0, 0);
    const colors = Array.from({ length: stripe.attributes.position.count }, () => stripeColors[index % 2].toArray()).flat();
    stripe.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return stripe;
  });
  const turf = surfaces.material("turf");
  turf.vertexColors = true;
  const pitch = new THREE.Mesh(mergeParts(stripes), turf);
  pitch.name = "lfc-anfield-turf";
  group.add(pitch);

  const mark = (x: number, z: number, w: number, d: number) =>
    box(group, w, 0.018, d, x, 0.014, z, white);
  const halfLength = ANFIELD_LENGTH / 2;
  const halfWidth = ANFIELD_WIDTH / 2;
  const barrier = (x: number, z: number, width: number, depth: number) => obstacles.push({
    kind: "box", height: ANFIELD_GOAL_FRAME.height, minX: ANFIELD_CENTRE.x + x - width / 2, maxX: ANFIELD_CENTRE.x + x + width / 2,
    minZ: ANFIELD_CENTRE.z + z - depth / 2, maxZ: ANFIELD_CENTRE.z + z + depth / 2,
  });
  for (const side of [-1, 1]) {
    mark(0, side * halfWidth, ANFIELD_LENGTH, 0.12);
    mark(side * halfLength, 0, 0.12, ANFIELD_WIDTH);
    for (const [depth, width] of [[16.5, 40.32], [5.5, 18.32]]) {
      mark(side * (halfLength - depth), 0, 0.12, width);
      for (const line of [-1, 1]) mark(side * (halfLength - depth / 2), line * width / 2, depth, 0.12);
    }
    mark(side * (halfLength - 11), 0, 0.24, 0.24);
  }
  const { depth: netDepth, height: goalHeight, halfWidth: goalHalfWidth, post } = ANFIELD_GOAL_FRAME;
  const goals = ANFIELD_GOALS.map(({ x, direction }, index) => {
    const front = x - ANFIELD_CENTRE.x;
    const rear = front + direction * netDepth;
    const frame = white.clone();
    for (const z of [-goalHalfWidth, goalHalfWidth]) {
      box(group, post, goalHeight, post, front, goalHeight / 2, z, frame);
      box(group, netDepth, 0.045, 0.05, (front + rear) / 2, 0.0225, z, frame);
      barrier((front + rear) / 2, z, netDepth + post, post);
    }
    box(group, post, post, goalHalfWidth * 2 + post, front, goalHeight, 0, frame);
    const net = createGoalNet(ANFIELD_GOAL_FRAME, NET_COLOR, 0.56);
    net.name = `lfc-anfield-goal-net-${index}`;
    net.rotation.y = direction * Math.PI / 2;
    net.position.x = front;
    group.add(net);
    barrier(rear, 0, 0.12, goalHalfWidth * 2);
    return { frame, net: net.material, remaining: 0 };
  });
  mark(0, 0, 0.12, ANFIELD_WIDTH);
  mark(0, 0, 0.24, 0.24);
  const circle = new THREE.Mesh(new THREE.RingGeometry(9.09, 9.21, 96), white);
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = 0.028;
  group.add(circle);

  const seatGeometry = mergeParts([
    new THREE.BoxGeometry(0.21, 0.36, 0.19).translate(0, 0.18, 0.03),
    roundedBox(SEAT_WIDTH, 0.1, SEAT_DEPTH, 0.035).translate(0, SEAT_HEIGHT - 0.05, 0),
    roundedBox(SEAT_WIDTH, 0.42, 0.08, 0.025).rotateX(-0.12).translate(0, 0.63, 0.14),
  ]);
  const distantSeatGeometry = mergeParts([
    new THREE.BoxGeometry(SEAT_WIDTH, 0.1, SEAT_DEPTH).translate(0, SEAT_HEIGHT - 0.05, 0),
    new THREE.BoxGeometry(SEAT_WIDTH, 0.42, 0.08).translate(0, 0.63, 0.14),
  ]);
  seatGeometry.computeBoundingBox();
  const seatBounds = seatGeometry.boundingBox;
  const seatMaterial = new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.04 });
  const distantSeatMaterial = new THREE.MeshLambertMaterial();
  const matrix = new THREE.Matrix4();
  const seatColours = ["#ad182d", "#b91c32", "#a3172b", "#bf2035"].map((colour) => new THREE.Color(colour));
  function* buildStand(stand: AnfieldStand) {
    const { name, yaw, width } = stand;
    const tunnel = name === "Main Stand";
    const clearance = standClearance(stand);
    const { x, z } = anfieldStandPoint(stand, 0, 0);
    const [left, right] = anfieldRowLimits(stand);
    const walkableRows = anfieldWalkableRows.find((entry) => entry.stand === stand)?.rows ?? [];
    const seatsByRow = new Map<number, { across: number; chair: Furniture }[]>();
    seatsByStand.set(stand, seatsByRow);
    const section = new THREE.Group();
    section.name = `lfc-stand-${name}`;
    section.position.set(x - ANFIELD_CENTRE.x, 0, z - ANFIELD_CENTRE.z);
    section.rotation.y = yaw;
    group.add(section);
    const columns = Math.floor(width / ANFIELD_SEAT.spacing);
    const chunks = new Map<number, { x: number; y: number; z: number; colour: THREE.Color }[]>();
    const columnChunks = Math.ceil(columns / SEAT_COLUMNS_PER_CHUNK);
    let rise = 0;
    let depth = ANFIELD_STAND_ROW.start;
    const tunnelX = ANFIELD_CENTRE.x - ANFIELD_GATE.x;
    const gap = ANFIELD_GATE.halfWidth + 0.11;
    const terrace = (h: number, d: number, y: number, at: number, material: THREE.Material, openAisle = true) => {
      // The Main Stand faces south. Its local depth runs back over the player tunnel.
      const north = ANFIELD_GATE.z - at - d / 2;
      const tunnelRoof = floorElevation("anfieldTunnel", { x: ANFIELD_GATE.x, z: north }) - ANFIELD_LEVEL + ANFIELD_TUNNEL.height + 0.16;
      const split = tunnel && north <= ANFIELD_GATE.z && north + d >= ANFIELD_TUNNEL.minZ && y - h / 2 < tunnelRoof;
      const openings = [];
      if (openAisle) openings.push([-ANFIELD_AISLE_HALF_WIDTH, ANFIELD_AISLE_HALF_WIDTH]);
      if (split) openings.push([tunnelX - gap, tunnelX + gap]);
      let left = -width / 2;
      for (const [from, to] of [...openings, [width / 2, width / 2]]) {
        const pieces = clearStandVolume({ minX: left, maxX: from, minY: y - h / 2, maxY: y + h / 2,
          minZ: at - d / 2, maxZ: at + d / 2 }, clearance);
        if (pieces.length) {
          const geometry = mergeParts(pieces.map((part) => new THREE.BoxGeometry(
            part.maxX - part.minX, part.maxY - part.minY, part.maxZ - part.minZ,
          ).translate((part.minX + part.maxX) / 2, (part.minY + part.maxY) / 2, (part.minZ + part.maxZ) / 2)));
          const mesh = new THREE.Mesh(geometry, material);
          mesh.name = "lfc-stand-terrace";
          section.add(mesh);
        }
        left = to;
      }
      return split;
    };
    terrace(0.75, 0.65, 0.375, 0, fascia);
    for (const rows of anfieldStandRows(stand)) {
      for (const row of rows) {
        const split = terrace(row.height, ANFIELD_STAND_ROW.depth, row.height / 2, row.depth, concrete);
        const chairs: { across: number; chair: Furniture }[] = [];
        const accessible = walkableRows.some(({ number }) => number === row.number);
        if (accessible) seatsByRow.set(row.number, chairs);
        for (let column = 0; column < columns; column += 1) {
          const seatX = (column - (columns - 1) / 2) * ANFIELD_SEAT.spacing;
          if (Math.abs(seatX) < ANFIELD_AISLE_HALF_WIDTH + 0.29) continue;
          if (split && Math.abs(seatX - tunnelX) < gap + 0.29) continue;
          const seatDepth = row.depth + SEAT_OFFSET;
          if (seatBounds && clearance.some((room) => volumesOverlap(room, {
            minX: seatX + seatBounds.min.x, maxX: seatX + seatBounds.max.x,
            minY: row.height + seatBounds.min.y, maxY: row.height + seatBounds.max.y,
            minZ: seatDepth + seatBounds.min.z, maxZ: seatDepth + seatBounds.max.z,
          }))) continue;
          const chunkId = Math.floor((row.number - 1) / SEAT_ROWS_PER_CHUNK) * columnChunks + Math.floor(column / SEAT_COLUMNS_PER_CHUNK);
          const colour = seatColours[(column * 11 + row.number * 17 + (column % 7) * row.number) % seatColours.length];
          const seat = { x: seatX, y: row.height, z: seatDepth, colour };
          const chunk = chunks.get(chunkId);
          if (chunk) chunk.push(seat);
          else chunks.set(chunkId, [seat]);
          if (accessible && seatX - SEAT_WIDTH / 2 > left && seatX + SEAT_WIDTH / 2 < right) {
            const seat = anfieldStandPoint(stand, seatX, seatDepth);
            const halfX = (stand.axis === "x" ? SEAT_DEPTH : SEAT_WIDTH) / 2;
            const halfZ = (stand.axis === "x" ? SEAT_WIDTH : SEAT_DEPTH) / 2;
            chairs.push({
              across: seatX,
              chair: {
                ...seat,
                yaw,
                label: `${name} · Hàng ${row.number} · Ghế ${column + 1}`,
                seat,
                height: SEAT_HEIGHT,
                seatOnly: true,
                footprint: { kind: "box", minX: seat.x - halfX, maxX: seat.x + halfX, minZ: seat.z - halfZ, maxZ: seat.z + halfZ },
              },
            });
          }
        }
        rise = row.height + ANFIELD_STAND_ROW.rise;
        depth = row.depth + ANFIELD_STAND_ROW.depth;
        yield;
      }
      terrace(0.7, 0.65, rise - 0.1, depth - 0.15, fascia);
      terrace(rise - ANFIELD_STAND_ROW.rise, ANFIELD_STAND_ROW.tierGap + 0.02,
        (rise - ANFIELD_STAND_ROW.rise) / 2, depth - ANFIELD_STAND_ROW.depth / 2 + ANFIELD_STAND_ROW.tierGap / 2, concrete);
      rise += 0.45;
      depth += ANFIELD_STAND_ROW.tierGap;
    }
    for (const seats of chunks.values()) {
      const near = new THREE.InstancedMesh(seatGeometry, seatMaterial, seats.length);
      seats.forEach(({ x, y, z, colour }, index) => {
        near.setMatrixAt(index, matrix.makeTranslation(x, y, z));
        near.setColorAt(index, colour);
      });
      near.computeBoundingBox();
      near.computeBoundingSphere();
      const far = new THREE.InstancedMesh(distantSeatGeometry, distantSeatMaterial, seats.length);
      far.instanceMatrix = near.instanceMatrix;
      far.instanceColor = near.instanceColor;
      far.computeBoundingSphere();
      near.visible = false;
      seatDetails.push({ section, near, far, bounds: near.boundingBox! });
      section.add(near, far);
      yield;
    }
    const aisle = createAnfieldAisle(stand, aisleConcrete);
    section.add(aisle.group);
    cameraFloors.push(aisle.cameraFloor);
    const deckSides = [[left, -ANFIELD_AISLE_HALF_WIDTH], [ANFIELD_AISLE_HALF_WIDTH, right]];
    const cameraDeck = new THREE.Mesh(mergeParts(walkableRows.flatMap((row) => deckSides.map(([from, to]) =>
      new THREE.PlaneGeometry(to - from, ANFIELD_STAND_ROW.depth)
        .rotateX(-Math.PI / 2).translate((from + to) / 2, row.height, row.depth),
    ))), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    cameraDeck.position.set(x, ANFIELD_LEVEL, z);
    cameraDeck.rotation.y = yaw;
    cameraDeck.visible = false;
    cameraFloors.push(cameraDeck);
    if (tunnel) {
      const length = anfieldAisleLength(stand);
      const rise = anfieldAisleRise(length);
      const rail = box(section, 0.075, 0.075, Math.hypot(length, rise), right, rise / 2 + 0.94, length / 2, fascia);
      rail.rotation.x = -Math.atan2(rise, length);
      for (let depth = 0.6; depth < length; depth += 2.5) {
        box(section, 0.07, 1, 0.07, right, anfieldAisleRise(depth) + 0.44, depth, fascia);
      }
    }
    const canopyY = anfieldCanopy(stand).height;
    box(section, width + 1, 0.64, depth * 0.67, 0, canopyY, depth * 0.7, roof).name = "lfc-stand-roof";
    const trusses: THREE.BufferGeometry[] = [];
    const beam = (a: THREE.Vector3, b: THREE.Vector3, radius: number) => {
      const geometry = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 8);
      geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      geometry.translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
      trusses.push(geometry);
    };
    for (let x = -width / 2 + 2; x < width / 2; x += 7) {
      const front = depth * 0.37;
      beam(new THREE.Vector3(x, canopyY - 0.45, front), new THREE.Vector3(x, canopyY - 0.45, depth), 0.09);
      beam(new THREE.Vector3(x, canopyY - 2, front), new THREE.Vector3(x, canopyY - 0.45, depth), 0.065);
      for (let j = 0; j < 5; j += 1) {
        const a = THREE.MathUtils.lerp(front, depth, j / 5);
        const b = THREE.MathUtils.lerp(front, depth, (j + 1) / 5);
        beam(new THREE.Vector3(x, canopyY - 2 + j * 0.31, a), new THREE.Vector3(x, canopyY - 0.45, b), 0.045);
      }
      let base = rise - 0.65;
      for (const room of clearance) {
        if (volumesOverlap(room, { minX: x - 0.14, maxX: x + 0.14, minY: base, maxY: canopyY,
          minZ: depth - 0.14, maxZ: depth + 0.14 })) base = Math.max(base, room.maxY);
      }
      if (base < canopyY) beam(new THREE.Vector3(x, base, depth), new THREE.Vector3(x, canopyY, depth), 0.14);
      yield;
    }
    const structure = new THREE.Mesh(mergeParts(trusses), steel);
    section.add(structure);
    box(section, width, 0.16, 0.22, 0, canopyY - 0.4, depth * 0.365, steel);
    for (const fraction of [-0.4, -0.28, -0.16, 0.16, 0.28, 0.4]) {
      box(section, 1.65, 0.28, 0.28, width * fraction, canopyY - 0.28, depth * 0.365 - 0.05, floodlight);
    }
    // The suite sits above the Main Stand's rear seating wall, under its roof.
    const rearHeight = tunnel ? rise - 0.65 : rise + 1.8;
    terrace(rearHeight, 0.48, rearHeight / 2, depth, concrete, false);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 2.2),
      new THREE.MeshBasicMaterial({ map: painter.sign(name.toUpperCase()), toneMapped: false }),
    );
    label.rotation.y = Math.PI;
    label.position.set(0, canopyY + 0.1, depth * 0.365 - 0.01);
    section.add(label);
    if (name === "Dalglish Stand") {
      matchBoard = createMatchBoard(painter, bannerContainer, onBoardOpen);
      matchBoard.group.rotation.y = Math.PI;
      matchBoard.group.position.set(0, canopyY - 3.7, depth * 0.365 - 0.32);
      section.add(matchBoard.group);
    }
    prepareSurfaces(section);
  }

  function* buildStands() {
    for (const stand of ANFIELD_STANDS) yield* buildStand(stand);
  }
  const construction = buildStands();
  const buildNextPart = (budgetMs = 3) => {
    const start = performance.now();
    do {
      if (construction.next().done) return true;
    } while (performance.now() - start < budgetMs);
    return false;
  };

  // Corner flags and recessed perimeter advertising establish pitch scale.
  for (const x of [-halfLength, halfLength]) {
    for (const z of [-halfWidth, halfWidth]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 1.5, 16), white);
      pole.position.set(x, 0.75, z);
      group.add(pole);
      box(group, 0.3, 0.24, 0.012, x + 0.15, 1.37, z, fascia);
      const arc = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.06, 32, 1, x < 0 ? (z < 0 ? 0 : Math.PI / 2) : (z < 0 ? -Math.PI / 2 : Math.PI), Math.PI / 2), white);
      arc.rotation.x = -Math.PI / 2;
      arc.position.set(x, 0.025, z);
      group.add(arc);
    }
  }
  const ad = new THREE.MeshStandardMaterial({ map: painter.banner(), roughness: 0.55, emissive: "#711328", emissiveIntensity: 0.18 });
  for (let x = -halfLength + 4; x < halfLength; x += 8) {
    box(group, 7.7, 0.65, 0.12, x, 0.34, halfWidth + 3.9, ad);
  }
  prepareSurfaces(group);
  if (!staged) while (!buildNextPart()) { /* Finish the bowl for synchronous callers. */ }
  const goalTint = white.color.clone();
  const updateGoal = ({ frame, net, remaining }: (typeof goals)[number]) => {
    const glow = Math.min(1, remaining / 0.65);
    frame.color.copy(goalTint).lerp(GOAL_COLOR, glow);
    net.color.copy(NET_COLOR).lerp(GOAL_COLOR, glow);
    net.opacity = 0.56 + glow * 0.4;
  };
  return {
    group,
    obstacles,
    buildNextPart,
    seatNear: (position: Vec2) => {
      const spot = anfieldStandAt(position);
      if (!spot?.row) return null;
      const chairs = seatsByStand.get(spot.stand)?.get(spot.row.number) ?? [];
      let distance = 0.83;
      let closest: Furniture | null = null;
      for (const { across, chair } of chairs) {
        const range = Math.abs(spot.across - across);
        if (range >= distance) continue;
        closest = chair;
        distance = range;
      }
      return closest;
    },
    cameraFloors,
    dispose: () => {
      matchBoard?.dispose();
      if (seatDetails.length === 0) {
        seatGeometry.dispose();
        distantSeatGeometry.dispose();
        seatMaterial.dispose();
        distantSeatMaterial.dispose();
      }
    },
    celebrate: (index: number) => { goals[index].remaining = 1.4; },
    hideBanner: () => matchBoard?.hideBanner(),
    openMatchBoard: () => matchBoard?.open(),
    hitMatchBoard: (raycaster: THREE.Raycaster) => {
      if (!matchBoard || !group.visible) return null;
      const far = raycaster.far;
      raycaster.far = 215;
      const hit = raycaster.intersectObject(matchBoard.screen, false)[0] ?? null;
      raycaster.far = far;
      return hit;
    },
    update: (dt: number, camera: THREE.Camera, seatRange: number, bannerVisible = true) => {
      matchBoard?.update(camera, bannerVisible);
      let currentStand: THREE.Group | undefined;
      for (const { section, near, far, bounds } of seatDetails) {
        if (section !== currentStand) {
          section.worldToLocal(cameraInStand.copy(camera.position));
          currentStand = section;
        }
        // The hysteresis keeps a batch from switching repeatedly near the cutoff.
        near.visible = seatRange > 0 && bounds.distanceToPoint(cameraInStand) < seatRange + (near.visible ? 2 : -2);
        far.visible = !near.visible;
      }
      for (const goal of goals) {
        if (!goal.remaining) continue;
        goal.remaining = Math.max(0, goal.remaining - dt);
        updateGoal(goal);
      }
    },
    setLighting: (daylight: number, floodlightLevel: number) => {
      goalTint.copy(white.color);
      goals.forEach(updateGoal);
      seatMaterial.envMapIntensity = THREE.MathUtils.lerp(0.45, 0.85, daylight);
      turf.color.setScalar(THREE.MathUtils.lerp(0.72, 1, daylight));
      floodlight.color.copy(lampOff).lerp(lampOn, floodlightLevel);
    },
  };
};
