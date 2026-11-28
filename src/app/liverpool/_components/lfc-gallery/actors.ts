import * as THREE from "three";

import { createAvatar, createNameTag } from "./avatar";
import type { Avatar, AvatarFactory, AvatarLook } from "./avatar";
import { ANFIELD_TABLE } from "./layout";
import { resolve, shortestTurn, yawToward } from "./navigation";
import { PALETTE } from "./palette";
import type { Obstacle, Vec2 } from "./type";

const REACH = 1.5;
const REACH_ANGLE = 1.1;
/** How far and how wide a punch looks for someone to turn toward. */
const AIM_RANGE = 1.9;
const AIM_ANGLE = 1.9;
const KNOCK_SPEED = 4.8;
const STAGGER_TIME = 0.8;
const RETURN_SPEED = 1.3;
const BODY_RADIUS = 0.3;

type FanSpec = {
  id: string;
  name: string;
  home: Vec2;
  /** Point the fan stands looking at. */
  lookAt: Vec2;
  look: Partial<AvatarLook> & { number: string };
};

// Ambient NPC visitors; live participants are managed separately by social.ts.
const FANS: FanSpec[] = [
  { id: "fan-kop", name: "Fan Kop", home: { x: -6.2, z: 6.3 }, lookAt: ANFIELD_TABLE, look: { number: "7", hair: "#3a2414" } },
  { id: "fan-hanoi", name: "Scouser Hà Nội", home: { x: -8.6, z: -2.6 }, lookAt: { x: -12, z: -2.6 }, look: { number: "8", skin: "#d9a982" } },
  { id: "fan-saigon", name: "The Red Sài Gòn", home: { x: 8.6, z: 2.2 }, lookAt: { x: 12, z: 2.2 }, look: { number: "11", skin: "#9c6b4a", hair: "#111111" } },
  { id: "fan-corridor", name: "Khách tham quan", home: { x: 12, z: 11.7 }, lookAt: { x: 12, z: 13 }, look: { number: "9", shirt: PALETTE.cream, shorts: "#1c1c1c", socks: PALETTE.cream } },
  { id: "fan-dressing", name: "Cậu bé Anfield", home: { x: 24.6, z: 5.6 }, lookAt: { x: 22, z: 1.6 }, look: { number: "4", hair: "#b88a4a" } },
];

const BASE_LOOK: AvatarLook = {
  shirt: PALETTE.red,
  shorts: PALETTE.cream,
  socks: PALETTE.red,
  skin: "#c68d68",
  hair: "#1d1410",
  number: "",
};

type Fan = {
  id: string;
  avatar: Avatar;
  target: THREE.Mesh;
  home: Vec2;
  homeYaw: number;
  position: Vec2;
  facing: number;
  knock: Vec2;
  stagger: number;
  flash: number;
  speed: number;
  phase: number;
};

const burstTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.translate(64, 64);
    ctx.beginPath();
    for (let index = 0; index < 16; index += 1) {
      const radius = index % 2 ? 22 : 58;
      const angle = (index / 16) * Math.PI * 2;
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.flameCore;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.red;
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/** Visitors that can be bumped by a punch and then wander back to their spot. */
export const createFans = (
  parent: THREE.Object3D,
  fontFamily: string,
  staticObstacles: Obstacle[],
  decorLayer: number,
  shadowMap: THREE.Texture,
) => {
  // A simple pick shape avoids raycasting against the skinned triangles on hover.
  const targetGeometry = new THREE.CapsuleGeometry(0.25, 1.24, 4, 8);
  const targetMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const fans: Fan[] = FANS.map((spec) => {
    const avatar = createAvatar({ ...BASE_LOOK, ...spec.look }, shadowMap);
    const target = new THREE.Mesh(targetGeometry, targetMaterial);
    target.position.y = 0.88;
    const tag = createNameTag(spec.name, fontFamily);
    tag.position.y = 2.1;
    tag.layers.set(decorLayer);
    avatar.root.add(tag, target);
    avatar.root.name = `lfc-fan-${spec.id}`;
    avatar.root.userData.fanId = spec.id;
    parent.add(avatar.root);
    const homeYaw = yawToward(spec.home, spec.lookAt);
    return {
      id: spec.id,
      avatar,
      target,
      home: spec.home,
      homeYaw,
      position: { ...spec.home },
      facing: homeYaw,
      knock: { x: 0, z: 0 },
      stagger: 0,
      flash: 0,
      speed: 0,
      phase: Math.random() * Math.PI * 2,
    };
  });

  const bursts: { sprite: THREE.Sprite; age: number }[] = [];
  const burstMaterial = new THREE.SpriteMaterial({
    map: burstTexture(),
    transparent: true,
    depthWrite: false,
  });
  let detailed = false;
  let modelFactory: AvatarFactory | undefined;
  let nextModel = 0;
  let modelDelay = 0.75;

  return {
    targets: fans.map(({ target }) => target),
    setDetailed: (enabled: boolean) => {
      detailed = enabled;
      fans.forEach(({ avatar }) => avatar.setDetailed(enabled));
    },
    useModel: (factory: AvatarFactory) => { modelFactory = factory; },
    /** Yaw toward the closest fan in a wide cone in front, for aim assist. */
    aimFrom: (from: Vec2, facing: number) => {
      let best: number | null = null;
      let bestDistance = AIM_RANGE;
      for (const fan of fans) {
        const distance = Math.hypot(fan.position.x - from.x, fan.position.z - from.z);
        const yaw = yawToward(from, fan.position);
        if (distance >= bestDistance || Math.abs(shortestTurn(yaw - facing)) > AIM_ANGLE) continue;
        bestDistance = distance;
        best = yaw;
      }
      return best;
    },
    obstacles: (): Obstacle[] =>
      fans.map((fan) => ({ kind: "circle", x: fan.position.x, z: fan.position.z, r: BODY_RADIUS })),
    /** Knocks back every fan in front of the attacker; returns the ids hit. */
    hit: (from: Vec2, facing: number, targetId?: string) => {
      const forwardX = -Math.sin(facing);
      const forwardZ = -Math.cos(facing);
      const hits: string[] = [];

      for (const fan of fans) {
        if (targetId && fan.id !== targetId) continue;
        const dx = fan.position.x - from.x;
        const dz = fan.position.z - from.z;
        const distance = Math.hypot(dx, dz);
        if (distance > REACH || distance < 1e-3) continue;
        const cosine = (dx * forwardX + dz * forwardZ) / distance;
        if (Math.acos(Math.min(1, Math.max(-1, cosine))) > REACH_ANGLE) continue;

        fan.knock = { x: (dx / distance) * KNOCK_SPEED, z: (dz / distance) * KNOCK_SPEED };
        fan.stagger = 1;
        fan.flash = 0.7;
        fan.facing = yawToward(fan.position, from);
        hits.push(fan.id);

        const sprite = new THREE.Sprite(burstMaterial.clone());
        sprite.position.set(from.x + dx * 0.7, 1.35, from.z + dz * 0.7);
        sprite.layers.set(decorLayer);
        parent.add(sprite);
        bursts.push({ sprite, age: 0 });
      }
      return hits;
    },
    update: (dt: number, time: number) => {
      if (detailed && modelFactory && nextModel < fans.length) {
        modelDelay -= dt;
        if (modelDelay <= 0) {
          fans[nextModel++].avatar.useModel(modelFactory);
          modelDelay = 0.25;
        }
      }
      for (const fan of fans) {
        const knocked = Math.hypot(fan.knock.x, fan.knock.z) > 0.05;
        if (knocked) {
          const next = resolve(
            fan.position.x + fan.knock.x * dt,
            fan.position.z + fan.knock.z * dt,
            staticObstacles,
          );
          fan.position = next;
          const damping = Math.exp(-dt * 6);
          fan.knock = { x: fan.knock.x * damping, z: fan.knock.z * damping };
          fan.speed = 0;
        } else if (fan.stagger <= 0) {
          const dx = fan.home.x - fan.position.x;
          const dz = fan.home.z - fan.position.z;
          const away = Math.hypot(dx, dz);
          if (away > 0.08) {
            const step = Math.min(away, RETURN_SPEED * dt);
            fan.position = resolve(
              fan.position.x + (dx / away) * step,
              fan.position.z + (dz / away) * step,
              staticObstacles,
            );
            fan.facing += shortestTurn(yawToward(fan.position, fan.home) - fan.facing) * Math.min(1, dt * 8);
            fan.speed = RETURN_SPEED;
          } else {
            fan.facing += shortestTurn(fan.homeYaw - fan.facing) * Math.min(1, dt * 3);
            fan.speed = 0;
          }
        }

        fan.stagger = Math.max(0, fan.stagger - dt / STAGGER_TIME);
        fan.flash = Math.max(0, fan.flash - dt * 3);
        fan.phase += dt * (4 + fan.speed * 2.2);
        fan.avatar.root.position.set(fan.position.x, 0, fan.position.z);
        fan.avatar.body.rotation.y = fan.facing;
        fan.avatar.pose({
          speed: fan.speed,
          phase: fan.phase,
          airborne: false,
          punch: null,
          stagger: fan.stagger,
          time: time + fan.phase,
        }, dt);
        fan.avatar.flash(fan.flash);
      }

      for (let index = bursts.length - 1; index >= 0; index -= 1) {
        const burst = bursts[index];
        burst.age += dt;
        const t = burst.age / 0.35;
        burst.sprite.scale.setScalar(0.25 + t * 0.55);
        burst.sprite.material.opacity = Math.max(0, 1 - t);
        if (t >= 1) {
          parent.remove(burst.sprite);
          burst.sprite.material.dispose();
          bursts.splice(index, 1);
        }
      }
    },
  };
};
