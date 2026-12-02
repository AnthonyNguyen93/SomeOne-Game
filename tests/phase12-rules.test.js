'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/story.js');
require('../js/core/sim.js');
require('../js/world/zones.js');
require('../js/world/npcs.js');

const CFG = globalThis.NobodyConfig;
const Story = globalThis.HanoiStory;
const NobodySim = globalThis.NobodySim;
const Zones = globalThis.HanoiZones;
const Npcs = globalThis.HanoiNpcs;

test('Phase 1: Unified travel cost & crossing midnight resolves sleep once', () => {
  const sim = new NobodySim();
  // Walk from Zone 5 (construction) to Zone 1 (alley) = dist 4 -> 1h, -4 stamina
  const p = Zones.computeTravelCost('construction', 'alley', 'walk', sim);
  assert.strictEqual(p.ok, true);
  assert.strictEqual(p.hours, 1);
  assert.strictEqual(p.staminaDelta, -4);
  assert.strictEqual(p.cost, 0);

  // Same zone returns ok:false SAME_ZONE
  const same = Zones.computeTravelCost('alley', 'alley', 'walk', sim);
  assert.strictEqual(same.ok, false);
  assert.strictEqual(same.reason, 'SAME_ZONE');

  // Walking across midnight settles lodging rent and rolls day ONCE
  sim.hour = 23;
  const m0 = sim.money;
  sim.applyAction({
    hours: p.hours,
    moneyDelta: -p.cost,
    staminaDelta: p.staminaDelta,
    allowExhaustion: true
  });
  assert.strictEqual(sim.day, 2);
  assert.strictEqual(sim.hour, 6);
  // Rent deducted once (35.000đ for tier 1)
  assert.strictEqual(sim.money, m0 - 35000);
});

test('A mapped walk and walking each boundary cost the same time, strength and food', () => {
  const mapped = new NobodySim();
  const edges = new NobodySim();
  function walk(sim, from, to) {
    const {hours, staminaDelta} = Zones.computeTravelCost(from, to, 'walk', sim);
    sim.applyAction({hours, staminaDelta, allowExhaustion: true});
  }
  walk(mapped, 'alley', 'parking_office');
  walk(edges, 'alley', 'street');
  walk(edges, 'street', 'food_street');
  walk(edges, 'food_street', 'parking_office');
  for (const key of ['hour', 'stamina', 'hunger', 'money']) assert.equal(edges[key], mapped[key]);
  assert.match(edges.getFormattedClock(), /06:45/);
  assert.equal(mapped.previewActionOutcome({hours: 0.25}).endHourLabel, '07:00');
  assert.equal(new NobodySim(edges.serialize()).hour, 6.75);
});

test('Phase 1: First shift counts attempted vs clean shifts & debt progress formats accurately', () => {
  const sim = new NobodySim();
  // Penalized first shift (parking mistake)
  const shiftRes = sim.resolveJobShift('parking', 0.65, true);
  assert.strictEqual(shiftRes.triggeredRisk, true);
  assert.strictEqual(sim.stats.shiftsAttempted, 1);
  assert.strictEqual(sim.stats.shiftsCompleted, 0);
  assert.strictEqual(sim.stats.firstShiftClean, false);
  assert.strictEqual(sim.stats.lastParkingOutcome, 'mistake');

  // Story beat still triggers after penalized shift with lesson-learned text
  const beat = Story.checkPendingStoryBeat(sim);
  assert.ok(beat && beat.id === 'after_first_shift');
  assert.ok(beat.body.includes('sự cố'));

  // Clean shift required quests stay unclaimable until clean shift
  assert.strictEqual(sim.canClaimQuest('chi_hoa_kitchen'), false);

  // Paying 200,000đ on Day 1 formats total paid & remaining quota for current period
  sim.money = 500000;
  sim.payDebt(200000);
  assert.strictEqual(sim.totalDebtPaid, 200000);
  const txt1 = sim.formatDebtProgressText();
  assert.strictEqual(txt1, 'Đã trả 200.000đ · Còn 1.800.000đ cho kỳ này');

  // Meeting weekly quota updates message cleanly
  sim.money = 2500000;
  sim.payDebt(1800000);
  const txt2 = sim.formatDebtProgressText();
  assert.ok(txt2.includes('Đã trả 2.000.000đ') && txt2.includes('Đủ chỉ tiêu'.toLowerCase()) || txt2.includes('Đã đủ chỉ tiêu'));
});

test('Phase 1: previewActionOutcome matches exact sim rounding & hunger drain rules', () => {
  const sim = new NobodySim();
  const pv = sim.previewActionOutcome({ hours: 4, hungerDelta: -10, staminaDelta: -18 });
  assert.strictEqual(pv.endHourLabel, '10:00');

  sim.applyAction({ hours: 4, hungerDelta: -10, staminaDelta: -18 });
  assert.strictEqual(sim.hunger, pv.projectedHunger);
  assert.strictEqual(sim.stamina, pv.projectedStamina);
});

test('Phase 1: Legacy save loads cleanly and reload prevents double reward / lost appointment', () => {
  // Old v1/v2 save missing worldState, quests, keyErrand, shiftsAttempted, pinnedDest
  const legacyJson = JSON.stringify({
    day: 4,
    hour: 9,
    money: 480000,
    debt: 14500000,
    weeklyPaid: 500000,
    totalDebtPaid: 500000,
    stamina: 75,
    mood: 68,
    hunger: 60,
    health: 82,
    skills: { physical: 6, social: 9, craft: 5, logistics: 8 },
    stats: { shiftsCompleted: 3, jobCounts: { parking: 3 }, totalEarned: 750000 }
  });
  const loadedLegacy = new NobodySim(legacyJson);
  assert.strictEqual(loadedLegacy.day, 4);
  assert.strictEqual(loadedLegacy.stats.shiftsAttempted, 3);
  assert.strictEqual(loadedLegacy.worldState.zoneId, 'alley');
  assert.strictEqual(loadedLegacy.keyErrand.status, 'none');

  // Save/reload during keyErrand and after claiming reward
  const sim = new NobodySim();
  sim.resolveJobShift('scrap', 1.0, false);
  assert.strictEqual(sim.acceptKeyErrand().ok, true);
  assert.strictEqual(sim.keyErrand.dueDay, 2);

  const midSave = sim.serialize();
  const reloadedMid = new NobodySim(midSave);
  assert.strictEqual(reloadedMid.keyErrand.status, 'accepted');
  assert.strictEqual(reloadedMid.keyErrand.dueDay, 2);

  // Advance to Day 2 morning 08:00 and deliver on time
  reloadedMid.sleep();
  reloadedMid.hour = 8;
  const mBefore = reloadedMid.money;
  const deliv = reloadedMid.deliverKeyErrand();
  assert.strictEqual(deliv.ok, true);
  assert.strictEqual(deliv.onTime, true);
  assert.strictEqual(reloadedMid.money, mBefore + 40000);

  // Reloading after reward MUST NOT pay again
  const reloadedAfter = new NobodySim(reloadedMid.serialize());
  const secondTry = reloadedAfter.deliverKeyErrand();
  assert.strictEqual(secondTry.ok, false);
  assert.strictEqual(reloadedAfter.money, mBefore + 40000);
});

test('Phase 2: Chìa khóa để quên handles before_due, 10:00 late threshold, sleeping past, decline & Day 30 guard', () => {
  // Day 30 cannot offer tomorrow errand
  const simEnd = new NobodySim();
  simEnd.resolveJobShift('flyer', 1.0, false);
  simEnd.day = 30;
  assert.strictEqual(simEnd.canOfferKeyErrand(), false);

  // Exact 10:00 on dueDay is LATE
  const simLate10 = new NobodySim();
  simLate10.resolveJobShift('parking', 1.0, false);
  simLate10.acceptKeyErrand();
  assert.strictEqual(simLate10.getKeyErrandDeliveryStatus(), 'before_due');
  simLate10.sleep(); // Day 2, hour 6
  simLate10.hour = 10;
  assert.strictEqual(simLate10.getKeyErrandDeliveryStatus(), 'late');
  const mBefore = simLate10.money;
  const resLate = simLate10.deliverKeyErrand();
  assert.strictEqual(resLate.ok, true);
  assert.strictEqual(resLate.onTime, false);
  assert.strictEqual(resLate.money, 0);
  assert.strictEqual(simLate10.money, mBefore);

  // Sleeping past dueDay into Day 3 is also LATE
  const simMissed = new NobodySim();
  simMissed.resolveJobShift('scrap', 1.0, false);
  simMissed.acceptKeyErrand(); // due Day 2
  simMissed.sleep(); // Day 2
  simMissed.sleep(); // Day 3
  assert.strictEqual(simMissed.getKeyErrandDeliveryStatus(), 'late');
  assert.strictEqual(simMissed.deliverKeyErrand().onTime, false);

  // Declining gives next-day Anh Tuấn response & morning tip
  const simDec = new NobodySim();
  simDec.resolveJobShift('mason', 1.0, false);
  assert.strictEqual(simDec.declineKeyErrand().ok, true);
  const sleepRes = simDec.sleep();
  assert.ok(sleepRes.morningHook && sleepRes.morningHook.includes('Hôm qua mình'));
  const tuanReact = Npcs.buildPersonalNpcReaction('anh_tuan', simDec);
  assert.ok(tuanReact && tuanReact.includes('nhờ người khác'));

  // Bà Tâm & Chú Hùng personal reactions prioritize urgent conditions
  simDec.hunger = 25;
  assert.ok(Npcs.buildPersonalNpcReaction('ba_tam', simDec).includes('Quán Cơm'));
  simDec.statuses.injured = 2;
  assert.ok(Npcs.buildPersonalNpcReaction('ba_tam', simDec).includes('lưng đau'));
  simDec.money = 500000;
  simDec.payDebt(200000);
  assert.ok(Npcs.buildPersonalNpcReaction('chu_hung', simDec).includes('200.000đ'));
});
