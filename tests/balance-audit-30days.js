'use strict';

require('../js/core/config.js');
require('../js/core/story.js');
require('../js/core/sim.js');
require('../js/world/zones.js');
require('../js/world/npcs.js');

const CFG = globalThis.NobodyConfig;
const NobodySim = globalThis.NobodySim;
const Zones = globalThis.HanoiZones;

function move(sim, fromZone, toZone, mode = 'walk') {
  if (fromZone === toZone) return toZone;
  const p = Zones.computeTravelCost(fromZone, toZone, mode, sim);
  if (p.ok) {
    if (p.cost > sim.money && mode !== 'walk') {
      return move(sim, fromZone, toZone, 'walk');
    }
    sim.applyAction({
      hours: p.hours,
      moneyDelta: -p.cost,
      staminaDelta: p.staminaDelta,
      allowExhaustion: true
    });
  }
  return toZone;
}

function eatIfNeeded(sim, currentZone, minHunger = 50) {
  let zone = currentZone;
  if (sim.hunger < minHunger && sim.hour < 23 && sim.money >= 35000) {
    zone = move(sim, zone, 'street', sim.hasBike() ? 'bike' : 'walk');
    sim.applyAction({ hours: 1, moneyDelta: -35000, hungerDelta: 45, staminaDelta: 8, moodDelta: 4 });
  } else if (sim.hunger < minHunger && sim.hour < 23 && sim.money >= 20000) {
    zone = move(sim, zone, 'food_street', sim.hasBike() ? 'bike' : 'walk');
    sim.applyAction({ hours: 1, moneyDelta: -20000, hungerDelta: 26, staminaDelta: 4 });
  }
  return zone;
}

function recoverIfNeeded(sim, currentZone) {
  let zone = currentZone;
  if (sim.statuses.injured > 0 && sim.money >= CFG.CLINIC_HEAL_COST && sim.hour <= 22) {
    zone = move(sim, zone, 'market', sim.hasBike() ? 'bike' : 'walk');
    sim.treatInjury();
  }
  if (sim.health < 50 && sim.money >= 60000 && sim.hour <= 22) {
    zone = move(sim, zone, 'market', sim.hasBike() ? 'bike' : 'walk');
    sim.applyAction({ hours: 1, moneyDelta: -60000, healthDelta: 20 });
  }
  if (sim.mood < 42 && sim.hour <= 22) {
    if (sim.money >= 5000) {
      zone = move(sim, zone, 'street', sim.hasBike() ? 'bike' : 'walk');
      sim.applyAction({ hours: 1, moneyDelta: -5000, moodDelta: 12 });
    } else {
      zone = move(sim, zone, 'park', sim.hasBike() ? 'bike' : 'walk');
      sim.relaxAtPark('bench');
    }
  }
  return zone;
}

function runSchedule(name, strategy, mode = 'skilled') {
  const sim = new NobodySim();
  let zone = 'alley';
  let switchedDay = null;
  let totalShifts = 0;
  let totalMistakes = 0;
  const snapshots = {};

  const perf = mode === 'skilled' ? 1.05 : 0.78;
  const mistakeEvery = mode === 'skilled' ? 999 : 4; // every 4th shift makes a mistake

  for (let d = 1; d <= 30; d++) {
    if (sim.isGameOver()) break;
    // Key errand on Day 2 for schedules that talk to Anh Tuấn
    if (d === 2 && sim.keyErrand.status === 'accepted' && sim.hour < 10) {
      zone = move(sim, zone, 'food_street', 'walk');
      sim.deliverKeyErrand();
    }

    // Up to 2-3 blocks per day honoring vital gates + unified travel costs
    for (let slot = 0; slot < 4; slot++) {
      if (sim.isGameOver() || sim.hour >= 22) break;
      zone = recoverIfNeeded(sim, zone);
      zone = eatIfNeeded(sim, zone, 48);

      let chosenJob = 'parking';
      let jobZone = 'parking_office';

      if (strategy === 'parking_only') {
        chosenJob = 'parking';
        jobZone = 'parking_office';
      } else if (strategy === 'heavy_labor') {
        if (sim.canDoJob('mason').ok && sim.stamina >= 30 && sim.hour <= 19) {
          chosenJob = 'mason';
          jobZone = 'construction';
        } else {
          chosenJob = 'scrap';
          jobZone = 'construction';
        }
      } else if (strategy === 'shipper_transition') {
        if (!sim.certificates.delivery && sim.skills.logistics >= 9 && sim.money >= 450000 && sim.hour <= 20) {
          zone = move(sim, zone, 'market', 'walk');
          sim.earnCertificate('delivery');
        }
        if (sim.certificates.delivery && !sim.hasBike() && sim.money >= 260000) {
          zone = move(sim, zone, 'market', 'walk');
          sim.rentBike();
        }
        if (sim.canDoJob('shipper').ok) {
          if (!switchedDay) switchedDay = d;
          chosenJob = 'shipper';
          jobZone = 'market';
        } else {
          chosenJob = 'parking';
          jobZone = 'parking_office';
        }
      }

      const travelMode = sim.hasBike() ? 'bike' : 'walk';
      zone = move(sim, zone, jobZone, travelMode);

      const gate = sim.checkVitalGate('job', chosenJob);
      if (!gate.ok) {
        if (gate.code === 'LOW_STAMINA' && sim.hour <= 20) {
          zone = move(sim, zone, 'alley', travelMode);
          sim.restAtLodging();
          continue;
        }
        if (gate.code === 'LOW_HUNGER') {
          zone = eatIfNeeded(sim, zone, 90);
          continue;
        }
        break;
      }

      totalShifts++;
      const hitRisk = totalShifts % mistakeEvery === 0;
      if (hitRisk) totalMistakes++;
      sim.resolveJobShift(chosenJob, perf, hitRisk);

      if (d === 1 && sim.canOfferKeyErrand()) {
        sim.acceptKeyErrand();
      }
    }

    // Pay debt leaving comfortable survival buffer (250k for bike/food/rent)
    const buffer = strategy === 'shipper_transition' && sim.vehicle === 'rented_bike' ? 280000 : 180000;
    if (sim.debt > 0 && sim.money > buffer) {
      zone = move(sim, zone, 'alley', sim.hasBike() ? 'bike' : 'walk');
      sim.payDebt(Math.min(sim.debt, sim.money - buffer));
    }

    // Upgrade to own bike if lots of cash in shipper route
    if (strategy === 'shipper_transition' && sim.vehicle === 'rented_bike' && sim.debt === 0 && sim.money >= 3650000) {
      sim.buyBike();
    }

    if ([7, 14, 21, 30].includes(d)) {
      snapshots[`D${d}`] = {
        money: sim.money,
        debt: sim.debt,
        weeklyPaid: sim.weeklyPaid,
        strikes: sim.flags.overdueStrikes
      };
    }

    if (sim.day === d && !sim.isGameOver()) {
      sim.sleep();
    }
    if ([7, 14, 21, 30].includes(d)) {
      snapshots[`D${d}_after`] = {
        money: sim.money,
        debt: sim.debt,
        strikes: sim.flags.overdueStrikes,
        ending: sim.flags.ending
      };
    }
  }

  return { name, mode, totalShifts, totalMistakes, switchedDay, snapshots, ending: sim.flags.ending };
}

const scenarios = [
  runSchedule('1. Trông xe là chính', 'parking_only', 'skilled'),
  runSchedule('1. Trông xe là chính', 'parking_only', 'mistakes'),
  runSchedule('2. Lao động nặng + ăn nghỉ chữa thương', 'heavy_labor', 'skilled'),
  runSchedule('2. Lao động nặng + ăn nghỉ chữa thương', 'heavy_labor', 'mistakes'),
  runSchedule('3. Trông xe -> Học nghề & Shipper', 'shipper_transition', 'skilled'),
  runSchedule('3. Trông xe -> Học nghề & Shipper', 'shipper_transition', 'mistakes')
];

console.log(JSON.stringify(scenarios, null, 2));
