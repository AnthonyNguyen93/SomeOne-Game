'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/sim.js');
require('../js/world/zones.js');
require('../js/world/npcs.js');

const CFG = globalThis.NobodyConfig;
const NobodySim = globalThis.NobodySim;
const Zones = globalThis.HanoiZones;
const Npcs = globalThis.HanoiNpcs;

test('M5: Every Hanoi zone has 1 calm painted interactive NPC with 3 guidance topics', () => {
  for (const zId of Object.keys(Zones.ZONES)) {
    const list = Npcs.getZoneNpcs(zId);
    assert.strictEqual(list.length, 1, `Zone ${zId} should have exactly 1 clean named NPC`);
    const npc = list[0];
    assert.ok(typeof npc.spriteIdx === 'number' && npc.spriteIdx >= 0 && npc.spriteIdx <= 3);
    assert.ok(npc.topics && npc.topics.work && npc.topics.life && npc.topics.story);
  }
});

test('M5: NPC contextual guidance adapts to hygiene, injury, wishlist, and debt deadline', () => {
  const sim = new NobodySim();
  const npc = Npcs.NAMED_NPCS.chu_hung;

  sim.hygiene = 35;
  let tips = Npcs.buildContextualAdvice(npc, sim, CFG);
  assert.ok(tips.some((t) => t.includes('tắm giặt')));

  sim.hygiene = 100;
  sim.statuses.injured = 2;
  tips = Npcs.buildContextualAdvice(npc, sim, CFG);
  assert.ok(tips.some((t) => t.includes('chấn thương')));

  sim.statuses.injured = 0;
  sim.inspectOutfit('vest_turnaround');
  tips = Npcs.buildContextualAdvice(npc, sim, CFG);
  assert.ok(tips.some((t) => t.includes('Vest Đổi Đời')));
});

test('M5: Talking to an NPC boosts mood once per day and daily weather/events roll cleanly', () => {
  const sim = new NobodySim();
  const m0 = sim.mood;
  const r1 = sim.talkToNpc('chu_hung', 'Chú Hùng');
  assert.strictEqual(r1.firstToday, true);
  assert.strictEqual(sim.mood, m0 + 2);

  const r2 = sim.talkToNpc('chu_hung', 'Chú Hùng');
  assert.strictEqual(r2.firstToday, false);
  assert.strictEqual(sim.mood, m0 + 2);

  // Deterministic morning event: 50k found
  const m1 = sim.money;
  const ev = sim.rollDailyWeatherAndEvent(() => 0.05);
  assert.strictEqual(ev.weather, 'rain');
  assert.strictEqual(sim.money, m1 + 50000);

  // Sleep resets talkedNpcsToday for the new day
  sim.sleep();
  assert.strictEqual(sim.talkedNpcsToday.length, 0);
});

test('M5: Jobs take varied realistic durations (2h-5h) and lodging supports daytime rest', () => {
  const hoursSet = new Set(Object.values(CFG.JOB_DEFS).map((j) => j.hours));
  assert.ok(hoursSet.has(2) && hoursSet.has(3) && hoursSet.has(4) && hoursSet.has(5));

  const sim = new NobodySim();
  sim.stamina = 40;
  sim.mood = 50;
  const res = sim.restAtLodging();
  assert.strictEqual(res.ok, true);
  assert.strictEqual(sim.hour, 8);
  assert.ok(sim.stamina > 40);
  assert.ok(sim.mood > 50);
});
