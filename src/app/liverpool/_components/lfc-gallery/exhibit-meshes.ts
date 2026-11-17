import * as THREE from "three";

import { lockerPlayerId } from "./exhibits";
import {
  ANFIELD_TABLE,
  CENTER_PEDESTAL,
  FLAME_STAND,
  GALLERY,
  LOCKER,
  lockerSlot,
  PEDESTAL,
  TACTICS_BOARD,
  WALL_PANEL,
} from "./layout";
import { PALETTE } from "./palette";
import { roundedBox } from "./surfaces";
import type { Surfaces } from "./surfaces";
import type { Painter } from "./textures";
import { createTrophy, createTrophyMaterials } from "./trophies";
import type { TrophyMaterials } from "./trophies";
import type {
  Exhibit,
  Honour,
  MemorialEntry,
  Obstacle,
  Player,
} from "./type";

/** Decorative meshes (beams, floor shadows) render but never catch clicks. */
export const DECOR_LAYER = 1;

export type BuiltExhibit = {
  group: THREE.Group;
  obstacle?: Obstacle;
  animate?: (seconds: number) => void;
};

type Shared = {
  painter: Painter;
  trophies: TrophyMaterials;
  pedestal: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  edge: THREE.LineBasicMaterial;
  lamp: THREE.MeshBasicMaterial;
  beam: THREE.MeshBasicMaterial;
  shadow: THREE.MeshBasicMaterial;
  locker: THREE.MeshStandardMaterial;
  lockerBack: THREE.MeshStandardMaterial;
  bench: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
};

export type ExhibitContent = {
  honours: Honour[];
  memorial: MemorialEntry[];
  note: string;
  squad: Player[];
  squadGroups: { title: string; players: Player[] }[];
  squadHeading: string;
  squadSubtitle: string;
  squadNote: string;
  coach: string;
};

const decor = <T extends THREE.Object3D>(object: T) => {
  object.layers.set(DECOR_LAYER);
  return object;
};

const box = (
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
) => {
  const mesh = new THREE.Mesh(roundedBox(...size, 0.012), material);
  mesh.position.set(...position);
  return mesh;
};

const face = (width: number, height: number, map: THREE.Texture, transparent = false) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map, transparent, toneMapped: false }),
  );

const placed = (exhibit: Exhibit) => {
  const group = new THREE.Group();
  group.name = `lfc-exhibit-${exhibit.id}`;
  group.position.set(exhibit.anchor.x, 0, exhibit.anchor.z);
  group.rotation.y = Math.atan2(exhibit.facing.x, exhibit.facing.z);
  return group;
};

/** Ceiling spotlight with a faint visible cone, in the group's local frame. */
const spotlight = (
  shared: Shared,
  group: THREE.Group,
  targetY: number,
  angle: number,
  intensity: number,
  offsetZ = 0,
) => {
  const top = GALLERY.height - 0.08;
  const light = new THREE.SpotLight(PALETTE.light, intensity, 9, angle, 0.55, 2);
  light.position.set(0, top, offsetZ);
  light.target.position.set(0, targetY, offsetZ);

  const length = top - targetY;
  const beam = decor(
    new THREE.Mesh(
      new THREE.ConeGeometry(length * Math.tan(angle) * 0.85, length, 32, 1, true),
      shared.beam,
    ),
  );
  beam.position.set(0, top - length / 2, offsetZ);

  const fixture = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 0.12, 20),
    shared.lamp,
  );
  fixture.position.set(0, GALLERY.height - 0.06, offsetZ);
  group.add(light, light.target, beam, fixture);
};

const floorShadow = (shared: Shared, size: number) => {
  const shadow = decor(new THREE.Mesh(new THREE.PlaneGeometry(size, size), shared.shadow));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.006;
  return shadow;
};

const trophyStand = (exhibit: Exhibit, shared: Shared): BuiltExhibit => {
  const group = placed(exhibit);
  const central = exhibit.trophy === "european-cup" || exhibit.trophy === "league";
  const { size, height, caseHeight } = central ? CENTER_PEDESTAL : PEDESTAL;

  group.add(
    floorShadow(shared, size * 2.4),
    box([size + 0.1, 0.07, size + 0.1], [0, 0.035, 0], shared.pedestal),
    box([size, height - 0.07, size], [0, 0.07 + (height - 0.07) / 2, 0], shared.pedestal),
    box([size + 0.05, 0.03, size + 0.05], [0, height, 0], shared.trim),
  );

  const glassSize = size - 0.06;
  const glassGeometry = new THREE.BoxGeometry(glassSize, caseHeight, glassSize);
  const glass = new THREE.Mesh(glassGeometry, shared.glass);
  glass.position.y = height + caseHeight / 2 + 0.015;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(glassGeometry), shared.edge);
  edges.position.copy(glass.position);

  const plaque = face(0.56, 0.28, shared.painter.plaque(exhibit));
  plaque.position.set(0, height * 0.64, size / 2 + 0.003);

  if (exhibit.trophy) {
    const trophy = createTrophy(exhibit.trophy, shared.trophies);
    trophy.position.y = height + 0.015;
    trophy.scale.setScalar(central ? 1.1 : 1);
    group.add(trophy);
  }

  group.add(glass, edges, plaque);
  spotlight(shared, group, height + 0.3, central ? 0.3 : 0.24, central ? 60 : 42);

  return {
    group,
    obstacle: { kind: "circle", x: exhibit.anchor.x, z: exhibit.anchor.z, r: size * 0.72 },
  };
};

/** Wedge-shaped stand: low at the touchline, rising away from the pitch (+x). */
const stand = (
  length: number,
  depth: number,
  low: number,
  high: number,
  seats: THREE.Material,
  roof: THREE.Material,
) => {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(depth, 0);
  shape.lineTo(depth, high);
  shape.lineTo(0, low);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  geometry.translate(0, 0, -length / 2);
  const cover = box([depth * 0.75, 0.012, length], [depth * 0.62, high + 0.05, 0], roof);
  group.add(new THREE.Mesh(geometry, seats), cover);
  return group;
};

const anfieldModel = (exhibit: Exhibit, shared: Shared): BuiltExhibit => {
  const group = placed(exhibit);
  const { width, depth, height } = ANFIELD_TABLE;
  const top = height + 0.04;
  const seats = new THREE.MeshStandardMaterial({ color: PALETTE.stand, roughness: 0.6 });
  const roof = new THREE.MeshStandardMaterial({
    color: PALETTE.roof,
    roughness: 0.45,
    metalness: 0.5,
  });

  group.add(
    floorShadow(shared, width * 1.4),
    box([width, height, depth], [0, height / 2, 0], shared.wood),
    box([width + 0.04, 0.025, depth + 0.04], [0, height, 0], shared.trim),
    box([1.95, 0.04, 1.32], [0, height + 0.02, 0], shared.pedestal),
  );

  const pitch = face(1.4, 0.906, shared.painter.pitch());
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = top + 0.002;
  group.add(pitch);

  const halfLength = 0.72;
  const halfWidth = 0.473;
  const stands = [
    // Main Stand behind the pitch, the lower Dalglish Stand on the visitor side.
    { mesh: stand(1.45, 0.28, 0.05, 0.3, seats, roof), rotation: Math.PI / 2, x: 0, z: -halfWidth },
    { mesh: stand(1.45, 0.16, 0.04, 0.13, seats, roof), rotation: -Math.PI / 2, x: 0, z: halfWidth },
    { mesh: stand(0.92, 0.24, 0.04, 0.22, seats, roof), rotation: Math.PI, x: -halfLength, z: 0 },
    { mesh: stand(0.92, 0.2, 0.04, 0.19, seats, roof), rotation: 0, x: halfLength, z: 0 },
  ];

  for (const { mesh, rotation, x, z } of stands) {
    mesh.rotation.y = rotation;
    mesh.position.set(x, top, z);
    group.add(mesh);
  }

  spotlight(shared, group, top, 0.32, 48);

  return {
    group,
    obstacle: {
      kind: "box",
      minX: exhibit.anchor.x - width / 2,
      maxX: exhibit.anchor.x + width / 2,
      minZ: exhibit.anchor.z - depth / 2,
      maxZ: exhibit.anchor.z + depth / 2,
    },
  };
};

const framed = (
  shared: Shared,
  map: THREE.Texture,
  width: number,
  height: number,
  centreY: number,
  lamp = true,
) => {
  const group = new THREE.Group();
  const picture = face(width, height, map);
  picture.position.set(0, centreY, 0.068);
  const lampY = centreY + height / 2 + 0.16;

  // Gold frame, a thin dark mat, then the picture just in front of both.
  group.add(
    box([width + 0.12, height + 0.12, 0.05], [0, centreY, 0.025], shared.trim),
    box([width + 0.04, height + 0.04, 0.012], [0, centreY, 0.056], shared.wood),
    picture,
  );
  if (lamp) {
    group.add(
      box([0.5, 0.035, 0.05], [0, lampY, 0.14], shared.trim),
      box([0.46, 0.01, 0.03], [0, lampY - 0.022, 0.14], shared.lamp),
    );
  }
  return group;
};

const wallPanel = (exhibit: Exhibit, shared: Shared): BuiltExhibit => {
  const group = placed(exhibit);
  const map = exhibit.kind === "legend" || exhibit.matchScore
    ? shared.painter.illustratedPanel(exhibit)
    : shared.painter.timeline(exhibit);
  const scale = exhibit.zone === "corridor" ? 0.84 : 1;
  group.add(framed(shared, map, WALL_PANEL.width * scale, WALL_PANEL.height * scale, exhibit.anchor.y));
  return { group };
};

const aboutPlaque = (exhibit: Exhibit, shared: Shared): BuiltExhibit => {
  const group = placed(exhibit);
  group.add(framed(shared, shared.painter.about(exhibit), 2.2, 1.6, exhibit.anchor.y));
  return { group };
};

const honoursBoard = (exhibit: Exhibit, shared: Shared, content: ExhibitContent): BuiltExhibit => {
  const group = placed(exhibit);
  const board = shared.painter.board(content.honours, content.note);
  group.add(framed(shared, board, 5.6, 2.1, 2.6));

  const slogan = face(8, 0.78, shared.painter.slogan(), true);
  slogan.position.set(0, 4.25, 0.03);
  group.add(slogan);
  return { group };
};

const memorialWall = (exhibit: Exhibit, shared: Shared, content: ExhibitContent): BuiltExhibit => {
  const group = placed(exhibit);
  group.add(framed(shared, shared.painter.memorial(content.memorial), 2.6, 2.2, 2.25));

  const standZ = exhibit.anchor.z - FLAME_STAND.z;
  const stone = new THREE.MeshStandardMaterial({ color: PALETTE.stone, roughness: 0.7 });
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(FLAME_STAND.radius - 0.04, FLAME_STAND.radius, 0.95, 32),
    stone,
  );
  column.position.set(0, 0.475, standZ);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(FLAME_STAND.radius - 0.05, 0.02, 10, 40), shared.trim);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 0.96, standZ);
  group.add(floorShadow(shared, 1.1), column, rim);

  const flame = new THREE.Group();
  flame.position.set(0, 0.96, standZ);
  const layers = [
    { radius: 0.12, height: 0.42, color: PALETTE.flame, opacity: 0.55 },
    { radius: 0.07, height: 0.3, color: PALETTE.flameCore, opacity: 0.8 },
  ];
  for (const { radius, height, color, opacity } of layers) {
    const tongue = decor(
      new THREE.Mesh(
        new THREE.ConeGeometry(radius, height, 24, 1, true),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    tongue.position.y = height / 2;
    flame.add(tongue);
  }

  const glow = new THREE.PointLight(PALETTE.flame, 3, 5, 2);
  glow.position.set(0, 1.25, standZ);
  group.add(flame, glow);

  return {
    group,
    obstacle: { kind: "circle", x: FLAME_STAND.x, z: FLAME_STAND.z, r: FLAME_STAND.radius },
    animate: (seconds) => {
      const flicker = Math.sin(seconds * 9) * 0.1 + Math.sin(seconds * 23) * 0.05;
      flame.scale.set(1 - flicker * 0.3, 1 + flicker, 1 - flicker * 0.3);
      flame.rotation.y = seconds * 0.6;
      glow.intensity = 3 + flicker * 4;
    },
  };
};


const tunnelSign = (exhibit: Exhibit, shared: Shared): BuiltExhibit => {
  const group = placed(exhibit);
  // The camera aims at the doorway below; the sign itself sits above the lintel.
  group.add(framed(shared, shared.painter.sign(), 2.8, 0.57, 3.27, false));
  return { group };
};

const gatesMural = (exhibit: Exhibit, shared: Shared): BuiltExhibit => {
  const group = placed(exhibit);
  group.add(framed(shared, shared.painter.gates(), 3.36, 2.4, exhibit.anchor.y));
  return { group };
};

const squadBoard = (exhibit: Exhibit, shared: Shared, content: ExhibitContent): BuiltExhibit => {
  const group = placed(exhibit);
  const map = shared.painter.squadBoard(
    content.squadGroups,
    content.squadHeading,
    content.squadSubtitle,
    content.squadNote,
  );
  group.add(framed(shared, map, 3.0, 1.875, exhibit.anchor.y));
  return { group };
};

const tacticsBoard = (exhibit: Exhibit, shared: Shared, content: ExhibitContent): BuiltExhibit => {
  const group = placed(exhibit);
  const { width, height } = TACTICS_BOARD;
  const centreY = 1.5;

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: shared.painter.tactics(content.coach), toneMapped: false }),
  );
  face.position.set(0, centreY, 0.026);
  group.add(
    box([width + 0.08, height + 0.08, 0.05], [0, centreY, 0], shared.steel),
    face,
    box([0.05, centreY - height / 2, 0.05], [-width / 2 + 0.1, (centreY - height / 2) / 2, 0], shared.steel),
    box([0.05, centreY - height / 2, 0.05], [width / 2 - 0.1, (centreY - height / 2) / 2, 0], shared.steel),
    box([0.08, 0.04, 0.5], [-width / 2 + 0.1, 0.02, 0], shared.steel),
    box([0.08, 0.04, 0.5], [width / 2 - 0.1, 0.02, 0], shared.steel),
    floorShadow(shared, 2.2),
  );

  return {
    group,
    obstacle: {
      kind: "box",
      minX: TACTICS_BOARD.x - width / 2 - 0.05,
      maxX: TACTICS_BOARD.x + width / 2 + 0.05,
      minZ: TACTICS_BOARD.z - 0.25,
      maxZ: TACTICS_BOARD.z + 0.25,
    },
  };
};

/** One run of open lockers with the shirt of each player hung inside. */
const lockerRun = (exhibit: Exhibit, shared: Shared, content: ExhibitContent): BuiltExhibit => {
  const group = new THREE.Group();
  group.name = `lfc-exhibit-${exhibit.id}`;
  const position = exhibit.position ?? "GK";
  const players = content.squad.filter((player) => player.position === position);
  const { width, depth, height, bench } = LOCKER;
  const reach = depth + 0.12;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  players.forEach((player, index) => {
    const slot = lockerSlot(position, index);
    const locker = new THREE.Group();
    locker.name = `lfc-locker-${player.number}`;
    locker.userData.exhibitId = lockerPlayerId(player.number);
    locker.position.set(slot.anchor.x, 0, slot.anchor.z);
    locker.rotation.y = Math.atan2(slot.facing.x, slot.facing.z);

    const shirt = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.66),
      new THREE.MeshBasicMaterial({
        map: shared.painter.shirtBack(player),
        transparent: true,
        alphaTest: 0.4,
        toneMapped: false,
      }),
    );
    shirt.position.set(0, 1.3, 0.13);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.08, (width - 0.08) * 148 / 512),
      new THREE.MeshBasicMaterial({ map: shared.painter.namePlate(player), toneMapped: false }),
    );
    plate.position.set(0, height - 0.13, depth + 0.003);

    const hanger = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 24, Math.PI), shared.steel);
    hanger.position.set(0, 1.6, 0.13);

    locker.add(
      // Back panel sits proud of the wall trim so the trim never shows through.
      box([width, height, 0.03], [0, height / 2, 0.08], shared.lockerBack),
      box([0.04, height, depth], [-width / 2 + 0.02, height / 2, depth / 2], shared.locker),
      box([0.04, height, depth], [width / 2 - 0.02, height / 2, depth / 2], shared.locker),
      box([width, 0.04, depth], [0, height - 0.02, depth / 2], shared.locker),
      box([width, 0.22, 0.03], [0, height - 0.13, depth - 0.015], shared.locker),
      box([width - 0.08, 0.03, depth - 0.04], [0, 1.86, depth / 2], shared.locker),
      box([width - 0.08, 0.02, 0.02], [0, 1.66, 0.16], shared.steel),
      box([width, 0.05, reach], [0, bench, reach / 2], shared.bench),
      box([width, bench - 0.025, 0.04], [0, (bench - 0.025) / 2, reach - 0.04], shared.locker),
      shirt,
      plate,
      hanger,
    );
    group.add(locker);

    // Footprint of the run on the floor, used for collisions.
    for (const along of [-width / 2, width / 2]) {
      for (const out of [0, reach]) {
        const x = slot.anchor.x + slot.facing.x * out + slot.facing.z * along;
        const z = slot.anchor.z + slot.facing.z * out + slot.facing.x * along;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
    }
  });

  return { group, obstacle: { kind: "box", minX, maxX, minZ, maxZ } };
};

export const createExhibitBuilder = (painter: Painter, content: ExhibitContent, surfaces: Surfaces) => {
  const shared: Shared = {
    painter,
    trophies: createTrophyMaterials(),
    pedestal: new THREE.MeshStandardMaterial({
      color: PALETTE.ebony,
      roughness: 0.28,
      metalness: 0.15,
    }),
    trim: new THREE.MeshStandardMaterial({
      color: PALETTE.trim,
      metalness: 0.9,
      roughness: 0.3,
    }),
    wood: surfaces.material("wood", "#96785f", 1.4),
    glass: new THREE.MeshStandardMaterial({
      color: PALETTE.glass,
      metalness: 0,
      roughness: 0.03,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
    edge: new THREE.LineBasicMaterial({ color: PALETTE.trim, transparent: true, opacity: 0.7 }),
    lamp: new THREE.MeshBasicMaterial({ color: PALETTE.light }),
    beam: new THREE.MeshBasicMaterial({
      color: PALETTE.light,
      alphaMap: painter.beam(),
      transparent: true,
      opacity: 0.018,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    shadow: new THREE.MeshBasicMaterial({
      map: painter.shadow(),
      transparent: true,
      depthWrite: false,
    }),
    locker: surfaces.material("wood", "#cfb89b", 1.4),
    lockerBack: surfaces.material("leather", "#bba29b", 0.8),
    bench: surfaces.material("wood", "#bda182", 1.4),
    steel: new THREE.MeshStandardMaterial({
      color: PALETTE.silver,
      metalness: 0.85,
      roughness: 0.35,
    }),
  };

  return (exhibit: Exhibit): BuiltExhibit => {
    switch (exhibit.kind) {
      case "trophy":
        return trophyStand(exhibit, shared);
      case "model":
        return anfieldModel(exhibit, shared);
      case "board":
        return honoursBoard(exhibit, shared, content);
      case "memorial":
        return memorialWall(exhibit, shared, content);
      case "about":
        return aboutPlaque(exhibit, shared);
      case "sign":
        return tunnelSign(exhibit, shared);
      case "mural":
        return gatesMural(exhibit, shared);
      case "squad":
        return squadBoard(exhibit, shared, content);
      case "tactics":
        return tacticsBoard(exhibit, shared, content);
      case "lockers":
        return lockerRun(exhibit, shared, content);
      default:
        return wallPanel(exhibit, shared);
    }
  };
};
