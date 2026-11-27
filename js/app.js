(function (global) {
  'use strict';

  const Sim = global.NobodySim;
  const fmt = global.NobodyFormatVND;
  const CFG = global.NobodyConfig;
  const Zones = global.HanoiZones;
  const World = global.HanoiWorld;

  class NobodyApp {
    constructor() {
      this.sim = Sim.loadFromStorage() || new Sim();
      this.world = null;
      this.portraits = [];

      this.elDay = null;
      this.elClock = null;
      this.elZone = null;
      this.elMoney = null;
      this.elDebt = null;
      this.elDeadline = null;
      this.elPortrait = null;
      this.elLogs = null;
      this.elModal = null;
      this.elModalTitle = null;
      this.elModalBody = null;
    }

    init() {
      this.elDay = document.getElementById('hud-day');
      this.elClock = document.getElementById('hud-clock');
      this.elZone = document.getElementById('hud-zone');
      this.elMoney = document.getElementById('hud-money');
      this.elDebt = document.getElementById('hud-debt');
      this.elDeadline = document.getElementById('hud-deadline');
      this.elPortrait = document.getElementById('portrait-canvas');
      this.elLogs = document.getElementById('log-list');
      this.elModal = document.getElementById('action-modal');
      this.elModalTitle = document.getElementById('modal-title');
      this.elModalBody = document.getElementById('modal-body');

      const canvas = document.getElementById('world-canvas');
      this.world = new World({
        canvas,
        getHour: () => this.sim.hour,
        onZoneChange: (z) => {
          this.renderHUD();
          this.sim.addLog(`Đi tới khu vực: ${z.name}.`, 'info');
          this.renderLogs();
        },
        onInteractSpot: (spot) => this.openSpotInteraction(spot)
      });

      this.world.loadAssets((portraits) => {
        this.portraits = portraits;
        this.renderPortrait();
      });
      this.world.start();

      // Quick zone jump buttons
      document.querySelectorAll('[data-zone-jump]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const zid = btn.getAttribute('data-zone-jump');
          this.world.moveToZone(zid, 580);
          btn.blur();
        });
      });

      document.getElementById('btn-save')?.addEventListener('click', () => {
        this.sim.saveToStorage();
        this.sim.addLog('Đã lưu tiến trình vào bộ nhớ trình duyệt.', 'good');
        this.renderLogs();
      });

      document.getElementById('btn-reset')?.addEventListener('click', () => {
        this.sim.reset();
        this.sim.saveToStorage();
        this.world.moveToZone('alley', 360);
        this.closeModal();
        this.refreshAll();
      });

      document.getElementById('modal-close')?.addEventListener('click', () => this.closeModal());
      this.elModal?.addEventListener('click', (e) => {
        if (e.target === this.elModal) this.closeModal();
      });

      this.refreshAll();
    }

    refreshAll() {
      this.renderHUD();
      this.renderPortrait();
      this.renderLogs();
      this.sim.saveToStorage();
      if (this.sim.isGameOver()) {
        this.openEndingModal();
      }
    }

    renderHUD() {
      const z = Zones.getZone(this.world ? this.world.zoneId : 'street');
      const dl = this.sim.getNextDebtDeadline();

      if (this.elDay) this.elDay.textContent = `Ngày ${this.sim.day}/${CFG.MAX_DAYS}`;
      if (this.elClock) this.elClock.textContent = this.sim.getFormattedClock();
      if (this.elZone) this.elZone.textContent = z.name;
      if (this.elMoney) this.elMoney.textContent = fmt(this.sim.money);
      if (this.elDebt) this.elDebt.textContent = fmt(this.sim.debt);
      if (this.elDeadline) {
        this.elDeadline.textContent = dl.isFinal
          ? `Hạn cuối Ngày ${dl.dueDay}: còn ${fmt(dl.remainingMin)}`
          : `Chốt tuần Ngày ${dl.dueDay}: cần thêm ${fmt(dl.remainingMin)}`;
      }

      this._setBar('stamina', this.sim.stamina);
      this._setBar('mood', this.sim.mood);
      this._setBar('hunger', this.sim.hunger);
      this._setBar('health', this.sim.health);

      const sk = this.sim.skills;
      this._setText('skill-physical', sk.physical);
      this._setText('skill-social', sk.social);
      this._setText('skill-craft', sk.craft);
      this._setText('skill-logistics', sk.logistics);

      document.querySelectorAll('[data-zone-jump]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-zone-jump') === z.id);
      });
    }

    _setBar(name, val) {
      const fill = document.getElementById(`bar-${name}`);
      const lbl = document.getElementById(`val-${name}`);
      if (fill) fill.style.width = `${Math.max(0, Math.min(100, val))}%`;
      if (lbl) lbl.textContent = `${val}/100`;
    }

    _setText(id, val) {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    }

    renderPortrait() {
      if (!this.elPortrait || this.portraits.length < 3) return;
      const ctx = this.elPortrait.getContext('2d');
      let idx = 0; // neutral
      if (this.sim.mood < 40 || this.sim.health < 45 || this.sim.hunger < 30) {
        idx = 1; // worried/stressed
      } else if (this.sim.mood >= 72 || this.sim.debt === 0) {
        idx = 2; // determined/hopeful
      }
      ctx.clearRect(0, 0, this.elPortrait.width, this.elPortrait.height);
      ctx.drawImage(this.portraits[idx], 0, 0, this.elPortrait.width, this.elPortrait.height);
    }

    renderLogs() {
      if (!this.elLogs) return;
      this.elLogs.innerHTML = '';
      for (const entry of this.sim.logs.slice(0, 8)) {
        const li = document.createElement('li');
        li.className = `log-item tone-${entry.tone || 'info'}`;
        li.innerHTML = `<span class="log-time">[N${entry.day} ${String(entry.hour).padStart(2, '0')}h]</span> ${entry.text}`;
        this.elLogs.appendChild(li);
      }
    }

    openModal(title, builder) {
      if (!this.elModal || !this.elModalBody) return;
      this.world.paused = true;
      this.elModalTitle.textContent = title;
      this.elModalBody.innerHTML = '';
      builder(this.elModalBody);
      this.elModal.classList.remove('hidden');
    }

    closeModal() {
      if (this.elModal) this.elModal.classList.add('hidden');
      if (this.world) this.world.paused = false;
    }

    openSpotInteraction(spot) {
      if (this.sim.isGameOver()) {
        this.openEndingModal();
        return;
      }

      this.openModal(spot.label, (body) => {
        const p = document.createElement('p');
        p.className = 'modal-desc';
        p.textContent = spot.desc;
        body.appendChild(p);

        const actions = document.createElement('div');
        actions.className = 'modal-actions';

        if (spot.id === 'lodging') {
          const tier = CFG.LODGING_TIERS[this.sim.lodgingTier];
          const info = document.createElement('p');
          info.className = 'modal-note';
          info.textContent = `Chỗ ở hiện tại: ${tier.name} (${fmt(tier.rentPerNight)}/đêm).`;
          body.appendChild(info);

          actions.appendChild(this._makeBtn('🛏️ Ngủ qua đêm (Sang ngày mới)', 'primary', () => {
            this.sim.sleep(false);
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'water_tap') {
          actions.appendChild(this._makeBtn('💧 Rửa mặt lấy tinh thần (+4 Tinh thần, 1h)', '', () => {
            this.sim.applyAction({ hours: 1, moodDelta: 4, logText: 'Tạt gáo nước lạnh rửa mặt ở bể chung, đầu óc tỉnh táo hơn.' });
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'debt_ledger') {
          const dl = this.sim.getNextDebtDeadline();
          const info = document.createElement('p');
          info.className = 'modal-note';
          info.textContent = `Nợ còn lại: ${fmt(this.sim.debt)}. Mốc ngày ${dl.dueDay} cần nộp thêm tối thiểu ${fmt(dl.remainingMin)}.`;
          body.appendChild(info);

          [200000, 500000, 1000000].forEach((amt) => {
            actions.appendChild(this._makeBtn(`💸 Trả nợ ${fmt(amt)}`, amt === 500000 ? 'primary' : '', () => {
              const res = this.sim.payDebt(amt);
              if (!res.ok) {
                this.sim.addLog('Không đủ tiền mặt để trả mức này!', 'warn');
              }
              this.closeModal();
              this.refreshAll();
            }));
          });
        } else if (spot.id === 'tea_stall') {
          actions.appendChild(this._makeBtn('🍵 Làm cốc trà đá (5.000đ • +12 Tinh thần • 1h)', 'primary', () => {
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -5000, moodDelta: 12,
              logText: 'Ngồi ghế nhựa làm cốc trà đá vỉa hè nghe chuyện phố cổ, đỡ căng thẳng hẳn.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Trong túi không còn nổi 5.000đ uống trà đá...', 'warn');
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'rice_shop') {
          actions.appendChild(this._makeBtn('🍚 Ăn cơm bình dân (35.000đ • +45 No, +8 Thể lực • 1h)', 'primary', () => {
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -35000, hungerDelta: 45, staminaDelta: 8, moodDelta: 4,
              logText: 'Ăn suất cơm bụi nóng hổi bên mặt phố cổ, bụng no ấm hẳn.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Không đủ 35.000đ ăn cơm bình dân!', 'warn');
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'pharmacy_market') {
          actions.appendChild(this._makeBtn('💊 Mua thuốc bổ / giảm đau (60.000đ • +20 Sức khỏe • 1h)', 'primary', () => {
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -60000, healthDelta: 20,
              logText: 'Uống liều thuốc bổ ở quầy thuốc đầu chợ, người bớt nhức mỏi.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Không đủ 60.000đ mua thuốc.', 'warn');
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'home_gate') {
          const note = document.createElement('p');
          note.className = 'modal-note';
          note.textContent = 'Cốt truyện NPC chi tiết & sự kiện ngẫu nhiên phố cổ sẽ mở rộng ở Module M5.';
          body.appendChild(note);
        } else {
          // Job spots preview for M2 (full minigames coming in M3!)
          const note = document.createElement('p');
          note.className = 'modal-note';
          note.textContent = 'Minigame tay nghề riêng cho công việc này sẽ ra mắt ở Module M3. Trong M2 bạn có thể nhận ca thử nghiệm để test dòng tiền & thể lực.';
          body.appendChild(note);

          const payMap = {
            mason_job: { label: '🧱 Phụ hồ ca 4h (+340.000đ • -30 Thể lực)', money: 340000, stam: -30, sk: { physical: 2 } },
            flyer_job: { label: '📄 Phát tờ rơi ca 4h (+220.000đ • -18 Thể lực)', money: 220000, stam: -18, sk: { social: 2 } },
            scrap_job: { label: '♻️ Nhặt ve chai ca 4h (+180.000đ • -14 Thể lực)', money: 180000, stam: -14, sk: { craft: 1 } },
            repair_shop: { label: '🔧 Phụ sửa xe ca 4h (+300.000đ • -22 Thể lực)', money: 300000, stam: -22, sk: { craft: 3 } },
            shipper_hub: { label: '🛵 Chạy giao hàng ca 4h (+320.000đ • -24 Thể lực)', money: 320000, stam: -24, sk: { logistics: 2 } }
          };
          const cfg = payMap[spot.id];
          if (cfg) {
            actions.appendChild(this._makeBtn(cfg.label, 'primary', () => {
              this.sim.applyAction({
                hours: 4,
                moneyDelta: cfg.money,
                staminaDelta: cfg.stam,
                moodDelta: -4,
                hungerDelta: -8,
                skillDelta: cfg.sk,
                logText: `Hoàn thành ca ${spot.label}, kiếm được ${fmt(cfg.money)}.`,
                tone: 'good'
              });
              this.closeModal();
              this.refreshAll();
            }));
          }
        }

        body.appendChild(actions);
      });
    }

    openEndingModal() {
      const titles = {
        TURNAROUND_KING: 'ĐỔI ĐỜI GIỮA LÒNG HÀ NỘI!',
        DEBT_FREE_SURVIVOR: 'TRẢ SẠCH NỢ — TRỤ LẠI THÀNH CÔNG',
        DEBT_CRUSHED: 'VỠ NỢ — BỊ CHỦ NỢ SIẾT',
        HEALTH_COLLAPSE: 'KIỆT SỨC NHẬP VIỆN',
        MOOD_BURNOUT: 'SUY SỤP TINH THẦN',
        TIME_UP_DEBT: 'HẾT HẠN 30 NGÀY'
      };
      const endKey = this.sim.flags.ending;
      this.openModal(titles[endKey] || 'KẾT THÚC', (body) => {
        const p = document.createElement('p');
        p.className = 'modal-desc';
        p.textContent = `Tổng kết Ngày ${this.sim.day}: Tiền mặt ${fmt(this.sim.money)} | Nợ còn lại ${fmt(this.sim.debt)}.`;
        body.appendChild(p);
        body.appendChild(this._makeBtn('↻ Chơi Lại Từ Ngày 1', 'primary', () => {
          document.getElementById('btn-reset')?.click();
        }));
      });
    }

    _makeBtn(label, variant, onClick) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `btn ${variant}`;
      b.textContent = label;
      b.addEventListener('click', onClick);
      return b;
    }
  }

  global.NobodyAppClass = NobodyApp;

  if (typeof document !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
      const app = new NobodyApp();
      global.NobodyApp = app;
      app.init();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
