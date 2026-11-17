import * as THREE from "three";

/** Net opening faces local -Z, with the rear and side panels extending in +Z. */
export const createGoalNet = (
  { halfWidth, height, depth }: { halfWidth: number; height: number; depth: number },
  color: THREE.Color,
  opacity: number,
) => {
  const points: number[] = [];
  const across = Math.ceil(halfWidth * 2 / 0.25);
  const up = Math.ceil(height / 0.21);
  const back = Math.ceil(depth / 0.21);
  const segment = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) =>
    points.push(ax, ay, az, bx, by, bz);
  for (let index = 0; index <= across; index += 1) {
    const x = THREE.MathUtils.lerp(-halfWidth, halfWidth, index / across);
    segment(x, 0, depth, x, height, depth);
    segment(x, height, 0, x, height, depth);
  }
  for (let index = 0; index <= up; index += 1) {
    const y = height * index / up;
    segment(-halfWidth, y, depth, halfWidth, y, depth);
    for (const x of [-halfWidth, halfWidth]) segment(x, y, 0, x, y, depth);
  }
  for (let index = 0; index <= back; index += 1) {
    const z = depth * index / back;
    segment(-halfWidth, height, z, halfWidth, height, z);
    for (const x of [-halfWidth, halfWidth]) segment(x, 0, z, x, height, z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false }));
};
