'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/sim.js');
require('../js/minigames/tier23-jobs.js');

const NobodySim = globalThis.NobodySim;
const MG23 = globalThis.NobodyTier23Minigames;

test('M3-B: isTier23Job identifies the 4 Tier-2 & Tier-3 jobs accurately', () => {
  for (const id of ['waiter', 'barista', 'shipper', 'mechanic']) {
    assert.strictEqual(MG23.isTier23Job(id), true);
  }
  for (const id of ['scrap', 'flyer', 'parking', 'mason']) {
    assert.strictEqual(MG23.isTier23Job(id), false);
  }
});

test('M3-B: Waiter minigame outcome & spilled bowl penalty with NobodySim', () => {
  const clean = MG23.computeJobOutcome('waiter', { served: 3, total: 3, mistakes: 0, avgTimeLeft: 4.5 });
  assert.strictEqual(clean.triggeredRisk, false);
  assert.ok(clean.performanceRatio >= 1.2);

  const sim1 = new NobodySim();
  sim1.skills.social = 12;
  const rGood = sim1.resolveJobShift('waiter', clean.performanceRatio, clean.triggeredRisk);
  assert.strictEqual(rGood.ok, true);
  assert.ok(rGood.netMoney >= 400000);
  assert.strictEqual(sim1.hour, 9); // 3h shift

  const mistake = MG23.computeJobOutcome('waiter', { served: 2, total: 3, mistakes: 1, avgTimeLeft: 2 });
  assert.strictEqual(mistake.triggeredRisk, true);

  const sim2 = new NobodySim();
  sim2.skills.social = 12;
  const rep0 = sim2.reputation;
  const rBad = sim2.resolveJobShift('waiter', mistake.performanceRatio, mistake.triggeredRisk);
  assert.strictEqual(rBad.triggeredRisk, true);
  assert.strictEqual(sim2.reputation, rep0 - 3);
  assert.ok(rBad.netMoney < 250000);
});

test('M3-B: Barista minigame outcome & ingredient deduction penalty', () => {
  const clean = MG23.computeJobOutcome('barista', { completed: 3, total: 3, ruined: 0, timeLeft: 10 });
  assert.strictEqual(clean.triggeredRisk, false);
  assert.ok(clean.performanceRatio >= 1.2);

  const ruined = MG23.computeJobOutcome('barista', { completed: 2, total: 3, ruined: 1, timeLeft: 5 });
  assert.strictEqual(ruined.triggeredRisk, true);

  const sim = new NobodySim();
  sim.certificates.barista = true;
  const res = sim.resolveJobShift('barista', ruined.performanceRatio, ruined.triggeredRisk);
  assert.strictEqual(res.triggeredRisk, true);
  assert.ok(res.netMoney < 300000);
});

test('M3-B: Shipper minigame route outcome & late order penalty', () => {
  const fast = MG23.computeJobOutcome('shipper', { delivered: 2, target: 2, jamHits: 0, timeLeft: 11 });
  assert.strictEqual(fast.triggeredRisk, false);
  assert.ok(fast.performanceRatio >= 1.25);

  const sim1 = new NobodySim();
  sim1.skills.logistics = 15;
  sim1.rentBike();
  sim1.certificates.delivery = true;
  const rGood = sim1.resolveJobShift('shipper', fast.performanceRatio, fast.triggeredRisk);
  assert.strictEqual(rGood.ok, true);
  assert.ok(rGood.netMoney >= 680000);

  const late = MG23.computeJobOutcome('shipper', { delivered: 1, target: 2, jamHits: 2, timeLeft: 0 });
  assert.strictEqual(late.triggeredRisk, true);

  const sim2 = new NobodySim();
  sim2.skills.logistics = 15;
  sim2.rentBike();
  sim2.certificates.delivery = true;
  const rep0 = sim2.reputation;
  const rBad = sim2.resolveJobShift('shipper', late.performanceRatio, late.triggeredRisk);
  assert.strictEqual(rBad.triggeredRisk, true);
  assert.strictEqual(sim2.reputation, rep0 - 4);
  assert.ok(rBad.netMoney < 280000);
});

test('M3-B: Mechanic minigame diagnosis/repair outcome & wrong-part fine', () => {
  const pro = MG23.computeJobOutcome('mechanic', { fixed: 2, total: 2, wrongSteps: 0, timeLeft: 10 });
  assert.strictEqual(pro.triggeredRisk, false);
  assert.ok(pro.performanceRatio >= 1.2);

  const sim1 = new NobodySim();
  sim1.skills.craft = 22;
  sim1.certificates.repair = true;
  const rGood = sim1.resolveJobShift('mechanic', pro.performanceRatio, pro.triggeredRisk);
  assert.strictEqual(rGood.ok, true);
  assert.ok(rGood.netMoney >= 750000);

  const botched = MG23.computeJobOutcome('mechanic', { fixed: 2, total: 2, wrongSteps: 1, timeLeft: 4 });
  assert.strictEqual(botched.triggeredRisk, true);

  const sim2 = new NobodySim();
  sim2.skills.craft = 22;
  sim2.certificates.repair = true;
  const m0 = sim2.mood;
  const rBad = sim2.resolveJobShift('mechanic', botched.performanceRatio, botched.triggeredRisk);
  assert.strictEqual(rBad.triggeredRisk, true);
  assert.strictEqual(sim2.mood, m0 - 10);
  assert.strictEqual(sim2.hour, 11); // 5h shift
  assert.ok(rBad.netMoney < rGood.netMoney * 0.65);
});
