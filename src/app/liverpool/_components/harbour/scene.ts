import * as THREE from "three";
import { createBalls } from "../lfc-gallery/balls";
import { createCameraRig } from "../lfc-gallery/camera-rig";
import { automaticGraphics, GRAPHICS_PRESETS, readGraphics } from "../lfc-gallery/graphics";
import type { GraphicsPreset, GraphicsQuality } from "../lfc-gallery/graphics";
import { createPlayer } from "../lfc-gallery/player";
import { createShotController } from "../lfc-gallery/shot";
import { stadiumLightingAt } from "../lfc-gallery/stadium-light";
import type { MoveKey, ShotState } from "../lfc-gallery/type";
import type { VisitorPreview, VisitorStyle } from "../lfc-gallery/visitor-style";
import { bindHarbourControls } from "./controls";
import { createHarbourModel } from "./model";
import { createHarbourVisitor } from "./visitor";
import { HARBOUR_BALL_WORLD, HARBOUR_GROUND, HARBOUR_PLAYER_WORLD, HARBOUR_START, harbourCeilingAt } from "./world";

export type HarbourMove = MoveKey;
type Options = {
  onExit: () => void;
  onLockChange: (locked: boolean) => void;
  onShotChange: (shot: ShotState) => void;
  onGraphicsLevel: (level: GraphicsPreset) => void;
  onError: () => void;
};

export const mountHarbour = (stage: HTMLDivElement, options: Options) => {
  const graphics = readGraphics();
  let preset = GRAPHICS_PRESETS[graphics === "auto" ? automaticGraphics() : graphics];
  const renderer = new THREE.WebGLRenderer({ antialias: preset.shadows, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const canvas = renderer.domElement;
  canvas.className = "absolute inset-0 size-full touch-none";
  canvas.setAttribute("aria-hidden", "true"); stage.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(66, 1, 0.05, 240);
  const { daylight } = stadiumLightingAt(Date.now());
  const sky = new THREE.Color("#0a172a").lerp(new THREE.Color("#abc9dc"), daylight);
  scene.background = sky; scene.fog = new THREE.FogExp2(sky, 0.004);
  scene.add(new THREE.HemisphereLight("#c0d9e9", "#8a7560", 1.3 + daylight * 0.8));
  const sun = new THREE.DirectionalLight("#ffe6c7", 0.25 + daylight * 2.2);
  sun.position.set(-14, 30, -25); scene.add(sun);
  const dockLight = new THREE.PointLight("#ffce8c", 22, 34, 1.7);
  dockLight.position.set(0, 5, 7); scene.add(dockLight);
  const fonts = getComputedStyle(stage).getPropertyValue("--font-lfc-display").trim() || "sans-serif";
  const waterfront = createHarbourModel(daylight, fonts); scene.add(waterfront.group);
  const visitor = createHarbourVisitor(); scene.add(visitor.avatar.root);
  const player = createPlayer(waterfront.obstacles, HARBOUR_START, () => [], [], HARBOUR_PLAYER_WORLD);
  const balls = createBalls(scene, waterfront.obstacles, visitor.shadowMap, () => {}, HARBOUR_BALL_WORLD);
  const rig = createCameraRig(camera, waterfront.cameraBlockers, HARBOUR_START.yaw, []);
  rig.update(0, HARBOUR_START, HARBOUR_GROUND, true);
  let leaving = false;
  let paused = false;
  let customizing = false;
  let kickYaw = 0;
  let kickPower = 0.25;
  let kickLofted = false;
  const shot = createShotController({
    allowed: () => !leaving && !paused,
    onStart: () => player.stopTravel(), onChange: options.onShotChange,
    onKick: (power, lofted) => {
      if (!player.kick(rig.yaw())) return;
      kickYaw = rig.yaw(); kickPower = power; kickLofted = lofted;
    },
  });
  const controls = bindHarbourControls(stage, canvas, player, rig, shot, () => !paused && !leaving, options.onLockChange, () => !leaving);
  let request = 0;
  let last = 0;
  let lastDraw = 0;
  let elapsed = 0;
  const stop = () => {
    cancelAnimationFrame(request); request = 0; controls.release();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    options.onError();
  };
  const schedule = () => { if (!request && !leaving) request = requestAnimationFrame(render); };
  const render = (time: number) => {
    request = 0;
    if (document.hidden) { last = 0; lastDraw = 0; return; }
    if (time - lastDraw < 1000 / 30) { schedule(); return; }
    lastDraw = time;
    const dt = last ? Math.min(0.095, (time - last) / 1000) : 1 / 60;
    last = time; elapsed += dt;
    try {
      shot.update();
      if (!paused || customizing) {
        const turn = Number(player.holding("turnLeft")) - Number(player.holding("turnRight"));
        if (!paused && turn) rig.turn(turn * 1.55 * dt);
        const contact = player.update(dt, rig.yaw());
        if (contact === "kick" && !customizing) balls.kick(player.position(), kickYaw, false, kickPower, kickLofted);
        if (!paused) balls.update(dt);
      }
      const position = player.position();
      visitor.avatar.root.position.set(position.x, HARBOUR_GROUND, position.z);
      visitor.avatar.setHeight(player.height());
      visitor.avatar.body.rotation.y = player.facing();
      visitor.avatar.pose(player.motion(elapsed), dt);
      rig.update(dt, position, HARBOUR_GROUND + player.height(), false, undefined, harbourCeilingAt(position));
      visitor.avatar.root.visible = rig.reach() > 0.9;
      waterfront.update(elapsed); renderer.render(scene, camera);
      if (!customizing && !paused && Math.abs(position.x) < 1.45 && position.z >= 12.5) {
        leaving = true; controls.release();
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        options.onExit();
      }
      schedule();
    } catch (error) { stop(); console.error("Liverpool harbour scene stopped", error); }
  };
  const resize = () => {
    const width = Math.max(1, stage.clientWidth); const height = Math.max(1, stage.clientHeight);
    renderer.setDrawingBufferSize(width, height, Math.min(devicePixelRatio, preset.density, Math.sqrt(preset.pixels / (width * height))));
    camera.aspect = width / height; camera.updateProjectionMatrix(); schedule();
  };
  const observer = new ResizeObserver(resize); observer.observe(stage); resize();
  const visibility = () => { if (!document.hidden) { last = 0; schedule(); } };
  document.addEventListener("visibilitychange", visibility); canvas.addEventListener("webglcontextlost", stop);
  const pause = (active: boolean) => {
    paused = active;
    if (active) { controls.release(); if (document.pointerLockElement === canvas) document.exitPointerLock(); }
    else stage.focus({ preventScroll: true });
  };
  options.onGraphicsLevel(graphics === "auto" ? automaticGraphics() : graphics);
  return {
    graphics, initialStyle: visitor.initialStyle,
    hold: (key: MoveKey, active: boolean) => player.hold(key, active),
    jump: () => player.jump(), punch: () => player.punch(rig.yaw()), lock: controls.lock,
    chargeKick: shot.charge, toggleLoft: () => { shot.toggle(); stage.focus({ preventScroll: true }); }, pause,
    reset: () => {
      controls.release(); balls.reset(); player.travelTo(HARBOUR_START, HARBOUR_START.yaw, true, () => {}); rig.reset(HARBOUR_START.yaw);
      stage.focus({ preventScroll: true });
    },
    setGraphics: (quality: GraphicsQuality) => {
      const level = quality === "auto" ? automaticGraphics() : quality;
      preset = GRAPHICS_PRESETS[level]; options.onGraphicsLevel(level); resize();
    },
    customize: (active: boolean) => {
      customizing = active; pause(active);
      rig.reset(player.facing() + (active ? Math.PI : 0)); if (active) rig.zoom(-1.05);
    },
    style: (choice: VisitorStyle, frame: VisitorPreview = "kit") => {
      visitor.style(choice); rig.reset(player.facing() + (frame === "back" ? 0 : Math.PI));
      rig.zoom(frame === "face" ? -1.8 : frame === "full" ? 0.55 : -1.05);
    },
    tryKick: () => { if (customizing) player.kick(player.facing()); },
    dispose: () => {
      leaving = true; cancelAnimationFrame(request); controls.dispose(); observer.disconnect();
      document.removeEventListener("visibilitychange", visibility); canvas.removeEventListener("webglcontextlost", stop);
      balls.dispose(); visitor.dispose(); waterfront.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
};
