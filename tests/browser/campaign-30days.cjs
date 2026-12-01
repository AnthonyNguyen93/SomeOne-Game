"use strict";
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { launchBrowser, outputDir } = require("./environment.cjs");

const h = require("./campaign.cjs");
const out = outputDir("campaign");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await launchBrowser();
  h.init(b);
  try {
    if (!process.env.GAME_ONLY_MISSED) {
      const p = await h.pageFor();
      await h.dismiss(p);
      const days = [];
      async function eat() {
        await h.streetSpot(p, "street", "rice_shop");
        await h.button(p, /Ăn cơm/);
        await h.dismiss(p);
      }
      async function rest() {
        await h.streetSpot(p, "alley", "lodging");
        await h.button(p, /Chợp mắt/);
        await h.dismiss(p);
      }
      for (let d = 1; d <= 30; d++) {
        assert.equal(await p.evaluate(() => NobodyApp.sim.day), d);
        for (let i = 0; i < 2; i++) {
          if (await p.evaluate(() => NobodyApp.sim.hunger < 60)) await eat();
          if (
            await p.evaluate(
              () => NobodyApp.sim.stamina < 25 || NobodyApp.sim.mood < 25,
            )
          )
            await rest();
          await h.streetSpot(p, "parking_office", "parking_job");
          if (
            await p
              .locator("#modal-body")
              .getByRole("button", { name: /Ca quen rút gọn/ })
              .isVisible()
          ) {
            await h.button(p, /Ca quen rút gọn/);
            await h.finishShiftIntro(p);
            await h.button(p, /Xác nhận/);
            await h.dismiss(p);
          } else await h.parking(p, ["direct", "direct", "direct"]);
        }
        if (await p.evaluate(() => NobodyApp.sim.hunger < 50)) await eat();
        const pay = await p.evaluate(() =>
          Math.min(
            NobodyApp.sim.debt,
            Math.max(0, NobodyApp.sim.money - 220000),
          ),
        );
        if (pay > 0) {
          await h.streetSpot(p, "alley", "debt_ledger");
          await p.locator("#debt-custom-input").fill(String(pay));
          await h.button(p, /Trả số tiền này/);
          await h.dismiss(p);
        }
        await h.streetSpot(p, "alley", "lodging");
        await h.button(p, /Ngủ qua đêm/);
        await h.finishNight(p);
        const s = await p.evaluate(() => ({
          day: NobodyApp.sim.day,
          cash: NobodyApp.sim.money,
          debt: NobodyApp.sim.debt,
          strikes: NobodyApp.sim.flags.overdueStrikes,
          ending: NobodyApp.sim.flags.ending,
        }));
        days.push({ playedDay: d, ...s });
        console.log(JSON.stringify(days.at(-1)));
        if (s.ending) {
          assert.equal(d, 30);
          break;
        }
        await h.dismiss(p);
      }
      const ending = await p.evaluate(() => NobodyApp.sim.flags.ending);
      assert.ok(
        ["DEBT_FREE_SURVIVOR", "TURNAROUND_KING", "PROUD_CRAFTSMAN"].includes(
          ending,
        ),
        ending,
      );
      await p.screenshot({
        path: `${out}/continuous-day30.png`,
        fullPage: true,
      });
      fs.writeFileSync(
        `${out}/continuous-30days.json`,
        JSON.stringify(
          {
            kind: "Day1 through Day30 uninterrupted UI; real canvas/menu entry, travel/food/rent charged, 60 parking shifts; compact after 3 clean shifts",
            days,
          },
          null,
          2,
        ),
      );
      await p.close();
    }
    // Separate continuous Day 1 -> 14 branch: work, eat, keep cash, deliberately never pay debt.
    const f = await h.pageFor();
    await h.dismiss(f);
    for (let d = 1; d <= 14; d++) {
      if (await f.evaluate(() => NobodyApp.sim.hunger < 60)) {
        await h.streetSpot(f, "street", "rice_shop");
        await h.button(f, /Ăn cơm/);
        await h.dismiss(f);
      }
      if (await f.evaluate(() => NobodyApp.sim.mood < 35)) {
        await h.streetSpot(f, "alley", "lodging");
        await h.button(f, /Chợp mắt/);
        await h.dismiss(f);
      }
      await h.streetSpot(f, "parking_office", "parking_job");
      // Recheck at the workplace: the trip and a recovery nap also consume food.
      // This branch must miss debt payments, not deliberately work into injury.
      const risk = await f.evaluate(() =>
        NobodyApp.sim.getShiftConditions("parking"),
      );
      if (risk.restDays) {
        console.log(
          JSON.stringify({ recoveryBeforeShiftDay: d, conditions: risk }),
        );
        await h.streetSpot(f, "street", "rice_shop");
        await h.button(f, /Ăn cơm/);
        await h.dismiss(f);
        await h.streetSpot(f, "alley", "lodging");
        await h.button(f, /Chợp mắt/);
        await h.dismiss(f);
        await h.streetSpot(f, "parking_office", "parking_job");
        assert.equal(
          await f.evaluate(
            () => NobodyApp.sim.getShiftConditions("parking").restDays,
          ),
          0,
        );
      }
      if (
        await f
          .locator("#modal-body")
          .getByRole("button", { name: /Ca quen rút gọn/ })
          .isVisible()
      ) {
        await h.button(f, /Ca quen rút gọn/);
        await h.finishShiftIntro(f);
        await h.button(f, /Xác nhận/);
        await h.dismiss(f);
      } else await h.parking(f, ["direct", "direct", "direct"]);
      await h.streetSpot(f, "alley", "lodging");
      await h.button(f, /Ngủ qua đêm/);
      if ([7, 14].includes(d)) await h.button(f, /Vẫn ngủ/);
      await h.finishNight(f);
      console.log(
        JSON.stringify({
          missedBranchDay: d,
          ...(await f.evaluate(() => ({
            day: NobodyApp.sim.day,
            cash: NobodyApp.sim.money,
            strikes: NobodyApp.sim.flags.overdueStrikes,
            ending: NobodyApp.sim.flags.ending,
          }))),
        }),
      );
      if (d < 14) await h.dismiss(f);
    }
    assert.equal(
      await f.evaluate(() => NobodyApp.sim.flags.ending),
      "DEBT_CRUSHED",
    );
    await f.screenshot({
      path: `${out}/two-missed-deadlines.png`,
      fullPage: true,
    });
    fs.writeFileSync(
      `${out}/missed-deadlines.json`,
      JSON.stringify(
        await f.evaluate(() => ({
          day: NobodyApp.sim.day,
          ending: NobodyApp.sim.flags.ending,
          failure: NobodyApp.sim.campaign.lastDebtFailure,
        })),
        null,
        2,
      ),
    );
    assert.deepEqual(h.errors, []);
    console.log("PASS: requested continuous UI routes");
  } catch (error) {
    for (const context of b.contexts())
      for (const page of context.pages()) {
        await page
          .screenshot({ path: `${out}/continuous-failure.png`, fullPage: true })
          .catch(() => {});
        const diagnostic = await page
          .evaluate(() => ({
            day: NobodyApp.sim.day,
            hour: NobodyApp.sim.hour,
            hunger: NobodyApp.sim.hunger,
            stamina: NobodyApp.sim.stamina,
            conditions: NobodyApp.sim.getShiftConditions("parking"),
            modal: document.querySelector("#modal-body")?.innerText,
          }))
          .catch(() => null);
        fs.writeFileSync(
          `${out}/continuous-failure.json`,
          JSON.stringify(diagnostic, null, 2),
        );
      }
    throw error;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
