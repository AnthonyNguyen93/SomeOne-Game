(function (global) {
  "use strict";
  const CFG = global.NobodyConfig,
    fmt = global.NobodyFormatVND;
  const p = global.NobodyAppClass.prototype;
  const text = (body, value, cls = "modal-note") => {
    const n = document.createElement("p");
    n.className = cls;
    n.textContent = value;
    body.appendChild(n);
    return n;
  };
  p._withDebtWarning = function (hours, action) {
    const warning = this.sim.getDebtRolloverWarning(hours);
    if (!warning) {
      action();
      return;
    }
    let confirmed = false;
    this.openModal("⚠️ Sang ngày sẽ chốt nợ", (body) => {
      text(body, warning.text);
      body.append(
        this._makeBtn("Mở sổ nợ", "primary", () =>
          this.openSpotInteraction(
            global.HanoiZones.ZONES.alley.spots.find(
              (s) => s.id === "debt_ledger",
            ),
          ),
        ),
        this._makeBtn(
          hours === null ? "Vẫn ngủ" : "Vẫn làm và sang ngày",
          "danger",
          () => {
            if (confirmed) return;
            confirmed = true;
            action();
          },
        ),
      );
    });
  };
  p._sleepWithDebtWarning = function () {
    this._withDebtWarning(null, () => {
      this.openSleepTransition();
    });
  };
  p._appendCampaignNpc = function (body, npc) {
    const s = this.sim,
      b = s.campaign.broth;
    if (s.activeShift) {
      text(
        body,
        "Bạn còn ca đã nhận; quay lại để hoàn thành hoặc quyết toán phần đã làm.",
      );
      body.appendChild(
        this._makeBtn("Tiếp tục ca đã nhận", "primary", () =>
          this._resumeShift(),
        ),
      );
      return;
    }
    if (npc.id === "chi_hoa") {
      if (
        s.canDoJob("shipper").ok &&
        b.status === "none" &&
        s.day < 30 &&
        s.hour <= 18
      ) {
        text(
          body,
          "Chị Hoa cần nồi nước dùng để mở hàng; Cô Lan chờ lấy nồi rỗng. Ca 5h, hai điểm trên lưới, hạn tuyến 18s/32s; giao muộn chỉ 55% công đơn, chưa giao không công, không đền nếu không hỏng hàng. Nhận chuyến này sẽ bỏ lỡ 5h có thể dành cho ca quen và lời hẹn chìa khóa.",
        );
        body.append(
          this._makeBtn("Xem chuyến nước dùng của Chị Hoa", "primary", () =>
            this._openSpecialBrief("broth"),
          ),
          this._makeBtn("Từ chối chuyến, giữ lịch ca quen", "", () => {
            s.declineBroth();
            this.closeModal();
            this.refreshAll();
          }),
        );
      }
      if (b.repair === "available" && s.day > b.completedDay) {
        text(
          body,
          "Lỡ chuyến hôm trước: có thể quay lại rửa nồi trước hoặc đúng 10:00, mất 1h và 5 thể lực, không tiền công; +2 Uy tín để hàn gắn.",
        );
        if (s.hour <= 10)
          body.appendChild(
            this._makeBtn("Rửa nồi giúp chị (1h, 0đ)", "", () => {
              s.repairHoaRelationship();
              this.closeModal();
              this.refreshAll();
            }),
          );
      }
      if (
        s.day === 15 &&
        s.hour >= 18 &&
        s.hour <= 20 &&
        s.campaign.hotpot === "none"
      )
        body.appendChild(
          this._makeBtn("Nồi lẩu tối ngày 15 — chọn tối nay", "primary", () =>
            this._openHotpot(),
          ),
        );
      if (s.canStartFinale())
        body.appendChild(
          this._makeBtn("Giúp Chị Hoa mở quán mới — xem việc", "primary", () =>
            this._openSpecialBrief("finale"),
          ),
        );
    }
    if (
      npc.id === "anh_tuan" &&
      s.vehicle === "owned_bike" &&
      s.canDoJob("shipper").ok &&
      s.campaign.privateDay !== s.day
    ) {
      text(
        body,
        "Wave chính chủ: nhận thêm một đơn riêng mỗi ngày, +50.000đ khi quyết toán, cùng 5h và luật giao hàng. Xe thuê không nhận được.",
      );
      body.appendChild(
        this._makeBtn("Nhận chuyến riêng bằng Wave chính chủ", "primary", () =>
          this._launchJobMinigame(
            global.NobodyCampaignJobs,
            "shipper",
            CFG.JOB_DEFS.shipper,
            "private",
          ),
        ),
      );
    }
  };
  p._openSpecialBrief = function (mode) {
    const s = this.sim;
    this.openModal(
      mode === "finale"
        ? "Tuần cuối — Quán mới của Chị Hoa"
        : "Chuyến hẹn — Nồi nước dùng",
      (body) => {
        text(
          body,
          mode === "finale"
            ? `Giao bếp cho quán mới rồi trả dụng cụ Anh Tuấn; nhận hôm nay và làm trước khi hết Ngày ${Math.min(30, s.day + 1)}. Ca 5h. Kết quả đổi lời Chị Hoa và kỷ niệm cuối chiến dịch.`
            : "Hai điểm: nồi nước dùng tới quán Chị Hoa (1,4), nồi rỗng cho Cô Lan ở Chợ (0,1). Bạn chọn thứ tự giao; Chị Hoa hẹn trước 18 giây tuyến, Cô Lan 32 giây.",
        );
        text(
          body,
          `Công nền ${fmt(CFG.JOB_DEFS.shipper.basePay)} × tay nghề × hiệu suất. Đúng hẹn: đủ công đơn; muộn: 55%; chưa giao: 0. Không đền xe/hàng khi chỉ chậm. Thời gian 5h: ${global.NobodyFormatClock(s.hour)} → ${s.previewActionOutcome({ hours: 5 }).endHourLabel}. Giờ hẹn trong ca: Chị Hoa ${global.NobodyFormatClock(s.hour + 2)}, Cô Lan ${global.NobodyFormatClock(s.hour + 4)} (mốc 18s/32s trên tuyến). Đường tắt: mỗi ô vàng mất 4 giây; đường vòng thêm bước. Đồng hồ chỉ chạy sau khi chọn tuyến. Lịch sẽ bỏ lỡ: ${s.keyErrand.status === "accepted" ? "hẹn chìa khóa trước 10:00; " : ""}ca quen cùng 5h${s.day === 15 ? " và nồi lẩu nếu qua giờ 20:00" : ""}.`,
        );
        body.appendChild(
          this._makeBtn("Nhận chuyến — xem bản đồ tuyến", "primary", () =>
            this._launchJobMinigame(
              global.NobodyCampaignJobs,
              "shipper",
              CFG.JOB_DEFS.shipper,
              mode,
            ),
          ),
        );
        body.appendChild(
          this._makeBtn("Để sau, chưa bắt đầu đồng hồ", "", () =>
            this.closeModal(),
          ),
        );
      },
    );
  };
  p._openHotpot = function () {
    const s = this.sim,
      b = s.campaign.broth;
    const memory =
      b.status === "ontime"
        ? "Chị Hoa: Nhờ nồi nước dùng em giao kịp mà hôm ấy quán mở đúng giờ."
        : b.repair === "done"
          ? "Chị Hoa: Chị nhớ sáng em quay lại rửa nồi, mình bỏ qua chuyện trễ nhé."
          : b.status === "declined"
            ? "Chị Hoa: Hôm ấy em bận ca quen, chị đã nhờ người khác. Tối nay ghé ăn cùng nhé."
            : ["late", "partial"].includes(b.status)
              ? "Chị Hoa: Chuyến trước chưa trọn, nhưng chị vẫn mời em một bát nóng."
              : "Chị Hoa: Chưa chạy cùng chị chuyến nào cũng là hàng xóm. Ghé ngồi cùng mọi người nhé.";
    this.openModal("Nồi lẩu xóm trọ — Tối ngày 15", (body) => {
      text(body, memory);
      text(
        body,
        "Ở lại: 3h, không tiền công, +18 Tinh thần, +45 Độ no, +2 Giao tiếp. Đi làm: ca trông xe 4h với công và rủi ro thật; bỏ bữa lẩu. Chọn một lần, hôm sau có người nhớ.",
      );
      body.appendChild(
        this._makeBtn("Ở lại ăn lẩu (3h, không tiền công)", "primary", () => {
          s.chooseHotpot("stay");
          this.closeModal();
          this.refreshAll();
        }),
      );
      const gate = s.checkVitalGate("job", "parking");
      if (gate.ok)
        body.appendChild(
          this._makeBtn(
            "Đi ca trông xe tối (4h, công theo kết quả)",
            "",
            () => {
              this._withDebtWarning(4, () => {
                if (!s.chooseHotpot("work").ok) return;
                this._launchJobMinigame(
                  global.NobodyTier1Minigames,
                  "parking",
                  CFG.JOB_DEFS.parking,
                );
              });
            },
          ),
        );
      else text(body, `Ca tối chưa nhận được: ${gate.message}`);
    });
  };
  p._resumeShift = function () {
    const shift = this.sim.activeShift;
    if (!shift) return;
    const runner =
      shift.jobId === "shipper" || shift.mode === "diagnostic"
        ? global.NobodyCampaignJobs
        : global.NobodyTier1Minigames.isTier1Job(shift.jobId)
          ? global.NobodyTier1Minigames
          : global.NobodyTier23Minigames;
    this.openModal("Tiếp tục ca đã nhận", () => {});
    this._launchJobMinigame(
      runner,
      shift.jobId,
      CFG.JOB_DEFS[shift.jobId],
      shift.mode,
      true,
    );
  };
  p._appendEndingReflection = function (body) {
    const r = this.sim.getEndingReflection();
    text(body, r.line, "story-intro-body");
    for (const m of r.memories) text(body, "• " + m);
    const failure = this.sim.campaign.lastDebtFailure;
    if (failure && this.sim.flags.ending === "DEBT_CRUSHED")
      text(
        body,
        `Kỳ chốt: chưa nộp ${fmt(failure.missing)}, lần trễ ${failure.strike}/2. Tiền mặt không tự thanh toán. Mở sổ nợ và nộp kỳ trước khi ngủ có thể tránh kết cục này.`,
      );
    if (this.sim.flags.ending === "TIME_UP_DEBT")
      text(
        body,
        `Còn thiếu ${fmt(this.sim.debt)}. Trả tại sổ nợ trước khi ngủ ngày 30 để tránh kết cục này.`,
      );
    text(body, r.alternative);
  };
})(window);
