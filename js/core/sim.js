(function (global) {
  'use strict';

  const CFG = global.NobodyConfig;

  function clamp(val, min = 0, max = 100) {
    return Math.max(min, Math.min(max, Math.round(val)));
  }

  function formatVND(amount) {
    const abs = Math.abs(Math.round(amount));
    const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (amount < 0 ? '-' : '') + formatted + 'đ';
  }

  class NobodySim {
    constructor(initialState = null) {
      if (initialState) {
        this.loadState(initialState);
      } else {
        this.reset();
      }
    }

    reset() {
      this.day = 1;
      this.hour = CFG.START_HOUR;
      this.money = CFG.START_MONEY;
      this.debt = CFG.START_DEBT;
      this.weeklyPaid = 0;
      this.totalDebtPaid = 0;

      this.stamina = 90;
      this.mood = 65;
      this.hunger = 80;
      this.health = 85;
      this.reputation = 10;
      this.lodgingTier = 1;

      this.skills = {
        physical: 5,
        social: 5,
        craft: 5,
        logistics: 5
      };

      this.certificates = {
        delivery: false,
        repair: false,
        business: false
      };

      this.flags = {
        overdueStrikes: 0,
        faintedCount: 0,
        ending: null // null | 'DEBT_FREE_SURVIVOR' | 'TURNAROUND_KING' | 'HEALTH_COLLAPSE' | 'MOOD_BURNOUT' | 'DEBT_CRUSHED' | 'TIME_UP_DEBT'
      };

      this.logs = [
        {
          day: 1,
          hour: 6,
          tone: 'info',
          text: 'Đặt chân tới bến xe Hà Nội với 350.000đ trong túi và món nợ 15.000.000đ cần trả trong 30 ngày.'
        }
      ];
    }

    isGameOver() {
      return this.flags.ending !== null;
    }

    isVictory() {
      return this.flags.ending === 'DEBT_FREE_SURVIVOR' || this.flags.ending === 'TURNAROUND_KING';
    }

    addLog(text, tone = 'info') {
      this.logs.unshift({ day: this.day, hour: this.hour, tone, text });
      if (this.logs.length > 60) {
        this.logs.length = 60;
      }
    }

    getTimeSlotLabel() {
      if (this.hour < 11) return 'Sáng';
      if (this.hour < 14) return 'Trưa';
      if (this.hour < 18) return 'Chiều';
      if (this.hour < 22) return 'Tối';
      return 'Đêm khuya';
    }

    getFormattedClock() {
      return `${String(this.hour).padStart(2, '0')}:00 (${this.getTimeSlotLabel()})`;
    }

    getNextDebtDeadline() {
      for (const d of CFG.WEEKLY_CHECK_DAYS) {
        if (this.day <= d) {
          return {
            dueDay: d,
            remainingMin: Math.max(0, CFG.WEEKLY_MIN_PAYMENT - this.weeklyPaid),
            isFinal: false
          };
        }
      }
      return {
        dueDay: CFG.MAX_DAYS,
        remainingMin: Math.max(0, this.debt),
        isFinal: true
      };
    }

    canAfford(cost) {
      return this.money >= cost;
    }

    _checkVitalCollapse() {
      if (this.isGameOver()) return;
      if (this.health <= 0) {
        this.health = 0;
        this.flags.ending = 'HEALTH_COLLAPSE';
        this.addLog('Kiệt sức hoàn toàn, Minh phải nhập viện cấp cứu và không thể tiếp tục mưu sinh.', 'danger');
      } else if (this.mood <= 0) {
        this.mood = 0;
        this.flags.ending = 'MOOD_BURNOUT';
        this.addLog('Áp lực nợ nần và cô đơn kéo dài khiến Minh suy sụp tinh thần trầm trọng.', 'danger');
      }
    }

    advanceTime(hours) {
      if (this.isGameOver() || hours <= 0) return { slept: false };

      this.hour += hours;
      const hungerDrain = hours * CFG.HUNGER_DRAIN_PER_HOUR;
      this.hunger = clamp(this.hunger - hungerDrain);

      if (this.hunger <= 15) {
        this.health = clamp(this.health - Math.ceil(hours * 1.5));
        this.mood = clamp(this.mood - Math.ceil(hours * 1.5));
      }

      this._checkVitalCollapse();
      if (this.isGameOver()) return { slept: false };

      if (this.hour >= CFG.END_HOUR) {
        this.sleep(true);
        return { slept: true };
      }
      return { slept: false };
    }

    applyAction(opts) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      const {
        hours = 0,
        moneyDelta = 0,
        staminaDelta = 0,
        moodDelta = 0,
        hungerDelta = 0,
        healthDelta = 0,
        reputationDelta = 0,
        skillDelta = null,
        logText = null,
        tone = 'info',
        allowExhaustion = false
      } = opts || {};

      if (moneyDelta < 0 && this.money + moneyDelta < 0) {
        return { ok: false, reason: 'NO_MONEY' };
      }

      if (!allowExhaustion && staminaDelta < 0 && this.stamina + staminaDelta < 0) {
        // Trigger exhaustion collapse if player pushes past 0 stamina during labor
        return this._handleExhaustionFaint();
      }

      this.money += moneyDelta;
      this.stamina = clamp(this.stamina + staminaDelta);
      this.mood = clamp(this.mood + moodDelta);
      this.hunger = clamp(this.hunger + hungerDelta);
      this.health = clamp(this.health + healthDelta);
      this.reputation = clamp(this.reputation + reputationDelta);

      if (skillDelta) {
        for (const [k, v] of Object.entries(skillDelta)) {
          if (Object.prototype.hasOwnProperty.call(this.skills, k)) {
            this.skills[k] = clamp(this.skills[k] + v);
          }
        }
      }

      if (logText) this.addLog(logText, tone);

      this._checkVitalCollapse();
      if (this.isGameOver()) return { ok: true, fainted: false };

      const timeRes = this.advanceTime(hours);
      return { ok: true, fainted: false, slept: timeRes.slept };
    }

    _handleExhaustionFaint() {
      this.flags.faintedCount++;
      this.stamina = 40;
      this.health = clamp(this.health - 15);
      this.mood = clamp(this.mood - 12);

      if (this.money >= CFG.FAINT_HOSPITAL_FEE) {
        this.money -= CFG.FAINT_HOSPITAL_FEE;
        this.addLog(`Làm việc quá sức nên ngất xỉu! Tốn ${formatVND(CFG.FAINT_HOSPITAL_FEE)} tiền trạm xá.`, 'danger');
      } else {
        const shortfall = CFG.FAINT_HOSPITAL_FEE - this.money;
        this.money = 0;
        this.debt += shortfall;
        this.addLog(`Kiệt sức phải đi trạm xá nhưng thiếu tiền, đành ghi nợ thêm ${formatVND(shortfall)}.`, 'danger');
      }

      this._checkVitalCollapse();
      if (!this.isGameOver()) {
        this.sleep(true);
      }
      return { ok: true, fainted: true };
    }

    payDebt(amount) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      const pay = Math.min(Math.floor(amount), this.money, this.debt);
      if (pay <= 0) return { ok: false, reason: 'INVALID_AMOUNT' };

      this.money -= pay;
      this.debt -= pay;
      this.weeklyPaid += pay;
      this.totalDebtPaid += pay;

      const moodBoost = Math.max(2, Math.floor(pay / 400000) * 3);
      this.mood = clamp(this.mood + moodBoost);
      this.reputation = clamp(this.reputation + 2);
      this.addLog(`Đã trả ${formatVND(pay)} tiền nợ. Còn lại: ${formatVND(this.debt)}.`, 'good');

      if (this.debt <= 0) {
        this.debt = 0;
        this.addLog('Bạn đã trả sạch toàn bộ món nợ 15 triệu! Giờ có thể tiếp tục tích lũy đến hết ngày 30 để đổi đời.', 'good');
      }
      return { ok: true, paid: pay };
    }

    setLodgingTier(tierId) {
      const tier = CFG.LODGING_TIERS[tierId];
      if (!tier) return false;
      this.lodgingTier = tierId;
      this.addLog(`Đã chuyển chỗ nghỉ sang: ${tier.name} (${formatVND(tier.rentPerNight)}/đêm).`, 'info');
      return true;
    }

    sleep(forcedExhausted = false) {
      if (this.isGameOver()) return { ok: false };

      let tier = CFG.LODGING_TIERS[this.lodgingTier] || CFG.LODGING_TIERS[0];
      if (this.money < tier.rentPerNight) {
        tier = CFG.LODGING_TIERS[0];
        this.addLog('Không đủ tiền đóng trọ đêm nay, đành ra ghế đá ngủ tạm ngoài trời.', 'warn');
      } else if (tier.rentPerNight > 0) {
        this.money -= tier.rentPerNight;
      }

      const recoveryMult = (forcedExhausted || this.hunger < 20) ? 0.65 : 1.0;
      this.stamina = clamp(this.stamina + Math.round(tier.staminaRecover * recoveryMult));
      this.health = clamp(this.health + tier.healthDelta);
      this.mood = clamp(this.mood + tier.moodDelta - (forcedExhausted ? 5 : 0));
      this.hunger = clamp(this.hunger - 12);

      this._checkVitalCollapse();
      if (this.isGameOver()) return { ok: true, ended: true };

      // Weekly debt checkpoint
      if (CFG.WEEKLY_CHECK_DAYS.includes(this.day) && this.debt > 0) {
        if (this.weeklyPaid >= CFG.WEEKLY_MIN_PAYMENT) {
          this.addLog(`Chốt nợ tuần (Ngày ${this.day}): Đã đóng đủ ${formatVND(this.weeklyPaid)}. Chủ nợ tạm yên.`, 'good');
        } else {
          this.flags.overdueStrikes++;
          this.debt += CFG.OVERDUE_PENALTY_DEBT;
          this.mood = clamp(this.mood - 24);
          this.health = clamp(this.health - 12);
          this.addLog(
            `Trễ hẹn nợ tuần (Ngày ${this.day})! Bị phạt lãi ${formatVND(CFG.OVERDUE_PENALTY_DEBT)} và hăm dọa (${this.flags.overdueStrikes}/${CFG.MAX_OVERDUE_STRIKES} cảnh cáo).`,
            'danger'
          );
          if (this.flags.overdueStrikes >= CFG.MAX_OVERDUE_STRIKES) {
            this.flags.ending = 'DEBT_CRUSHED';
            return { ok: true, ended: true };
          }
          this._checkVitalCollapse();
          if (this.isGameOver()) return { ok: true, ended: true };
        }
        this.weeklyPaid = 0;
      }

      // Day 30 final check
      if (this.day >= CFG.MAX_DAYS) {
        if (this.debt <= 0) {
          if (this.money >= 5000000 && this.lodgingTier >= 2) {
            this.flags.ending = 'TURNAROUND_KING';
            this.addLog('Hết 30 ngày: Sạch nợ, dư giả vốn liếng và có chỗ đứng tại Phố cổ Hà Nội!', 'good');
          } else {
            this.flags.ending = 'DEBT_FREE_SURVIVOR';
            this.addLog('Hết 30 ngày: Trả sạch nợ nần cho gia đình, chính thức trụ lại được Hà Nội!', 'good');
          }
        } else {
          this.flags.ending = 'TIME_UP_DEBT';
          this.addLog(`Hết hạn 30 ngày nhưng vẫn còn nợ ${formatVND(this.debt)}. Chưa thể thoát vòng xoáy nợ nần.`, 'danger');
        }
        return { ok: true, ended: true };
      }

      this.day += 1;
      this.hour = CFG.START_HOUR;
      this.addLog(`Bắt đầu Ngày ${this.day} tại Phố Cổ Hà Nội.`, 'info');
      return { ok: true, ended: false };
    }

    serialize() {
      return JSON.stringify({
        version: 1,
        day: this.day,
        hour: this.hour,
        money: this.money,
        debt: this.debt,
        weeklyPaid: this.weeklyPaid,
        totalDebtPaid: this.totalDebtPaid,
        stamina: this.stamina,
        mood: this.mood,
        hunger: this.hunger,
        health: this.health,
        reputation: this.reputation,
        lodgingTier: this.lodgingTier,
        skills: { ...this.skills },
        certificates: { ...this.certificates },
        flags: { ...this.flags },
        logs: this.logs.slice(0, 40)
      });
    }

    loadState(jsonOrObj) {
      const data = typeof jsonOrObj === 'string' ? JSON.parse(jsonOrObj) : jsonOrObj;
      this.reset();
      if (!data || typeof data !== 'object') return;
      const scalarKeys = [
        'day', 'hour', 'money', 'debt', 'weeklyPaid', 'totalDebtPaid',
        'stamina', 'mood', 'hunger', 'health', 'reputation', 'lodgingTier'
      ];
      for (const k of scalarKeys) {
        if (typeof data[k] === 'number' && Number.isFinite(data[k])) {
          this[k] = data[k];
        }
      }
      if (data.skills) Object.assign(this.skills, data.skills);
      if (data.certificates) Object.assign(this.certificates, data.certificates);
      if (data.flags) Object.assign(this.flags, data.flags);
      if (Array.isArray(data.logs)) this.logs = data.logs;
    }

    saveToStorage(storage = global.localStorage) {
      if (!storage || typeof storage.setItem !== 'function') return false;
      storage.setItem(CFG.SAVE_KEY, this.serialize());
      return true;
    }

    static loadFromStorage(storage = global.localStorage) {
      if (!storage || typeof storage.getItem !== 'function') return null;
      const raw = storage.getItem(CFG.SAVE_KEY);
      if (!raw) return null;
      try {
        return new NobodySim(raw);
      } catch {
        return null;
      }
    }
  }

  global.NobodySim = NobodySim;
  global.NobodyFormatVND = formatVND;
})(typeof window !== 'undefined' ? window : globalThis);
