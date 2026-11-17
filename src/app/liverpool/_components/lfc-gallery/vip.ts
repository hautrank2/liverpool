import * as THREE from "three";

import { fixtureTime, nextFixture } from "./fixtures";
import { VIP, VIP_DOOR, VIP_WINDOW } from "./layout";
import { PALETTE } from "./palette";
import { createRestroom } from "./restroom";
import { roundedBox } from "./surfaces";
import type { Surfaces } from "./surfaces";
import type { Painter } from "./textures";
import type { Furniture, GalleryFonts, Obstacle } from "./type";

export const createVip = (painter: Painter, fonts: GalleryFonts, surfaces: Surfaces) => {
  const group = new THREE.Group();
  group.name = "lfc-anfield-vip";
  const obstacles: Obstacle[] = [];
  const furniture: Furniture[] = [];
  const finish = (color: string, roughness = 0.55, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const wood = surfaces.material("wood", "#ba997d", 1.3);
  const leather = surfaces.material("leather", "#bca29c", 0.8, { normalScale: new THREE.Vector2(0.3, 0.3) });
  const brass = finish("#d0a25f", 0.32, 0.7);
  const dark = finish("#22171c");
  const stone = surfaces.material("tile", "#f2e9d5", 1.5, { roughness: 0.65 });
  const ceramic = finish("#f2eee4", 0.28);
  const pastry = finish("#dc9248", 0.78);
  const berries = finish("#ba233d");
  const glow = new THREE.MeshBasicMaterial({ color: "#ffdda5", toneMapped: false });
  const pane = new THREE.MeshBasicMaterial({
    color: "#c0e6f0", transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide,
  });

  const place = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) =>
    place(roundedBox(w, h, d), material, x, y, z);
  const round = (r: number, h: number, x: number, y: number, z: number, material: THREE.Material) =>
    place(new THREE.CylinderGeometry(r, r, h, 48), material, x, y, z);
  const footprint = (x: number, z: number, w: number, d: number): Obstacle =>
    ({ kind: "box", minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  const block = (x: number, z: number, w: number, d: number) => obstacles.push(footprint(x, z, w, d));

  for (const side of [-1, 1]) {
    const x = VIP_DOOR.x + side * (VIP_DOOR.halfWidth - 0.065);
    box(0.09, 2.55, 1.03, x, 1.285, VIP_DOOR.z + 0.51, wood);
    box(0.14, 0.05, 0.19, x, 1.05, VIP_DOOR.z + 0.92, brass);
  }

  const { x: centreX, halfWidth, height, sill } = VIP_WINDOW;
  box(halfWidth * 2, sill, 0.18, centreX, sill / 2, VIP.maxZ - 0.02, dark);
  box(halfWidth * 2, 0.035, 0.19, centreX, sill, VIP.maxZ - 0.05, brass);
  box(halfWidth * 2, height - sill, 0.018, centreX, (height + sill) / 2, VIP.maxZ, pane);
  for (const offset of [-1, -0.52, 0.52, 1]) {
    box(0.065, height - sill, 0.12, centreX + halfWidth * offset, (height + sill) / 2, VIP.maxZ - 0.055, brass);
  }

  const sign = (label: string, width: number, x: number, y: number, z: number) =>
    place(new THREE.PlaneGeometry(width, 0.29), new THREE.MeshBasicMaterial({
      map: painter.sign(label), toneMapped: false,
    }), x, y, z);

  const archZ = 22;
  const archRadius = 4.9;
  const archRise = 1.19;
  const archBase = 2.36;
  const roof = place(new THREE.CylinderGeometry(archRadius, archRadius, VIP.maxZ - archZ, 48, 1, true, -Math.PI / 2, Math.PI),
    new THREE.MeshStandardMaterial({ color: "#3c1c26", side: THREE.DoubleSide, roughness: 0.73 }),
    centreX, archBase, (VIP.maxZ + archZ) / 2);
  roof.rotation.x = -Math.PI / 2;
  roof.scale.z = archRise / archRadius;

  const arch = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, index) => {
    const angle = Math.PI * index / 24;
    return new THREE.Vector3(centreX + archRadius * Math.cos(angle), archBase + archRise * Math.sin(angle), archZ);
  }));
  place(new THREE.TubeGeometry(arch, 48, 0.034, 6, false), glow, 0, 0, 0);

  const rug = place(new THREE.PlaneGeometry(10, 5.1), surfaces.material("rubber", "#682237", 1), centreX, 0.012, 22.05);
  rug.rotation.x = -Math.PI / 2;

  for (const x of [13.2, 20]) {
    const z = 23.17;
    round(0.78, 0.12, x, 0.81, z, stone);
    round(0.08, 0.75, x, 0.4, z, brass);
    round(0.32, 0.055, x, 0.03, z, dark);
    furniture.push({
      label: "Bàn", x, z, height: 0.87, yaw: 0, seat: { x, z: z - 0.53 },
      footprint: { kind: "circle", x, z, r: 0.78 },
    });
    round(0.18, 0.025, x + 0.41, 0.883, z + 0.2, ceramic);
    round(0.10, 0.065, x + 0.41, 0.924, z + 0.2, pastry);
    for (const side of [-1, 1]) {
      const seatX = x + side * 0.56;
      const seatZ = 21.4;
      box(0.76, 0.13, 0.72, seatX, 0.49, seatZ, leather);
      box(0.76, 0.74, 0.15, seatX, 0.73, seatZ - 0.45, leather);
      box(0.65, 0.43, 0.65, seatX, 0.22, seatZ, wood);
      block(seatX, seatZ - 0.45, 0.76, 0.15);
      furniture.push({
        label: "Ghế", x: seatX, z: seatZ, height: 0.555, yaw: Math.PI,
        seat: { x: seatX, z: seatZ - 0.09 }, footprint: footprint(seatX, seatZ, 0.76, 0.72),
      });
    }
  }

  const buffetX = VIP.maxX - 0.53;
  box(0.86, 0.93, 4.15, buffetX, 0.465, 16.75, wood);
  box(0.95, 0.09, 4.28, buffetX, 0.965, 16.75, stone);
  block(buffetX, 16.75, 0.95, 4.28);
  sign("QUẦY PHỤC VỤ", 2.45, VIP.maxX - 0.055, 2.1, 16.75).rotation.y = -Math.PI / 2;
  for (const [index, food] of [pastry, berries, pastry].entries()) {
    const z = 15.45 + index * 0.8;
    round(0.31, 0.035, buffetX, 1.025, z, ceramic);
    for (const offset of [-0.145, 0, 0.145]) {
      round(0.066, 0.075, buffetX, 1.078, z + offset, food);
      round(0.066, 0.075, buffetX - 0.14, 1.078, z + offset, food);
    }
  }
  for (const z of [17.87, 18.13, 18.39]) round(0.07, 0.18, buffetX, 1.095, z, brass);

  const restroom = createRestroom(surfaces, painter);
  group.add(restroom.group);
  obstacles.push(...restroom.obstacles);
  furniture.push(restroom.furniture);

  for (const [x, y, z, intensity] of [[17, 3.65, 15.6, 18], [17.8, 3.65, 19.6, 20], [16.6, 3.13, 23.1, 17], [12.5, 2.85, 14.1, 9]]) {
    const light = new THREE.PointLight(PALETTE.light, intensity, 8, 1.65);
    light.position.set(x, y, z);
    group.add(light);
    round(0.21, 0.06, x, y + 0.08, z, glow);
  }

  const screen = document.createElement("canvas");
  screen.width = 1024;
  screen.height = 288;
  const ctx = screen.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ canvas 2D.");
  const texture = new THREE.CanvasTexture(screen);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  box(3.38, 0.99, 0.13, centreX, 3.48, archZ, dark);
  place(new THREE.PlaneGeometry(3.24, 0.91), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
    centreX, 3.48, archZ - 0.072).rotation.y = Math.PI;

  let shown: ReturnType<typeof nextFixture> | null = null;
  const updateScreen = (now: number) => {
    const fixture = nextFixture(now);
    if (fixture === shown) return;
    shown = fixture;
    ctx.fillStyle = "#131015";
    ctx.fillRect(0, 0, 1024, 288);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(0, 0, 1024, 72);
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `700 41px ${fonts.body}`;
    ctx.fillText("Trận đấu sắp tới của Liverpool", 512, 51, 950);
    ctx.font = `700 58px ${fonts.display}`;
    ctx.fillText(fixture ? `${fixture.home} – ${fixture.away}` : "Lịch đấu đang chờ cập nhật", 512, 155, 948);
    ctx.font = `600 32px ${fonts.body}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(fixture ? `${fixtureTime(fixture.time)} (giờ Việt Nam)` : "Xem lịch chính thức trên LiverpoolFC.com", 512, 212, 948);
    if (fixture) {
      ctx.fillStyle = PALETTE.cream;
      ctx.fillText(`${fixture.competition} · ${fixture.venue}`, 512, 254, 948);
    }
    texture.needsUpdate = true;
  };
  updateScreen(Date.now());

  return { group, obstacles, furniture, updateScreen, restroom };
};
