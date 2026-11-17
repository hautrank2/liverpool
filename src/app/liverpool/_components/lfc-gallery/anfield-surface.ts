import {
  ANFIELD_LEVEL,
  ANFIELD_SEAT,
  ANFIELD_STAND_ROW,
  anfieldAisleRise,
  anfieldStandAt,
  anfieldStandRows,
  anfieldWalkableRows,
} from "./layout";
import type { Vec2 } from "./type";

const sections = new Map(anfieldWalkableRows.map(({ stand, rows }) => [stand, {
  rows,
  tierEnds: anfieldStandRows(stand).flatMap((tier) => tier.slice(-1)),
  columns: Math.floor(stand.width / ANFIELD_SEAT.spacing),
}]));

/** Feet collide with terraces, chair cushions/backs and fascia, in world metres. */
export const anfieldSurface = (point: Vec2) => {
  const spot = anfieldStandAt(point, true);
  if (!spot) return ANFIELD_LEVEL;
  const { stand, across, depth, row } = spot;
  if (!row) return ANFIELD_LEVEL + anfieldAisleRise(depth);
  const section = sections.get(stand);
  if (!section) return ANFIELD_LEVEL;

  let top = 0;
  for (const terrace of section.rows) {
    if (depth >= terrace.depth - ANFIELD_STAND_ROW.depth / 2) top = terrace.height;
  }
  if (depth <= 0.325) top = Math.max(top, 0.75);
  for (const end of section.tierEnds) {
    const centre = end.depth + ANFIELD_STAND_ROW.depth - 0.15;
    if (Math.abs(depth - centre) <= 0.325) top = Math.max(top, end.height + ANFIELD_STAND_ROW.rise + 0.25);
  }

  const column = Math.round(across / ANFIELD_SEAT.spacing + (section.columns - 1) / 2);
  const seatAcross = (column - (section.columns - 1) / 2) * ANFIELD_SEAT.spacing;
  if (Math.abs(across - seatAcross) <= ANFIELD_SEAT.width / 2 + 0.04) {
    const offset = depth - row.depth - ANFIELD_SEAT.offset;
    if (Math.abs(offset) <= ANFIELD_SEAT.depth / 2 + 0.035) top = Math.max(top, row.height + ANFIELD_SEAT.height);
    if (Math.abs(offset - 0.14) <= 0.075) top = Math.max(top, row.height + ANFIELD_SEAT.backHeight);
  }
  return ANFIELD_LEVEL + top;
};
