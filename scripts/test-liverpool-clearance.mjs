import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { Box3, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Raycaster, Texture, TextureLoader, Triangle, Vector3 } from "three";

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
const { createNextGameBanner } = await import("../src/app/liverpool/_components/lfc-gallery/next-game-banner.ts");
const { NEXT_MATCH } = await import("../src/app/liverpool/_data/next-match.ts");
const { createAnfieldTunnel } = await import("../src/app/liverpool/_components/lfc-gallery/anfield-tunnel.ts");
const { ANFIELD_GATE } = await import("../src/app/liverpool/_components/lfc-gallery/layout.ts");

test("stadium entrance is a thick masonry wall with an unobstructed player tunnel", () => {
  const tunnel = createAnfieldTunnel({ sign: () => new Texture() }, { material: () => new MeshStandardMaterial() });
  tunnel.group.updateMatrixWorld(true);
  const portal = tunnel.group.getObjectByName("anfield-stadium-entrance-wall");
  const bounds = new Box3().setFromObject(portal);
  assert.ok(bounds.max.x - bounds.min.x >= 20);
  assert.ok(bounds.max.y - ANFIELD_LEVEL >= 5.25);
  const origin = new Vector3(ANFIELD_GATE.x, ANFIELD_LEVEL + 1.75, ANFIELD_GATE.z + 2);
  const ray = new Raycaster(origin, new Vector3(0, 0, -1), 0, 4);
  assert.equal(ray.intersectObject(portal, true).length, 0, "keep the full-height passage open");
  ray.ray.origin.x += 4;
  assert.ok(ray.intersectObject(portal, true).length > 0);
  assert.equal(tunnel.obstacles.length, 2, "collisions follow both solid wings");
});

test("match banner keeps readable pixel width at a distance and hides outside the view", () => {
  const oldDocument = globalThis.document;
  const element = () => ({ children: [], style: {}, hidden: false, textContent: "",
    append(...children) { this.children.push(...children); }, remove() { this.removed = true; },
    setAttribute() {}, addEventListener() {} });
  globalThis.document = { createElement: element };
  const container = { ...element(), clientWidth: 1000, clientHeight: 700 };
  const screen = new Mesh(new PlaneGeometry(20, 4.6875), new MeshStandardMaterial());
  screen.position.set(0, 12, -100);
  const camera = new PerspectiveCamera(70, 1000 / 700, 0.05, 215);
  camera.position.set(0, 2, 0);
  const aim = (x, y, z) => { camera.lookAt(x, y, z); camera.updateMatrixWorld(true); };
  const banner = createNextGameBanner(container, screen);
  const root = container.children[0];
  try {
    banner.setMatch(NEXT_MATCH, true);
    assert.equal(root.children[1].children[0].textContent, NEXT_MATCH.home);
    assert.equal(root.children[1].children[2].textContent, NEXT_MATCH.away);
    for (const distance of [80, 140, 190]) {
      screen.position.z = -distance;
      aim(0, 12, -distance);
      banner.update(camera, true);
      assert.equal(root.hidden, false);
      assert.equal(root.style.width, "320px", "text must not shrink with the distant screen");
      assert.ok(!root.style.transform.includes("NaN"));
    }
    container.clientWidth = 320;
    banner.update(camera, true);
    assert.equal(root.style.width, "296px", "fits a narrow viewport");
    banner.update(camera, false);
    assert.equal(root.hidden, true, "hide while inside rooms or behind the tunnel roof");
    aim(0, 2, 10);
    banner.update(camera, true);
    assert.equal(root.hidden, true, "hide when looking away");
    camera.position.z = -200;
    aim(0, 12, -190);
    banner.update(camera, true);
    assert.equal(root.hidden, true, "hide the back face of the board");
    banner.dispose();
    assert.equal(root.removed, true);
  } finally {
    screen.geometry.dispose();
    screen.material.dispose();
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  }
});

test("the stadium match board can be hit across the pitch without extending other interaction ranges", () => {
  const stadium = createAnfield({ sign: () => new Texture(), banner: () => new Texture(), nextMatch: () => new Texture() },
    { material: () => new MeshStandardMaterial() });
  stadium.group.updateMatrixWorld(true);
  try {
    const board = stadium.group.getObjectByName("lfc-dalglish-next-match");
    const screen = board.children.find((mesh) => mesh.geometry.type === "PlaneGeometry");
    const target = screen.getWorldPosition(new Vector3());
    const origin = target.clone().add(new Vector3(-8, -2, -90));
    const ray = new Raycaster(origin, target.clone().sub(origin).normalize(), 0, 18);
    const hit = stadium.hitMatchBoard(ray);
    assert.ok(hit && hit.distance > 80, "a click or aimed punch reaches the distant board");
    assert.equal(ray.far, 18, "exhibit, crowd and ball interactions retain their normal range");
    stadium.group.visible = false;
    assert.equal(stadium.hitMatchBoard(ray), null, "the board cannot be hit from a hidden room");
  } finally { stadium.dispose(); }
});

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

test("Anfield construction yields within a stand and keeps rounded seats near the camera", () => {
  const stadium = createAnfield({ sign: () => new Texture(), banner: () => new Texture(), nextMatch: () => new Texture() },
    { material: () => new MeshStandardMaterial() }, true);
  const stands = () => stadium.group.children.filter(({ name }) => name.startsWith("lfc-stand-"));
  const batches = (stand) => stand.children.filter((object) => object.isInstancedMesh);
  try {
    const pitch = stadium.group.getObjectByName("lfc-anfield-turf");
    assert.equal(pitch.geometry.attributes.position.count / 3, 24);
    assert.equal(stands().length, 0);
    assert.equal(stadium.buildNextPart(0), false);
    assert.equal(stands().length, 1);
    assert.equal(batches(stands()[0]).length, 0, "yield after a row, before building the seat batches");
    let steps = 1;
    while (!stadium.buildNextPart(0)) {
      steps += 1;
      assert.ok(steps < 2000, "construction must complete in a bounded number of steps");
    }
    assert.ok(steps > ANFIELD_STANDS.length, "split the work more finely than one entire stand");
    assert.ok(stadium.buildNextPart());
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
