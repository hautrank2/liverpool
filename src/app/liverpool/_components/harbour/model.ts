import * as THREE from "three";
import type { Obstacle } from "../lfc-gallery/type";

const STONE = "#bcb09c";
const IRON = "#24343d";
const WARM = "#ffd49a";
const noise = (index: number) => { const value = Math.sin(index * 12.9898) * 43758.5453; return value - Math.floor(value); };

/** Shared geometry and instancing keep the detailed waterfront inexpensive to draw. */
export const createHarbourModel = (daylight: number, font = "sans-serif") => {
  const group = new THREE.Group();
  group.name = "liverpool-waterfront";
  const obstacles: Obstacle[] = [];
  // Camera rays use simple solids instead of testing thousands of instanced details.
  const cameraBlockers = new THREE.Group();
  cameraBlockers.name = "harbour-camera-blockers";
  const cameraMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const cameraBox = (x: number, y: number, z: number, w: number, h: number, d: number, solid = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cameraMaterial);
    mesh.position.set(x, y, z);
    cameraBlockers.add(mesh);
    if (solid) obstacles.push({ kind: "box", minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, height: y + h / 2 });
  };
  const geometries = {
    box: new THREE.BoxGeometry(),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
    sphere: new THREE.SphereGeometry(0.5, 10, 7),
    ring: new THREE.TorusGeometry(0.5, 0.11, 6, 24),
  };
  const materials = new Map<string, THREE.Material>();
  const batches: { parent: THREE.Group; shape: keyof typeof geometries; color: string; matrices: THREE.Matrix4[] }[] = [];
  const transform = new THREE.Object3D();
  const material = (color: string) => {
    let result = materials.get(color);
    if (!result) {
      result = color === WARM ? new THREE.MeshBasicMaterial({ color, toneMapped: false })
        : new THREE.MeshStandardMaterial({ color, roughness: color === IRON ? 0.55 : 0.88, metalness: color === IRON ? 0.45 : 0 });
      materials.set(color, result);
    }
    return result;
  };
  const builder = (parent: THREE.Group) => {
    const own = new Map<string, (typeof batches)[number]>();
    const part = (shape: keyof typeof geometries, color: string, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) => {
      const key = `${shape}:${color}`;
      let batch = own.get(key);
      if (!batch) { batch = { parent, shape, color, matrices: [] }; own.set(key, batch); batches.push(batch); }
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.rotation.set(rx, ry, rz);
      transform.updateMatrix();
      batch.matrices.push(transform.matrix.clone());
    };
    const box = (color: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => part("box", color, x, y, z, w, h, d, 0, yaw);
    const cylinder = (color: string, x: number, y: number, z: number, diameter: number, height: number) => part("cylinder", color, x, y, z, diameter, height, diameter);
    const beam = (color: string, a: number[], b: number[], diameter = 0.08) => {
      const from = new THREE.Vector3(...a as [number, number, number]);
      const to = new THREE.Vector3(...b as [number, number, number]);
      const direction = to.clone().sub(from);
      transform.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
      const rotation = new THREE.Euler().setFromQuaternion(transform.quaternion);
      const middle = from.add(to).multiplyScalar(0.5);
      part("cylinder", color, middle.x, middle.y, middle.z, diameter, direction.length(), diameter, rotation.x, rotation.y, rotation.z);
    };
    return { part, box, cylinder, beam };
  };
  const { part, box, cylinder, beam } = builder(group);
  const label = (text: string, width: number, height: number, x: number, y: number, z: number, yaw = 0, background = "#172733") => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048; canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is unavailable");
    ctx.fillStyle = background; ctx.fillRect(0, 0, 2048, 512);
    ctx.strokeStyle = "#d7bf87"; ctx.lineWidth = 10; ctx.strokeRect(18, 18, 2012, 476);
    ctx.fillStyle = "#fff0cd"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `700 210px ${font}`; ctx.fillText(text, 1024, 270, 1880);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    mesh.position.set(x, y, z); mesh.rotation.y = yaw; group.add(mesh);
    return mesh;
  };

  // Granite quay, contrasting paving, curb stones and a working dock edge.
  box("#706f67", 0, -0.45, 0, 100, 0.9, 30);
  box("#4b5a60", 0, -0.75, -15, 100, 1.55, 0.85);
  for (let row = 0; row < 14; row += 1) {
    for (let column = 0; column < 66; column += 1) {
      const x = -49.5 + column * 1.51 + (row % 2) * 0.75;
      box(["#9d9a8c", "#aaa597", "#92968d", "#b2ac9a"][Math.floor(noise(row * 70 + column) * 4)], x, 0.015, -14 + row * 1.5, 1.48, 0.04, 1.46);
    }
  }
  box("#303e48", 0, 0.035, 9, 100, 0.06, 7);
  for (let x = -48; x <= 48; x += 2.4) {
    box(STONE, x, 0.045, -14.45, 2.37, 0.12, 0.65);
    box("#d4bd92", x, 0.075, 5.65, 2.37, 0.12, 0.22);
    box("#c2bda5", x, 0.071, 9, 0.9, 0.014, 0.1);
  }
  for (let x = -47; x <= 47; x += 2.8) {
    cylinder(IRON, x, 0.59, -14.1, 0.1, 1.18);
    part("sphere", IRON, x, 1.21, -14.1, 0.16, 0.16, 0.16);
    if (Math.abs(x) > 6) for (const y of [0.39, 1.03]) box(IRON, x + 1.4, y, -14.1, 2.8, 0.055, 0.055);
    cylinder("#4b4740", x, 0.22, -13, 0.25, 0.44);
    cylinder(IRON, x, 0.43, -13, 0.36, 0.1);
  }
  for (const x of [-38, -25, -12, 12, 25, 38]) {
    obstacles.push({ kind: "box", minX: x - 1.12, maxX: x + 1.12, minZ: -8, maxZ: -7.12, height: 1.12 });
    obstacles.push({ kind: "circle", x: x - 2.2, z: -8, r: 0.5, height: 1.05 });
    obstacles.push({ kind: "circle", x: x + 2, z: -7.7, r: 0.3, height: 0.9 });
    obstacles.push({ kind: "circle", x, z: -10.6, r: 0.22, height: 4.6 });
    // Cast-iron lanterns with glass, cap, finial and bases.
    cylinder(IRON, x, 0.15, -10.6, 0.4, 0.3);
    cylinder(IRON, x, 1.9, -10.6, 0.11, 3.5);
    box(IRON, x, 3.64, -10.6, 0.5, 0.08, 0.5);
    box(WARM, x, 3.91, -10.6, 0.32, 0.48, 0.32);
    for (const dx of [-0.22, 0.22]) for (const dz of [-0.22, 0.22]) box(IRON, x + dx, 3.9, -10.6 + dz, 0.045, 0.57, 0.045);
    box(IRON, x, 4.23, -10.6, 0.56, 0.1, 0.56);
    part("sphere", IRON, x, 4.36, -10.6, 0.15, 0.19, 0.15);
    // Slatted benches face the river, leaving the central path unobstructed.
    for (let plank = 0; plank < 5; plank += 1) box("#8b6545", x, 0.48, -7.8 + plank * 0.11, 2.2, 0.075, 0.09);
    for (let plank = 0; plank < 3; plank += 1) box("#a07952", x, 0.76 + plank * 0.13, -7.22, 2.2, 0.1, 0.07);
    for (const dx of [-0.85, 0.85]) { box(IRON, x + dx, 0.25, -7.5, 0.09, 0.5, 0.65); box(IRON, x + dx, 0.79, -7.2, 0.06, 0.74, 0.06); }
    cylinder(IRON, x + 2, 0.45, -7.7, 0.55, 0.9);
    cylinder("#69766a", x - 2.2, 0.27, -8, 0.9, 0.55);
    for (let n = 0; n < 7; n += 1) part("sphere", ["#405b43", "#5c734b"][n % 2], x - 2.2 + Math.cos(n * 2.4) * 0.26, 0.68 + noise(n) * 0.2, -8 + Math.sin(n * 2.4) * 0.26, 0.6, 0.65, 0.6);
  }
  for (const x of [-18, 19]) {
    part("ring", "#ce6540", x, 1.05, -14.04, 0.7, 0.7, 0.7);
    box(STONE, x, 0.35, -13.9, 0.12, 0.7, 0.12);
  }
  // Timber landing stage, striped mooring poles and dock fenders.
  box("#493e35", -5, -0.3, -20.5, 5, 0.38, 11);
  for (let z = -25.7; z < -15; z += 0.32) box("#9c7a52", -5, -0.085, z, 4.9, 0.055, 0.29);
  for (const x of [-7.3, -2.7]) for (const z of [-16, -20, -25]) {
    cylinder("#433d36", x, -0.8, z, 0.3, 2.3);
    cylinder(STONE, x, 0.43, z, 0.33, 0.22);
    part("ring", IRON, x, -0.55, z, 0.75, 0.75, 0.75, 0, Math.PI / 2);
  }
  label("MERSEY FERRIES", 3.5, 0.7, -5, 1.55, -15.4);
  for (const x of [-6.65, -3.35]) cylinder(IRON, x, 0.77, -15.4, 0.08, 1.55);

  // Albert Dock style warehouse fronts: deep reveals, arches and pitched roofs.
  for (const [building, x] of [-40, -27, -14, 14, 27, 40].entries()) {
    const height = 8.8 + (building % 3) * 1.1;
    cameraBox(x, height / 2, 21.5, 12.4, height, 12, true);
    box("#743e35", x, height / 2, 21.5, 12.4, height, 12);
    box("#a08066", x, 0.55, 15.38, 12.6, 1.1, 0.35);
    for (const y of [3.1, 5.9, height - 0.2]) box("#b19575", x, y, 15.35, 12.65, 0.19, 0.3);
    for (let row = 0; row < Math.floor(height / 0.28); row += 1) for (let col = 0; col < 24; col += 1) {
      if (noise(row * 24 + col + building) > 0.27) continue;
      box(["#915044", "#a45e49", "#643b34"][col % 3], x - 5.9 + col * 0.51 + (row % 2) * 0.25, 0.3 + row * 0.28, 15.48, 0.47, 0.23, 0.05);
    }
    for (let col = -3; col <= 3; col += 1) {
      const wx = x + col * 1.6;
      for (let row = 0; row < 3; row += 1) {
        const wy = 1.65 + row * 2.65;
        box(STONE, wx, wy, 15.23, 1.16, 1.9, 0.28);
        box(daylight < 0.4 && (row + col + building) % 3 !== 0 ? "#dca965" : "#344c59", wx, wy + 0.03, 15.06, 0.88, 1.61, 0.06);
        box(IRON, wx, wy, 15.01, 0.05, 1.65, 0.06);
        box(IRON, wx, wy + 0.12, 15.01, 0.9, 0.055, 0.06);
        box(STONE, wx, wy - 0.9, 15.02, 1.3, 0.12, 0.4);
      }
    }
    for (const side of [-1, 1]) part("box", "#3d4146", x, height + 0.65, 21.5 + side * 3.1, 12.9, 0.18, 6.5, side * 0.21);
    for (const dx of [-4.7, 4.7]) { box("#955343", x + dx, height + 1.1, 24, 0.7, 2.3, 0.85); box(STONE, x + dx, height + 2.26, 24, 0.87, 0.16, 1); }
    if (Math.abs(x) > 20) label(building % 2 ? "ROYAL ALBERT DOCK" : "LIVERPOOL WAREHOUSE", 8, 0.75, x, 3.4, 15, Math.PI);
  }

  // A substantial stadium boundary wall and an open, recessed gate.
  const gate = new THREE.Group(); gate.name = "anfield-harbour-gateway"; group.add(gate);
  const gateBuild = builder(gate);
  for (const side of [-1, 1]) {
    cameraBox(side * 5.5, 3.1, 14.5, 6.6, 6.2, 0.9, true);
    cameraBox(side * 2.23, 2.25, 19, 0.4, 4.5, 10, true);
  }
  cameraBox(0, 5.45, 14.5, 4.3, 1.5, 0.9);
  cameraBox(0, 4.58, 19, 4.5, 0.24, 10);
  cameraBox(0, 2.25, 24, 4.5, 4.5, 0.4);
  cameraBlockers.updateMatrixWorld(true);
  for (const side of [-1, 1]) {
    gateBuild.box("#754137", side * 5.5, 3.1, 14.5, 6.6, 6.2, 0.9);
    for (let row = 0; row < 23; row += 1) for (let col = 0; col < 13; col += 1) {
      gateBuild.box(["#95513f", "#a25a45", "#864636"][(row + col) % 3], side * (2.25 + col * 0.51 + (row % 2) * 0.12), 0.13 + row * 0.267, 13.99, 0.48, 0.24, 0.13);
    }
    gateBuild.box(STONE, side * 2.15, 2.35, 14.08, 0.4, 4.7, 1.3);
    gateBuild.box(STONE, side * 5.5, 6.25, 14.5, 6.9, 0.26, 1.12);
    gateBuild.box(STONE, side * 8.7, 3.25, 14.45, 0.55, 6.5, 1.25);
    gateBuild.box("#4a272b", side * 2.8, 2.3, 15.7, 0.3, 4.6, 3.1);
    gateBuild.box(WARM, side * 2.5, 3.8, 13.65, 0.19, 0.52, 0.14);
    // Gate leaves fold back along the tunnel walls; the middle stays walkable.
    for (let bar = 0; bar < 11; bar += 1) gateBuild.box(IRON, side * 1.93, 1.85, 14.5 + bar * 0.2, 0.07, 3.7, 0.06);
    gateBuild.box(IRON, side * 1.93, 1.1, 15.5, 0.08, 0.08, 2.25);
    gateBuild.box(IRON, side * 1.93, 2.9, 15.5, 0.08, 0.08, 2.25);
  }
  gateBuild.box("#754137", 0, 5.45, 14.5, 4.3, 1.5, 0.9);
  gateBuild.box(STONE, 0, 4.58, 14.18, 4.6, 0.32, 1.25);
  gateBuild.box(STONE, 0, 6.25, 14.5, 4.5, 0.26, 1.12);
  gateBuild.box("#72232f", 0, 0.035, 12, 3.8, 0.04, 5.5);
  gateBuild.box("#403235", 0, -0.02, 19, 4.3, 0.12, 10);
  gateBuild.box("#322c31", 0, 4.58, 19, 4.5, 0.24, 10);
  for (const side of [-1, 1]) gateBuild.box("#653a38", side * 2.23, 2.25, 19, 0.4, 4.5, 10);
  gateBuild.box("#382128", 0, 2.25, 24, 4.5, 4.5, 0.4);
  for (const z of [16.8, 19.5, 22]) gateBuild.box(WARM, 0, 4.42, z, 1.4, 0.035, 0.25);
  label("PHÒNG TRIỂN LÃM", 3.5, 0.75, 0, 2.7, 23.75, Math.PI, "#7d172a");
  label("ANFIELD", 3.7, 0.85, 0, 5.45, 13.92, Math.PI, "#7d172a");
  label("YOU’LL NEVER WALK ALONE", 9.2, 0.75, 0, 6.95, 14.1, Math.PI, "#172733");
  for (const side of [-1, 1]) {
    cylinder(IRON, side * 8, 5.1, 13.8, 0.08, 4.8);
    box("#ba2638", side * 8 + 0.62, 6.65, 13.8, 1.25, 1.65, 0.035);
    label("LFC", 0.85, 0.6, side * 8 + 0.62, 6.65, 13.77, Math.PI, "#ba2638");
  }

  // Clock towers and waterfront silhouettes recall the Three Graces.
  const liverX = -63;
  box("#b8b19a", liverX, 8, 33, 18, 16, 12);
  for (const x of [liverX - 5.7, liverX + 5.7]) {
    box(STONE, x, 20, 33, 4.4, 9, 5);
    cylinder("#777e72", x, 25.2, 33, 3.6, 2.1);
    part("sphere", "#839286", x, 26.4, 33, 3.8, 1.9, 3.8);
    beam("#557e70", [x, 27.1, 33], [x, 28.7, 33], 0.22);
    part("sphere", "#557e70", x, 28.75, 33, 0.8, 1.1, 0.5);
    beam("#557e70", [x, 28.6, 33], [x + 1.3, 29.2, 33], 0.12);
    const clock = label("XII · III · VI · IX", 3.3, 3.1, x, 22, 30.42, Math.PI, "#e0d4ad");
    const map = (clock.material as THREE.MeshBasicMaterial).map!;
    const ctx = (map.image as HTMLCanvasElement).getContext("2d")!;
    ctx.fillStyle = "#ede4c5"; ctx.fillRect(0, 0, 2048, 512);
    ctx.save(); ctx.translate(1024, 256); ctx.scale(1, 0.25);
    ctx.strokeStyle = "#253540"; ctx.lineWidth = 34; ctx.beginPath(); ctx.arc(0, 0, 850, 0, Math.PI * 2); ctx.stroke();
    for (let h = 0; h < 12; h += 1) { const a = h * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.sin(a) * 690, -Math.cos(a) * 690); ctx.lineTo(Math.sin(a) * 790, -Math.cos(a) * 790); ctx.stroke(); }
    ctx.lineWidth = 55; ctx.beginPath(); ctx.moveTo(-230, -170); ctx.lineTo(0, 0); ctx.lineTo(450, -380); ctx.stroke(); ctx.restore(); map.needsUpdate = true;
  }
  for (let x = liverX - 7.5; x <= liverX + 7.5; x += 1.5) for (const y of [3.5, 6.5, 9.5, 12.5, 15]) box("#3f5057", x, y, 26.94, 0.65, 1.7, 0.05);
  box(STONE, -83, 7, 34, 15, 14, 13);
  cylinder("#a3a496", -83, 16.5, 34, 9, 4);
  part("sphere", "#829789", -83, 19.2, 34, 9.8, 5.2, 9.8);

  for (const [index, x] of [-44, 38, 66].entries()) {
    const z = -44 - index * 9;
    const top = 13 + index * 2;
    for (const dx of [-1.5, 1.5]) beam("#6f7e7c", [x + dx, -0.8, z], [x + dx * 0.5, top, z], 0.25);
    for (let y = 1; y < top; y += 2) {
      beam("#87958d", [x - 1.4, y, z], [x + 1.4, y + 2, z], 0.09);
      beam("#87958d", [x + 1.4, y, z], [x - 1.4, y + 2, z], 0.09);
    }
    beam("#87958d", [x, top, z], [x - 11, top + 5, z], 0.27);
    beam("#647879", [x, top - 2, z], [x - 11, top + 5, z], 0.16);
    beam(IRON, [x - 10, top + 4.5, z], [x - 10, 1, z], 0.035);
    box("#a07e58", x + 2, top - 0.5, z, 3.8, 2.4, 2.5);
  }
  for (let index = 0; index < 26; index += 1) {
    const height = 4 + noise(index) * 13;
    const x = -110 + index * 9;
    const z = -112 - index % 3 * 7;
    box(["#536c78", "#657983", "#798383"][index % 3], x, height / 2 - 1, z, 7.5, height, 10);
    for (let row = 1; row < height / 2.4; row += 1) for (let column = -2; column <= 2; column += 1) {
      box(noise(index * 73 + row * 5 + column) > 0.65 ? "#c2ad7c" : "#344b58", x + column * 1.2, row * 2.4 - 1, z + 5.02, 0.5, 0.95, 0.04);
    }
  }

  const boats: THREE.Group[] = [];
  const boat = (x: number, z: number, yaw: number, ferry: boolean) => {
    const vessel = new THREE.Group(); vessel.name = ferry ? "mersey-ferry" : "harbour-tug";
    vessel.position.set(x, -1.25, z); vessel.rotation.y = yaw; group.add(vessel); boats.push(vessel);
    const b = builder(vessel);
    const length = ferry ? 16 : 10;
    const outline = new THREE.Shape(); outline.moveTo(-length / 2, 0); outline.lineTo(-length / 2 + 2, -1.9);
    outline.lineTo(length / 2 - 1.7, -1.9); outline.quadraticCurveTo(length / 2 + 1, 0, length / 2 - 1.7, 1.9);
    outline.lineTo(-length / 2 + 2, 1.9); outline.closePath();
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 1.15, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 1, steps: 1 }), material(ferry ? "#293d4b" : "#31594e"));
    hull.rotation.x = -Math.PI / 2; vessel.add(hull);
    b.box("#e9dfcc", 0, 1.22, 0, length - 2.5, 0.2, 3.5);
    b.box(ferry ? "#e6dfcf" : "#b78b53", -1, 2.1, 0, length * 0.6, 1.6, 2.9);
    b.box("#e4ddc9", -0.5, 3.05, 0, length * 0.65, 0.17, 3.2);
    b.box("#943634", -2.6, 3.85, 0, 1.05, 1.5, 1.2);
    b.box(IRON, -2.6, 4.6, 0, 1.18, 0.18, 1.3);
    b.cylinder(STONE, 3, 4.2, 0, 0.09, 3.2);
    for (let wx = -length * 0.25; wx < length * 0.25; wx += 1.05) for (const side of [-1, 1]) b.box("#3b6475", wx, 2.3, side * 1.465, 0.74, 0.7, 0.04);
    for (const side of [-1, 1]) {
      for (let wx = -length / 2 + 1.8; wx <= length / 2 - 2; wx += 0.8) b.cylinder(STONE, wx, 1.75, side * 1.6, 0.04, 0.85);
      b.box(STONE, 0, 2.16, side * 1.6, length - 3.4, 0.04, 0.04);
      for (const wx of [-3, 1, 4]) b.part("ring", IRON, wx, 0.7, side * 1.95, 0.75, 0.75, 0.75);
    }
    return vessel;
  };
  boat(12, -24, 0.08, true);
  boat(-28, -39, -0.15, false);
  boat(44, -67, 0.12, true);

  // Procedural wave normals and reflected dock lights; no large texture downloads.
  const waterMaterial = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, daylight: { value: daylight } },
    vertexShader: `uniform float time; varying vec3 world;
      void main() { vec3 p = position; p.z += sin(p.x*.36 + time*.8)*.035 + cos(p.y*.47-time*.65)*.025;
        vec4 w = modelMatrix * vec4(p,1.); world=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float time; uniform float daylight; varying vec3 world;
      void main() { vec2 p=world.xz; float a=sin(p.x*1.9+p.y*2.8+time*1.4); float b=sin(p.x*.8-p.y*1.7-time*.9);
        float ripple=a*b; vec3 deep=mix(vec3(.028,.11,.14),vec3(.075,.24,.28),daylight);
        vec3 color=deep+vec3(.008,.018,.022)*ripple; float shimmer=pow(max(0.,sin(p.x*.6+p.y*1.3+time*.4)),16.);
        color+=vec3(.09,.16,.19)*shimmer*(.2+daylight*.5);
        float lamps=exp(-abs(p.x-12.)*.38)+exp(-abs(p.x+25.)*.5);
        color+=vec3(.65,.35,.10)*lamps*max(0.,ripple)*.45*(1.-daylight*.65);
        float haze=smoothstep(35.,140.,distance(cameraPosition,world)); color=mix(color,mix(vec3(.04,.10,.15),vec3(.45,.59,.64),daylight),haze*.65);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(300, 180, 96, 64), waterMaterial);
  water.name = "mersey-water"; water.rotation.x = -Math.PI / 2; water.position.set(0, -0.82, -105); group.add(water);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 18), new THREE.ShaderMaterial({
    uniforms: { daylight: { value: daylight } }, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 direction; void main() { direction=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float daylight; varying vec3 direction;
      void main() { vec3 d=normalize(direction); float h=smoothstep(-.05,.8,d.y);
        vec3 horizon=mix(vec3(.09,.19,.25),vec3(.68,.77,.79),daylight);
        vec3 zenith=mix(vec3(.012,.035,.075),vec3(.23,.48,.68),daylight);
        vec3 color=mix(horizon,zenith,h); vec3 cell=floor(d*420.);
        float star=step(.9985,fract(sin(dot(cell,vec3(127.1,311.7,74.7)))*43758.5453));
        color+=star*smoothstep(.1,.4,d.y)*(1.-daylight)*.55;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.name = "mersey-sky"; group.add(sky);

  for (const { parent, shape, color, matrices } of batches) {
    const mesh = new THREE.InstancedMesh(geometries[shape], material(color), matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.computeBoundingSphere(); parent.add(mesh);
  }
  return {
    group,
    obstacles,
    cameraBlockers,
    update: (time: number) => {
      waterMaterial.uniforms.time.value = time;
      boats.forEach((vessel, index) => { vessel.position.y = -1.25 + Math.sin(time * 0.7 + index * 2) * 0.06; vessel.rotation.z = Math.sin(time * 0.45 + index) * 0.009; });
    },
    dispose: () => {
      cameraBlockers.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
      cameraMaterial.dispose();
      const geometrySet = new Set<THREE.BufferGeometry>(Object.values(geometries));
      const materialSet = new Set<THREE.Material>(materials.values());
      const textures = new Set<THREE.Texture>();
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        if (object instanceof THREE.InstancedMesh) object.dispose();
        geometrySet.add(object.geometry);
        for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
          materialSet.add(mat);
          if ("map" in mat && mat.map instanceof THREE.Texture) textures.add(mat.map);
        }
      });
      geometrySet.forEach((geometry) => geometry.dispose()); materialSet.forEach((mat) => mat.dispose()); textures.forEach((texture) => texture.dispose());
    },
  };
};
