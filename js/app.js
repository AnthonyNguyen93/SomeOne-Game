(function (global) {
  'use strict';

  const Sim = global.NobodySim;
  const fmt = global.NobodyFormatVND;
  const CFG = global.NobodyConfig;
  const Story = global.HanoiStory || null;
  const Zones = global.HanoiZones;
  const World = global.HanoiWorld;
  const Npcs = global.HanoiNpcs;
  const Loader = global.HanoiSpriteLoader;
  const Soundscape = global.HanoiSoundscape;
  const Tier1Minigames = global.NobodyTier1Minigames;
  const Tier23Minigames = global.NobodyTier23Minigames;
  const ParkGambling = global.NobodyParkGambling;

  class NobodyApp {
    constructor() {
      this.sim = Sim.loadFromStorage() || new Sim();
      this.world = null;
      this.sound = Soundscape ? new Soundscape() : null;
      this.portraits = [];
      this._outfitPortraitCache = {};
      this.travelMode = 'walk';
      this._modalCleanup = null;
      this._debtPrompts = new Set();
    }

    init() {
      this.elDay = document.getElementById('hud-day');
      this.elClock = document.getElementById('hud-clock');
      this.elWeather = document.getElementById('hud-weather');
      this.elZone = document.getElementById('hud-zone');
      this.elMoney = document.getElementById('hud-money');
      this.elDebt = document.getElementById('hud-debt');
      this.elDeadline = document.getElementById('hud-deadline');
      this.elVehicle = document.getElementById('hud-vehicle');
      this.elOutfit = document.getElementById('hud-outfit');
      this.elMoodFace = document.getElementById('hud-mood-face');
      this.elStatuses = document.getElementById('status-badges');
      this.elPortrait = document.getElementById('portrait-canvas');
      this.elLogs = document.getElementById('log-list');
      this.elModal = document.getElementById('action-modal');
      this.elModalTitle = document.getElementById('modal-title');
      this.elModalBody = document.getElementById('modal-body');
      this.elMapModal = document.getElementById('map-modal');
      this.elStoryChapter = document.getElementById('story-chapter');
      this.elStoryObjective = document.getElementById('story-objective');
      this.elPinBadge = document.getElementById('pin-badge');
      this.elUnpinBtn = document.getElementById('btn-unpin');
      this.elTopHud = document.querySelector('.top-hud');
      this.elHudUtils = document.getElementById('hud-utils');
      this.elMobileToolsBtn = document.getElementById('btn-hud-tools');
      this.elMobileZoneSelect = document.getElementById('mobile-zone-select');

      const canvas = document.getElementById('world-canvas');
      this.world = new World({
        canvas,
        getHour: () => this.sim.hour,
        getDay: () => this.sim.day,
        getNpcLine: npc => global.NobodyStreetLife?.greeting(this.sim,npc) || '',
        getWeather: () => this.sim.weather || 'clear',
        getHunger: () => this.sim.hunger,
        getPinnedDest: () => this.sim.pinnedDest || null,
        getAppearance: () => {
          const def = CFG.OUTFIT_DEFS?.[this.sim.outfit];
          return {
            mood: this.sim.mood,
            hygiene: this.sim.hygiene,
            injured: this.sim.statuses.injured,
            gamblerRush: this.sim.statuses.gamblerRush,
            outfit: this.sim.outfit,
            tint: def ? def.tint : null
          };
        },
        onStepAudio: () => this.sound?.playSfx('step'),
        onAmbientClickAudio: () => this.sound?.playSfx('click'),
        onEdgeExit: (targetId, spawnX) => {
          this.travelToZone(targetId, 'walk', { spawnX });
        },
        onTransitionEnd: () => {
          if (this.sim.isGameOver() || this._isModalOpen()) return;
          if (this._pendingLodgingOpen) {
            this._pendingLodgingOpen = false;
            this.openSpotInteraction(Zones.getZone('alley').spots.find(spot => spot.id === 'lodging'));
          } else {
            this._maybeShowPendingAlertsOrBeats();
            this._focusGame();
          }
        },
        onZoneChange: (z) => {
          this.sound?.setContext({ zoneId: z.id, hour: this.sim.hour, mood: this.sim.mood });
          this.sound?.playSfx('transition');
          this.sim.setWorldPosition(z.id, this.world.playerX);
          const arrived = this._lastZone !== z.id;
          this._lastZone = z.id;
          if (arrived) this.sim.addLog(`Mình vừa đến ${z.name}. ${z.journal}`, 'info');
          if (arrived && z.id === 'night_alley' && this.sim.hour < 18) {
            this.sim.addLog('Ngõ Đèn Mờ ban ngày đang đóng cửa (chỉ mở từ 18:00–24:00).', 'warn');
          }
          this.renderHUD();
          this.renderStoryBanner();
          this.renderLogs();
          this.sim.saveToStorage();
        },
        onInteractSpot: (spot) => {
          this.sound?.playSfx('click');
          this.openSpotInteraction(spot);
        },
        onInteractNpc: (npc) => {
          this.sound?.playSfx('click');
          this.openNpcDialogue(npc);
        }
      });

      if (this.sound) {
        const unlockOnce = () => {
          this.sound.unlock();
          this.sound.setContext({ zoneId: this.world?.zoneId, hour: this.sim.hour, mood: this.sim.mood });
        };
        window.addEventListener('pointerdown', unlockOnce, { once: true });
        window.addEventListener('keydown', unlockOnce, { once: true });
        document.addEventListener('pointerdown', (e) => {
          const btn = e.target && e.target.closest ? e.target.closest('button:not(:disabled)') : null;
          if (btn) {
            this.sound.playSfx('click');
          }
        });
      }

      const audioBtn = document.getElementById('btn-audio');
      const syncAudioBtn = () => {
        if (!audioBtn || !this.sound) return;
        audioBtn.textContent = this.sound.muted ? '🔇 Đang tắt' : '🔊 Âm thanh';
      };
      syncAudioBtn();
      for (const channel of ['music','ambience','voices','sfx']) {
        const slider=document.getElementById('mix-'+channel);
        if(slider&&this.sound){slider.value=this.sound.levels[channel];slider.addEventListener('input',()=>{this.sound.unlock();this.sound.setLevels({[channel]:Number(slider.value)});});}
      }
      const subtitleToggle = document.getElementById('mix-subtitles');
      if (subtitleToggle && this.sound) {
        subtitleToggle.checked = this.sound.subtitles;
        subtitleToggle.addEventListener('change', () => this.sound.setSubtitles(subtitleToggle.checked));
        this.sound.onSpeech = line => {
          const caption = document.getElementById('street-subtitle');
          caption.textContent = line ? `Tiếng phố · ${line.text}` : '';
          caption.hidden = !line;
        };
      }
      audioBtn?.addEventListener('click', () => {
        if (!this.sound) return;
        this.sound.toggleMute();
        syncAudioBtn();
      });

      this.streetMap = new global.HanoiStreetMap(this);
      this.world.loadAssets((portraits) => {
        this.portraits = portraits;
        this.renderPortrait();
      });
      // Restore saved zone & valid position (defaults to Ngõ Trọ on fresh Day 1)
      const savedZone = this.sim.worldState?.zoneId || 'alley';
      const savedX = this.sim.worldState?.playerX ?? 360;
      this._lastZone = savedZone;
      this.world.moveToZone(savedZone, savedX, { instant: true });
      this.world.start();

      document.getElementById('btn-home')?.addEventListener('click', () => this._openHomeTrip());

      document.getElementById('btn-quests')?.addEventListener('click', () => {
        this.openQuestsModal();
      });

      document.getElementById('btn-story')?.addEventListener('click', () => {
        this.openStoryGuideModal();
      });

      this.elUnpinBtn?.addEventListener('click', () => {
        this.sim.setPinnedDest(null);
        this.renderStoryBanner();
        this.sim.saveToStorage();
      });

      document.querySelectorAll('[data-zone-jump]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const zid = btn.getAttribute('data-zone-jump');
          this.travelToZone(zid, this.travelMode);
          btn.blur();
        });
      });

      this.elMobileZoneSelect?.addEventListener('change', (e) => {
        const zid = e.target.value;
        if (zid && this.world && zid !== this.world.zoneId) {
          this.travelToZone(zid, this.travelMode);
        }
        e.target.blur();
      });

      this.elMobileToolsBtn?.addEventListener('click', () => {
        this._setHudToolsOpen(!this.elHudUtils?.classList.contains('open'), { restoreFocus: true });
      });

      document.getElementById('btn-hud-tools-close')?.addEventListener('click', () => {
        this._setHudToolsOpen(false, { restoreFocus: true });
      });
      document.addEventListener('click', (event) => {
        if (this.elHudUtils?.classList.contains('open') &&
            !this.elHudUtils.contains(event.target) && !this.elMobileToolsBtn?.contains(event.target)) {
          this._setHudToolsOpen(false, { restoreFocus: true });
        }
      });

      document.getElementById('btn-map')?.addEventListener('click', () => this.openMapModal());
      const fsBtn = document.getElementById('btn-fullscreen');
      fsBtn?.addEventListener('click', () => this.toggleFullscreen());
      document.addEventListener('fullscreenchange', () => {
        if (fsBtn) {
          fsBtn.textContent = document.fullscreenElement ? '🗗 Thoát full' : '⛶ Toàn màn hình';
        }
      });
      document.getElementById('map-close')?.addEventListener('click', () => this.closeMapModal());
      this.elMapModal?.addEventListener('click', (e) => {
        if (e.target === this.elMapModal) this.closeMapModal();
      });

      document.querySelectorAll('[data-travel-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.travelMode = btn.getAttribute('data-travel-mode');
          document.querySelectorAll('[data-travel-mode]').forEach((b) => {
            b.classList.toggle('active', b === btn);
            b.setAttribute('aria-pressed', String(b === btn));
          });
          this.streetMap.render();
        });
      });

      window.addEventListener('keydown', (e) => {
        if (e.code === 'Tab') {
          const mapOpen = this.elMapModal && !this.elMapModal.classList.contains('hidden');
          const dialog = this.elHudUtils?.classList.contains('open') ? this.elHudUtils : mapOpen ? this.elMapModal : this._isModalOpen() ? this.elModal : null;
          if (dialog) {
            const buttons = [...dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex="0"]')].filter(button => button.getClientRects().length);
            const first = buttons[0], last = buttons[buttons.length - 1];
            if (!dialog.contains(document.activeElement) || (e.shiftKey ? document.activeElement === first : document.activeElement === last)) {
              e.preventDefault();
              (e.shiftKey ? last : first)?.focus();
            }
          }
        } else if (e.code === 'KeyM' && !e.repeat) {
          const tag = document.activeElement && document.activeElement.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA') return;
          if (this.elMapModal && !this.elMapModal.classList.contains('hidden')) {
            this.closeMapModal();
          } else {
            this.openMapModal();
          }
        } else if (e.code === 'Escape') {
          if (this.elHudUtils?.classList.contains('open')) {
            this._setHudToolsOpen(false, { restoreFocus: true });
            return;
          }
          if (this.elMapModal && !this.elMapModal.classList.contains('hidden')) this.closeMapModal();
          else this.closeModal();
        }
      });

      document.getElementById('btn-credits')?.addEventListener('click', () => this.openCreditsModal());

      document.getElementById('btn-save')?.addEventListener('click', () => {
        if (this.world) this.sim.setWorldPosition(this.world.zoneId, this.world.playerX);
        this.sim.saveToStorage();
        this.sim.addLog('Mình đã lưu ván chơi.', 'good');
        this.renderLogs();
      });

      document.getElementById('btn-reset')?.addEventListener('click', () => {
        this._pendingLodgingOpen = false;
        this._lastWarnKey = null;
        this._debtPrompts.clear();
        this.sim.reset();
        this.sim.setWorldPosition('alley', 360);
        this.sim.saveToStorage();
        this.world.moveToZone('alley', 360, { instant: true });
        this.closeModal();
        this.closeMapModal();
        this.refreshAll();
        if (Story) this.openOpeningStoryModal();
      });

      document.getElementById('modal-close')?.addEventListener('click', () => this.closeModal());
      this.elModal?.addEventListener('click', (e) => {
        if (e.target === this.elModal && !this._modalCleanup) this.closeModal();
      });

      this.refreshAll();
      if (Story && !this.sim.hasSeenStory('intro_done') && !this.sim.activeShift && !this.sim.isGameOver()) {
        this.openOpeningStoryModal();
      }
    }

    _openHomeTrip() {
      if (this.world.transition || this.sim.isGameOver()) return;
      const lodging = Zones.getZone('alley').spots.find(spot => spot.id === 'lodging');
      if (this.world.zoneId === 'alley') {
        this.openSpotInteraction(lodging);
        return;
      }
      const mode = this.travelMode;
      const plan = Zones.computeTravelCost(this.world.zoneId, 'alley', mode, this.sim);
      this.openModal('Về Ngõ Trọ', body => {
        const quote = document.createElement('p');
        quote.className = 'modal-note';
        quote.textContent = `${plan.label} · ${fmt(plan.cost)} · ${Zones.formatTravelDuration(plan.hours)} · ${plan.staminaDelta} thể lực`;
        body.appendChild(quote);
        const go = this._makeBtn('Về trọ theo tuyến này', 'primary', () => {
          this.closeModal({ skipAlerts: true });
          this.travelToZone('alley', mode, { spawnX: lodging.x, openLodgingOnArrive: true });
        });
        go.disabled = plan.cost > this.sim.money;
        if (go.disabled) quote.textContent += ' · Không đủ tiền.';
        body.append(go, this._makeBtn('Chọn tuyến khác trên Bản đồ', '', () => {
          this.openMapModal();
          this.streetMap.selected = 'alley';
          this.streetMap.render();
        }));
      });
    }

    travelToZone(targetId, mode = this.travelMode, opts = {}) {
      if (this.sim.activeShift) { this._resumeShift(); return false; }
      if (this.sim.isGameOver() || this.world?.transition) return false;
      const effectiveMode = mode || this.travelMode || 'walk';
      const plan = Zones.computeTravelCost(this.world.zoneId, targetId, effectiveMode, this.sim);
      if (!plan.ok) {
        this._pendingLodgingOpen = false;
        this.closeMapModal();
        return false;
      }
      if (plan.cost > 0 && !this.sim.canAfford(plan.cost)) {
        this.sound?.playSfx('error');
        this.sim.addLog(`Mình chưa đủ ${fmt(plan.cost)} để đi bằng ${plan.label}.`, 'warn');
        this.renderLogs();
        return false;
      }

      if (!opts.debtConfirmed && this.sim.getDebtRolloverWarning(plan.hours)) {
        this.closeMapModal();
        this._withDebtWarning(plan.hours, () => this.travelToZone(targetId, mode, { ...opts, debtConfirmed: true })); return false;
      }
      if (plan.cost > 0 || plan.hours > 0 || plan.staminaDelta !== 0) {
        this.sim.applyAction({
          hours: plan.hours,
          moneyDelta: -plan.cost,
          staminaDelta: plan.staminaDelta,
          allowExhaustion: true,
        });
      }

      const spawnX = typeof opts.spawnX === 'number' ? opts.spawnX : 420;
      this.sim.setWorldPosition(targetId, spawnX);
      this._pendingLodgingOpen = Boolean(opts.openLodgingOnArrive && !this.sim.isGameOver());
      this.closeMapModal();
      const hintIcon = opts.travelHint || (effectiveMode === 'bus' ? '🚌 Đang đi xe buýt tới...' : (effectiveMode === 'bike' ? '🏍️ Đang chạy xe tới...' : '🚶 Đang đi bộ tới...'));
      this.world.moveToZone(targetId, spawnX, { travelHint: hintIcon });
      this.refreshAll({ skipAlerts: Boolean(this.world?.transition) });
      return true;
    }

    toggleFullscreen() {
      if (typeof document === 'undefined') return;
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }

    _setHudToolsOpen(open, { restoreFocus = false } = {}) {
      if (!this.elHudUtils || !this.elMobileToolsBtn) return;
      this.elHudUtils.classList.toggle('open', open);
      this.elMobileToolsBtn.setAttribute('aria-expanded', String(open));
      this.elMobileToolsBtn.classList.toggle('active', open);
      this.elMobileToolsBtn.textContent = open ? '✕ Đóng' : document.documentElement.dataset.desktopPlay === 'true' ? '⚙ Cài đặt' : '⚙️ Tiện ích';
      if (open) {
        document.getElementById('btn-hud-tools-close')?.focus({ preventScroll: true });
      } else {
        this.elHudUtils.querySelectorAll('details').forEach(details => { details.open = false; });
        this.elHudUtils.scrollTop = 0;
        if (restoreFocus) this._focusGame();
      }
    }

    _focusGame() {
      if (this._isModalOpen() || this.elHudUtils?.classList.contains('open') || global.NobodyMobileOrientation?.blocked) return;
      document.activeElement?.blur?.();
      this.world?.canvas?.focus({ preventScroll: true });
    }

    openMapModal() {
      if (!this.elMapModal || !this.elMapModal.classList.contains('hidden') ||
          this.openingFilm || this.sim.activeShift || this.world.transition || this.sim.isGameOver()) return;
      this._setHudToolsOpen(false);
      this.closeModal({ skipAlerts: true });
      this.world.paused = true;
      this.sound?.setActivity('menu');
      const bikeBtn = document.getElementById('btn-mode-bike');
      if (bikeBtn) bikeBtn.textContent = this.sim.hasBike() ? 'Xe máy' : 'Xe ôm';
      this.elMapModal.classList.remove('hidden');
      this.streetMap.open();
    }

    closeMapModal() {
      if (!this.elMapModal || this.elMapModal.classList.contains('hidden')) return;
      this.elMapModal.classList.add('hidden');
      this.world.paused = this._isModalOpen();
      this.sound?.setActivity(this.world.paused ? 'menu' : 'street');
      this.streetMap.close();
      this._focusGame();
    }

    _isModalOpen() {
      return Boolean(
        (this.elModal && !this.elModal.classList.contains('hidden')) ||
        (this.elMapModal && !this.elMapModal.classList.contains('hidden'))
      );
    }

    refreshAll(opts = {}) {
      if (this.world && !this.world.transition) {
        this.sim.setWorldPosition(this.world.zoneId, this.world.playerX);
      }
      this.renderHUD();
      this.renderStoryBanner();
      this.renderPortrait();
      this.renderLogs();
      this.sim.saveToStorage();
      if (this.sim.isGameOver()) {
        this.openEndingModal();
        return;
      }
      if (!opts.skipAlerts && !this._isModalOpen()) {
        this._maybeShowPendingAlertsOrBeats();
      }
    }

    renderStoryBanner() {
      global.NobodyStreetLife?.hint(this);
      if (Story) {
        const st = Story.getStoryState(this.sim);
        if (this.elStoryChapter) this.elStoryChapter.textContent = st.chapter;
        if (this.elStoryObjective) this.elStoryObjective.textContent = st.objective;
        this.renderDebtHint();
      }
      const pin = this.sim.pinnedDest;
      if (this.elPinBadge && this.elUnpinBtn) {
        if (pin && pin.zoneId) {
          const zName = Zones.getZone(pin.zoneId)?.name || pin.zoneId;
          this.elPinBadge.textContent = `📌 Đích ghim: ${pin.label || zName}`;
          this.elPinBadge.classList.remove('hidden');
          this.elUnpinBtn.classList.remove('hidden');
        } else {
          this.elPinBadge.classList.add('hidden');
          this.elUnpinBtn.classList.add('hidden');
        }
      }
    }

    _maybeShowPendingAlertsOrBeats() {
      if (this.sim.isGameOver() || this._isModalOpen()) return;
      if (this.sim.activeShift) {
        this.openModal('Ca đang làm đã được lưu', body => {
          const note = document.createElement('p'); note.textContent = 'Bạn còn ca đã nhận. Tiếp tục từ tuyến đã lưu; công chỉ quyết toán một lần khi kết thúc.'; body.appendChild(note);
          body.appendChild(this._makeBtn('Tiếp tục ca đã nhận', 'primary', () => this._resumeShift()));
          body.appendChild(this._makeBtn('Dừng ca — quyết toán phần đã làm', '', () => {
            const sh = this.sim.activeShift;
            const outcome = sh.progress?.kind === 'work-v2' ? global.NobodyWorkGames.evaluate(sh.jobId, sh.progress) : sh.progress?.kind === 'parking-v2' ? global.NobodyTier1Minigames.computeJobOutcome('parking', { ...sh.progress, damaged: sh.progress.mistakes, total: 3, avgTimeLeft: sh.progress.correct ? sh.progress.timeLeftSum / sh.progress.correct : 0 }) : sh.jobId === 'shipper' ? global.NobodyCampaignJobs.deliveryOutcome(sh.progress?.orders || [{name:'Đơn 1'},{name:'Đơn 2'}], sh.progress?.elapsed || 0, sh.progress?.steps || 0) : {performanceRatio:0.3,triggeredRisk:false,gradeLabel:'Dừng ca sớm',detail:'Công tối thiểu, vẫn chiếm thời gian ca; không có thiệt hại nên không phạt.'};
            const res = this.sim.settleShift(sh.id, outcome); this.sim.saveToStorage(); this._renderMinigameResult(CFG.JOB_DEFS[sh.jobId],outcome,res);this.refreshAll();
          }));
        }); return;
      }
      if (this.maybeShowDebtFilm()) return;
      // 1. Trigger milestone story beats when reached
      const beat = Story ? Story.checkPendingStoryBeat(this.sim) : null;
      if (beat) {
        this.sim.markStorySeen(beat.id);
        this.sim.saveToStorage();
        this.openStoryBeatModal(beat);
        return;
      }
      // 2. Show morning day-transition hook (e.g. Chìa khóa để quên reminder / yesterday reflection)
      if (this.sim.flags.morningBanner || this.sim.flags.morningSummaryPending) {
        this._openMorningDayModal();
        return;
      }
      // 3. Proactively alert player if any vital drops dangerously low (prevents surprise collapse)
      const gate = this.sim.checkVitalGate('job', null);
      if (!gate.ok) {
        const key = `${this.sim.day}_${this.sim.hour}_${gate.code}`;
        if (this._lastWarnKey !== key) {
          this._lastWarnKey = key;
          this._openVitalWarningModal(gate, true);
        }
      }
    }

    renderHUD() {
      const z = Zones.getZone(this.world ? this.world.zoneId : 'street');
      const dl = this.sim.getNextDebtDeadline();

      if (this.elDay) this.elDay.textContent = `Ngày ${this.sim.day}/${CFG.MAX_DAYS}`;
      if (this.elClock) this.elClock.textContent = this.sim.getFormattedClock();
      if (this.elWeather && this.sim.getWeatherLabel) this.elWeather.textContent = this.sim.getWeatherLabel();
      if (this.elZone) this.elZone.textContent = z.name;
      this.streetMap?.updateMini();
      if (this.elMoney) this.elMoney.textContent = fmt(this.sim.money);
      if (this.elDebt) this.elDebt.textContent = fmt(this.sim.debt);
      if (this.elDeadline) {
        if (this.sim.debt <= 0) {
          this.elDeadline.textContent = `Đã trả ${fmt(this.sim.totalDebtPaid)} · Sạch nợ!`;
        } else if (dl.isFinal) {
          this.elDeadline.textContent = `Đã trả ${fmt(this.sim.totalDebtPaid)} · Hạn cuối Ngày ${dl.dueDay}: còn ${fmt(dl.remainingMin)}`;
        } else if (dl.remainingMin <= 0) {
          this.elDeadline.textContent = `Đã trả ${fmt(this.sim.totalDebtPaid)} · Đủ chỉ tiêu Ngày ${dl.dueDay}`;
        } else {
          this.elDeadline.textContent = `Đã trả ${fmt(this.sim.totalDebtPaid)} · Kỳ Ngày ${dl.dueDay} còn ${fmt(dl.remainingMin)}`;
        }
      }

      if (this.elDebt && this.elDeadline) this.elDebt.parentElement.title = this.elDeadline.textContent;
      const homeBtn = document.getElementById('btn-home');
      if (homeBtn) {
        if (z.id === 'alley') {
          homeBtn.title = 'Mở Phòng Trọ Bình Dân (0đ · 0h)';
        } else {
          const homePlan = Zones.computeTravelCost(z.id, 'alley', this.travelMode, this.sim);
          homeBtn.title = `Về Ngõ Trọ (${homePlan.label}: ${fmt(homePlan.cost)} • ${Zones.formatTravelDuration(homePlan.hours)}${homePlan.staminaDelta ? ` • ${homePlan.staminaDelta} Thể lực` : ''})`;
        }
      }
      document.querySelectorAll('[data-zone-jump]').forEach((zb) => {
        const zid = zb.getAttribute('data-zone-jump');
        if (zid === z.id) {
          zb.title = 'Đang ở khu vực này (0đ)';
        } else {
          const p = Zones.computeTravelCost(z.id, zid, this.travelMode, this.sim);
          zb.title = `${p.label}: ${fmt(p.cost)} • ${Zones.formatTravelDuration(p.hours)}${p.staminaDelta ? ` • ${p.staminaDelta} Thể lực` : ''}`;
        }
      });
      if (this.elVehicle) {
        const vDef = CFG.VEHICLE_DEFS[this.sim.vehicle] || CFG.VEHICLE_DEFS.none;
        this.elVehicle.textContent = `Phương tiện: ${vDef.name}`;
      }
      if (this.elOutfit) {
        const oDef = CFG.OUTFIT_DEFS?.[this.sim.outfit] || CFG.OUTFIT_DEFS?.workwear;
        this.elOutfit.textContent = `Đồ: ${oDef?.name || 'Mặc định'}`;
      }
      if (this.elMoodFace) {
        this.elMoodFace.className = 'profile-mood-tag';
        if (this.sim.mood >= 75) {
          this.elMoodFace.classList.add('high');
          this.elMoodFace.textContent = '✨ Vẻ mặt rạng rỡ, phấn chấn';
        } else if (this.sim.mood < 40) {
          this.elMoodFace.classList.add('low');
          this.elMoodFace.textContent = '😞 Vẻ mặt ủ rũ, căng thẳng';
        } else {
          this.elMoodFace.textContent = '😐 Tâm trạng bình ổn';
        }
      }

      if (this.elStatuses) {
        this.elStatuses.innerHTML = '';
        if (this.sim.statuses.injured > 0) {
          this.elStatuses.innerHTML += `<span class="status-tag">🤕 Chấn thương (${this.sim.statuses.injured} ngày)</span>`;
        }
        if (this.sim.hygiene < 55) {
          this.elStatuses.innerHTML += '<span class="status-tag">🧼 Cần tắm giặt (&lt;55)</span>';
        }
        if (this.sim.statuses.gamblerRush > 0) {
          this.elStatuses.innerHTML += '<span class="status-tag">🎲 Say máu đỏ đen</span>';
        }
        if (this.sim.flags.outfitWishlist) {
          const wDef = CFG.OUTFIT_DEFS?.[this.sim.flags.outfitWishlist];
          if (wDef) {
            this.elStatuses.innerHTML += `<span class="status-tag" style="background:rgba(82,152,230,0.18);border-color:#5298e6;color:#bfe0ff">⭐ Mơ: ${wDef.name}</span>`;
          }
        }
        if (this.sim.pendingLottery.length > 0) {
          this.elStatuses.innerHTML += `<span class="status-tag" style="background:rgba(229,184,105,0.2);border-color:#e5b869;color:#ffe5a8">🎫 ${this.sim.pendingLottery.length} vé lô đề chờ 19h</span>`;
        }
      }

      this._setBar('stamina', this.sim.stamina);
      this._setBar('mood', this.sim.mood);
      this._setBar('hunger', this.sim.hunger);
      this._setBar('health', this.sim.health);
      this._setBar('hygiene', this.sim.hygiene);

      const sk = this.sim.skills;
      this._setText('skill-physical', sk.physical);
      this._setText('skill-social', sk.social);
      this._setText('skill-craft', sk.craft);
      this._setText('skill-logistics', sk.logistics);
      this._setText('skill-dexterity', sk.dexterity ?? 5);
      this._setText('skill-intelligence', sk.intelligence ?? 5);

      this.sound?.setContext({ zoneId: z.id, hour: this.sim.hour, mood: this.sim.mood, weather: this.sim.weather });

      if (this.elTopHud && typeof this.sim.getDayPhase === 'function') {
        const dp = this.sim.getDayPhase();
        this.elTopHud.setAttribute('data-day-phase', dp.isLateNight ? 'late' : dp.id);
      }
      if (this.elMobileZoneSelect && this.elMobileZoneSelect.value !== z.id) {
        this.elMobileZoneSelect.value = z.id;
      }

      document.querySelectorAll('[data-zone-jump]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-zone-jump') === z.id);
      });
    }

    _setBar(name, val) {
      const fill = document.getElementById(`bar-${name}`);
      const lbl = document.getElementById(`val-${name}`);
      if (fill) fill.style.width = `${Math.max(0, Math.min(100, val))}%`;
      if (lbl) lbl.textContent = `${val}/100`;
      const phone = document.getElementById(`phone-vital-${name}`);
      if (phone) {
        const thresholds = {
          stamina: [12, 35], mood: [15, 35], hunger: [20, 40],
          health: [25, 45], hygiene: [25, 55]
        };
        const [critical, warning] = thresholds[name];
        const level = val <= critical ? 'critical' : val <= warning ? 'warning' : 'normal';
        phone.dataset.level = level;
        phone.setAttribute('aria-valuenow', String(val));
        phone.setAttribute('aria-valuetext', `${val}/100${level === 'critical' ? ' · Rất thấp' : level === 'warning' ? ' · Thấp' : ''}`);
        phone.querySelector('b').textContent = `${val}/100`;
        phone.querySelector('.phone-vital-track span').style.width = `${Math.max(0, Math.min(100, val))}%`;
      }
    }

    _setText(id, val) {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    }

    renderPortrait() {
      if (!this.elPortrait || this.portraits.length < 3) return;
      const ctx = this.elPortrait.getContext('2d');
      let idx = 0;
      if (this.sim.mood < 40 || this.sim.health < 45 || this.sim.hunger < 30 || this.sim.statuses.injured > 0) {
        idx = 1;
      } else if (this.sim.mood >= 72 || this.sim.debt === 0) {
        idx = 2;
      }

      const outfitId = this.sim.outfit || 'workwear';
      const def = CFG.OUTFIT_DEFS?.[outfitId];
      let portraitSrc = this.portraits[idx];
      if (def && def.tint && Loader && Loader.tintOutfitCanvas) {
        const cacheKey = `${outfitId}_${idx}`;
        if (!this._outfitPortraitCache[cacheKey]) {
          this._outfitPortraitCache[cacheKey] = Loader.tintOutfitCanvas(portraitSrc, def.tint, { yMin: 0.45, yMax: 1.0 });
        }
        portraitSrc = this._outfitPortraitCache[cacheKey];
      }

      this.elPortrait.classList.remove('mood-high', 'mood-low', 'dirty');
      if (this.sim.mood >= 75) this.elPortrait.classList.add('mood-high');
      else if (this.sim.mood < 40) this.elPortrait.classList.add('mood-low');
      if (this.sim.hygiene < 45) this.elPortrait.classList.add('dirty');

      const pw = this.elPortrait.width;
      const ph = this.elPortrait.height;
      ctx.clearRect(0, 0, pw, ph);
      ctx.drawImage(portraitSrc, 0, 0, pw, ph);

      // Subtle atmospheric mood aura overlay on portrait canvas
      if (this.sim.mood >= 75) {
        const g = ctx.createRadialGradient(pw * 0.5, ph * 0.35, 8, pw * 0.5, ph * 0.5, pw * 0.65);
        g.addColorStop(0, 'rgba(255, 224, 130, 0.16)');
        g.addColorStop(1, 'rgba(255, 200, 90, 0.04)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, pw, ph);
      } else if (this.sim.mood < 40) {
        const g = ctx.createRadialGradient(pw * 0.5, ph * 0.45, 16, pw * 0.5, ph * 0.5, pw * 0.7);
        g.addColorStop(0, 'rgba(0, 0, 0, 0)');
        g.addColorStop(1, 'rgba(28, 48, 86, 0.46)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, pw, ph);
      }
      const hudPortrait = document.getElementById('hud-portrait');
      if (hudPortrait) {
        const hudContext = hudPortrait.getContext('2d');
        hudContext.clearRect(0, 0, hudPortrait.width, hudPortrait.height);
        hudContext.drawImage(this.elPortrait, 0, 0, hudPortrait.width, hudPortrait.height);
      }
    }

    renderLogs() {
      if (!this.elLogs) return;
      this.elLogs.innerHTML = '';
      for (const entry of this.sim.logs.slice(0, 9)) {
        const li = document.createElement('li');
        li.className = `log-item tone-${entry.tone || 'info'}`;
        const stamp = document.createElement('span');
        stamp.className = 'log-time';
        stamp.textContent = `[N${entry.day} ${global.NobodyFormatClock(entry.hour)}]`;
        li.append(stamp, ' ' + entry.text);
        this.elLogs.appendChild(li);
      }
    }

    _appendPlaceArtwork(body, zoneId) {
      const scene = global.HanoiPaintedWorld?.SCENES[zoneId];
      if (!scene) return;
      const image = global.HanoiTimeScenes.imageElement(this.world,zoneId,this.sim.hour,'painted-place-scene');
      body.appendChild(image);
    }

    openModal(title, builder) {
      this._setHudToolsOpen(false);
      if (!this.elModal || !this.elModalBody) return;
      if (this._modalCleanup) {
        this._modalCleanup();
        this._modalCleanup = null;
      }
      this.elModal.querySelector('.modal-card')?.classList.remove('minigame-card', 'intro-modal-card', 'sleep-modal-card');
      this.world.paused = true;
      this.sound?.setActivity('menu');
      this.elModalTitle.textContent = title;
      this.elModalBody.innerHTML = '';
      builder(this.elModalBody);
      this.elModal.classList.remove('hidden');
      this.elModal.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
    }

    closeModal({ skipAlerts = false } = {}) {
      if (this._modalCleanup) {
        this._modalCleanup();
        this._modalCleanup = null;
      }
      if (this.elModal) {
        this.elModal.querySelector('.modal-card')?.classList.remove('minigame-card', 'intro-modal-card', 'sleep-modal-card');
        this.elModal.classList.add('hidden');
      }
      const paused = this._isModalOpen();
      if (this.world) this.world.paused = paused;
      this.sound?.setActivity(paused ? 'menu' : 'street');
      if (!skipAlerts && !this.sim.isGameOver() && !paused) {
        this._maybeShowPendingAlertsOrBeats();
      }
      this._focusGame();
    }

    _appendActionPreview(body, opts, isEstimated = false) {
      if (!this.sim.previewActionOutcome) return;
      const pv = this.sim.previewActionOutcome(opts);
      const box = document.createElement('div');
      box.className = 'action-preview-box';
      const estTag = isEstimated ? ' (ước tính)' : '';
      const stamTxt = opts.staminaDelta
        ? ` • Thể lực: <b>${pv.staminaBefore} → ${pv.projectedStamina}/100</b>${estTag}`
        : '';
      const lowWarn = pv.projectedHunger <= 15
        ? ' <span style="color:#ff9c9c">(Cảnh báo: Độ no xuống mức đói!)</span>'
        : '';
      box.innerHTML = `⏱ Kết thúc lúc: <b>${pv.endHourLabel}</b> • Độ no dự kiến: <b>${pv.hungerBefore} → ${pv.projectedHunger}/100</b>${estTag}${stamTxt}${lowWarn}`;
      body.appendChild(box);
    }

    openSpotInteraction(spot) {
      if (this.sim.activeShift) { this._resumeShift(); return; }
      if (spot.id === 'chi_hoa') { this.openNpcDialogue(Npcs.NAMED_NPCS.chi_hoa); return; }
      if (this.sim.isGameOver()) {
        this.openEndingModal();
        return;
      }

      this.openModal(spot.label, (body) => {
        if (spot.id !== 'debt_ledger' && ['life','nightlife','story'].includes(spot.kind)) {
          const place = Object.values(Zones.ZONES).find(z => z.spots.some(s => s.id === spot.id));
          if (place) this._appendPlaceArtwork(body,place.id);
        }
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
          info.textContent = `Chỗ ở hiện tại: ${tier.name} (${fmt(tier.rentPerNight)}/đêm) • Sạch sẽ: ${this.sim.hygiene}/100.`;
          body.appendChild(info);
          const napStam = 18 + (tier.id * 6);
          const napMood = 4 + (tier.id * 2);
          this._appendActionPreview(body, { hours: 2, staminaDelta: napStam }, false);
          actions.appendChild(this._makeBtn(`💤 Chợp mắt nghỉ lấy sức (0đ • +${napStam} Thể lực, +${napMood} Tinh thần • 2h)`, '', () => {
            const prevDay = this.sim.day;
            this.sim.restAtLodging();
            this.sound?.playSfx('click');
            this.closeModal();
            this.refreshAll();
            if (this.sim.day > prevDay && this.sim.flags.morningBanner && !this.sim.isGameOver()) {
              this._openMorningDayModal();
            }
          }, 2));
          actions.appendChild(this._makeBtn('🛏️ Ngủ qua đêm (Sang ngày mới)', 'primary', () => {
            this._sleepWithDebtWarning();
          }));
          actions.appendChild(this._makeBtn('🚿 Tắm rửa & Giặt đồ (0đ • Sạch 100% • +6 Tinh thần • 1h)', '', () => {
            this.sim.washAndClean('bath');
            this.sound?.playSfx('wash');
            this.closeModal();
            this.refreshAll();
          }, 1));
          actions.appendChild(this._makeBtn('👕 Tủ quần áo (Đổi trang phục đã có)', '', () => {
            this._openWardrobeModal(body);
          }));
          this.appendHomeSupportAction(actions);
          CFG.LODGING_TIERS.slice(1).forEach((t) => {
            if (t.id === this.sim.lodgingTier) return;
            actions.appendChild(this._makeBtn(`🏠 Đổi sang: ${t.name} (${fmt(t.rentPerNight)}/đêm)`, '', () => {
              this.sim.setLodgingTier(t.id);
              this.sound?.playSfx('click');
              this.closeModal();
              this.refreshAll();
            }));
          });
        } else if (spot.id === 'water_tap') {
          actions.appendChild(this._makeBtn('💧 Rửa mặt lấy tinh thần (+4 Tinh thần, 1h)', '', () => {
            this.sim.applyAction({ hours: 1, moodDelta: 4, hygieneDelta: 15, logText: 'Mình tạt gáo nước lạnh lên mặt, đầu óc tỉnh hẳn.' });
            this.sound?.playSfx('wash');
            this.closeModal();
            this.refreshAll();
          }, 1));
          actions.appendChild(this._makeBtn('🚿 Tắm rửa & Giặt sạch quần áo (0đ • Sạch sẽ 100% • +6 Tinh thần • 1h)', 'primary', () => {
            this.sim.washAndClean('bath');
            this.sound?.playSfx('wash');
            this.closeModal();
            this.refreshAll();
          }, 1));
        } else if (spot.id === 'debt_ledger') {
          const dl = this.sim.getNextDebtDeadline();
          const info = document.createElement('p');
          info.className = 'modal-note';
          info.textContent = `${this.sim.formatDebtProgressText()} · Tổng nợ còn lại: ${fmt(this.sim.debt)} (Mốc Ngày ${dl.dueDay}).`;
          body.appendChild(info);
          this._appendDebtSchedule(body, dl);
          const note = document.createElement('p');
          note.className = 'modal-desc';
          note.textContent = Story?.DEBT_ORIGIN || '';
          body.appendChild(note);
          this.appendDebtArc(body);

          const customRow = document.createElement('div');
          customRow.className = 'mg-actions';
          const debtInput = document.createElement('input');
          debtInput.type = 'number';
          debtInput.id = 'debt-custom-input';
          debtInput.className = 'mg-input';
          debtInput.min = '10000';
          debtInput.step = '50000';
          debtInput.value = String(Math.min(this.sim.money, Math.max(100000, dl.remainingMin || 500000)));
          const payCustomBtn = this._makeBtn('💸 Trả số tiền này', 'primary', () => {
            const amt = parseInt(debtInput.value, 10) || 0;
            const res = this.sim.payDebt(amt);
            if (!res.ok) {
              this.sound?.playSfx('error');
              this.sim.addLog('Số tiền trả nợ không hợp lệ hoặc vượt quá tiền mặt!', 'warn');
            } else {
              this.sound?.playSfx('coin');
            }
            this.closeModal();
            this.refreshAll();
          });
          customRow.append(debtInput, payCustomBtn);
          actions.appendChild(customRow);

          [200000, 500000, 1000000].forEach((amt) => {
            actions.appendChild(this._makeBtn(`💸 Trả nhanh ${fmt(amt)}`, '', () => {
              const res = this.sim.payDebt(amt);
              if (!res.ok) {
                this.sound?.playSfx('error');
                this.sim.addLog('Không đủ tiền mặt để trả mức này!', 'warn');
              } else {
                this.sound?.playSfx('coin');
              }
              this.closeModal();
              this.refreshAll();
            }));
          });
        } else if (spot.id === 'tea_stall') {
          if (ParkGambling) {
            this.elModal.querySelector('.modal-card')?.classList.add('minigame-card');
            this._modalCleanup = ParkGambling.mountLotteryStall(body, {
              sim: this.sim,
              onOpenDebt: () => this.openSpotInteraction(Zones.ZONES.alley.spots.find(s => s.id === 'debt_ledger')),
              sound: this.sound,
              onAfterAction: (shouldClose) => {
                if (shouldClose) this.closeModal();
                this.refreshAll();
              }
            });
          }
        } else if (spot.id === 'clothing_shop') {
          this.elModal.querySelector('.modal-card')?.classList.add('minigame-card');
          this._renderClothingShop(body);
        } else if (spot.id === 'rice_shop') {
          this._appendActionPreview(body, { hours: 1, hungerDelta: 45, staminaDelta: 8, moneyDelta: -35000 }, false);
          actions.appendChild(this._makeBtn('🍚 Ăn cơm bình dân (35.000đ • +45 No, +8 Thể lực • 1h)', 'primary', () => {
            const prevDay = this.sim.day;
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -35000, hungerDelta: 45, staminaDelta: 8, moodDelta: 4,
              logText: 'Mình ăn hết suất cơm nóng. Lúc đứng dậy, chân đã đỡ run.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Không đủ 35.000đ ăn cơm bình dân!', 'warn');
            else this.sim.stats.todaySummary = this.sim.stats.todaySummary || 'ăn cơm bình dân ở Mặt Phố Cổ';
            this.closeModal();
            this.refreshAll();
            if (this.sim.day > prevDay && this.sim.flags.morningBanner && !this.sim.isGameOver()) this._openMorningDayModal();
          }, 1));
        } else if (spot.id === 'banhmi_cart') {
          this._appendActionPreview(body, { hours: 1, hungerDelta: 26, staminaDelta: 4, moneyDelta: -20000 }, false);
          actions.appendChild(this._makeBtn('🥖 Mua bánh mì trứng (20.000đ • +26 No • 1h)', 'primary', () => {
            const prevDay = this.sim.day;
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -20000, hungerDelta: 26, staminaDelta: 4,
              logText: 'Mình đứng nép dưới mái hiên ăn ổ bánh mì còn ấm, rồi mới tính xem đi đâu tiếp.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Không đủ 20.000đ mua bánh mì.', 'warn');
            else this.sim.stats.todaySummary = this.sim.stats.todaySummary || 'ăn vội ổ bánh mì ở Phố Ẩm Thực';
            this.closeModal();
            this.refreshAll();
            if (this.sim.day > prevDay && this.sim.flags.morningBanner && !this.sim.isGameOver()) this._openMorningDayModal();
          }, 1));
        } else if (spot.id === 'pharmacy_market') {
          if (this.sim.statuses.injured > 0) {
            actions.appendChild(this._makeBtn(`🩹 Khám & bó vết thương (${fmt(this.sim.getInjuryTreatmentCost())} • Hết chấn thương và dưỡng thương · 1h)`, 'primary', () => {
              const res = this.sim.treatInjury();
              if (!res.ok) this.sim.addLog('Không đủ tiền khám vết thương!', 'warn');
              this.closeModal();
              this.refreshAll();
            }, 1));
          }
          actions.appendChild(this._makeBtn('💊 Mua thuốc bổ (60.000đ • +20 Sức khỏe • 1h)', '', () => {
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -60000, healthDelta: 20,
              logText: 'Mình uống thuốc ở quầy đầu chợ, người bớt nhức mỏi.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Không đủ 60.000đ mua thuốc.', 'warn');
            this.closeModal();
            this.refreshAll();
          }, 1));
        } else if (spot.id === 'park_bench') {
          actions.appendChild(this._makeBtn('🌿 Ngồi ghế đá hóng gió (0đ • +7 Tinh thần • Giải tỏa đỏ đen • 1h)', 'primary', () => {
            this.sim.relaxAtPark('bench');
            this.closeModal();
            this.refreshAll();
          }, 1));
        } else if (spot.id === 'park_workout') {
          actions.appendChild(this._makeBtn('💪 Tập xà đơn thể lực (0đ • +2 Thể chất, +3 Sức khỏe • 1h)', 'primary', () => {
            const gate = this.sim.checkVitalGate('workout');
            if (!gate.ok) {
              this._openVitalWarningModal(gate);
              return;
            }
            this.sim.relaxAtPark('workout');
            this.closeModal();
            this.refreshAll();
          }, 1));
          actions.appendChild(this._makeBtn('♟️ Xem & đánh cờ tướng với các cụ (0đ • +2 Thông minh, +5 Tinh thần • 1h)', '', () => {
            this.sim.relaxAtPark('chess');
            this.sound?.playSfx('coin');
            this.closeModal();
            this.refreshAll();
          }, 1));
          actions.appendChild(this._makeBtn('Giải một nước chiếu bí', '', () => this._openChessPuzzle()));
        } else if (spot.id === 'ring_toss') {
          const gate = this.sim.checkVitalGate('game');
          if (!gate.ok) {
            this._renderVitalBlockInsideModal(body, actions, gate);
          } else if (ParkGambling) {
            this.elModal.querySelector('.modal-card')?.classList.add('minigame-card');
            this._modalCleanup = ParkGambling.mountRingToss(body, {
              sim: this.sim,
              onOpenDebt: () => this.openSpotInteraction(Zones.ZONES.alley.spots.find(s => s.id === 'debt_ledger')),
              sound: this.sound,
              onAfterAction: () => this.refreshAll(),
              onVitalBlocked: (g) => this._openVitalWarningModal(g)
            });
          }
        } else if (spot.id === 'bau_cua') {
          const gate = this.sim.checkVitalGate('game');
          if (!gate.ok) {
            this._renderVitalBlockInsideModal(body, actions, gate);
          } else if (ParkGambling) {
            this.elModal.querySelector('.modal-card')?.classList.add('minigame-card');
            this._modalCleanup = ParkGambling.mountBauCuaTaiXiu(body, {
              sim: this.sim,
              onOpenDebt: () => this.openSpotInteraction(Zones.ZONES.alley.spots.find(s => s.id === 'debt_ledger')),
              sound: this.sound,
              onAfterAction: () => this.refreshAll(),
              onVitalBlocked: (g) => this._openVitalWarningModal(g)
            });
          }
        } else if (spot.id === 'massage_parlor' || spot.id === 'karaoke_bar') {
          const svcId = spot.id === 'massage_parlor' ? 'massage' : 'karaoke';
          const svc = CFG.NIGHTLIFE_SERVICES[svcId];
          if (this.sim.hour < svc.openHour) {
            const warn = document.createElement('p');
            warn.className = 'modal-note warn';
            warn.textContent = `Cửa đóng im lìm. Ngõ Đèn Mờ chỉ mở cửa từ ${svc.openHour}:00 đến 24:00.`;
            body.appendChild(warn);
          } else {
            actions.appendChild(this._makeBtn(
              `✨ Vào ${svc.name} (${fmt(svc.cost)} • +${svc.moodDelta} Tinh thần • ${svc.hours}h)`,
              'primary',
              () => {
                const res = this.sim.visitNightlife(svcId);
                if (!res.ok) this.sim.addLog(`Không đủ ${fmt(svc.cost)} vào ${svc.name}.`, 'warn');
                this.closeModal();
                this.refreshAll();
              },
              svc.hours
            ));
          }
        } else if (spot.jobId) {
          const jobId = spot.jobId;
          const job = CFG.JOB_DEFS[jobId];
          const check = this.sim.canDoJob(jobId);
          const vitalGate = this.sim.checkVitalGate('job', jobId);
          const runner = (Tier1Minigames && Tier1Minigames.isTier1Job(jobId))
            ? Tier1Minigames
            : ((Tier23Minigames && Tier23Minigames.isTier23Job(jobId)) ? Tier23Minigames : null);

          if (!check.ok) {
            const warn = document.createElement('p');
            warn.className = 'modal-note warn';
            warn.textContent = `Chưa đủ điều kiện: ${check.reasons.join(' • ')}`;
            body.appendChild(warn);
          } else if (!vitalGate.ok) {
            this.sound?.playSfx('warn');
            this._renderVitalBlockInsideModal(body, actions, vitalGate);
          } else if (runner) {
            const note = document.createElement('p');
            note.className = 'modal-note';
            note.textContent = `Ca làm • Thời lượng: ${job.hours} tiếng • Lương cơ bản ~${fmt(job.basePay)}/${job.hours}h • Rủi ro: ${job.risk.label}.`;
            body.appendChild(note);
            this._appendActionPreview(body, { hours: job.hours, hungerDelta: -job.hungerCost, staminaDelta: -job.staminaCost - this.sim.getShiftConditions(jobId).extraStamina }, true);
            this.appendShiftRisk(body, jobId);

            if ((this.sim.stats.jobCounts[jobId] || 0) >= 3) {
              const q = this.sim.previewJobPay(jobId, 0.96);
              actions.appendChild(this._makeBtn(`Ca quen rút gọn — ${job.hours}h, ${fmt(q.pay)}, không thưởng tốc độ • bỏ minigame`, '', () => this._launchJobMinigame(runner, jobId, job, 'compact')));
            }
            if (jobId === 'shipper' && this.sim.campaign.broth.status === 'none' && this.sim.day < 30 && this.sim.hour <= 18) {
              actions.appendChild(this._makeBtn('Ca có lời hẹn — Nồi nước dùng Chị Hoa (xem trước)', '', () => this._openSpecialBrief('broth')));
            }
            if (jobId === 'mechanic') actions.appendChild(this._makeBtn('Ca có tình huống — Wave của khách đón con', '', () => this._launchJobMinigame(global.NobodyCampaignJobs, jobId, job, 'diagnostic')));
            actions.prepend(this._makeBtn(`🎮 Ca thường — ${job.name} (${job.hours}h)`, 'primary', () => {
              const liveGate = this.sim.checkVitalGate('job', jobId);
              if (!liveGate.ok) {
                this._openVitalWarningModal(liveGate);
                return;
              }
              this._launchJobMinigame(jobId === 'shipper' ? global.NobodyCampaignJobs : runner, jobId, job);
            }));
          } else {
            const note = document.createElement('p');
            note.className = 'modal-note';
            note.textContent = `Ca làm • Thời lượng: ${job.hours} tiếng • Lương cơ bản ~${fmt(job.basePay)}/${job.hours}h • Rủi ro: ${job.risk.label}.`;
            body.appendChild(note);
            this._appendActionPreview(body, { hours: job.hours, hungerDelta: -job.hungerCost, staminaDelta: -job.staminaCost - this.sim.getShiftConditions(jobId).extraStamina }, true);
            this.appendShiftRisk(body, jobId);
            actions.appendChild(this._makeBtn(`💼 Nhận ca ${job.name} (${job.hours}h)`, 'primary', () => {
              const liveGate = this.sim.checkVitalGate('job', jobId);
              if (!liveGate.ok) {
                this._openVitalWarningModal(liveGate);
                return;
              }
              const riskHit = Math.random() < 0.14;
              this.sim.resolveJobShift(jobId, 0.95 + Math.random() * 0.2, riskHit);
              this.closeModal();
              this.refreshAll();
            }));
          }

          if (spot.id === 'shipper_hub') {
            if (this.sim.vehicle !== 'owned_bike' && this.sim.campaign.goal !== 'wave') {
              actions.appendChild(this._makeBtn('Để dành tiền mua Wave', '', () => {
                this.sim.campaign.goal = 'wave';
                this.sim.saveToStorage();
                this.openQuestsModal();
              }));
            }
            if (!this.sim.hasBike()) {
              actions.appendChild(this._makeBtn('🛵 Thuê xe máy (60.000đ/đêm)', '', () => {
                this.sim.rentBike();
                this.sound?.playSfx('click');
                this.closeModal();
                this.refreshAll();
              }));
            } else if (this.sim.vehicle === 'rented_bike') {
              actions.appendChild(this._makeBtn('↩️ Trả xe máy thuê (ngừng tốn 60k/đêm)', '', () => {
                this.sim.returnBike();
                this.sound?.playSfx('click');
                this.closeModal();
                this.refreshAll();
              }));
            }
            if (this.sim.vehicle !== 'owned_bike') {
              actions.appendChild(this._makeBtn('🏍️ Mua đứt xe Wave cũ chính chủ (3.500.000đ)', '', () => {
                const res = this.sim.buyBike();
                if (!res.ok) {
                  this.sound?.playSfx('error');
                  this.sim.addLog('Chưa đủ 3.500.000đ mua đứt xe Wave cũ.', 'warn');
                } else {
                  this.sound?.playSfx('coin');
                }
                this.closeModal();
                this.refreshAll();
              }));
            }
            if (!this.sim.certificates.delivery) {
              const dc = CFG.CERTIFICATES.delivery;
              actions.appendChild(this._makeBtn(`📜 Thi chứng chỉ Shipper (${fmt(dc.cost)} • ${dc.hours}h)`, '', () => {
                const res = this.sim.earnCertificate('delivery');
                if (!res.ok) this.sim.addLog(`Chưa đủ ${fmt(dc.cost)} học chứng chỉ Shipper.`, 'warn');
                this.closeModal();
                this.refreshAll();
              }, dc.hours));
            }
          } else if (spot.id === 'repair_shop' && !this.sim.certificates.repair) {
            const rc = CFG.CERTIFICATES.repair;
            actions.appendChild(this._makeBtn(`📜 Học bằng nghề Sửa xe (${fmt(rc.cost)} • ${rc.hours}h)`, '', () => {
              const res = this.sim.earnCertificate('repair');
              if (!res.ok) this.sim.addLog(`Chưa đủ ${fmt(rc.cost)} học nghề Sửa xe.`, 'warn');
              this.closeModal();
              this.refreshAll();
            }, rc.hours));
          } else if (spot.id === 'barista_job' && !this.sim.certificates.barista) {
            const bc = CFG.CERTIFICATES.barista;
            actions.appendChild(this._makeBtn(`📜 Học chứng chỉ Pha chế (${fmt(bc.cost)} • ${bc.hours}h)`, '', () => {
              const res = this.sim.earnCertificate('barista');
              if (!res.ok) this.sim.addLog(`Chưa đủ ${fmt(bc.cost)} học Pha chế.`, 'warn');
              this.closeModal();
              this.refreshAll();
            }, bc.hours));
          }
        } else if (spot.id === 'home_gate') {
          const note = document.createElement('p');
          note.className = 'modal-note';
          note.textContent = 'Trước hiên ngôi nhà gạch cũ rêu phong, hàng xóm phố cổ hay ngồi hóng mát trò chuyện, bàn tán chuyện làm ăn và giá cả chợ búa.';
          body.appendChild(note);

          actions.appendChild(this._makeBtn('👂 Hỏi thăm tin tức phố cổ (+2 Tinh thần lần đầu/ngày với Chú Hùng)', 'primary', () => {
            this.closeModal();
            const chuHung = Npcs?.NAMED_NPCS?.chu_hung;
            if (chuHung) {
              this.openNpcDialogue(chuHung);
            }
          }));
          actions.appendChild(this._makeBtn('📜 Xem Bảng Nhiệm Vụ & Mục Tiêu', '', () => {
            this.closeModal();
            this.openQuestsModal();
          }));
        } else {
          const note = document.createElement('p');
          note.className = 'modal-note';
          note.textContent = spot.desc || 'Không có hoạt động đặc biệt tại đây.';
          body.appendChild(note);
        }

        if (actions.children.length > 0) {
          body.appendChild(actions);
        }
      });
    }

    _launchJobMinigame(runner, jobId, job, mode = 'regular', resuming = false, confirmed = false, riskAccepted = false) {
      if (!resuming && !this.beforeShift(jobId, riskAccepted,
          accepted => this._launchJobMinigame(runner, jobId, job, mode, false, confirmed, accepted))) return;
      if (!confirmed && !resuming && this.sim.getDebtRolloverWarning(job.hours)) {
        this._withDebtWarning(job.hours, () => this._launchJobMinigame(runner, jobId, job, mode, false, true, riskAccepted));
        return;
      }
      if (!resuming && !this.sim.beginShift(jobId, mode).ok) return;
      const shift = this.sim.activeShift;
      if (!shift || shift.jobId !== jobId) return;
      const id = shift.id;
      this.sim.saveToStorage();
      this.openModal(`Ca làm: ${job.name}`, () => {});
      this.elModal.querySelector('.modal-card')?.classList.add('minigame-card');
      const complete = outcome => {
        const res = this.sim.settleShift(id, outcome);
        if (!res.ok) return;
        this._modalCleanup = null;
        this.sim.saveToStorage();
        this.sound?.playSfx(outcome.triggeredRisk || res.fainted ? 'error' : 'coin');
        this._renderMinigameResult(job, outcome, res);
        this.refreshAll();
      };
      if (mode === 'compact') {
        complete({ performanceRatio: 0.96, triggeredRisk: false, gradeLabel: 'Ca quen rút gọn — không thưởng tốc độ', detail: `Vẫn ${job.hours}h trong game, công hiệu suất 96%, không thêm tình huống. Ca tương tác có thể đạt tới 130%.` });
        return;
      }
      this._modalCleanup = runner.start(jobId, this.elModalBody, { sim: this.sim, sound: this.sound, onComplete: complete });
      this.appendShiftWeather(this.elModalBody, shift);
      this.sound?.setActivity('work',jobId);
    }

    _openWardrobeModal(container) {
      container.innerHTML = '';
      const list = document.createElement('div');
      list.className = 'mg-outfit-list';
      for (const oid of this.sim.ownedOutfits || ['workwear']) {
        const def = CFG.OUTFIT_DEFS?.[oid];
        if (!def) continue;
        const equipped = this.sim.outfit === oid;
        const card = document.createElement('div');
        card.className = `mg-outfit-card${equipped ? ' equipped' : ''}`;
        card.innerHTML = `<div class="mg-outfit-head"><strong>👕 ${def.name}</strong><span>${equipped ? 'Đang mặc' : 'Trong tủ'}</span></div><p class="mg-outfit-desc">${def.desc}</p>`;
        if (!equipped) {
          card.appendChild(this._makeBtn('Mặc bộ này', 'primary', () => {
            this.sim.equipOutfit(oid);
            this.sound?.playSfx('click');
            this.closeModal();
            this.refreshAll();
          }));
        }
        list.appendChild(card);
      }
      container.appendChild(list);
    }

    _renderClothingShop(container) {
      const intro = document.createElement('p');
      intro.className = 'modal-note';
      intro.textContent = this.sim.flags.outfitWishlist
        ? `⭐ Mục tiêu đang ngắm: "${CFG.OUTFIT_DEFS[this.sim.flags.outfitWishlist]?.name}". Cày tiền quay lại rước về sẽ nhận thưởng lớn Tinh thần & Uy tín!`
        : 'Cô Lan: "Đồ mới mặc vừa bảnh lại dễ xin việc bưng bê, pha chế lắm cháu ạ!"';
      container.appendChild(intro);

      const list = document.createElement('div');
      list.className = 'mg-outfit-list';
      for (const def of Object.values(CFG.OUTFIT_DEFS || {})) {
        const owned = this.sim.hasOutfit(def.id);
        const equipped = this.sim.outfit === def.id;
        const isWish = this.sim.flags.outfitWishlist === def.id;
        const card = document.createElement('div');
        card.className = `mg-outfit-card${equipped ? ' equipped' : (isWish ? ' wishlist' : '')}`;
        card.innerHTML = `
          <div class="mg-outfit-head">
            <strong>${equipped ? '✅ ' : (isWish ? '⭐ ' : '🧥 ')}${def.name}</strong>
            <span>${owned ? 'Đã sở hữu' : fmt(def.cost)}</span>
          </div>
          <p class="mg-outfit-desc">${def.desc}</p>
        `;
        if (equipped) {
          // already wearing
        } else if (owned) {
          card.appendChild(this._makeBtn('👕 Thay mặc bộ này', 'primary', () => {
            this.sim.equipOutfit(def.id);
            this.sound?.playSfx('click');
            this.closeModal();
            this.refreshAll();
          }));
        } else if (this.sim.canAfford(def.cost)) {
          card.appendChild(this._makeBtn(`🛍️ Mua & Mặc ngay (${fmt(def.cost)})`, 'primary', () => {
            this.sim.buyOutfit(def.id);
            this.sound?.playSfx('coin');
            this.closeModal();
            this.refreshAll();
          }));
        } else {
          card.appendChild(this._makeBtn('👀 Ngắm thử (Chưa đủ tiền — Ghim mục tiêu)', '', () => {
            this.sim.inspectOutfit(def.id);
            this.sound?.playSfx('click');
            this.closeModal();
            this.refreshAll();
          }));
        }
        list.appendChild(card);
      }
      container.appendChild(list);

      const laundryBtn = this._makeBtn('🧼 Giặt ủi thơm tho ngoài tiệm (15.000đ • Sạch 100% • +10 Tinh thần • 1h)', '', () => {
        const res = this.sim.washAndClean('laundry');
        if (!res.ok) {
          this.sound?.playSfx('error');
          this.sim.addLog('Không đủ 15.000đ giặt ủi ngoài tiệm!', 'warn');
        } else {
          this.sound?.playSfx('wash');
        }
        this.closeModal();
        this.refreshAll();
      }, 1);
      container.appendChild(laundryBtn);
    }

    _renderMinigameResult(job, outcome, res) {
      this.sound?.setActivity('menu');
      if (!this.elModalBody) return;
      this.elModalBody.innerHTML = '';

      const box = document.createElement('div');
      box.className = `mg-summary-box ${outcome.triggeredRisk || res.fainted || res.restDays ? 'danger' : 'good'}`;

      const title = document.createElement('strong');
      title.textContent = res.fainted
        ? '😵 Kiệt sức ngất xỉu giữa ca!'
        : (outcome.triggeredRisk ? `⚠️ ${outcome.gradeLabel}` : `✅ ${outcome.gradeLabel}`);
      box.appendChild(title);

      const desc = document.createElement('p');
      desc.textContent = outcome.detail;
      box.appendChild(desc);

      if (res.fainted) {
        const faintInfo = document.createElement('p');
        faintInfo.textContent = `Làm quá sức nên ngất xỉu, tốn ${fmt(CFG.FAINT_HOSPITAL_FEE)} tiền trạm xá và phải nghỉ qua ngày mới.`;
        box.appendChild(faintInfo);
      } else {
        const payVal = res.pay ?? Math.max(0, res.netMoney ?? 0);
        const fineVal = res.fine ?? 0;
        const netVal = res.netMoney ?? (payVal - fineVal);
        const injText = res.restDays ? `Đau ${res.injury} · nghỉ đến sáng ngày ${this.sim.statuses.workRestUntilDay}` : res.injuredGained
          ? 'Có (Giảm 20% công 2 ngày)'
          : (this.sim.statuses.injured > 0 ? `Đang còn (${this.sim.statuses.injured} ngày)` : 'Không');

        const grid = document.createElement('div');
        grid.className = 'mg-settle-grid';
        grid.innerHTML = `
          <div>Tiền công: <b>${fmt(payVal)}</b></div>
          <div>${outcome.partsCost ? 'Đền / phụ tùng' : job.id === 'barista' ? 'Nguyên liệu hỏng' : 'Tiền đền'}: <b style="color:${fineVal > 0 ? '#ff9c9c' : '#b9f5cf'}">${fineVal > 0 ? '-' + fmt(fineVal) : '0đ'}</b></div>
          <div>Thực nhận: <b style="color:${netVal >= 0 ? '#6ce39a' : '#ff9c9c'}">${netVal >= 0 ? '+' + fmt(netVal) : fmt(netVal)}</b></div>
          <div>Chấn thương: <b style="color:${res.injuredGained ? '#ff9c9c' : '#b9f5cf'}">${injText}</b></div>
        `;
        box.appendChild(grid);
        if(res.neighbor){const neighbor=document.createElement('p');neighbor.className='street-relation';neighbor.textContent=res.neighbor;box.appendChild(neighbor);}

        const perfP = document.createElement('p');
        perfP.style.fontSize = '13px';
        perfP.style.color = '#c7cedc';
        perfP.textContent = `Hiệu suất ca làm: ${Math.round(outcome.performanceRatio * 100)}%`;
        box.appendChild(perfP);
      }

      if (job.id === 'parking' && this.sim.canOfferKeyErrand && this.sim.canOfferKeyErrand()) {
        const nudge = document.createElement('p');
        nudge.className = 'modal-note';
        nudge.style.marginTop = '6px';
        nudge.textContent = '📌 Gợi ý: Anh Tuấn ở Bãi Xe đang muốn nhờ Minh một việc cho sáng mai — hãy click nói chuyện với Anh Tuấn trước khi đi!';
        box.appendChild(nudge);
      }

      if (res.breakdown) {
        const b = res.breakdown;
        const p = document.createElement('p');
        p.textContent = `Phiếu công: nền ${fmt(b.base)} × tay nghề/trang phục ${b.skillMult} × hiệu suất ${Math.round(b.perf * 100)}% × thể trạng ${Number(((b.conditionMult ?? 1) * 100).toFixed(1))}% = ${fmt(b.gross)}; điều chỉnh kết quả ${fmt(-b.lost)}; đền/phụ tùng ${fmt(b.fine)}. Công làm tròn 1.000đ. Tiền đã vào HUD và nhật ký, xác nhận không trả thêm.`;
        box.appendChild(p);
      }
      if (job.id === 'parking' && Npcs) { const p = document.createElement('p'); p.textContent = 'Anh Tuấn: ' + Npcs.buildPersonalNpcReaction('anh_tuan', this.sim); box.appendChild(p); }
      if (outcome.delivery && Npcs) { const p = document.createElement('p'); p.textContent = Npcs.buildPersonalNpcReaction('chi_hoa', this.sim); box.appendChild(p); }
      if (global.NobodyJobArt) { const prop = global.NobodyJobArt.prop(({scrap:3,flyer:10,parking:12,mason:16,waiter:18,barista:19,shipper:11,mechanic:23})[job.id], 'Vật dụng nghề'); prop.classList.add('work-receipt-prop'); box.prepend(prop); }
      this.elModalBody.appendChild(box);
      const actions = document.createElement('div');
      actions.className = 'modal-actions';
      actions.appendChild(this._makeBtn('✓ Xác nhận & Về phố', 'primary', () => {
        this.closeModal();
      }));
      this.elModalBody.appendChild(actions);
    }

    openNpcDialogue(npc) {
      if (this.sim.activeShift) { this._resumeShift(); return; }
      if (!npc || !Npcs) return;
      const talkRes = this.sim.talkToNpc(npc.id, npc.name);

      // Phase 2: Auto-settle "Chìa khóa để quên" when talking to Chị Hoa on/after due day
      let errandOutcome = null;
      if (npc.id === 'chi_hoa' && ['accepted', 'missed'].includes(this.sim.keyErrand?.status)) {
        const keStatus = this.sim.getKeyErrandDeliveryStatus();
        if (keStatus === 'ontime' || keStatus === 'late') {
          errandOutcome = this.sim.deliverKeyErrand();
          if (errandOutcome?.ok) {
            this.sound?.playSfx(errandOutcome.onTime ? 'coin' : 'warn');
          }
        }
      }
      this.sim.saveToStorage();
      this.refreshAll({ skipAlerts: true });

      this.openModal(`💬 ${npc.name}`, (body) => {
        const face = global.HanoiPaintedWorld?.npcPortrait(this.world, npc.id);
        if (face) body.appendChild(face);
        this._appendCampaignNpc(body, npc);
        const role = document.createElement('p');
        role.className = 'modal-note';
        role.textContent = `${npc.role}${talkRes.firstToday ? ' • (+2 Tinh thần lần đầu trò chuyện hôm nay)' : ''}`;
        body.appendChild(role);
        global.NobodyStreetLife?.append(this,body,npc);

        // Chìa khóa để quên — Chị Hoa outcome / reminder
        if (npc.id === 'chi_hoa' && errandOutcome?.ok) {
          const keCard = document.createElement('div');
          keCard.className = `mg-summary-box ${errandOutcome.onTime ? 'good' : 'danger'}`;
          if (errandOutcome.onTime) {
            keCard.innerHTML = `
              <strong>🔑 Giao chìa khóa đúng hẹn (+40.000đ)</strong>
              <p>Chị Hoa: "May quá cậu mang qua kịp trước 10 giờ để chị mở ngăn kéo tiền lẻ! Cầm tạm 40.000đ tiền công nhé. Khi nào Giao tiếp &gt;= 12 và người sạch sẽ (&gt;= 55), cứ ghé quán chị bưng bê (hiện tại Giao tiếp ${this.sim.skills.social}/12 · Sạch sẽ ${this.sim.hygiene}/55)."</p>
              <p>Khi muốn thử giao hàng quanh phố, em ghé hỏi anh Tuấn nhé.</p>
            `;
          } else {
            keCard.innerHTML = `
              <strong>⏰ Giao chìa khóa muộn (Từ 10:00 trở đi — 0đ)</strong>
              <p>Chị Hoa: "Cảm ơn cậu vẫn mang chìa qua giúp, nhưng quá 10 giờ chị phải xoay tiền lẻ hàng bên trước rồi nên không gửi khoản công 40.000đ đúng hẹn được nhé. Khi nào đủ điều kiện (Giao tiếp ${this.sim.skills.social}/12 · Sạch sẽ ${this.sim.hygiene}/55) cứ ghé quán chị bưng bê!"</p>
            `;
          }
          body.appendChild(keCard);
        } else if (npc.id === 'chi_hoa' && this.sim.keyErrand?.status === 'accepted') {
          const keCard = document.createElement('div');
          keCard.className = 'mg-outfit-card wishlist';
          keCard.innerHTML = `
            <div class="mg-outfit-head"><strong>🔑 Nhắc lịch: Chìa khóa để quên</strong><span>Ngày ${this.sim.keyErrand.dueDay} (06:00–&lt;10:00)</span></div>
            <p class="mg-outfit-desc">Chị Hoa: "Anh Tuấn dặn chị rồi! Sáng mai (Ngày ${this.sim.keyErrand.dueDay}) từ 06:00 đến trước 10:00 nhớ mang chùm chìa khóa qua quán phở Khu 3 giúp chị nhé (đúng hẹn nhận 40.000đ)."</p>
          `;
          body.appendChild(keCard);
        }

        // Chìa khóa để quên — Anh Tuấn shared invitation after 1st labor shift
        if (npc.id === 'anh_tuan' && this.sim.canOfferKeyErrand && this.sim.canOfferKeyErrand()) {
          const inviteCard = document.createElement('div');
          inviteCard.className = 'story-intro-card';
          inviteCard.innerHTML = `
            <span class="story-intro-tag">🔑 Việc nhỏ: Chìa khóa để quên</span>
            <p class="story-intro-body" style="font-size:14.5px">Anh Tuấn: "Chiều nay Chị Hoa quên chùm chìa khóa ngăn kéo ở bãi xe. Mai cậu rảnh mang giúp qua quán phở cho chị mở hàng nhé: <b>Mai từ 06:00 đến trước 10:00 · gặp Chị Hoa ở quán phở Khu 3 · giao đúng hẹn nhận 40.000đ</b>."</p>
          `;
          const invActions = document.createElement('div');
          invActions.className = 'mg-actions';
          invActions.appendChild(this._makeBtn('🤝 Nhận lời giúp (Hẹn sáng mai)', 'primary', () => {
            this.sim.acceptKeyErrand();
            this.sim.saveToStorage();
            this.sound?.playSfx('coin');
            this.closeModal();
            this.refreshAll();
          }));
          invActions.appendChild(this._makeBtn('🙅 Từ chối khéo', '', () => {
            this.sim.declineKeyErrand();
            this.sim.saveToStorage();
            this.closeModal();
            this.refreshAll();
          }));
          inviteCard.appendChild(invActions);
          body.appendChild(inviteCard);
        } else if (npc.id === 'anh_tuan' && this.sim.keyErrand?.status === 'accepted') {
          const keRemind = document.createElement('div');
          keRemind.className = 'mg-outfit-card wishlist';
          keRemind.innerHTML = `
            <div class="mg-outfit-head"><strong>🔑 Đang giữ chùm chìa khóa Chị Hoa</strong><span>Hẹn Ngày ${this.sim.keyErrand.dueDay} trước 10:00</span></div>
            <p class="mg-outfit-desc">Gặp Chị Hoa ở Quán Phở Khu 3 từ 06:00 đến trước 10:00 sáng Ngày ${this.sim.keyErrand.dueDay} để nhận 40.000đ.</p>
          `;
          body.appendChild(keRemind);
        }

        // Concise personal reaction (max 2 sentences, prioritizing recent state)
        const personalText = Npcs.buildPersonalNpcReaction ? Npcs.buildPersonalNpcReaction(npc.id, this.sim) : null;
        const adviceList = Npcs.buildContextualAdvice(npc, this.sim, CFG);
        const reactBox = document.createElement('div');
        reactBox.className = 'mg-summary-box good';
        const spoken = document.createElement('p');
        spoken.textContent = personalText || npc.topics.story;
        reactBox.appendChild(spoken);
        body.appendChild(reactBox);
        if (this.sim.statuses.injured > 0) {
          const injury = document.createElement('p');
          injury.className = 'modal-note warn npc-injury';
          injury.textContent = `🤕 Chấn thương · giảm 20% tiền công · Băng bó ở Nhà Thuốc Chợ Hôm (Khu 6), ${fmt(this.sim.getInjuryTreatmentCost())}.`;
          body.appendChild(injury);
        }
        if (npc.id === 'be_linh' && this.sim.hour >= 18) this._appendNightAlleyOffer(body);

        // Expandable "Hỏi thêm" lookup container (collapsed by default so main dialog stays <= 2 sentences)
        const moreWrap = document.createElement('div');
        moreWrap.className = 'hidden';
        moreWrap.style.display = 'none';
        moreWrap.style.flexDirection = 'column';
        moreWrap.style.gap = '9px';

        const replyBox = document.createElement('div');
        replyBox.className = 'mg-feedback';
        replyBox.textContent = npc.topics.work;
        moreWrap.appendChild(replyBox);

        const topics = document.createElement('div');
        topics.className = 'mg-actions';
        topics.appendChild(this._makeBtn('💼 Hỏi việc làm & kiếm tiền', 'primary', () => {
          replyBox.textContent = npc.topics.work;
        }));
        topics.appendChild(this._makeBtn('🏠 Hỏi ăn ở & sinh tồn', '', () => {
          replyBox.textContent = npc.topics.life;
        }));
        topics.appendChild(this._makeBtn('🗣️ Nghe chuyện phố cổ', '', () => {
          replyBox.textContent = npc.topics.story;
        }));
        topics.appendChild(this._makeBtn('🗺️ Mở Bản Đồ [M]', '', () => {
          this.closeModal();
          this.openMapModal();
        }));
        moreWrap.appendChild(topics);
        if (adviceList.length) {
          const notes = document.createElement('ul');
          notes.className = 'modal-note';
          for (const tip of adviceList) {
            const line = document.createElement('li');
            line.textContent = tip;
            notes.appendChild(line);
          }
          moreWrap.appendChild(notes);
        }

        const moreToggle = this._makeBtn('🔍 Hỏi thêm thông tin / Tra cứu', '', () => {
          const isOpen = moreWrap.style.display !== 'none';
          moreWrap.style.display = isOpen ? 'none' : 'flex';
          moreToggle.textContent = isOpen ? '🔍 Hỏi thêm thông tin / Tra cứu' : '▲ Thu gọn phần hỏi thêm';
        });
        body.appendChild(moreToggle);
        body.appendChild(moreWrap);

        // NPC Side Quest hook if applicable
        const npcQuest = Object.values(CFG.QUEST_DEFS || {}).find((q) => q.npcId === npc.id);
        if (npcQuest && (this.sim.quests[npcQuest.id] === 'active' || this.sim.canOfferQuest(npcQuest.id))) {
          const qStatus = this.sim.quests?.[npcQuest.id] || 'available';
          const qProgressLine = npcQuest.id === 'chu_hung_trust'
            ? `<br>📊 Tiến độ: Đã trả <b>${fmt(this.sim.totalDebtPaid)}</b> / 1.000.000đ · Uy tín: <b>${this.sim.reputation}</b> / 14`
            : '';
          const qCard = document.createElement('div');
          qCard.className = 'mg-outfit-card wishlist';
          qCard.innerHTML = `
            <div class="mg-outfit-head">
              <strong>📜 Nhiệm vụ: ${npcQuest.title}</strong>
              <span>${qStatus === 'active' ? 'Đang làm' : 'Lời mời'}</span>
            </div>
            <p class="mg-outfit-desc">${npcQuest.desc}${qProgressLine}<br>🎁 Thưởng: ${npcQuest.rewardText}</p>
          `;
          if (this.sim.canClaimQuest(npcQuest.id)) {
            qCard.appendChild(this._makeBtn('🎁 Hoàn thành & Nhận thưởng ngay!', 'primary', () => {
              if (!this.sim.claimQuest(npcQuest.id).ok) return;
              this.sim.saveToStorage();
              this.sound?.playSfx('coin');
              this.closeModal();
              this.refreshAll();
            }));
          } else if (qStatus === 'available') {
            qCard.appendChild(this._makeBtn('📌 Nhận nhiệm vụ này', 'primary', () => {
              if (!this.sim.acceptQuest(npcQuest.id).ok) return;
              this.sim.saveToStorage();
              this.closeModal();
              this.refreshAll();
            }));
          }
          body.appendChild(qCard);
        }
      });
    }

    openEndingModal() {
      const arc = global.NobodyDebtArc;
      const endKey = this.sim.flags.ending;
      const ending = arc.ending(this.sim);
      const endings = arc.ENDINGS;
      const key = 'nobody_hanoi_endings_v1';
      let unlocked = [];
      try {
        const stored = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(stored)) unlocked = [...new Set(stored.filter(id => Object.hasOwn(endings, id)))];
      } catch {}
      if (ending && !unlocked.includes(endKey)) unlocked.push(endKey);
      try { localStorage.setItem(key, JSON.stringify(unlocked)); } catch {}
      const oDef = CFG.OUTFIT_DEFS?.[this.sim.outfit];
      const vDef = CFG.VEHICLE_DEFS?.[this.sim.vehicle];
      this.openModal(ending?.title || 'KẾT THÚC', (body) => {
        if (ending) {
          const hero = document.createElement('section');
          hero.className = 'ending-hero';
          const art = global.HanoiTimeScenes.imageElement(this.world, ending.zone, this.sim.isVictory() ? 8 : 20, 'ending-art');
          const copy = document.createElement('div');
          const badge = document.createElement('strong');
          badge.className = 'ending-badge';
          badge.textContent = ending.badge;
          const line = document.createElement('p');
          line.textContent = ending.line;
          copy.append(badge, line);
          if (ending.context) {
            const context = document.createElement('p');
            context.className = 'ending-context';
            context.textContent = ending.context;
            copy.appendChild(context);
          }
          hero.append(art, copy);
          body.appendChild(hero);
        }
        const collection = document.createElement('details');
        collection.className = 'ending-collection';
        const count = document.createElement('summary');
        count.textContent = `Kết cục đã mở khóa · ${unlocked.length}/${Object.keys(endings).length}`;
        collection.appendChild(count);
        const list = document.createElement('ul');
        for (const [id, entry] of Object.entries(endings)) {
          const row = document.createElement('li');
          row.textContent = unlocked.includes(id) ? entry.title : 'Chưa mở khóa';
          list.appendChild(row);
        }
        collection.appendChild(list);
        body.appendChild(collection);
        this._appendEndingReflection(body);
        const box = document.createElement('div');
        box.className = `mg-summary-box ${this.sim.isVictory() ? 'good' : 'danger'}`;
        box.innerHTML = `
          <strong>Tổng kết Ngày ${this.sim.day}/${CFG.MAX_DAYS}</strong>
          <p>Tiền mặt: ${fmt(this.sim.money)} • Đã trả nợ: ${fmt(this.sim.totalDebtPaid)} • Nợ còn: ${fmt(this.sim.debt)}</p>
          <p>Trang phục: ${oDef?.name || 'Mặc định'} • Xe: ${vDef?.name || 'Đi bộ'}</p>
          <p>Chỉ số: Thể chất ${this.sim.skills.physical} | Giao tiếp ${this.sim.skills.social} | Kỹ thuật ${this.sim.skills.craft} | Vận hành ${this.sim.skills.logistics} | Khéo léo ${this.sim.skills.dexterity} | Thông minh ${this.sim.skills.intelligence}</p>
        `;
        body.appendChild(box);
        body.appendChild(this._makeBtn('↻ Chơi Lại Từ Ngày 1', 'primary', () => {
          document.getElementById('btn-reset')?.click();
        }));
      });
    }

    _openChessPuzzle() {
      this.openModal('Một nước chiếu bí', body => {
        const board = document.createElement('div');
        board.className = 'chess-puzzle-board';
        board.setAttribute('role', 'img');
        board.setAttribute('aria-label', 'Cột 1 đến 9 từ trái qua phải. Tướng đen ở cột 5 hàng 1. Xe đỏ ở cột 4 và 6 hàng 2, Mã đỏ cột 3 hàng 3, Tốt đỏ cột 5 hàng 6, Tướng đỏ cột 5 hàng 10.');
        for (const [file, rank, piece, black] of [
          [5, 1, 'Tướng', true], [4, 2, 'Xe'], [6, 2, 'Xe'],
          [3, 3, 'Mã'], [5, 6, 'Tốt'], [5, 10, 'Tướng']
        ]) {
          const token = document.createElement('span');
          token.className = black ? 'chess-black' : 'chess-red';
          token.textContent = piece;
          token.style.gridColumn = file;
          token.style.gridRow = rank;
          if (file === 4 && rank === 2) token.classList.add('chess-moving-rook');
          board.appendChild(token);
        }
        const copy = document.createElement('div');
        const hint = document.createElement('p');
        hint.textContent = 'Cụ Kính giao bên đỏ đi trước. Đếm cột từ trái sang, hàng từ trên xuống. Đi Xe bên trái để Tướng đen hết đường thoát.';
        const feedback = document.createElement('p');
        feedback.setAttribute('role', 'status');
        const choices = document.createElement('div');
        choices.className = 'modal-actions';
        const moves = [
          ['Xe sang cột 2, hàng 2', 'Xe chưa chiếu Tướng. Thử tìm một nước vào cùng cột với Tướng đen.'],
          ['Xe sang cột 5, hàng 2', null],
          ['Xe lùi cột 4, hàng 3', 'Nước này không chiếu Tướng. Nhìn hai Xe đang giữ hàng 2.']
        ];
        for (const [label, miss] of moves) {
          choices.appendChild(this._makeBtn(label, '', () => {
            if (miss) { feedback.textContent = miss; return; }
            board.querySelector('.chess-moving-rook').style.gridColumn = 5;
            board.setAttribute('aria-label', 'Xe đỏ vừa đi sang cột 5 hàng 2 và chiếu bí Tướng đen.');
            feedback.textContent = 'Chiếu bí! Xe bên phải giữ Xe chiếu. Mã giữ đường thoát bên trái, Xe bên phải chặn đường bên kia.';
            choices.replaceChildren(this._makeBtn(
              this.sim.flags.chessPuzzleSolved ? 'Ngồi nghe giải thế (+2 Thông minh · 1h)' : 'Ngồi nghe giải thế (+3 Thông minh · 1h)',
              'primary', () => {
                this.sim.relaxAtPark('chess_puzzle');
                this.closeModal();
                this.refreshAll();
              }, 1
            ));
          }));
        }
        copy.append(hint, choices, feedback);
        const layout = document.createElement('section');
        layout.className = 'chess-puzzle';
        layout.append(board, copy);
        body.appendChild(layout);
      });
    }

    _appendRecoveryShortcuts(actions, suggestions = ['home', 'eat']) {
      if (suggestions.includes('home')) {
        actions.appendChild(this._makeBtn('🏠 Về Ngõ Trọ nghỉ ngơi / ngủ qua đêm', 'primary', () => this._openHomeTrip()));
      }
      if (suggestions.includes('eat')) {
        const current = this.world.zoneId;
        const nearby = current === 'street' || current === 'food_street';
        const zoneId = nearby ? current : 'street';
        const spot = Zones.getZone(zoneId).spots.find(s => s.id === (zoneId === 'street' ? 'rice_shop' : 'banhmi_cart'));
        const label = zoneId === 'street' ? 'Ăn cơm bình dân (35.000đ)' : 'Mở Xe Bánh Mì Vỉa Hè (20.000đ)';
        actions.appendChild(this._makeBtn(nearby ? `🍚 ${label} ngay ở khu này` : `🍚 Sang Khu 2 · ${label}`, 'primary', () => {
          if (nearby) {
            this.openSpotInteraction(spot);
          } else {
            this.closeModal({ skipAlerts: true });
            this.travelToZone(zoneId, this.travelMode, { spawnX: spot.x });
          }
        }));
      }
      if (suggestions.includes('park')) {
        actions.appendChild(this._makeBtn('🌿 Ra Công Viên Bờ Hồ hóng gió (0đ • +7 Tinh thần)', 'primary', () => {
          this.closeModal();
          this.travelToZone('park', this.travelMode);
        }));
      }
      if (suggestions.includes('clinic')) {
        actions.appendChild(this._makeBtn('💊 Sang Nhà Thuốc Chợ Hôm (Khu 6) mua thuốc', 'primary', () => {
          this.closeModal();
          this.travelToZone('market', this.travelMode);
        }));
      }
    }

    _openMorningDayModal() {
      const msg = this.sim.flags.morningBanner;
      const ledger = this.sim.flags.morningSummaryPending ? this.sim.getMorningSummaryText() : '';
      if (!msg && !ledger) return;
      this.sim.flags.morningBanner = null;
      this.sim.flags.morningSummaryPending = false;
      this.sim.saveToStorage();
      this.openModal(`☀️ Buổi Sáng Ngày ${this.sim.day}/${CFG.MAX_DAYS}`, (body) => {
        this.appendStoryCallout(body, this.sim.getWeatherLabel(), msg || 'Một ngày mới ngoài ngõ.');
        if (ledger) {
          const note = document.createElement('p');
          note.className = 'modal-note';
          note.textContent = ledger;
          body.appendChild(note);
        }

        const actions = document.createElement('div');
        actions.className = 'modal-actions';
        if (this.sim.keyErrand?.status === 'accepted' && this.sim.day === this.sim.keyErrand.dueDay) {
          actions.appendChild(this._makeBtn('📌 Ghim Quán Phở Chị Hoa (Khu 3) lên Bản Đồ', 'primary', () => {
            this.sim.setPinnedDest({ zoneId: 'food_street', spotId: 'chi_hoa', label: 'Quán Phở Chị Hoa (Khu 3 · trước 10:00)' });
            this.sim.saveToStorage();
            this.renderStoryBanner();
            this.closeModal();
          }));
        }
        actions.appendChild(this._makeBtn('🚶 Bắt đầu ngày mới', 'primary', () => this.closeModal()));
        body.appendChild(actions);
      });
    }

    _vitalMessage(gate) {
      if (gate.code !== 'LOW_HUNGER') return gate.message;
      const zone = this.world.zoneId;
      const food = zone === 'street' ? 'Quán Cơm Bình Dân ngay ở khu này (35.000đ)'
        : zone === 'food_street' ? 'Xe Bánh Mì ngay ở khu này (20.000đ)' : '';
      return food ? `Độ no chỉ còn ${this.sim.hunger}/100. Minh có thể ghé ${food} ăn lót dạ trước khi làm tiếp.` : gate.message;
    }

    _appendNightAlleyOffer(body) {
      const card = document.createElement('section');
      card.className = 'story-intro-card';
      const heading = document.createElement('h4');
      heading.textContent = 'Xấp giấy dưới đèn';
      const line = document.createElement('p');
      card.append(heading, line);
      const choice = this.sim.flags.nightAlleyChoice;
      if (choice === 'hand_out') {
        line.textContent = 'Linh: “Tối ấy em thấy anh gặp người quen ngay cửa sới. Nếu họ có hỏi, cứ kể thật anh làm gì ở đây.”';
      } else if (choice === 'decline') {
        line.textContent = 'Linh: “Cái ghế hôm ấy em vẫn để bên cửa. Khi nào mỏi chân, anh ghé ngồi.”';
      } else {
        line.textContent = 'Linh đặt xấp giấy lên bàn. “Họ trả tám chục nghìn để anh mời khách vào sới trong một giờ. Nãy giờ em thấy mấy người quen ngoài đầu ngõ. Anh cân nhắc nhé.”';
        const actions = document.createElement('div');
        actions.className = 'mg-actions';
        const choose = option => {
          const gate = option === 'hand_out' ? this.sim.checkVitalGate('game') : { ok: true };
          if (!gate.ok) {
            this._openVitalWarningModal(gate);
            return;
          }
          const result = this.sim.resolveNightAlleyOffer(option);
          if (!result.ok) return;
          this.sim.saveToStorage();
          if (result.slept || this.sim.isGameOver()) {
            this.closeModal();
            this.refreshAll();
          } else {
            this.openNpcDialogue(Npcs.NAMED_NPCS.be_linh);
          }
        };
        actions.append(
          this._makeBtn('Nhận phát giấy mời (+80.000đ, −8 Thể lực, −2 Uy tín, 1h)', '', () => choose('hand_out'), 1),
          this._makeBtn('Trả lại xấp giấy, ngồi nói chuyện (+4 Tinh thần)', '', () => choose('decline'))
        );
        card.appendChild(actions);
      }
      body.appendChild(card);
    }

    _appendDebtSchedule(body, deadline) {
      const card = document.createElement('section');
      card.className = 'story-intro-card';
      const heading = document.createElement('h4');
      heading.textContent = 'Lịch góp và tất toán';
      const dates = document.createElement('ul');
      for (const day of [...CFG.WEEKLY_CHECK_DAYS, CFG.MAX_DAYS]) {
        const line = document.createElement('li');
        const target = day === CFG.MAX_DAYS ? 'Trả hết phần nợ còn lại' : `Góp ${fmt(CFG.WEEKLY_MIN_PAYMENT)} trong kỳ`;
        const current = this.sim.debt > 0 && day === deadline.dueDay ? ' · Kỳ hiện tại' : '';
        line.textContent = `Ngày ${day} · ${target}${current}`;
        dates.appendChild(line);
      }
      const penalty = document.createElement('p');
      penalty.textContent = `Chốt vào cuối ngày. Nếu dư nợ thấp hơn mức góp, có thể trả hết. Tiền trong túi chỉ tính khi đã nộp ở Sổ Nợ. Thiếu một kỳ: cộng ${fmt(CFG.OVERDUE_PENALTY_DEBT)} nợ, mất 24 Tinh thần và 12 Sức khỏe. Nộp sau vẫn tính là lỡ kỳ. Lỡ ${CFG.MAX_OVERDUE_STRIKES} kỳ thì bị siết nợ và kết thúc ván.`;
      const final = document.createElement('p');
      final.textContent = 'Cuối ngày 30, còn nợ sẽ phải bảo lưu nếu chưa thương lượng được lịch mới. Nếu đã có thỏa thuận gia hạn, dư nợ chuyển sang hẹn ngày 37.';
      card.append(heading, dates, penalty, final);
      body.appendChild(card);
    }

    _renderVitalBlockInsideModal(body, actions, gate) {
      const box = document.createElement('div');
      box.className = 'mg-vital-alert';
      box.innerHTML = `<strong>${gate.title}</strong><p style="margin-top:6px">${this._vitalMessage(gate)}</p>`;
      body.appendChild(box);
      this._appendRecoveryShortcuts(actions, gate.suggestions);
    }

    _openVitalWarningModal(gate, isProactive = false) {
      if (!gate) return;
      this.sound?.playSfx('warn');
      this.openModal(isProactive ? '⚠️ Nhắc Nhở Thể Trạng' : '⛔ Chưa Thể Làm / Chơi Lúc Này', (body) => {
        const box = document.createElement('div');
        box.className = 'mg-vital-alert';
        box.innerHTML = `<strong>${gate.title}</strong><p style="margin-top:8px">${this._vitalMessage(gate)}</p>`;
        body.appendChild(box);

        const actions = document.createElement('div');
        actions.className = 'modal-actions';
        this._appendRecoveryShortcuts(actions, gate.suggestions);
        actions.appendChild(this._makeBtn('✓ Đã hiểu', '', () => this.closeModal()));
        body.appendChild(actions);
      });
    }

    openOpeningStoryModal() {
      if (!global.HanoiOpeningFilm) return;
      this.closeMapModal();
      this.sound?.prepareOpening();
      this.openModal('Ngõ Nhỏ, Đời Lớn', (body) => {
        this.elModal.querySelector('.modal-card')?.classList.add('intro-modal-card');
        const film = global.HanoiOpeningFilm.mount(body, () => this.closeModal(), {
          replay: this.sim.hasSeenStory('intro_done'),
          onPlayback: (elapsed, playing) => this.sound?.setOpeningPlayback(elapsed, playing),
        });
        this.openingFilm = film;
        this._modalCleanup = () => {
          film.dispose();
          this.openingFilm = null;
          this.sim.markStorySeen('intro_done');
          this.sim.saveToStorage();
        };
      });
      this.sound?.setActivity('film', 'opening');
      this.elModalBody.querySelector('.opening-controls button')?.focus({ preventScroll: true });
    }

    openStoryBeatModal(beat) {
      if (!beat) return;
      if (beat.id === 'day15_hotpot') { this._openHotpot(); return; }
      this.sound?.playSfx('popup');
      this.openModal(`📖 ${beat.chapter}`, (body) => {
        const card = document.createElement('div');
        card.className = 'story-intro-card';
        card.innerHTML = `
          <span class="story-intro-tag">${beat.chapter}</span>
          <h3 class="story-intro-title">${beat.title}</h3>
          <p class="story-intro-body">${beat.body}</p>
        `;
        body.appendChild(card);

        const actions = document.createElement('div');
        actions.className = 'modal-actions';
        actions.appendChild(this._makeBtn('✓ Ghi nhớ & Tiếp tục', 'primary', () => this.closeModal()));
        body.appendChild(actions);
      });
    }

    openCreditsModal() {
      this.openModal('Thông tin & bản quyền', body => {
        const notice = document.createElement('section');
        notice.className = 'story-intro-card credits-notice';
        notice.innerHTML = `
          <h3>Ngõ Nhỏ, Đời Lớn</h3>
          <p>© 2026 AnthonyNguyen93 · Phần nội dung và mã do dự án sở hữu được bảo lưu quyền.</p>
          <p>Bạn có thể chơi và chia sẻ <a data-official-game-link href="https://anthonynguyen93.github.io/SomeOne-Game/" target="_blank" rel="noopener">link chơi chính thức</a>. Vui lòng xin phép trước khi đăng lại bản game, phát hành bản sửa đổi hoặc bán lại phần thuộc quyền của dự án.</p>
          <p>Phông chữ Noto theo <a href="assets/fonts/LICENSE.txt" download="Noto-SIL-OFL.txt">SIL Open Font License 1.1</a>. Giọng phố tổng hợp bằng Piper, dùng mô hình huấn luyện trên <a href="https://ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus" target="_blank" rel="noopener">VAIS 1000</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>). Các tài sản của bên thứ ba giữ giấy phép riêng.</p>
        `;
        const canonical = document.querySelector('link[rel="canonical"]');
        if (canonical) notice.querySelector('[data-official-game-link]').href = canonical.href;
        body.append(notice, this._makeBtn('Đóng', '', () => this.closeModal()));
      });
    }

    openStoryGuideModal() {
      const st = Story ? Story.getStoryState(this.sim) : { chapter: 'Chương 1', objective: '', zoneHint: 'alley' };
      this.openModal('📖 Dẫn Dắt Cốt Truyện & Lộ Trình', (body) => {
        const card = document.createElement('div');
        card.className = 'story-intro-card';
        card.innerHTML = `
          <span class="story-intro-tag">${st.chapter} • Ngày ${this.sim.day}/30</span>
          <h3 class="story-intro-title">Việc Cần Làm Lúc Này</h3>
          <p class="story-intro-body">${st.objective}</p>
        `;
        body.appendChild(card);

        const tips = document.createElement('div');
        tips.className = 'modal-note';
        tips.innerHTML = `
          <strong>🗺️ Lộ trình 30 ngày trả nợ 15.000.000đ:</strong><br>
          1. <b>Khởi đầu (Ngày 1–4):</b> Hỏi Bà Tâm / Chú Hùng → Làm Trông xe (Khu 4), Phát tờ rơi (Khu 4) hoặc Ve chai / Phụ hồ (Khu 5).<br>
          2. <b>Lên tay nghề (Ngày 5–14):</b> Tắm sạch ở Ngõ Trọ, ghé Chợ Cô Lan (Khu 6) mua đồ gọn gàng, học chứng chỉ Pha chế (150k) hoặc Shipper (${fmt(CFG.CERTIFICATES.delivery.cost)} + thuê xe) / Sửa xe (400k).<br>
          3. <b>Giữ sức:</b> Chừa giờ ăn và nghỉ trước ca nặng. Ba ngày liền giữ Độ no trên 20, không bị thương hay ngất sẽ được +5 Tinh thần vào sáng hôm sau.<br>
          4. <b>Sau khi sạch nợ:</b> Tích lũy mua Wave, dành quỹ cho mẹ và giúp Chị Hoa mở quán. Trọ bậc 2 giúp hồi sức tốt hơn. Để đạt kết cục Đổi đời, giữ ít nhất 5.000.000đ với trọ bậc 2 hoặc để dành 12.000.000đ tới cuối ngày 30.
        `;
        body.appendChild(tips);

        const actions = document.createElement('div');
        actions.className = 'modal-actions';
        actions.appendChild(this._makeBtn('🎬 Xem lại mở đầu cốt truyện', '', () => {
          this.openOpeningStoryModal();
        }));
        actions.appendChild(this._makeBtn('✓ Đóng', 'primary', () => this.closeModal()));
        body.appendChild(actions);
      });
    }

    _makeBtn(label, variant, onClick, hours = undefined) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `btn ${variant}`;
      b.textContent = label;
      b.addEventListener('click', () => {
        if (hours !== undefined) this._withDebtWarning(hours, onClick);
        else onClick();
      });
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
