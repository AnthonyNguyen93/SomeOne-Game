"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
require("../js/core/config.js");
require("../js/core/story.js");
require("../js/core/sim.js");
require("../js/world/zones.js");
require("../js/world/npcs.js");
require("../js/minigames/tier1-jobs.js");
require("../js/minigames/campaign-jobs.js");
const Sim = globalThis.NobodySim,
  MG = globalThis.NobodyTier1Minigames,
  Jobs = globalThis.NobodyCampaignJobs;
function driver() {
  const s = new Sim();
  s.vehicle = "owned_bike";
  s.certificates.delivery = true;
  s.skills.logistics = 20;
  s.money = 3000000;
  return s;
}
test("Parking: four distinct results, timeouts never fine, ledger/pay/HUD money agree", () => {
  for (const metrics of [
    { direct: 3 },
    { direct: 2, checked: 1 },
    { direct: 2, timedOut: 1 },
    { direct: 2, damaged: 1 },
  ]) {
    const s = new Sim(),
      before = s.money;
    const { shift } = s.beginShift("parking");
    const o = MG.computeJobOutcome("parking", {
      ...metrics,
      total: 3,
      avgTimeLeft: 5,
    });
    const r = s.settleShift(shift.id, o);
    assert.equal(r.fine, metrics.damaged ? 90000 : 0);
    assert.equal(s.money, before + r.netMoney);
    assert.equal(s.stats.lastShift.netMoney, r.netMoney);
    assert.equal(
      s.stats.lastShift.outcome.parking.timedOut,
      metrics.timedOut || 0,
    );
    assert.ok(s.canOfferKeyErrand());
    assert.equal(s.settleShift(shift.id, o).ok, false);
    const loaded = new Sim(s.serialize());
    assert.equal(loaded.settleShift(shift.id, o).ok, false);
    assert.equal(loaded.money, s.money);
  }
});
test("Parking lookup forfeits its own speed bonus; fully timed out shift never claims perfect grade", () => {
  const direct = MG.computeJobOutcome("parking", {
    direct: 3,
    total: 3,
    avgTimeLeft: 6,
  });
  const checked = MG.computeJobOutcome("parking", {
    checked: 3,
    total: 3,
    avgTimeLeft: 6,
  });
  assert.ok(direct.performanceRatio > checked.performanceRatio);
  const timeout = MG.computeJobOutcome("parking", { timedOut: 3, total: 3 });
  assert.match(timeout.gradeLabel, /bỏ lượt/);
  assert.equal(timeout.triggeredRisk, false);
});
test("Shipper: correct, late, partial and refusal persist; commission exactly once without damage fine", () => {
  for (const statuses of [
    ["onTime", "onTime"],
    ["late", "late"],
    ["onTime", null],
    [null, null],
  ]) {
    let s = driver();
    const { shift } = s.beginShift("shipper", "broth");
    s = new Sim(s.serialize());
    assert.equal(s.activeShift.id, shift.id);
    const before = s.money;
    const outcome = Jobs.deliveryOutcome(
      statuses.map((status, i) => ({ name: "Đơn " + i, status })),
      30,
      10,
    );
    const r = s.settleShift(shift.id, outcome);
    assert.equal(r.fine, 0);
    assert.equal(s.money, before + r.netMoney);
    assert.equal(
      r.pay,
      Math.round(
        (r.breakdown.gross *
          (outcome.delivery.onTime + outcome.delivery.late * 0.55)) /
          2 /
          1000,
      ) * 1000,
    );
    assert.equal(
      new Sim(s.serialize()).settleShift(shift.id, outcome).ok,
      false,
    );
    if (statuses[0] === "late") {
      s.day++;
      s.hour = 8;
      assert.equal(s.repairHoaRelationship().ok, true);
      assert.equal(s.repairHoaRelationship().ok, false);
      assert.match(
        globalThis.HanoiNpcs.buildPersonalNpcReaction("chi_hoa", s),
        /rửa nồi/,
      );
    }
  }
  const s = driver();
  assert.equal(s.declineBroth(), true);
  assert.equal(s.declineBroth(), false);
  assert.equal(s.beginShift("shipper", "broth").ok, false);
  assert.match(
    globalThis.HanoiNpcs.buildPersonalNpcReaction("chi_hoa", s),
    /nhờ người khác/,
  );
});
test("Hotpot: 06:00 is invitation only; 18:00 choice pays once across reload and NPC remembers", () => {
  let s = driver();
  s.day = 15;
  const mood = s.mood,
    skill = s.skills.social;
  s.rollDailyWeatherAndEvent(() => 0.5);
  assert.equal(s.mood, mood);
  assert.equal(s.skills.social, skill);
  assert.equal(s.chooseHotpot("stay").ok, false);
  s.hour = 18;
  assert.equal(s.chooseHotpot("stay").ok, true);
  assert.equal(s.hour, 21);
  s = new Sim(s.serialize());
  const m = s.mood;
  assert.equal(s.chooseHotpot("stay").ok, false);
  assert.equal(s.mood, m);
  s.day = 16;
  assert.match(
    globalThis.HanoiNpcs.buildPersonalNpcReaction("chi_hoa", s),
    /nồi lẩu/,
  );
  const w = driver();
  w.day = 15;
  w.hour = 18;
  assert.equal(w.chooseHotpot("work").jobId, "parking");
  assert.equal(w.hour, 18);
  assert.equal(w.campaign.hotpot, "work");
});
test("Debt warning: pocket cash is not payment; sufficient paid quota/cleared debt skips warning; two missed periods explain exact shortfall", () => {
  const s = driver();
  s.day = 7;
  s.hour = 22;
  assert.equal(s.getDebtRolloverWarning(1), null);
  assert.equal(s.getDebtRolloverWarning(2).missing, 2000000);
  assert.equal(s.getDebtRolloverWarning(null).cash, 3000000);
  s.payDebt(2000000);
  assert.equal(s.getDebtRolloverWarning(null), null);
  const fail = driver();
  fail.day = 7;
  fail.sleep();
  fail.day = 14;
  fail.sleep();
  assert.equal(fail.flags.ending, "DEBT_CRUSHED");
  assert.equal(fail.campaign.lastDebtFailure.missing, 2000000);
  assert.equal(fail.campaign.lastDebtFailure.strike, 2);
  const clean = driver();
  clean.day = 25;
  clean.debt = 0;
  clean.rollDailyWeatherAndEvent(() => 0.5);
  assert.match(clean.dailyEvent, /sạch nợ/);
  assert.doesNotMatch(
    globalThis.HanoiStory.checkPendingStoryBeat({
      ...clean,
      stats: {},
      flags: { ...clean.flags, seenStories: ["after_first_shift"] },
    }).body,
    /nước rút/,
  );
});
test("Final week: eligibility, delivered profession action, one-off completion changes encounter and ending; owned Wave bonus only once/day", () => {
  const s = driver();
  s.day = 25;
  assert.equal(s.canStartFinale(), false);
  s.debt = 0;
  assert.equal(s.canStartFinale(), true);
  const { shift } = s.beginShift("shipper", "finale");
  s.settleShift(
    shift.id,
    Jobs.deliveryOutcome(
      [
        { name: "Bếp", status: "onTime" },
        { name: "Đồ nghề", status: "onTime" },
      ],
      15,
      8,
    ),
  );
  assert.equal(s.campaign.finale.status, "completed");
  assert.equal(s.canStartFinale(), false);
  assert.match(s.getEndingReflection().line, /quán mới/);
  assert.ok(s.getEndingReflection().memories.length <= 3);
  const { shift: privateShift } = s.beginShift("shipper", "private");
  const r = s.settleShift(
    privateShift.id,
    Jobs.deliveryOutcome(
      [
        { name: "1", status: "onTime" },
        { name: "2", status: "onTime" },
      ],
      15,
      8,
    ),
  );
  assert.equal(r.breakdown.lost, -50000);
  assert.equal(s.beginShift("shipper", "private").ok, false);
});
test("Save v2 defaults and shift resumption; old learned certificate preserved", () => {
  const s = new Sim({
    version: 2,
    day: 4,
    hour: 8,
    certificates: { delivery: true },
  });
  assert.equal(s.campaign.broth.status, "none");
  assert.equal(s.activeShift, null);
  assert.equal(s.certificates.delivery, true);
});
test("Compact shift unlock and diagnostic parts/time are settled once", () => {
  const s = driver();
  assert.equal(s.beginShift("parking", "compact").ok, false);
  s.stats.jobCounts.parking = 3;
  const { shift } = s.beginShift("parking", "compact");
  assert.equal(
    s.settleShift(shift.id, { performanceRatio: 0.96, triggeredRisk: false })
      .ok,
    true,
  );
  s.certificates.repair = true;
  s.skills.craft = 25;
  s.hunger = 80;
  s.stamina = 90;
  const hour = s.hour;
  const d = s.beginShift("mechanic", "diagnostic");
  assert.equal(d.ok, true);
  const r = s.settleShift(d.shift.id, {
    performanceRatio: 1.06,
    triggeredRisk: false,
    partsCost: 80000,
    hours: 4,
  });
  assert.equal(r.fine, 80000);
  assert.equal(s.hour, hour + 4);
});
test("Support-home goal: one-off spending survives reload and cannot substitute debt payment", () => {
  let s = driver();
  const paid = s.weeklyPaid,
    money = s.money;
  assert.equal(s.sendSupportHome().ok, true);
  assert.equal(s.money, money - 1500000);
  assert.equal(s.weeklyPaid, paid);
  s = new Sim(s.serialize());
  assert.equal(s.sendSupportHome().ok, false);
  assert.equal(s.campaign.homeSupport, true);
});
test("Private Wave failed deliveries do not collect the extra commission; invalid job/mode rejected", () => {
  const s = driver();
  assert.equal(s.beginShift("parking", "finale").ok, false);
  assert.equal(s.beginShift("parking", "diagnostic").ok, false);
  const { shift } = s.beginShift("shipper", "private");
  const r = s.settleShift(
    shift.id,
    Jobs.deliveryOutcome([{ name: "1" }, { name: "2" }], 55, 0),
  );
  assert.equal(r.pay, 0);
  assert.equal(r.fine, 0);
});
test("Payslip exposes condition penalties and nightly fees instead of hiding money differences", () => {
  const s = new Sim();
  s.statuses.injured = 2;
  s.statuses.gamblerRush = 1;
  const { shift } = s.beginShift("parking");
  const r = s.settleShift(shift.id, {
    performanceRatio: 1,
    triggeredRisk: false,
  });
  assert.equal(r.breakdown.conditionMult, 0.8 * 0.92);
  assert.equal(
    r.breakdown.gross,
    Math.round(
      (r.breakdown.base *
        r.breakdown.skillMult *
        r.breakdown.perf *
        r.breakdown.conditionMult) /
        1000,
    ) * 1000,
  );
  assert.ok(s.logs.some((l) => l.text.includes("Thực nhận")));
  s.sleep();
  assert.ok(s.logs.some((l) => l.text.includes("Phí qua đêm: 35.000đ")));
});
