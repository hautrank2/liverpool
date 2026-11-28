import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector3 } from "three";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.includes("/src/app/liverpool/") && specifier.startsWith("./") && !specifier.endsWith(".ts")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { createArchitecture } = await import("../src/app/liverpool/_components/lfc-gallery/room.ts");
const { createPlayer } = await import("../src/app/liverpool/_components/lfc-gallery/player.ts");
const { createCameraRig } = await import("../src/app/liverpool/_components/lfc-gallery/camera-rig.ts");
const {
  CORRIDOR, DOORS, ANFIELD_LEVEL, ANFIELD_SEAT, ANFIELD_STAIR_FLIGHT, ANFIELD_STANDS, ANFIELD_GATE, anfieldStandPoint, anfieldStandRows,
  anfieldStandAt, floorElevation, roomAt, stairCeilingAt, STAIR_DOOR, LOWER_STAIR_DOOR,
  ANFIELD_LOWER_DOOR, LOWER_PITCH_DOOR, PITCH_TUNNEL_GATE, TUNNEL_TURN, STAIRS, PITCH_RAMP,
  anfieldCanopy, anfieldAisleLength,
  HARBOUR_ENTRY,
} = await import("../src/app/liverpool/_components/lfc-gallery/layout.ts");
const { anfieldSurface } = await import("../src/app/liverpool/_components/lfc-gallery/anfield-surface.ts");
const { NEXT_MATCH, nextMatchSchema, matchSchedule } = await import("../src/app/liverpool/_data/next-match.ts");

test("arrival from the harbour leaves the chase camera inside the corridor on the first frame", () => {
  const painter = { sign: () => null, banner: () => null, runner: () => null, rug: () => null };
  const architecture = createArchitecture(painter, { material: () => new MeshStandardMaterial() });
  architecture.updateMatrixWorld(true);
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 60);
  const rig = createCameraRig(camera, architecture, HARBOUR_ENTRY.yaw, []);
  rig.update(0, HARBOUR_ENTRY, 0, true);
  camera.updateMatrixWorld(true);
  assert.equal(roomAt(HARBOUR_ENTRY.x, HARBOUR_ENTRY.z), "corridor");
  assert.equal(roomAt(camera.position.x, camera.position.z), "corridor");
  assert.ok(camera.position.x > CORRIDOR.minX + 0.5, "camera starts clear of the opaque west wall");
  assert.ok(rig.reach() > 3.3, "the visitor is framed at full distance immediately");
  const visitor = new Vector3(HARBOUR_ENTRY.x, 1, HARBOUR_ENTRY.z).project(camera);
  assert.ok(Math.abs(visitor.x) < 1 && Math.abs(visitor.y) < 1, "the visitor is visible without walking first");
});

test("the dressing-room entrance has a single casing and no protruding cladding", () => {
  const painter = { sign: () => null, banner: () => null, runner: () => null, rug: () => null };
  const architecture = createArchitecture(painter, { material: () => new MeshStandardMaterial() });
  architecture.updateMatrixWorld(true);

  const door = DOORS.dressing;
  const threshold = CORRIDOR.minZ;
  const hits = (origin, direction, far) =>
    new Raycaster(new Vector3(...origin), new Vector3(...direction), 0, far).intersectObject(architecture, true);

  for (const z of [threshold - 0.055, threshold, threshold + 0.055]) {
    const casing = hits([door.x, 1.53, z], [-1, 0, 0], door.halfWidth + 0.025);
    assert.equal(casing.length, 1, "one continuous jamb spans both sides of the doorway");
    const header = hits([door.x + 0.2, 1.53, z], [0, 1, 0], door.height - 1.53 + 0.025);
    assert.equal(header.length, 1, "one continuous header spans both sides of the doorway");
  }
  assert.equal(hits([door.x, 1.53, threshold - 0.4], [0, 0, 1], 0.8).length, 0, "the opening remains clear");
  const partition = hits([door.x + door.halfWidth + 0.6, 1.53, threshold - 0.4], [0, 0, 1], 0.8);
  assert.ok(Math.abs(partition[0].point.z - threshold) < 0.001, "no exterior panel protrudes into the dressing room");
});

const worldY = (player) => floorElevation(player.room(), player.position()) + player.height();
const acrossSeat = (stand) => {
  const centre = (Math.floor(stand.width / ANFIELD_SEAT.spacing) - 1) / 2;
  return (Math.round(-8 / ANFIELD_SEAT.spacing + centre) - centre) * ANFIELD_SEAT.spacing;
};
const visitor = (stand, depth) => createPlayer([], { ...anfieldStandPoint(stand, acrossSeat(stand), depth), yaw: stand.yaw + Math.PI }, () => []);
const advance = (player, seconds, yaw, fps = 60) => {
  for (let time = 0; time < seconds - 1e-8; time += 1 / fps) player.update(Math.min(1 / fps, seconds - time), yaw);
};
const settle = (player) => { player.release(); advance(player, 2, player.facing()); };

for (const stand of ANFIELD_STANDS) {
  test(`${stand.name}: jump from pitch over front fascia, land and jump again`, () => {
    const player = visitor(stand, -0.5);
    const yaw = stand.yaw + Math.PI;
    player.hold("forward", true);
    advance(player, 0.4, yaw);
    assert.ok(worldY(player) <= ANFIELD_LEVEL + 0.01, "walking must not climb the front barrier");
    player.jump();
    advance(player, 0.6, yaw);
    settle(player);
    assert.equal(player.room(), "anfield");
    assert.ok(anfieldStandAt(player.position(), true)?.depth > 0.4, "jump should enter the seating area");
    assert.ok(!player.motion(0).airborne, "lands on a solid terrace or seat");
    assert.ok(Math.abs(worldY(player) - anfieldSurface(player.position())) < 1e-5);
    player.jump();
    advance(player, 0.1, yaw);
    assert.ok(player.motion(0).airborne, "can jump again after landing");
  });

  test(`${stand.name}: hop between rows, then descend toward pitch without a height snap`, () => {
    const rows = anfieldStandRows(stand).flat();
    const player = visitor(stand, rows[2].walkDepth);
    const initial = anfieldStandAt(player.position());
    const up = stand.yaw + Math.PI;
    player.jump();
    player.hold("forward", true);
    let previousY = worldY(player);
    for (let frame = 0; frame < 33; frame += 1) {
      player.update(1 / 60, up);
      const y = worldY(player);
      assert.ok(Math.abs(y - previousY) < 0.15, "changing rows must not lift the whole jump");
      previousY = y;
    }
    settle(player);
    const upper = anfieldStandAt(player.position(), true);
    assert.ok(upper?.depth > initial.depth + 0.8);
    const high = worldY(player);
    player.jump();
    player.hold("forward", true);
    advance(player, 0.7, stand.yaw);
    settle(player);
    assert.ok(worldY(player) < high, "lands on the lower row");
  });

  test(`${stand.name}: a stationary landing remains solid and the front row can jump back to the pitch`, () => {
    const first = anfieldStandRows(stand)[0][0];
    const player = visitor(stand, first.walkDepth);
    player.jump();
    player.hold("forward", true);
    advance(player, 0.1, stand.yaw + Math.PI);
    settle(player);
    assert.ok(!player.motion(0).airborne);
    assert.ok(Math.abs(worldY(player) - anfieldSurface(player.position())) < 1e-5);
    player.jump();
    player.hold("forward", true);
    advance(player, 0.7, stand.yaw);
    settle(player);
    assert.ok(Math.abs(worldY(player) - ANFIELD_LEVEL) < 1e-5);
  });
}

test("jumping crosses the barrier between tiers without entering an indoor room", () => {
  for (const stand of ANFIELD_STANDS.filter((stand) => stand.tiers.length > 1)) {
    const tiers = anfieldStandRows(stand);
    const last = tiers[0].at(-1);
    const player = visitor(stand, last.walkDepth);
    player.jump();
    player.hold("forward", true);
    advance(player, 0.7, stand.yaw + Math.PI);
    settle(player);
    assert.equal(player.room(), "anfield");
    assert.ok(anfieldStandAt(player.position(), true)?.depth > last.depth + 0.83);
    assert.ok(!player.motion(0).airborne);
  }
});

test("jumping is consistent at low and high frame rates and cannot be repeated in mid-air", () => {
  const stand = ANFIELD_STANDS[0];
  const positions = [15, 30, 60, 144].map((fps) => {
    const player = visitor(stand, 2.13);
    const takeoff = worldY(player);
    player.jump();
    player.hold("forward", true);
    for (let frame = 0; frame < fps / 2; frame += 1) {
      player.jump();
      player.update(1 / fps, Math.PI);
      assert.ok(worldY(player) < takeoff + 1.7, "repeated input must not add another impulse in mid-air");
    }
    settle(player);
    return player.position();
  });
  for (const position of positions) assert.ok(Math.hypot(position.x - positions[0].x, position.z - positions[0].z) < 0.3);
});

test("a jump hits the Anfield tunnel ceiling and can land on the slope", () => {
  for (const fps of [24, 60, 120]) {
    for (const moving of [false, true]) {
      const x = ANFIELD_GATE.x;
      const z = (ANFIELD_STAIR_FLIGHT.top + ANFIELD_STAIR_FLIGHT.bottom) / 2;
      const player = createPlayer([], { x, z, yaw: Math.PI }, () => []);
      let highestJump = 0;
      player.jump();
      if (moving) player.hold("forward", true);
      for (let frame = 0; frame < Math.ceil(fps * 0.6); frame += 1) {
        player.update(1 / fps, Math.PI);
        assert.equal(player.room(), "anfieldTunnel");
        const lift = player.height();
        highestJump = Math.max(highestJump, lift);
        assert.ok(lift + 2.02 <= ANFIELD_GATE.height + 1e-5, "the head stays below the roof");
      }
      assert.ok(highestJump > 0.65, "the visitor still jumps");
      settle(player);
      assert.ok(!player.motion(0).airborne, "the visitor lands again");
    }
  }
});

test("stair and ramp ceilings use the actual flat and sloping roof heights", () => {
  for (const z of [STAIRS.minZ + 0.8, (STAIRS.minZ + STAIRS.maxZ) / 2, STAIRS.maxZ - 0.8]) {
    assert.equal(stairCeilingAt("stairs", { x: STAIR_DOOR.x, z }), STAIRS.height - 0.06);
  }
  for (const x of [PITCH_RAMP.start, (PITCH_RAMP.start + PITCH_RAMP.end) / 2, PITCH_RAMP.end]) {
    const point = { x, z: LOWER_PITCH_DOOR.z };
    assert.equal(stairCeilingAt("pitchTunnel", point), floorElevation("pitchTunnel", point) + 3.1);
  }
});

for (const stand of ANFIELD_STANDS) {
  test(`${stand.name}: jumps on the covered stair aisle stop below the canopy`, () => {
    const point = anfieldStandPoint(stand, 0, anfieldAisleLength(stand) - 0.75);
    const roof = ANFIELD_LEVEL + anfieldCanopy(stand).height - 0.32;
    assert.equal(stairCeilingAt("anfield", point), roof);
    for (const fps of [15, 60, 144]) {
      const player = createPlayer([], { ...point, yaw: stand.yaw }, () => []);
      let lift = 0;
      player.jump();
      for (let frame = 0; frame < fps; frame += 1) {
        player.update(1 / fps, stand.yaw);
        lift = Math.max(lift, player.height());
        assert.ok(worldY(player) + 2.02 <= roof + 1e-5, "the head never passes through the canopy underside");
      }
      assert.ok(lift > 0.1, "jumping is still possible under the roof");
      settle(player);
      assert.ok(!player.motion(0).airborne);
      player.hold("forward", true);
      player.setRun(true);
      for (let frame = 0; frame < fps; frame += 1) {
        player.jump();
        player.update(1 / fps, stand.yaw + Math.PI);
        assert.ok(worldY(player) + 2.02 <= roof + 1e-5, "running uphill cannot push the head through the roof");
      }
    }
  });
}

for (const [name, door, axis] of [
  ["upper staircase", STAIR_DOOR, "z"],
  ["lower staircase", LOWER_STAIR_DOOR, "z"],
  ["Anfield stairs entrance", ANFIELD_LOWER_DOOR, "z"],
  ["Anfield stairs exit", ANFIELD_GATE, "z"],
  ["pitch ramp entrance", LOWER_PITCH_DOOR, "x"],
  ["pitch ramp landing", TUNNEL_TURN, "z"],
  ["pitch landing exit", PITCH_TUNNEL_GATE, "z"],
]) {
  test(`${name}: jumping in either direction cannot pass through the ceiling or lintel`, () => {
    for (const fps of [15, 60, 144]) {
      for (const direction of [-1, 1]) {
        const start = { x: door.x, z: door.z, [axis]: door[axis] - direction * 0.85 };
        const yaw = axis === "z" ? direction > 0 ? Math.PI : 0 : direction > 0 ? -Math.PI / 2 : Math.PI / 2;
        const player = createPlayer([], { ...start, yaw }, () => []);
        const headerY = floorElevation(roomAt(door.x, door.z), door) + door.height;
        player.hold("forward", true);
        player.setRun(true);
        player.jump();
        for (let frame = 0; frame < Math.ceil(fps * 1.6); frame += 1) {
          player.update(1 / fps, yaw);
          assert.ok(worldY(player) + 2.02 <= stairCeilingAt(player.room(), player.position()) + 1e-5,
            `${fps} fps, direction ${direction}: keep the full head below the roof`);
          if (Math.abs(player.position()[axis] - door[axis]) <= 0.46) {
            assert.ok(worldY(player) + 2.02 <= headerY + 1e-5, "the actual lintel height limits the head");
          }
        }
        assert.ok((player.position()[axis] - door[axis]) * direction > 0.5, "can pass through after landing");
        settle(player);
        assert.ok(!player.motion(0).airborne, "ceiling contact must not leave the visitor suspended");
      }
    }
  });
}

test("guided travel still follows the stairs between the gallery and the stadium", () => {
  const player = createPlayer([], { x: 0, z: 5.6, yaw: 0 }, () => []);
  for (const destination of [{ x: 4.5, z: 50 }, { x: 0, z: 5.6 }]) {
    let arrived = false;
    player.travelTo(destination, 0, false, () => { arrived = true; });
    for (let frame = 0; frame < 2400 && !arrived; frame += 1) player.update(1 / 60, 0);
    assert.ok(arrived);
    assert.ok(Math.hypot(player.position().x - destination.x, player.position().z - destination.z) < 0.01);
    assert.ok(Math.abs(worldY(player) - floorElevation(player.room(), player.position())) < 1e-5);
  }
});

test("guided travel accounts for furniture loaded after the visitor spawns", () => {
  const furniture = [];
  const player = createPlayer([], { x: 0, z: 5.6, yaw: 0 }, () => [], furniture);
  const seat = { x: 2, z: 5.6 };
  furniture.push({ ...seat, seat, yaw: 0, label: "Bench", height: 0.45,
    footprint: { kind: "box", minX: 1.5, maxX: 2.5, minZ: 5.3, maxZ: 5.9 } });

  player.travelTo(seat, 0, true, () => {});
  assert.ok(Math.hypot(player.position().x - seat.x, player.position().z - seat.z) > 0.5);
});

test("sitting and standing preserve row elevation; indoor walls still block jumps", () => {
  const stand = ANFIELD_STANDS[1];
  const row = anfieldStandRows(stand).flat()[4];
  const player = visitor(stand, row.walkDepth);
  const before = worldY(player);
  const seat = anfieldStandPoint(stand, acrossSeat(stand), row.depth + ANFIELD_SEAT.offset);
  player.sit({ ...seat, seat, yaw: stand.yaw, label: "Seat", height: ANFIELD_SEAT.height, seatOnly: true,
    footprint: { kind: "circle", ...seat, r: 0.3 } });
  assert.ok(player.seated());
  player.jump();
  assert.equal(player.seated(), null);
  advance(player, 0.1, stand.yaw);
  assert.ok(worldY(player) > before);
  const indoor = createPlayer([], { x: 11.3, z: 0, yaw: -Math.PI / 2 }, () => []);
  indoor.jump();
  indoor.hold("forward", true);
  advance(indoor, 1, -Math.PI / 2);
  assert.equal(roomAt(indoor.position().x, indoor.position().z), "gallery");
  assert.ok(indoor.position().x <= 11.6);
});

test("holding Shift or the touch run button runs faster than walking", () => {
  const travelled = (setup) => {
    const player = createPlayer([], { x: 0, z: 5.6, yaw: 0 }, () => []);
    setup(player);
    advance(player, 0.6, 0);
    return Math.hypot(player.position().x, player.position().z - 5.6);
  };
  const walk = travelled((player) => player.hold("forward", true));
  const shift = travelled((player) => {
    player.hold("forward", true);
    player.setRun(true);
  });
  const sprint = travelled((player) => player.hold("sprint", true));
  assert.ok(shift > walk * 1.4, `Shift run ${shift.toFixed(2)} m vs walk ${walk.toFixed(2)} m`);
  assert.ok(Math.abs(sprint - shift) < 0.01, "the run button sprints forward like Shift + W");

  const player = createPlayer([], { x: 0, z: 5.6, yaw: 0 }, () => []);
  player.hold("sprint", true);
  assert.ok(player.moving(), "the run button alone moves the visitor");
  player.hold("forward", true);
  player.hold("sprint", false);
  assert.ok(player.moving(), "releasing run keeps walking while forward is held");
  player.hold("forward", false);
  assert.ok(!player.moving());
});

test("fixture snapshot is validated and shows explicit Vietnam / UK kickoff times", () => {
  assert.ok(nextMatchSchema.safeParse(NEXT_MATCH).success);
  assert.ok(!nextMatchSchema.safeParse({ ...NEXT_MATCH, kickoff: "not a date" }).success);
  assert.equal(matchSchedule(NEXT_MATCH).vietnam, "23:30");
  assert.equal(matchSchedule(NEXT_MATCH).uk, "16:30");
});
