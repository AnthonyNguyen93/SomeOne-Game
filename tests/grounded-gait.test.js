"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
require("../js/world/character-rig.js");
const rig = globalThis.HanoiCharacterRig;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

for (const [name, cfg] of [
  [
    "Minh",
    {
      upper: 58,
      lower: 64,
      hipY: -130,
      amplitude: 38,
      frontHip: 4,
      backHip: -3,
    },
  ],
  [
    "pedestrians",
    {
      upper: 51,
      lower: 53,
      hipY: -109,
      amplitude: 24,
      frontHip: 6,
      backHip: -7,
      lift: 5,
    },
  ],
]) {
  test(`${name}: fixed bones, feet touch the ground, hips follow the shared body root`, () => {
    for (let i = 0; i < 512; i++) {
      const g = rig.sampleGait(i / 512, cfg);
      assert.equal(g.legs.filter((l) => l.stance).length, 1);
      for (const l of g.legs) {
        assert.ok(
          Math.abs(distance(l.hip, l.knee) - cfg.upper) < 1e-8,
          "thigh stretches",
        );
        assert.ok(
          Math.abs(distance(l.knee, l.ankle) - cfg.lower) < 1e-8,
          "shin stretches",
        );
        assert.ok(
          Math.abs(l.hip.y - g.root.y - cfg.hipY) < 1e-8,
          "hip detached vertically",
        );
        assert.ok(
          Math.abs(
            l.hip.x - g.root.x - (l.front ? cfg.frontHip : cfg.backHip),
          ) < 1e-8,
          "hip detached sideways",
        );
        const sole = l.ankle.y + l.sole;
        if (l.stance)
          assert.ok(Math.abs(sole) < 1e-8, "supporting foot leaves the ground");
        else assert.ok(sole <= 0.001, "swinging foot penetrates the pavement");
      }
    }
  });
  test(`${name}: supporting foot stays planted as the body advances`, () => {
    for (const start of [0, 0.5]) {
      let contact;
      for (let i = 0; i < 100; i++) {
        const phase = start + i / 200;
        const g = rig.sampleGait(phase, cfg),
          leg = g.legs.find((l) => l.stance);
        const worldX = phase * cfg.amplitude * 4 + leg.ankle.x;
        contact ??= worldX;
        assert.ok(
          Math.abs(worldX - contact) < 1e-8,
          "foot slides against the ground",
        );
      }
    }
  });
}

test("unreachable targets clamp the actual ankle, keeping the shoe attached to the shin", () => {
  for (const target of [
    { x: 1000, y: 1000 },
    { x: 0, y: 0 },
    { x: -400, y: 10 },
  ]) {
    const l = rig.solveLeg({ x: 0, y: 0 }, target, 58, 64);
    assert.ok(Math.abs(distance(l.hip, l.knee) - 58) < 1e-8);
    assert.ok(Math.abs(distance(l.knee, l.ankle) - 64) < 1e-8);
  }
});

require("../js/world/zones.js");
require("../js/world/npcs.js");
require("../js/world/sprite-loader.js");
require("../js/world/painted-world.js");
require("../js/world/world-canvas.js");

test("reversing direction turns the character when its velocity reverses", () => {
  const w = new globalThis.HanoiWorld();
  w.moveToZone("street", 500, { instant: true });
  w.keys.right = true;
  for (let i = 0; i < 30; i++) w.step(1 / 60);
  w.keys.right = false;
  w.keys.left = true;
  for (let i = 0; i < 15; i++) {
    w.step(1 / 60);
    if (Math.abs(w.velocity) > 2) assert.equal(w.facing, Math.sign(w.velocity));
  }
  assert.equal(w.facing, -1);
});

test("pedestrians stop before turning and accelerate into the return walk", () => {
  const w = new globalThis.HanoiWorld();
  const loc = globalThis.HanoiNpcs.getZoneAmbientLocals(w.zoneId, 8).find(
    (l) => l.speed && l.patrolMax !== undefined,
  );
  assert.ok(loc);
  const st = (w.ambientState[loc.id] = {
    x: loc.patrolMax - 0.5,
    facing: 1,
    velocity: 5,
    pause: 0,
    distance: 0,
  });
  w.step(1 / 60);
  assert.equal(st.facing, 1);
  assert.equal(st.velocity, 0);
  assert.ok(st.pause > 1);
  for (let i = 0; i < 20; i++) w.step(1 / 60);
  assert.equal(st.facing, 1);
  for (let i = 0; i < 30; i++) w.step(1 / 60);
  assert.equal(st.facing, -1);
  assert.equal(st.velocity, 0);
  while (st.pause > 0) w.step(1 / 60);
  w.step(1 / 60);
  assert.ok(st.velocity < 0 && Math.abs(st.velocity) < loc.speed * 1.6);
});

test("a blocked character stands still instead of walking and playing steps against a wall", () => {
  let steps = 0;
  const w = new globalThis.HanoiWorld({ onStepAudio: () => steps++ });
  w.moveToZone("alley", 70, { instant: true });
  w.playerX = 46;
  w.keys.left = true;
  const phase = w.walkAnim;
  for (let i = 0; i < 60; i++) w.step(1 / 60);
  assert.equal(w.playerX, 46);
  assert.equal(w.isMoving, false);
  assert.equal(w.walkAnim, phase);
  assert.equal(steps, 0);
});
