"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { chromium } = require("playwright");
const h = require("./campaign.cjs"),
  w = require("./workshop-v2.cjs");
const url =
  process.env.GAME_BUNDLE_URL || "http://127.0.0.1:4177/VoDanh-BanTranh-Dong.html";
const out = process.env.GAME_TEST_OUTPUT || "/workspace/playtest/workshop-qa";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  h.init(b);
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } }),
    errors = [],
    external = [];
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      r.url() !== url &&
      !r.url().endsWith("/favicon.ico")
    )
      external.push(r.url());
  });
  try {
    await p.goto(url, { waitUntil: "networkidle" });
    await p.waitForFunction(
      () => window.NobodyApp?.world.walkFrames.length === 12,
    );
    await p
      .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
      .click();
    await w.begin(p, "scrap");
    assert.equal(
      await p.locator(".work-scene").getAttribute("data-edition"),
      "workshop-2",
    );
    await p.evaluate(async () => {
      await Promise.all(
        [...document.querySelectorAll(".work-scene-art,.work-prop")].map(
          (e) =>
            new Promise((resolve, reject) => {
              const img = new Image();
              img.onload = resolve;
              img.onerror = reject;
              img.src = getComputedStyle(e).backgroundImage.slice(5, -2);
            }),
        ),
      );
    });
    await p.screenshot({ path: `${out}/bundle-scrap.png`, fullPage: true });
    await w.playScrap(p);
    const receipt = await p.evaluate(() => NobodyApp.sim.campaign.receipts[0]);
    assert.equal(receipt.outcome.work.edition, 2);
    assert.equal(receipt.outcome.work.completed, 9);
    assert.equal(receipt.result.fine, 0);
    const money = await p.evaluate(() => NobodyApp.sim.money);
    await h.button(p, /Xác nhận/);
    await h.dismiss(p);
    await p.locator("#btn-save").click();
    await p.reload({ waitUntil: "networkidle" });
    assert.equal(await p.evaluate(() => NobodyApp.sim.money), money);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    fs.writeFileSync(
      `${out}/bundle.json`,
      JSON.stringify(
        {
          result: "PASS",
          edition: "workshop-2",
          newGameShift: "scrap 9/9",
          embeddedImageLoad: true,
          saveReload: true,
          externalRequests: external,
          errors,
          transport: "HTTP: Cloud browser denies file URLs",
        },
        null,
        2,
      ),
    );
    console.log(
      "PASS: packaged game plays new illustrated shift and preserves payout after reload, zero external requests",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
