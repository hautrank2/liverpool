import * as THREE from "three";

import { EYE_HEIGHT } from "./layout";
import { clamp, lerpAngle } from "./navigation";
import type { Vec2 } from "./type";

const LOOK_SPEED = 0.0024;
const TILT_MIN = -0.24;
const TILT_MAX = 0.58;
const DEFAULT_TILT = 0.09;
const DEFAULT_DISTANCE = 3.4;
const WALL_GAP = 0.25;

/**
 * Third-person camera: orbits behind the visitor and pulls in when a wall is
 * in the way. While an exhibit is framed it blends to a fixed viewing pose.
 */
export const createCameraRig = (
  camera: THREE.PerspectiveCamera,
  occluders: THREE.Object3D,
  startYaw: number,
  lockerBounds: THREE.Box3[],
) => {
  let yaw = startYaw;
  let tilt = DEFAULT_TILT;
  let distance = DEFAULT_DISTANCE;
  let zoomTarget = distance;
  let reach = DEFAULT_DISTANCE;
  let blend = 0;
  let framed: { position: THREE.Vector3; target: THREE.Vector3 } | null = null;

  const target = new THREE.Vector3(0, EYE_HEIGHT, 0);
  const direction = new THREE.Vector3();
  const follow = new THREE.Vector3();
  const position = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const lockerHit = new THREE.Vector3();

  const releaseFocus = () => {
    if (!framed) return;
    // Continue looking the same way the framed view did.
    yaw = Math.atan2(
      framed.position.x - framed.target.x,
      framed.position.z - framed.target.z,
    );
    tilt = DEFAULT_TILT;
    blend = 0;
    framed = null;
  };

  return {
    yaw: () => yaw,
    /** Current camera distance after wall collisions. */
    reach: () => reach,
    focused: () => framed !== null,
    reset: (targetYaw: number, targetTilt = DEFAULT_TILT) => {
      releaseFocus();
      yaw = targetYaw;
      tilt = targetTilt;
      distance = DEFAULT_DISTANCE;
      zoomTarget = distance;
    },
    /** Swing round behind the visitor, e.g. while they run to an exhibit. */
    chase: (targetYaw: number, dt: number) => {
      if (framed) return;
      yaw = lerpAngle(yaw, targetYaw, 1 - Math.exp(-dt * 3.8));
    },
    look: (dx: number, dy: number) => {
      releaseFocus();
      yaw -= dx * LOOK_SPEED;
      tilt = clamp(tilt + dy * LOOK_SPEED, TILT_MIN, TILT_MAX);
    },
    turn: (amount: number) => {
      releaseFocus();
      yaw += amount;
    },
    zoom: (amount: number) => {
      zoomTarget = clamp(zoomTarget + amount, 1.6, 7);
    },
    setFocus: (from: THREE.Vector3, to: THREE.Vector3) => {
      framed = { position: from.clone(), target: to.clone() };
      blend = 0;
    },
    releaseFocus,
    update: (dt: number, player: Vec2, height: number, instant: boolean, maxDistance = Infinity, ceiling = Infinity) => {
      const eye = height + EYE_HEIGHT;
      target.set(player.x, Math.min(ceiling - 0.08, instant ? eye : THREE.MathUtils.damp(target.y, eye, 14, dt)), player.z);
      const followDistance = Math.min(zoomTarget, maxDistance);
      distance = instant ? followDistance : THREE.MathUtils.damp(distance, followDistance, 16, dt);
      direction.set(
        Math.sin(yaw) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(yaw) * Math.cos(tilt),
      );

      // Pull in instantly when a wall blocks the view, ease back out after.
      raycaster.set(target, direction);
      raycaster.far = distance;
      const hit = raycaster.intersectObject(occluders, true)[0];
      let allowed = hit ? Math.max(0.06, hit.distance - WALL_GAP) : distance;
      for (const bounds of lockerBounds) {
        if (!raycaster.ray.intersectBox(bounds, lockerHit)) continue;
        const lockerDistance = target.distanceTo(lockerHit);
        if (lockerDistance <= distance) allowed = Math.min(allowed, Math.max(0.06, lockerDistance - WALL_GAP));
      }
      reach = allowed < reach ? allowed : THREE.MathUtils.damp(reach, allowed, 6, dt);
      follow.copy(target).addScaledVector(direction, reach);

      position.copy(follow);
      lookAt.copy(target);
      if (framed) {
        blend = instant ? 1 : THREE.MathUtils.damp(blend, 1, 5, dt);
        const t = blend * blend * (3 - 2 * blend);
        position.lerp(framed.position, t);
        lookAt.lerp(framed.target, t);
      }

      camera.position.copy(position);
      camera.lookAt(lookAt);
    },
  };
};

export type CameraRig = ReturnType<typeof createCameraRig>;
