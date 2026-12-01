"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { launchBrowser, outputDir } = require("./environment.cjs");
const h = require("./campaign.cjs");
(async () => {
  const browser = await launchBrowser();
  const out = outputDir("sleep-dawn");
  fs.mkdirSync(out, { recursive: true });
  h.init(browser);
  try {
    for (const [width, height, mobile] of [[1024,768,false], [1015,922,false], [1280,800,false], [667,375,true], [844,390,true], [932,430,true]]) {
      const p = await h.pageFor({ money: 3000000, weather: "clear" }, mobile);
      await p.setViewportSize({ width, height });
      await p.evaluate(() => {
        const a = NobodyApp;
        a.sim.day = 1; a.sim.hour = 20; a.sim.hunger = 90;
        a.sim.keyErrand = { status: "accepted", dueDay: 2 };
        a.sim.rollDailyWeatherAndEvent = () => {};
      });
      await p.locator("#btn-home").click();
      await h.button(p, /Ngủ qua đêm/);
      await h.button(p, /Tắt đèn, đi ngủ/);
      await h.button(p, /Đón sáng ngay/);
      await p.screenshot({path: `${out}/${width}.png`});
      const card = await p.locator(".sleep-modal-card").boundingBox();
      for (const button of await p.locator(".sleep-controls .btn, #modal-close").all()) {
        const r = await button.boundingBox();
        assert.ok(r.y >= card.y && r.y + r.height <= Math.min(card.y + card.height, height) + 1, `${width}: ${JSON.stringify(r)}`);
      }
      assert.equal(await p.locator(".sleep-art img").count(), 1);
      assert.match(await p.locator(".sleep-tag").innerText(), /NGÀY 2/);
      await h.button(p, /Ghim Quán Phở/);
      assert.equal(await p.evaluate(() => NobodyApp.sim.pinnedDest.spotId), "waiter_job");
      await h.button(p, /Bước ra ngày mới/);
      assert.ok(await p.locator("#action-modal").isHidden());
      assert.equal(await p.evaluate(() => document.activeElement.id), "world-canvas");
      await p.close();
    }
    assert.deepEqual(h.errors, []);
    console.log("PASS: dawn image/day, reminder, visible wake/pin/close buttons, one confirmation and focus at 3 PC and 3 phone sizes.");
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
