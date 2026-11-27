'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/sim.js');

const CFG = globalThis.NobodyConfig;
const NobodySim = globalThis.NobodySim;

test('M1: Initial state, stat clamping, and time slot formatting', () => {
  const sim = new NobodySim();
  assert.strictEqual(sim.day, 1);
  assert.strictEqual(sim.hour, 6);
  assert.strictEqual(sim.money, 350000);
  assert.strictEqual(sim.debt, 15000000);
  assert.strictEqual(sim.getTimeSlotLabel(), 'Sáng');

  sim.applyAction({ hours: 4, staminaDelta: -200, allowExhaustion: true, moodDelta: 150 });
  assert.strictEqual(sim.stamina, 0);
  assert.strictEqual(sim.mood, 100);
  assert.strictEqual(sim.hour, 10);
});

test('M1: Exhaustion fainting deducts hospital fee and ends the day', () => {
  const sim = new NobodySim();
  sim.stamina = 10;
  const res = sim.applyAction({ hours: 4, staminaDelta: -25 });
  assert.strictEqual(res.fainted, true);
  assert.strictEqual(sim.flags.faintedCount, 1);
  assert.strictEqual(sim.day, 2);
  // 350k - 180k hospital - 35k tier-1 lodging = 135k
  assert.strictEqual(sim.money, 135000);
});

test('M1: Weekly debt enforcement triggers penalty and DEBT_CRUSHED after 2 strikes', () => {
  const sim = new NobodySim();
  sim.money = 1000000;
  sim.day = 7;
  sim.weeklyPaid = 500000; // Short of 2,000,000 minimum
  sim.sleep();

  assert.strictEqual(sim.flags.overdueStrikes, 1);
  assert.strictEqual(sim.debt, 16000000);
  assert.strictEqual(sim.isGameOver(), false);

  sim.day = 14;
  sim.weeklyPaid = 0;
  sim.sleep();
  assert.strictEqual(sim.flags.overdueStrikes, 2);
  assert.strictEqual(sim.flags.ending, 'DEBT_CRUSHED');
  assert.strictEqual(sim.isGameOver(), true);
});

test('M1: 30-day economic balance simulation reaches TURNAROUND_KING cleanly', () => {
  const sim = new NobodySim();
  // Simulate a disciplined 30-day run:
  // Days 1-7: odd jobs ~350k/shift x2 + meals + sleep -> ~600k/day net; Days 8-30: skilled work ~550k/shift x2
  for (let d = 1; d <= 30; d++) {
    assert.strictEqual(sim.day, d);
    const shiftPay = d <= 7 ? 380000 : 580000;

    // Morning shift
    sim.applyAction({ hours: 4, moneyDelta: shiftPay, staminaDelta: -28, hungerDelta: -10, moodDelta: -4 });
    // Lunch meal
    sim.applyAction({ hours: 1, moneyDelta: -35000, hungerDelta: 40, staminaDelta: 6, moodDelta: 3 });
    // Afternoon shift
    sim.applyAction({ hours: 4, moneyDelta: shiftPay, staminaDelta: -28, hungerDelta: -10, moodDelta: -4 });
    // Evening dinner + tea stall relaxation
    sim.applyAction({ hours: 2, moneyDelta: -45000, hungerDelta: 35, moodDelta: 12, staminaDelta: 5 });

    // Upgrade lodging on Day 10
    if (d === 10 && sim.money > 500000) {
      sim.setLodgingTier(2);
    }

    // Pay down debt keeping at least 300k buffer
    if (sim.debt > 0 && sim.money > 500000) {
      const payAmt = Math.min(sim.debt, sim.money - 300000);
      sim.payDebt(payAmt);
    }

    sim.sleep();
  }

  assert.strictEqual(sim.debt, 0);
  assert.strictEqual(sim.isVictory(), true);
  assert.strictEqual(sim.flags.ending, 'TURNAROUND_KING');
});

test('M1: Save and Load roundtrip preserves exact state', () => {
  const store = new Map();
  const mockStorage = {
    setItem: (k, v) => store.set(k, v),
    getItem: (k) => store.get(k) || null
  };

  const sim = new NobodySim();
  sim.applyAction({ hours: 4, moneyDelta: 250000, skillDelta: { craft: 8 } });
  sim.payDebt(200000);
  assert.strictEqual(sim.saveToStorage(mockStorage), true);

  const loaded = NobodySim.loadFromStorage(mockStorage);
  assert.ok(loaded);
  assert.strictEqual(loaded.money, sim.money);
  assert.strictEqual(loaded.debt, sim.debt);
  assert.strictEqual(loaded.skills.craft, 13);
  assert.strictEqual(loaded.weeklyPaid, 200000);
});
