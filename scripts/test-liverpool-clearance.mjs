import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { Box3, Matrix4, MeshStandardMaterial, Texture, Triangle, Vector3 } from "three";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("~/")) return nextResolve(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    if (context.parentURL?.includes("/lfc-gallery/") && specifier.startsWith("./") && !specifier.endsWith(".ts")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

globalThis.window = { setTimeout, clearTimeout };
globalThis.fetch = async () => new Response(null, { status: 503 });
const { createAnfield } = await import("../src/app/liverpool/_components/lfc-gallery/anfield.ts");
const { indoorVolumes } = await import("../src/app/liverpool/_components/lfc-gallery/stand-clearance.ts");
const { ANFIELD_STANDS, anfieldStandPoint, anfieldStandRows } = await import("../src/app/liverpool/_components/lfc-gallery/layout.ts");

test("actual stadium seats, red barriers and roof supports stay outside every indoor room", () => {
  const stadium = createAnfield({ sign: () => new Texture(), banner: () => new Texture(), nextMatch: () => new Texture() },
    { material: () => new MeshStandardMaterial() });
  stadium.group.updateMatrixWorld(true);
  const rooms = indoorVolumes.map((room) => new Box3(
    new Vector3(room.minX, room.minY, room.minZ), new Vector3(room.maxX, room.maxY, room.maxZ),
  ).expandByScalar(-0.201));
  const instance = new Matrix4();
  const world = new Matrix4();
  const triangle = new Triangle();
  let seats = 0;
  let checked = 0;
  try {
    stadium.group.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.geometry.computeBoundingBox();
      const geometryBounds = mesh.geometry.boundingBox;
      assert.ok(geometryBounds);
      if (mesh.isInstancedMesh) {
        seats += mesh.count;
        for (let index = 0; index < mesh.count; index += 1) {
          mesh.getMatrixAt(index, instance);
          world.multiplyMatrices(mesh.matrixWorld, instance);
          const bounds = geometryBounds.clone().applyMatrix4(world);
          assert.ok(!rooms.some((room) => room.intersectsBox(bounds)), `instanced seat/step ${index} intersects an indoor room`);
        }
        return;
      }
      const bounds = geometryBounds.clone().applyMatrix4(mesh.matrixWorld);
      const nearby = rooms.filter((room) => room.intersectsBox(bounds));
      if (!nearby.length) return;
      const vertices = mesh.geometry.getAttribute("position");
      const indices = mesh.geometry.index;
      const count = indices?.count ?? vertices.count;
      for (let offset = 0; offset < count; offset += 3) {
        [triangle.a, triangle.b, triangle.c].forEach((point, corner) => {
          point.fromBufferAttribute(vertices, indices ? indices.getX(offset + corner) : offset + corner).applyMatrix4(mesh.matrixWorld);
        });
        assert.ok(!nearby.some((room) => room.intersectsTriangle(triangle)),
          `${mesh.parent.name}/${mesh.name || mesh.type} triangle ${offset / 3} crosses an indoor room: ${JSON.stringify(bounds)}`);
        checked += 1;
      }
    });
    assert.ok(seats > 10000, "the stadium seating is retained");
    assert.ok(checked > 0, "check the clipped geometry around the room boundaries");
    for (const stand of ANFIELD_STANDS) {
      const row = anfieldStandRows(stand)[0][2];
      assert.ok(stadium.seatNear(anfieldStandPoint(stand, -8, row.walkDepth)), `${stand.name} still offers accessible seats`);
    }
  } finally {
    stadium.dispose();
  }
});
