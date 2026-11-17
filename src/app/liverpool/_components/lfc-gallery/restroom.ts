import * as THREE from "three";

import { roundedBox } from "./surfaces";
import type { Surfaces } from "./surfaces";
import type { Painter } from "./textures";
import type { Furniture, Obstacle, RestroomPrompt, Vec2 } from "./type";

const WC = { minX: 10.6, maxX: 14.3, minZ: 12.6, maxZ: 16.2 };
const HINGE = { x: 12.1, z: WC.maxZ };
const DOOR_WIDTH = 1.15;
const OPEN_ANGLE = Math.PI / 2;

export const createRestroom = (surfaces: Surfaces, painter: Painter) => {
  const group = new THREE.Group();
  group.name = "lfc-private-restroom";
  const obstacles: Obstacle[] = [];
  const tile = surfaces.material("tile", "#e7dfd3", 1.5);
  const ceiling = surfaces.material("plaster", "#e7e3d9", 2);
  const wood = surfaces.material("wood", "#b69a77", 1.5);
  const chrome = new THREE.MeshStandardMaterial({ color: "#d6dce0", metalness: 0.95, roughness: 0.19 });
  const ceramic = new THREE.MeshPhysicalMaterial({ color: "#f3f1e9", roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.12 });
  const dark = new THREE.MeshStandardMaterial({ color: "#343c40", roughness: 0.7 });
  const water = new THREE.MeshPhysicalMaterial({ color: "#b7d3d8", roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.7 });
  const place = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, parent = group) =>
    place(roundedBox(w, h, d, 0.018), material, x, y, z, parent);
  const block = (x: number, z: number, w: number, d: number) => {
    const obstacle: Obstacle = { kind: "box", minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 };
    obstacles.push(obstacle);
    return obstacle;
  };
  const wall = (w: number, d: number, x: number, z: number) => {
    box(w, 2.75, d, x, 1.375, z, tile);
    block(x, z, w, d);
  };
  wall(0.13, WC.maxZ - WC.minZ, WC.maxX, (WC.minZ + WC.maxZ) / 2);
  wall(HINGE.x - WC.minX, 0.13, (HINGE.x + WC.minX) / 2, WC.maxZ);
  wall(WC.maxX - HINGE.x - DOOR_WIDTH, 0.13, (WC.maxX + HINGE.x + DOOR_WIDTH) / 2, WC.maxZ);
  box(3.7, 0.06, 3.6, 12.45, 0.03, 14.4, tile);
  box(3.7, 0.12, 3.6, 12.45, 2.81, 14.4, ceiling);
  box(3.7, 2.75, 0.035, 12.45, 1.375, WC.minZ + 0.045, tile);
  box(0.035, 2.75, 3.6, WC.minX + 0.045, 1.375, 14.4, tile);
  box(DOOR_WIDTH, 0.48, 0.13, HINGE.x + DOOR_WIDTH / 2, 2.51, HINGE.z, tile);
  for (const x of [HINGE.x - 0.035, HINGE.x + DOOR_WIDTH + 0.035]) {
    box(0.075, 2.3, 0.18, x, 1.15, HINGE.z, chrome);
  }
  box(DOOR_WIDTH + 0.14, 0.075, 0.18, HINGE.x + DOOR_WIDTH / 2, 2.3, HINGE.z, chrome);
  const door = new THREE.Group();
  door.name = "lfc-wc-door";
  door.position.set(HINGE.x, 0, HINGE.z);
  group.add(door);
  box(DOOR_WIDTH - 0.025, 2.25, 0.065, DOOR_WIDTH / 2, 1.14, 0, wood, door);
  for (const side of [-1, 1]) {
    box(0.04, 0.22, 0.025, DOOR_WIDTH - 0.16, 1.06, side * 0.047, chrome, door);
    box(0.15, 0.025, 0.04, DOOR_WIDTH - 0.21, 1.07, side * 0.08, chrome, door);
  }
  for (const y of [0.3, 1.1, 1.95]) place(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 16), chrome, 0, y, 0, door);
  const latch = box(0.09, 0.035, 0.025, DOOR_WIDTH - 0.17, 0.86, -0.055, chrome, door);
  const indicator = new THREE.MeshStandardMaterial({ color: "#57a174", roughness: 0.45 });
  place(new THREE.CircleGeometry(0.035, 24), indicator, DOOR_WIDTH - 0.17, 0.87, 0.035, door);
  const plaque = place(new THREE.PlaneGeometry(0.4, 0.12), new THREE.MeshBasicMaterial({ map: painter.sign("WC"), toneMapped: false }), DOOR_WIDTH / 2, 1.72, 0.036, door);
  plaque.name = "lfc-wc-sign";
  const doorObstacle = block(HINGE.x + DOOR_WIDTH / 2, HINGE.z, DOOR_WIDTH, 0.09);

  const toiletX = 11.55;
  const toiletZ = 13.65;
  const bowl = new THREE.LatheGeometry([
    new THREE.Vector2(0.13, 0.08), new THREE.Vector2(0.16, 0.13),
    new THREE.Vector2(0.16, 0.25), new THREE.Vector2(0.27, 0.35),
    new THREE.Vector2(0.29, 0.43), new THREE.Vector2(0.27, 0.46),
    new THREE.Vector2(0.23, 0.44), new THREE.Vector2(0.19, 0.34),
    new THREE.Vector2(0.1, 0.26), new THREE.Vector2(0.08, 0.24),
  ], 64);
  place(bowl, ceramic, toiletX, 0.06, toiletZ).scale.z = 1.3;
  const rim = place(new THREE.TorusGeometry(0.252, 0.026, 12, 64), ceramic, toiletX, 0.525, toiletZ);
  rim.rotation.x = Math.PI / 2;
  rim.scale.y = 1.3;
  box(0.37, 0.08, 0.46, toiletX, 0.1, toiletZ - 0.07, ceramic);
  box(0.45, 0.49, 0.19, toiletX, 0.66, toiletZ - 0.4, ceramic);
  box(0.47, 0.045, 0.21, toiletX, 0.925, toiletZ - 0.4, ceramic);
  place(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 24), chrome, toiletX + 0.1, 0.953, toiletZ - 0.4);
  box(0.47, 0.53, 0.045, toiletX, 0.79, toiletZ - 0.25, ceramic);
  const waterSurface = place(new THREE.CircleGeometry(0.125, 48), water, toiletX, 0.335, toiletZ);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.scale.y = 1.25;
  const footprint = block(toiletX, toiletZ - 0.12, 0.6, 0.87);
  const furniture: Furniture = {
    label: "Bồn cầu", x: toiletX, z: toiletZ, height: 0.54, yaw: Math.PI,
    seat: { x: toiletX, z: toiletZ + 0.02 }, footprint, seatOnly: true,
  };
  // Basin with an open porcelain interior, a waste and a curved mixer tap.
  box(0.88, 0.6, 0.56, 13.3, 0.52, 13.04, wood);
  block(13.3, 13.04, 0.88, 0.56);
  const basin = place(new THREE.LatheGeometry([
    new THREE.Vector2(0.1, 0), new THREE.Vector2(0.24, 0.06), new THREE.Vector2(0.34, 0.16),
    new THREE.Vector2(0.33, 0.19), new THREE.Vector2(0.29, 0.17), new THREE.Vector2(0.16, 0.04), new THREE.Vector2(0.03, 0.035),
  ], 64), ceramic, 13.3, 0.84, 13.08);
  basin.scale.z = 0.75;
  const tap = new THREE.CatmullRomCurve3([
    new THREE.Vector3(13.3, 0.9, 12.84), new THREE.Vector3(13.3, 1.21, 12.84),
    new THREE.Vector3(13.3, 1.24, 13.02), new THREE.Vector3(13.3, 1.17, 13.1),
  ]);
  place(new THREE.TubeGeometry(tap, 32, 0.019, 12, false), chrome, 0, 0, 0);
  box(0.86, 0.9, 0.035, 13.3, 1.7, 12.72, chrome);
  box(0.8, 0.84, 0.02, 13.3, 1.7, 12.744, new THREE.MeshStandardMaterial({ color: "#b5cbd3", metalness: 1, roughness: 0.035 }));
  box(0.09, 0.17, 0.09, 13.65, 1.02, 12.99, dark);
  const paper = place(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 32), ceramic, 10.83, 0.73, 13.9);
  paper.rotation.z = Math.PI / 2;
  box(0.04, 0.12, 0.14, 10.72, 0.75, 13.9, chrome);
  box(0.014, 0.16, 0.11, 10.85, 0.64, 13.95, ceramic);
  place(new THREE.CylinderGeometry(0.13, 0.1, 0.32, 32), chrome, 13.92, 0.22, 13.1);

  let angle = 0;
  let target = 0;
  let locked = false;
  const inside = ({ x, z }: Vec2) => x > WC.minX && x < WC.maxX && z > WC.minZ && z < WC.maxZ - 0.12;
  const nearDoor = ({ x, z }: Vec2) => x > HINGE.x - 0.45 && x < HINGE.x + DOOR_WIDTH + 0.6 && Math.abs(z - HINGE.z) < 1.5;
  const updateObstacle = () => {
    if (doorObstacle.kind !== "box") return;
    doorObstacle.minX = HINGE.x - 0.05;
    doorObstacle.maxX = HINGE.x + Math.cos(angle) * DOOR_WIDTH + 0.05;
    doorObstacle.minZ = HINGE.z - Math.sin(angle) * DOOR_WIDTH - 0.05;
    doorObstacle.maxZ = HINGE.z + 0.05;
  };
  return {
    group, obstacles, furniture, inside,
    prompt: (position: Vec2): RestroomPrompt | null => {
      if (!inside(position) && !nearDoor(position)) return null;
      const closed = angle < 0.01 && target === 0;
      return { inside: inside(position), locked, open: target > 0, moving: Math.abs(target - angle) > 0.01, canLock: inside(position) && closed };
    },
    interact: (action: "door" | "lock", position: Vec2) => {
      if (!inside(position) && !nearDoor(position)) return;
      if (action === "lock") {
        if (!inside(position) || angle > 0.01 || target !== 0) return;
        locked = !locked;
        latch.rotation.z = locked ? Math.PI / 2 : 0;
        indicator.color.set(locked ? "#bb2e3c" : "#57a174");
      } else if (!locked) target = target === 0 ? OPEN_ANGLE : 0;
    },
    reset: () => {
      locked = false;
      latch.rotation.z = 0;
      indicator.color.set("#57a174");
      target = angle = 0;
      door.rotation.y = 0;
      updateObstacle();
    },
    update: (dt: number, position: Vec2) => {
      const next = THREE.MathUtils.damp(angle, target, 7, dt);
      if (Math.abs(next - angle) < 0.0001) return;
      const dx = Math.cos(next) * DOOR_WIDTH;
      const dz = -Math.sin(next) * DOOR_WIDTH;
      const projection = THREE.MathUtils.clamp(((position.x - HINGE.x) * dx + (position.z - HINGE.z) * dz) / (DOOR_WIDTH * DOOR_WIDTH), 0, 1);
      // Stop the leaf before it intersects the visitor, including while closing.
      if (Math.hypot(position.x - HINGE.x - projection * dx, position.z - HINGE.z - projection * dz) < 0.36) return;
      angle = Math.abs(next - target) < 0.002 ? target : next;
      door.rotation.y = angle;
      updateObstacle();
    },
  };
};
