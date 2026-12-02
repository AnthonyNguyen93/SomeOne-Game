"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
require("../js/core/config.js");
require("../js/core/debt-arc.js");
require("../js/core/sim.js");
const Sim = globalThis.NobodySim;
const Arc = globalThis.NobodyDebtArc;

test("the collector film gates the receipt puzzle and preserves proof in a save", () => {
  const sim = new Sim({ day: 6 });
  assert.equal(Arc.nextFilm(sim), Arc.CALL);
  assert.equal(Arc.markWatched(sim, Arc.COLLECTOR), false);
  assert.equal(Arc.verifyReceipt(sim, "two_blue"), false);
  assert.equal(Arc.markWatched(sim, Arc.CALL), true);
  assert.equal(Arc.nextFilm(sim), Arc.COLLECTOR);
  Arc.markWatched(sim, Arc.COLLECTOR);
  assert.equal(Arc.verifyReceipt(sim, "red"), false);
  assert.equal(Arc.verifyReceipt(sim, "two_blue"), true);
  const restored = new Sim(sim.serialize());
  assert.equal(Arc.state(restored).verified, true);
  assert.equal(Arc.nextFilm(restored), null);
});

test("only watched proof and sufficient paid principal unlock a real extension ending", () => {
  const sim = new Sim({
    day: 25,
    debt: 6000000,
    totalDebtPaid: 9000000,
    money: 1800000,
  });
  Arc.markWatched(sim, Arc.CALL);
  Arc.markWatched(sim, Arc.COLLECTOR);
  Arc.verifyReceipt(sim, "two_blue");
  assert.equal(Arc.acceptExtension(sim), false);
  assert.equal(Arc.nextFilm(sim), Arc.OFFER);
  Arc.markWatched(sim, Arc.OFFER);
  assert.equal(Arc.acceptExtension(sim), false);
  sim.payDebt(1000000);
  assert.equal(Arc.acceptExtension(sim), true);
  assert.equal(Arc.acceptExtension(sim), false);

  const restored = new Sim(sim.serialize());
  assert.equal(restored.getNextDebtDeadline().dueDay, 37);
  restored.day = 30;
  restored.sleep();
  assert.equal(restored.flags.ending, "DEBT_EXTENDED");
  assert.equal(Arc.ending(restored).title, "MỘT KỲ HẸN MỚI (GIA HẠN NGÀY 37)");
  assert.equal(restored.debt, 5000000);
});

test("paid on time, paid after a missed checkpoint and unpaid lead to distinct stories", () => {
  const paid = new Sim({ day: 30, money: 16000000 });
  paid.payDebt(15000000);
  paid.sleep();
  assert.equal(Arc.ending(paid).title, "TRẢ SẠCH NỢ — TRỤ LẠI THÀNH CÔNG");

  const late = new Sim({ day: 7, money: 18000000, stamina: 80, mood: 80 });
  late.sleep();
  assert.equal(late.debt, 16000000);
  assert.equal(Arc.canWatch(late, Arc.OVERDUE), true);
  late.payDebt(late.debt);
  late.day = 30;
  late.sleep();
  assert.equal(Arc.ending(late).title, Arc.ending(paid).title);
  assert.match(Arc.ending(late).context, /lãi phát sinh/);

  const unpaid = new Sim({ day: 30, debt: 5000000 });
  unpaid.sleep();
  assert.equal(unpaid.flags.ending, "TIME_UP_DEBT");
  assert.equal(Arc.ending(unpaid).title, "HẾT HẠN 30 NGÀY");
});

test("rain conditions are committed per shift and overwork can cause a missed debt checkpoint", () => {
  const sim = new Sim({
    day: 6,
    hour: 8,
    hunger: 31,
    stamina: 22,
    weather: "rain",
    mood: 80,
  });
  assert.equal(sim.getShiftConditions("scrap").restDays, 2);
  const token = sim.beginShift("scrap");
  assert.equal(token.ok, true);
  assert.equal(token.shift.conditions.extraStamina, 4);
  sim.weather = "clear";
  const loaded = new Sim(sim.serialize());
  assert.equal(loaded.activeShift.conditions.rain, true);
  const result = loaded.settleShift(token.shift.id, {
    performanceRatio: 1,
    triggeredRisk: false,
  });
  assert.equal(result.restDays, 2);
  assert.equal(loaded.stamina, 8);
  assert.equal(loaded.statuses.workRestUntilDay, 9);
  assert.equal(loaded.canDoJob("parking").ok, false);
  loaded.sleep();
  assert.equal(loaded.day, 7);
  loaded.sleep();
  assert.equal(loaded.debt, 16000000);
  assert.equal(loaded.flags.overdueStrikes, 1);
  assert.equal(loaded.campaign.lastDebtFailure.missing, 2000000);
  assert.equal(loaded.canDoJob("parking").ok, false);
  loaded.sleep();
  assert.equal(loaded.day, 9);
  assert.equal(loaded.canDoJob("parking").ok, true);
});

test("paid treatment clears the job lock and old healed saves recover without another charge", () => {
  const sim = new Sim({
    day: 1, hour: 9.25, money: 54000, stamina: 95, hunger: 90, health: 75,
    statuses: { injured: 2, workRestUntilDay: 3 }
  });
  assert.equal(sim.canDoJob("scrap").ok, false);
  const before = sim.serialize();
  assert.equal(sim.treatInjury().reason, "NO_MONEY");
  assert.equal(sim.serialize(), before);

  sim.money = 100000;
  assert.equal(sim.treatInjury().ok, true);
  assert.equal(sim.money, 45000);
  assert.equal(sim.hour, 10.25);
  assert.equal(sim.statuses.injured, 0);
  assert.equal(sim.statuses.workRestUntilDay, 0);
  assert.equal(sim.canDoJob("scrap").ok, true);
  assert.equal(sim.treatInjury().reason, "NO_INJURY");

  const old = JSON.parse(sim.serialize());
  old.statuses.workRestUntilDay = 3;
  const restored = new Sim(old);
  assert.equal(restored.statuses.workRestUntilDay, 0);
  assert.equal(restored.money, 45000);
  assert.equal(restored.canDoJob("scrap").ok, true);
});

test("large savings qualify without expensive lodging and premature endings keep practical advice", () => {
  const wealthy = new Sim({ day: 30, money: 12035000, debt: 0, lodgingTier: 1 });
  wealthy.sleep();
  assert.equal(wealthy.flags.ending, "TURNAROUND_KING");
  const titles = new Set();
  for (const name of Object.keys(Arc.ENDINGS)) {
    const s = new Sim({ day: 7, flags: { ending: name, overdueStrikes: 1 } });
    const end = Arc.ending(s);
    assert.ok(end.line && end.badge && end.zone);
    titles.add(end.title);
    if (["HEALTH_COLLAPSE","MOOD_BURNOUT","DEBT_CRUSHED"].includes(name))
      assert.doesNotMatch(s.getEndingReflection().alternative, /nước dùng|mở quán/);
  }
  assert.equal(titles.size, 8);
});
