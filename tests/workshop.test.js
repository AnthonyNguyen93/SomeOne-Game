"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
require("../js/core/config.js");
require("../js/core/sim.js");
require("../js/minigames/campaign-jobs.js");
require("../js/minigames/work-games.js");
require("../js/minigames/work-physical.js");
require("../js/minigames/work-craft.js");
require("../js/minigames/work-sort.js");
const Sim = globalThis.NobodySim,
  Work = globalThis.NobodyWorkGames,
  Routes = globalThis.NobodyCampaignJobs;
function capable() {
  const s = new Sim();
  s.skills = {
    physical: 60,
    social: 60,
    craft: 60,
    logistics: 60,
    dexterity: 40,
    intelligence: 40,
  };
  s.vehicle = "owned_bike";
  s.certificates = { barista: true, delivery: true, repair: true };
  s.money = 3000000;
  return s;
}
test("Unfinished, damage-free illustrated shifts pay only their quality and do not unlock clean-shift quests/compact jobs", () => {
  for (const id of Work.JOBS) {
    const s = capable();
    const { shift } = s.beginShift(id);
    const state = { ...Work.seedState(id, s), completed: 0, quality: 0 };
    const o = Work.evaluate(id, state);
    const r = s.settleShift(shift.id, o);
    assert.equal(r.fine, 0);
    assert.equal(s.stats.jobCounts[id] || 0, 0);
    assert.equal(s.stats.firstShiftClean, false);
    assert.equal(s.beginShift(id, "compact").ok, false);
    assert.equal(o.work.clean, false);
  }
});
test("Quality and actual damage differ: incorrect food/preference loses pay without invented fines; real breakage charges once", () => {
  for (const id of ["waiter", "barista", "mechanic"]) {
    const a = capable(),
      b = capable(),
      c = capable();
    const good = {
      ...Work.seedState(id, a),
      completed: 3,
      total: 3,
      quality: 3,
      comboBest: 4,
    };
    const weak = { ...good, quality: 1, mistakes: 2 };
    const damage = { ...good, damages: 1 };
    const go = Work.evaluate(id, good),
      lo = Work.evaluate(id, weak),
      bad = Work.evaluate(id, damage);
    const r1 = a.settleShift(a.beginShift(id).shift.id, go),
      r2 = b.settleShift(b.beginShift(id).shift.id, lo);
    const token = c.beginShift(id).shift.id;
    const r3 = c.settleShift(token, bad);
    assert.ok(r1.pay > r2.pay);
    assert.equal(r2.fine, 0);
    assert.ok(r3.fine > 0);
    const cash = c.money;
    assert.equal(new Sim(c.serialize()).settleShift(token, bad).ok, false);
    assert.equal(c.money, cash);
  }
});
test("Scrap clean result includes clearing dangerous glass; catching a flyer distributor is distinct from a mere refusal", () => {
  const s = capable();
  const pile = { ...Work.seedState("scrap", s), completed: 9, quality: 9 };
  assert.equal(Work.evaluate("scrap", pile).work.clean, false);
  assert.equal(
    Work.evaluate("scrap", {
      ...pile,
      taken: Array.from({ length: 12 }, (_, i) => i),
    }).work.clean,
    true,
  );
  const flyer = { ...Work.seedState("flyer", s), mistakes: 3 };
  assert.equal(Work.evaluate("flyer", flyer).triggeredRisk, false);
  assert.equal(
    Work.evaluate("flyer", { ...flyer, caught: true }).triggeredRisk,
    true,
  );
});
test("New work progress keeps selected ingredients, consumed materials, paused clock and round through save/reload without paying before settlement", () => {
  const s = capable();
  s.beginShift("barista");
  const money = s.money;
  s.activeShift.progress = {
    ...Work.seedState("barista", s),
    started: true,
    paused: true,
    round: 1,
    completed: 1,
    quality: 0.8,
    elapsed: 11.2,
    cup: { base: "tea", dose: 52, milk: true, pearls: false },
    choices: ["ít đá"],
  };
  const restored = new Sim(s.serialize());
  assert.deepEqual(restored.activeShift.progress, s.activeShift.progress);
  assert.equal(restored.money, money);
  assert.equal(restored.stats.shiftsAttempted, 0);
});
test("Mechanic: approved parts cost is deducted exactly once along with work grade, without being confused with debt payment", () => {
  const s = capable(),
    before = s.money;
  s.beginShift("mechanic");
  const state = {
    ...Work.seedState("mechanic", s),
    completed: 2,
    quality: 2,
    partsCost: 80000,
  };
  const r = s.settleShift(s.activeShift.id, Work.evaluate("mechanic", state));
  assert.equal(r.fine, 80000);
  assert.equal(s.money, before + r.pay - 80000);
  assert.equal(s.weeklyPaid, 0);
});
test("Generated delivery layouts are deterministic, vary by shift, and both road choices can reach both recipients", () => {
  const signatures = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const state = {
      player: { r: 4, c: seed % 4 },
      orders: [
        { r: 1, c: 4 },
        { r: 0, c: 1 },
      ],
    };
    const route = Routes.createRoute(state, seed);
    assert.deepEqual(Routes.createRoute(state, seed), route);
    assert.ok(
      Routes.routeReachable(state.player, state.orders, new Set(route.blocks)),
    );
    assert.ok(
      Routes.routeReachable(
        state.player,
        state.orders,
        new Set([...route.blocks, ...route.jams]),
      ),
    );
    signatures.add(JSON.stringify(route));
  }
  assert.ok(signatures.size > 100);
});
test("Workshop variants change recipes, urgent table order and repair case clues across shifts", () => {
  const s = capable(),
    a = Work.seedState("barista", s);
  s.day++;
  const b = Work.seedState("barista", s);
  assert.notEqual(a.seed, b.seed);
  assert.notDeepEqual(
    globalThis.NobodyWorkRecipe(a),
    globalThis.NobodyWorkRecipe(b),
  );
  const tables = globalThis.NobodyWorkTables(a);
  assert.ok(tables[1].deadline < tables[0].deadline);
  assert.equal(
    new Set(globalThis.NobodyWorkCases.map((c) => c.diagnosis)).size,
    3,
  );
});

test("Flyer recipient needs change each round, so one fixed portrait cannot be clicked for the whole shift", () => {
  const names = new Set();
  for (let round = 0; round < 3; round++) {
    const people = globalThis.NobodyWorkVisitors({ seed: 20, round });
    assert.equal(people.filter((p) => p.offer === "cafe").length, 1);
    names.add(people.find((p) => p.offer === "cafe").name);
  }
  assert.equal(names.size, 3);
});

test("Shift result text excludes active instructions from current and legacy saves", () => {
  const result = Work.evaluate('mason', {total:3,completed:2,quality:1.6,damages:1,activePrompt:'Gạch đã lên vai. Giữ con trỏ trong vùng sáng để không đổ.',lastReason:'Gạch đã lên vai. Giữ con trỏ trong vùng sáng để không đổ.'});
  assert.match(result.detail,/Hoàn thành 2\/3/);
  assert.doesNotMatch(result.detail,/Gạch đã lên vai|Giữ con trỏ/);
});
