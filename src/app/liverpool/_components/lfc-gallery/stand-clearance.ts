import { ANFIELD_LEVEL, floorElevation, ROOMS } from "./layout";
import type { AnfieldStand } from "./layout";
import type { Box, RoomId } from "./type";

export type Volume = Box & { minY: number; maxY: number };

// Include the room shell, so stadium parts cannot meet an interior wall or floor.
const SHELL = 0.2;
export const indoorVolumes: Volume[] = (Object.keys(ROOMS) as RoomId[])
  .filter((id) => id !== "anfield")
  .map((id) => {
    const room = ROOMS[id];
    const levels = [room.minX, room.maxX].flatMap((x) =>
      [room.minZ, room.maxZ].map((z) => floorElevation(id, { x, z })),
    );
    return {
      minX: room.minX - SHELL, maxX: room.maxX + SHELL,
      minZ: room.minZ - SHELL, maxZ: room.maxZ + SHELL,
      minY: Math.min(...levels) - SHELL,
      maxY: Math.max(...levels) + room.height + SHELL,
    };
  });

export const standClearance = (stand: AnfieldStand): Volume[] => stand.name !== "Main Stand" ? []
  : indoorVolumes.map((volume) => ({
    minX: stand.centre - volume.maxX, maxX: stand.centre - volume.minX,
    minZ: stand.edge - volume.maxZ, maxZ: stand.edge - volume.minZ,
    minY: volume.minY - ANFIELD_LEVEL, maxY: volume.maxY - ANFIELD_LEVEL,
  }));

export const volumesOverlap = (a: Volume, b: Volume) =>
  Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 1e-6 &&
  Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY) > 1e-6 &&
  Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 1e-6;

/** Subtract room volumes as closed boxes, retaining the stadium outside them. */
export const clearStandVolume = (source: Volume, rooms: Volume[]) => rooms.reduce<Volume[]>((pieces, room) =>
  pieces.flatMap((piece) => {
    if (!volumesOverlap(piece, room)) return [piece];
    const minX = Math.max(piece.minX, room.minX), maxX = Math.min(piece.maxX, room.maxX);
    const minY = Math.max(piece.minY, room.minY), maxY = Math.min(piece.maxY, room.maxY);
    const minZ = Math.max(piece.minZ, room.minZ), maxZ = Math.min(piece.maxZ, room.maxZ);
    return [
      { ...piece, maxX: minX },
      { ...piece, minX: maxX },
      { ...piece, minX, maxX, maxY: minY },
      { ...piece, minX, maxX, minY: maxY },
      { ...piece, minX, maxX, minY, maxY, maxZ: minZ },
      { ...piece, minX, maxX, minY, maxY, minZ: maxZ },
    ].filter((part) => part.maxX - part.minX > 1e-6 && part.maxY - part.minY > 1e-6 && part.maxZ - part.minZ > 1e-6);
  }), [source]);
