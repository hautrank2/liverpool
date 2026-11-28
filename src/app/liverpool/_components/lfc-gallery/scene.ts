import * as THREE from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

import { createFans } from "./actors";
import { createSocial } from "./social";
import { createAnfield } from "./anfield";
import { createAvatar, createGroundMarker } from "./avatar";
import { createBalls } from "./balls";
import { createCameraRig } from "./camera-rig";
import { createEnvironmentLight } from "./environment-light";
import { createExhibitBuilder, DECOR_LAYER } from "./exhibit-meshes";
import {
  CAPTAIN,
  COACH,
  DATA_AS_OF,
  EXHIBITS,
  exhibitById,
  HONOURS,
  MEMORIAL,
  playersAt,
  POSITION_NAMES,
  SQUAD,
  SQUAD_SOURCE,
} from "./exhibits";
import { automaticGraphics, GRAPHICS_PRESETS } from "./graphics";
import type { GraphicsPreset } from "./graphics";
import {
  ANFIELD_ENTRY,
  ANFIELD_LOWER_DOOR,
  anfieldStandAt,
  EXIT,
  floorElevation,
  HARBOUR_EXIT,
  isBelowGallery,
  LOCKER,
  LOWER_ENTRY,
  PITCH_CORRIDOR,
  PITCH_ENTRY,
  PITCH_GATE,
  PITCH_TUNNEL_GATE,
  roomAt,
  seesAnfield,
  STAIR_CORRIDOR,
  STAIR_DOOR,
  stairCeilingAt,
  START_POSE,
  VIP_CORRIDOR,
  VIP_DOOR,
  VIP_ENTRY,
  WALKER_RADIUS,
  ZONE_ROOM,
} from "./layout";
import { createLowerLevel } from "./lower-level";
import { crossesObstacle, resolve, yawToward } from "./navigation";
import { PALETTE } from "./palette";
import { createPlayer, KICK_DURATION } from "./player";
import { createArchitecture } from "./room";
import { createStadium } from "./stadium";
import { stadiumLightingAt } from "./stadium-light";
import { createSurfaces, prepareSurfaces } from "./surfaces";
import { createPainter } from "./textures";
import type {
  Exhibit,
  Furniture,
  FurniturePrompt,
  GalleryHandle,
  GallerySceneOptions,
  MoveKey,
  Obstacle,
  RoomId,
  Vec2,
} from "./type";
import { createVip } from "./vip";
import type { VisitorPreview, VisitorStyle } from "./visitor-style";

const KEY_MAP: Record<string, MoveKey> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  KeyD: "right",
  KeyQ: "turnLeft",
  ArrowLeft: "turnLeft",
  KeyE: "turnRight",
  ArrowRight: "turnRight",
};

const CLICK_SLOP = 6;
const NEARBY_ANGLE = 0.62;
const NEARBY_INTERVAL = 0.2;
const KEY_TURN_SPEED = 1.55;
const FOCUS_EYE = 1.95;
const UNFOCUS_DISTANCE = 2.5;
const PREVIEW_FRAMES: Record<VisitorPreview, { height: number; depth: number; yaw: number }> = {
  kit: { height: 1.3, depth: 2.35, yaw: Math.PI + 0.14 },
  face: { height: 1.69, depth: 0.99, yaw: Math.PI + 0.14 },
  back: { height: 1.31, depth: 1.95, yaw: 0 },
  full: { height: 0.9, depth: 3.95, yaw: Math.PI - 0.94 },
};

/** Where the camera stands to frame an exhibit, stepping back on narrow screens. */
const framingFor = (exhibit: Exhibit, camera: THREE.PerspectiveCamera) => {
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  const halfWidth = Math.atan(Math.tan(halfFov) * camera.aspect);
  const fit = (exhibit.span / 2) * 1.12 / Math.tan(halfWidth);
  // Step back to fit, but not so far that other cases block the view.
  const distance = Math.min(Math.max(exhibit.distance, fit), exhibit.distance * 1.3);
  const view = resolve(
    exhibit.anchor.x + exhibit.facing.x * distance,
    exhibit.anchor.z + exhibit.facing.z * distance,
    [],
  );
  return { view, distance };
};

/** The visitor stands nearer than the camera and off to the right of it. */
const standingSpot = (exhibit: Exhibit, distance: number): Vec2 => {
  const along = Math.max(exhibit.kind === "trophy" ? 1.35 : 0.9, distance * 0.32);
  const right = { x: exhibit.facing.z, z: -exhibit.facing.x };
  return {
    x: exhibit.anchor.x + exhibit.facing.x * along + right.x * 0.9,
    z: exhibit.anchor.z + exhibit.facing.z * along + right.z * 0.9,
  };
};

const disposeTree = (root: THREE.Object3D) => {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const skeletons = new Set<THREE.Skeleton>();

  root.traverse((object) => {
    if (object instanceof THREE.Sprite) {
      materials.add(object.material);
      return;
    }
    if (!(object instanceof THREE.Mesh || object instanceof THREE.LineSegments)) return;
    geometries.add(object.geometry);
    if (object instanceof THREE.InstancedMesh) object.dispose();
    if (object instanceof THREE.SkinnedMesh) skeletons.add(object.skeleton);
    const list: THREE.Material[] = Array.isArray(object.material)
      ? object.material
      : [object.material];
    list.forEach((material) => materials.add(material));
  });

  materials.forEach((material) => {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture) textures.add(value);
    }
    material.dispose();
  });
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  skeletons.forEach((skeleton) => skeleton.dispose());
};

export const createGalleryScene = ({
  onSocialChange,
  container,
  fonts,
  fontsReady,
  initialStyle,
  fromHarbour,
  graphics,
  onGraphicsLevel,
  onHarbourExit,
  onRenderError,
  reducedMotion,
  onInspect,
  onNearby,
  onLockChange,
  onRoomChange,
  onFurnitureChange,
  onGoalChange,
  onShotChange,
  onRestroomChange,
  onAvatarStatus,
  onUnfocus,
}: GallerySceneOptions): GalleryHandle => {
  const preferredPreset = automaticGraphics();
  let quality = graphics;
  let level = quality === "auto" ? preferredPreset : quality;
  let preset = GRAPHICS_PRESETS[level];
  const renderer = new THREE.WebGLRenderer({
    antialias: preset.shadows,
    powerPreference: "high-performance",
  });
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = preset.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const indoorBackground = new THREE.Color(PALETTE.ceiling);
  const nightSky = new THREE.Color("#081526");
  const twilightSky = new THREE.Color("#b17f81");
  const daySky = new THREE.Color("#a0c3d3");
  const outdoorSky = nightSky.clone();
  scene.background = indoorBackground;

  let environment: THREE.WebGLRenderTarget | null = null;
  let environmentSource: THREE.DataTexture | null = null;
  let disposed = false;
  let stadiumSky: THREE.DataTexture | null = null;
  let stadiumEnvironment: THREE.WebGLRenderTarget | null = null;

  const requestEnvironment = () => {
    void new HDRLoader().loadAsync("/models/liverpool/art-studio.hdr").then((hdr) => {
      if (disposed) hdr.dispose();
      else environmentSource = hdr;
    }).catch(() => undefined);
  };
  const applyEnvironment = () => {
    const hdr = environmentSource;
    if (!hdr) return;
    environmentSource = null;
    const probe = new THREE.PMREMGenerator(renderer);
    try {
      environment = probe.fromEquirectangular(hdr);
      if (!seesAnfield(room)) scene.environment = environment.texture;
      lightingMinute = -1;
    } catch {
      // The direct room lights still work if HDR rendering is unavailable.
    } finally {
      probe.dispose();
      hdr.dispose();
    }
  };
  let skyRequested = false;
  const requestSky = () => {
    if (!preset.shadows || skyRequested) return;
    skyRequested = true;
    void new HDRLoader().loadAsync("/models/liverpool/stadium-sky.hdr").then((hdr) => {
      if (disposed) { hdr.dispose(); return; }
      const probe = new THREE.PMREMGenerator(renderer);
      try {
        stadiumEnvironment = probe.fromEquirectangular(hdr);
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        stadiumSky = hdr;
        lightingMinute = -1;
      } catch (error) {
        hdr.dispose();
        throw error;
      } finally {
        probe.dispose();
      }
    }).catch(() => { skyRequested = false; });
  };

  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 60);
  camera.layers.enable(DECOR_LAYER);

  const painter = createPainter(fonts, renderer.capabilities.getMaxAnisotropy());
  const surfaces = createSurfaces(renderer.capabilities.getMaxAnisotropy());
  const lighting = createEnvironmentLight(scene);
  lighting.setShadows(preset.shadows);
  const architecture = new THREE.Group();
  let stadium: ReturnType<typeof createStadium> | null = null;
  let vip: ReturnType<typeof createVip> | null = null;
  let lower: ReturnType<typeof createLowerLevel> | null = null;
  let anfield: ReturnType<typeof createAnfield> | null = null;
  let anfieldReady = false;
  scene.add(architecture);

  const lockerBounds: THREE.Box3[] = [];
  const built: ReturnType<ReturnType<typeof createExhibitBuilder>>[] = [];
  const staticObstacles: Obstacle[] = [];
  const furniture: Furniture[] = [];
  const pickTargets: THREE.Object3D[] = [architecture];

  // Ball and crowd movement runs on the ground floor.
  const lowerBarriers = [STAIR_DOOR, PITCH_TUNNEL_GATE, ANFIELD_LOWER_DOOR].map(({ x, z, halfWidth }): Obstacle => ({
    kind: "box",
    minX: x - halfWidth - 0.2,
    maxX: x + halfWidth + 0.2,
    minZ: z,
    maxZ: z + 0.1,
  }));
  const groundObstacles = [...lowerBarriers];
  const contactShadow = painter.shadow();
  let fans: ReturnType<typeof createFans> | undefined;
  let goalNotice = 0;
  const ballObstacles = [...groundObstacles];
  const attachRoom = ({ group, obstacles }: { group: THREE.Group; obstacles: Obstacle[] }) => {
    prepareSurfaces(group);
    architecture.add(group);
    staticObstacles.push(...obstacles);
    groundObstacles.push(...obstacles);
    ballObstacles.push(...obstacles);
  };
  const loadPitch = () => {
    if (stadium) return;
    stadium = createStadium(DECOR_LAYER, surfaces);
    attachRoom(stadium);
  };
  const loadVip = () => {
    if (vip) return;
    vip = createVip(painter, fonts, surfaces);
    attachRoom(vip);
    furniture.push(...vip.furniture);
    ballObstacles.push(...vip.furniture.map(({ footprint }) => footprint));
  };
  const loadLower = () => {
    if (lower) return;
    lower = createLowerLevel(painter, surfaces);
    attachRoom(lower);
  };
  const buildAnfieldStep = () => {
    if (anfieldReady) return;
    if (!anfield) {
      anfield = createAnfield(painter, surfaces, true);
      anfield.group.visible = false;
      scene.add(anfield.group);
      return;
    }
    anfieldReady = anfield.buildNextStand();
    if (!anfieldReady) return;
    staticObstacles.push(...anfield.obstacles);
    ballObstacles.push(...anfield.obstacles);
    architecture.add(...anfield.cameraFloors);
  };
  let balls: ReturnType<typeof createBalls> | undefined;
  const spawn = fromHarbour
    ? { ...HARBOUR_EXIT, x: HARBOUR_EXIT.x + 1.35, yaw: -Math.PI / 2 }
    : START_POSE;
  const player = createPlayer(staticObstacles, spawn, () => fans?.obstacles() ?? [], furniture);

  function* buildGallery() {
    const rooms = createArchitecture(painter, surfaces);
    prepareSurfaces(rooms);
    architecture.add(rooms);
    yield;

    const build = createExhibitBuilder(painter, {
      honours: HONOURS,
      memorial: MEMORIAL,
      note: DATA_AS_OF,
      squad: SQUAD,
      squadGroups: (["GK", "DF", "MF", "FW"] as const).map((position) => ({
        title: POSITION_NAMES[position],
        players: playersAt(position),
      })),
      squadHeading: "Đội hình 2026–27",
      squadSubtitle: `HLV ${COACH}  ·  Đội trưởng ${CAPTAIN}`,
      squadNote: SQUAD_SOURCE,
      coach: COACH,
    }, surfaces);
    let batchStart = performance.now();
    // Player exhibits are built as children of their locker run.
    for (const exhibit of EXHIBITS) {
      if (exhibit.kind === "player") continue;
      const result = build(exhibit);
      const { group, obstacle } = result;
      if (obstacle) {
        staticObstacles.push(obstacle);
        groundObstacles.push(obstacle);
        ballObstacles.push(obstacle);
        if (exhibit.kind === "lockers" && obstacle.kind === "box") {
          lockerBounds.push(new THREE.Box3(
            new THREE.Vector3(obstacle.minX, 0, obstacle.minZ),
            new THREE.Vector3(obstacle.maxX, LOCKER.height, obstacle.maxZ),
          ));
        }
      }
      group.userData.exhibitId = exhibit.id;
      prepareSurfaces(group);
      scene.add(group);
      built.push(result);
      pickTargets.push(group);
      if (performance.now() - batchStart >= 4) {
        yield;
        batchStart = performance.now();
      }
    }
    yield;
    fans = createFans(scene, fonts.display, groundObstacles, DECOR_LAYER, contactShadow);
    fans.setDetailed(preset.shadows);
    if (maleModel) fans.useModel(maleModel.create);
    pickTargets.push(...fans.targets);
    yield;
    balls = createBalls(scene, ballObstacles, contactShadow, (goalIndex, largePitch) => {
      if (largePitch) anfield?.celebrate(goalIndex);
      else stadium?.celebrate(goalIndex);
      if (goalNotice === 0) onGoalChange(true);
      goalNotice = 1.65;
    });
    pickTargets.push(...balls.targets);
  }
  const avatar = createAvatar({
    shirt: PALETTE.red,
    shorts: "#8c1027",
    socks: PALETTE.red,
    skin: "#c68d68",
    hair: "#1d1410",
    number: initialStyle.number,
  }, contactShadow);
  avatar.style(initialStyle);
  const social = createSocial(scene, fonts.body, contactShadow, onSocialChange);
  const marker = createGroundMarker();
  marker.group.traverse((object) => object.layers.set(DECOR_LAYER));
  scene.add(avatar.root, marker.group);

  const preview = new THREE.Scene();
  preview.background = new THREE.Color("#231f24");
  preview.add(new THREE.HemisphereLight("#fff3ed", "#6e5261", 1.1));
  const keyLight = new THREE.DirectionalLight("#fff1ea", 1.7);
  keyLight.position.set(-3, 4, 4);
  preview.add(keyLight);
  const rim = new THREE.DirectionalLight("#c9dbff", 1.1);
  rim.position.set(2, 3, -3);
  preview.add(rim);
  const previewCamera = new THREE.PerspectiveCamera(34, 1, 0.05, 12);
  let previewing = false;
  let previewFrame: VisitorPreview = "kit";
  let previewYaw = PREVIEW_FRAMES.kit.yaw;
  let previewHeight = PREVIEW_FRAMES.kit.height;
  let previewDepth = PREVIEW_FRAMES.kit.depth;
  let previewKick: number | null = null;
  let visitorStyle = initialStyle;
  const loading = new Map<VisitorStyle["gender"], Promise<void>>();
  const loaded = new Set<VisitorStyle["gender"]>();
  let maleModel: Awaited<ReturnType<typeof import("./avatar-model")["loadAvatarModel"]>> | undefined;
  const ensureAvatar = (gender: VisitorStyle["gender"]) => {
    if (loaded.has(gender)) {
      if (visitorStyle.gender === gender) onAvatarStatus(null);
      return Promise.resolve();
    }
    if (visitorStyle.gender === gender) onAvatarStatus("loading");
    const pending = loading.get(gender);
    if (pending) return pending;
    const request = import("./avatar-model").then(({ loadAvatarModel }) => loadAvatarModel(gender)).then((model) => {
      if (disposed) {
        disposeTree(model.scene);
        return;
      }
      avatar.useModel(model.create, gender);
      if (gender === "male") {
        maleModel = model;
        fans?.useModel(model.create);
      }
      loaded.add(gender);
      if (visitorStyle.gender === gender) onAvatarStatus(null);
    }).catch(() => {
      if (!disposed && visitorStyle.gender === gender) onAvatarStatus("error");
    }).finally(() => { loading.delete(gender); });
    loading.set(gender, request);
    return request;
  };
  let finishFirstFrame: (() => void) | undefined;
  const ready = new Promise<void>((resolve) => { finishFirstFrame = resolve; });
  let finishPreviewFrame: (() => void) | undefined;
  const previewReady = new Promise<void>((resolve) => { finishPreviewFrame = resolve; });
  const completePreviewFrame = () => {
    finishPreviewFrame?.();
    finishPreviewFrame = undefined;
  };

  const frameAvatar = (frame: VisitorPreview) => {
    if (previewFrame !== frame) previewYaw = PREVIEW_FRAMES[frame].yaw;
    previewFrame = frame;
  };

  const rig = createCameraRig(camera, architecture, spawn.yaw, lockerBounds);
  let reduced = reducedMotion();
  let inspectionSpot: Vec2 | null = null;
  let room: RoomId = player.room();
  let lightingMinute = -1;
  let daylightLevel = 1;

  const loadRoom = (destination: RoomId) => {
    if (destination === "pitch") loadPitch();
    if (destination === "vip") loadVip();
    if (isBelowGallery(destination) || destination === "anfield") loadLower();
  };

  const warmNearbyRooms = (position: Vec2) => {
    if (lower && vip && stadium && anfieldReady) return;
    const near = (door: Vec2, distance: number) => Math.hypot(position.x - door.x, position.z - door.z) < distance;
    if (!lower && (near(STAIR_DOOR, 7) || near(PITCH_TUNNEL_GATE, 7))) {
      loadLower();
    } else if (!vip && near(VIP_DOOR, 7)) {
      loadVip();
    } else if (!stadium && (near(PITCH_GATE, 8) || near(PITCH_TUNNEL_GATE, 7))) {
      loadPitch();
    } else if (!anfieldReady && (near(VIP_DOOR, 5) || (isBelowGallery(room) && near(ANFIELD_LOWER_DOOR, 8)))) {
      requestSky();
      buildAnfieldStep();
    }
  };

  const updateAnfieldLighting = (now: number) => {
    lightingMinute = Math.floor(now / 60_000);
    const { daylight, horizonGlow, floodlight } = stadiumLightingAt(now);
    daylightLevel = daylight;
    outdoorSky.copy(nightSky).lerp(twilightSky, horizonGlow).lerp(daySky, daylight);
    anfield?.setLighting(daylight, floodlight);
    scene.background = (preset.shadows && stadiumSky) || outdoorSky;
    scene.backgroundIntensity = THREE.MathUtils.lerp(0.035, 0.8, daylight);
    scene.environment = room === "anfield" && preset.shadows && stadiumEnvironment
      ? stadiumEnvironment.texture
      : environment?.texture ?? null;
    scene.environmentIntensity = room === "anfield" ? THREE.MathUtils.lerp(0.28, 0.75, daylight) : 0.55;
  };

  const furnitureNear = () => {
    if (room !== "vip" && room !== "anfield") return null;
    const seat = player.seated();
    if (seat) return seat;
    const position = player.position();
    if (room === "anfield") return anfield?.seatNear(position) ?? null;
    if (!vip) return null;
    let distance = 1.66;
    let closest = null;
    for (const item of vip.furniture) {
      if (item === vip.restroom.furniture && !vip.restroom.inside(position)) continue;
      const range = Math.hypot(position.x - item.x, position.z - item.z);
      if (range >= distance || vip.obstacles.some((obstacle) => obstacle !== item.footprint && crossesObstacle(position, item, obstacle, 0))) continue;
      closest = item;
      distance = range;
    }
    return closest;
  };

  let furniturePrompt: FurniturePrompt | null = null;
  const updateFurniture = () => {
    const target = furnitureNear();
    const prompt = target ? {
      label: target.label,
      seated: player.seated() !== null,
      canSit: player.canSit(),
      canJump: player.canJumpTo(target),
    } : null;
    if (prompt?.label === furniturePrompt?.label &&
      prompt?.seated === furniturePrompt?.seated &&
      prompt?.canSit === furniturePrompt?.canSit &&
      prompt?.canJump === furniturePrompt?.canJump) return;
    furniturePrompt = prompt;
    onFurnitureChange(prompt);
  };

  const interactFurniture = (action: "sit" | "jump") => {
    const target = furnitureNear();
    if (!target) return false;
    if (action === "sit") {
      if (player.seated()) player.stand();
      else {
        player.sit(target);
        if (target.seatOnly && player.seated()) rig.reset(target.yaw, 0.26);
      }
    } else if (player.canJumpTo(target)) player.jumpTo(target);
    updateFurniture();
    return true;
  };

  let pendingExit: typeof START_POSE | null = null;
  let pendingAnfieldTravel: typeof START_POSE | null = null;
  const guideTo = (target: typeof START_POSE) => {
    pendingAnfieldTravel = null;
    chargeKick(false, true);
    reduced = reducedMotion();
    const restroom = room === "vip" ? vip?.restroom : undefined;
    const wc = restroom?.inside(player.position()) ? restroom.prompt(player.position()) : null;
    if (wc && !reduced) {
      if (wc.locked) { updateRestroom(); return; }
      if (!wc.open || wc.moving) {
        if (!wc.open) restroom?.interact("door", player.position());
        pendingExit = target;
        return;
      }
    }
    pendingExit = null;
    rig.releaseFocus();
    inspectionSpot = null;
    player.release();
    const destination = roomAt(target.x, target.z);
    loadRoom(destination);
    if (reduced && seesAnfield(destination) && !anfieldReady) {
      // Build one stand per frame before teleporting past the preload radius.
      player.stopTravel();
      pendingAnfieldTravel = target;
      requestSky();
      return;
    }
    player.travelTo(target, target.yaw, reduced, () => rig.reset(target.yaw, target === VIP_ENTRY ? 0.2 : undefined));
  };

  const focusExhibit = (exhibit: Exhibit) => {
    pendingAnfieldTravel = null;
    chargeKick(false, true);
    reduced = reducedMotion();
    rig.releaseFocus();
    inspectionSpot = player.position();
    player.release();
    const { view, distance } = framingFor(exhibit, camera);
    const spot = standingSpot(exhibit, distance);
    player.travelTo(spot, yawToward(spot, exhibit.anchor), reduced, () => {
      inspectionSpot = player.position();
      rig.setFocus(
        new THREE.Vector3(view.x, FOCUS_EYE, view.z),
        new THREE.Vector3(exhibit.anchor.x, exhibit.anchor.y, exhibit.anchor.z),
      );
    });
  };

  const raycaster = new THREE.Raycaster();
  raycaster.far = 18;
  const pointer = new THREE.Vector2();
  const canvas = renderer.domElement;
  let locked = false;

  const pick = (clientX?: number, clientY?: number) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    if (clientX === undefined || clientY === undefined) {
      pointer.set(0, 0);
    } else {
      pointer.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
    }
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickTargets, true)[0];
    if (!hit) return null;
    for (let object: THREE.Object3D | null = hit.object; object; object = object.parent) {
      const { exhibitId, fanId } = object.userData;
      if (typeof exhibitId === "string") return { point: hit.point, exhibitId };
      if (typeof fanId === "string") return { point: hit.point, fanId };
    }
    return { point: hit.point };
  };

  let drag: {
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: number;
  } | null = null;
  let punchTarget: string | null | undefined;
  let kickYaw = START_POSE.yaw;
  let kickPower = 0.25;
  let kickLofted = false;
  let lofted = false;
  let chargeStarted: number | null = null;
  let shownPower = -1;
  let chargeSource: "mouse" | "key" | "touch" | null = null;

  const inspect = (id: string) => {
    player.stopTravel();
    inspectionSpot = player.position();
    onInspect(id);
  };

  const interact = (hit: ReturnType<typeof pick>) => {
    player.stopTravel();
    const yaw = hit ? yawToward(player.position(), hit.point) : rig.yaw();
    if (player.punch(yaw)) punchTarget = hit?.fanId ?? null;
    if (hit?.exhibitId) inspect(hit.exhibitId);
  };

  const punch = () => {
    const hit = pick();
    if (hit?.exhibitId && exhibitById(hit.exhibitId)?.kind === "player") {
      interact(hit);
      return;
    }
    const yaw = rig.yaw();
    if (player.punch(fans?.aimFrom(player.position(), yaw) ?? yaw)) punchTarget = undefined;
  };

  const kick = (power = 0.25) => {
    if (finishFirstFrame || previewing) return;
    const yaw = rig.yaw();
    if (!player.kick(yaw)) return;
    player.stopTravel();
    kickYaw = yaw;
    kickPower = power;
    kickLofted = lofted;
  };

  const chargeKick = (active: boolean, cancel = false, source: typeof chargeSource = "touch") => {
    if (active) {
      if (finishFirstFrame || previewing || player.seated() || chargeStarted !== null) return;
      chargeStarted = performance.now();
      chargeSource = source;
      shownPower = 0;
      player.stopTravel();
      onShotChange({ charging: true, power: 0, lofted });
      return;
    }
    if (chargeStarted === null || (!cancel && chargeSource !== source)) return;
    const power = Math.min(1, (performance.now() - chargeStarted) / 1250);
    chargeStarted = null;
    chargeSource = null;
    onShotChange({ charging: false, power: 0, lofted });
    if (!cancel) kick(power);
  };
  const toggleLoft = () => {
    lofted = !lofted;
    onShotChange({ charging: chargeStarted !== null, power: Math.max(0, shownPower), lofted });
  };
  const updateRestroom = () => onRestroomChange(room === "vip" ? vip?.restroom.prompt(player.position()) ?? null : null);
  const interactRestroom = (action: "door" | "lock") => {
    if (room !== "vip" || !vip) return;
    vip.restroom.interact(action, player.position());
    updateRestroom();
  };

  const lock = () => {
    if (finishFirstFrame || previewing) return;
    container.focus({ preventScroll: true });
    if (locked || typeof canvas.requestPointerLock !== "function") return;
    // Browsers refuse a re-lock right after Esc; the next click simply retries.
    Promise.resolve(canvas.requestPointerLock()).catch(() => undefined);
  };

  const onPointerLockChange = () => {
    locked = document.pointerLockElement === canvas;
    if (locked) container.focus({ preventScroll: true });
    else { player.release(); chargeKick(false, true); }
    canvas.style.cursor = locked ? "" : "crosshair";
    onLockChange(locked);
  };

  const onMouseMove = (event: MouseEvent) => {
    if (!locked || (!event.movementX && !event.movementY)) return;
    player.stopTravel();
    rig.look(event.movementX, event.movementY);
  };

  const onMouseDown = (event: MouseEvent) => {
    if (previewing || finishFirstFrame) return;
    const aiming = document.pointerLockElement === canvas;
    if (event.button === 2 && (aiming || event.target === canvas)) {
      event.preventDefault();
      container.focus({ preventScroll: true });
      chargeKick(true, false, "mouse");
    }
    if (aiming && event.button === 0) interact(pick());
  };

  const onMouseUp = (event: MouseEvent) => {
    if (event.button === 2) chargeKick(false, false, "mouse");
  };

  const onPointerDown = (event: PointerEvent) => {
    if (document.pointerLockElement === canvas || drag || event.button !== 0) return;
    container.focus({ preventScroll: true });
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: 0,
    };
  };

  const onPointerMove = (event: PointerEvent) => {
    if (locked) return;
    if (drag && drag.id === event.pointerId) {
      drag.moved = Math.max(
        drag.moved,
        Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY),
      );
      if (drag.moved > CLICK_SLOP) {
        if (previewing) previewYaw += (event.clientX - drag.lastX) * 0.009;
        else {
          player.stopTravel();
          rig.look((drag.lastX - event.clientX) * 1.2, (drag.lastY - event.clientY) * 1.2);
        }
        drag.lastX = event.clientX;
        drag.lastY = event.clientY;
      }
      return;
    }
  };

  const onPointerUp = (event: PointerEvent) => {
    if (locked || !drag || drag.id !== event.pointerId) return;
    const clicked = drag.moved <= CLICK_SLOP &&
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <= CLICK_SLOP;
    drag = null;
    if (!clicked || previewing) return;
    if (event.pointerType === "mouse" && typeof canvas.requestPointerLock === "function") lock();
    else interact(pick(event.clientX, event.clientY));
  };

  const onPointerCancel = (event: PointerEvent) => {
    if (drag?.id === event.pointerId) drag = null;
  };

  const onWheel = (event: WheelEvent) => {
    if (previewing) return;
    event.preventDefault();
    rig.zoom(Math.sign(event.deltaY) * 0.4);
  };

  let nearby: string | null = null;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code === "Escape") chargeKick(false, true);
    if (finishFirstFrame || previewing || event.metaKey || event.ctrlKey || event.altKey) return;
    const free = locked ||
      event.target === container ||
      event.target === canvas ||
      event.target === document.body;
    if (!free) return;

    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) player.jump();
      return;
    }
    if (event.code === "KeyK") {
      event.preventDefault();
      if (!event.repeat) chargeKick(true, false, "key");
      return;
    }
    if (event.code === "KeyB" || event.code === "KeyL" || event.code === "KeyV") {
      event.preventDefault();
      if (!event.repeat) {
        if (event.code === "KeyV") toggleLoft();
        else interactRestroom(event.code === "KeyB" ? "door" : "lock");
      }
      return;
    }
    if (event.code === "KeyR" && room === "vip") {
      event.preventDefault();
      if (!event.repeat) interactFurniture("jump");
      return;
    }
    if (event.code === "KeyF" || event.code === "Enter") {
      event.preventDefault();
      if (!event.repeat) {
        if (interactFurniture("sit")) return;
        const id = pick()?.exhibitId ?? nearby;
        if (id) inspect(id);
      }
      return;
    }

    const key = KEY_MAP[event.code];
    player.setRun(event.shiftKey);
    if (!key) return;
    event.preventDefault();
    player.hold(key, true);
  };

  const onKeyUp = (event: KeyboardEvent) => {
    if (event.code === "KeyK") chargeKick(false, false, "key");
    player.setRun(event.shiftKey);
    const key = KEY_MAP[event.code];
    if (key) player.hold(key, false);
  };

  const onBlur = () => { player.release(); chargeKick(false, true); };
  const onVisibilityChange = () => { if (document.hidden) onBlur(); };
  const onContextMenu = (event: MouseEvent) => {
    if (!previewing) event.preventDefault();
  };

  canvas.style.cursor = "crosshair";
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("lostpointercapture", onPointerCancel);
  canvas.addEventListener("pointerleave", onPointerCancel);
  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  document.addEventListener("pointerlockchange", onPointerLockChange);
  document.addEventListener("mousedown", onMouseDown);
  document.addEventListener("mouseup", onMouseUp);
  document.addEventListener("visibilitychange", onVisibilityChange);
  document.addEventListener("mousemove", onMouseMove);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  container.addEventListener("blur", onBlur);

  const updateNearby = () => {
    const position = player.position();
    const yaw = rig.yaw();
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const room = player.room();
    let best: string | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    for (const exhibit of EXHIBITS) {
      if (ZONE_ROOM[exhibit.zone] !== room || exhibit.kind === "lockers") continue;
      const dx = exhibit.anchor.x - position.x;
      const dz = exhibit.anchor.z - position.z;
      // Only exhibits whose face points toward the visitor count.
      if (dx * exhibit.facing.x + dz * exhibit.facing.z > 0) continue;
      const distance = Math.hypot(dx, dz);
      const range = Math.max(exhibit.distance, exhibit.span * 0.9) + 1.2;
      if (distance < 0.01 || distance > range) continue;
      const cosine = (dx * forwardX + dz * forwardZ) / distance;
      const angle = Math.acos(Math.min(1, Math.max(-1, cosine)));
      if (angle > NEARBY_ANGLE) continue;
      const score = distance * (1 + angle);
      if (score < bestScore) {
        bestScore = score;
        best = exhibit.id;
      }
    }

    if (best === nearby) return;
    nearby = best;
    onNearby(best);
  };

  const updateLens = () => {
    const onPitch = room === "pitch" || room === "anfield";
    const horizontal = onPitch ? 1.55 : 1.1;
    const maxVerticalFov = THREE.MathUtils.radToDeg(2 * Math.atan(horizontal / camera.aspect));
    camera.fov = Math.min(camera.aspect < 0.8 ? 70 : onPitch ? 86 : 60, maxVerticalFov);
    camera.far = seesAnfield(room) ? 215 : 60;
    camera.updateProjectionMatrix();
  };
  const resize = () => {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const pixelRatio = Math.min(window.devicePixelRatio, preset.density, Math.sqrt(preset.pixels / (width * height)));
    renderer.setDrawingBufferSize(width, height, pixelRatio);
    camera.aspect = width / height;
    updateLens();
    previewCamera.aspect = width / height;
    previewCamera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();


  let last = 0;
  let elapsed = 0;
  let nearbyClock = 0;
  let qualityClock = 0;
  let sampleFrames = 0;
  let harbourLeaving = false;
  let tourTime = 0;
  let requestedCrowdModel = false;
  const setLevel = (next: GraphicsPreset) => {
    level = next;
    preset = GRAPHICS_PRESETS[level];
    renderer.shadowMap.enabled = preset.shadows;
    lighting.setShadows(preset.shadows);
    fans?.setDetailed(preset.shadows);
    if (preset.shadows && !finishFirstFrame) void ensureAvatar("male");
    lightingMinute = -1;
    onGraphicsLevel(level);
    resize();
    if (seesAnfield(room)) requestSky();
  };
  onGraphicsLevel(level);

  let fontsLoaded = false;
  void fontsReady.then(() => { fontsLoaded = true; });
  function* prepareGallery() {
    requestEnvironment();
    void ensureAvatar(visitorStyle.gender);
    while (!fontsLoaded) yield;
    yield* buildGallery();

    const textures = new Set<THREE.Texture>();
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.LineSegments || object instanceof THREE.Sprite)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) textures.add(value);
        }
      }
    });
    let batchStart = performance.now();
    for (const texture of textures) {
      if (texture.image) renderer.initTexture(texture);
      if (performance.now() - batchStart >= 3) {
        yield;
        batchStart = performance.now();
      }
    }
    yield;

    applyEnvironment();
    yield;
    const elevation = floorElevation(room, spawn);
    rig.update(0, spawn, elevation, true);
    fans?.update(0, 0);
    lighting.update(1, { ...spawn, y: elevation }, false, daylightLevel, preset.shadowHz);
    let compiled = false;
    void renderer.compileAsync(scene, camera).finally(() => { compiled = true; }).catch(() => undefined);
    while (!compiled) yield;

    // Exercise the first view on the actual framebuffer, including its shadow pass.
    // The preview is drawn over this pixel before the browser presents the frame.
    const wasPreviewing = avatar.root.parent === preview;
    if (wasPreviewing) scene.add(avatar.root);
    avatar.root.position.set(spawn.x, elevation, spawn.z);
    renderer.setScissor(0, 0, 1, 1);
    renderer.setScissorTest(true);
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setScissorTest(false);
      if (wasPreviewing) {
        preview.add(avatar.root);
        avatar.root.position.set(0, 0, 0);
      }
    }
  }
  const startup = prepareGallery();

  const animate = (time: number) => {
    if (document.hidden || harbourLeaving) { last = 0; return; }
    // Cap the step so a stalled tab does not teleport, but let slow devices keep pace.
    const frameTime = last ? (time - last) / 1000 : 0;
    const dt = Math.min(frameTime, 0.095);
    last = time;
    elapsed += dt;
    if (finishFirstFrame && !finishPreviewFrame && startup.next().done) {
      finishFirstFrame();
      finishFirstFrame = undefined;
    }
    if (!finishFirstFrame && !previewing) {
      tourTime += dt;
      if (tourTime >= 0.75) {
        applyEnvironment();
        if (!requestedCrowdModel && preset.shadows && visitorStyle.gender !== "male") {
          requestedCrowdModel = true;
          void ensureAvatar("male");
        }
      }
    }
    if (chargeStarted !== null) {
      const power = Math.min(1, Math.floor((performance.now() - chargeStarted) / 12.5) / 100);
      if (power !== shownPower) {
        shownPower = power;
        onShotChange({ charging: true, power, lofted });
      }
    }
    nearbyClock += dt;
    if (goalNotice > 0) {
      goalNotice = Math.max(0, goalNotice - dt);
      if (goalNotice === 0) onGoalChange(false);
    }
    if (!finishFirstFrame && !previewing && quality === "auto" && level !== "low" && frameTime > 0) {
      qualityClock += Math.min(0.35, frameTime);
      sampleFrames += 1;
      if (qualityClock >= 2.5) {
        const fps = sampleFrames / qualityClock;
        if (fps < 40) setLevel("low");
        qualityClock = 0;
        sampleFrames = 0;
      }
    }

    if (previewing) {
      const frame = PREVIEW_FRAMES[previewFrame];
      const heightScale = visitorStyle.gender === "female" ? 0.92 : 1;
      const aspect = Math.min(1, previewCamera.aspect);
      previewHeight = THREE.MathUtils.damp(previewHeight, frame.height * heightScale, 12, dt);
      previewDepth = THREE.MathUtils.damp(previewDepth, frame.depth * heightScale / Math.sqrt(aspect), 12, dt);
      previewCamera.position.set(0, previewHeight + 0.035, previewDepth);
      previewCamera.lookAt(0, previewHeight, 0);
      avatar.body.rotation.y = previewYaw;
      if (previewKick !== null) {
        previewKick += dt;
        if (previewKick >= KICK_DURATION) previewKick = null;
      }
      avatar.pose({
        speed: 0, phase: 0, airborne: false, punch: null,
        kick: previewKick === null ? null : Math.max(0, previewKick) / KICK_DURATION,
        stagger: 0, time: elapsed,
      }, dt);
      preview.environment = scene.environment;
      preview.environmentIntensity = scene.environmentIntensity;
      renderer.render(preview, previewCamera);
      completePreviewFrame();
      return;
    }
    if (finishFirstFrame) {
      completePreviewFrame();
      return;
    }

    const turn = (player.holding("turnLeft") ? 1 : 0) - (player.holding("turnRight") ? 1 : 0);
    if (turn) {
      player.stopTravel();
      rig.turn(turn * KEY_TURN_SPEED * dt);
    }
    if (player.moving()) rig.releaseFocus();

    if (turn || player.moving()) pendingAnfieldTravel = null;
    if (pendingAnfieldTravel) {
      buildAnfieldStep();
      if (anfieldReady) guideTo(pendingAnfieldTravel);
    } else {
      warmNearbyRooms(player.position());
    }
    const contact = player.update(dt, rig.yaw());
    const nextRoom = player.room();
    if (nextRoom !== room) {
      room = nextRoom;
      loadRoom(room);
      if (seesAnfield(room)) {
        // Catch up if the player reaches the doorway before preloading finishes.
        while (!anfieldReady) buildAnfieldStep();
        if (anfield) anfield.group.visible = true;
        requestSky();
        updateAnfieldLighting(Date.now());
      }
      else {
        if (anfield) anfield.group.visible = false;
        scene.background = indoorBackground;
        scene.environment = environment?.texture ?? null;
        scene.environmentIntensity = 0.55;
      }
      updateLens();
      onRoomChange(room);
      updateFurniture();
    }
    if (contact === "punch" && punchTarget !== null) {
      fans?.hit(player.position(), player.facing(), punchTarget);
    }
    if (contact === "kick") {
      const point = player.position();
      if (!anfieldStandAt(point)) balls?.kick(point, kickYaw, room === "anfield", kickPower, kickLofted);
    }
    balls?.update(dt);
    stadium?.update(dt);
    if (player.travelling()) rig.chase(player.facing(), dt);
    fans?.update(dt, elapsed);
    built.forEach(({ animate }) => animate?.(elapsed));

    const position = player.position();
    const elevation = floorElevation(room, position);
    vip?.restroom.update(dt, position);
    if (pendingExit) {
      if (player.moving()) pendingExit = null;
      else {
        const prompt = vip?.restroom.prompt(position);
        if (prompt?.open && !prompt.moving) guideTo(pendingExit);
      }
    }
    if (!harbourLeaving && room === "corridor" && position.x <= HARBOUR_EXIT.x + 0.12 &&
      Math.abs(position.z - HARBOUR_EXIT.z) < EXIT.halfWidth - WALKER_RADIUS) {
      harbourLeaving = true;
      player.release();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      onHarbourExit();
      return;
    }
    lighting.update(dt, { ...position, y: elevation }, room === "anfield", daylightLevel, preset.shadowHz);
    lower?.updateLighting(isBelowGallery(room) ? { ...position, y: elevation + 1.6 } : null);
    avatar.root.position.set(position.x, elevation, position.z);
    avatar.setHeight(player.height());
    avatar.body.rotation.y = player.facing();
    avatar.pose(player.motion(elapsed), dt);
    social.update({ x: position.x, y: elevation + player.height(), z: position.z,
      yaw: player.facing(), style: visitorStyle, motion: player.motion(elapsed) }, dt);
    marker.group.position.set(position.x, elevation, position.z);
    marker.group.rotation.y = player.facing();

    if (inspectionSpot && !player.travelling()) {
      const away = Math.hypot(position.x - inspectionSpot.x, position.z - inspectionSpot.z);
      if (away > UNFOCUS_DISTANCE) {
        inspectionSpot = null;
        rig.releaseFocus();
        onUnfocus();
      }
    }

    const standSpot = room === "anfield" ? anfieldStandAt(position) : null;
    const cameraLimit = room === "vip" && vip?.restroom.inside(position) ? 1.1
      : standSpot?.row ? (player.seated() ? 1.45 : 2.15) : undefined;
    rig.update(dt, position, elevation + player.height(), reduced, cameraLimit, stairCeilingAt(room, position));
    if (anfield?.group.visible) anfield.update(dt, camera, preset.seatRange);
    // Keep the close-up and the view from a cramped doorway clear.
    avatar.root.visible = !rig.focused() && rig.reach() > 0.9;
    marker.group.visible = avatar.root.visible && room !== "stairs" && room !== "anfieldTunnel" && !standSpot;

    if (nearbyClock > NEARBY_INTERVAL) {
      nearbyClock = 0;
      const now = Date.now();
      if (anfield?.group.visible && Math.floor(now / 60_000) !== lightingMinute) updateAnfieldLighting(now);
      if (room === "vip") vip?.updateScreen(now);
      if (room === "vip" || room === "anfield") updateFurniture();
      updateRestroom();
      updateNearby();
    }
    renderer.render(scene, camera);
  };

  const stopRendering = () => {
    renderer.setAnimationLoop(null);
    player.release();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    onRenderError();
    completePreviewFrame();
    finishFirstFrame?.();
    finishFirstFrame = undefined;
  };
  canvas.addEventListener("webglcontextlost", stopRendering);
  renderer.setAnimationLoop((time) => {
    try {
      animate(time);
    } catch (error) {
      stopRendering();
      console.error("Liverpool 3D scene stopped", error);
    }
  });

  return {
    ready,
    sendChat: social.send,
    greet: social.greet,
    previewReady,
    setGraphics: (next) => {
      quality = next;
      qualityClock = 0;
      sampleFrames = 0;
      setLevel(quality === "auto" ? preferredPreset : quality);
    },
    walkToHarbour: () => guideTo(HARBOUR_EXIT),
    focus: (id) => {
      const exhibit = exhibitById(id);
      if (exhibit) focusExhibit(exhibit);
    },
    dismiss: () => {
      if (!inspectionSpot) return;
      inspectionSpot = null;
      player.stopTravel();
      rig.releaseFocus();
    },
    reset: () => {
      balls?.reset();
      vip?.restroom.reset();
      pendingExit = null;
      pendingAnfieldTravel = null;
      chargeKick(false, true);
      player.release();
      rig.releaseFocus();
      inspectionSpot = null;
      player.travelTo(START_POSE, START_POSE.yaw, true, () => rig.reset(START_POSE.yaw));
    },
    walkToStadium: (destination) => {
      if (destination === "vip") guideTo(room === "vip" ? VIP_CORRIDOR : VIP_ENTRY);
      else if (destination === "lower") guideTo(isBelowGallery(room) ? STAIR_CORRIDOR : LOWER_ENTRY);
      else if (destination === "anfield") guideTo(room === "anfield" || room === "anfieldTunnel" ? LOWER_ENTRY : ANFIELD_ENTRY);
      else guideTo(room === "pitch" ? PITCH_CORRIDOR : PITCH_ENTRY);
    },
    hold: (key, active) => player.hold(key, active),
    lock,
    customize: (active) => {
      chargeKick(false, true);
      previewing = active;
      previewKick = null;
      drag = null;
      if (active) {
        social.pause();
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        player.release();
        previewFrame = "kit";
        previewHeight = PREVIEW_FRAMES.kit.height;
        previewDepth = PREVIEW_FRAMES.kit.depth;
        previewYaw = PREVIEW_FRAMES.kit.yaw;
        preview.add(avatar.root);
        avatar.root.position.set(0, 0, 0);
        avatar.root.visible = true;
        avatar.setHeight(0);
      } else {
        scene.add(avatar.root);
        container.focus({ preventScroll: true });
      }
      canvas.style.cursor = active ? "grab" : "crosshair";
    },
    style: (choice, frame) => {
      visitorStyle = choice;
      avatar.style(choice);
      ensureAvatar(choice.gender);
      frameAvatar(frame);
      if (frame === "face") previewYaw = PREVIEW_FRAMES.face.yaw;
    },
    tryKick: () => {
      if (!previewing) return;
      frameAvatar("full");
      previewYaw = Math.PI + (visitorStyle.foot === "left" ? 0.94 : -0.94);
      previewKick = -0.25;
    },
    jump: () => player.jump(),
    interactFurniture: (action) => {
      container.focus({ preventScroll: true });
      interactFurniture(action);
    },
    punch,
    kick: () => kick(),
    chargeKick,
    toggleLoft,
    interactRestroom,
    dispose: () => {
      social.dispose();
      disposed = true;
      completePreviewFrame();
      finishFirstFrame?.();
      renderer.setAnimationLoop(null);
      observer.disconnect();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      canvas.removeEventListener("webglcontextlost", stopRendering);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("lostpointercapture", onPointerCancel);
      canvas.removeEventListener("pointerleave", onPointerCancel);
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("wheel", onWheel);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      container.removeEventListener("blur", onBlur);
      if (previewing) scene.add(avatar.root);
      anfield?.dispose();
      disposeTree(scene);
      surfaces.dispose();
      lighting.dispose();
      environment?.dispose();
      environmentSource?.dispose();
      stadiumEnvironment?.dispose();
      stadiumSky?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
};
