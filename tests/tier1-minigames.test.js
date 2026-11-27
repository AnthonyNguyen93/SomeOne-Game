'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/sim.js');
require('../js/minigames/tier1-jobs.js');

const NobodySim = globalThis.NobodySim;
const MG = globalThis.NobodyTier1Minigames;

test('M3-A: isTier1Job identifies the 4 Tier-1 jobs accurately', () => {
  for (const id of ['scrap', 'flyer', 'parking', 'mason']) {
    assert.strictEqual(MG.isTier1Job(id), true);
  }
  for (const id of ['waiter', 'barista', 'shipper', 'mechanic']) {
    assert.strictEqual(MG.isTier1Job(id), false);
  }
});

test('M3-A: Scrap minigame outcome & injury risk integration with NobodySim', () => {
  const good = MG.computeJobOutcome('scrap', { collected: 14, hazardsHit: 0, score: 170 });
  assert.strictEqual(good.triggeredRisk, false);
  assert.ok(good.performanceRatio >= 1.2);

  const sim1 = new NobodySim();
  const rGood = sim1.resolveJobShift('scrap', good.performanceRatio, good.triggeredRisk);
  assert.strictEqual(rGood.ok, true);
  assert.ok(rGood.netMoney >= 135000);
  assert.strictEqual(sim1.hour, 8); // 2h shift
  assert.strictEqual(sim1.statuses.injured, 0);

  const bad = MG.computeJobOutcome('scrap', { collected: 6, hazardsHit: 1, score: 72 });
  assert.strictEqual(bad.triggeredRisk, true);

  const sim2 = new NobodySim();
  const h0 = sim2.health;
  const rBad = sim2.resolveJobShift('scrap', bad.performanceRatio, bad.triggeredRisk);
  assert.strictEqual(rBad.triggeredRisk, true);
  assert.strictEqual(sim2.health, h0 - 8);
  assert.strictEqual(sim2.statuses.injured, 2);
});

test('M3-A: Flyer minigame outcome & security confiscation penalty', () => {
  const clean = MG.computeJobOutcome('flyer', { handed: 10, target: 10, annoyed: 0, caughtByGuard: false });
  assert.strictEqual(clean.triggeredRisk, false);
  assert.ok(clean.performanceRatio >= 1.2);

  const caught = MG.computeJobOutcome('flyer', { handed: 4, target: 10, annoyed: 1, caughtByGuard: true });
  assert.strictEqual(caught.triggeredRisk, true);

  const sim = new NobodySim();
  const m0 = sim.mood;
  const res = sim.resolveJobShift('flyer', caught.performanceRatio, caught.triggeredRisk);
  assert.strictEqual(res.triggeredRisk, true);
  assert.strictEqual(sim.mood, m0 - 10);
  assert.ok(res.netMoney < 140000);
});

test('M3-A: Parking minigame memory outcome & fine on wrong bike', () => {
  const perfect = MG.computeJobOutcome('parking', { correct: 3, total: 3, mistakes: 0, avgTimeLeft: 4.5 });
  assert.strictEqual(perfect.triggeredRisk, false);
  assert.ok(perfect.performanceRatio >= 1.2);

  const wrong = MG.computeJobOutcome('parking', { correct: 2, total: 3, mistakes: 1, avgTimeLeft: 2 });
  assert.strictEqual(wrong.triggeredRisk, true);

  const sim = new NobodySim();
  const res = sim.resolveJobShift('parking', wrong.performanceRatio, wrong.triggeredRisk);
  assert.strictEqual(res.triggeredRisk, true);
  assert.ok(res.netMoney < 100000, 'Fine of 90k should sharply reduce net pay');
});

test('M3-A: Mason minigame balance outcome & back injury / pay dock on drop', () => {
  const steady = MG.computeJobOutcome('mason', { roundsDone: 3, totalRounds: 3, drops: 0, qualitySum: 2.8 });
  assert.strictEqual(steady.triggeredRisk, false);
  assert.ok(steady.performanceRatio >= 1.2);

  const dropped = MG.computeJobOutcome('mason', { roundsDone: 3, totalRounds: 3, drops: 1, qualitySum: 1.5 });
  assert.strictEqual(dropped.triggeredRisk, true);

  const sim = new NobodySim();
  const h0 = sim.health;
  const res = sim.resolveJobShift('mason', dropped.performanceRatio, dropped.triggeredRisk);
  assert.strictEqual(res.triggeredRisk, true);
  assert.strictEqual(sim.health, h0 - 12);
  assert.strictEqual(sim.statuses.injured, 2);
});
