(function (global) {
  "use strict";
  const app = global.NobodyAppClass.prototype;
  const fmt = global.NobodyFormatVND;
  const picture = (world, zone, hour) =>
    global.HanoiTimeScenes.imageElement(world, zone, hour, "sleep-picture");

  app.openSleepTransition = function () {
    if (this._sleepTransition || this.sim.activeShift || this.sim.isGameOver())
      return;
    const stay = this.sim.getNightStay(),
      oldDay = this.sim.day;
    let nightZone = stay.tier.id === 0 ? "park" : "alley";
    const state = { committed: false, frame: 0 };
    this._sleepTransition = state;
    this.openModal("Một chỗ nghỉ cuối ngày", (body) => {
      this.elModal
        .querySelector(".modal-card")
        .classList.add("sleep-modal-card");
      const scene = document.createElement("section");
      scene.className = "sleep-scene";
      scene.dataset.phase = "home";
      const art = document.createElement("div");
      art.className = "sleep-art";
      const home = picture(
        this.world,
        stay.tier.id === 0 ? "park" : "alley",
        20,
      );
      const room = new Image();
      room.className = "sleep-picture sleep-room";
      room.src = "assets/lodging/sleep.webp";
      room.alt =
        "Minh ngủ trên chiếc giường nhỏ, ngoài cửa sổ là ngõ trọ Hà Nội";
      art.replaceChildren(home);
      const copy = document.createElement("div");
      copy.className = "sleep-copy";
      const tag = document.createElement("p");
      tag.className = "sleep-tag";
      tag.textContent = `NGÀY ${oldDay} · MỘT KHOẢNG LẶNG`;
      const heading = document.createElement("h3");
      heading.textContent =
        stay.tier.id === 0 ? "Một đêm bên hồ" : "Về dưới mái ngói quen";
      const line = document.createElement("p");
      line.className = "sleep-line";
      line.setAttribute("role", "status");
      line.textContent =
        stay.tier.id === 0
          ? "Đêm nay Minh tìm một ghế đá. Giấc ngủ ngoài trời sẽ làm giảm sức khỏe và tinh thần."
          : "Khép cửa lại. Chuyện ngoài phố để sáng mai tính tiếp.";
      const fees = document.createElement("p");
      fees.className = "sleep-fees";
      fees.textContent = `${stay.tier.name} · Trọ ${fmt(stay.tier.rentPerNight)}${stay.bikeRent ? ` + xe ${fmt(stay.bikeRent)}` : ""} · Còn ${fmt(this.sim.money - stay.total)} sau phí.`;
      if (stay.fallback)
        fees.textContent +=
          " Không đủ tiền trọ sau phí xe, Minh phải ngủ ngoài trời.";
      if (this.sim.hunger < 20)
        fees.textContent +=
          " Đang đói: chỉ hồi 65% thể lực. Có thể quay lại ăn trước.";
      if (this.sim.pendingLottery.length && !this.sim.lotteryDrawnToday)
        fees.textContent += " Ước tính trước khi dò vé số cuối ngày.";
      const controls = document.createElement("div");
      controls.className = "sleep-controls";
      const finish = () => {
        this.closeModal({ skipAlerts: true });
        this.refreshAll();
      };
      const wake = () => {
        if (scene.dataset.phase === "dawn") return;
        cancelAnimationFrame(state.frame);
        art.replaceChildren(picture(this.world, nightZone, 6));
        tag.textContent = `NGÀY ${this.sim.day} · PHỐ THỨC GIẤC`;
        scene.dataset.phase = "dawn";
        heading.textContent = this.sim.isGameOver()
          ? "Một chặng đường khép lại"
          : `Sáng ngày ${this.sim.day}`;
        line.textContent = this.sim.isGameOver()
          ? "Có những điều Minh cần đối diện khi đêm qua đi."
          : `${this.sim.getWeatherLabel()} · 06:00. Một ngày mới đang chờ ngoài ngõ.`;
        controls.replaceChildren(
          this._makeBtn(
            this.sim.isGameOver() ? "Xem kết cục" : "Bước ra ngày mới",
            "primary",
            finish,
          ),
        );
        if (this.sim.flags.morningSummaryPending) {
          fees.textContent = this.sim.getMorningSummaryText();
          this.sim.flags.morningSummaryPending = false;
        }
        const hook = this.sim.flags.morningBanner;
        if (hook) {
          const reminder = document.createElement("p");
          reminder.className = "sleep-morning-hook";
          reminder.textContent = hook;
          controls.before(reminder);
          this.sim.flags.morningBanner = null;
        }
        this.sim.saveToStorage();
        if (
          this.sim.keyErrand?.status === "accepted" &&
          this.sim.day === this.sim.keyErrand.dueDay
        ) {
          controls.prepend(
            this._makeBtn("Ghim Quán Phở Chị Hoa", "", () => {
              this.sim.setPinnedDest({
                zoneId: "food_street",
                spotId: "chi_hoa",
                label: "Quán Phở Chị Hoa (trước 10:00)",
              });
              this.sim.saveToStorage();
              this.renderStoryBanner();
            }),
          );
        }
        controls.lastElementChild.focus({ preventScroll: true });
      };
      const sleep = this._makeBtn(
        stay.tier.id === 0 ? "Nghỉ qua đêm" : "Tắt đèn, đi ngủ",
        "primary",
        () => {
          if (state.committed) return;
          state.committed = true;
          // Commit and save exactly once before animation: closing/reloading cannot charge again.
          const result = this.sim.sleep(false);
          if (!result.ok) {
            finish();
            return;
          }
          this.sim.saveToStorage();
          this.renderHUD();
          this.renderStoryBanner();
          this.renderLogs();
          const actual = this.sim.logs.find((entry) =>
            entry.text.startsWith("Phí qua đêm:"),
          );
          if (actual) fees.textContent = actual.text;
          const outdoors = result.nightStay.tier.id === 0;
          nightZone = outdoors ? "park" : "alley";
          art.replaceChildren(
            outdoors ? picture(this.world, nightZone, 20) : room,
          );
          scene.dataset.phase = outdoors ? "outdoors" : "sleep";
          heading.textContent = "Phố lặng dần…";
          line.textContent = outdoors
            ? "Minh kéo áo, nằm co bên hồ. Tiếng phố xa dần."
            : "Tiếng quạt đều đều. Minh buông những lo toan, chậm rãi chìm vào giấc ngủ.";
          this.sound?.setActivity("sleep");
          controls.replaceChildren(this._makeBtn("Đón sáng ngay", "", wake));
          controls.firstElementChild.focus({ preventScroll: true });
          const start =
            global.NobodyMobileOrientation?.now() ?? performance.now();
          const tick = () => {
            if (!this._sleepTransition || scene.dataset.phase === "dawn")
              return;
            const now =
              global.NobodyMobileOrientation?.now() ?? performance.now();
            if (!global.NobodyMobileOrientation?.blocked && now - start >= 4200)
              wake();
            else state.frame = requestAnimationFrame(tick);
          };
          if (global.matchMedia("(prefers-reduced-motion: reduce)").matches)
            wake();
          else state.frame = requestAnimationFrame(tick);
        },
      );
      controls.append(
        sleep,
        this._makeBtn("Chưa ngủ, quay lại", "", () => this.closeModal()),
      );
      copy.append(tag, heading, line, fees, controls);
      scene.append(art, copy);
      body.appendChild(scene);
      this._modalCleanup = () => {
        cancelAnimationFrame(state.frame);
        this._sleepTransition = null;
      };
    });
    this.sound?.setActivity("sleep");
  };
})(window);
