import * as THREE from "three";

import { automaticGraphics, GRAPHICS_PRESETS, readGraphics } from "../lfc-gallery/graphics";
import { stadiumLightingAt } from "../lfc-gallery/stadium-light";

export type HarbourMove = "forward" | "back" | "left" | "right" | "turnLeft" | "turnRight";
const KEYS: Partial<Record<string, HarbourMove>> = {
  KeyW: "forward", ArrowUp: "forward", KeyS: "back", ArrowDown: "back", KeyA: "left", KeyD: "right",
  KeyQ: "turnLeft", ArrowLeft: "turnLeft", KeyE: "turnRight", ArrowRight: "turnRight",
};
const GATE = { x: 0, z: 13 };

export const mountHarbour = (stage: HTMLDivElement, leave: () => void) => {
  const graphics = readGraphics();
  const preset = GRAPHICS_PRESETS[graphics === "auto" ? automaticGraphics() : graphics];
  const renderer = new THREE.WebGLRenderer({ antialias: preset.shadows });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.className = "absolute inset-0 size-full touch-none";
  renderer.domElement.setAttribute("aria-hidden", "true");
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(66, 1, 0.05, 160);
  camera.rotation.order = "YXZ";
  camera.position.set(0, 1.72, 9.5);
  const { daylight } = stadiumLightingAt(Date.now());
  const sky = new THREE.Color("#0a172a").lerp(new THREE.Color("#abc9dc"), daylight);
  scene.background = sky;
  scene.fog = new THREE.FogExp2(sky, 0.009);
  scene.add(new THREE.HemisphereLight("#d8e9ff", "#696053", 0.75 + daylight * 1.15));
  const sun = new THREE.DirectionalLight("#ffe6c7", 0.25 + daylight * 2.2);
  sun.position.set(-14, 30, -25);
  scene.add(sun);

  // Batch the docks, warehouse fronts and windows by material.
  const batches = new Map<string, THREE.Matrix4[]>();
  const transform = new THREE.Object3D();
  const box = (colour: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => {
    if (!batches.has(colour)) batches.set(colour, []);
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.y = yaw;
    transform.updateMatrix();
    batches.get(colour)?.push(transform.matrix.clone());
  };

  box("#3b666f", 0, -0.92, -64, 300, 0.15, 150);
  for (let index = 0; index < 58; index += 1) {
    const z = -17 - index * 1.42;
    const x = (index * 31 % 89) - 44;
    box(index % 2 ? "#517c82" : "#446c76", x, -0.839, z, 7 + index % 13, 0.012, 0.08);
  }
  box("#746e67", 0, -0.2, -1, 86, 0.4, 30);
  box("#aa9987", 0, -0.04, -4, 86, 0.12, 14);
  box("#444348", 0, -0.015, 7.8, 86, 0.11, 7);
  box("#d6bd9a", 0, 0.05, 4.2, 86, 0.14, 0.22);
  box("#d6bd9a", 0, -0.3, -15, 86, 0.72, 0.4);
  for (let x = -40; x <= 40; x += 2.5) {
    box("#dbc9a4", x, 0.055, 8, 1.1, 0.015, 0.085);
    box("#373941", x, 0.53, -14.5, 0.08, 1.04, 0.09);
  }
  for (const y of [0.38, 1.03]) box("#373941", 0, y, -14.5, 85, 0.065, 0.08);

  for (const x of [-37, -26, -15, 15, 26, 37]) {
    const height = Math.abs(x) === 26 ? 12 : 9;
    box("#8d443b", x, height / 2, 20, 10.8, height, 11.5);
    box("#bc9980", x, 1.28, 20, 10.9, 2.56, 11.6);
    box("#54444a", x, height, 20, 11.05, 0.38, 11.75);
    for (let row = 1; row < height / 2.55; row += 1) {
      for (let col = -3; col <= 3; col += 1) {
        const windowX = x + col * 1.35;
        box("#cfaa8c", windowX, row * 2.45 + 0.7, 14.18, 0.94, 1.58, 0.16);
        box(daylight > 0.33 || (row + col) % 3 === 0 ? "#334955" : "#e6a965",
          windowX, row * 2.45 + 0.72, 14.07, 0.7, 1.27, 0.09);
      }
    }
  }

  for (const x of [-32, -20, -8, 8, 20, 32]) {
    box("#41444a", x, 1.68, -11.4, 0.13, 3.36, 0.13);
    box("#f4d9a3", x, 3.38, -11.4, 0.34, 0.2, 0.34);
    box("#524136", x, 0.48, -8.6, 1.85, 0.13, 0.44);
    box("#393639", x - 0.69, 0.23, -8.6, 0.11, 0.46, 0.31);
    box("#393639", x + 0.69, 0.23, -8.6, 0.11, 0.46, 0.31);
  }

  for (const x of [-26, 22]) {
    box("#323c46", x, -0.2, -29, 15, 0.95, 4.2);
    box("#e2dad0", x, 0.32, -29, 14.3, 0.2, 3.8);
    box("#a03b40", x - 1.7, 0.95, -29, 5.9, 1.15, 3.2);
    box("#e1d5bf", x + 3.8, 1.1, -29, 2.65, 1.5, 3.1);
    box("#516778", x + 3.8, 1.53, -27.42, 2.4, 0.48, 0.08);
    box("#343949", x + 3.3, 2.5, -29, 0.15, 2.7, 0.15);
  }
  for (let i = 0; i < 24; i += 1) {
    const height = 2 + (i * 7 % 11) * 0.9;
    box(i % 2 ? "#697989" : "#7e8585", (i - 12) * 6.5, height / 2 - 1, -92 - (i % 3) * 4, 6, height, 7);
  }
  box("#5e2631", GATE.x, 1.7, GATE.z + 0.5, 5.2, 3.4, 0.35);
  box("#a31e37", GATE.x, 1.3, GATE.z + 0.3, 2.5, 2.6, 0.16);
  box("#d8b878", GATE.x, 2.75, GATE.z + 0.28, 3.25, 0.22, 0.14);

  const geometry = new THREE.BoxGeometry();
  const materials: THREE.Material[] = [];
  for (const [colour, matrices] of batches) {
    const material = colour === "#f4d9a3"
      ? new THREE.MeshBasicMaterial({ color: colour })
      : new THREE.MeshStandardMaterial({ color: colour, roughness: 0.88 });
    materials.push(material);
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    scene.add(mesh);
  }

  const pressed = new Set<HarbourMove>();
  let yaw = 0;
  let pitch = 0;
  let request = 0;
  let last = 0;
  let leaving = false;
  const render = (time: number) => {
    request = 0;
    const dt = last ? Math.min(0.075, (time - last) / 1000) : 1 / 60;
    last = time;
    const axis = (positive: HarbourMove, negative: HarbourMove) => Number(pressed.has(positive)) - Number(pressed.has(negative));
    yaw += axis("turnLeft", "turnRight") * 1.7 * dt;
    const forward = axis("forward", "back");
    const strafe = axis("right", "left");
    const step = 5.6 * dt / Math.max(1, Math.hypot(forward, strafe));
    camera.position.x = THREE.MathUtils.clamp(camera.position.x + (-Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * step, -41.5, 41.5);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z + (-Math.cos(yaw) * forward - Math.sin(yaw) * strafe) * step, -14, 13.5);
    camera.rotation.set(pitch, yaw, 0);
    renderer.render(scene, camera);
    if (!leaving && Math.hypot(camera.position.x - GATE.x, camera.position.z - GATE.z) < 0.5) {
      leaving = true;
      pressed.clear();
      leave();
    }
    if (pressed.size) schedule();
    else last = 0;
  };

  const schedule = () => { if (!request) request = requestAnimationFrame(render); };
  const hold = (move: HarbourMove, active: boolean) => {
    if (active) pressed.add(move);
    else pressed.delete(move);
    schedule();
  };
  const resize = () => {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    renderer.setDrawingBufferSize(width, height, Math.min(devicePixelRatio, preset.density, Math.sqrt(preset.pixels / (width * height))));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    schedule();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  const key = (event: KeyboardEvent) => {
    const move = KEYS[event.code];
    if (!move) return;
    if (event.type === "keydown" && (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLButtonElement)) return;
    event.preventDefault();
    hold(move, event.type === "keydown");
  };
  const blur = () => pressed.clear();
  const canvas = renderer.domElement;
  let dragging: { id: number; x: number; y: number } | null = null;
  const startDrag = (event: PointerEvent) => {
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  };
  const drag = (event: PointerEvent) => {
    if (dragging?.id !== event.pointerId) return;
    yaw -= (event.clientX - dragging.x) * 0.004;
    pitch = THREE.MathUtils.clamp(pitch - (event.clientY - dragging.y) * 0.004, -0.72, 0.72);
    dragging.x = event.clientX;
    dragging.y = event.clientY;
    schedule();
  };
  const endDrag = () => { dragging = null; };
  window.addEventListener("keydown", key);
  window.addEventListener("keyup", key);
  window.addEventListener("blur", blur);
  canvas.addEventListener("pointerdown", startDrag);
  canvas.addEventListener("pointermove", drag);
  canvas.addEventListener("lostpointercapture", endDrag);

  return {
    hold,
    dispose: () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
      canvas.removeEventListener("pointerdown", startDrag);
      canvas.removeEventListener("pointermove", drag);
      canvas.removeEventListener("lostpointercapture", endDrag);
      scene.traverse((object) => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
      geometry.dispose();
      materials.forEach((material) => material.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
};
