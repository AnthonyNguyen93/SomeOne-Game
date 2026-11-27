'use strict';

const assert = require('node:assert');
const test = require('node:test');

require('../js/core/config.js');
require('../js/core/sim.js');

const NobodySim = globalThis.NobodySim;

test('M5/M6 Balance: 30-day realistic worker progression (Tier 1 -> Tier 2/3 + Quests) pays off 15M debt', () => {
  const sim = new NobodySim();
  sim.acceptQuest('chu_hung_trust');
  sim.acceptQuest('chi_hoa_kitchen');
  sim.acceptQuest('anh_tuan_wheel');

  for (let d = 1; d <= 30 && !sim.isGameOver(); d++) {
    // Keep clean & nourished
    if (sim.hygiene < 60) sim.washAndClean('bath');
    if (sim.hunger < 50 && sim.money >= 35000) {
      sim.applyAction({ hours: 1, moneyDelta: -35000, hungerDelta: 45, staminaDelta: 8, moodDelta: 4 });
    }
    if (sim.mood < 50) sim.relaxAtPark('bench');

    // Unlock certifications & bike as soon as affordable
    if (!sim.certificates.barista && sim.money >= 300000 && sim.hour <= 19) {
      sim.earnCertificate('barista');
    }
    if (!sim.certificates.delivery && sim.money >= 350000 && sim.hour <= 19) {
      sim.earnCertificate('delivery');
    }
    if (sim.skills.logistics >= 15 && sim.certificates.delivery && !sim.hasBike() && sim.money >= 120000) {
      sim.rentBike();
    }
    if (sim.vehicle === 'rented_bike' && sim.money >= 4200000) {
      sim.buyBike();
    }

    // Do 2 realistic shifts per day choosing highest unlocked job
    for (let s = 0; s < 2 && sim.hour <= 19 && !sim.isGameOver(); s++) {
      if (sim.stamina < 32) sim.restAtLodging();
      if (sim.hygiene < 58) sim.washAndClean('bath');

      let jobId = 'parking';
      if (sim.quests.chi_hoa_kitchen !== 'claimed' && sim.canDoJob('barista').ok) jobId = 'barista';
      else if (sim.canDoJob('shipper').ok) jobId = 'shipper';
      else if (sim.skills.logistics < 15) jobId = 'parking';
      else if (sim.canDoJob('barista').ok) jobId = 'barista';

      sim.resolveJobShift(jobId, 1.15, false);

      if (sim.hunger < 45 && sim.money >= 35000 && sim.hour < 22) {
        sim.applyAction({ hours: 1, moneyDelta: -35000, hungerDelta: 45, staminaDelta: 8, moodDelta: 4 });
      }
    }

    // Claim completed NPC quests
    for (const qid of ['chu_hung_trust', 'chi_hoa_kitchen', 'anh_tuan_wheel']) {
      if (sim.canClaimQuest(qid)) sim.claimQuest(qid);
    }

    // Upgrade lodging on Day 8
    if (d === 8 && sim.money >= 400000) {
      sim.setLodgingTier(2);
    }

    // Pay debt leaving buffer for delivery cert early, then 250k operating cash
    const buffer = sim.certificates.delivery ? 250000 : 450000;
    if (sim.debt > 0 && sim.money > buffer + 100000) {
      sim.payDebt(Math.min(sim.debt, sim.money - buffer));
    }

    sim.sleep();
  }

  assert.strictEqual(sim.debt, 0, 'Realistic 30-day job progression should clear 15M debt');
  assert.strictEqual(sim.isVictory(), true, `Expected victory ending, got ${sim.flags.ending}`);
  assert.strictEqual(sim.quests.chu_hung_trust, 'claimed');
  assert.strictEqual(sim.quests.chi_hoa_kitchen, 'claimed');
  assert.strictEqual(sim.quests.anh_tuan_wheel, 'claimed');
});

test('M5/M6 Endings: PROUD_CRAFTSMAN triggers cleanly with owned bike/vest and high craft/logistics', () => {
  const sim = new NobodySim();
  sim.day = 30;
  sim.debt = 0;
  sim.money = 1200000; // < 5M so not TURNAROUND_KING
  sim.vehicle = 'owned_bike';
  sim.skills.logistics = 20;
  sim.sleep();

  assert.strictEqual(sim.flags.ending, 'PROUD_CRAFTSMAN');
  assert.strictEqual(sim.isVictory(), true);
});
