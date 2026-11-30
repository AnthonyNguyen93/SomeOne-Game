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
      this.elMapGrid = document.getElementById('map-grid');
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
          if (!this.sim.isGameOver() && !this._isModalOpen()) {
            this._maybeShowPendingAlertsOrBeats();
          }
        },
        onZoneChange: (z) => {
          this.sound?.setContext({ zoneId: z.id, hour: this.sim.hour, mood: this.sim.mood });
          this.sound?.playSfx('transition');
          this.sim.setWorldPosition(z.id, this.world.playerX);
          this.sim.addLog(`Đi tới khu vực: ${z.name}.`, 'info');
          if (z.id === 'night_alley' && this.sim.hour < 18) {
            this.sim.addLog('Ngõ Đèn Mờ ban ngày đang đóng cửa (chỉ mở từ 18:00–24:00).', 'warn');
          }
          this.renderHUD();
          this.renderStoryBanner();
          this.renderLogs();
          this.sim.saveToStorage();
          // Auto-open lodging when arriving home via 🏠 Về Trọ button
          if (this._pendingLodgingOpen && z.id === 'alley') {
            this._pendingLodgingOpen = false;
            requestAnimationFrame(() => {
              const lodgingSpot = Zones.getZone('alley').spots.find((s) => s.id === 'lodging');
              if (lodgingSpot) this.openSpotInteraction(lodgingSpot);
            });
          }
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
      for (const channel of ['music','ambience','sfx']) {
        const slider=document.getElementById('mix-'+channel);
        if(slider&&this.sound){slider.value=this.sound.levels[channel];slider.addEventListener('input',()=>{this.sound.unlock();this.sound.setLevels({[channel]:Number(slider.value)});});}
      }
      audioBtn?.addEventListener('click', () => {
        if (!this.sound) return;
        this.sound.toggleMute();
        syncAudioBtn();
      });

      this.world.loadAssets((portraits) => {
        this.portraits = portraits;
        this.renderPortrait();
      });
      // Restore saved zone & valid position (defaults to Ngõ Trọ on fresh Day 1)
      const savedZone = this.sim.worldState?.zoneId || 'alley';
      const savedX = this.sim.worldState?.playerX ?? 360;
      this.world.moveToZone(savedZone, savedX, { instant: true });
      this.world.start();

      document.getElementById('btn-home')?.addEventListener('click', () => {
        if (this.world.zoneId === 'alley') {
          const lodgingSpot = Zones.getZone('alley').spots.find((s) => s.id === 'lodging');
          if (lodgingSpot) this.openSpotInteraction(lodgingSpot);
        } else {
          this.travelToZone('alley', this.travelMode, {
            spawnX: 360,
            travelHint: '🏠 Đang về Ngõ Trọ nghỉ ngơi...',
            openLodgingOnArrive: true
          });
        }
      });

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
        if (!this.elHudUtils) return;
        const open = this.elHudUtils.classList.toggle('open');
        this.elMobileToolsBtn.setAttribute('aria-expanded', String(open));
        this.elMobileToolsBtn.classList.toggle('active', open);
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
          });
          this.renderMapGrid();
        });
      });

      window.addEventListener('keydown', (e) => {
        if (e.code === 'KeyM') {
          const tag = document.activeElement && document.activeElement.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA') return;
          if (this.elMapModal && !this.elMapModal.classList.contains('hidden')) {
            this.closeMapModal();
          } else {
            this.openMapModal();
          }
        } else if (e.code === 'Escape') {
          this.closeModal();
          this.closeMapModal();
        }
      });

      document.getElementById('btn-save')?.addEventListener('click', () => {
        if (this.world) this.sim.setWorldPosition(this.world.zoneId, this.world.playerX);
        this.sim.saveToStorage();
        this.sim.addLog('Đã lưu tiến trình vào bộ nhớ trình duyệt.', 'good');
        this.renderLogs();
      });

      document.getElementById('btn-reset')?.addEventListener('click', () => {
        this._pendingLodgingOpen = false;
        this._lastWarnKey = null;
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
        this.sim.addLog(`Không đủ ${fmt(plan.cost)} để đi bằng ${plan.label}.`, 'warn');
        this.renderLogs();
        return false;
      }

      if (!opts.debtConfirmed && this.sim.getDebtRolloverWarning(plan.hours)) {
        this.closeMapModal();
        this._withDebtWarning(plan.hours, () => this.travelToZone(targetId, mode, { ...opts, debtConfirmed: true })); return false;
      }
      const prevDay = this.sim.day;
      if (plan.cost > 0 || plan.hours > 0 || plan.staminaDelta !== 0) {
        this.sim.applyAction({
          hours: plan.hours,
          moneyDelta: -plan.cost,
          staminaDelta: plan.staminaDelta,
          allowExhaustion: true,
          logText: `Di chuyển bằng ${plan.label} tới ${Zones.getZone(targetId).name}.`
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

    openMapModal() {
      if (!this.elMapModal) return;
      this.closeModal();
      this.world.paused = true;
      this.sound?.setActivity('menu');
      const bikeBtn = document.getElementById('btn-mode-bike');
      if (bikeBtn) {
        bikeBtn.textContent = this.sim.hasBike() ? '🏍️ Tự lái xe (0đ)' : '🏍️ Xe ôm (20.000đ)';
      }
      this.renderMapGrid();
      this.elMapModal.classList.remove('hidden');
    }

    closeMapModal() {
      if (this.elMapModal) this.elMapModal.classList.add('hidden');
      if (this.world) this.world.paused = false;
      this.sound?.setActivity('street');
    }

    renderMapGrid() {
      if (!this.elMapGrid) return;
      this.elMapGrid.innerHTML = '';

      for (const z of Object.values(Zones.ZONES)) {
        const isCurrent = z.id === this.world.zoneId;
        const card = document.createElement('div');
        card.className = 'map-node' + (isCurrent ? ' current' : '');
        if (global.HanoiPaintedWorld) {
          const picture = global.HanoiTimeScenes.imageElement(this.world,z.id,this.sim.hour,'painted-map-scene');
          picture.loading = 'lazy';
          card.appendChild(picture);
        }

        const title = document.createElement('h4');
        title.textContent = (isCurrent ? '📍 ' : '') + z.name;
        card.appendChild(title);

        const sub = document.createElement('p');
        sub.style.fontSize = '11.5px';
        sub.style.color = '#98a0b2';
        sub.textContent = z.subtitle;
        card.appendChild(sub);
        const neighbor = Npcs.getZoneNpcs(z.id)[0];
        if(neighbor){const availability=document.createElement('p');availability.className='map-neighbor';availability.textContent=`${neighbor.name.split(' (')[0]} · ${Npcs.visitingHint(neighbor,this.sim.hour)}`;card.appendChild(availability);}

        const spotsDiv = document.createElement('div');
        spotsDiv.className = 'map-spots';
        for (const sp of z.spots) {
          const tag = document.createElement('span');
          tag.className = 'map-tag';
          if (sp.jobId && !this.sim.canDoJob(sp.jobId).ok) {
            tag.classList.add('locked');
            tag.textContent = `🔒 ${sp.label}`;
          } else {
            tag.textContent = sp.label;
          }
          spotsDiv.appendChild(tag);
        }
        card.appendChild(spotsDiv);

        const isPinned = Boolean(this.sim.pinnedDest && this.sim.pinnedDest.zoneId === z.id);
        const btnRow = document.createElement('div');
        btnRow.className = 'mg-actions';
        btnRow.style.justifyContent = 'stretch';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn' + (isCurrent ? '' : ' primary');
        btn.style.flex = '1';
        if (isCurrent) {
          btn.textContent = 'Đang đứng tại đây';
          btn.disabled = true;
        } else {
          const plan = Zones.computeTravelCost(this.world.zoneId, z.id, this.travelMode, this.sim);
          const costPart = plan.cost > 0 ? fmt(plan.cost) : '0đ';
          const timePart = plan.hours ? `${plan.hours}h` : 'Nhanh';
          const stamPart = plan.staminaDelta < 0 ? ` · ${plan.staminaDelta} Thể lực` : '';
          btn.textContent = `Đi tới (${costPart} • ${timePart}${stamPart})`;
          btn.addEventListener('click', () => this.travelToZone(z.id, this.travelMode));
        }
        btnRow.appendChild(btn);

        const pinBtn = document.createElement('button');
        pinBtn.type = 'button';
        pinBtn.className = 'btn' + (isPinned ? ' active' : '');
        pinBtn.textContent = isPinned ? '✖ Bỏ ghim' : '📌 Ghim';
        pinBtn.addEventListener('click', () => {
          if (isPinned) {
            this.sim.setPinnedDest(null);
          } else {
            this.sim.setPinnedDest({ zoneId: z.id, spotId: z.spots?.[0]?.id || null, label: z.name });
          }
          this.renderMapGrid();
          this.renderStoryBanner();
          this.sim.saveToStorage();
        });
        btnRow.appendChild(pinBtn);
        card.appendChild(btnRow);

        this.elMapGrid.appendChild(card);
      }
    }

    _isModalOpen() {
      return Boolean(
        (this.elModal && !this.elModal.classList.contains('hidden')) ||
        (this.elMapModal && !this.elMapModal.classList.contains('hidden'))
      );
    }

    refreshAll(opts = {}) {
      if (this.world) {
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
      // 1. Trigger milestone story beats when reached
      const beat = Story ? Story.checkPendingStoryBeat(this.sim) : null;
      if (beat) {
        this.sim.markStorySeen(beat.id);
        this.sim.saveToStorage();
        this.openStoryBeatModal(beat);
        return;
      }
      // 2. Show morning day-transition hook (e.g. Chìa khóa để quên reminder / yesterday reflection)
      if (this.sim.flags.morningBanner) {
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

      const homeBtn = document.getElementById('btn-home');
      if (homeBtn) {
        if (z.id === 'alley') {
          homeBtn.title = 'Mở Phòng Trọ Bình Dân (0đ · 0h)';
        } else {
          const homePlan = Zones.computeTravelCost(z.id, 'alley', this.travelMode, this.sim);
          homeBtn.title = `Về Ngõ Trọ (${homePlan.label}: ${fmt(homePlan.cost)} • ${homePlan.hours}h${homePlan.staminaDelta ? ` • ${homePlan.staminaDelta} Thể lực` : ''})`;
        }
      }
      document.querySelectorAll('[data-zone-jump]').forEach((zb) => {
        const zid = zb.getAttribute('data-zone-jump');
        if (zid === z.id) {
          zb.title = 'Đang ở khu vực này (0đ)';
        } else {
          const p = Zones.computeTravelCost(z.id, zid, this.travelMode, this.sim);
          zb.title = `${p.label}: ${fmt(p.cost)} • ${p.hours}h${p.staminaDelta ? ` • ${p.staminaDelta} Thể lực` : ''}`;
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
    }

    renderLogs() {
      if (!this.elLogs) return;
      this.elLogs.innerHTML = '';
      for (const entry of this.sim.logs.slice(0, 9)) {
        const li = document.createElement('li');
        li.className = `log-item tone-${entry.tone || 'info'}`;
        li.innerHTML = `<span class="log-time">[N${entry.day} ${String(entry.hour).padStart(2, '0')}h]</span> ${entry.text}`;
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
      if (!this.elModal || !this.elModalBody) return;
      if (this._modalCleanup) {
        this._modalCleanup();
        this._modalCleanup = null;
      }
      this.elModal.querySelector('.modal-card')?.classList.remove('minigame-card');
      this.world.paused = true;
      this.sound?.setActivity('menu');
      this.elModalTitle.textContent = title;
      this.elModalBody.innerHTML = '';
      builder(this.elModalBody);
      this.elModal.classList.remove('hidden');
    }

    closeModal() {
      if (this._modalCleanup) {
        this._modalCleanup();
        this._modalCleanup = null;
      }
      if (this.elModal) {
        this.elModal.querySelector('.modal-card')?.classList.remove('minigame-card');
        this.elModal.classList.add('hidden');
      }
      if (this.world) this.world.paused = false;
      this.sound?.setActivity('street');
      if (!this.sim.isGameOver() && !this._isModalOpen()) {
        this._maybeShowPendingAlertsOrBeats();
      }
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
        if (['life','nightlife','story'].includes(spot.kind)) {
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
            this.sim.applyAction({ hours: 1, moodDelta: 4, hygieneDelta: 15, logText: 'Tạt gáo nước lạnh rửa mặt ở bể chung, đầu óc tỉnh táo hơn.' });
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
              logText: 'Ăn suất cơm bụi nóng hổi bên mặt phố cổ, bụng no ấm hẳn.', tone: 'good'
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
              logText: 'Ăn vội ổ bánh mì nóng trên vỉa hè.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Không đủ 20.000đ mua bánh mì.', 'warn');
            else this.sim.stats.todaySummary = this.sim.stats.todaySummary || 'ăn vội ổ bánh mì ở Phố Ẩm Thực';
            this.closeModal();
            this.refreshAll();
            if (this.sim.day > prevDay && this.sim.flags.morningBanner && !this.sim.isGameOver()) this._openMorningDayModal();
          }, 1));
        } else if (spot.id === 'pharmacy_market') {
          if (this.sim.statuses.injured > 0) {
            actions.appendChild(this._makeBtn(`🩹 Khám & bó vết thương (${fmt(CFG.CLINIC_HEAL_COST)} • Hết chấn thương)`, 'primary', () => {
              const res = this.sim.treatInjury();
              if (!res.ok) this.sim.addLog('Không đủ tiền khám vết thương!', 'warn');
              this.closeModal();
              this.refreshAll();
            }, 1));
          }
          actions.appendChild(this._makeBtn('💊 Mua thuốc bổ (60.000đ • +20 Sức khỏe • 1h)', '', () => {
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -60000, healthDelta: 20,
              logText: 'Uống liều thuốc bổ ở quầy thuốc đầu chợ, người bớt nhức mỏi.', tone: 'good'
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
            note.textContent = `Ca tranh 2.0 • Thời lượng: ${job.hours} tiếng • Lương cơ bản ~${fmt(job.basePay)}/${job.hours}h • Rủi ro: ${job.risk.label}.`;
            body.appendChild(note);
            this._appendActionPreview(body, { hours: job.hours, hungerDelta: -job.hungerCost, staminaDelta: -job.staminaCost }, true);

            if ((this.sim.stats.jobCounts[jobId] || 0) >= 3) {
              const q = this.sim.previewJobPay(jobId, 0.96);
              actions.appendChild(this._makeBtn(`Ca quen rút gọn — ${job.hours}h, ${fmt(q.pay)}, không thưởng tốc độ • bỏ minigame`, '', () => this._launchJobMinigame(runner, jobId, job, 'compact')));
            }
            if (jobId === 'shipper' && this.sim.campaign.broth.status === 'none' && this.sim.day < 30 && this.sim.hour <= 18) {
              actions.appendChild(this._makeBtn('Ca có lời hẹn — Nồi nước dùng Chị Hoa (xem trước)', '', () => this._openSpecialBrief('broth')));
            }
            if (jobId === 'mechanic') actions.appendChild(this._makeBtn('Ca có tình huống — Wave của khách đón con', '', () => this._launchJobMinigame(global.NobodyCampaignJobs, jobId, job, 'diagnostic')));
            actions.prepend(this._makeBtn(`🎮 Ca thường — ${job.name} (${job.hours}h) • Tranh 2.0`, 'primary', () => {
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
            note.textContent = `Ca tranh 2.0 • Thời lượng: ${job.hours} tiếng • Lương cơ bản ~${fmt(job.basePay)}/${job.hours}h • Rủi ro: ${job.risk.label}.`;
            body.appendChild(note);
            this._appendActionPreview(body, { hours: job.hours, hungerDelta: -job.hungerCost, staminaDelta: -job.staminaCost }, true);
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

    _launchJobMinigame(runner, jobId, job, mode = 'regular', resuming = false, confirmed = false) {
      if (!confirmed && !resuming && this.sim.getDebtRolloverWarning(job.hours)) {
        this._withDebtWarning(job.hours, () => this._launchJobMinigame(runner, jobId, job, mode, false, true));
        return;
      }
      if (!resuming && !this.sim.beginShift(jobId, mode).ok) return;
      const shift = this.sim.activeShift;
      if (!shift || shift.jobId !== jobId) return;
      const id = shift.id;
      this.sim.saveToStorage();
      this.openModal(`Ca làm 2.0: ${job.name}`, () => {});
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
      box.className = `mg-summary-box ${outcome.triggeredRisk || res.fainted ? 'danger' : 'good'}`;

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
        const injText = res.injuredGained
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
              <p style="color:#ffe5a8">👉 Quen giao quanh xóm rồi, sau này đủ Vận hành &gt;= 15, chứng chỉ &amp; xe máy thì quay lại Anh Tuấn nhận nhiệm vụ "Tay Lái 36 Phố Phường" nhé!</p>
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
        reactBox.innerHTML = `<strong>🗣️ Lời nhắn lúc này:</strong><p>${personalText || adviceList[0]}</p>`;
        body.appendChild(reactBox);

        // Expandable "Hỏi thêm" lookup container (collapsed by default so main dialog stays <= 2 sentences)
        const moreWrap = document.createElement('div');
        moreWrap.className = 'hidden';
        moreWrap.style.display = 'none';
        moreWrap.style.flexDirection = 'column';
        moreWrap.style.gap = '9px';

        const adviceBox = document.createElement('div');
        adviceBox.className = 'modal-note';
        adviceBox.textContent = `🧭 Tra cứu tình trạng: ${adviceList.join(' ')}`;
        moreWrap.appendChild(adviceBox);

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

        const moreToggle = this._makeBtn('🔍 Hỏi thêm thông tin / Tra cứu', '', () => {
          const isOpen = moreWrap.style.display !== 'none';
          moreWrap.style.display = isOpen ? 'none' : 'flex';
          moreToggle.textContent = isOpen ? '🔍 Hỏi thêm thông tin / Tra cứu' : '▲ Thu gọn phần hỏi thêm';
        });
        body.appendChild(moreToggle);
        body.appendChild(moreWrap);

        // NPC Side Quest hook if applicable
        const npcQuest = Object.values(CFG.QUEST_DEFS || {}).find((q) => q.npcId === npc.id);
        if (npcQuest) {
          const qStatus = this.sim.quests?.[npcQuest.id] || 'available';
          const qProgressLine = npcQuest.id === 'chu_hung_trust'
            ? `<br>📊 Tiến độ: Đã trả <b>${fmt(this.sim.totalDebtPaid)}</b> / 1.000.000đ · Uy tín: <b>${this.sim.reputation}</b> / 14`
            : '';
          const qCard = document.createElement('div');
          qCard.className = `mg-outfit-card${qStatus === 'claimed' ? ' equipped' : ' wishlist'}`;
          qCard.innerHTML = `
            <div class="mg-outfit-head">
              <strong>📜 Nhiệm vụ: ${npcQuest.title}</strong>
              <span>${qStatus === 'claimed' ? 'Đã hoàn thành ✅' : (qStatus === 'active' ? 'Đang làm' : 'Chưa nhận')}</span>
            </div>
            <p class="mg-outfit-desc">${npcQuest.desc}${qProgressLine}<br>🎁 Thưởng: ${npcQuest.rewardText}</p>
          `;
          if (qStatus !== 'claimed') {
            if (this.sim.canClaimQuest(npcQuest.id)) {
              qCard.appendChild(this._makeBtn('🎁 Hoàn thành & Nhận thưởng ngay!', 'primary', () => {
                this.sim.claimQuest(npcQuest.id);
                this.sim.saveToStorage();
                this.sound?.playSfx('coin');
                this.closeModal();
                this.refreshAll();
              }));
            } else if (qStatus === 'available') {
              qCard.appendChild(this._makeBtn('📌 Nhận nhiệm vụ này', 'primary', () => {
                this.sim.acceptQuest(npcQuest.id);
                this.sim.saveToStorage();
                this.closeModal();
                this.refreshAll();
              }));
            }
          }
          body.appendChild(qCard);
        }
      });
    }

    openQuestsModal() {
      this.openModal('📜 Nhiệm Vụ & Mục Tiêu Phố Cổ', (body) => {
        this._appendCampaignQuests(body);
        const dl = this.sim.getNextDebtDeadline();
        const mainGoal = document.createElement('div');
        mainGoal.className = 'mg-summary-box good';
        mainGoal.innerHTML = `
          <strong>🎯 Mục tiêu chính (30 ngày): Trả hết 15.000.000đ nợ</strong>
          <p>${this.sim.formatDebtProgressText()} • Tổng nợ còn: ${fmt(this.sim.debt)} • Mốc tiếp theo: Ngày ${dl.dueDay}</p>
        `;
        body.appendChild(mainGoal);

        const list = document.createElement('div');
        list.className = 'mg-outfit-list';

        if (this.sim.keyErrand && this.sim.keyErrand.status !== 'none') {
          const ke = this.sim.keyErrand;
          const keStateLabel = ke.status === 'completed_ontime'
            ? 'Đã giao đúng hẹn ✅'
            : (ke.status === 'completed_late'
              ? 'Đã giao muộn'
              : (ke.status === 'declined' ? 'Đã từ chối' : `Hẹn Ngày ${ke.dueDay} (06:00–<10:00)`));
          const keCard = document.createElement('div');
          keCard.className = `mg-outfit-card${ke.status === 'completed_ontime' ? ' equipped' : ' wishlist'}`;
          keCard.innerHTML = `
            <div class="mg-outfit-head"><strong>🔑 Chìa khóa để quên (Anh Tuấn → Chị Hoa)</strong><span>${keStateLabel}</span></div>
            <p class="mg-outfit-desc">Giao chùm chìa khóa cho Chị Hoa ở Quán Phở (Khu 3) từ 06:00 đến trước 10:00 sáng Ngày ${ke.dueDay || '-'} để nhận 40.000đ và lời giới thiệu việc làm.</p>
          `;
          list.appendChild(keCard);
        }

        for (const q of Object.values(CFG.QUEST_DEFS || {})) {
          const st = this.sim.quests?.[q.id] || 'available';
          const ready = st !== 'claimed' && this.sim.canClaimQuest(q.id);
          const npcName = Npcs?.NAMED_NPCS?.[q.npcId]?.name || q.npcId;
          const progressLine = q.id === 'chu_hung_trust'
            ? `<br>📊 Tiến độ: Đã trả <b>${fmt(this.sim.totalDebtPaid)}</b> / 1.000.000đ · Uy tín: <b>${this.sim.reputation}</b> / 14`
            : '';
          const card = document.createElement('div');
          card.className = `mg-outfit-card${st === 'claimed' ? ' equipped' : (ready ? ' wishlist' : '')}`;
          card.innerHTML = `
            <div class="mg-outfit-head">
              <strong>${st === 'claimed' ? '✅' : (ready ? '🎁' : '📜')} ${q.title} (${npcName})</strong>
              <span>${st === 'claimed' ? 'Đã nhận thưởng' : (ready ? 'Đủ điều kiện!' : (st === 'active' ? 'Đang làm' : 'Có thể nhận'))}</span>
            </div>
            <p class="mg-outfit-desc">${q.desc}${progressLine}<br>Phần thưởng: ${q.rewardText}</p>
          `;
          if (ready) {
            card.appendChild(this._makeBtn('🎁 Nhận thưởng ngay', 'primary', () => {
              this.sim.claimQuest(q.id);
              this.sim.saveToStorage();
              this.sound?.playSfx('coin');
              this.closeModal();
              this.refreshAll();
            }));
          }
          list.appendChild(card);
        }

        if (this.sim.flags.outfitWishlist) {
          const wDef = CFG.OUTFIT_DEFS?.[this.sim.flags.outfitWishlist];
          if (wDef) {
            const wCard = document.createElement('div');
            wCard.className = 'mg-outfit-card wishlist';
            wCard.innerHTML = `
              <div class="mg-outfit-head"><strong>⭐ Tâm nguyện: ${wDef.name}</strong><span>${fmt(wDef.cost)}</span></div>
              <p class="mg-outfit-desc">Ghé Sạp Cô Lan (Khu 6 Chợ) mua bộ đồ đã ngắm để nhận thưởng Tinh thần & Uy tín.</p>
            `;
            list.appendChild(wCard);
          }
        }
        body.appendChild(list);
      });
    }

    openEndingModal() {
      const titles = {
        TURNAROUND_KING: 'ĐỔI ĐỜI GIỮA LÒNG HÀ NỘI!',
        PROUD_CRAFTSMAN: 'THỢ CỨNG TRỤ CỘT PHỐ CỔ!',
        DEBT_FREE_SURVIVOR: 'TRẢ SẠCH NỢ — TRỤ LẠI THÀNH CÔNG',
        DEBT_CRUSHED: 'VỠ NỢ — BỊ CHỦ NỢ SIẾT',
        HEALTH_COLLAPSE: 'KIỆT SỨC NHẬP VIỆN',
        MOOD_BURNOUT: 'SUY SỤP TINH THẦN',
        TIME_UP_DEBT: 'HẾT HẠN 30 NGÀY'
      };
      const endKey = this.sim.flags.ending;
      const oDef = CFG.OUTFIT_DEFS?.[this.sim.outfit];
      const vDef = CFG.VEHICLE_DEFS?.[this.sim.vehicle];
      this.openModal(titles[endKey] || 'KẾT THÚC', (body) => {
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

    _appendRecoveryShortcuts(actions, suggestions = ['home', 'eat']) {
      if (suggestions.includes('home')) {
        actions.appendChild(this._makeBtn('🏠 Về Ngõ Trọ nghỉ ngơi / ngủ qua đêm', 'primary', () => {
          this.closeModal();
          if (this.world.zoneId === 'alley') {
            const lodgingSpot = Zones.getZone('alley').spots.find((s) => s.id === 'lodging');
            if (lodgingSpot) this.openSpotInteraction(lodgingSpot);
          } else {
            this.travelToZone('alley', this.travelMode, {
              spawnX: 360,
              travelHint: '🏠 Đang về Ngõ Trọ nghỉ ngơi...',
              openLodgingOnArrive: true
            });
          }
        }));
      }
      if (suggestions.includes('eat')) {
        actions.appendChild(this._makeBtn('🍚 Sang Khu 2 ăn Cơm Bình Dân (35.000đ) hoặc Bánh Mì', 'primary', () => {
          this.closeModal();
          this.travelToZone('street', this.travelMode);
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
      if (!msg) return;
      this.sim.flags.morningBanner = null;
      this.sim.saveToStorage();
      this.openModal(`☀️ Buổi Sáng Ngày ${this.sim.day}/${CFG.MAX_DAYS}`, (body) => {
        const card = document.createElement('div');
        card.className = 'story-intro-card';
        card.innerHTML = `
          <span class="story-intro-tag">${this.sim.getWeatherLabel()} • 06:00 Sáng</span>
          <h3 class="story-intro-title">Nhắn Nhủ Đầu Ngày</h3>
          <p class="story-intro-body">${msg}</p>
        `;
        body.appendChild(card);

        const actions = document.createElement('div');
        actions.className = 'modal-actions';
        if (this.sim.keyErrand?.status === 'accepted' && this.sim.day === this.sim.keyErrand.dueDay) {
          actions.appendChild(this._makeBtn('📌 Ghim Quán Phở Chị Hoa (Khu 3) lên Bản Đồ', 'primary', () => {
            this.sim.setPinnedDest({ zoneId: 'food_street', spotId: 'waiter_job', label: 'Quán Phở Chị Hoa (Khu 3 · trước 10:00)' });
            this.sim.saveToStorage();
            this.renderStoryBanner();
            this.closeModal();
          }));
        }
        actions.appendChild(this._makeBtn('🚶 Bắt đầu ngày mới', 'primary', () => this.closeModal()));
        body.appendChild(actions);
      });
    }

    _renderVitalBlockInsideModal(body, actions, gate) {
      const box = document.createElement('div');
      box.className = 'mg-vital-alert';
      box.innerHTML = `<strong>${gate.title}</strong><p style="margin-top:6px">${gate.message}</p>`;
      body.appendChild(box);
      this._appendRecoveryShortcuts(actions, gate.suggestions);
    }

    _openVitalWarningModal(gate, isProactive = false) {
      if (!gate) return;
      this.sound?.playSfx('warn');
      this.openModal(isProactive ? '⚠️ Nhắc Nhở Thể Trạng' : '⛔ Chưa Thể Làm / Chơi Lúc Này', (body) => {
        const box = document.createElement('div');
        box.className = 'mg-vital-alert';
        box.innerHTML = `<strong>${gate.title}</strong><p style="margin-top:8px">${gate.message}</p>`;
        body.appendChild(box);

        const actions = document.createElement('div');
        actions.className = 'modal-actions';
        this._appendRecoveryShortcuts(actions, gate.suggestions);
        actions.appendChild(this._makeBtn('✓ Đã hiểu', '', () => this.closeModal()));
        body.appendChild(actions);
      });
    }

    openOpeningStoryModal() {
      if (!Story || !Story.OPENING_SLIDES?.length) return;
      let idx = 0;
      const slides = Story.OPENING_SLIDES;

      this.openModal('📖 Vô Danh — Đời Phố Cổ', (body) => {
        const renderSlide = () => {
          body.innerHTML = '';
          this._appendPlaceArtwork(body,'alley');
          const s = slides[idx];
          const card = document.createElement('div');
          card.className = 'story-intro-card';
          card.innerHTML = `
            <span class="story-intro-tag">${s.tag} (${idx + 1}/${slides.length})</span>
            <h3 class="story-intro-title">${s.title}</h3>
            <p class="story-intro-body">${s.body}</p>
          `;
          body.appendChild(card);

          const actions = document.createElement('div');
          actions.className = 'mg-actions';
          if (idx > 0) {
            actions.appendChild(this._makeBtn('◀ Quay lại', '', () => {
              idx--;
              renderSlide();
            }));
          }
          if (idx < slides.length - 1) {
            actions.appendChild(this._makeBtn('Tiếp tục ▶', 'primary', () => {
              idx++;
              renderSlide();
            }));
            actions.appendChild(this._makeBtn('Bỏ qua vào ngõ', '', () => {
              this.sim.markStorySeen('intro_done');
              this.sim.saveToStorage();
              this.closeModal();
            }));
          } else {
            actions.appendChild(this._makeBtn('🚶 Bắt đầu mưu sinh tại Ngõ Trọ', 'primary', () => {
              this.sim.markStorySeen('intro_done');
              this.sim.saveToStorage();
              this.closeModal();
            }));
          }
          body.appendChild(actions);
        };
        renderSlide();
      });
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
          3. <b>Cân bằng sống còn:</b> Luôn giữ Thể lực, Độ no > 20, Tinh thần > 15 và Sạch sẽ >= 55. Hết lực thì về Ngõ Trọ nghỉ hoặc ăn Cơm Bình Dân trước khi làm tiếp!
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
