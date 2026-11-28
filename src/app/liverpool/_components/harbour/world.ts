import { createFloorCollision } from "../lfc-gallery/navigation";
import type { PlayerWorld } from "../lfc-gallery/player";
import type { BallWorld } from "../lfc-gallery/balls";

export const HARBOUR_AREA = { minX: -42, maxX: 42, minZ: -14.1, maxZ: 14 };
export const HARBOUR_GROUND = 0.07;
export const HARBOUR_START = { x: 0, z: -2.5, yaw: 0 };
export const harbourCeilingAt = ({ x, z }: { x: number; z: number }) =>
  Math.abs(x) < 2.05 && z > 13.8 ? 4.42 : Infinity;
export const HARBOUR_PLAYER_WORLD: PlayerWorld = {
  floorAt: () => HARBOUR_GROUND,
  ceilingAt: harbourCeilingAt,
  resolve: createFloorCollision(0.35, 0.05, { area: HARBOUR_AREA }),
  jumpSpeed: 8.2,
};
export const HARBOUR_BALL_WORLD: BallWorld = {
  area: HARBOUR_AREA, floor: HARBOUR_GROUND, ceilingAt: harbourCeilingAt,
  balls: [
    { id: "harbour-classic", x: 0.62, z: -3.65, style: "classic" },
    { id: "harbour-match", x: 2.3, z: -4.2, style: "match" },
    { id: "harbour-training", x: -2.5, z: -4.4, style: "training" },
    { id: "harbour-spare", x: 6, z: 0.5, style: "classic" },
  ],
};
