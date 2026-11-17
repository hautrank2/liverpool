import * as THREE from "three";

import {
  ANFIELD_AISLE_HALF_WIDTH,
  ANFIELD_LEVEL,
  anfieldAisleLength,
  anfieldAisleRise,
  anfieldStandPoint,
} from "./layout";
import type { AnfieldStand } from "./layout";

export const createAnfieldAisle = (stand: AnfieldStand, concrete: THREE.Material) => {
  const group = new THREE.Group();
  const length = anfieldAisleLength(stand);
  const steps = Math.ceil(length / 0.28);
  const tread = length / steps;
  const rise = anfieldAisleRise(tread);
  const width = ANFIELD_AISLE_HALF_WIDTH * 2;
  const stair = new THREE.InstancedMesh(new THREE.BoxGeometry(width, rise + 0.05, tread), concrete, steps);
  const matrix = new THREE.Matrix4();
  const stepShade = [new THREE.Color("#ffffff"), new THREE.Color("#d9d3d1")];
  for (let index = 0; index < steps; index += 1) {
    const depth = (index + 0.5) * tread;
    stair.setMatrixAt(index, matrix.makeTranslation(0, anfieldAisleRise(depth) - (rise + 0.05) / 2, depth));
    stair.setColorAt(index, stepShade[index % 2]);
  }
  group.add(stair);

  const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.7, 0.18), concrete);
  top.position.set(0, anfieldAisleRise(length) + 0.35, length);
  group.add(top);

  // Raycast a single slope for the chase camera in place of the instanced steps.
  const height = anfieldAisleRise(length);
  const cameraFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(width, Math.hypot(length, height)),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
  );
  const midpoint = anfieldStandPoint(stand, 0, length / 2);
  cameraFloor.position.set(midpoint.x, ANFIELD_LEVEL + height / 2, midpoint.z);
  cameraFloor.rotation.set(-Math.PI / 2 - Math.atan2(height, length), stand.yaw, 0, "YXZ");
  cameraFloor.visible = false;
  return { group, cameraFloor };
};
