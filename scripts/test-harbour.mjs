import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { Box3, PerspectiveCamera, Raycaster, Scene, Texture, Vector3 } from "three";

registerHooks({ resolve(specifier, context, next) {
  if (context.parentURL?.includes("/src/app/liverpool/") && specifier.startsWith(".") && !/\.[a-z]+$/.test(specifier)) specifier += ".ts";
  return next(specifier, context);
} });
const { createHarbourModel } = await import("../src/app/liverpool/_components/harbour/model.ts");
const { createCameraRig } = await import("../src/app/liverpool/_components/lfc-gallery/camera-rig.ts");
const { createPlayer } = await import("../src/app/liverpool/_components/lfc-gallery/player.ts");
const { createBalls } = await import("../src/app/liverpool/_components/lfc-gallery/balls.ts");
const { createShotController } = await import("../src/app/liverpool/_components/lfc-gallery/shot.ts");
const { HARBOUR_PLAYER_WORLD, HARBOUR_START, HARBOUR_BALL_WORLD, HARBOUR_GROUND, HARBOUR_AREA } = await import("../src/app/liverpool/_components/harbour/world.ts");

test("harbour movement uses stadium jumping, sprinting and attack timing on its own floor", () => {
  const visitors = [false, true].map((sprint) => {
    const player = createPlayer([], HARBOUR_START, () => [], [], HARBOUR_PLAYER_WORLD);
    player.hold(sprint ? "sprint" : "forward", true);
    for (let frame = 0; frame < 120; frame += 1) player.update(1 / 60, 0);
    return player;
  });
  assert.ok(HARBOUR_START.z - visitors[1].position().z > (HARBOUR_START.z - visitors[0].position().z) * 1.4);
  assert.ok(visitors[1].position().z > HARBOUR_AREA.minZ);
  for (const fps of [15, 60, 144]) {
    const player = createPlayer([], HARBOUR_START, () => [], [], HARBOUR_PLAYER_WORLD);
    player.jump();
    let highest = 0;
    for (let frame = 0; frame < fps; frame += 1) { player.update(1 / fps, 0); highest = Math.max(highest, player.height()); }
    assert.ok(highest > 1.6 && highest < 1.7, "same jump impulse as Anfield");
    assert.ok(!player.motion(1).airborne && Math.abs(player.height()) < 1e-5);
    assert.equal(player.kick(0), true);
    let contacts = 0;
    for (let frame = 0; frame < fps; frame += 1) if (player.update(1 / fps, 0) === "kick") contacts += 1;
    assert.equal(contacts, 1, "one ball impact per kick animation");
  }
});

test("harbour balls share pitch shots and bounces, remain on the quay and reset cleanly", () => {
  const previous = globalThis.document;
  const ctx = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  const scene = new Scene();
  let goals = 0;
  const balls = createBalls(scene, [], new Texture(), () => goals += 1, HARBOUR_BALL_WORLD);
  try {
    assert.equal(balls.targets.length, 4);
    const ball = balls.targets[0]; const start = ball.position.clone();
    balls.kick(HARBOUR_START, 0, false, 0.6, false);
    for (let frame = 0; frame < 30; frame += 1) balls.update(1 / 60);
    assert.ok(ball.position.z < start.z - 2, "a charged ground shot moves the nearby ball");
    assert.ok(Math.abs(ball.position.y - HARBOUR_GROUND - 0.115) < 1e-6);
    balls.reset(); assert.ok(ball.position.distanceTo(start) < 1e-6);
    balls.kick(HARBOUR_START, 0, false, 1, true);
    let highest = 0;
    for (let frame = 0; frame < 600; frame += 1) {
      balls.update(1 / 60); highest = Math.max(highest, ball.position.y);
      assert.ok(ball.position.z > HARBOUR_AREA.minZ && ball.position.z < HARBOUR_AREA.maxZ, "the ball cannot disappear into the river");
    }
    assert.ok(highest > 1, "V selects a genuinely lofted trajectory");
    assert.equal(goals, 0, "there are no invisible stadium goal lines on the quay");
    balls.dispose(); assert.equal(scene.children.length, 0);
  } finally { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; }
});

test("shared shot controller respects input ownership and cancels without kicking", () => {
  let time = 0; let allowed = true; const kicks = []; const states = [];
  const shot = createShotController({ now: () => time, allowed: () => allowed, onStart: () => {}, onChange: (state) => states.push(state), onKick: (power, lofted) => kicks.push({ power, lofted }) });
  shot.charge(true, false, "key"); time = 625; shot.update();
  assert.equal(states.at(-1).power, 0.5);
  shot.charge(false, false, "mouse"); assert.equal(kicks.length, 0);
  time = 1250; shot.charge(false, false, "key"); assert.deepEqual(kicks, [{ power: 1, lofted: false }]);
  shot.toggle(); shot.charge(true); time += 700; shot.charge(false, true);
  assert.equal(kicks.length, 1); assert.equal(states.at(-1).charging, false); assert.equal(states.at(-1).lofted, true);
  allowed = false; shot.charge(true); assert.equal(states.at(-1).charging, false);
});

test("detailed waterfront batches its geometry and leaves the stadium gate walkable", () => {
  const previous = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
  const waterfront = createHarbourModel(0.6);
  try {
    waterfront.group.updateMatrixWorld(true);
    const gate = waterfront.group.getObjectByName("anfield-harbour-gateway");
    assert.ok(gate);
    const bounds = new Box3().setFromObject(gate);
    assert.ok(bounds.max.x - bounds.min.x > 17, "the gate has a full-size boundary wall");
    assert.ok(bounds.max.y > 6, "the wall rises well above a person");
    const clear = new Raycaster(new Vector3(0, 1.72, 8), new Vector3(0, 0, 1), 0, 8);
    assert.equal(clear.intersectObject(gate, true).length, 0, "walk through the actual opening");
    const wall = new Raycaster(new Vector3(4, 1.72, 8), new Vector3(0, 0, 1), 0, 8);
    assert.ok(wall.intersectObject(gate, true).length > 0, "solid masonry flanks the opening");
    const camera = new PerspectiveCamera(66, 16 / 9, 0.05, 240);
    const rig = createCameraRig(camera, waterfront.cameraBlockers, 0, []);
    rig.update(0, { x: 0, z: -2.5 }, 0.07, true);
    assert.ok(camera.position.z > -2.5 + 3, "camera follows behind the character");
    camera.updateMatrixWorld(true);
    for (const height of [0.07, 1.87]) {
      const point = new Vector3(0, height, -2.5).project(camera);
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && point.z < 1, "head and feet remain inside the view");
    }
    rig.update(0, { x: 4, z: 12.8 }, 0.07, true);
    assert.ok(rig.reach() < 1.1 && camera.position.z < 14, "camera stays in front of the thick gate wall");
    let calls = 0;
    let instances = 0;
    waterfront.group.traverse((object) => { if (object.isMesh) calls += 1; if (object.isInstancedMesh) instances += object.count; });
    assert.ok(instances > 2500, "retain individual dock and architectural details");
    assert.ok(calls < 150, `keep the draw count bounded, got ${calls}`);
    const ferry = waterfront.group.getObjectByName("mersey-ferry");
    const before = ferry.position.y;
    waterfront.update(3);
    assert.notEqual(ferry.position.y, before);
    assert.equal(waterfront.group.getObjectByName("mersey-water").material.uniforms.time.value, 3);
    console.log(`Harbour: ${instances} instanced details, ${calls} mesh batches`);
  } finally {
    waterfront.dispose();
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});
