"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
require("../js/core/config.js");
require("../js/core/story.js");
require("../js/core/sim.js");
require("../js/world/zones.js");
require("../js/world/npcs.js");
require("../js/core/street-life.js");
const Life = globalThis.NobodyStreetLife,
  Sim = globalThis.NobodySim;

test("Time passing through a shift is acknowledged even when it stays in the same morning phase", () => {
  require("../js/world/world-canvas.js");
  let hour = 6;
  const w = new globalThis.HanoiWorld({ getHour: () => hour });
  hour = 10;
  w._stepLighting(0.1);
  assert.equal(w.timeCue.hour, 10);
  assert.equal(w.timeCue.fromHour, 6);
  assert.equal(w._getDayPhase(hour).id, "morning");
});

test("A familiar neighbor offers a small recovery only when needed, once per saved day", () => {
  const s = sim();
  s.campaign.streetLife.rapport.chu_hung = 3;
  s.stamina = 50;
  s.mood = 45;
  assert.equal(Life.rest(s, "chu_hung").ok, true);
  assert.equal(s.stamina, 58);
  assert.equal(s.mood, 50);
  assert.equal(Life.rest(s, "ba_tam").ok, false);
  assert.equal(Life.rest(new Sim(s.serialize()), "chu_hung").ok, false);
  s.day++;
  assert.equal(Life.canRest(s, "chu_hung"), true);
});

test("Real clean shift settlement earns recognition once per neighbor/day, without changing pay or duplicating a receipt", () => {
  const s = sim(),
    outcome = {
      performanceRatio: 1,
      triggeredRisk: false,
      parking: { direct: 3, checked: 0, timedOut: 0, damaged: 0 },
    };
  const first = s.beginShift("parking");
  assert.equal(first.ok, true);
  const result = s.settleShift(first.shift.id, outcome);
  assert.equal(result.ok, true);
  assert.equal(Life.rapport(s, "anh_tuan"), 1);
  assert.ok(result.neighbor);
  assert.equal(s.settleShift(first.shift.id, outcome).ok, false);
  assert.equal(Life.rapport(s, "anh_tuan"), 1);
  const second = s.beginShift("parking");
  assert.equal(second.ok, true);
  s.settleShift(second.shift.id, outcome);
  assert.equal(Life.rapport(s, "anh_tuan"), 1);
  s.day = 3;
  s.hour = 8;
  s.stamina = 90;
  s.hunger = 80;
  const third = s.beginShift("parking");
  s.settleShift(third.shift.id, outcome);
  assert.equal(Life.rapport(s, "anh_tuan"), 2);
});
function sim() {
  const s = new Sim();
  s.day = 2;
  s.hour = 8;
  s.stats.shiftsAttempted = 1;
  const l = Life.ensure(s);
  l.seed = 131;
  l.daily = { day: 2, template: 0, status: "available" };
  return s;
}

test("Street favor survives reload without rerolling or changing a main story quest", () => {
  const s = sim();
  s.keyErrand.status = "accepted";
  assert.equal(Life.accept(s, "ba_tam").ok, true);
  const reload = new Sim(s.serialize());
  assert.equal(Life.offer(reload).template, 0);
  assert.equal(reload.campaign.streetLife.seed, 131);
  assert.equal(reload.keyErrand.status, "accepted");
  assert.equal(Life.accept(reload, "ba_tam").ok, false);
});
test("Favor requires the right recipient and pays a chosen meal exactly once", () => {
  const s = sim(),
    money = s.money;
  s.hunger = 40;
  s.mood = 50;
  Life.accept(s, "ba_tam");
  assert.equal(Life.deliver(s, "chi_hoa").ok, false);
  assert.equal(Life.claim(s, "chu_hung", "cash").ok, false);
  assert.equal(Life.deliver(s, "chu_hung").ok, true);
  assert.equal(Life.claim(s, "chu_hung", "meal").ok, true);
  assert.equal(s.hunger, 70);
  assert.equal(s.mood, 54);
  assert.equal(s.money, money);
  assert.equal(Life.claim(s, "chu_hung", "cash").ok, false);
  assert.equal(Life.offer(s), null);
  assert.equal(Life.rapport(s, "chu_hung"), 1);
});
test("Cash is fixed, no extra meal or money can be claimed after save/reload", () => {
  const s = sim(),
    money = s.money;
  Life.accept(s, "ba_tam");
  Life.deliver(s, "chu_hung");
  assert.equal(Life.claim(s, "chu_hung", "cash").ok, true);
  const reloaded = new Sim(s.serialize());
  assert.equal(reloaded.money, money + 20000);
  assert.equal(Life.claim(reloaded, "chu_hung", "meal").ok, false);
});
test("Being busy or missing an optional favor never costs cash, relationship or creates damage", () => {
  const s = sim(),
    before = s.money;
  Life.accept(s, "ba_tam");
  s.hour = 18;
  assert.equal(Life.deliver(s, "chu_hung").ok, false);
  assert.equal(s.money, before);
  assert.equal(Life.rapport(s, "ba_tam"), 0);
  assert.equal(s.campaign.streetLife.active, null);
  s.day = 3;
  s.hour = 8;
  assert.ok(Life.offer(s));
  const other = sim();
  other.activeShift = { id: 1 };
  assert.equal(Life.accept(other, "ba_tam").ok, false);
  assert.equal(other.campaign.streetLife.active, null);
});
test("A declined daily invitation does not return after a refresh; different run seeds vary offers", () => {
  const s = sim();
  Life.decline(s, "ba_tam");
  assert.equal(Life.offer(s), null);
  assert.equal(Life.offer(new Sim(s.serialize())), null);
  const variants = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const x = sim();
    x.campaign.streetLife.seed = seed;
    x.campaign.streetLife.daily = null;
    variants.add(Life.offer(x).template);
  }
  assert.equal(variants.size, 6);
});
test("People have actual opening hours while story data remains queryable", () => {
  const n = globalThis.HanoiNpcs;
  assert.equal(n.getZoneNpcs("construction", 20).length, 0);
  assert.equal(n.getZoneNpcs("construction", 12).length, 1);
  assert.equal(n.getZoneNpcs("park", 12).length, 0);
  assert.equal(n.getZoneNpcs("park", 16).length, 1);
  assert.equal(n.getZoneNpcs("night_alley", 12).length, 0);
  assert.equal(n.getZoneNpcs("night_alley", 20).length, 1);
  assert.equal(n.getZoneNpcs("night_alley").length, 1);
});
