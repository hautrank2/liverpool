import * as THREE from "three";

import { ANFIELD_GATE, ANFIELD_LEVEL, ANFIELD_STAIR_FLIGHT, ANFIELD_TUNNEL, floorElevation, LOWER_ELEVATION } from "./layout";
import type { Surfaces } from "./surfaces";
import type { Painter } from "./textures";
import type { Obstacle } from "./type";

export const createAnfieldTunnel = (painter: Painter, surfaces: Surfaces) => {
  const group = new THREE.Group();
  group.name = "lfc-anfield-tunnel";
  const { minX, maxX, minZ, maxZ, height } = ANFIELD_TUNNEL;
  const { x } = ANFIELD_GATE;
  const { top, bottom, steps } = ANFIELD_STAIR_FLIGHT;
  const width = maxX - minX;
  const obstacles: Obstacle[] = [];
  const finish = (color: string, roughness = 0.86) => new THREE.MeshStandardMaterial({ color, roughness });
  const plaster = surfaces.material("plaster", "#b4ada5", 2);
  const roof = finish("#302c35");
  const concrete = surfaces.material("concrete", "#c8bfb0", 2);
  const edge = finish("#e1c396");
  const rail = finish("#a88964", 0.45);
  const trim = finish("#8e1a2e");
  const glow = new THREE.MeshBasicMaterial({ color: "#fff2dc", toneMapped: false });
  const floor = (z: number) => floorElevation("anfieldTunnel", { x, z });

  const box = (w: number, h: number, d: number, cx: number, y: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(cx, y, z);
    group.add(mesh);
    return mesh;
  };
  const panel = (from: number, to: number, w: number, h: number, cx: number, y: number, material: THREE.Material) => {
    const depth = to - from;
    const grade = (floor(to) - floor(from)) / depth;
    const z = (from + to) / 2;
    const mesh = box(w, h, depth, cx, floor(z) + y, z, material);
    if (grade !== 0) mesh.geometry.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, grade));
  };
  for (const [from, to] of [[minZ, top], [top, bottom], [bottom, maxZ]]) {
    panel(from, to, width + 0.18, 0.16, x, height + 0.08, roof);
    for (const side of [-1, 1]) {
      const wallX = x + side * width / 2;
      panel(from, to, 0.12, height, wallX, height / 2, plaster);
      panel(from, to, 0.055, 0.055, wallX - side * 0.11, 0.94, rail);
    }
  }
  panel(minZ, top, width, 0.16, x, -0.08, concrete);
  panel(bottom, maxZ, width, 0.16, x, -0.08, concrete);

  const tread = (bottom - top) / steps;
  const rise = (LOWER_ELEVATION - ANFIELD_LEVEL) / steps;
  const treads = new THREE.InstancedMesh(new THREE.BoxGeometry(width, rise + 0.06, tread), concrete, steps);
  const edges = new THREE.InstancedMesh(new THREE.BoxGeometry(width - 0.18, 0.009, 0.045), edge, steps);
  const matrix = new THREE.Matrix4();
  for (let index = 0; index < steps; index += 1) {
    const z = top + (index + 0.5) * tread;
    const y = floor(z);
    treads.setMatrixAt(index, matrix.makeTranslation(x, y - (rise + 0.06) / 2, z));
    edges.setMatrixAt(index, matrix.makeTranslation(x, y + 0.006, z + tread / 2 - 0.04));
  }
  group.add(treads, edges);

  const lamps = [minZ + 0.7, minZ + 3.7, minZ + 6.9, minZ + 10.1, maxZ - 1.2].map((z) => {
    const y = floor(z) + height - 0.2;
    box(1.55, 0.045, 0.17, x, y + 0.16, z, glow);
    return new THREE.Vector3(x, y, z);
  });

  for (const side of [-1, 1]) {
    box(0.16, height, 0.16, x + side * width / 2, ANFIELD_LEVEL + height / 2, maxZ, trim);
  }
  box(width + 0.16, 0.44, 0.17, x, ANFIELD_LEVEL + height + 0.2, maxZ, trim);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.3, 0.33),
    new THREE.MeshBasicMaterial({ map: painter.sign("TẦNG DƯỚI"), toneMapped: false }));
  sign.position.set(x, ANFIELD_LEVEL + height + 0.2, maxZ + 0.091);
  group.add(sign);

  // A thick stadium frontage surrounds a real opening, rather than a floating frame.
  const brick = surfaces.material("concrete", "#8a453a", 1);
  const mortar = surfaces.material("concrete", "#a18b76", 1);
  const coping = surfaces.material("concrete", "#c9c2ae", 1);
  const wallTop = 5.25;
  const wallMinX = x - 11;
  const wallMaxX = x + 9;
  const wallZ = maxZ + 0.06;
  const portal = new THREE.Group();
  portal.name = "anfield-stadium-entrance-wall";
  group.add(portal);
  const wall = (from: number, to: number, bottom: number, top: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(to - from, top - bottom, 0.65), mortar);
    mesh.position.set((from + to) / 2, ANFIELD_LEVEL + (top + bottom) / 2, wallZ);
    portal.add(mesh);
  };
  wall(wallMinX, minX, 0, wallTop);
  wall(maxX, wallMaxX, 0, wallTop);
  wall(minX, maxX, height, wallTop);
  const bricks: THREE.Matrix4[] = [];
  const brickMatrix = new THREE.Matrix4();
  for (let row = 0; row < 23; row += 1) {
    const y = 0.12 + row * 0.225;
    for (let column = 0; column < 38; column += 1) {
      const cx = wallMinX + 0.28 + column * 0.52 + (row % 2) * 0.25;
      if (cx + 0.25 > wallMaxX || (cx + 0.25 > minX && cx - 0.25 < maxX && y < height + 0.11)) continue;
      bricks.push(brickMatrix.makeTranslation(cx, ANFIELD_LEVEL + y, wallZ + 0.34).clone());
    }
  }
  const masonry = new THREE.InstancedMesh(new THREE.BoxGeometry(0.49, 0.2, 0.08), brick, bricks.length);
  masonry.name = "anfield-entrance-brickwork";
  bricks.forEach((matrix, index) => masonry.setMatrixAt(index, matrix));
  portal.add(masonry);
  for (const cx of [wallMinX + 0.25, minX - 0.2, maxX + 0.2, wallMaxX - 0.25]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.4, wallTop + 0.2, 0.9), coping);
    pillar.position.set(cx, ANFIELD_LEVEL + (wallTop + 0.2) / 2, wallZ + 0.04);
    portal.add(pillar);
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(wallMaxX - wallMinX + 0.3, 0.22, 0.94), coping);
  cap.position.set((wallMinX + wallMaxX) / 2, ANFIELD_LEVEL + wallTop + 0.11, wallZ);
  portal.add(cap);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(7, 1.18, 0.16), trim);
  plaque.position.set(x, ANFIELD_LEVEL + 4.45, wallZ + 0.5);
  portal.add(plaque);
  const identity = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.95),
    new THREE.MeshBasicMaterial({ map: painter.sign("THIS IS ANFIELD"), toneMapped: false }));
  identity.position.set(x, ANFIELD_LEVEL + 4.45, wallZ + 0.59);
  portal.add(identity);
  for (const [from, to] of [[wallMinX, minX], [maxX, wallMaxX]]) {
    obstacles.push({ kind: "box", height: wallTop, minX: from, maxX: to, minZ: wallZ - 0.325, maxZ: wallZ + 0.325 });
  }
  return { group, lamps, obstacles };
};
