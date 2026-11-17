import * as THREE from "three";

import { ANFIELD_GATE, ANFIELD_LEVEL, ANFIELD_STAIR_FLIGHT, ANFIELD_TUNNEL, floorElevation, LOWER_ELEVATION } from "./layout";
import type { Surfaces } from "./surfaces";
import type { Painter } from "./textures";

export const createAnfieldTunnel = (painter: Painter, surfaces: Surfaces) => {
  const group = new THREE.Group();
  group.name = "lfc-anfield-tunnel";
  const { minX, maxX, minZ, maxZ, height } = ANFIELD_TUNNEL;
  const { x } = ANFIELD_GATE;
  const { top, bottom, steps } = ANFIELD_STAIR_FLIGHT;
  const width = maxX - minX;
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

  return { group, lamps };
};
