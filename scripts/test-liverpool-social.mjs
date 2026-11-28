import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.includes("/src/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});
const { POST } = await import("../src/app/api/gallery/route.ts");
const { DEFAULT_VISITOR_STYLE } = await import("../src/app/liverpool/_components/lfc-gallery/visitor-style.ts");
const presence = (name) => ({ x: 0, y: 0, z: 6, yaw: 0, style: { ...DEFAULT_VISITOR_STYLE, name },
  motion: { speed: 0, phase: 0, airborne: false, punch: null, kick: null, stagger: 0, time: 0 } });
const request = async (body, origin = "http://localhost:8086") => {
  const response = await POST(new Request("http://localhost:8086/api/gallery", {
    method: "POST", headers: { "Content-Type": "application/json", origin }, body: JSON.stringify(body),
  }));
  return { status: response.status, data: await response.json() };
};

test("independent visitors share movement, appearance, actions, greetings and chat; leaving removes presence", async () => {
  const a = (await request({ presence: presence("An") })).data;
  const b = (await request({ presence: presence("Bình") })).data;
  assert.notEqual(a.token, b.token);
  assert.equal(b.visitors.length, 2);
  assert.ok(b.visitors.every((visitor) => !Object.hasOwn(visitor, "token")));
  const moved = presence("An");
  moved.x = 4;
  moved.y = 1.5;
  moved.style.kit = "2026-away";
  moved.motion = { ...moved.motion, speed: 4, airborne: true, punch: 0.3 };
  await request({ token: a.token, presence: moved, message: "Chào Bình!", greet: true });
  const snapshot = (await request({ token: b.token, presence: presence("Bình") })).data;
  const remote = snapshot.visitors.find((visitor) => visitor.id === a.selfId);
  assert.equal(remote.x, 4);
  assert.equal(remote.y, 1.5);
  assert.equal(remote.style.kit, "2026-away");
  assert.equal(remote.motion.punch, 0.3);
  assert.equal(remote.motion.airborne, true);
  assert.ok(remote.greeting > 0);
  assert.equal(snapshot.messages.at(-1).text, "Chào Bình!");
  assert.equal(snapshot.messages.at(-1).name, "An");
  assert.equal((await request({ token: a.token, presence: moved, message: "spam" })).status, 429);
  await request({ token: a.token, presence: moved, leave: true });
  const left = (await request({ token: b.token, presence: presence("Bình") })).data;
  assert.equal(left.visitors.length, 1);
  await request({ token: b.token, presence: presence("Bình"), leave: true });
});

test("malformed requests, oversized chat and cross-origin requests are rejected", async () => {
  assert.equal((await request({ presence: { ...presence("A"), x: null } })).status, 400);
  assert.equal((await request({ presence: presence("A"), message: "a".repeat(301) })).status, 400);
  assert.equal((await request({ presence: presence("A") }, "https://other.example")).status, 403);
  assert.equal((await request({ presence: presence("A"), extra: "a".repeat(9000) })).status, 413);
});

test("expired sessions disappear and reconnect with a fresh identity", async () => {
  const a = (await request({ presence: presence("A") })).data;
  globalThis.lfcRoom.sessions.get(a.token).seen = Date.now() - 16000;
  const b = (await request({ presence: presence("B") })).data;
  assert.ok(!b.visitors.some((visitor) => visitor.id === a.selfId));
  const rejoined = (await request({ token: a.token, presence: presence("A") })).data;
  assert.notEqual(rejoined.selfId, a.selfId);
  assert.equal(rejoined.visitors.length, 2);
  await request({ token: rejoined.token, presence: presence("A"), leave: true });
  await request({ token: b.token, presence: presence("B"), leave: true });
});
