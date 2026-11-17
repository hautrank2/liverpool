import * as THREE from "three";

import { PALETTE } from "./palette";
import type { TrophyShape } from "./type";

// Simplified, hand-tuned silhouettes: [radius, height] in metres, bottom up.
type Profile = [number, number][];

export type TrophyMaterials = {
  silver: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  ebony: THREE.MeshStandardMaterial;
  malachite: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  ribbon: THREE.MeshStandardMaterial;
};

export const createTrophyMaterials = (): TrophyMaterials => ({
  silver: new THREE.MeshStandardMaterial({
    color: PALETTE.silver,
    metalness: 1,
    roughness: 0.14,
  }),
  gold: new THREE.MeshStandardMaterial({
    color: PALETTE.gold,
    metalness: 1,
    roughness: 0.22,
  }),
  ebony: new THREE.MeshStandardMaterial({
    color: PALETTE.ebony,
    metalness: 0.1,
    roughness: 0.32,
  }),
  malachite: new THREE.MeshStandardMaterial({
    color: PALETTE.malachite,
    metalness: 0.05,
    roughness: 0.25,
  }),
  marble: new THREE.MeshStandardMaterial({
    color: PALETTE.marble,
    metalness: 0,
    roughness: 0.35,
  }),
  ribbon: new THREE.MeshStandardMaterial({
    color: PALETTE.red,
    roughness: 0.55,
    side: THREE.DoubleSide,
  }),
});

const lathe = (profile: Profile, material: THREE.Material, y = 0) => {
  const points = profile.map(([r, h]) => new THREE.Vector2(r, h));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(points, 64), material);
  mesh.position.y = y;
  return mesh;
};

const plinth = (radius: number, height: number, material: THREE.Material) => {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.04, height, 48),
    material,
  );
  mesh.position.y = height / 2;
  return mesh;
};

/** Handles drawn in the XY plane, then copied around the vertical axis. */
const handles = (
  points: Profile,
  radius: number,
  material: THREE.Material,
  y: number,
  count = 2,
) => {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, h]) => new THREE.Vector3(x, h, 0)),
  );
  const geometry = new THREE.TubeGeometry(curve, 56, radius, 10, false);

  for (let index = 0; index < count; index += 1) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.y = (index * Math.PI * 2) / count;
    group.add(mesh);
  }

  group.position.y = y;
  return group;
};

const europeanCup = (m: TrophyMaterials) => {
  const group = new THREE.Group();
  const body: Profile = [
    [0, 0], [0.12, 0], [0.12, 0.03], [0.105, 0.04], [0.1, 0.07],
    [0.06, 0.09], [0.035, 0.12], [0.03, 0.17], [0.045, 0.19],
    [0.03, 0.21], [0.05, 0.25], [0.09, 0.3], [0.125, 0.38],
    [0.145, 0.47], [0.142, 0.55], [0.125, 0.61], [0.108, 0.66],
    [0.104, 0.69], [0.12, 0.715], [0.122, 0.73], [0.108, 0.73],
    [0.095, 0.71], [0, 0.69],
  ];
  const ears: Profile = [
    [0.115, 0.36], [0.2, 0.33], [0.29, 0.4], [0.315, 0.53],
    [0.27, 0.66], [0.18, 0.715], [0.112, 0.69],
  ];

  group.add(lathe(body, m.silver), handles(ears, 0.013, m.silver, 0));
  return group;
};

const leagueTrophy = (m: TrophyMaterials) => {
  const group = new THREE.Group();
  const base = 0.09;
  const body: Profile = [
    [0, 0], [0.1, 0], [0.1, 0.02], [0.075, 0.04], [0.05, 0.08],
    [0.045, 0.12], [0.07, 0.15], [0.115, 0.2], [0.13, 0.28],
    [0.125, 0.36], [0.105, 0.4], [0.11, 0.42], [0.09, 0.44], [0, 0.44],
  ];

  group.add(plinth(0.13, base, m.malachite));

  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.131, 0.006, 8, 64),
    m.gold,
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = base * 0.7;
  group.add(band, lathe(body, m.silver, base));

  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.01, 10, 32),
      m.silver,
    );
    loop.position.set(side * 0.14, base + 0.3, 0);
    group.add(loop);
  }

  const crownY = base + 0.44;
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.055, 0.035, 32, 1, true),
    m.gold,
  );
  ring.position.y = crownY + 0.017;
  group.add(ring);

  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 12), m.gold);
    spike.position.set(Math.cos(angle) * 0.058, crownY + 0.055, Math.sin(angle) * 0.058);
    group.add(spike);
  }

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.02, 20, 16), m.gold);
  orb.position.y = crownY + 0.06;
  group.add(orb);
  return group;
};

const faCup = (m: TrophyMaterials) => {
  const group = new THREE.Group();
  const base = 0.07;
  const body: Profile = [
    [0, 0], [0.09, 0], [0.09, 0.015], [0.06, 0.04], [0.03, 0.08],
    [0.025, 0.14], [0.035, 0.16], [0.06, 0.18], [0.11, 0.22],
    [0.135, 0.27], [0.14, 0.32], [0.13, 0.34], [0.135, 0.35],
    [0.12, 0.36], [0.11, 0.37], [0.08, 0.4], [0.04, 0.42],
    [0.02, 0.45], [0.03, 0.47], [0, 0.5],
  ];
  const arms: Profile = [
    [0.125, 0.33], [0.2, 0.355], [0.235, 0.3], [0.2, 0.22], [0.115, 0.2],
  ];

  group.add(
    plinth(0.11, base, m.ebony),
    lathe(body, m.silver, base),
    handles(arms, 0.011, m.silver, base),
  );

  // Winners tie their colours to the handles.
  for (const side of [-1, 1]) {
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.28), m.ribbon);
    ribbon.position.set(side * 0.215, base + 0.2, 0.01);
    ribbon.rotation.z = side * 0.08;
    group.add(ribbon);
  }

  return group;
};

const leagueCup = (m: TrophyMaterials) => {
  const group = new THREE.Group();
  const base = 0.07;
  const body: Profile = [
    [0, 0], [0.1, 0], [0.1, 0.03], [0.07, 0.05], [0.04, 0.09],
    [0.035, 0.15], [0.06, 0.18], [0.1, 0.22], [0.12, 0.3],
    [0.115, 0.38], [0.1, 0.42], [0.105, 0.44], [0.085, 0.45],
    [0.06, 0.48], [0.03, 0.5], [0.02, 0.54], [0.035, 0.56], [0, 0.58],
  ];
  const arms: Profile = [
    [0.11, 0.4], [0.18, 0.4], [0.2, 0.32], [0.16, 0.25], [0.105, 0.24],
  ];

  group.add(
    plinth(0.12, base, m.ebony),
    lathe(body, m.silver, base),
    handles(arms, 0.01, m.silver, base, 3),
  );
  return group;
};

const uefaCup = (m: TrophyMaterials) => {
  const group = new THREE.Group();
  const base = 0.09;
  const body: Profile = [
    [0, 0], [0.08, 0], [0.08, 0.02], [0.06, 0.04], [0.055, 0.1],
    [0.07, 0.16], [0.1, 0.22], [0.13, 0.3], [0.15, 0.4], [0.15, 0.48],
    [0.13, 0.52], [0.14, 0.54], [0.12, 0.545], [0, 0.53],
  ];

  group.add(plinth(0.12, base, m.marble), lathe(body, m.silver, base));
  return group;
};

const superCup = (m: TrophyMaterials) => {
  const group = new THREE.Group();
  const base = 0.06;
  const body: Profile = [
    [0, 0], [0.09, 0], [0.09, 0.02], [0.06, 0.04], [0.03, 0.1],
    [0.025, 0.25], [0.035, 0.4], [0.06, 0.52], [0.085, 0.6],
    [0.09, 0.66], [0.08, 0.7], [0.06, 0.72], [0, 0.73],
  ];
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.17, base, 0.17), m.ebony);
  block.position.y = base / 2;

  group.add(block, lathe(body, m.silver, base));
  return group;
};

const clubWorldCup = (m: TrophyMaterials) => {
  const group = new THREE.Group();
  const base = 0.06;
  const stem: Profile = [
    [0, 0], [0.07, 0], [0.07, 0.02], [0.04, 0.05], [0.025, 0.12],
    [0.03, 0.2], [0.05, 0.26], [0, 0.27],
  ];
  const centre = base + 0.38;
  const radius = 0.11;

  group.add(plinth(0.1, base, m.ebony), lathe(stem, m.gold, base));

  for (let band = 0; band < 3; band += 1) {
    const points: THREE.Vector3[] = [];

    for (let step = 0; step <= 32; step += 1) {
      const t = step / 32;
      const phi = Math.PI * t;
      const theta = (band * Math.PI * 2) / 3 + t * Math.PI;
      points.push(
        new THREE.Vector3(
          radius * Math.sin(phi) * Math.cos(theta),
          centre - radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.sin(theta),
        ),
      );
    }

    const curve = new THREE.CatmullRomCurve3(points);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.012, 10), m.gold));
  }

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 18), m.silver);
  core.position.y = centre;
  group.add(core);
  return group;
};

const BUILDERS: Record<TrophyShape, (m: TrophyMaterials) => THREE.Group> = {
  "european-cup": europeanCup,
  league: leagueTrophy,
  "fa-cup": faCup,
  "league-cup": leagueCup,
  "uefa-cup": uefaCup,
  "super-cup": superCup,
  "club-world-cup": clubWorldCup,
};

export const createTrophy = (shape: TrophyShape, materials: TrophyMaterials) =>
  BUILDERS[shape](materials);
