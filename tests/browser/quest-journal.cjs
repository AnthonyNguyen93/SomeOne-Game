"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { launchBrowser, gameUrl, outputDir } = require("./environment.cjs");

(async () => {
  const browser = await launchBrowser();
  const out = outputDir("quest-journal");
  fs.mkdirSync(out, { recursive: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 568, height: 320 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(gameUrl);
    await page
      .getByRole("button", { name: "Bỏ qua vào ngõ", exact: true })
      .tap();
    const openJournal = () => page.locator("#btn-quests").tap();
    const close = () =>
      page.evaluate(() => NobodyApp.closeModal({ skipAlerts: true }));
    const meetHung = () =>
      page.evaluate(() =>
        NobodyApp.openNpcDialogue(HanoiNpcs.NAMED_NPCS.chu_hung),
      );
    const journal = page.locator(".quest-journal");

    await openJournal();
    assert.match(await journal.innerText(), /Việc trước mắt/);
    assert.equal(await journal.locator(".journal-list").count(), 0);
    assert.equal(
      await journal
        .getByRole("button", { name: "Xem lại phim mở đầu" })
        .isVisible(),
      false,
    );
    await page.waitForTimeout(300);
    await page.screenshot({ path: out + "/fresh-phone.png" });
    await close();

    await meetHung();
    assert.equal(
      await page.getByText("Chữ Tín Đầu Phố", { exact: false }).count(),
      0,
    );
    await close();
    await page.evaluate(() => {
      const sim = NobodyApp.sim;
      sim.resolveJobShift("scrap", 1, false);
      sim.totalDebtPaid = 1000000;
      sim.reputation = 14;
    });
    assert.equal(
      await page.evaluate(() => NobodyApp.sim.canClaimQuest("chu_hung_trust")),
      false,
    );
    await meetHung();
    assert.equal(
      await page
        .getByRole("button", { name: /Hoàn thành & Nhận thưởng/ })
        .count(),
      0,
    );
    await page.getByRole("button", { name: /Nhận nhiệm vụ này/ }).tap();
    await close();

    await page.evaluate(() => {
      NobodyApp.sim.acceptKeyErrand();
      NobodyApp.sim.campaign.goal = "wave";
    });
    await openJournal();
    assert.match(await journal.innerText(), /Chữ Tín Đầu Phố.*?Đã xong/s);
    assert.match(await journal.innerText(), /Mang chìa khóa.*?trước 10:00/);
    assert.match(await journal.innerText(), /Để dành mua Wave/);
    assert.doesNotMatch(await journal.innerText(), /Việc trước mắt/);
    assert.doesNotMatch(
      await journal.innerText(),
      /Phụ Quán Giờ Cao Điểm|Tay Lái 36 Phố Phường|Nồi lẩu|Vest Đổi Đời|Nhận thưởng ngay/,
    );
    await page.waitForTimeout(300);
    await page.screenshot({ path: out + "/tracked-phone.png" });
    await journal.getByRole("button", { name: /Ghim Chú Hùng/ }).tap();
    assert.equal(
      await page.evaluate(() => NobodyApp.sim.pinnedDest.npcId),
      "chu_hung",
    );
    await page.locator("#map-close").tap();

    await meetHung();
    await page.getByRole("button", { name: /Hoàn thành & Nhận thưởng/ }).tap();
    await close();
    await openJournal();
    assert.doesNotMatch(await journal.innerText(), /Chữ Tín Đầu Phố/);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: journal shows current guidance and accepted work; NPC discoveries and turn-in stay in the world.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
