'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/sim.js');

const NobodySim = globalThis.NobodySim;

test('M1.5: Job entry gates block Shipper/Mechanic until requirements met and apply risk penalties', () => {
  const sim = new NobodySim();
  // Shipper requires logistics >= 15, bike, delivery cert
  let check = sim.canDoJob('shipper');
  assert.strictEqual(check.ok, false);
  assert.ok(check.reasons.length >= 2);

  // Rent bike, raise logistics via parking + delivery cert -> unlocks shipper legitimately
  sim.money = 1000000;
  for (let i = 0; i < 2; i++) {
    sim.resolveJobShift('parking', 1.0, false);
  }
  assert.strictEqual(sim.skills.social, 9);
  assert.strictEqual(sim.skills.logistics, 9);
  assert.strictEqual(sim.rentBike().ok, true);
  assert.strictEqual(sim.earnCertificate('delivery').ok, true);
  assert.strictEqual(sim.skills.logistics, 15);
  assert.strictEqual(sim.canDoJob('shipper').ok, true);

  // Trigger risk on mason job -> docks pay and sets injured status
  const beforeHealth = sim.health;
  const res = sim.resolveJobShift('mason', 1.0, true);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.triggeredRisk, true);
  assert.ok(sim.statuses.injured > 0);
  assert.ok(sim.health < beforeHealth);
});

test('M1.5: Northern Lottery (Lo 23k->80k & De 70x) resolves accurately at 19:00', () => {
  const sim = new NobodySim();
  sim.money = 500000;
  // Buy 2 points of Lo 68 (46k) and 20k of De 68
  assert.strictEqual(sim.buyLottery('lo', 68, 2).ok, true);
  assert.strictEqual(sim.buyLottery('de', 68, 20000).ok, true);
  assert.strictEqual(sim.money, 434000);

  // Deterministic RNG: first two prizes return 0.68 -> '68', remaining return 0.11 -> '11'
  let call = 0;
  const rng = () => (call++ < 2 ? 0.685 : 0.115);
  const draw = sim.resolveDailyLottery(rng);

  // Special prize = 68 (20k * 70 = 1,400,000) + 2 Lo hits * 2 pts * 80,000 = 320,000 => 1,720,000
  assert.strictEqual(draw.special, '68');
  assert.strictEqual(draw.totalWon, 1720000);
  assert.strictEqual(sim.money, 434000 + 1720000);

  // Cannot buy lottery past 18:00 cutoff
  sim.hour = 18;
  assert.strictEqual(sim.buyLottery('lo', 22, 1).reason, 'PAST_CUTOFF');
});

test('M1.5: Bau Cua and Ring Toss resolve wins/losses and mood accurately', () => {
  const sim = new NobodySim();
  sim.money = 300000;
  const startMood = sim.mood;

  // Deterministic Bau Cua: dice roll ['Cua', 'Cua', 'Bầu']
  const seq = [0.2, 0.2, 0.05];
  let i = 0;
  const bc = sim.playBauCua({ Cua: 50000 }, () => seq[i++]);
  assert.strictEqual(bc.ok, true);
  assert.strictEqual(bc.net, 100000); // 2x match profit
  assert.strictEqual(sim.money, 400000);
  assert.ok(sim.mood > startMood);

  // Ring toss jackpot (3/3)
  const rt = sim.playRingToss(3);
  assert.strictEqual(rt.ok, true);
  assert.strictEqual(rt.net, 175000); // 190k prize - 15k entry
  assert.strictEqual(sim.money, 575000);
});

test('M1.5: Nightlife alley opens only at 18:00+ and relieves heavy stress', () => {
  const sim = new NobodySim();
  sim.money = 500000;
  sim.mood = 18; // near burnout
  sim.hour = 14;

  // Blocked during afternoon
  assert.strictEqual(sim.visitNightlife('massage').reason, 'CLOSED_DAYTIME');

  // Opens at 18:00
  sim.hour = 19;
  const res = sim.visitNightlife('karaoke');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(sim.money, 150000);
  assert.strictEqual(sim.mood, 73); // 18 + 55
  assert.strictEqual(sim.reputation, 7); // 10 - 3
  assert.strictEqual(sim.flags.nightlifeVisits, 1);
});

test('M1.5: Save/Load v2 preserves vehicle, statuses, certificates, and pending lottery', () => {
  const store = new Map();
  const mockStorage = { setItem: (k, v) => store.set(k, v), getItem: (k) => store.get(k) || null };

  const sim = new NobodySim();
  sim.money = 500000;
  sim.rentBike();
  sim.statuses.injured = 2;
  sim.buyLottery('lo', 37, 2);
  sim.saveToStorage(mockStorage);

  const loaded = NobodySim.loadFromStorage(mockStorage);
  assert.strictEqual(loaded.vehicle, 'rented_bike');
  assert.strictEqual(loaded.statuses.injured, 2);
  assert.strictEqual(loaded.pendingLottery.length, 1);
  assert.strictEqual(loaded.pendingLottery[0].number, '37');
});
