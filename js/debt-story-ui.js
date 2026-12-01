(function (global) {
  "use strict";

  const Arc = global.NobodyDebtArc;
  const app = global.NobodyAppClass.prototype;
  const formats = global.NobodyFormatVND;

  app.appendStoryCallout = function (body, title, message, tone = "story") {
    const box = document.createElement("section");
    box.className = "story-callout";
    box.dataset.tone = tone;
    const heading = document.createElement("strong");
    heading.textContent = title;
    const description = document.createElement("p");
    description.textContent = message;
    box.append(heading, description);
    body.appendChild(box);
    return box;
  };

  app.renderDebtHint = function () {
    const badge = document.getElementById("debt-hint");
    const state = Arc.state(this.sim);
    const deadline = this.sim.getNextDebtDeadline();
    const due =
      this.sim.debt > 0 &&
      deadline.dueDay === this.sim.day &&
      deadline.remainingMin > 0;
    const next = Arc.nextFilm(this.sim);
    const evidence = state.viewed.includes(Arc.COLLECTOR) && !state.verified;
    const offer = Arc.extensionStatus(this.sim).ok;
    const text = this.sim.isGameOver()
      ? ""
      : due
        ? "Hạn nợ hôm nay"
        : next
          ? "Có phim mới"
          : evidence
            ? "Có manh mối"
            : offer
              ? "Có thể giãn hạn"
              : "";
    badge.textContent = text;
    badge.hidden = !text;
    badge.dataset.urgent = String(due);
    this.elStoryObjective?.classList.toggle("story-hint-active", Boolean(text));
    if (!this.elStoryObjective || !text) return;
    if (due)
      this.elStoryObjective.textContent = `Hôm nay chốt kỳ nợ. Nộp ${formats(deadline.remainingMin)} tại Sổ nợ đầu Ngõ Trọ.`;
    else if (next)
      this.elStoryObjective.textContent = `Cảnh mới: ${Arc.FILMS[next].name}. Mở Nhiệm vụ để xem.`;
    else if (evidence)
      this.elStoryObjective.textContent =
        "Đến Sổ nợ đầu Ngõ Trọ để đối chiếu dấu trên biên nhận.";
    else if (offer)
      this.elStoryObjective.textContent =
        "Có thể ký giãn phần còn lại tại Sổ nợ đầu Ngõ Trọ.";
  };

  app.maybeShowDebtFilm = function () {
    if (!this.sim.hasSeenStory("intro_done")) return false;
    const id = Arc.nextFilm(this.sim);
    if (!id || this._debtPrompts.has(id)) return false;
    this.openDebtFilm(id);
    return true;
  };

  app.openDebtFilm = function (id, after) {
    if (!Arc.canWatch(this.sim, id)) return;
    this._debtPrompts.add(id);
    const chapter = Arc.FILMS[id];
    this.openModal(chapter.name, (body) => {
      this.elModal
        .querySelector(".modal-card")
        ?.classList.add("intro-modal-card");
      const film = global.HanoiOpeningFilm.mount(
        body,
        () => {
          if (!Arc.markWatched(this.sim, id)) return;
          this.sim.saveToStorage();
          this.closeModal({ skipAlerts: Boolean(after) });
          this.renderStoryBanner();
          after?.();
        },
        {
          chapter,
          onDismiss: () => this.closeModal(),
          finishLabel: id === Arc.RAIN ? "Vào ca" : "Ghi nhớ manh mối",
        },
      );
      this.openingFilm = film;
      this._modalCleanup = () => {
        film.dispose();
        this.openingFilm = null;
      };
    });
    this.sound?.setActivity("film", id);
    this.elModalBody
      .querySelector(".opening-controls button")
      ?.focus({ preventScroll: true });
  };

  app.appendDebtArc = function (body, ledger = false) {
    const sim = this.sim;
    if (sim.debt <= 0 || sim.isGameOver()) return;
    const arc = Arc.state(sim);
    const available = [Arc.CALL, Arc.COLLECTOR, Arc.OVERDUE, Arc.OFFER].filter(
      (id) => Arc.canWatch(sim, id),
    );
    if (!available.length) return;
    const next = Arc.nextFilm(sim);
    const pendingEvidence = arc.viewed.includes(Arc.COLLECTOR) && !arc.verified;
    const extension = Arc.extensionStatus(sim);
    const guide = arc.extension
      ? "Bà Tâm đã làm chứng cho lịch trả phần còn lại vào ngày 37."
      : pendingEvidence
        ? "Dấu trên biên nhận nằm trong cảnh Người đợi ở đầu ngõ."
        : arc.verified
          ? extension.message
          : next
            ? "Xem hết cảnh để ghi manh mối vào sổ."
            : "Tờ giấy hẹn tiếp theo sẽ đến trước kỳ nợ ngày 7.";
    const block = this.appendStoryCallout(body, "Giấy hẹn của dì Liên", guide);
    const actions = document.createElement("div");
    actions.className = "story-callout-actions";
    for (const id of available) {
      const watched = arc.viewed.includes(id);
      actions.appendChild(
        this._makeBtn(
          (watched ? "Xem lại · " : "") + Arc.FILMS[id].name,
          id === next ? "primary" : "",
          () => this.openDebtFilm(id),
        ),
      );
    }
    if (ledger && pendingEvidence) {
      actions.appendChild(
        this._makeBtn("Đối chiếu dấu trên biên nhận", "primary", () =>
          this.openReceiptPuzzle(),
        ),
      );
    } else if (ledger && extension.ok) {
      actions.appendChild(
        this._makeBtn("Ký hẹn trả vào ngày 37", "primary", () => {
          if (!Arc.acceptExtension(sim)) return;
          sim.saveToStorage();
          this.renderStoryBanner();
          this.openSpotInteraction(
            global.HanoiZones.ZONES.alley.spots.find(
              (spot) => spot.id === "debt_ledger",
            ),
          );
        }),
      );
    } else if (!ledger && (pendingEvidence || extension.ok)) {
      actions.appendChild(
        this._makeBtn("Ghim Sổ nợ đầu ngõ", "primary", () => {
          sim.setPinnedDest({
            zoneId: "alley",
            spotId: "debt_ledger",
            label: "Sổ nợ đầu Ngõ Trọ",
          });
          sim.saveToStorage();
          this.renderStoryBanner();
          this.openMapModal();
        }),
      );
    }
    block.appendChild(actions);
  };

  app.openReceiptPuzzle = function () {
    const arc = Arc.state(this.sim);
    if (!arc.viewed.includes(Arc.COLLECTOR)) return;
    const reopen = () =>
      this.openSpotInteraction(
        global.HanoiZones.ZONES.alley.spots.find(
          (spot) => spot.id === "debt_ledger",
        ),
      );
    this.openModal("Đối chiếu biên nhận", (body) => {
      this.appendStoryCallout(
        body,
        "Lời Bà Tâm",
        "Bà giữ tờ biên nhận nào để đối chiếu với giấy vay của dì Liên?",
      );
      const answers = document.createElement("div");
      answers.className = "modal-actions";
      const feedback = document.createElement("p");
      feedback.className = "receipt-feedback";
      feedback.setAttribute("role", "status");
      for (const [answer, label] of [
        ["red", "Một dấu son đỏ"],
        ["two_blue", "Hai gạch xanh"],
        ["fold", "Góc giấy gấp đôi"],
      ]) {
        answers.appendChild(
          this._makeBtn(label, "", () => {
            if (!Arc.verifyReceipt(this.sim, answer)) {
              feedback.textContent =
                "Dấu này chưa khớp. Nghe lại đoạn Bà Tâm chỉ tờ biên nhận.";
              return;
            }
            this.sim.saveToStorage();
            this.renderStoryBanner();
            answers.replaceChildren(
              this._makeBtn("Về sổ nợ", "primary", reopen),
            );
            feedback.textContent =
              "Đã khớp. Bà Tâm sẽ làm chứng khi Minh xin giãn hạn từ ngày 22.";
          }),
        );
      }
      answers.appendChild(
        this._makeBtn("Xem lại cảnh đầu ngõ", "", () =>
          this.openDebtFilm(Arc.COLLECTOR, () => this.openReceiptPuzzle()),
        ),
      );
      body.append(feedback, answers);
    });
  };

  function rainDetail(jobId) {
    if (jobId === "parking") return "Mỗi lượt trả xe có 10 giây thay vì 12.";
    if (jobId === "shipper") return "Mỗi bước giao hàng tốn thêm 0,35 giây.";
    return "Thời gian thao tác giảm 8 giây.";
  }

  app.appendShiftRisk = function (body, jobId) {
    const conditions = this.sim.getShiftConditions(jobId);
    if (conditions.rain)
      this.appendStoryCallout(
        body,
        "Ca ngoài mưa",
        `Hao thêm 4 thể lực. ${rainDetail(jobId)}`,
        "weather",
      );
    if (conditions.restDays)
      this.appendStoryCallout(
        body,
        "Cảnh báo quá sức",
        `Nếu nhận ca lúc này, Minh sẽ đau ${conditions.injury} và phải nghỉ hết ${conditions.restDays} ngày sau. Ăn hoặc nghỉ trước khi làm.`,
        "danger",
      );
  };

  app.beforeShift = function (jobId, riskAccepted, resume) {
    const conditions = this.sim.getShiftConditions(jobId);
    if (conditions.restDays && !riskAccepted) {
      this.openModal("Sức khỏe trước ca làm", (body) => {
        this.appendShiftRisk(body, jobId);
        const actions = document.createElement("div");
        actions.className = "modal-actions";
        this._appendRecoveryShortcuts(actions, ["eat", "home"]);
        actions.appendChild(
          this._makeBtn("Vẫn nhận ca", "danger", () => resume(true)),
        );
        body.appendChild(actions);
      });
      return false;
    }
    if (conditions.rain && !Arc.state(this.sim).viewed.includes(Arc.RAIN)) {
      this.openDebtFilm(Arc.RAIN, () => resume(riskAccepted));
      return false;
    }
    return true;
  };

  app.appendShiftWeather = function (body, shift) {
    if (!shift.conditions?.rain) return;
    const note = document.createElement("p");
    note.className = "shift-weather-note";
    note.textContent = `Mưa · +4 thể lực tiêu hao · ${rainDetail(shift.jobId)}`;
    body.prepend(note);
  };
})(window);
