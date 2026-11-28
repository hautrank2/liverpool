import { anfieldSurface } from "./anfield-surface";
import { floorElevation, roomAt, stairCeilingAt } from "./layout";
import {
  lerpAngle,
  pointAlong,
  resolve,
  resolveStandMovement,
  routeBetween,
  shortestTurn,
  walkFrom,
  yawToward,
} from "./navigation";
import type { Route } from "./navigation";
import type { Furniture, MoveKey, Obstacle, Pose, Vec2 } from "./type";

const WALK_SPEED = 3.8;
const RUN_SPEED = 6.6;
const TRAVEL_SPEED = 6.8;
const ACCELERATION = 16;
const BRAKING = 27;
const COLLISION_STEP = 0.1;
const TURN_RATE = 12;
const GRAVITY = 20;
const HEAD_CLEARANCE = 2.02;
const JUMP_SPEED = 6.2;
const VIP_JUMP_SPEED = 7;
const STAND_JUMP_SPEED = 8.2;
const PHYSICS_STEP = 1 / 120;
export const KICK_DURATION = 0.44;
export const KICK_CONTACT = 0.4;
const ATTACKS = {
  punch: { duration: 0.42, contact: 0.28 },
  kick: { duration: KICK_DURATION, contact: KICK_CONTACT },
};

type AttackKind = keyof typeof ATTACKS;

export type PlayerWorld = {
  floorAt: (point: Vec2) => number;
  ceilingAt: (point: Vec2) => number;
  resolve: typeof resolve;
  jumpSpeed: number;
};

type Travel = {
  route: Route;
  travelled: number;
  endYaw: number;
  onArrive: () => void;
};

const containsFootprint = ({ x, z }: Vec2, footprint: Obstacle) =>
  footprint.kind === "circle"
    ? Math.hypot(x - footprint.x, z - footprint.z) <= footprint.r
    : x >= footprint.minX && x <= footprint.maxX && z >= footprint.minZ && z <= footprint.maxZ;

/** The visitor's body: walking, auto-travel between rooms, jumping, punching. */
export const createPlayer = (
  obstacles: Obstacle[],
  start: Pose,
  dynamicObstacles: () => Obstacle[],
  furniture: Furniture[] = [],
  world?: PlayerWorld,
) => {
  const position: Vec2 = { x: start.x, z: start.z };
  let facing = start.yaw;
  const floorAt = world?.floorAt ?? ((point: Vec2) => floorElevation(roomAt(point.x, point.z), point));
  const terrainAt = (point: Vec2) => !world && roomAt(point.x, point.z) === "anfield" ? anfieldSurface(point) : floorAt(point);
  const ceilingAt = world?.ceilingAt ?? ((point: Vec2) => stairCeilingAt(roomAt(point.x, point.z), point));
  const collision = world?.resolve ?? resolveStandMovement;
  const headFits = (point: Vec2) => Math.max(feetY, terrainAt(point)) + HEAD_CLEARANCE <=
    ceilingAt(point) + 1e-5;
  // Keep the trajectory in world space when crossing rows at different elevations.
  let feetY = terrainAt(position);
  let verticalSpeed = 0;
  let jumpTarget: Furniture | null = null;
  let seated: { item: Furniture; from: Vec2; height: number } | null = null;
  let speed = 0;
  let pace = 0;
  let headingX = 0;
  let headingZ = 0;
  let phase = 0;
  let attack: {
    kind: AttackKind;
    yaw: number | null;
    progress: number;
  } | null = null;
  let travel: Travel | null = null;
  let run = false;
  const held = new Set<MoveKey>();

  const blockers = () => [
    ...obstacles,
    ...dynamicObstacles(),
    ...furniture.filter((item) => item.seatOnly || feetY < floorAt(item) + item.height - 1e-5).map(({ footprint }) => footprint),
  ];

  const supportAt = (point: Vec2, ceiling: number) => {
    let support = terrainAt(point);
    for (const { footprint, height: top, seatOnly } of furniture) {
      const worldTop = floorAt(point) + top;
      if (seatOnly || worldTop > ceiling) continue;
      if (containsFootprint(point, footprint)) support = Math.max(support, worldTop);
    }
    return support;
  };

  const grounded = () => verticalSpeed === 0 && Math.abs(feetY - supportAt(position, feetY)) < 1e-5;
  const canSit = () => !seated && grounded() && !attack;
  const canJumpTo = (target: Furniture) => !target.seatOnly && !seated && grounded() && attack?.kind !== "kick" &&
    !(Math.abs(feetY - floorAt(target) - target.height) < 1e-5 && containsFootprint(position, target.footprint));
  const stand = () => {
    if (!seated) return;
    Object.assign(position, seated.from);
    feetY = seated.height;
    seated = null;
  };

  // The touch run button counts as forward, so it works without a second finger.
  const pressed = (key: MoveKey) =>
    held.has(key) || (key === "forward" && held.has("sprint"));
  const running = () => run || held.has("sprint");

  const moving = () =>
    pressed("forward") || pressed("back") || pressed("left") || pressed("right");

  const rampPace = (target: number, dt: number) => {
    const rate = target < pace ? BRAKING : ACCELERATION;
    const blend = -Math.expm1(-rate * dt);
    const distance = target * dt + (pace - target) * (blend / rate);
    pace += (target - pace) * blend;
    return distance;
  };

  const stepTravel = (active: Travel, dt: number) => {
    const before = pointAlong(active.route, active.travelled);
    const remaining = active.route.total - active.travelled;
    const goal = Math.min(TRAVEL_SPEED, Math.max(0.7, Math.sqrt(36 * remaining)));
    active.travelled = Math.min(active.route.total, active.travelled + rampPace(goal, dt));
    const after = pointAlong(active.route, active.travelled);
    const step = Math.hypot(after.x - before.x, after.z - before.z);
    position.x = after.x;
    position.z = after.z;
    speed = dt > 0 ? step / dt : 0;
    if (step > 1e-3) facing = lerpAngle(facing, yawToward(before, after), 1 - Math.exp(-dt * TURN_RATE));

    if (active.travelled >= active.route.total) {
      travel = null;
      facing = active.endYaw;
      speed = 0;
      pace = 0;
      active.onArrive();
    }
  };

  const stepWalk = (dt: number, cameraYaw: number) => {
    const axis = (positive: MoveKey, negative: MoveKey) =>
      (pressed(positive) ? 1 : 0) - (pressed(negative) ? 1 : 0);
    const forward = axis("forward", "back");
    const strafe = axis("right", "left");
    if (forward || strafe) {
      // Use the new direction immediately so braking never pulls across the requested path.
      const sin = Math.sin(cameraYaw);
      const cos = Math.cos(cameraYaw);
      const length = Math.hypot(forward, strafe);
      headingX = (-sin * forward + cos * strafe) / length;
      headingZ = (-cos * forward - sin * strafe) / length;
      const target = Math.atan2(-headingX, -headingZ);
      if (!attack) facing += shortestTurn(target - facing) * (1 - Math.exp(-dt * TURN_RATE));
    }

    const targetPace = forward || strafe ? (running() ? RUN_SPEED : WALK_SPEED) : 0;
    const distance = rampPace(targetPace, dt);
    if (distance < 0.0001) {
      speed = 0;
      return;
    }
    const steps = Math.ceil(distance / COLLISION_STEP);
    const dx = headingX * distance / steps;
    const dz = headingZ * distance / steps;
    const collisions = blockers();
    const stepAllowance = grounded() ? 0.12 : 0.005;
    let next = position;
    for (let step = 0; step < steps; step += 1) {
      next = walkFrom(next, dx, dz, collisions, collision,
        (point) => terrainAt(point) <= feetY + stepAllowance && headFits(point));
    }
    speed = Math.hypot(next.x - position.x, next.z - position.z) / dt;
    position.x = next.x;
    position.z = next.z;
  };

  const stepJump = (dt: number, target: Furniture) => {
    if (feetY < floorAt(target) + target.height) return;
    const dx = target.x - position.x;
    const dz = target.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-5) return;
    const advance = Math.min(distance, dt * 10);
    const steps = Math.ceil(advance / COLLISION_STEP);
    const scale = advance / (distance * steps);
    const collisions = blockers();
    for (let step = 0; step < steps; step += 1) {
      Object.assign(position, walkFrom(position, dx * scale, dz * scale, collisions, collision, headFits));
    }
  };

  const startAttack = (kind: AttackKind, yaw: number | null) => {
    if (seated || attack || (kind === "kick" && !grounded())) return false;
    attack = { kind, yaw, progress: 0 };
    if (kind === "kick" && yaw !== null) facing = yaw;
    return true;
  };

  const jump = (target: Furniture | null = null) => {
    if (seated) stand();
    if (!grounded() || attack?.kind === "kick" || (target && !canJumpTo(target))) return;
    travel = null;
    jumpTarget = target;
    if (target) {
      pace = 0;
      speed = 0;
      facing = yawToward(position, target);
    }
    const room = roomAt(position.x, position.z);
    verticalSpeed = world?.jumpSpeed ?? (room === "anfield" ? STAND_JUMP_SPEED : room === "vip" ? VIP_JUMP_SPEED : JUMP_SPEED);
  };

  return {
    position: () => ({ ...position }),
    room: () => roomAt(position.x, position.z),
    facing: () => facing,
    height: () => feetY - floorAt(position) - (seated ? 0.72 : 0),
    seated: () => seated?.item ?? null,
    canJumpTo,
    canSit,
    moving,
    travelling: () => travel !== null,
    stopTravel: () => {
      if (travel) pace = 0;
      travel = null;
    },
    /** Returns the attack on the frame its contact occurs. */
    update: (dt: number, cameraYaw: number) => {
      if (seated) {
        if (moving()) stand();
        else return null;
      }
      if (travel && moving()) travel = null;
      if (moving()) jumpTarget = null;
      const steps = Math.max(1, Math.ceil(dt / PHYSICS_STEP));
      const tick = dt / steps;
      for (let step = 0; step < steps; step += 1) {
        const onGround = grounded();
        const guided = travel !== null;
        if (attack?.kind === "kick" && attack.progress < KICK_CONTACT) {
          pace = 0;
          speed = 0;
        } else if (travel) stepTravel(travel, tick);
        else if (jumpTarget) stepJump(tick, jumpTarget);
        else stepWalk(tick, cameraYaw);

        const support = supportAt(position, feetY + 0.12);
        if (guided || (onGround && Math.abs(support - feetY) <= 0.12)) feetY = support;
        const ceiling = ceilingAt(position) - HEAD_CLEARANCE;
        if (verticalSpeed !== 0 || feetY > support + 1e-5) {
          const nextY = feetY + verticalSpeed * tick - GRAVITY * tick * tick / 2;
          verticalSpeed -= GRAVITY * tick;
          if (nextY > ceiling) {
            feetY = Math.max(support, ceiling);
            verticalSpeed = Math.min(verticalSpeed, 0);
            jumpTarget = null;
          } else if (verticalSpeed <= 0 && nextY <= support) {
            feetY = support;
            verticalSpeed = 0;
            jumpTarget = null;
          } else feetY = nextY;
        }
      }

      phase += dt * (4 + speed * 2.2);

      let landed: AttackKind | null = null;
      if (attack) {
        const { kind, yaw, progress } = attack;
        const { duration, contact } = ATTACKS[kind];
        attack.progress += dt / duration;
        if (kind === "punch" && yaw !== null) {
          facing = lerpAngle(facing, yaw, 1 - Math.exp(-dt * 24));
        }
        if (progress < contact && attack.progress >= contact) landed = kind;
        if (attack.progress >= 1) attack = null;
      }
      return landed;
    },
    motion: (time: number) => ({
      speed,
      phase,
      airborne: !seated && (verticalSpeed !== 0 || feetY > supportAt(position, feetY) + 0.05),
      seated: seated !== null,
      punch: attack?.kind === "punch" ? attack.progress : null,
      kick: attack?.kind === "kick" ? attack.progress : null,
      stagger: 0,
      time,
    }),
    jump: () => jump(),
    jumpTo: (item: Furniture) => jump(item),
    sit: (item: Furniture) => {
      if (!canSit()) return;
      seated = { item, from: { ...position }, height: feetY };
      travel = null;
      speed = 0;
      pace = 0;
      feetY = floorAt(item.seat) + item.height;
      facing = item.yaw;
      Object.assign(position, item.seat);
    },
    stand,
    punch: (aimYaw: number | null = null) => startAttack("punch", aimYaw),
    kick: (yaw: number) => startAttack("kick", yaw),
    /** Walks (or jumps straight, for reduced motion) to a spot via the doors. */
    travelTo: (target: Vec2, endYaw: number, instant: boolean, onArrive: () => void) => {
      stand();
      jumpTarget = null;
      const routeObstacles = [...obstacles, ...furniture.map(({ footprint }) => footprint)];
      const end = (world?.resolve ?? resolve)(target.x, target.z, routeObstacles);
      if (instant) {
        position.x = end.x;
        position.z = end.z;
        facing = endYaw;
        pace = 0;
        speed = 0;
        feetY = terrainAt(position);
        verticalSpeed = 0;
        travel = null;
        onArrive();
        return;
      }
      const start = resolve(position.x, position.z, routeObstacles);
      const route = routeBetween(start, end, routeObstacles);
      if (route) Object.assign(position, start);
      travel = route ? {
        route,
        travelled: 0,
        endYaw,
        onArrive,
      } : null;
    },
    hold: (key: MoveKey, active: boolean) => {
      if (active) held.add(key);
      else held.delete(key);
    },
    holding: (key: MoveKey) => held.has(key),
    setRun: (value: boolean) => {
      run = value;
    },
    release: () => {
      held.clear();
      run = false;
      pace = 0;
    },
  };
};

export type Player = ReturnType<typeof createPlayer>;
