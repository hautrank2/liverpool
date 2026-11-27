import * as THREE from "three";

import {
  ANFIELD_CENTRE,
  ANFIELD_ENTRY,
  ANFIELD_GOAL_FRAME,
  ANFIELD_GOALS,
  ANFIELD_LEVEL,
  FIELD_CENTRE,
  GOAL_FRAME,
  PITCH_ENTRY,
  PITCH_GOALS,
  roomAt,
  ROOMS,
} from "./layout";
import { createFloorCollision } from "./navigation";
import type { Box, Obstacle, Vec2 } from "./type";

const BALL_RADIUS = 0.115;
const KICK_REACH = 1.8;
const KICK_HALF_WIDTH = 0.8;
const GRAVITY = 9.81;
const STYLES = {
  classic: { base: "#eeece2", ink: "#202126", detail: "#bcb8aa", sides: 5 },
  match: { base: "#e6edf0", ink: "#214c85", detail: "#de274f", sides: 4 },
  training: { base: "#e9c72d", ink: "#203b38", detail: "#568841", sides: 3 },
};
export type BallSpec = { id: string; x: number; z: number; style: keyof typeof STYLES };
export type BallWorld = { area: Box; floor: number; balls: BallSpec[]; ceilingAt?: (point: Vec2) => number };
const BALLS = [
  { id: "classic", x: 0.66, z: 4.23, style: "classic" },
  { id: "match", x: 2.25, z: 4.35, style: "match" },
  { id: "training", x: 21.65, z: 5.8, style: "training" },
  { id: "pitch-classic", x: PITCH_ENTRY.x + 1.33, z: PITCH_ENTRY.z + 0.18, style: "classic" },
  { id: "pitch-match", x: FIELD_CENTRE.x, z: FIELD_CENTRE.z - 4.4, style: "match" },
  { id: "pitch-training", x: FIELD_CENTRE.x, z: FIELD_CENTRE.z + 4.4, style: "training" },
] as const;
const ANFIELD_BALLS = [
  { id: "anfield-training", x: ANFIELD_ENTRY.x + 0.62, z: ANFIELD_ENTRY.z + 1.45, style: "training" },
  { id: "anfield-match", x: ANFIELD_GOALS[0].x + 7, z: ANFIELD_CENTRE.z, style: "match" },
  { id: "anfield-classic", x: ANFIELD_GOALS[1].x - 7, z: ANFIELD_CENTRE.z, style: "classic" },
] as const;
const PITCH_GOAL_LINES = PITCH_GOALS.map(({ z, direction }) => ({ coordinate: z, direction }));
const ANFIELD_GOAL_LINES = ANFIELD_GOALS.map(({ x, direction }) => ({ coordinate: x, direction }));

const ballTexture = ({ base, ink, detail, sides }: (typeof STYLES)[keyof typeof STYLES]) => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 256);
    ctx.lineJoin = "round";
    for (let row = 0; row < 3; row += 1) {
      for (let col = -1; col <= 6; col += 1) {
        const cx = (col + (row % 2) / 2) * 512 / 6;
        const cy = 40 + row * 88;
        const rx = row === 1 ? 25 : 35;
        const drawPanel = (scale: number, count: number) => {
          ctx.beginPath();
          for (let point = 0; point < count; point += 1) {
            const angle = point * Math.PI * 2 / count - Math.PI / 2 + row * 0.4;
            const x = cx + Math.cos(angle) * rx * scale;
            const y = cy + Math.sin(angle) * 28 * scale;
            if (point === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
        };
        drawPanel(1.46, 6);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = detail;
        ctx.stroke();
        drawPanel(0.94, sides);
        ctx.fillStyle = ink;
        ctx.fill();
        if (sides !== 5) {
          drawPanel(0.57, sides);
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

export const createBalls = (
  scene: THREE.Scene,
  obstacles: Obstacle[],
  shadowMap: THREE.Texture,
  onGoal: (goalIndex: number, anfield: boolean) => void,
  world?: BallWorld,
) => {
  const keepInside = createFloorCollision(BALL_RADIUS, 0.025, world ? { area: world.area } : undefined);
  const keepInAnfield = createFloorCollision(BALL_RADIUS, 0.025, { area: ROOMS.anfield });
  const geometry = new THREE.SphereGeometry(BALL_RADIUS, 32, 24);
  const shadowGeometry = new THREE.PlaneGeometry(0.46, 0.46);
  const spin = new THREE.Vector3();
  const materials = Object.fromEntries(Object.entries(STYLES).map(([id, style]) => [
    id, new THREE.MeshStandardMaterial({ map: ballTexture(style), roughness: 0.47, metalness: 0 }),
  ]));
  const makeBall = (spec: BallSpec, anfield: boolean) => {
    const mesh = new THREE.Mesh(geometry, materials[spec.style]);
    mesh.name = `lfc-ball-${spec.id}`;
    const clampPosition = anfield ? keepInAnfield : keepInside;
    const spawn = clampPosition(spec.x, spec.z, obstacles);
    const floor = world?.floor ?? (anfield ? ANFIELD_LEVEL : 0);
    mesh.position.set(spawn.x, floor + BALL_RADIUS, spawn.z);
    const shadow = new THREE.Mesh(shadowGeometry, new THREE.MeshBasicMaterial({
      map: shadowMap, transparent: true, opacity: 0.63, depthWrite: false,
    }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(spawn.x, floor + 0.012, spawn.z);
    scene.add(mesh, shadow);
    return { mesh, shadow, spawn, floor, anfield, clampPosition, velocity: new THREE.Vector3(), shot: false };
  };
  const balls = world ? world.balls.map((spec) => makeBall(spec, false))
    : [...BALLS.map((spec) => makeBall(spec, false)), ...ANFIELD_BALLS.map((spec) => makeBall(spec, true))];

  return {
    targets: balls.map(({ mesh }) => mesh),
    kick: (from: Vec2, yaw: number, anfield = false, power = 0.25, lofted = false) => {
      const aimX = -Math.sin(yaw);
      const aimZ = -Math.cos(yaw);
      let nearest = Infinity;
      let target: (typeof balls)[number] | undefined;
      for (const ball of balls) {
        if (ball.anfield !== anfield || ball.mesh.position.y - ball.floor > 0.65) continue;
        const { x, z } = ball.mesh.position;
        const dx = x - from.x;
        const dz = z - from.z;
        const forward = dx * aimX + dz * aimZ;
        const side = Math.abs(dx * aimZ - dz * aimX);
        const distance = Math.hypot(dx, dz);
        if (forward < -0.05 || forward > KICK_REACH || side > KICK_HALF_WIDTH || distance >= nearest) continue;
        // A ball can be close enough on the far side of a shared wall.
        let clear = true;
        const steps = Math.ceil(distance / BALL_RADIUS);
        for (let step = 1; step < steps; step += 1) {
          const t = step / steps;
          const sampleX = from.x + dx * t;
          const sampleZ = from.z + dz * t;
          const legal = ball.clampPosition(sampleX, sampleZ, obstacles);
          if (Math.hypot(sampleX - legal.x, sampleZ - legal.z) > 1e-6) {
            clear = false;
            break;
          }
        }
        if (!clear) continue;
        nearest = distance;
        target = ball;
      }
      if (target) {
        const strength = THREE.MathUtils.clamp(power, 0, 1);
        const speed = THREE.MathUtils.lerp(6, 32, strength);
        const angle = lofted ? THREE.MathUtils.degToRad(18 + strength * 16) : 0;
        const horizontal = speed * Math.cos(angle);
        target.velocity.set(aimX * horizontal, speed * Math.sin(angle), aimZ * horizontal);
        target.shot = true;
      }
    },
    update: (dt: number) => {
      for (const ball of balls) {
        const { mesh, shadow, velocity } = ball;
        if (velocity.lengthSq() < 0.0001 && mesh.position.y <= ball.floor + BALL_RADIUS) continue;
        const steps = Math.max(1, Math.ceil(velocity.length() * dt / 0.075));
        const step = dt / steps;
        for (let i = 0; i < steps; i += 1) {
          const { x, y, z } = mesh.position;
          const ground = ball.floor + BALL_RADIUS;
          const airborne = y > ground + 0.001 || velocity.y > 0;
          let nextY = y + velocity.y * step - (airborne ? GRAVITY * step * step / 2 : 0);
          if (airborne) velocity.y -= GRAVITY * step;
          if (nextY < ground) {
            nextY = ground;
            velocity.y = velocity.y < -0.8 ? -velocity.y * 0.48 : 0;
            velocity.x *= 0.84;
            velocity.z *= 0.84;
          }
          const ceiling = (world ? world.ceilingAt?.({ x, z }) ?? Infinity : ball.floor + ROOMS[roomAt(x, z)].height) - BALL_RADIUS;
          if (!ball.anfield && nextY > ceiling) {
            nextY = ceiling;
            velocity.y = -Math.abs(velocity.y) * 0.5;
          }
          const nextX = x + velocity.x * step;
          const nextZ = z + velocity.z * step;
          const blockers = obstacles.filter((obstacle) => obstacle.height === undefined ||
            Math.min(y, nextY) - ball.floor - BALL_RADIUS < obstacle.height);
          const next = ball.clampPosition(nextX, nextZ, blockers);
          const nx = next.x - nextX;
          const nz = next.z - nextZ;
          const correction = Math.hypot(nx, nz);
          if (correction > 1e-6) {
            const inwardSpeed = (velocity.x * nx + velocity.z * nz) / correction;
            if (inwardSpeed < 0) {
              velocity.x -= 1.68 * inwardSpeed * nx / correction;
              velocity.z -= 1.68 * inwardSpeed * nz / correction;
            }
          }
          if (!world) {
            const along = ball.anfield ? x : z;
            const nextAlong = ball.anfield ? next.x : next.z;
            const across = ball.anfield ? z : x;
            const nextAcross = ball.anfield ? next.z : next.x;
            const centre = ball.anfield ? ANFIELD_CENTRE.z : FIELD_CENTRE.x;
            const frame = ball.anfield ? ANFIELD_GOAL_FRAME : GOAL_FRAME;
            const lines = ball.anfield ? ANFIELD_GOAL_LINES : PITCH_GOAL_LINES;
            // The crossbar is a horizontal obstacle that the floor solver cannot represent.
            for (const { coordinate } of lines) {
              if ((along - coordinate) * (nextAlong - coordinate) > 0 || nextAlong === along) continue;
              const fraction = (coordinate - along) / (nextAlong - along);
              const crossingHeight = THREE.MathUtils.lerp(y, nextY, fraction) - ball.floor;
              const crossingWidth = THREE.MathUtils.lerp(across, nextAcross, fraction) - centre;
              if (Math.abs(crossingWidth) <= frame.halfWidth + BALL_RADIUS &&
                Math.abs(crossingHeight - frame.height) <= BALL_RADIUS + frame.post / 2) {
                if (ball.anfield) { velocity.x *= -0.65; next.x = x; }
                else { velocity.z *= -0.65; next.z = z; }
                ball.shot = false;
              }
            }
            const index = lines.findIndex(({ coordinate, direction }) => {
              const line = coordinate + BALL_RADIUS * direction;
              if ((along - line) * direction >= 0 || (nextAlong - line) * direction < 0) return false;
              const fraction = (line - along) / (nextAlong - along);
              const crossing = THREE.MathUtils.lerp(across, nextAcross, fraction);
              const height = THREE.MathUtils.lerp(y, nextY, fraction) - ball.floor;
              return Math.abs(crossing - centre) <= frame.halfWidth - frame.post / 2 - BALL_RADIUS &&
                height + BALL_RADIUS < frame.height - frame.post / 2;
            });
            if (ball.shot && index !== -1) {
              ball.shot = false;
              velocity.multiplyScalar(0.23);
              onGoal(index, ball.anfield);
            }
          }
          const drag = Math.exp(-(airborne ? 0.08 : 1.05) * step);
          velocity.x *= drag;
          velocity.z *= drag;
          mesh.position.set(next.x, nextY, next.z);
          const distance = Math.hypot(next.x - x, next.z - z);
          if (distance > 0.00001) {
            spin.set(next.z - z, 0, x - next.x).divideScalar(distance);
            mesh.rotateOnWorldAxis(spin, distance / BALL_RADIUS);
          }
        }
        shadow.position.x = mesh.position.x;
        shadow.position.z = mesh.position.z;
        const lift = mesh.position.y - ball.floor - BALL_RADIUS;
        shadow.scale.setScalar(1 + lift * 0.3);
        shadow.material.opacity = 0.63 / (1 + lift * 0.7);
      }
    },
    dispose: () => {
      for (const { mesh, shadow } of balls) { mesh.removeFromParent(); shadow.removeFromParent(); shadow.material.dispose(); }
      geometry.dispose(); shadowGeometry.dispose();
      for (const material of Object.values(materials)) { material.map?.dispose(); material.dispose(); }
    },
    reset: () => {
      for (const ball of balls) {
        const { mesh, shadow, spawn, floor, velocity } = ball;
        mesh.position.set(spawn.x, floor + BALL_RADIUS, spawn.z);
        mesh.rotation.set(0, 0, 0);
        shadow.position.set(spawn.x, floor + 0.012, spawn.z);
        shadow.scale.setScalar(1);
        shadow.material.opacity = 0.63;
        velocity.set(0, 0, 0);
        ball.shot = false;
      }
    },
  };
};
