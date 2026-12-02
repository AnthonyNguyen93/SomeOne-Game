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

test('Daily cash record survives save and tracks income, expenses, and debt separately', () => {
  const s = new NobodySim();
  s.applyAction({ moneyDelta: 120000 });
  s.applyAction({ moneyDelta: -20000 });
  s.payDebt(100000);
  const saved = new NobodySim(s.serialize());
  assert.equal(saved.sleep().ok, true);
  const { income, spending, debtPaid } = saved.lastDaySummary;
  assert.deepEqual({ income, spending, debtPaid }, { income: 120000, spending: 55000, debtPaid: 100000 });
  assert.match(saved.getMorningSummaryText(), /Thu 120\.000đ · Chi 55\.000đ · Trả nợ 100\.000đ/);
  assert.deepEqual(saved.dayLedger, { income: 0, spending: 0, debtPaid: 0, clean: true, partial: false });
});

test('Three healthy days earn one morning bonus; hunger or injury resets the chain even after recovery', () => {
  const s = new NobodySim();
  s.rollDailyWeatherAndEvent = () => {};
  for (let day = 1; day <= 3; day++) {
    s.hunger = 95;
    s.mood = 50;
    const oldDay = s.day;
    assert.equal(s.sleep().ok, true);
    assert.equal(s.day, oldDay + 1);
    assert.equal(s.careStreak, day);
    assert.equal(s.lastDaySummary.careBonus, day === 3);
  }
  assert.match(s.getMorningSummaryText(), /\+5 Tinh thần/);
  const saved = new NobodySim(s.serialize());
  saved.rollDailyWeatherAndEvent = () => {};
  saved.applyAction({ hungerDelta: -90 });
  saved.applyAction({ hungerDelta: 90 });
  saved.sleep();
  assert.equal(saved.careStreak, 0);
  saved.hunger = 95;
  saved.sleep();
  assert.equal(saved.careStreak, 1);
  saved.statuses.injured = 1;
  assert.ok(saved.treatInjury().ok);
  saved.sleep();
  assert.equal(saved.careStreak, 0);
});

test('Consecutive hits give a ring bonus and the chess lesson bonus is only earned once', () => {
  const s = new NobodySim();
  assert.equal(s.playRingToss(2, 1).comboBonus, 0);
  assert.equal(s.playRingToss(2, 2).comboBonus, 10000);
  assert.equal(s.playRingToss(3, 3).comboBonus, 20000);
  const start = s.skills.intelligence;
  s.relaxAtPark('chess_puzzle');
  assert.equal(s.skills.intelligence, start + 3);
  const saved = new NobodySim(s.serialize());
  saved.relaxAtPark('chess_puzzle');
  assert.equal(saved.skills.intelligence, start + 5);
});
