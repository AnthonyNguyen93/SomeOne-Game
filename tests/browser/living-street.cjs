"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { launchBrowser, outputDir } = require("./environment.cjs");
const h = require("./campaign.cjs");
const out = outputDir("street-life-qa");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await launchBrowser();
  h.init(b);
  const results = [],
    errors = [],
    requests = [];
  try {
    const p = await h.pageFor({
      day: 2,
      hour: 8,
      hunger: 35,
      stats: { shiftsAttempted: 1 },
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400 && !r.url().endsWith("/favicon.ico"))
        requests.push(r.url());
    });
    await p.waitForFunction(
      () =>
        NobodyApp.world.art?.ready &&
        Object.values(NobodyApp.world.imageCache).every(
          (i) => i.complete && i.naturalWidth,
        ),
    );
    await h.dismiss(p);
    const bounds = await p.evaluate(() =>
      NobodyApp.world.walkFrames.map((f) => {
        const d = f.getContext("2d").getImageData(0, 0, f.width, f.height).data;
        let top = f.height,
          bottom = 0;
        for (let y = 0; y < f.height; y++)
          for (let x = 0; x < f.width; x++)
            if (d[(y * f.width + x) * 4 + 3] > 140) {
              top = Math.min(top, y);
              bottom = Math.max(bottom, y);
            }
        return { top, bottom };
      }),
    );
    assert.equal(bounds.length, 32);
    assert.ok(
      Math.max(...bounds.map((b) => b.top)) -
        Math.min(...bounds.map((b) => b.top)) <=
        8,
    );
    assert.ok(
      Math.max(...bounds.map((b) => b.bottom)) -
        Math.min(...bounds.map((b) => b.bottom)) <=
        3,
    );
    results.push({
      walk: "32 full-body poses registered to the street",
    });
    for (const hour of [6, 12, 16, 20]) {
      await p.evaluate((hour) => {
        const a = NobodyApp;
        a.sim.hour = hour;
        a.world.moveToZone("alley", 600, { instant: true });
        a.world.syncLighting();
        a.refreshAll({ skipAlerts: true });
      }, hour);
      await p
        .locator("#world-canvas")
        .screenshot({ path: `${out}/alley-${hour}.png` });
    }
    const variance = await p.evaluate(() => {
      const i =
          NobodyApp.world.imageCache[HanoiZones.ZONES.alley.segments[0].img],
        w = 160,
        h = 90,
        parts = [];
      for (let j = 0; j < 4; j++) {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c.getContext("2d").drawImage(
          i,
          ...HanoiTimeScenes.crop(i, j),
          0,
          0,
          w,
          h,
        );
        parts.push(c.getContext("2d").getImageData(0, 0, w, h).data);
      }
      return [1, 2, 3].map((j) => {
        let count = 0;
        for (let k = 0; k < parts[0].length; k += 4) {
          if (
            Math.abs(parts[0][k] - parts[j][k]) +
              Math.abs(parts[0][k + 1] - parts[j][k + 1]) +
              Math.abs(parts[0][k + 2] - parts[j][k + 2]) >
            65
          )
            count++;
        }
        return count / (w * h);
      });
    });
    assert.ok(
      variance.every((v) => v > 0.3),
      JSON.stringify(variance),
    );
    results.push({ timeScenes: variance });
    await p.evaluate(() => {
      const a = NobodyApp,
        s = a.sim;
      s.day = 2;
      s.hour = 8;
      s.hunger = 35;
      s.campaign.streetLife = {
        seed: 131,
        daily: { day: 2, template: 0, status: "available" },
        active: null,
        rapport: {},
        history: [],
      };
      a.world.moveToZone("alley", 620, { instant: true });
      a.world.syncLighting();
      a.refreshAll({ skipAlerts: true });
      a.world.walkTo(701);
    });
    await p.waitForFunction(() => NobodyApp.world.targetX === null);
    assert.ok(
      await p.evaluate(() => NobodyApp.world.streetSpeech?.text.length > 0),
    );
    await p.keyboard.press("e");
    await p
      .locator("#modal-body")
      .getByRole("button", {
        name: "Tiện đường, để cháu mang giúp",
        exact: true,
      })
      .click();
    assert.equal(
      await p.evaluate(() => NobodyApp.sim.campaign.streetLife.active.status),
      "carrying",
    );
    await p.locator("#btn-hud-tools").click();
    await p.locator("#btn-save").click();
    await p.locator("#btn-hud-tools-close").click();
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForFunction(() => NobodyApp.world.art?.ready);
    await h.dismiss(p);
    assert.equal(
      await p.evaluate(() => NobodyApp.sim.campaign.streetLife.active.template),
      0,
    );
    await p.locator("#btn-map").click();
    await p.locator('[data-map-zone="street"]').click();
    await p.locator("#street-map-go").click();
    await p.waitForFunction(
      () => NobodyApp.world.zoneId === "street" && !NobodyApp.world.transition,
    );
    await p.keyboard.press("e");
    await p
      .locator("#modal-body")
      .getByRole("button", { name: "Gửi bình trà nóng", exact: true })
      .click();
    const before = await p.evaluate(() => ({
      hunger: NobodyApp.sim.hunger,
      money: NobodyApp.sim.money,
    }));
    await p
      .getByRole("button", {
        name: "Ngồi ăn cùng · +30 Độ no, +4 Tinh thần",
        exact: true,
      })
      .click();
    assert.equal(
      await p.evaluate(() => NobodyApp.sim.hunger),
      Math.min(100, before.hunger + 30),
    );
    assert.equal(await p.evaluate(() => NobodyApp.sim.money), before.money);
    assert.equal(
      await p.evaluate(
        () => NobodyApp.sim.campaign.streetLife.rapport.chu_hung,
      ),
      1,
    );
    assert.equal((await p.locator(".street-relation").count()) > 0, true);
    await p.screenshot({ path: `${out}/favor-completed.png`, fullPage: true });
    results.push({
      favor:
        "actual walk, NPC greeting, accept, save/reload, deliver, choose meal and remembered thanks",
    });
    await h.dismiss(p);
    await p.locator("#btn-hud-tools").click();
    await p.locator(".sound-mixer summary").click();
    await p.locator("#mix-music").focus();
    await p.keyboard.press("Home");
    assert.equal(await p.evaluate(() => NobodyApp.sound.levels.music), 0);
    assert.equal(await p.evaluate(() => NobodyApp.sound.levels.ambience), 70);
    assert.equal(await p.evaluate(() => NobodyApp.sound.ctx.state), "running");
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForFunction(() => NobodyApp.world.art?.ready);
    assert.equal(await p.evaluate(() => NobodyApp.sound.levels.music), 0);
    results.push({
      mix: "separate controls persist without muting street ambience",
    });
    const audio = await p.evaluate(async () => {
      const buffer = await HanoiSoundscape.renderStudy(16),
        d = buffer.getChannelData(0);
      let peak = 0,
        sq = 0;
      for (const x of d) {
        peak = Math.max(peak, Math.abs(x));
        sq += x * x;
      }
      return {
        peak,
        rms: Math.sqrt(sq / d.length),
        duration: buffer.duration,
        channels: buffer.numberOfChannels,
      };
    });
    assert.ok(audio.peak < 0.99 && audio.rms > 0.001, JSON.stringify(audio));
    results.push({ audio });
    await p.close();
    const m = await h.pageFor(
      { day: 2, hour: 8, hunger: 40, stats: { shiftsAttempted: 1 } },
      true,
    );
    m.on("pageerror", (e) => errors.push(e.message));
    await m.waitForFunction(() => NobodyApp.world.art?.ready);
    await h.dismiss(m);
    assert.ok(
      await m.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await m.evaluate(() => {
      NobodyApp.world.moveToZone("alley", 700, { instant: true });
    });
    await m.locator("#world-interact").click();
    assert.ok(await m.locator(".painted-dialogue-portrait").count());
    await m.screenshot({ path: `${out}/mobile.png`, fullPage: true });
    await m.close();
    results.push({ mobile: "touch interaction and no horizontal overflow" });
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    fs.writeFileSync(
      `${out}/results.json`,
      JSON.stringify({ results, bounds, errors, requests }, null, 2),
    );
    console.log(JSON.stringify({ passed: results.length, errors, requests }));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
