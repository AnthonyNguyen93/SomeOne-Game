"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
require("../js/audio/street-voices.js");
require("../js/audio/soundscape.js");
require("../js/core/config.js");
require("../js/core/sim.js");
const Sound = globalThis.HanoiSoundscape,
  Sim = globalThis.NobodySim;

test("All 48 Vietnamese lines have real audio and stay in their district, daylight/evening or rain context", () => {
  const lines = Sound.VOICES,
    zones = [
      "alley",
      "street",
      "food_street",
      "parking_office",
      "construction",
      "market",
      "park",
      "night_alley",
    ];
  assert.equal(lines.length, 48);
  assert.equal(new Set(lines.map((l) => l.id)).size, 48);
  assert.equal(new Set(lines.map((l) => l.text)).size, 48);
  const sound = new Sound();
  for (const zone of zones) {
    for (const [hour, weather, period] of [
      [6, "clear", "day"],
      [20, "clear", "evening"],
      [12, "rain", "rain"],
    ]) {
      sound.setContext({ zoneId: zone, hour, weather });
      const pool = sound.voiceCandidates();
      assert.equal(pool.length, 2);
      for (const line of pool) {
        assert.equal(line.zone, zone);
        assert.equal(line.period, period);
        assert.ok(
          fs.statSync(require("node:path").join(__dirname, "..", line.src))
            .size > 5000,
        );
      }
      let last;
      for (let cycle = 0; cycle < 5; cycle++) {
        const picks = [sound.nextVoice(), sound.nextVoice()];
        assert.equal(new Set(picks.map((l) => l.id)).size, 2);
        assert.notEqual(picks[0].id, last);
        last = picks[1].id;
      }
    }
  }
});

test("Night preview and charged fees agree when bike rental leaves too little for lodging", () => {
  for (const [money, tier, bike, total] of [
    [100000, 1, 60000, 95000],
    [90000, 0, 60000, 60000],
    [50000, 1, 0, 35000],
    [20000, 0, 0, 0],
  ]) {
    const sim = new Sim({ money, lodgingTier: 1, vehicle: "rented_bike" });
    sim.rollDailyWeatherAndEvent = () => {};
    const before = sim.money,
      stay = sim.getNightStay();
    assert.equal(stay.tier.id, tier);
    assert.equal(stay.bikeRent, bike);
    assert.equal(stay.total, total);
    sim.sleep();
    assert.equal(before - sim.money, total);
    assert.equal(sim.day, 2);
  }
});

test("Existing three-channel audio preferences migrate without losing mute or saved-game keys", () => {
  const previous = globalThis.localStorage;
  const store = new Map([
    [
      "nobody_hanoi_mix_v2",
      JSON.stringify({ music: 15, ambience: 40, sfx: 20 }),
    ],
    ["nobody_hanoi_save_v1", "existing-save"],
  ]);
  globalThis.localStorage = {
    getItem: (key) => store.get(key),
    setItem: (key, value) => store.set(key, value),
  };
  try {
    const sound = new Sound();
    assert.equal(sound.levels.music, 15);
    assert.equal(sound.levels.voices, 65);
    sound.setLevels({ voices: 0 });
    sound.setSubtitles(false);
    const restored = new Sound();
    assert.equal(restored.levels.music, 15);
    assert.equal(restored.levels.ambience, 40);
    assert.equal(restored.levels.voices, 0);
    assert.equal(restored.subtitles, false);
    assert.equal(store.get("nobody_hanoi_save_v1"), "existing-save");
  } finally {
    globalThis.localStorage = previous;
  }
});

test("Night settlement returns the actual stay after lottery settlement, not a stale preview", () => {
  const sim = new Sim({ money: 10000, lodgingTier: 1 });
  sim.rollDailyWeatherAndEvent = () => {};
  sim.pendingLottery = [{ type: "fixture" }];
  sim.lotteryDrawnToday = false;
  sim.resolveDailyLottery = () => {
    sim.money += 100000;
    sim.lotteryDrawnToday = true;
  };
  assert.equal(sim.getNightStay().tier.id, 0);
  const result = sim.sleep();
  assert.equal(result.nightStay.tier.id, 1);
  assert.equal(sim.money, 75000);
});
