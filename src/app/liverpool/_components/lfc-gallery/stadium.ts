import * as THREE from "three";

import { createGoalNet } from "./goal-net";
import { FIELD, FIELD_CENTRE, GOAL_FRAME, PITCH, PITCH_GATE, PITCH_GOALS, PITCH_TUNNEL_GATE } from "./layout";
import { roundedBox } from "./surfaces";
import type { Surfaces } from "./surfaces";
import type { Obstacle } from "./type";

const STAND = { minX: 45.77, maxX: PITCH.maxX, minZ: 4.3, maxZ: 17.3 };
const NET_COLOR = new THREE.Color("#f0eee3");
const GOAL_COLOR = new THREE.Color("#ffbf43");

const turfTexture = () => {
  const canvas = document.createElement("canvas");
  const width = 1024;
  const height = 768;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const scaleX = width / (PITCH.maxX - PITCH.minX);
    const scaleZ = height / (PITCH.maxZ - PITCH.minZ);
    ctx.scale(scaleX, scaleZ);
    ctx.translate(-PITCH.minX, -PITCH.minZ);
    const { x, z } = FIELD_CENTRE;
    ctx.strokeStyle = "#e6ebd7";
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 0.065;
    ctx.strokeRect(FIELD.minX, FIELD.minZ, FIELD.maxX - FIELD.minX, FIELD.maxZ - FIELD.minZ);
    ctx.strokeRect(x - 2.65, FIELD.minZ, 5.3, 2.65);
    ctx.strokeRect(x - 2.65, FIELD.maxZ - 2.65, 5.3, 2.65);
    ctx.beginPath();
    ctx.moveTo(FIELD.minX, z);
    ctx.lineTo(FIELD.maxX, z);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, z, 1.48, 0, Math.PI * 2);
    ctx.stroke();
    for (const spot of [z, FIELD.minZ + 2, FIELD.maxZ - 2]) {
      ctx.beginPath();
      ctx.arc(x, spot, 0.085, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

type Instance = {
  at: [number, number, number];
  size: [number, number, number];
  color: string;
};

const makeInstances = (geometry: THREE.BufferGeometry, instances: Instance[], layer: number) => {
  const mesh = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshStandardMaterial({ roughness: 0.86 }),
    instances.length,
  );
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  instances.forEach(({ at, size, color: tint }, i) => {
    dummy.position.set(...at);
    dummy.scale.set(...size);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(tint));
  });
  mesh.layers.set(layer);
  return mesh;
};

const createStand = (layer: number) => {
  const chairs: Instance[] = [];
  const people: Instance[] = [];
  const shirts = ["#c51338", "#d3c7b9", "#d92446", "#344b63", "#63102b", "#b3162c", "#415746", "#df2946"];
  const skins = ["#b97753", "#c99775", "#92593d", "#d8a47d"];
  const occupied = [[1, 4, 8, 12], [0, 3, 7, 13]];
  for (let row = 0; row < 2; row += 1) {
    const base = row === 0 ? 0.23 : 0.79;
    const x = STAND.minX + (row === 0 ? 1.07 : 2.34);
    for (let seat = 0; seat < 16; seat += 1) {
      const z = STAND.minZ + 0.57 + seat * 0.78;
      const seatY = base + 0.39;
      chairs.push(
        { at: [x, seatY, z], size: [0.42, 0.08, 0.49], color: "#a21c33" },
        { at: [x + 0.23, seatY + 0.24, z], size: [0.09, 0.43, 0.49], color: "#bb2541" },
        { at: [x, base + 0.16, z], size: [0.07, 0.33, 0.08], color: "#3f3438" },
      );
      const index = occupied[row].indexOf(seat);
      if (index < 0) continue;
      const shirt = shirts[row * 4 + index];
      const skin = skins[(index + row) % skins.length];
      const jeans = index % 2 ? "#2b3344" : "#393b43";
      people.push(
        { at: [x + 0.03, seatY + 0.34, z], size: [0.28, 0.61, 0.44], color: shirt },
        { at: [x + 0.012, seatY + 0.76, z], size: [0.23, 0.29, 0.245], color: skin },
        { at: [x + 0.035, seatY + 0.85, z], size: [0.24, 0.14, 0.25], color: index % 3 === 0 ? "#694736" : "#272124" },
      );
      for (const side of [-1, 1]) {
        people.push(
          { at: [x - 0.145, seatY + 0.07, z + side * 0.105], size: [0.39, 0.18, 0.16], color: jeans },
          { at: [x - 0.31, base + 0.20, z + side * 0.11], size: [0.15, 0.37, 0.135], color: jeans },
          { at: [x - 0.39, base + 0.06, z + side * 0.11], size: [0.24, 0.11, 0.155], color: "#252127" },
          { at: [x - 0.065, seatY + 0.32, z + side * 0.24], size: [0.15, 0.31, 0.13], color: shirt },
          { at: [x - 0.24, seatY + 0.16, z + side * 0.185], size: [0.29, 0.10, 0.13], color: skin },
        );
      }
    }
  }
  const seats = makeInstances(roundedBox(1, 1, 1, 0.1), chairs, layer);
  seats.name = "lfc-pitch-seats";
  const fans = makeInstances(new THREE.SphereGeometry(0.5, 24, 16), people, layer);
  fans.name = "lfc-pitch-spectators";
  return [seats, fans];
};

export const createStadium = (decorLayer: number, surfaces: Surfaces) => {
  const group = new THREE.Group();
  group.name = "lfc-mini-stadium";
  const pitchWidth = PITCH.maxX - PITCH.minX;
  const pitchDepth = PITCH.maxZ - PITCH.minZ;
  const centreX = (PITCH.minX + PITCH.maxX) / 2;
  const centreZ = (PITCH.minZ + PITCH.maxZ) / 2;
  const turf = surfaces.material("turf", "#77b36b", 2);
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(pitchWidth, pitchDepth),
    turf,
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(centreX, 0, centreZ);
  group.add(grass);
  const markings = new THREE.Mesh(new THREE.PlaneGeometry(pitchWidth, pitchDepth), new THREE.MeshBasicMaterial({ map: turfTexture(), transparent: true, depthWrite: false }));
  markings.rotation.copy(grass.rotation);
  markings.position.copy(grass.position);
  markings.position.y = 0.008;
  markings.layers.set(decorLayer);
  group.add(markings);

  const red = new THREE.MeshStandardMaterial({ color: "#74172b", roughness: 0.8 });
  const wallPanel = surfaces.material("plaster", "#b1b7b9", 2);
  const wallTrim = new THREE.MeshStandardMaterial({ color: "#b53247", roughness: 0.78 });
  const ceiling = new THREE.MeshStandardMaterial({
    color: "#373a43", roughness: 0.85, emissive: "#272931", emissiveIntensity: 0.42,
  });
  const concrete = surfaces.material("concrete", "#c5c5bf", 2);
  const railing = new THREE.MeshStandardMaterial({ color: "#e7e2df", metalness: 0.34, roughness: 0.43 });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const wall = (length: number, x: number, z: number, alongX: boolean, fromY = 0) => {
    const thickness = 0.09;
    const width = alongX ? length : thickness;
    const depth = alongX ? thickness : length;
    const lowerHeight = 1.55;
    const upperBase = Math.max(fromY, lowerHeight);
    if (fromY === 0) {
      box(width, lowerHeight, depth, x, lowerHeight / 2, z, red);
      box(alongX ? width : thickness + 0.02, 0.065, alongX ? thickness + 0.02 : depth, x, lowerHeight, z, wallTrim);
    }
    box(width, PITCH.height - upperBase, depth, x, (PITCH.height + upperBase) / 2, z, wallPanel);
  };
  const westWallX = PITCH.minX + 0.05;
  for (const [from, to] of [
    [PITCH.minZ, PITCH_GATE.z - PITCH_GATE.halfWidth],
    [PITCH_GATE.z + PITCH_GATE.halfWidth, PITCH.maxZ],
  ]) {
    wall(to - from, westWallX, (from + to) / 2, false);
  }
  wall(PITCH_GATE.halfWidth * 2, westWallX, PITCH_GATE.z, false, PITCH_GATE.height);
  wall(pitchDepth, PITCH.maxX, centreZ, false);
  wall(pitchWidth + 0.09, centreX, PITCH.minZ, true);
  const southGate = PITCH_TUNNEL_GATE;
  for (const [from, to] of [
    [PITCH.minX - 0.045, southGate.x - southGate.halfWidth],
    [southGate.x + southGate.halfWidth, PITCH.maxX + 0.045],
  ]) {
    wall(to - from, (from + to) / 2, PITCH.maxZ, true);
  }
  wall(southGate.halfWidth * 2, southGate.x, PITCH.maxZ, true, southGate.height);
  box(pitchWidth + 0.18, 0.2, pitchDepth + 0.18, centreX, PITCH.height + 0.1, centreZ, ceiling);

  const standLength = STAND.maxZ - STAND.minZ;
  const standDepth = STAND.maxX - STAND.minX;
  box(standDepth, 0.23, standLength, STAND.minX + standDepth / 2, 0.115, centreZ, concrete);
  box(1.59, 0.56, standLength, STAND.maxX - 0.795, 0.51, centreZ, concrete);
  box(0.065, 0.075, standLength, STAND.minX, 0.97, centreZ, railing);
  for (const offset of [0.2, 3.35, 6.5, 9.65, 12.8]) {
    box(0.055, 0.74, 0.055, STAND.minX, 0.6, STAND.minZ + offset, railing);
  }
  group.add(...createStand(decorLayer));

  const obstacles: Obstacle[] = [{ kind: "box", ...STAND }];
  const roofSteel = new THREE.MeshStandardMaterial({ color: "#686e7a", metalness: 0.35, roughness: 0.55 });
  const lampHousing = new THREE.MeshStandardMaterial({ color: "#232832", roughness: 0.55 });
  const lampLens = new THREE.MeshStandardMaterial({
    color: "#ccd6e5", emissive: "#ecf4ff", emissiveIntensity: 1.6,
  });
  for (const offset of [-10.7, -5.5, 0, 5.5, 10.7]) {
    box(pitchWidth, 0.23, 0.24, centreX, PITCH.height - 0.11, centreZ + offset, roofSteel);
  }
  for (const side of [-1, 1]) {
    const lampX = centreX + side * 5.9;
    for (const end of [-1, 1]) {
      const z = centreZ + end * 5.5;
      const target = new THREE.Vector3(FIELD_CENTRE.x - side * 1.15, 0, centreZ + end * 4.2);
      box(0.12, 0.34, 0.12, lampX, PITCH.height - 0.35, z, roofSteel);
      const lamp = new THREE.Group();
      lamp.position.set(lampX, PITCH.height - 0.54, z);
      lamp.lookAt(target);
      group.add(lamp);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.32, 0.18), lampHousing);
      lamp.add(housing);
      for (const offset of [-0.22, 0, 0.22]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.23, 0.035), lampLens);
        lens.position.set(offset, 0, 0.1);
        lamp.add(lens);
      }
      const light = new THREE.SpotLight("#e8f2ff", 88, 19, 0.89, 0.72);
      light.position.copy(lamp.position);
      light.target.position.copy(target);
      group.add(light, light.target);
    }
  }
  const { halfWidth, height, depth, post } = GOAL_FRAME;
  const left = FIELD_CENTRE.x - halfWidth;
  const right = FIELD_CENTRE.x + halfWidth;
  const goals = PITCH_GOALS.map(({ z, direction }, index) => {
    const rear = z + depth * direction;
    const frame = new THREE.MeshStandardMaterial({ color: "#f6f3e8", roughness: 0.55, emissive: GOAL_COLOR });
    frame.emissiveIntensity = 0;
    for (const x of [left, right]) {
      box(post, height, post, x, height / 2, z, frame);
      box(0.05, 0.05, depth, x, 0.025, (z + rear) / 2, frame);
      obstacles.push({
        kind: "box", height, minX: x - post / 2, maxX: x + post / 2,
        minZ: Math.min(z, rear) - post / 2, maxZ: Math.max(z, rear) + post / 2,
      });
    }
    box(halfWidth * 2 + post, post, post, FIELD_CENTRE.x, height, z, frame);
    const net = createGoalNet(GOAL_FRAME, NET_COLOR, 0.48);
    net.layers.set(decorLayer);
    net.position.set(FIELD_CENTRE.x, 0, z);
    net.rotation.y = direction === 1 ? 0 : Math.PI;
    net.name = `lfc-goal-net-${index}`;
    group.add(net);
    obstacles.push({ kind: "box", height, minX: left, maxX: right, minZ: rear - 0.04, maxZ: rear + 0.04 });
    return { frame, net: net.material, remaining: 0 };
  });
  return {
    group,
    obstacles,
    celebrate: (index: number) => { goals[index].remaining = 1.4; },
    update: (dt: number) => {
      for (const goal of goals) {
        if (!goal.remaining) continue;
        goal.remaining = Math.max(0, goal.remaining - dt);
        const glow = Math.min(1, goal.remaining / 0.65);
        goal.frame.emissiveIntensity = glow * 0.85;
        goal.net.color.copy(NET_COLOR).lerp(GOAL_COLOR, glow);
        goal.net.opacity = 0.48 + glow * 0.42;
      }
    },
  };
};
