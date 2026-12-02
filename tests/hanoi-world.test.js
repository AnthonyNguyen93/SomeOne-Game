'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/sim.js');
require('../js/world/zones.js');
require('../js/world/sprite-loader.js');
require('../js/world/world-canvas.js');

const Zones = globalThis.HanoiZones;
const Loader = globalThis.HanoiSpriteLoader;
const World = globalThis.HanoiWorld;
const NobodySim = globalThis.NobodySim;

test('M2.5: All 8 Hanoi districts connect bidirectionally without mismatched multi-jpg seams', () => {
  const order = ['alley', 'street', 'food_street', 'parking_office', 'construction', 'market', 'park', 'night_alley'];
  for (let i = 0; i < order.length; i++) {
    const z = Zones.getZone(order[i]);
    assert.strictEqual(z.id, order[i]);
    assert.ok(z.width >= 1280);
    assert.ok(z.spots.length >= 2);
    if (i > 0) assert.strictEqual(z.leftExit.target, order[i - 1]);
    if (i < order.length - 1) assert.strictEqual(z.rightExit.target, order[i + 1]);

    // Ensure every zone uses a single seamless painted backdrop without mismatched multi-jpg seams
    assert.ok(!z.customScene, `Zone ${z.id} should now use its dedicated painted backdrop`);
    assert.strictEqual((z.segments || []).length, 1, `Zone ${z.id} must use a single seamless backdrop`);
    assert.strictEqual(z.segments[0].w, z.width);
    assert.strictEqual(z.segments[0].flipX, false);
  }

  assert.strictEqual(Zones.getZone('park').width, 1280);
  assert.strictEqual(Zones.getZone('food_street').segments[0].img, 'assets/painted-times/food.webp');
  assert.strictEqual(Zones.getZone('parking_office').segments[0].img, 'assets/painted-times/parking.webp');
  assert.strictEqual(Zones.getZone('park').segments[0].img, 'assets/painted-times/park.webp');
  assert.strictEqual(Zones.getZone('food_street').width, 1280);
  assert.strictEqual(Zones.getZone('parking_office').width, 1280);

  const sim = new NobodySim();
  const busPlan = Zones.computeTravelCost('alley', 'park', 'bus', sim);
  assert.strictEqual(busPlan.cost, 7000);
  assert.strictEqual(busPlan.hours, 0.5);

  const xeOmPlan = Zones.computeTravelCost('alley', 'park', 'bike', sim);
  assert.strictEqual(xeOmPlan.cost, 20000);
  assert.strictEqual(xeOmPlan.hours, 0);

  sim.rentBike();
  const ownBikePlan = Zones.computeTravelCost('alley', 'park', 'bike', sim);
  assert.strictEqual(ownBikePlan.cost, 0);
});

test('M2: Sprite loader removes outer white background and slices 4 separated poses', () => {
  const w = 120;
  const h = 40;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = 255;
    rgba[i * 4 + 1] = 255;
    rgba[i * 4 + 2] = 255;
    rgba[i * 4 + 3] = 255;
  }
  const xs = [6, 36, 66, 96];
  for (const sx of xs) {
    for (let y = 6; y < 34; y++) {
      for (let x = sx; x < sx + 18; x++) {
        const p = (y * w + x) * 4;
        rgba[p] = 45;
        rgba[p + 1] = 52;
        rgba[p + 2] = 48;
        rgba[p + 3] = 255;
      }
    }
  }

  Loader.removeOuterWhiteBg(rgba, w, h);
  assert.strictEqual(rgba[3], 0);
  const boxes = Loader.findSpriteBoxes(rgba, w, h, 4);
  assert.strictEqual(boxes.length, 4);
});

test('M2.5: Camera scrolls smoothly across wide zones and transitions cleanly to night_alley', () => {
  const world = new World();
  assert.strictEqual(world.zoneId, 'street');
  assert.strictEqual(world.cameraX, 0);

  // Verify smooth camera scroll on a 1920px wide zone
  Zones.ZONES._wide_test = {
    id: '_wide_test',
    order: 99,
    name: 'Test Wide Street',
    subtitle: 'Scroll test',
    width: 1920,
    segments: [{ img: 'assets/zone_street.jpg', x: 0, w: 1920, flipX: false }],
    leftExit: null,
    rightExit: { target: 'night_alley', spawnX: 110, label: 'Next' },
    spots: []
  };
  try {
    world.moveToZone('_wide_test', 120, { animate: false });
    assert.strictEqual(world.zoneId, '_wide_test');
    assert.strictEqual(world.cameraX, 0);

    world.keys.right = true;
    for (let i = 0; i < 200; i++) {
      world.step(1 / 60);
    }
    assert.ok(world.cameraX > 0, 'Camera should scroll right along 1920px zone');

    for (let i = 0; i < 600 && world.zoneId === '_wide_test'; i++) {
      world.step(1 / 60);
    }
    assert.strictEqual(world.zoneId, 'night_alley');
    assert.strictEqual(world.cameraX, 0);
  } finally {
    delete Zones.ZONES._wide_test;
  }

  // Move to park and walk to night_alley cleanly
  world.moveToZone('park', 1100, { animate: false });
  assert.strictEqual(world.zoneId, 'park');
  world.keys.right = true;
  for (let i = 0; i < 120 && world.zoneId === 'park'; i++) {
    world.step(1 / 60);
  }
  assert.strictEqual(world.zoneId, 'night_alley');

  // Test animated fade transition sequence (out -> hold -> swap -> in -> complete)
  world.moveToZone('food_street', 300, { animate: true, travelHint: '🚌 Đang đi xe buýt...' });
  assert.ok(world.transition && world.transition.phase === 'out');
  assert.strictEqual(world.zoneId, 'night_alley'); // not swapped yet during fade out

  for (let i = 0; i < 80 && world.transition; i++) {
    world.step(1 / 60);
  }
  assert.strictEqual(world.zoneId, 'food_street');
  assert.strictEqual(world.transition, null);
});

test('Keyboard edge hold activates once after 0.3s and releases cleanly', () => {
  let calls=0;
  const world=new World({onEdgeExit:()=>calls++});
  world.moveToZone('alley', globalThis.HanoiZones.ZONES.alley.width-25, {instant:true});
  world.playerX=globalThis.HanoiZones.ZONES.alley.width-25;
  world.keys.right=true;
  world.step(.1);world.step(.1);assert.equal(calls,0);
  world.step(.11);world.step(.3);assert.equal(calls,1);
  world.keys.right=false;world.step(.1);
  world.keys.right=true;world.step(.31);assert.equal(calls,2);
});

test('Click-to-walk still crosses a district edge without held movement keys', () => {
  let target = null;
  const world = new World({ onEdgeExit: id => { target = id; } });
  const zone = Zones.getZone('alley');
  world.moveToZone('alley', zone.width - 80, { instant: true });
  world.walkTo(zone.width - 16, null);
  for (let i = 0; i < 120 && !target; i++) world.step(1 / 60);
  assert.equal(target, zone.rightExit.target);
  assert.equal(world.targetX, null);
  target = null;
  world.playerX = zone.width - 16;
  world.walkTo(zone.width - 16, null);
  world.step(1 / 60);
  assert.equal(target, zone.rightExit.target);
});

test('A hungry player can still walk across a district in under 6 seconds', () => {
  const world = new World({ getHunger: () => 19 });
  world.moveToZone('alley', 70, { instant: true });
  world.keys.right = true;
  for (let i = 0; i < 360 && world.zoneId === 'alley'; i++) world.step(1 / 60);
  assert.equal(world.zoneId, 'street');
});
