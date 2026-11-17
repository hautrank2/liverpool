import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import { kickSwing } from "./avatar";
import type { AvatarFactory } from "./avatar";
import { addShortsNumber, addSockBand, tailorKit } from "./kit-fit";
import {
  contrastingInk,
  createJerseyPrint,
  createShortsNumber,
  kitTexture,
} from "./kit-texture";
import { DEFAULT_VISITOR_STYLE, jerseyNumber, visitorKit } from "./visitor-style";
import type { VisitorStyle } from "./visitor-style";

const CLIP_NAMES = [
  "Idle", "Walk", "Run", "Jump (in air)", "Punch", "Hit reaction",
];
const BASE_SKIN = new THREE.Color("#c68d68");
const NEUTRAL_FACE = "Skin details";
const SOCK_STRIPE = "#f4f1ea";
// Polyester match kit catches more light than the cotton the tee was made for.
const FABRIC_ROUGHNESS: Record<string, number> = {
  "Oversized tee": 0.68,
  "Match shorts": 0.6,
};
// The body under the kit was removed, so the lining is all that fills a sleeve or leg opening.
const LINED = new Set(["Oversized tee", "Match shorts"]);
// Trainers restyled as white football boots on a red soleplate.
const BOOTS: Record<string, { color: string; roughness: number }> = {
  "Sneaker leather": { color: "#f1efea", roughness: 0.38 },
  "Sneaker midsole": { color: "#c8102e", roughness: 0.45 },
  "Sneaker outsole": { color: "#1c1c1f", roughness: 0.6 },
  "Sneaker laces": { color: "#f1efea", roughness: 0.7 },
};

export const loadAvatarModel = async (gender: VisitorStyle["gender"]) => {
  const file = gender === "male" ? "visitor.glb" : "visitor-female.glb";
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(`/models/liverpool/${file}?v=2`);
  const clips = CLIP_NAMES.map((name) => animations.find((clip) => clip.name === name));
  const [idleClip, walkClip, runClip, jumpClip, punchClip, hitClip] = clips;
  if (!idleClip || !walkClip || !runClip || !jumpClip || !punchClip || !hitClip) {
    throw new Error("The Liverpool avatar is missing animation clips");
  }
  tailorKit(scene);

  const create: AvatarFactory = (look) => {
    const group = new THREE.Group();
    const model = clone(scene);
    model.rotation.y = Math.PI; // The asset faces +Z. Gallery headings face -Z.
    group.add(model);

    const flashing: THREE.MeshStandardMaterial[] = [];
    const materials = new Map<string, THREE.MeshStandardMaterial>();
    const accessories = new Map<string, THREE.Mesh>();
    const jerseyPrint = createJerseyPrint(look.number);
    const shortsNumber = createShortsNumber(look.number);
    const colors: Record<string, string> = {
      "Oversized tee": look.shirt,
      "Match shorts": look.shorts,
      "Match socks": look.socks,
    };
    const skin = new THREE.Color(look.skin);
    let sockStripe: THREE.Color | null = null;
    let shortsInk: THREE.Color | null = null;
    const skeletons = new Map<THREE.Matrix4[], THREE.Skeleton>();
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      // Share bone uploads for meshes that use the same bind matrices.
      if (object instanceof THREE.SkinnedMesh) {
        const bind = object.skeleton.boneInverses;
        const shared = skeletons.get(bind);
        if (shared) object.skeleton = shared;
        else skeletons.set(bind, object.skeleton);
      }
      const material = object.material.clone();
      object.material = material;
      materials.set(material.name, material);
      const faceOverlay = material.name === NEUTRAL_FACE || material.name.startsWith("Beard base ");
      if (faceOverlay || material.name.startsWith("Hair ") || material.name.startsWith("Beard ")) {
        accessories.set(material.name, object);
        object.visible = material.name === NEUTRAL_FACE || material.name === `Hair ${DEFAULT_VISITOR_STYLE.hair}`;
        if (material.alphaTest > 0) material.alphaToCoverage = true;
        if (faceOverlay) {
          material.polygonOffset = true;
          material.polygonOffsetFactor = -1;
          material.polygonOffsetUnits = -2;
        }
      }
      const color = colors[material.name];
      if (color) material.color.set(color);
      material.roughness = FABRIC_ROUGHNESS[material.name] ?? material.roughness;
      if (LINED.has(material.name)) material.side = THREE.DoubleSide;
      const boot = BOOTS[material.name];
      if (boot) {
        // The trainer leather texture is dark; boots read as a clean painted upper.
        material.map = null;
        material.color.set(boot.color);
        material.roughness = boot.roughness;
      }
      if (material.name === "Match socks") {
        sockStripe = addSockBand(material, object.geometry, SOCK_STRIPE);
      }
      if (material.name === "Match shorts") {
        shortsInk = addShortsNumber(material, object.geometry, shortsNumber.texture);
      }
      if (material.name === "Skin") {
        material.color.multiply(skin.setRGB(
          THREE.MathUtils.clamp(skin.r / BASE_SKIN.r, 0.48, 1.3),
          THREE.MathUtils.clamp(skin.g / BASE_SKIN.g, 0.48, 1.3),
          THREE.MathUtils.clamp(skin.b / BASE_SKIN.b, 0.48, 1.3),
        ));
      }
      if (material.name === "Jersey print") {
        // The stored decal is blank until a visitor or fan supplies its print.
        material.map = jerseyPrint.texture;
        material.color.set("#ffffff");
        material.opacity = 1;
      }
      if (color || material.name === "Skin") flashing.push(material);
    });

    const mixer = new THREE.AnimationMixer(model);
    const idle = mixer.clipAction(idleClip).play();
    const walk = mixer.clipAction(walkClip).play();
    const run = mixer.clipAction(runClip).play();
    const jump = mixer.clipAction(jumpClip).play();
    const punch = mixer.clipAction(punchClip).play();
    const hit = mixer.clipAction(hitClip).play();
    const legs = {
      right: { thigh: model.getObjectByName("RightUpLeg"), shin: model.getObjectByName("RightLeg") },
      left: { thigh: model.getObjectByName("LeftUpLeg"), shin: model.getObjectByName("LeftLeg") },
    };
    const lateral = new THREE.Vector3();
    const jointRotation = new THREE.Quaternion();
    const posed = new Map<THREE.Object3D, THREE.Quaternion>();
    const bend = ({ thigh, shin }: typeof legs.right, hipAngle: number, kneeAngle: number) => {
      if (!thigh?.parent || !shin) return;
      posed.set(thigh, thigh.quaternion.clone());
      posed.set(shin, shin.quaternion.clone());
      lateral.set(1, 0, 0).applyQuaternion(jointRotation.copy(thigh.parent.quaternion).invert());
      thigh.quaternion.premultiply(jointRotation.setFromAxisAngle(lateral, hipAngle));
      lateral.applyQuaternion(jointRotation.copy(thigh.quaternion).invert());
      shin.quaternion.premultiply(jointRotation.setFromAxisAngle(lateral, kneeAngle));
    };
    idle.time = (Number(look.number) * 0.31) % idleClip.duration;
    for (const action of [walk, run, punch, hit]) action.paused = true;

    let stride = 0;
    let motionSpeed = 0;
    let lift = 0;
    let activeKit: VisitorStyle["kit"] | undefined;
    let activeMap: THREE.Texture | undefined;
    let activeName = "";
    let activeNumber = look.number;
    let footChoice = DEFAULT_VISITOR_STYLE.foot;

    return {
      group,
      style: (choice) => {
        footChoice = choice.foot;
        const faceOverlay = choice.beard === "none" ? NEUTRAL_FACE : `Beard base ${choice.beard}`;
        for (const [name, mesh] of accessories) {
          mesh.visible = name === faceOverlay || name === `Hair ${choice.hair}` || name === `Beard ${choice.beard}`;
        }
        const number = jerseyNumber(choice.number);
        if (activeName !== choice.name || activeNumber !== number) {
          activeName = choice.name;
          activeNumber = number;
          jerseyPrint.write(activeName, activeNumber);
          shortsNumber.write(activeNumber);
        }
        if (activeKit === choice.kit) return;
        activeKit = choice.kit;
        const kit = visitorKit(choice.kit);
        const shirt = materials.get("Oversized tee");
        if (shirt) {
          activeMap?.dispose();
          activeMap = kitTexture(choice.kit);
          shirt.map = activeMap;
          shirt.color.set("#ffffff");
          shirt.needsUpdate = true;
        }
        materials.get("Tee rib")?.color.set(kit.trim);
        materials.get("Match shorts")?.color.set(kit.shorts);
        materials.get("Match socks")?.color.set(kit.socks);
        sockStripe?.set(kit.trim);
        shortsInk?.set(contrastingInk(kit.shorts, [kit.print, kit.trim, kit.shirt]));
        materials.get("Jersey print")?.color.set(kit.print);
        materials.get("Jersey badge")?.color.set(kit.print);
      },
      pose: ({ speed, airborne, seated, punch: strike, kick: swing, stagger }, dt) => {
        group.position.y = seated ? (gender === "male" ? -0.13 : -0.07) : 0;
        motionSpeed = THREE.MathUtils.damp(motionSpeed, speed, 15, dt);
        lift = THREE.MathUtils.damp(lift, Number(airborne), 18, dt);
        stride = (stride + dt * (0.8 + motionSpeed * 0.22)) % 1;
        walk.time = stride * walkClip.duration;
        run.time = stride * runClip.duration;

        const moving = THREE.MathUtils.smoothstep(motionSpeed, 0.1, 1.25);
        const running = THREE.MathUtils.smoothstep(motionSpeed, 2.4, 4.5);
        const impact = THREE.MathUtils.smoothstep(stagger, 0, 0.2);
        const attack = strike === null ? 0 : THREE.MathUtils.smoothstep(strike, 0, 0.12) *
          (1 - THREE.MathUtils.smoothstep(strike, 0.8, 1));
        if (strike !== null) {
          punch.time = strike < 0.28
            ? THREE.MathUtils.lerp(0, 0.4, strike / 0.28)
            : THREE.MathUtils.lerp(0.4, punchClip.duration, (strike - 0.28) / 0.72);
        }
        hit.time = (1 - stagger) * hitClip.duration;

        const action = (1 - impact) * attack;
        const air = (1 - impact - action) * lift;
        const ground = 1 - impact - action - air;
        idle.setEffectiveWeight(ground * (1 - moving));
        walk.setEffectiveWeight(ground * moving * (1 - running));
        run.setEffectiveWeight(ground * moving * running);
        jump.setEffectiveWeight(air);
        punch.setEffectiveWeight(action);
        hit.setEffectiveWeight(impact);
        for (const [bone, rotation] of posed) bone.quaternion.copy(rotation);
        posed.clear();
        mixer.update(dt);

        if (seated) {
          bend(legs.left, -Math.PI / 2, Math.PI / 2);
          bend(legs.right, -Math.PI / 2, Math.PI / 2);
        } else if (swing != null) {
          const extension = kickSwing(swing);
          bend(legs[footChoice], -extension, Math.max(0, -extension) * 1.7);
        }
      },
      flash: (amount) => {
        for (const material of flashing) material.emissive.setRGB(amount * 0.25, amount * 0.09, amount * 0.035);
      },
    };
  };

  return { scene, create };
};
