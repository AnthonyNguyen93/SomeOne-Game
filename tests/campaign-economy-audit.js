"use strict";
// Deterministic schedule, not a claim about human difficulty. No windfall cash.
require("../js/core/config.js");
require("../js/core/sim.js");
const CFG = globalThis.NobodyConfig,
  Sim = globalThis.NobodySim;
function run(shifts, mistakeEvery, cap) {
  const s = new Sim();
  let count = 0,
    gross = 0,
    cost = 0,
    skills = 0,
    paidDay = null;
  const points = {};
  s.rollDailyWeatherAndEvent = () => {};
  CFG.HIGH_TIER_PAY_MULT_CAP = cap || Infinity;
  const recover = () => {
    if (s.hunger < 65 && s.hour <= 21) {
      const before = s.money;
      s.applyAction({
        hours: 1,
        moneyDelta: -35000,
        hungerDelta: 45,
        staminaDelta: 8,
        moodDelta: 4,
      });
      cost += before - s.money;
    }
    if (s.stamina < 32 && s.hour <= 19) s.restAtLodging();
  };
  while (!s.isGameOver()) {
    const day = s.day;
    recover();
    if (s.hygiene < 58) s.washAndClean("bath");
    if (
      !s.certificates.delivery &&
      s.skills.logistics >= 9 &&
      s.money > 600000
    ) {
      const m = s.money;
      s.earnCertificate("delivery");
      cost += m - s.money;
    }
    if (s.certificates.delivery && s.skills.logistics >= 15 && !s.hasBike())
      s.rentBike();
    for (let i = 0; i < shifts && s.day === day && s.hour <= 18; i++) {
      recover();
      if (s.day !== day) break;
      const job = s.canDoJob("shipper").ok ? "shipper" : "parking";
      if (!s.checkVitalGate("job", job).ok) break;
      const quote = s.previewJobPay(job, shifts === 1 ? 0.98 : 1.2);
      const r = s.resolveJobShift(
        job,
        shifts === 1 ? 0.98 : 1.2,
        ++count % mistakeEvery === 0,
      );
      gross += r.pay;
      skills += quote.pay - CFG.JOB_DEFS[job].basePay;
      cost += r.fine;
    }
    if (s.day !== day) continue;
    if (s.money > 300000 && s.debt > 0)
      s.payDebt(Math.min(s.debt, s.money - 300000));
    if (s.debt === 0 && !paidDay) paidDay = day;
    if ([7, 12, 14, 21, 24, 30].includes(day))
      points[day] = { cash: s.money, debt: s.debt };
    const m = s.money;
    s.sleep();
    cost += m - s.money;
  }
  return {
    shiftsPerDay: shifts,
    mistakeEvery,
    cap: cap || "baseline",
    count,
    gross,
    skillAndPerformanceAboveBase: skills,
    livingFeesAndFines: cost,
    paidDay,
    ending: s.flags.ending,
    points,
  };
}
console.log(
  JSON.stringify(
    [run(1, 4), run(2, 30), run(1, 4, 1.4), run(2, 30, 1.4)],
    null,
    2,
  ),
);
