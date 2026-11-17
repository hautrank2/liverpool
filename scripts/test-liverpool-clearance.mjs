import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { Box3, Matrix4, MeshStandardMaterial, PerspectiveCamera, Texture, TextureLoader, Triangle, Vector3 } from "three";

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
const { ANFIELD_LEVEL, ANFIELD_STANDS, anfieldStandPoint, anfieldStandRows } = await import("../src/app/liverpool/_components/lfc-gallery/layout.ts");
const { createSurfaces } = await import("../src/app/liverpool/_components/lfc-gallery/surfaces.ts");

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

test("Anfield builds one stand per step and keeps rounded seats near the camera", () => {
  const stadium = createAnfield({ sign: () => new Texture(), banner: () => new Texture(), nextMatch: () => new Texture() },
    { material: () => new MeshStandardMaterial() }, true);
  const stands = () => stadium.group.children.filter(({ name }) => name.startsWith("lfc-stand-"));
  const batches = (stand) => stand.children.filter((object) => object.isInstancedMesh);
  try {
    const pitch = stadium.group.getObjectByName("lfc-anfield-turf");
    assert.equal(pitch.geometry.attributes.position.count / 3, 24);
    assert.equal(stands().length, 0);
    for (let index = 0; index < ANFIELD_STANDS.length; index += 1) {
      assert.equal(stadium.buildNextStand(), index === ANFIELD_STANDS.length - 1);
      assert.equal(stands().length, index + 1);
    }
    assert.ok(stadium.buildNextStand());
    assert.equal(stands().length, ANFIELD_STANDS.length);

    const camera = new PerspectiveCamera();
    const view = anfieldStandPoint(ANFIELD_STANDS[0], -10, -2);
    camera.position.set(view.x, ANFIELD_LEVEL + 2, view.z);
    stadium.update(0, camera, 40);

    let seatCount = 0;
    for (const stand of stands()) {
      const meshes = batches(stand);
      for (let index = 0; index < meshes.length; index += 2) {
        const [near, far] = meshes.slice(index, index + 2);
        assert.equal(near.instanceMatrix, far.instanceMatrix);
        assert.equal(near.instanceColor, far.instanceColor);
        assert.notEqual(near.visible, far.visible);
        assert.ok(near.count <= 120);
        assert.ok(near.geometry.attributes.position.count / 3 <= 228);
        seatCount += near.count;
      }
    }
    assert.equal(seatCount, 8728);
    const rounded = batches(stands()[0]).filter((_, index) => index % 2 === 0);
    assert.ok(rounded.some((mesh) => mesh.visible));
    assert.ok(rounded.some((mesh) => !mesh.visible));
  } finally {
    stadium.dispose();
  }
});

test("broad surfaces keep the tile pattern without requesting detail maps", (context) => {
  const requested = [];
  context.mock.method(TextureLoader.prototype, "load", (url) => {
    requested.push(url);
    return new Texture();
  });
  const surfaces = createSurfaces(8);
  const tile = surfaces.material("tile");
  const corridor = surfaces.material("tile");
  const turf = surfaces.material("turf");
  const wood = surfaces.material("wood");
  try {
    assert.ok(tile.isMeshLambertMaterial && tile.map);
    assert.equal(corridor.map, tile.map);
    assert.ok(turf.isMeshBasicMaterial);
    assert.equal(turf.map, null);
    assert.deepEqual(requested.map((url) => url.split("/").at(-1)), ["tile-color.jpg", "wood-color.jpg"]);
  } finally {
    for (const material of [tile, corridor, turf, wood]) material.dispose();
    surfaces.dispose();
  }
});
