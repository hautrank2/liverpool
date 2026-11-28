import * as THREE from "three";

import { createJerseyPrint } from "./kit-texture";
import { PALETTE } from "./palette";
import { KICK_CONTACT } from "./player";
import { DEFAULT_VISITOR_STYLE, jerseyNumber, visitorKit } from "./visitor-style";
import type { VisitorStyle } from "./visitor-style";

export const kickSwing = (progress: number) => {
  const windUp = 0.16;
  if (progress < windUp) return -0.19 * THREE.MathUtils.smoothstep(progress, 0, windUp);
  if (progress < KICK_CONTACT) {
    return THREE.MathUtils.lerp(-0.19, 0.67, THREE.MathUtils.smoothstep(progress, windUp, KICK_CONTACT));
  }
  return 0.67 * (1 - THREE.MathUtils.smoothstep(progress, KICK_CONTACT, 1));
};

export type AvatarLook = {
  shirt: string;
  shorts: string;
  socks: string;
  skin: string;
  hair: string;
  /** Printed on the shirt back. */
  number: string;
};

/** Everything the rig needs to pose the avatar for one frame. */
export type AvatarMotion = {
  /** Greeting progress, 0–1. */
  wave?: number;
  /** Ground speed in m/s; drives stride length. */
  speed: number;
  /** Stride phase in radians. */
  phase: number;
  airborne: boolean;
  seated?: boolean;
  /** Punch progress 0–1, or null when not punching. */
  punch: number | null;
  kick?: number | null;
  /** Knock-back recovery 1 → 0. */
  stagger: number;
  time: number;
};

export type AvatarRig = {
  group: THREE.Group;
  pose: (motion: AvatarMotion, dt: number) => void;
  flash: (amount: number) => void;
  style: (choice: VisitorStyle) => void;
};

export type AvatarFactory = (look: AvatarLook) => AvatarRig;

export type Avatar = {
  root: THREE.Group;
  /** Rotate this group for facing; the root only carries position. */
  body: THREE.Group;
  setDetailed: (detailed: boolean) => void;
  useModel: (factory: AvatarFactory, gender?: VisitorStyle["gender"]) => void;
  style: (choice: VisitorStyle) => void;
  setHeight: (height: number) => void;
  pose: (motion: AvatarMotion, dt: number) => void;
  flash: (amount: number) => void;
};

const box = (
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  return mesh;
};

// Feet at y = 0, about 1.75 m tall; the avatar faces local -z like the camera.
export const createAvatar = (look: AvatarLook, shadowMap: THREE.Texture): Avatar => {
  const material = (color: string, roughness = 0.6) =>
    new THREE.MeshStandardMaterial({ color, roughness });
  const shirt = material(look.shirt, 0.55);
  const shorts = material(look.shorts);
  const socks = material(look.socks);
  const skin = material(look.skin, 0.7);
  const hair = material(look.hair, 0.8);
  const boots = material("#141414", 0.4);
  const flashing = [shirt, shorts, skin];

  const root = new THREE.Group();
  const body = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.82;
  const torso = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.96),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.58, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.008;
  root.add(shadow, body);
  body.add(hips);
  hips.add(torso);

  const leg = (side: number) => {
    const pivot = new THREE.Group();
    const knee = new THREE.Group();
    pivot.position.set(side * 0.105, 0, 0);
    knee.position.y = -0.39;
    pivot.add(
      box([0.17, 0.26, 0.2], [0, -0.12, 0], shorts),
      box([0.13, 0.14, 0.14], [0, -0.32, 0], skin),
      knee,
    );
    knee.add(
      box([0.14, 0.3, 0.15], [0, -0.14, 0], socks),
      box([0.15, 0.1, 0.25], [0, -0.38, -0.04], boots),
    );
    hips.add(pivot);
    return { pivot, knee };
  };

  const arm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.28, 0.49, 0);
    pivot.add(
      box([0.13, 0.22, 0.15], [0, -0.09, 0], shirt),
      box([0.11, 0.3, 0.12], [0, -0.34, 0], skin),
      box([0.12, 0.1, 0.13], [0, -0.53, 0], skin),
    );
    torso.add(pivot);
    return pivot;
  };

  const left = leg(-1);
  const right = leg(1);
  torso.add(
    box([0.4, 0.15, 0.23], [0, 0.03, 0], shorts),
    box([0.44, 0.5, 0.25], [0, 0.31, 0], shirt),
    box([0.2, 0.04, 0.2], [0, 0.57, 0], material(PALETTE.cream)),
  );
  const armLeft = arm(-1);
  const armRight = arm(1);

  const jerseyPrint = createJerseyPrint(look.number);
  jerseyPrint.texture.flipY = true;
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(0.35, 0.36),
    new THREE.MeshBasicMaterial({ map: jerseyPrint.texture, color: PALETTE.cream, transparent: true }),
  );
  back.position.set(0, 0.33, 0.128);
  torso.add(back);

  const head = new THREE.Group();
  head.position.y = 0.6;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), skin);
  skull.position.y = 0.17;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.178, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hair,
  );
  cap.position.y = 0.19;
  cap.rotation.x = 0.25;
  const eyes = new THREE.MeshBasicMaterial({ color: "#151010" });
  head.add(
    box([0.08, 0.07, 0.08], [0, 0.01, 0], skin),
    skull,
    cap,
    box([0.035, 0.05, 0.02], [-0.06, 0.18, -0.162], eyes),
    box([0.035, 0.05, 0.02], [0.06, 0.18, -0.162], eyes),
  );
  torso.add(head);

  const rigs: Partial<Record<VisitorStyle["gender"], AvatarRig>> = {};
  let choice: VisitorStyle | undefined;
  let detailed = true;
  const activeRig = () => detailed ? rigs[choice?.gender ?? DEFAULT_VISITOR_STYLE.gender] : undefined;
  const showActiveRig = () => {
    const active = activeRig();
    for (const rig of Object.values(rigs)) rig.group.visible = rig === active;
    hips.visible = !active;
  };

  return {
    root,
    body,
    setDetailed: (next) => { detailed = next; showActiveRig(); },
    useModel: (factory, gender = DEFAULT_VISITOR_STYLE.gender) => {
      if (rigs[gender]) return;
      const rig = factory(look);
      rigs[gender] = rig;
      if (choice?.gender === gender) rig.style(choice);
      body.add(rig.group);
      showActiveRig();
    },
    style: (next) => {
      choice = next;
      showActiveRig();
      const rig = activeRig();
      if (rig) {
        rig.style(next);
        return;
      }
      const kit = visitorKit(next.kit);
      shirt.color.set(kit.shirt);
      shorts.color.set(kit.shorts);
      socks.color.set(kit.socks);
      back.material.color.set(kit.print);
      jerseyPrint.write(next.name, jerseyNumber(next.number));
      cap.visible = next.hair !== "shaved";
      cap.scale.y = next.hair === "short02" ? 1 : 0.86;
    },
    setHeight: (height) => {
      body.position.y = height;
      const lift = Math.max(0, height);
      shadow.material.opacity = 0.58 / (1 + 2.5 * lift);
      shadow.scale.setScalar(1 + lift * 0.6);
    },
    pose: (motion, dt) => {
      const rig = activeRig();
      if (rig) {
        rig.pose(motion, dt);
        return;
      }
      const { speed, phase, airborne, seated, punch, kick, stagger, time } = motion;
      const stride = Math.min(1, speed / 3.2);
      const swing = Math.sin(phase) * 0.75 * stride;
      const idle = Math.sin(time * 1.8) * 0.02;

      left.pivot.rotation.x = seated ? Math.PI / 2 : airborne ? -0.55 : swing;
      right.pivot.rotation.x = seated ? Math.PI / 2 : airborne ? 0.35 : -swing;
      left.knee.rotation.x = right.knee.rotation.x = seated ? -Math.PI / 2 : 0;
      armLeft.rotation.set(airborne ? 0.4 : -swing * 0.8, 0, airborne ? -0.5 : 0.05);
      armRight.rotation.set(airborne ? 0.4 : swing * 0.8, 0, airborne ? 0.5 : -0.05);
      hips.position.y = 0.82 + Math.abs(Math.sin(phase)) * 0.05 * stride + idle * 0.3;
      torso.rotation.set(-stagger * 0.5, 0, Math.sin(time * 1.1) * 0.015);
      head.rotation.y = 0;

      if (punch !== null) {
        // Fast jab out, slower recovery, with a little shoulder twist.
        const reach = punch < 0.3 ? punch / 0.3 : 1 - (punch - 0.3) / 0.7;
        armRight.rotation.set(1.55 * reach, 0, -0.1 * reach);
        torso.rotation.y = 0.35 * reach;
      }
      if (kick != null) {
        const extension = kickSwing(kick);
        const foot = choice?.foot === "left" ? left.pivot : right.pivot;
        foot.rotation.x = extension;
        armLeft.rotation.z = 0.38 * extension;
        armRight.rotation.z = -0.38 * extension;
        torso.rotation.x = -0.19 * extension;
      }

      if (motion.wave !== undefined && motion.wave < 1) {
        const lift = Math.min(1, motion.wave * 8, (1 - motion.wave) * 8);
        armRight.rotation.set(0.2, 0, (-2.4 + Math.sin(motion.wave * Math.PI * 12) * 0.25) * lift);
      }

      if (stagger > 0) {
        torso.rotation.z = Math.sin(time * 30) * 0.08 * stagger;
        head.rotation.y = Math.sin(time * 22) * 0.3 * stagger;
      }
    },
    flash: (amount) => {
      const rig = activeRig();
      if (rig) {
        rig.flash(amount);
        return;
      }
      for (const item of flashing) {
        item.emissive.setRGB(amount, amount * 0.85, amount * 0.6);
      }
    },
  };
};

/** Gold ring and facing arc drawn on the floor under the visitor. */
export const createGroundMarker = () => {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.37, 0.4, 48),
    new THREE.MeshBasicMaterial({
      color: PALETTE.gold,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  const arc = new THREE.Mesh(
    new THREE.RingGeometry(0.44, 0.6, 32, 1, Math.PI * 0.25, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({
      color: PALETTE.cream,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  );
  for (const mesh of [ring, arc]) {
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.012;
    group.add(mesh);
  }
  return { group, arc };
};

/** Name tag that floats above a head and always faces the camera. */
export const createNameTag = (text: string, fontFamily: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.font = `700 52px ${fontFamily}`;
    const width = Math.min(500, ctx.measureText(text).width + 56);
    ctx.fillStyle = "rgba(10, 8, 9, 0.72)";
    ctx.beginPath();
    ctx.roundRect((512 - width) / 2, 12, width, 88, 22);
    ctx.fill();
    ctx.fillStyle = PALETTE.cream;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 58);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  sprite.scale.set(1.3, 0.285, 1);
  return sprite;
};
