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

  function pad2(num) {
    return String(Math.max(0, Math.min(99, Math.floor(num)))).padStart(2, '0');
  }

  function formatClock(hour) {
    const minutes = Math.round(hour * 60);
    return `${pad2(minutes / 60)}:${pad2(minutes % 60)}`;
  }

  function getDayPhase(hour) {
    const h = Number.isFinite(hour) ? hour : 6;
    if (h < 11) return { id: 'morning', label: 'Sáng', icon: '🌅', isLateNight: false };
    if (h < 14) return { id: 'noon', label: 'Trưa', icon: '☀️', isLateNight: false };
    if (h < 18) return { id: 'afternoon', label: 'Chiều', icon: '🌇', isLateNight: false };
    if (h < 22) return { id: 'evening', label: 'Tối', icon: '🌙', isLateNight: false };
    return { id: 'evening', label: 'Đêm khuya', icon: '🌃', isLateNight: true };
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
      this.hygiene = 85;
      this.reputation = 10;
      this.lodgingTier = 1;
      this.vehicle = 'none'; // 'none' | 'rented_bike' | 'owned_bike'
      this.outfit = 'workwear';
      this.ownedOutfits = ['workwear'];

      this.skills = {
        physical: 5,
        social: 5,
        craft: 5,
        logistics: 5,
        dexterity: 5,
        intelligence: 5
      };

      this.certificates = {
        barista: false,
        delivery: false,
        repair: false
      };

      this.statuses = {
        injured: 0,      // days remaining; reduces manual pay by 20%
        workRestUntilDay: 0,
        gamblerRush: 0   // 0..3; drains mood at night if didn't gamble today
      };

      this.pendingLottery = [];
      this.lotteryDrawnToday = false;
      this.gambledToday = false;
      this.gambleStreak = 0;
      this.lastLotteryResult = null;
      this.weather = 'clear'; // 'clear' | 'breeze' | 'rain'
      this.dailyEvent = null;
      this.talkedNpcsToday = [];

      this.stats = {
        shiftsAttempted: 0,
        shiftsCompleted: 0,
        jobCounts: {},
        jobAttemptCounts: {},
        totalEarned: 0,
        firstShiftClean: null,
        lastShift: null,
        lastParkingOutcome: null,
        todaySummary: null,
        yesterdaySummary: null
      };
      this.quests = {}; // questId -> 'active' | 'claimed'
      this.keyErrand = {
        status: 'none', // 'none' | 'accepted' | 'declined' | 'completed_ontime' | 'completed_late'
        offeredDay: null,
        dueDay: null,
        declinedDay: null,
        completedDay: null,
        completedOnTime: null,
        rewardPaid: false
      };
      this.activeShift = null;
      this.campaign = { sequence: 0, receipts: [], memories: [], broth: { status: 'none', repair: 'none' }, hotpot: 'none', finale: { status: 'none' }, privateDay: null, goal: null, homeSupport: false };
      this.worldState = { zoneId: 'alley', playerX: 360 };
      this.pinnedDest = null;

      this.flags = {
        overdueStrikes: 0,
        faintedCount: 0,
        nightlifeVisits: 0,
        outfitWishlist: null,
        completedSideStories: [],
        seenStories: [],
        parkingPracticeDone: false,
        morningBanner: null,
        morningSummaryPending: false,
        chessPuzzleSolved: false,
        nightAlleyChoice: null,
        ending: null
      };

      this.dayLedger = { income: 0, spending: 0, debtPaid: 0, clean: true, partial: false };
      this.lastDaySummary = null;
      this.careStreak = 0;

      this.logs = [
        {
          day: 1,
          hour: 6,
          tone: 'info',
          text: 'Mình đến Hà Nội nhập học với 350.000đ. Mình có 30 ngày để trả lại dì Liên 15.000.000đ tiền thuốc thang cho mẹ và học phí.'
        }
      ];
    }

    isGameOver() {
      return this.flags.ending !== null;
    }

    isVictory() {
      return (
        this.flags.ending === 'DEBT_FREE_SURVIVOR' ||
        this.flags.ending === 'PROUD_CRAFTSMAN' ||
        this.flags.ending === 'TURNAROUND_KING'
      );
    }

    hasBike() {
      return this.vehicle === 'rented_bike' || this.vehicle === 'owned_bike';
    }

    addLog(text, tone = 'info') {
      this.logs.unshift({ day: this.day, hour: this.hour, tone, text });
      if (this.logs.length > 60) {
        this.logs.length = 60;
      }
    }

    changeCash(amount, repayment = false) {
      this.money += amount;
      if (repayment) this.dayLedger.debtPaid -= amount;
      else if (amount > 0) this.dayLedger.income += amount;
      else this.dayLedger.spending -= amount;
    }

    _recordCare() {
      if (this.hunger <= 20 || this.statuses.injured > 0) this.dayLedger.clean = false;
    }

    getMorningSummaryText() {
      const row = this.lastDaySummary;
      if (!row) return '';
      return `${row.partial ? 'Đã ghi nhận' : 'Hôm qua'} · Thu ${formatVND(row.income)} · Chi ${formatVND(row.spending)} · Trả nợ ${formatVND(row.debtPaid)}${row.careBonus ? ' · Chuỗi chăm sóc +5 Tinh thần' : ''}`;
    }

    getDayPhase() {
      return getDayPhase(this.hour);
    }

    getTimeSlotLabel() {
      return getDayPhase(this.hour).label;
    }

    getFormattedClock() {
      const p = getDayPhase(this.hour);
      return `${p.icon} ${formatClock(this.hour)} (${p.label})`;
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
        dueDay: this.campaign.debtArc?.extension?.dueDay || CFG.MAX_DAYS,
        remainingMin: Math.max(0, this.debt),
        isFinal: true
      };
    }

    setWorldPosition(zoneId, playerX) {
      const Zones = global.HanoiZones;
      const z = Zones ? Zones.getZone(zoneId) : null;
      const validZoneId = z ? z.id : (typeof zoneId === 'string' && zoneId ? zoneId : 'alley');
      const maxW = z ? z.width : 1280;
      const clampedX = Math.max(46, Math.min(maxW - 46, Math.round(Number.isFinite(playerX) ? playerX : 360)));
      this.worldState = { zoneId: validZoneId, playerX: clampedX };
    }

    setPinnedDest(dest = null) {
      if (!dest || !dest.zoneId) {
        this.pinnedDest = null;
        return null;
      }
      this.pinnedDest = {
        zoneId: dest.zoneId,
        spotId: dest.spotId || null,
        label: dest.label || ''
      };
      if (dest.npcId) this.pinnedDest.npcId = dest.npcId;
      return this.pinnedDest;
    }

    previewActionOutcome(opts = {}) {
      const hours = Math.max(0, Number(opts.hours) || 0);
      const hungerDelta = Number(opts.hungerDelta) || 0;
      const staminaDelta = Number(opts.staminaDelta) || 0;
      const moneyDelta = Number(opts.moneyDelta) || 0;

      const startHour = this.hour;
      const endHourRaw = startHour + hours;
      const crossesDay = endHourRaw >= CFG.END_HOUR;
      const endHourDisplay = crossesDay ? CFG.START_HOUR : endHourRaw;
      const endHourLabel = crossesDay
        ? `06:00 (Qua ngày ${this.day + 1})`
        : formatClock(endHourDisplay);

      // Exact same hunger ordering as applyAction + advanceTime
      const afterActionHunger = clamp(this.hunger + hungerDelta);
      const hungerDrain = hours * CFG.HUNGER_DRAIN_PER_HOUR;
      const projectedHunger = clamp(afterActionHunger - hungerDrain);
      const projectedStamina = clamp(this.stamina + staminaDelta);

      return {
        startHour,
        endHourRaw,
        endHourLabel,
        crossesDay,
        hungerBefore: this.hunger,
        projectedHunger,
        staminaBefore: this.stamina,
        projectedStamina,
        moneyAfter: this.money + moneyDelta
      };
    }

    formatDebtProgressText() {
      const dl = this.getNextDebtDeadline();
      if (this.debt <= 0) {
        return `Đã trả ${formatVND(this.totalDebtPaid)} · Đã sạch nợ!`;
      }
      if (dl.isFinal) {
        return `Đã trả ${formatVND(this.totalDebtPaid)} · Còn ${formatVND(this.debt)} cho hạn cuối Ngày ${dl.dueDay}`;
      }
      if (dl.remainingMin <= 0) {
        return `Đã trả ${formatVND(this.totalDebtPaid)} · Đã đủ chỉ tiêu kỳ Ngày ${dl.dueDay} (Tổng nợ còn ${formatVND(this.debt)})`;
      }
      return `Đã trả ${formatVND(this.totalDebtPaid)} · Còn ${formatVND(dl.remainingMin)} cho kỳ này`;
    }

    canAfford(cost) {
      return this.money >= cost;
    }

    _checkVitalCollapse() {
      if (this.isGameOver()) return;
      if (this.health <= 0) {
        this.health = 0;
        this.flags.ending = 'HEALTH_COLLAPSE';
        this.addLog('Mình kiệt sức, phải vào viện cấp cứu. Chuyến mưu sinh dừng ở đây.', 'danger');
      } else if (this.mood <= 0) {
        this.mood = 0;
        this.flags.ending = 'MOOD_BURNOUT';
        this.addLog('Nợ nần và những ngày một mình đã rút hết sức của mình. Mình phải dừng lại.', 'danger');
      }
    }

    advanceTime(hours) {
      if (this.isGameOver() || hours <= 0) return { slept: false };

      this.hour += hours;
      const hungerDrain = hours * CFG.HUNGER_DRAIN_PER_HOUR;
      this.hunger = clamp(this.hunger - hungerDrain);
      this._recordCare();

      if (this.hunger <= 15) {
        this.health = clamp(this.health - Math.ceil(hours * 1.5));
        this.mood = clamp(this.mood - Math.ceil(hours * 1.5));
      }

      if (this.hour >= CFG.LOTTERY_CONFIG.DRAW_HOUR && !this.lotteryDrawnToday && this.pendingLottery.length > 0) {
        this.resolveDailyLottery();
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
        hygieneDelta = 0,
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
        return this._handleExhaustionFaint();
      }

      this._recordCare();
      this.changeCash(moneyDelta);
      this.stamina = clamp(this.stamina + staminaDelta);
      this.mood = clamp(this.mood + moodDelta);
      this.hunger = clamp(this.hunger + hungerDelta);
      this._recordCare();
      this.health = clamp(this.health + healthDelta);
      this.hygiene = clamp(this.hygiene + hygieneDelta);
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
      this.dayLedger.clean = false;
      this.flags.faintedCount++;
      this.stamina = 40;
      this.health = clamp(this.health - 15);
      this.mood = clamp(this.mood - 12);

      if (this.money >= CFG.FAINT_HOSPITAL_FEE) {
        this.changeCash(-CFG.FAINT_HOSPITAL_FEE);
        this.addLog(`Mình làm quá sức đến ngất. Mình mất ${formatVND(CFG.FAINT_HOSPITAL_FEE)} tiền trạm xá.`, 'danger');
      } else {
        const shortfall = CFG.FAINT_HOSPITAL_FEE - this.money;
        this.changeCash(-this.money);
        this.debt += shortfall;
        this.addLog(`Mình kiệt sức phải vào trạm xá. Vì thiếu tiền, mình ghi nợ thêm ${formatVND(shortfall)}.`, 'danger');
      }

      this._checkVitalCollapse();
      if (!this.isGameOver()) {
        this.sleep(true);
      }
      return { ok: true, fainted: true };
    }

    // ==================== VEHICLES, CLINIC & CERTIFICATES ====================
    rentBike() {
      if (this.vehicle === 'owned_bike') return { ok: false, reason: 'ALREADY_OWNED' };
      if (this.vehicle === 'rented_bike') return { ok: false, reason: 'ALREADY_RENTED' };
      this.vehicle = 'rented_bike';
      this.addLog('Mình thuê xe chạy giao hàng, mỗi đêm để riêng 60.000đ trả tiền xe.', 'info');
      return { ok: true };
    }

    returnBike() {
      if (this.vehicle !== 'rented_bike') return { ok: false, reason: 'NOT_RENTED' };
      this.vehicle = 'none';
      this.addLog('Mình đã trả xe thuê. Tối nay bớt được 60.000đ.', 'info');
      return { ok: true };
    }

    buyBike() {
      const cost = CFG.VEHICLE_DEFS.owned_bike.buyCost;
      if (this.vehicle === 'owned_bike') return { ok: false, reason: 'ALREADY_OWNED' };
      if (this.money < cost) return { ok: false, reason: 'NO_MONEY' };
      this.changeCash(-cost);
      this.vehicle = 'owned_bike';
      this.mood = clamp(this.mood + 10);
      this.addLog(`Mình mua được chiếc Wave cũ với ${formatVND(cost)}. Từ mai giao hàng bằng xe của mình.`, 'good');
      return { ok: true };
    }

    earnCertificate(certId) {
      const cert = CFG.CERTIFICATES[certId];
      if (!cert) return { ok: false, reason: 'INVALID_CERT' };
      if (this.certificates[certId]) return { ok: false, reason: 'ALREADY_EARNED' };
      if (this.money < cert.cost) return { ok: false, reason: 'NO_MONEY' };
      return this.applyAction({
        hours: cert.hours,
        moneyDelta: -cert.cost,
        staminaDelta: -10,
        skillDelta: cert.skillDelta,
        logText: `Mình học xong và đã cầm ${cert.name} trong tay.`,
        tone: 'good'
      }).ok
        ? (() => { this.certificates[certId] = true; return { ok: true }; })()
        : { ok: false, reason: 'ACTION_FAILED' };
    }

    getInjuryTreatmentCost() {
      return this.day <= 2 ? CFG.EARLY_CLINIC_HEAL_COST : CFG.CLINIC_HEAL_COST;
    }

    treatInjury() {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      if (this.statuses.injured <= 0) return { ok: false, reason: 'NO_INJURY' };
      const cost = this.getInjuryTreatmentCost();
      if (this.money < cost) return { ok: false, reason: 'NO_MONEY' };
      this._recordCare();
      this.statuses.injured = 0;
      this.statuses.workRestUntilDay = 0;
      return this.applyAction({
        hours: 1,
        moneyDelta: -cost,
        healthDelta: 24,
        moodDelta: 5,
        logText: `Mình trả ${formatVND(cost)} để băng bó. Đã hết thời gian dưỡng thương, mình có thể nhận ca khi đủ sức.`,
        tone: 'good'
      });
    }

    // ==================== HYGIENE, OUTFITS & SIDE STORIES ====================
    washAndClean(mode = 'bath') {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      if (mode === 'laundry') {
        const cost = 15000;
        if (this.money < cost) return { ok: false, reason: 'NO_MONEY' };
        return this.applyAction({
          hours: 1,
          moneyDelta: -cost,
          hygieneDelta: 100,
          moodDelta: 10,
          reputationDelta: 1,
          logText: 'Mình gửi giặt bộ áo với 15.000đ. Mai mặc đi xin việc cũng tự tin hơn.',
          tone: 'good'
        });
      }
      return this.applyAction({
        hours: 1,
        hygieneDelta: 100,
        moodDelta: 6,
        staminaDelta: 2,
        logText: 'Mình tắm rồi vò sạch bộ áo ở bể nước. Cả người nhẹ hẳn.',
        tone: 'good'
      });
    }

    hasOutfit(outfitId) {
      return Array.isArray(this.ownedOutfits) && this.ownedOutfits.includes(outfitId);
    }

    inspectOutfit(outfitId) {
      const def = CFG.OUTFIT_DEFS?.[outfitId];
      if (!def) return { ok: false, reason: 'INVALID_OUTFIT' };
      if (this.hasOutfit(outfitId)) return { ok: true, owned: true };
      if (this.money < def.cost) {
        this.flags.outfitWishlist = outfitId;
        this.addLog(`Mình ngắm "${def.name}" ở sạp Cô Lan, giá ${formatVND(def.cost)}. Chưa đủ tiền, mình hẹn cô ngày khác quay lại.`, 'info');
        return { ok: true, owned: false, wishlisted: true };
      }
      return { ok: true, owned: false, affordable: true };
    }

    buyOutfit(outfitId) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      const def = CFG.OUTFIT_DEFS?.[outfitId];
      if (!def) return { ok: false, reason: 'INVALID_OUTFIT' };
      if (this.hasOutfit(outfitId)) {
        this.outfit = outfitId;
        return { ok: true, alreadyOwned: true };
      }
      if (this.money < def.cost) return { ok: false, reason: 'NO_MONEY' };

      this.changeCash(-def.cost);
      this.ownedOutfits.push(outfitId);
      this.outfit = outfitId;
      this.mood = clamp(this.mood + (def.moodOnBuy || 0));
      this.reputation = clamp(this.reputation + (def.repOnBuy || 0));

      let fulfilledWishlist = false;
      if (this.flags.outfitWishlist === outfitId) {
        fulfilledWishlist = true;
        this.flags.outfitWishlist = null;
        if (!Array.isArray(this.flags.completedSideStories)) this.flags.completedSideStories = [];
        const storyId = `wishlist_${outfitId}`;
        if (!this.flags.completedSideStories.includes(storyId)) {
          this.flags.completedSideStories.push(storyId);
          this.mood = clamp(this.mood + 12);
          this.reputation = clamp(this.reputation + 4);
        }
        this.addLog(`Mình tự dành đủ tiền quay lại mua "${def.name}" (${formatVND(def.cost)})! Cô Lan và hàng phố đều trầm trồ (+12 Tinh thần, +4 Uy tín).`, 'good');
      } else {
        this.addLog(`Mình mua và mặc ngay "${def.name}" (${formatVND(def.cost)})! Diện mạo bảnh bao hơn hẳn.`, 'good');
      }
      this._checkVitalCollapse();
      return { ok: true, fulfilledWishlist };
    }

    getWeatherLabel() {
      if (this.weather === 'rain') return '🌧️ Mưa phùn Hà Nội';
      if (this.weather === 'breeze') return '🍃 Gió mát Bờ Hồ';
      return '☀️ Nắng nhẹ phố cổ';
    }

    talkToNpc(npcId, npcName) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      if (!Array.isArray(this.talkedNpcsToday)) this.talkedNpcsToday = [];
      const firstToday = !this.talkedNpcsToday.includes(npcId);
      if (firstToday) {
        this.talkedNpcsToday.push(npcId);
        this.mood = clamp(this.mood + 2);
        this.addLog(`Mình nán lại nghe ${npcName || npcId} kể chuyện. Có người hỏi han, thấy trong lòng nhẹ đi một chút (+2 Tinh thần).`, 'info');
      }
      return { ok: true, firstToday };
    }

    canOfferQuest(questId) {
      if (this.isGameOver() || this.activeShift || this.quests[questId]) return false;
      const jobs = this.stats.jobCounts;
      switch (questId) {
        case 'chu_hung_trust':
          return this.stats.shiftsAttempted > 0 || this.totalDebtPaid > 0;
        case 'chi_hoa_kitchen':
          return this.skills.social >= CFG.JOB_DEFS.waiter.req.social ||
            this.certificates.barista || this.skills.craft >= CFG.JOB_DEFS.barista.req.craft ||
            ['completed_ontime', 'completed_late'].includes(this.keyErrand.status) ||
            Boolean(jobs.waiter || jobs.barista);
        case 'anh_tuan_wheel':
          return Boolean(jobs.shipper) || (this.certificates.delivery && this.hasBike() &&
            this.skills.logistics >= CFG.JOB_DEFS.shipper.req.logistics);
        default:
          return false;
      }
    }

    acceptQuest(questId) {
      if (this.isGameOver() || this.activeShift) return { ok: false, reason: 'BUSY' };
      if (!CFG.QUEST_DEFS?.[questId]) return { ok: false, reason: 'INVALID_QUEST' };
      if (this.quests[questId]) return { ok: false, reason: 'ALREADY_STARTED' };
      if (!this.canOfferQuest(questId)) return { ok: false, reason: 'LOCKED' };
      this.quests[questId] = 'active';
      this.addLog(`Mình nhận việc mới: "${CFG.QUEST_DEFS[questId].title}".`, 'info');
      return { ok: true };
    }

    canClaimQuest(questId) {
      if (this.isGameOver() || this.activeShift) return false;
      if (this.quests[questId] !== 'active') return false;
      if (questId === 'chu_hung_trust') {
        return this.totalDebtPaid >= 1000000 && this.reputation >= 14;
      }
      if (questId === 'chi_hoa_kitchen') {
        const w = this.stats?.jobCounts?.waiter || 0;
        const b = this.stats?.jobCounts?.barista || 0;
        return (w + b) >= 1;
      }
      if (questId === 'anh_tuan_wheel') {
        return (this.stats?.jobCounts?.shipper || 0) >= 1;
      }
      return false;
    }

    claimQuest(questId) {
      const def = CFG.QUEST_DEFS?.[questId];
      if (!def) return { ok: false, reason: 'INVALID_QUEST' };
      if (this.quests[questId] === 'claimed') return { ok: false, reason: 'ALREADY_CLAIMED' };
      if (!this.canClaimQuest(questId)) return { ok: false, reason: 'NOT_COMPLETED' };

      this.quests[questId] = 'claimed';
      this.applyAction({
        ...def.reward,
        hours: 0,
        logText: `Mình làm xong việc "${def.title}": ${def.rewardText}!`,
        tone: 'good'
      });
      return { ok: true, def };
    }

    // Campaign transactions: an accepted shift survives reload; each ID settles once.
    beginShift(jobId, mode = 'regular') {
      if (this.isGameOver() || this.activeShift) return { ok: false, reason: 'BUSY' };
      if (!this.canDoJob(jobId).ok || !this.checkVitalGate('job', jobId).ok) return { ok: false, reason: 'REQUIREMENTS' };
      if (mode === 'broth' && (jobId !== 'shipper' || this.campaign.broth.status !== 'none' || this.day >= 30 || this.hour > 18)) return { ok: false, reason: 'UNAVAILABLE' };
      if (!['regular', 'compact', 'broth', 'finale', 'private', 'diagnostic'].includes(mode) || (mode === 'diagnostic' && jobId !== 'mechanic')) return { ok: false, reason: 'INVALID_MODE' };
      if (mode === 'finale' && (jobId !== 'shipper' || !this.canStartFinale())) return { ok: false, reason: 'UNAVAILABLE' };
      if (mode === 'private' && (jobId !== 'shipper' || this.vehicle !== 'owned_bike' || this.campaign.privateDay === this.day)) return { ok: false, reason: 'UNAVAILABLE' };
      if (mode === 'compact' && (this.stats.jobCounts[jobId] || 0) < 3) return { ok: false, reason: 'NOT_FAMILIAR' };
      const id = ++this.campaign.sequence;
      this.activeShift = { id, jobId, mode, day: this.day, hour: this.hour,
        conditions: this.getShiftConditions(jobId) };
      if (mode === 'broth') this.campaign.broth = { status: 'accepted', day: this.day, dueHour: this.hour + CFG.JOB_DEFS.shipper.hours, result: null, repair: 'none' };
      if (mode === 'finale') this.campaign.finale = { status: 'accepted', day: this.day, deadline: Math.min(30, this.day + 1) };
      this.addLog(`Mình nhận ca ${CFG.JOB_DEFS[jobId].name} (${({regular:'ca thường',compact:'ca quen rút gọn',broth:'chuyến nước dùng',finale:'mở quán mới',private:'chuyến Wave chính chủ',diagnostic:'chẩn đoán theo nhu cầu khách'})[mode]}) — phiếu #${id}.`, 'info');
      return { ok: true, shift: this.activeShift };
    }

    settleShift(id, outcome) {
      const shift = this.activeShift;
      if (!shift || shift.id !== id) return { ok: false, reason: 'ALREADY_SETTLED' };
      // Remove token before time advancement, so callbacks cannot pay twice.
      this.activeShift = null;
      const result = this.resolveJobShift(shift.jobId, outcome.performanceRatio, outcome.triggeredRisk, { outcome, mode: shift.mode, conditions: shift.conditions });
      if (!result.ok) { this.activeShift = shift; return result; }
      const neighbor=global.NobodyStreetLife?.recordShift(this,shift.jobId,outcome,result,shift.day);
      if(neighbor)result.neighbor=neighbor;
      if (shift.mode === 'broth') {
        const d = outcome.delivery || { onTime: 0, late: 0, undelivered: 2 };
        const status = d.undelivered ? 'partial' : (d.late ? 'late' : 'ontime');
        this.campaign.broth = { ...this.campaign.broth, status, result: d, completedDay: shift.day, repair: status === 'ontime' ? 'unneeded' : 'available' };
        this.remember(status === 'ontime' ? 'Mình giao nồi nước dùng kịp để Chị Hoa mở hàng.' : (status === 'partial' ? 'Mình còn thiếu một điểm giao, Chị Hoa phải nhờ hàng bên.' : 'Mình giao nước dùng muộn khiến Chị Hoa phải xin lỗi khách.'));
      }
      if (shift.mode === 'finale') {
        const success = outcome.delivery?.undelivered === 0 && outcome.delivery?.late === 0 && shift.day <= this.campaign.finale.deadline;
        this.campaign.finale.status = success ? 'completed' : 'missed';
        this.campaign.finale.result = outcome.delivery;
        this.remember(success ? 'Mình giao bếp tới kịp buổi mở quán của Chị Hoa.' : 'Mình tới giúp nhưng lỡ hẹn, quán mới của Chị Hoa phải mở muộn.');
      }
      if (shift.mode === 'private') this.campaign.privateDay = shift.day;
      this.campaign.receipts.unshift({ id, ...shift, outcome, result });
      this.campaign.receipts = this.campaign.receipts.slice(0, 12);
      return result;
    }

    remember(text) {
      if (!this.campaign.memories.includes(text)) this.campaign.memories.push(text);
      this.campaign.memories = this.campaign.memories.slice(-12);
      this.addLog(text, 'info');
    }

    declineBroth() {
      if (this.campaign.broth.status !== 'none' || !this.canDoJob('shipper').ok || this.isGameOver()) return false;
      this.campaign.broth = { status: 'declined', day: this.day, repair: 'none' };
      this.remember('Mình không nhận chuyến nước dùng để giữ lịch ca quen. Chị Hoa nhờ người khác.');
      return true;
    }

    repairHoaRelationship() {
      const b = this.campaign.broth;
      if (this.isGameOver() || this.activeShift || b.repair !== 'available' || this.day <= b.completedDay || this.hour > 10) return { ok: false };
      b.repair = 'done';
      this.remember('Sáng hôm sau mình giúp Chị Hoa rửa nồi một giờ để bù lời hẹn lỡ.');
      return this.applyAction({ hours: 1, staminaDelta: -5, moodDelta: 5, reputationDelta: 2, logText: 'Chị Hoa: Cảm ơn em quay lại, chị nhớ việc em làm chứ không chỉ lời hứa.' });
    }

    canStartFinale() {
      return !this.isGameOver() && this.day >= 25 && this.day < 30 && this.hour <= 17 && this.campaign.finale.status === 'none' && this.canDoJob('shipper').ok && (this.debt === 0 || this.campaign.broth.status === 'ontime' || this.campaign.broth.repair === 'done');
    }

    chooseHotpot(choice) {
      if (this.isGameOver() || this.activeShift || this.day !== 15 || this.hour < 18 || this.hour > 20 || this.campaign.hotpot !== 'none') return { ok: false };
      if (!['stay', 'work'].includes(choice)) return { ok: false };
      if (choice === 'work' && (!this.canDoJob('parking').ok || !this.checkVitalGate('job', 'parking').ok)) return { ok: false };
      this.campaign.hotpot = choice;
      this.remember(choice === 'stay' ? 'Tối ngày 15 mình ở lại ăn lẩu xóm trọ. Chị Hoa dành cho mình một bát nóng.' : 'Tối ngày 15 mình đi ca trông xe. Xóm trọ để phần lẩu cho mình vào sáng mai.');
      if (choice === 'work') return { ok: true, jobId: 'parking' };
      return this.applyAction({ hours: 3, moodDelta: 18, hungerDelta: 45, skillDelta: { social: 2 }, logText: 'Mình ở lại ăn lẩu từ 18:00 đến 21:00. Bỏ ca tối nhưng được +18 Tinh thần và +45 Độ no.', tone: 'good' });
    }

    getDebtRolloverWarning(hours = null) {
      if (this.isGameOver() || this.debt <= 0 || (hours !== null && this.hour + hours < CFG.END_HOUR)) return null;
      const dl = this.getNextDebtDeadline();
      if (this.day !== dl.dueDay || dl.remainingMin <= 0) return null;
      const missing = Math.min(this.debt, dl.remainingMin);
      const strike = this.flags.overdueStrikes + 1;
      return { missing, cash: this.money, strike, final: dl.isFinal,
        text: `Trong túi ${formatVND(this.money)} · Kỳ này chưa nộp ${formatVND(missing)}. Tiền trong túi chưa tự trả nợ. ${dl.isFinal ? 'Ngủ sẽ chốt ngày 30 và kết thúc vì còn nợ.' : `Lần trễ ${strike}/${CFG.MAX_OVERDUE_STRIKES}: thêm ${formatVND(CFG.OVERDUE_PENALTY_DEBT)} nợ, -24 Tinh thần, -12 Sức khỏe${strike >= 2 ? ', bị siết nợ và kết thúc' : ''}.`} Mở sổ nợ để nộp trước khi sang ngày.` };
    }

    sendSupportHome() {
      if (this.isGameOver() || this.activeShift || this.campaign.homeSupport || this.money < 1500000) return { ok: false };
      this.campaign.homeSupport = true;
      this.remember('Mình dành 1.500.000đ gửi về cho mẹ tái khám cổ tay sau khi cân đối kỳ nợ.');
      return this.applyAction({ hours: 0, moneyDelta: -1500000, moodDelta: 15, reputationDelta: 3, logText: 'Mẹ: Mẹ nhận được rồi. Cổ tay đỡ đau nhiều. Con nhớ chừa tiền ăn ở và đi học đều nhé.' });
    }

    getEndingReflection() {
      const memories = this.campaign.memories.slice(-3);
      if (!memories.length && this.stats.shiftsAttempted) memories.push(`Minh đã thử ${this.stats.shiftsAttempted} ca để trụ lại phố cổ.`);
      if (memories.length < 3 && this.keyErrand.status === 'completed_ontime') memories.push('Chị Hoa còn nhớ chùm chìa khóa Minh mang tới trước 10:00.');
      if (memories.length < 3 && this.vehicle === 'owned_bike') memories.push('Chiếc Wave chính chủ là tài sản Minh tự tay gây dựng.');
      const advice = {
        HEALTH_COLLAPSE: 'Lần sau, ăn đủ và nghỉ ở trọ trước khi nhận ca nặng. Đừng cố làm lúc sức khỏe xuống thấp.',
        MOOD_BURNOUT: 'Lần sau, chừa giờ ngồi ghế đá Bờ Hồ hoặc ghé nói chuyện với hàng xóm khi Tinh thần xuống thấp.',
        DEBT_CRUSHED: 'Lần sau, xem số tiền còn thiếu và nộp đủ kỳ góp ở Sổ Nợ trước khi qua đêm.',
        TIME_UP_DEBT: 'Lần sau, chia tiền công để góp từng kỳ và dành phần còn lại cho hạn ngày 30.',
        DEBT_EXTENDED: 'Lần sau, tích lũy từ các ca ổn định để thử tất toán ngay trong 30 ngày.',
      };
      const alternative = advice[this.flags.ending] ||
        (this.campaign.hotpot === 'work'
          ? 'Lần sau, thử ở lại nồi lẩu xóm trọ.'
          : this.campaign.finale.status !== 'completed'
            ? 'Lần sau, thử giữ lời hẹn nước dùng để cùng Chị Hoa mở quán mới.'
            : 'Lần sau, thử học một nghề khác và xem Minh trụ lại phố bằng cách nào.');
      const line = this.campaign.finale.status === 'completed' && (!this.isGameOver() || this.isVictory())
        ? 'Chị Hoa: Mai ghé quán mới nhé, chị giữ chỗ cho em.' : '';
      return { line, memories: memories.slice(0, 3), alternative };
    }

    // ==================== PHASE 2: CHÌA KHÓA ĐỂ QUÊN (KEY ERRAND) ====================
    canOfferKeyErrand() {
      return (
        !this.isGameOver() &&
        (this.stats?.shiftsAttempted || 0) >= 1 &&
        this.keyErrand?.status === 'none' &&
        this.day < CFG.MAX_DAYS
      );
    }

    acceptKeyErrand() {
      if (!this.canOfferKeyErrand()) return { ok: false, reason: 'CANNOT_OFFER' };
      const dueDay = this.day + 1;
      this.keyErrand = {
        status: 'accepted',
        offeredDay: this.day,
        dueDay,
        declinedDay: null,
        completedDay: null,
        completedOnTime: null,
        rewardPaid: false
      };
      this.setPinnedDest({
        zoneId: 'food_street',
        spotId: 'chi_hoa',
        label: 'Quán Phở Chị Hoa (Khu 3 · trước 10:00)'
      });
      this.addLog(
        `Mình nhận lời Anh Tuấn mang chìa khóa sang quán Chị Hoa ở Khu 3 ngày ${dueDay}, từ 06:00 đến trước 10:00. Kịp hẹn được 40.000đ.`,
        'info'
      );
      return { ok: true, dueDay };
    }

    declineKeyErrand() {
      if (!this.canOfferKeyErrand()) return { ok: false, reason: 'CANNOT_OFFER' };
      this.keyErrand = {
        status: 'declined',
        offeredDay: this.day,
        dueDay: null,
        declinedDay: this.day,
        completedDay: null,
        completedOnTime: null,
        rewardPaid: false
      };
      this.addLog('Mình báo Anh Tuấn không nhận giao chìa khóa vì sợ lỡ ca.', 'info');
      return { ok: true };
    }

    getKeyErrandDeliveryStatus() {
      const ke = this.keyErrand;
      if (!ke || ke.status === 'none' || ke.status === 'declined') return ke?.status || 'none';
      if (ke.status === 'completed_ontime' || ke.status === 'completed_late') return ke.status;
      if (ke.status === 'missed') return 'late';
      if (this.day < ke.dueDay) return 'before_due';
      if (this.day === ke.dueDay && this.hour < 10) return 'ontime';
      return 'late';
    }

    deliverKeyErrand() {
      const st = this.getKeyErrandDeliveryStatus();
      if (st !== 'ontime' && st !== 'late') {
        return { ok: false, reason: st };
      }
      if (this.keyErrand.rewardPaid) {
        return { ok: false, reason: 'ALREADY_REWARDED' };
      }

      if (st === 'ontime') {
        this.keyErrand.status = 'completed_ontime';
        this.keyErrand.completedDay = this.day;
        this.keyErrand.completedOnTime = true;
        this.keyErrand.rewardPaid = true;
        this.remember('Chị Hoa vẫn nhớ lần mình giao chìa khóa đúng hẹn trước 10:00.');
        this.changeCash(40000);
        this.mood = clamp(this.mood + 6);
        this.reputation = clamp(this.reputation + 2);
        this.stats.todaySummary = 'giao chìa khóa cho Chị Hoa đúng hẹn (Khu 3)';
        if (this.pinnedDest?.zoneId === 'food_street') {
          this.pinnedDest = null;
        }
        this.addLog(
          'Mình mang chìa khóa đến trước 10:00. Chị Hoa gửi 40.000đ và bảo hôm nào ghé hỏi việc bưng bê (+6 Tinh thần, +2 Uy tín).',
          'good'
        );
        return { ok: true, onTime: true, money: 40000 };
      }

      this.remember('Mình quay lại trả chìa khóa dù đã lỡ hẹn. Chị Hoa cảm ơn mình.');
      this.keyErrand.status = 'completed_late';
      this.keyErrand.completedDay = this.day;
      this.keyErrand.completedOnTime = false;
      this.keyErrand.rewardPaid = false;
      this.mood = clamp(this.mood + 2);
      if (this.pinnedDest?.zoneId === 'food_street') {
        this.pinnedDest = null;
      }
      this.addLog(
        'Mình đến trả chìa khi đã qua 10:00. Chị Hoa đã đổi được tiền lẻ ở hàng bên. Chị cảm ơn mình, phần công 40.000đ đã lỡ hẹn.',
        'warn'
      );
      return { ok: true, onTime: false, money: 0 };
    }

    rollDailyWeatherAndEvent(rng = Math.random, allowWindfall = true) {
      const wr = rng();
      this.weather = wr < 0.28 ? 'rain' : (wr < 0.65 ? 'breeze' : 'clear');
      this.dailyEvent = null;

      if (this.day === 15) {
        /* Choice rewards happen only at the evening gathering. */
        this.dailyEvent = 'Tối nay 18:00–20:00: ghé Chị Hoa chọn nồi lẩu xóm trọ hoặc ca trông xe tối. Chưa cộng thưởng.';
        return { weather: this.weather, event: this.dailyEvent };
      }
      if (this.day === 25) {
        this.dailyEvent = this.debt <= 0 ? 'Đã sạch nợ. Ghé Chị Hoa hỏi việc mở quán mới trong tuần cuối.' : 'Còn 5 ngày tới hạn chốt. Có quan hệ tốt với Chị Hoa, hãy hỏi việc mở quán mới; nhớ chừa giờ trả nợ.';
        this.addLog(this.dailyEvent, 'warn');
        return { weather: this.weather, event: this.dailyEvent };
      }

      const er = rng();
      if (allowWindfall && er < 0.12) {
        this.changeCash(50000);
        this.mood = clamp(this.mood + 4);
        this.dailyEvent = 'Nhặt được 50.000đ ai đánh rơi đầu ngõ (+4 Tinh thần).';
        this.addLog(`Biến cố sáng sớm: ${this.dailyEvent}`, 'good');
      } else if (er < 0.24) {
        this.mood = clamp(this.mood + 8);
        this.dailyEvent = 'Mẹ ở quê gọi điện hỏi thăm dặn giữ gìn sức khỏe (+8 Tinh thần).';
        this.addLog(`Biến cố sáng sớm: ${this.dailyEvent}`, 'good');
      } else if (er < 0.34 && this.weather === 'rain') {
        this.mood = clamp(this.mood - 4);
        this.dailyEvent = 'Trời mưa phùn ẩm ướt phố cổ, đi lại ngoài đường hơi uể oải (-4 Tinh thần).';
        this.addLog(`Thời tiết: ${this.dailyEvent}`, 'warn');
      }
      return { weather: this.weather, event: this.dailyEvent };
    }

    equipOutfit(outfitId) {
      if (!this.hasOutfit(outfitId)) return { ok: false, reason: 'NOT_OWNED' };
      const def = CFG.OUTFIT_DEFS?.[outfitId];
      this.outfit = outfitId;
      this.addLog(`Mình thay sang ${def?.name || outfitId}.`, 'info');
      return { ok: true };
    }

    getGamblingIntelligenceEdge() {
      const intel = this.skills?.intelligence || 5;
      return Math.max(0, Math.min(1, (intel - 5) / 35));
    }

    getLuckyNumbersPreview() {
      const intel = this.skills?.intelligence || 5;
      if (intel < 10) return [];
      const seedBase = this.day * 7919 + intel * 31;
      const picks = new Set();
      let step = 1;
      while (picks.size < 3) {
        const val = Math.abs((seedBase * step * 17 + step * 53) % 100);
        picks.add(pad2(val));
        step++;
      }
      return [...picks];
    }

    getRingTossDexterityBonus() {
      const dex = this.skills?.dexterity || 5;
      return Math.max(0, Math.min(0.45, (dex - 5) * 0.025));
    }

    // ==================== VITAL SAFETY GATES (NO BLIND COLLAPSE) ====================
    checkVitalGate(kind = 'job', jobId = null) {
      if (this.isGameOver()) {
        return { ok: false, code: 'GAME_OVER', title: 'Đã kết thúc', message: 'Hành trình 30 ngày đã khép lại.' };
      }
      const job = jobId ? CFG.JOB_DEFS[jobId] : null;
      const reqStam = kind === 'job' && job ? job.staminaCost : (kind === 'workout' ? 12 : 10);

      if (this.stamina < reqStam || this.stamina <= 12) {
        return {
          ok: false,
          code: 'LOW_STAMINA',
          title: '⚡ Thể lực đã cạn, không thể cố thêm!',
          message: `Thể lực hiện tại (${this.stamina}/100) quá thấp${job ? ` so với mức cần (${job.staminaCost}) của nghề ${job.name}` : ''}. Làm cố sẽ ngất xỉu tốn tiền trạm xá! Hãy về Ngõ Trọ chợp mắt hoặc ngủ qua đêm trước.`,
          suggestions: ['home', 'eat']
        };
      }
      if (this.hunger <= 20) {
        return {
          ok: false,
          code: 'LOW_HUNGER',
          title: '🍚 Bụng đói cồn cào, hoa mắt rồi!',
          message: `Độ no chỉ còn ${this.hunger}/100. Không thể ${kind === 'game' ? 'ngồi sới' : 'lao động'} khi bụng rỗng tuếch — hãy ghé Quán Cơm Bình Dân (Khu 2) hoặc Xe Bánh Mì (Khu 3) ăn lót dạ ngay!`,
          suggestions: ['eat', 'home']
        };
      }
      if (this.health <= 25) {
        return {
          ok: false,
          code: 'LOW_HEALTH',
          title: '❤️ Sức khỏe suy nhược nguy hiểm!',
          message: `Sức khỏe chỉ còn ${this.health}/100. Hãy sang Nhà Thuốc Chợ Hôm (Khu 6) mua thuốc bổ / băng bó hoặc về phòng trọ nghỉ ngơi hồi sức.`,
          suggestions: ['clinic', 'home']
        };
      }
      if (this.mood <= 15) {
        return {
          ok: false,
          code: 'LOW_MOOD',
          title: '😞 Tinh thần quá căng thẳng & mệt mỏi!',
          message: `Tinh thần chỉ còn ${this.mood}/100. Minh cần giải tỏa đầu óc trước: ngồi Ghế Đá Công Viên (Khu 7 miễn phí), uống Trà Đá (Khu 2), nói chuyện với mọi người hoặc về nghỉ ngơi.`,
          suggestions: ['park', 'home']
        };
      }
      return { ok: true };
    }

    markStorySeen(storyId) {
      if (!storyId) return;
      if (!Array.isArray(this.flags.seenStories)) this.flags.seenStories = [];
      if (!this.flags.seenStories.includes(storyId)) {
        this.flags.seenStories.push(storyId);
      }
    }

    hasSeenStory(storyId) {
      return Array.isArray(this.flags.seenStories) && this.flags.seenStories.includes(storyId);
    }

    // ==================== M1.5: 8 JOBS ELIGIBILITY & RISK ====================
    getShiftConditions(jobId) {
      return global.NobodyDebtArc?.conditions(this, jobId) || { rain: false, extraStamina: 0, restDays: 0 };
    }

    canDoJob(jobId) {
      const job = CFG.JOB_DEFS[jobId];
      if (!job) return { ok: false, reasons: ['Công việc không tồn tại.'] };
      const reasons = [];
      if (this.day < this.statuses.workRestUntilDay) {
        reasons.push(`Cần dưỡng thương đến sáng ngày ${this.statuses.workRestUntilDay} mới nhận ca được.`);
      }
      const r = job.req || {};

      if (r.health && this.health < r.health) {
        reasons.push(`Cần Sức khỏe >= ${r.health}`);
      }
      if (r.hygiene && this.hygiene < r.hygiene) {
        reasons.push(`Người đang bẩn, cần tắm giặt (Sạch sẽ >= ${r.hygiene})`);
      }
      if (r.bike && !this.hasBike()) {
        reasons.push('Cần thuê hoặc mua Xe máy');
      }

      if (job.reqMode === 'any') {
        const hasSkill = r.craft && this.skills.craft >= r.craft;
        const hasCert = r.cert && this.certificates[r.cert];
        if (!hasSkill && !hasCert) {
          reasons.push(`Cần Kỹ thuật >= ${r.craft} hoặc ${CFG.CERTIFICATES[r.cert]?.name}`);
        }
      } else {
        if (r.physical && this.skills.physical < r.physical) reasons.push(`Cần Thể chất >= ${r.physical}`);
        if (r.social && this.skills.social < r.social) reasons.push(`Cần Giao tiếp >= ${r.social}`);
        if (r.craft && this.skills.craft < r.craft) reasons.push(`Cần Kỹ thuật >= ${r.craft}`);
        if (r.logistics && this.skills.logistics < r.logistics) reasons.push(`Cần Vận hành >= ${r.logistics}`);
        if (r.cert && !this.certificates[r.cert]) reasons.push(`Cần có ${CFG.CERTIFICATES[r.cert]?.name}`);
      }

      return { ok: reasons.length === 0, reasons };
    }

    previewJobPay(jobId, performanceRatio = 1) {
      const job = CFG.JOB_DEFS[jobId];
      const skillVal = this.skills[job.skillKey] || 5;
      const skillBonus = 1 + Math.min(0.45, skillVal * 0.008);

      // Dexterity boosts hands-on jobs; Intelligence boosts analytical jobs; Outfit boosts service jobs
      const dexJobs = ['scrap', 'barista', 'mechanic', 'mason'];
      const intJobs = ['parking', 'shipper', 'mechanic', 'waiter'];
      const serviceJobs = ['waiter', 'barista', 'flyer', 'parking'];

      const dexBonus = dexJobs.includes(jobId) ? Math.min(0.25, Math.max(0, (this.skills.dexterity || 5) - 5) * 0.01) : 0;
      const intBonus = intJobs.includes(jobId) ? Math.min(0.2, Math.max(0, (this.skills.intelligence || 5) - 5) * 0.01) : 0;
      const outfitDef = CFG.OUTFIT_DEFS?.[this.outfit] || CFG.OUTFIT_DEFS?.workwear;
      const outfitBonus = (serviceJobs.includes(jobId) && outfitDef) ? (outfitDef.payBonusMult || 0) : 0;

      const injuredPenalty = this.statuses.injured > 0 ? 0.8 : 1.0;
      const gamblerPenalty = this.statuses.gamblerRush > 0 ? 0.92 : 1.0;

      const perf = Math.max(0.3, Math.min(1.3, performanceRatio));
      const skillMult = Math.min(job.tier === 3 ? CFG.HIGH_TIER_PAY_MULT_CAP : Infinity, skillBonus + dexBonus + intBonus + outfitBonus);
      const pay = Math.round((job.basePay * perf * skillMult * injuredPenalty * gamblerPenalty) / 1000) * 1000;
      return { pay, job, perf, skillMult, conditionMult: injuredPenalty * gamblerPenalty, outfitDef };
    }

    resolveJobShift(jobId, performanceRatio = 1.0, triggeredRisk = false, context = {}) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      const check = this.canDoJob(jobId);
      if (!check.ok) return { ok: false, reason: 'REQUIREMENTS_NOT_MET', missing: check.reasons };

      const { pay: quotedPay, job, perf, skillMult, conditionMult, outfitDef } = this.previewJobPay(jobId, performanceRatio);
      let pay = quotedPay;
      const grossBeforeRisk = pay;
      let fine = 0;
      let healthDelta = 0;
      let moodDelta = -3;
      let repDelta = 1;
      let logText = `Mình xong ca ${job.name}. Cầm ${formatVND(pay)} tiền công, mình nhẩm xem còn thiếu bao nhiêu cho kỳ nợ.`;
      let tone = 'good';

      if (triggeredRisk && job.risk) {
        pay = Math.round((pay * (job.risk.payMult ?? 0.65)) / 1000) * 1000;
        fine = job.risk.fine || 0;
        healthDelta = job.risk.healthDelta || 0;
        moodDelta = job.risk.moodDelta || -8;
        repDelta = job.risk.repDelta || 0;
        if (job.risk.type === 'injury') {
          this.statuses.injured = Math.max(this.statuses.injured, 2);
        }
        tone = 'danger';
        logText = `Ca ${job.name} hôm nay vấp chuyện: ${job.risk.label}. Mình nhận ${formatVND(pay)} tiền công${fine ? `, phải đền ${formatVND(fine)}` : ''}.`;
      }

      // A missed delivery costs commission, never invented property damage.
      if (context.outcome?.delivery) {
        const d = context.outcome.delivery;
        triggeredRisk = d.late > 0 || d.undelivered > 0;
        pay = Math.round(grossBeforeRisk * (d.onTime + d.late * 0.55) / 2 / 1000) * 1000;
        fine = 0;
        moodDelta = triggeredRisk ? -6 : -3;
        logText = `Ca ${job.name}: đúng hẹn ${d.onTime}, muộn ${d.late}, chưa giao ${d.undelivered}. Công ${formatVND(pay)}, đền 0đ.`;
      }
      if (context.mode === 'private' && context.outcome?.delivery?.onTime > 0) { pay += 50000; logText += ' Wave chính chủ: thêm 50.000đ đơn riêng.'; }
      if (context.outcome?.work) logText += ` Hoàn thành ${context.outcome.work.completed}/${context.outcome.work.total}, chất lượng ${Math.round(context.outcome.work.quality / context.outcome.work.total * 100)}%.`;
      if (context.outcome?.partsCost) { fine += context.outcome.partsCost; logText += ` Phụ tùng đã chọn: ${formatVND(context.outcome.partsCost)}.`; }
      const netMoney = pay - fine;
      logText += ` Thực nhận ${formatVND(netMoney)}.`;
      const hygieneDelta = -Math.round((job.hygieneCost || 8) * (outfitDef?.hygieneDrainMult ?? 1));
      const fatigue = context.conditions;
      const restDays = fatigue?.restDays || 0;
      const injuredGained = Boolean(restDays || (triggeredRisk && job.risk?.type === 'injury'));
      if (fatigue?.rain) logText += ' Làm ngoài mưa hao thêm 4 thể lực.';
      if (restDays) {
        this.statuses.workRestUntilDay = this.day + restDays + 1;
        this.statuses.injured = Math.max(this.statuses.injured, restDays + 1);
        healthDelta -= 5;
        tone = 'danger';
        logText += ` Mình ráng quá nên đau ${fatigue.injury}. Cần dưỡng thương đến sáng ngày ${this.statuses.workRestUntilDay}.`;
      }
      const skillDelta = { [job.skillKey]: triggeredRisk ? 1 : job.skillGain };
      if (job.secondarySkillKey && job.secondarySkillGain) {
        skillDelta[job.secondarySkillKey] = triggeredRisk ? 1 : job.secondarySkillGain;
      }
      if (!triggeredRisk && job.extraSkillDelta) {
        for (const [ek, ev] of Object.entries(job.extraSkillDelta)) {
          skillDelta[ek] = (skillDelta[ek] || 0) + ev;
        }
      }

      this.stats.shiftsAttempted = (this.stats.shiftsAttempted || 0) + 1;
      this.stats.jobAttemptCounts = this.stats.jobAttemptCounts || {};
      this.stats.jobAttemptCounts[jobId] = (this.stats.jobAttemptCounts[jobId] || 0) + 1;
      if (this.stats.firstShiftClean === null || this.stats.firstShiftClean === undefined) {
        this.stats.firstShiftClean = !triggeredRisk && !context.outcome?.parking?.timedOut && context.outcome?.work?.clean !== false;
      }
      if (jobId === 'parking') {
        this.stats.lastParkingOutcome = triggeredRisk ? 'mistake' : (context.outcome?.parking?.timedOut ? 'timeout' : (context.outcome?.parking?.checked ? 'checked' : 'clean'));
      }
      this.stats.lastShift = {
        jobId,
        jobName: job.name,
        pay,
        fine,
        netMoney,
        triggeredRisk,
        injuredGained,
        outcome: context.outcome || null,
        day: this.day,
        hour: this.hour
      };
      this.stats.totalEarned = (this.stats.totalEarned || 0) + Math.max(0, netMoney);
      this.stats.todaySummary = triggeredRisk
        ? `làm ca ${job.name} nhưng bị sự cố`
        : `hoàn thành ca ${job.name}`;

      if (context.outcome?.parking?.timedOut) this.stats.todaySummary = `ca trông xe có ${context.outcome.parking.timedOut} khách bỏ lượt, không có tiền đền nếu không làm trầy xe`;

      // Ensure fine never causes NO_MONEY block inside job resolution
      if (this.money + netMoney < 0) {
        const deficit = -(this.money + netMoney);
        this.changeCash(-this.money);
        this.debt += deficit;
        this.addLog(`Mình không đủ tiền đền sự cố, phải ghi thêm ${formatVND(deficit)} vào sổ nợ!`, 'danger');
        const res = this.applyAction({
          hours: context.outcome?.hours || job.hours,
          moneyDelta: 0,
          staminaDelta: -job.staminaCost - (fatigue?.extraStamina || 0),
          hungerDelta: -job.hungerCost,
          hygieneDelta,
          healthDelta,
          moodDelta,
          reputationDelta: repDelta,
          skillDelta,
          logText,
          tone
        });
        return { ...res, pay, fine, netMoney, triggeredRisk, injuredGained, restDays, injury: fatigue?.injury, breakdown: { base: job.basePay, skillMult: Number(skillMult.toFixed(3)), perf, conditionMult, gross: grossBeforeRisk, lost: grossBeforeRisk - pay, fine } };
      }

      if (!triggeredRisk && !context.outcome?.parking?.timedOut && context.outcome?.work?.clean !== false) {
        this.stats.shiftsCompleted = (this.stats.shiftsCompleted || 0) + 1;
        this.stats.jobCounts = this.stats.jobCounts || {};
        this.stats.jobCounts[jobId] = (this.stats.jobCounts[jobId] || 0) + 1;
      }

      const res = this.applyAction({
        hours: context.outcome?.hours || job.hours,
        moneyDelta: netMoney,
        staminaDelta: -job.staminaCost - (fatigue?.extraStamina || 0),
        hungerDelta: -job.hungerCost,
        hygieneDelta,
        healthDelta,
        moodDelta,
        reputationDelta: repDelta,
        skillDelta,
        logText,
        tone
      });

      return { ...res, pay, fine, netMoney, triggeredRisk, injuredGained, restDays, injury: fatigue?.injury, breakdown: { base: job.basePay, skillMult: Number(skillMult.toFixed(3)), perf, conditionMult, gross: grossBeforeRisk, lost: grossBeforeRisk - pay, fine } };
    }

    // ==================== LOTTERY (LÔ ĐỀ) & FOLK GAMES ====================
    buyLottery(type, number, stakeOrPoints) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      if (this.hour >= CFG.LOTTERY_CONFIG.CUTOFF_HOUR) {
        return { ok: false, reason: 'PAST_CUTOFF' };
      }

      const numStr = pad2(number);
      if (type === 'lo') {
        const pts = Math.floor(stakeOrPoints);
        if (pts < 1 || pts > CFG.LOTTERY_CONFIG.LO_MAX_POINTS) return { ok: false, reason: 'INVALID_POINTS' };
        const cost = pts * CFG.LOTTERY_CONFIG.LO_PRICE_PER_POINT;
        if (this.money < cost) return { ok: false, reason: 'NO_MONEY' };
        this.changeCash(-cost);
        this.gambledToday = true;
        this.pendingLottery.push({ type: 'lo', number: numStr, points: pts, cost });
        this.addLog(`Mình ghi con Lô ${numStr} (${pts} điểm = ${formatVND(cost)}), chờ 19:00 mở thưởng.`, 'info');
        return { ok: true, cost };
      }

      if (type === 'de') {
        const stake = Math.floor(stakeOrPoints);
        if (stake < CFG.LOTTERY_CONFIG.DE_MIN_STAKE || stake > CFG.LOTTERY_CONFIG.DE_MAX_STAKE) {
          return { ok: false, reason: 'INVALID_STAKE' };
        }
        if (this.money < stake) return { ok: false, reason: 'NO_MONEY' };
        this.changeCash(-stake);
        this.gambledToday = true;
        this.pendingLottery.push({ type: 'de', number: numStr, stake, cost: stake });
        this.addLog(`Mình ghi con Đề ${numStr} (${formatVND(stake)}), chờ 19:00 mở thưởng.`, 'info');
        return { ok: true, cost: stake };
      }

      return { ok: false, reason: 'INVALID_TYPE' };
    }

    resolveDailyLottery(rng = Math.random) {
      this.lotteryDrawnToday = true;
      if (this.pendingLottery.length === 0) return null;

      const prizes = [];
      for (let i = 0; i < CFG.LOTTERY_CONFIG.TOTAL_PRIZES; i++) {
        prizes.push(pad2(Math.floor(rng() * 100)));
      }

      // Intelligence edge: "Soi cầu" gently improves odds on missed tickets when intelligence >= 8
      const edge = this.getGamblingIntelligenceEdge();
      if (edge > 0) {
        for (const ticket of this.pendingLottery) {
          if (ticket.type === 'lo' && !prizes.includes(ticket.number) && rng() < edge * 0.14) {
            const slot = 1 + Math.floor(rng() * (prizes.length - 1));
            prizes[slot] = ticket.number;
          } else if (ticket.type === 'de' && prizes[0] !== ticket.number && rng() < edge * 0.03) {
            prizes[0] = ticket.number;
          }
        }
      }

      const special = prizes[0];
      let totalWon = 0;

      for (const ticket of this.pendingLottery) {
        if (ticket.type === 'de' && ticket.number === special) {
          totalWon += ticket.stake * CFG.LOTTERY_CONFIG.DE_PAYOUT_MULT;
        } else if (ticket.type === 'lo') {
          const hits = prizes.filter((p) => p === ticket.number).length;
          if (hits > 0) {
            totalWon += hits * ticket.points * CFG.LOTTERY_CONFIG.LO_PAYOUT_PER_HIT;
          }
        }
      }

      if (totalWon > 0) {
        this.changeCash(totalWon);
        this.mood = clamp(this.mood + (totalWon >= 500000 ? 22 : 12));
        this.gambleStreak++;
        if (totalWon >= 500000 || this.gambleStreak >= 3) {
          this.statuses.gamblerRush = Math.min(3, this.statuses.gamblerRush + 1);
        }
        this.addLog(`KQXS 19h (ĐB: ${special}): Mình trúng ${formatVND(totalWon)}!`, 'good');
      } else {
        this.mood = clamp(this.mood - 6);
        this.gambleStreak++;
        if (this.gambleStreak >= 3) {
          this.statuses.gamblerRush = Math.min(3, this.statuses.gamblerRush + 1);
        }
        this.addLog(`KQXS 19h (ĐB: ${special}): Mình mất hết tiền ghi lô đề hôm nay.`, 'warn');
      }

      this.lastLotteryResult = { day: this.day, special, prizes, totalWon };
      this.pendingLottery = [];
      return this.lastLotteryResult;
    }

    playBauCua(bets, rng = Math.random) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      const totalStake = Object.values(bets || {}).reduce((s, v) => s + Math.max(0, v), 0);
      if (totalStake <= 0) return { ok: false, reason: 'NO_BET' };
      if (this.money < totalStake) return { ok: false, reason: 'NO_MONEY' };

      const mascots = CFG.BAU_CUA_MASCOTS;
      const dice = [
        mascots[Math.floor(rng() * mascots.length)],
        mascots[Math.floor(rng() * mascots.length)],
        mascots[Math.floor(rng() * mascots.length)]
      ];

      // Intelligence edge: reading bowl shake can catch 1 die when losing
      const edge = this.getGamblingIntelligenceEdge();
      const betMascots = Object.entries(bets).filter(([, s]) => s > 0).map(([m]) => m);
      const anyHit = dice.some((d) => betMascots.includes(d));
      let readTell = false;
      if (!anyHit && edge > 0 && betMascots.length > 0 && rng() < edge * 0.18) {
        dice[2] = betMascots[0];
        readTell = true;
      }

      let returned = 0;
      for (const [m, stake] of Object.entries(bets)) {
        if (stake <= 0) continue;
        const matches = dice.filter((d) => d === m).length;
        if (matches > 0) {
          returned += stake + stake * matches;
        }
      }

      const net = returned - totalStake;
      this.gambledToday = true;
      this.gambleStreak++;
      if (this.gambleStreak >= 3 && rng() >= edge * 0.4) {
        this.statuses.gamblerRush = Math.min(3, this.statuses.gamblerRush + 1);
      }

      this.applyAction({
        hours: 1,
        moneyDelta: net,
        moodDelta: net > 0 ? 8 : -5,
        logText: net >= 0
          ? `Sới Bầu Cua (${dice.join(' - ')})${readTell ? ' [Đọc vị]' : ''}: Lãi ${formatVND(net)}!`
          : `Sới Bầu Cua (${dice.join(' - ')}): Thua ${formatVND(-net)}.`,
        tone: net >= 0 ? 'good' : 'warn'
      });

      return { ok: true, dice, totalStake, returned, net, readTell };
    }

    playTaiXiu(side, stake, rng = Math.random) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      if (side !== 'tai' && side !== 'xiu') return { ok: false, reason: 'INVALID_SIDE' };
      const bet = Math.floor(stake);
      if (bet < 10000 || bet > 200000) return { ok: false, reason: 'INVALID_STAKE' };
      if (this.money < bet) return { ok: false, reason: 'NO_MONEY' };

      const rollDie = () => 1 + Math.floor(rng() * 6);
      const dice = [rollDie(), rollDie(), rollDie()];
      let sum = dice[0] + dice[1] + dice[2];
      let isTriple = dice[0] === dice[1] && dice[1] === dice[2];

      const isWin = (d) => {
        const s = d[0] + d[1] + d[2];
        const triple = d[0] === d[1] && d[1] === d[2];
        if (triple) return false;
        return side === 'tai' ? (s >= 11 && s <= 17) : (s >= 4 && s <= 10);
      };

      const edge = this.getGamblingIntelligenceEdge();
      let readTell = false;
      if (!isWin(dice) && edge > 0 && rng() < edge * 0.16) {
        dice[2] = side === 'tai' ? 6 : 1;
        if (dice[0] === dice[1] && dice[1] === dice[2]) {
          dice[2] = side === 'tai' ? 5 : 2;
        }
        sum = dice[0] + dice[1] + dice[2];
        isTriple = dice[0] === dice[1] && dice[1] === dice[2];
        readTell = true;
      }

      const won = isWin(dice);
      const net = won ? bet : -bet;
      this.gambledToday = true;
      this.gambleStreak++;
      if (this.gambleStreak >= 3 && rng() >= edge * 0.4) {
        this.statuses.gamblerRush = Math.min(3, this.statuses.gamblerRush + 1);
      }

      const labelSide = side === 'tai' ? 'Tài' : 'Xỉu';
      this.applyAction({
        hours: 1,
        moneyDelta: net,
        moodDelta: won ? 8 : -5,
        logText: won
          ? `Tài Xỉu [${labelSide}] (${dice.join('+')} = ${sum})${readTell ? ' [Bắt bài]' : ''}: Thắng ${formatVND(bet)}!`
          : `Tài Xỉu [${labelSide}] (${dice.join('+')} = ${sum}${isTriple ? ' BÃO' : ''}): Thua ${formatVND(bet)}.`,
        tone: won ? 'good' : 'warn'
      });

      return { ok: true, side, dice, sum, isTriple, won, net, readTell };
    }

    playRingToss(hits = 0, longestStreak = 0) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      if (this.money < CFG.RING_TOSS_COST) return { ok: false, reason: 'NO_MONEY' };

      const prizeTable = [0, 35000, 85000, 190000];
      const clampedHits = Math.max(0, Math.min(3, Math.floor(hits)));
      const combo = Math.min(clampedHits, Math.max(0, Math.floor(longestStreak) || 0));
      const comboBonus = combo >= 2 ? (combo - 1) * 10000 : 0;
      const prize = prizeTable[clampedHits] + comboBonus;
      const net = prize - CFG.RING_TOSS_COST;

      this.applyAction({
        hours: 1,
        moneyDelta: net,
        moodDelta: clampedHits > 0 ? clampedHits * 4 : -3,
        skillDelta: clampedHits > 0 ? { dexterity: 1 } : null,
        logText: clampedHits > 0
          ? `Mình ném trúng ${clampedHits}/3 chai và nhận ${formatVND(prize)}${comboBonus ? `, gồm ${formatVND(comboBonus)} thưởng chuỗi` : ''}.`
          : 'Mình trượt cả 3 vòng, mất 15.000đ tiền vé.',
        tone: net > 0 ? 'good' : 'warn'
      });

      return { ok: true, hits: clampedHits, prize, net, comboBonus };
    }

    // ==================== NIGHTLIFE (NGÕ ĐÈN MỜ - PG-13 STRESS RELIEF) ====================
    visitNightlife(serviceId) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      const svc = CFG.NIGHTLIFE_SERVICES[serviceId];
      if (!svc) return { ok: false, reason: 'INVALID_SERVICE' };
      if (this.hour < svc.openHour) return { ok: false, reason: 'CLOSED_DAYTIME' };
      if (this.money < svc.cost) return { ok: false, reason: 'NO_MONEY' };

      this.flags.nightlifeVisits++;
      this.statuses.gamblerRush = 0; // Night relaxation also snaps obsession slightly

      return this.applyAction({
        hours: svc.hours,
        moneyDelta: -svc.cost,
        moodDelta: svc.moodDelta,
        staminaDelta: svc.staminaDelta,
        hungerDelta: svc.hungerDelta,
        reputationDelta: svc.repDelta,
        logText: `Mình ghé ${svc.name} ở Ngõ Đèn Mờ, hết ${formatVND(svc.cost)}. Đầu óc nhẹ đi một chút (+${svc.moodDelta} Tinh thần).`,
        tone: 'info'
      });
    }

    resolveNightAlleyOffer(choice) {
      if (this.isGameOver() || this.hour < 18 || this.flags.nightAlleyChoice) return { ok: false };
      if (choice !== 'hand_out' && choice !== 'decline') return { ok: false };
      if (choice === 'hand_out' && !this.checkVitalGate('game').ok) return { ok: false };
      this.flags.nightAlleyChoice = choice;
      return this.applyAction(choice === 'hand_out' ? {
        hours: 1, moneyDelta: 80000, staminaDelta: -8, reputationDelta: -2,
        logText: 'Mình nhận 80.000đ để phát tờ mời vào sới. Gặp người quen, mình gấp vội xấp giấy lại cũng đã muộn.'
      } : {
        moodDelta: 4,
        logText: 'Mình trả lại xấp giấy mời. Linh kéo ghế ra, hai đứa ngồi một lát rồi mình về.'
      });
    }

    relaxAtPark(kind = 'bench') {
      if (kind === 'workout') {
        return this.applyAction({
          hours: 1,
          staminaDelta: -10,
          hungerDelta: -6,
          hygieneDelta: -8,
          healthDelta: 3,
          moodDelta: 4,
          skillDelta: { physical: 2 },
          logText: 'Mình tập xà bên hồ. Lúc buông tay, vai đã bớt cứng (+2 Thể chất).',
          tone: 'good'
        });
      }
      if (kind === 'chess' || kind === 'chess_puzzle') {
        if (this.isGameOver()) return { ok: false };
        const solved = kind === 'chess_puzzle' && !this.flags.chessPuzzleSolved;
        if (solved) this.flags.chessPuzzleSolved = true;
        return this.applyAction({
          hours: 1,
          moodDelta: 5,
          skillDelta: { intelligence: solved ? 3 : 2 },
          logText: solved ? 'Mình tìm được nước chiếu bí và nghe các cụ giải thế (+3 Thông minh).'
            : 'Mình ngồi xem các cụ đánh cờ, học được cách nhịn một nước để chờ thời (+2 Thông minh).',
          tone: 'good'
        });
      }
      // Sitting on park bench clears gamblerRush
      this.statuses.gamblerRush = Math.max(0, this.statuses.gamblerRush - 1);
      return this.applyAction({
        hours: 1,
        staminaDelta: 4,
        moodDelta: 7,
        logText: 'Mình tựa lưng vào ghế đá. Nhìn mặt hồ một lúc, những con số trong đầu mới chịu lắng xuống.',
        tone: 'good'
      });
    }

    payDebt(amount) {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      const pay = Math.min(Math.floor(amount), this.money, this.debt);
      if (pay <= 0) return { ok: false, reason: 'INVALID_AMOUNT' };

      this.changeCash(-pay, true);
      this.debt -= pay;
      this.weeklyPaid += pay;
      this.totalDebtPaid += pay;

      const moodBoost = Math.max(2, Math.floor(pay / 400000) * 3);
      this.mood = clamp(this.mood + moodBoost);
      this.reputation = clamp(this.reputation + 2);
      this.addLog(`Mình nộp ${formatVND(pay)} vào Sổ Nợ. Còn ${formatVND(this.debt)} phải trả.`, 'good');

      if (this.debt <= 0) {
        this.debt = 0;
        this.addLog('Mình trả sạch nợ rồi. Phần kiếm được từ giờ đến hết ngày 30 có thể dành cho mình và mẹ.', 'good');
      }
      return { ok: true, paid: pay };
    }

    setLodgingTier(tierId) {
      const tier = CFG.LODGING_TIERS[tierId];
      if (!tier) return false;
      this.lodgingTier = tierId;
      this.addLog(`Mình dọn sang ${tier.name}, ${formatVND(tier.rentPerNight)} mỗi đêm.`, 'info');
      return true;
    }

    restAtLodging() {
      if (this.isGameOver()) return { ok: false, reason: 'GAME_OVER' };
      const tier = CFG.LODGING_TIERS[this.lodgingTier] || CFG.LODGING_TIERS[1];
      const stamGain = 18 + (tier.id * 6);
      const moodGain = 4 + (tier.id * 2);
      return this.applyAction({
        hours: 2,
        staminaDelta: stamGain,
        moodDelta: moodGain,
        healthDelta: tier.id >= 2 ? 3 : 0,
        logText: `Mình chợp mắt ở ${tier.name} hai tiếng. Lúc tỉnh dậy đã đỡ rã rời (+${stamGain} Thể lực, +${moodGain} Tinh thần).`,
        tone: 'good'
      });
    }

    getNightStay() {
      const bikeRent = this.vehicle === 'rented_bike' && this.money >= CFG.VEHICLE_DEFS.rented_bike.rentPerNight
        ? CFG.VEHICLE_DEFS.rented_bike.rentPerNight : 0;
      const selected = CFG.LODGING_TIERS[this.lodgingTier] || CFG.LODGING_TIERS[0];
      const tier = this.money - bikeRent < selected.rentPerNight ? CFG.LODGING_TIERS[0] : selected;
      return { tier, bikeRent, total: bikeRent + tier.rentPerNight, fallback: tier.id !== selected.id };
    }

    sleep(forcedExhausted = false) {
      if (this.isGameOver()) return { ok: false };

      if (!this.lotteryDrawnToday && this.pendingLottery.length > 0) {
        this.resolveDailyLottery();
      }

      const stay = this.getNightStay();
      const cashBeforeNightFees = this.money;
      // Charge nightly bike rental if active
      if (this.vehicle === 'rented_bike') {
        const bikeRent = CFG.VEHICLE_DEFS.rented_bike.rentPerNight;
        if (this.money >= bikeRent) {
          this.changeCash(-bikeRent);
        } else {
          this.vehicle = 'none';
          this.addLog('Mình thiếu 60.000đ tiền thuê qua đêm nên phải trả xe.', 'warn');
        }
      }

      const tier = stay.tier;
      if (stay.fallback) {
        this.addLog('Mình thiếu tiền đóng trọ đêm nay, đành ra ghế đá ngủ tạm.', 'warn');
      } else if (tier.rentPerNight > 0) {
        this.changeCash(-tier.rentPerNight);
      }

      this.addLog(`Phí qua đêm: ${formatVND(cashBeforeNightFees - this.money)} (trọ ${formatVND(tier.rentPerNight)}, thuê xe ${formatVND(cashBeforeNightFees - this.money - tier.rentPerNight)}). Mình còn ${formatVND(this.money)} trong túi.`, 'info');

      const recoveryMult = (forcedExhausted || this.hunger < 20) ? 0.65 : 1.0;
      this.stamina = clamp(this.stamina + Math.round(tier.staminaRecover * recoveryMult));
      this.health = clamp(this.health + tier.healthDelta);
      this.mood = clamp(this.mood + tier.moodDelta - (forcedExhausted ? 5 : 0));
      this.hunger = clamp(this.hunger - 12);
      this._recordCare();
      this.hygiene = clamp(this.hygiene - (tier.id === 0 ? 14 : 6));

      // Tick status effects overnight
      if (this.statuses.injured > 0) {
        this.health = clamp(this.health - 4);
        this.statuses.injured--;
        if (this.statuses.injured === 0) {
          this.addLog('Vết thương của mình đã lành.', 'good');
        }
      }
      if (this.statuses.gamblerRush > 0 && !this.gambledToday) {
        this.mood = clamp(this.mood - 6);
        this.addLog('Cơn "say máu đỏ đen" làm tâm trí bứt rứt (-6 Tinh thần).', 'warn');
      }

      this._checkVitalCollapse();
      if (this.isGameOver()) return { ok: true, ended: true, nightStay: stay };

      // Weekly debt checkpoint
      if (CFG.WEEKLY_CHECK_DAYS.includes(this.day) && this.debt > 0) {
        if (this.weeklyPaid >= CFG.WEEKLY_MIN_PAYMENT) {
          this.addLog(`Ngày ${this.day}, mình đã góp đủ ${formatVND(this.weeklyPaid)}. Dì Liên đã nhận tiền đúng hẹn.`, 'good');
        } else {
          this.campaign.lastDebtFailure = { missing: Math.min(this.debt, CFG.WEEKLY_MIN_PAYMENT - this.weeklyPaid), strike: this.flags.overdueStrikes + 1, cash: this.money };
          this.flags.overdueStrikes++;
          this.debt += CFG.OVERDUE_PENALTY_DEBT;
          this.mood = clamp(this.mood - 24);
          this.health = clamp(this.health - 12);
          this.addLog(
            `Mình lỡ kỳ nợ ngày ${this.day}, chưa nộp ${formatVND(this.campaign.lastDebtFailure.missing)} dù còn ${formatVND(this.money)} trong túi! Người thu nợ tìm tới đầu ngõ. Khoản nợ cộng thêm ${formatVND(CFG.OVERDUE_PENALTY_DEBT)} tiền lãi (lỡ ${this.flags.overdueStrikes}/${CFG.MAX_OVERDUE_STRIKES} kỳ).`,
            'danger'
          );
          if (this.flags.overdueStrikes >= CFG.MAX_OVERDUE_STRIKES) {
            this.flags.ending = 'DEBT_CRUSHED';
            return { ok: true, ended: true, nightStay: stay };
          }
          this._checkVitalCollapse();
          if (this.isGameOver()) return { ok: true, ended: true, nightStay: stay };
        }
        this.weeklyPaid = 0;
      }

      if (this.day >= CFG.MAX_DAYS) {
        if (this.debt <= 0) {
          if ((this.money >= 5000000 && this.lodgingTier >= 2) || this.money >= 12000000) {
            this.flags.ending = 'TURNAROUND_KING';
            this.addLog('Hết 30 ngày, mình trả xong nợ và dành được vốn để trụ lại Hà Nội.', 'good');
          } else if (
            (this.vehicle === 'owned_bike' || this.outfit === 'vest_turnaround') &&
            (this.skills.craft >= 18 || this.skills.logistics >= 18)
          ) {
            this.flags.ending = 'PROUD_CRAFTSMAN';
            this.addLog('Hết 30 ngày, mình trả sạch nợ và tự gây dựng được tay nghề.', 'good');
          } else {
            this.flags.ending = 'DEBT_FREE_SURVIVOR';
            this.addLog('Hết 30 ngày, mình đã trả hết nợ cho gia đình và có thể tiếp tục đi học.', 'good');
          }
        } else if (this.campaign.debtArc?.extension) {
          this.flags.ending = 'DEBT_EXTENDED';
          this.addLog(`Dì Liên và Bà Tâm đã ký lịch mới: trả ${formatVND(this.debt)} còn lại vào ngày 37.`, 'info');
        } else {
          this.flags.ending = 'TIME_UP_DEBT';
          this.addLog(`Mình hết hạn 30 ngày mà còn nợ ${formatVND(this.debt)}. Chưa thể thoát vòng xoáy nợ nần.`, 'danger');
        }
        return { ok: true, ended: true, nightStay: stay };
      }

      const fullHealthyDay = this.dayLedger.clean && !this.dayLedger.partial;
      this.careStreak = fullHealthyDay ? this.careStreak + 1 : 0;
      const careBonus = this.careStreak > 0 && this.careStreak % 3 === 0;
      this.lastDaySummary = { ...this.dayLedger, careBonus };
      this.dayLedger = { income: 0, spending: 0, debtPaid: 0, clean: true, partial: false };
      this.flags.morningSummaryPending = true;
      this.stats.yesterdaySummary = this.stats.todaySummary || 'nghỉ ngơi và làm quen xóm trọ';
      this.stats.todaySummary = null;
      this.day += 1;
      if (this.keyErrand.status === 'accepted' && this.day > this.keyErrand.dueDay) this.keyErrand.status = 'missed';
      this.hour = CFG.START_HOUR;
      this.lotteryDrawnToday = false;
      this.gambledToday = false;
      this.talkedNpcsToday = [];
      this.rollDailyWeatherAndEvent(Math.random, this.day >= 3);
      if (careBonus) {
        this.mood = clamp(this.mood + 5);
        this.addLog('Mình đã giữ sức suốt ba ngày liền. Sáng nay thấy nhẹ lòng hơn (+5 Tinh thần).', 'good');
      }

      let morningHook = null;
      if (this.keyErrand?.status === 'accepted' && this.day === this.keyErrand.dueDay) {
        morningHook = 'Sáng nay Chị Hoa đợi ở quán phở trước 10h (Khu 3 · giao chìa nhận 40.000đ).';
        this.addLog(morningHook, 'warn');
      } else if (['accepted', 'missed'].includes(this.keyErrand?.status) && this.day > this.keyErrand.dueDay) {
        morningHook = 'Đã qua hẹn giao chìa khóa cho Chị Hoa hôm qua — có dịp ghé quán phở Khu 3 gửi lại chìa cho chị nhé.';
        this.addLog(morningHook, 'warn');
      } else if (this.keyErrand?.status === 'declined' && this.keyErrand.declinedDay === this.day - 1) {
        morningHook = `Hôm qua mình ${this.stats.yesterdaySummary}. Sáng nay có thể tiếp tục cày việc ổn định hoặc trả bớt nợ đầu ngày.`;
        this.addLog(morningHook, 'info');
      } else if (this.day === 2 && (this.stats?.shiftsAttempted || 0) >= 1 && this.keyErrand?.status === 'none') {
        morningHook = `Hôm qua mình ${this.stats.yesterdaySummary}. Hôm nay ghé Khu 4 Bãi Xe nói chuyện với Anh Tuấn xem có việc gửi gắm nhé.`;
        this.addLog(morningHook, 'info');
      }
      const message = global.HanoiStory?.familyMessage(this);
      if (message) this.addLog(message, 'info');
      this.flags.morningBanner = [morningHook, message].filter(Boolean).join('\n\n') || null;

      this.addLog(`Mình ra ngõ vào sáng ngày ${this.day}. ${this.getWeatherLabel()}.`, 'info');
      return { ok: true, ended: false, morningHook: this.flags.morningBanner, nightStay: stay };
    }

    serialize() {
      return JSON.stringify({
        version: 6,
        dayLedger: this.dayLedger,
        lastDaySummary: this.lastDaySummary,
        careStreak: this.careStreak,
        activeShift: this.activeShift,
        campaign: this.campaign,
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
        hygiene: this.hygiene,
        reputation: this.reputation,
        lodgingTier: this.lodgingTier,
        vehicle: this.vehicle,
        outfit: this.outfit,
        ownedOutfits: [...this.ownedOutfits],
        skills: { ...this.skills },
        certificates: { ...this.certificates },
        statuses: { ...this.statuses },
        pendingLottery: this.pendingLottery,
        lotteryDrawnToday: this.lotteryDrawnToday,
        gambledToday: this.gambledToday,
        gambleStreak: this.gambleStreak,
        lastLotteryResult: this.lastLotteryResult,
        weather: this.weather,
        dailyEvent: this.dailyEvent,
        talkedNpcsToday: [...(this.talkedNpcsToday || [])],
        worldState: { ...(this.worldState || { zoneId: 'alley', playerX: 360 }) },
        pinnedDest: this.pinnedDest ? { ...this.pinnedDest } : null,
        keyErrand: { ...(this.keyErrand || {}) },
        stats: {
          ...this.stats,
          jobCounts: { ...(this.stats?.jobCounts || {}) },
          jobAttemptCounts: { ...(this.stats?.jobAttemptCounts || {}) }
        },
        quests: { ...(this.quests || {}) },
        flags: {
          ...this.flags,
          completedSideStories: [...(this.flags.completedSideStories || [])],
          seenStories: [...(this.flags.seenStories || [])]
        },
        logs: this.logs.slice(0, 40)
      });
    }

    loadState(jsonOrObj) {
      const data = typeof jsonOrObj === 'string' ? JSON.parse(jsonOrObj) : jsonOrObj;
      this.reset();
      if (!data || typeof data !== 'object') return;
      const scalarKeys = [
        'day', 'hour', 'money', 'debt', 'weeklyPaid', 'totalDebtPaid',
        'stamina', 'mood', 'hunger', 'health', 'hygiene', 'reputation', 'lodgingTier',
        'gambleStreak'
      ];
      for (const k of scalarKeys) {
        if (typeof data[k] === 'number' && Number.isFinite(data[k])) {
          this[k] = data[k];
        }
      }
      if (typeof data.vehicle === 'string') this.vehicle = data.vehicle;
      if (typeof data.weather === 'string') this.weather = data.weather;
      if (typeof data.dailyEvent === 'string' || data.dailyEvent === null) this.dailyEvent = data.dailyEvent;
      if (Array.isArray(data.talkedNpcsToday)) this.talkedNpcsToday = data.talkedNpcsToday;
      if (data.worldState && typeof data.worldState === 'object') {
        this.setWorldPosition(data.worldState.zoneId || 'alley', data.worldState.playerX ?? 360);
      } else if (typeof data.zoneId === 'string') {
        this.setWorldPosition(data.zoneId, data.playerX ?? 360);
      } else if ((data.day && data.day > 1) || (data.logs && data.logs.length > 1)) {
        // Legacy save without worldState: place cleanly in Ngõ Trọ or Phố Cổ
        this.setWorldPosition('alley', 360);
      }
      if (data.pinnedDest && typeof data.pinnedDest === 'object' && data.pinnedDest.zoneId) {
        this.setPinnedDest(data.pinnedDest);
      }
      if (data.keyErrand && typeof data.keyErrand === 'object') {
        Object.assign(this.keyErrand, data.keyErrand);
      }
      if (data.campaign && typeof data.campaign === 'object') {
        if (data.campaign.streetLife && typeof data.campaign.streetLife === 'object') this.campaign.streetLife = JSON.parse(JSON.stringify(data.campaign.streetLife));
        for (const k of ['sequence', 'privateDay', 'hotpot', 'goal', 'homeSupport', 'debtArc', 'lastDebtFailure']) if (data.campaign[k] !== undefined) this.campaign[k] = data.campaign[k];
        for (const k of ['broth', 'finale']) if (data.campaign[k]) Object.assign(this.campaign[k], data.campaign[k]);
        for (const k of ['receipts', 'memories']) if (Array.isArray(data.campaign[k])) this.campaign[k] = data.campaign[k].slice(-12);
      }
      if (data.activeShift && Number.isInteger(data.activeShift.id) && CFG.JOB_DEFS[data.activeShift.jobId]) this.activeShift = data.activeShift;
      if (data.stats && typeof data.stats === 'object') {
        const completed = data.stats.shiftsCompleted || 0;
        const attempted = Math.max(completed, data.stats.shiftsAttempted || 0);
        this.stats = {
          shiftsAttempted: attempted,
          shiftsCompleted: completed,
          jobCounts: { ...(data.stats.jobCounts || {}) },
          jobAttemptCounts: { ...(data.stats.jobAttemptCounts || data.stats.jobCounts || {}) },
          totalEarned: data.stats.totalEarned || 0,
          firstShiftClean: typeof data.stats.firstShiftClean === 'boolean' ? data.stats.firstShiftClean : (completed > 0 ? true : null),
          lastShift: data.stats.lastShift || null,
          lastParkingOutcome: data.stats.lastParkingOutcome || null,
          todaySummary: data.stats.todaySummary || null,
          yesterdaySummary: data.stats.yesterdaySummary || null
        };
      }
      if (data.quests && typeof data.quests === 'object') {
        this.quests = { ...data.quests };
      }
      if (typeof data.outfit === 'string' && CFG.OUTFIT_DEFS?.[data.outfit]) this.outfit = data.outfit;
      if (Array.isArray(data.ownedOutfits)) {
        const valid = data.ownedOutfits.filter((id) => Boolean(CFG.OUTFIT_DEFS?.[id]));
        this.ownedOutfits = valid.length ? [...new Set(['workwear', ...valid])] : ['workwear'];
      }
      if (typeof data.lotteryDrawnToday === 'boolean') this.lotteryDrawnToday = data.lotteryDrawnToday;
      if (typeof data.gambledToday === 'boolean') this.gambledToday = data.gambledToday;
      if (Array.isArray(data.pendingLottery)) this.pendingLottery = data.pendingLottery;
      if (data.lastLotteryResult) this.lastLotteryResult = data.lastLotteryResult;
      if (data.skills) Object.assign(this.skills, data.skills);
      if (data.certificates) Object.assign(this.certificates, data.certificates);
      if (data.statuses) Object.assign(this.statuses, data.statuses);
      // Recover saves from builds that healed the injury without clearing the work restriction.
      if (this.statuses.injured <= 0) this.statuses.workRestUntilDay = 0;
      if (data.flags) Object.assign(this.flags, data.flags);
      if (!Array.isArray(this.flags.completedSideStories)) this.flags.completedSideStories = [];
      if (!Array.isArray(this.flags.seenStories)) this.flags.seenStories = [];
      if (typeof this.flags.parkingPracticeDone !== 'boolean') {
        this.flags.parkingPracticeDone = (this.stats.jobAttemptCounts?.parking || 0) > 0;
      }
      if (data.dayLedger && typeof data.dayLedger === 'object') {
        for (const key of ['income', 'spending', 'debtPaid']) {
          if (Number.isFinite(data.dayLedger[key])) this.dayLedger[key] = Math.max(0, data.dayLedger[key]);
        }
        this.dayLedger.clean = data.dayLedger.clean === true;
        this.dayLedger.partial = data.dayLedger.partial === true;
      } else {
        this.dayLedger.partial = this.day !== 1 || this.hour !== CFG.START_HOUR;
      }
      this._recordCare();
      if (data.lastDaySummary && typeof data.lastDaySummary === 'object') this.lastDaySummary = data.lastDaySummary;
      if (Number.isInteger(data.careStreak) && data.careStreak >= 0) this.careStreak = data.careStreak;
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
  global.NobodyFormatClock = formatClock;
  global.NobodyGetDayPhase = getDayPhase;
})(typeof window !== 'undefined' ? window : globalThis);
