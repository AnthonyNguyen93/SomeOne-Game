(function (global) {
  "use strict";

  const app = global.NobodyAppClass.prototype;
  const cfg = global.NobodyConfig;
  const fmt = global.NobodyFormatVND;
  const npcs = global.HanoiNpcs.NAMED_NPCS;
  const zones = global.HanoiZones.ZONES;
  const street = global.NobodyStreetLife;
  const homeCost = 1500000;

  const lodging = { zoneId: "alley", spotId: "lodging", label: "Phòng trọ" };
  const shipperHub = {
    zoneId: "market",
    spotId: "shipper_hub",
    label: "Trạm shipper",
  };
  const tailor = {
    zoneId: "market",
    spotId: "clothing_shop",
    label: "Sạp Cô Lan",
  };
  const npcDest = (id) => ({
    zoneId: npcs[id].zoneId,
    npcId: id,
    label: npcs[id].name,
  });

  app._journalPin = function (label, dest) {
    return this._makeBtn(label, "", () => {
      this.sim.setPinnedDest(dest);
      this.sim.saveToStorage();
      this.renderStoryBanner();
      this.openMapModal();
    });
  };

  app.appendHomeSupportAction = function (actions) {
    const sim = this.sim;
    if (
      sim.campaign.homeSupport ||
      (sim.day < 3 && sim.campaign.goal !== "home")
    )
      return;

    actions.appendChild(
      this._makeBtn("Tính chuyện gửi tiền về cho mẹ", "", () => {
        this.openModal("Mẹ tái khám cổ tay", (body) => {
          this.appendStoryCallout(
            body,
            "Tiền tái khám",
            `Gửi ${fmt(homeCost)} cho mẹ. Trong túi còn ${fmt(sim.money)}. Khoản gửi này nằm ngoài tiền nộp ở sổ nợ.`,
          );
          if (sim.money >= homeCost) {
            body.append(
              this._makeBtn(`Gửi mẹ ${fmt(homeCost)}`, "primary", () => {
                if (!sim.sendSupportHome().ok) return;
                this.closeModal();
                this.refreshAll();
              }),
            );
          }
          if (sim.campaign.goal !== "home") {
            body.append(
              this._makeBtn("Để dành tiền tái khám", "", () => {
                sim.campaign.goal = "home";
                sim.saveToStorage();
                this.openQuestsModal();
              }),
            );
          }
        });
      }),
    );
  };

  app._appendTrackedSavings = function (body) {
    const sim = this.sim;
    const wishlist = sim.flags.outfitWishlist;
    const goal = sim.campaign.goal;
    let saving;
    if (goal === "wave" && sim.vehicle !== "owned_bike") {
      saving = {
        title: "Để dành mua Wave",
        cost: cfg.VEHICLE_DEFS.owned_bike.buyCost,
        dest: shipperHub,
      };
    } else if (goal === "home" && !sim.campaign.homeSupport) {
      saving = {
        title: "Để dành tiền tái khám cho mẹ",
        cost: homeCost,
        dest: lodging,
      };
    } else {
      const outfit =
        cfg.OUTFIT_DEFS[wishlist || (goal === "vest" ? "vest_turnaround" : "")];
      if (outfit && !sim.hasOutfit(outfit.id)) {
        saving = {
          title: `Để dành mua ${outfit.name}`,
          cost: outfit.cost,
          dest: tailor,
        };
      }
    }
    if (!saving) return;
    const missing = Math.max(0, saving.cost - sim.money);
    const card = this.appendStoryCallout(
      body,
      saving.title,
      missing
        ? `Còn thiếu ${fmt(missing)}.`
        : "Đã đủ tiền. Ghé lại khi tiện đường.",
    );
    card.append(this._journalPin(`Ghim ${saving.dest.label}`, saving.dest));
  };

  app._appendActiveJournal = function (body) {
    const sim = this.sim;
    const cards = document.createElement("div");
    cards.className = "journal-list";
    if (sim.activeShift) {
      const job = cfg.JOB_DEFS[sim.activeShift.jobId];
      const card = this.appendStoryCallout(cards, job.name, "Ca đã được lưu.");
      card.append(
        this._makeBtn("Tiếp tục ca", "primary", () => this._resumeShift()),
      );
    }
    if (["accepted", "missed"].includes(sim.keyErrand.status)) {
      const late = sim.getKeyErrandDeliveryStatus() === "late";
      const card = this.appendStoryCallout(
        cards,
        "Chìa khóa để quên",
        late
          ? "Đã qua giờ hẹn. Mang chìa khóa tới quán phở trả Chị Hoa."
          : `Mang chìa khóa tới quán phở gặp Chị Hoa ngày ${sim.keyErrand.dueDay}, trước 10:00.`,
      );
      card.append(this._journalPin("Ghim quán phở", npcDest("chi_hoa")));
    }
    const favor = sim.campaign.streetLife?.active;
    const favorDef = street.FAVORS[favor?.template];
    if (favorDef && ["carrying", "delivered"].includes(favor.status)) {
      const dest = npcDest(favorDef.to);
      const line =
        favor.status === "carrying"
          ? `Mang ${favorDef.item} tới gặp ${dest.label} trước 18:00.`
          : `Đã giao xong. Gặp lại ${dest.label} để nói chuyện.`;
      const card = this.appendStoryCallout(cards, "Việc nhờ trong xóm", line);
      card.append(this._journalPin("Ghim người đang chờ", dest));
    }
    for (const q of Object.values(cfg.QUEST_DEFS)) {
      if (sim.quests[q.id] !== "active") continue;
      const dest = npcDest(q.npcId);
      const card = this.appendStoryCallout(
        cards,
        q.title,
        sim.canClaimQuest(q.id)
          ? `Đã xong. Gặp ${dest.label} để báo tin.`
          : q.desc,
      );
      card.append(this._journalPin(`Ghim ${dest.label}`, dest));
    }
    this._appendTrackedSavings(cards);
    if (cards.children.length) {
      const heading = document.createElement("h4");
      heading.textContent = "Đang theo dõi";
      body.append(heading, cards);
    }
  };

  app._appendJournalHistory = function (body) {
    const history = document.createElement("details");
    history.className = "journal-history";
    const summary = document.createElement("summary");
    summary.textContent = "Xem lại";
    history.append(summary);
    const actions = document.createElement("div");
    actions.className = "story-callout-actions";
    actions.append(
      this._makeBtn("Xem lại phim mở đầu", "", () =>
        this.openOpeningStoryModal(),
      ),
    );
    const receipt = this.sim.campaign.receipts[0];
    if (receipt) {
      actions.append(
        this._makeBtn("Phiếu công gần nhất", "", () => {
          this.openModal("Phiếu công đã quyết toán", () => {});
          this._renderMinigameResult(
            cfg.JOB_DEFS[receipt.jobId],
            receipt.outcome,
            receipt.result,
          );
        }),
      );
    }
    history.append(actions);
    body.append(history);
  };

  app.openQuestsModal = function () {
    this.openModal("Nhiệm vụ", (body) => {
      const sim = this.sim;
      const view = document.createElement("section");
      view.className = "quest-journal";
      view.append(this._makeBtn("Cốt truyện & Hướng đi", "", () => this.openStoryGuideModal()));
      const hint = this.getDebtHint();
      const tracked = document.createDocumentFragment();
      this._appendActiveJournal(tracked);
      if (hint || !tracked.childElementCount) {
        const story = global.HanoiStory.getStoryState(sim);
        const dest = hint?.place || {
          zoneId: story.zoneHint,
          label: zones[story.zoneHint]?.name,
        };
        const guide = this.appendStoryCallout(
          view,
          hint?.title || "Việc trước mắt",
          hint?.message || story.objective,
        );
        if (hint?.film) {
          guide.append(
            this._makeBtn("Xem cảnh mới", "primary", () =>
              this.openDebtFilm(hint.film),
            ),
          );
        } else if (dest.zoneId && !sim.activeShift && !sim.isGameOver()) {
          guide.append(
            this._journalPin(
              dest.spotId === "debt_ledger" ? "Ghim sổ nợ" : "Ghim nơi cần đến",
              dest,
            ),
          );
        }
      }

      if (sim.debt > 0) {
        const deadline = sim.getNextDebtDeadline();
        const progress = document.createElement("p");
        progress.className = "journal-debt";
        const remaining = Math.min(sim.debt, deadline.remainingMin);
        progress.textContent = `Nợ còn ${fmt(sim.debt)} · Hẹn ngày ${deadline.dueDay}${remaining ? " · Cần nộp " + fmt(remaining) : " · Đã nộp đủ kỳ này"}`;
        view.append(progress);
      }
      view.append(tracked);
      this._appendJournalHistory(view);
      body.append(view);
    });
    this.elModal.querySelector(".modal-card").scrollTop = 0;
  };
})(window);
