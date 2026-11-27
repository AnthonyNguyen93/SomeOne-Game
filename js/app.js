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

      const canvas = document.getElementById('world-canvas');
      this.world = new World({
        canvas,
        getHour: () => this.sim.hour,
        getWeather: () => this.sim.weather || 'clear',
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
        onZoneChange: (z) => {
          this.sound?.setContext({ zoneId: z.id, hour: this.sim.hour, mood: this.sim.mood });
          this.sound?.playSfx('transition');
          this.renderHUD();
          this.sim.addLog(`Đi tới khu vực: ${z.name}.`, 'info');
          if (z.id === 'night_alley' && this.sim.hour < 18) {
            this.sim.addLog('Ngõ Đèn Mờ ban ngày đang đóng cửa (chỉ mở từ 18:00–24:00).', 'warn');
          }
          this.renderLogs();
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
      audioBtn?.addEventListener('click', () => {
        if (!this.sound) return;
        this.sound.toggleMute();
        syncAudioBtn();
      });

      this.world.loadAssets((portraits) => {
        this.portraits = portraits;
        this.renderPortrait();
      });
      // Start fresh Day 1 at Phòng Trọ Bình Dân (alley) so the player clearly knows where home/lodging is
      if (this.sim.day === 1 && this.sim.hour === CFG.START_HOUR && this.sim.logs.length <= 1) {
        this.world.moveToZone('alley', 360, { instant: true });
      }
      this.world.start();

      document.getElementById('btn-home')?.addEventListener('click', () => {
        if (this.world.zoneId === 'alley') {
          const lodgingSpot = Zones.getZone('alley').spots.find((s) => s.id === 'lodging');
          if (lodgingSpot) this.openSpotInteraction(lodgingSpot);
        } else {
          this._pendingLodgingOpen = true;
          this.world.moveToZone('alley', 360, { travelHint: '🏠 Đang về Ngõ Trọ nghỉ ngơi...' });
        }
      });

      document.getElementById('btn-quests')?.addEventListener('click', () => {
        this.openQuestsModal();
      });

      document.getElementById('btn-story')?.addEventListener('click', () => {
        this.openStoryGuideModal();
      });

      document.querySelectorAll('[data-zone-jump]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const zid = btn.getAttribute('data-zone-jump');
          this.travelToZone(zid, 'walk', true);
          btn.blur();
        });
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
        this.sim.saveToStorage();
        this.sim.addLog('Đã lưu tiến trình vào bộ nhớ trình duyệt.', 'good');
        this.renderLogs();
      });

      document.getElementById('btn-reset')?.addEventListener('click', () => {
        this._pendingLodgingOpen = false;
        this._lastWarnKey = null;
        this.sim.reset();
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
      if (Story && !this.sim.hasSeenStory('intro_done') && !this.sim.isGameOver()) {
        this.openOpeningStoryModal();
      }
    }

    travelToZone(targetId, mode = this.travelMode, freeQuick = false) {
      if (this.sim.isGameOver()) return;
      this._pendingLodgingOpen = false;
      if (freeQuick) {
        this.world.moveToZone(targetId, 420, { travelHint: '🚶 Đang đi bộ sang...' });
        this.closeMapModal();
        return;
      }
      const plan = Zones.computeTravelCost(this.world.zoneId, targetId, mode, this.sim);
      if (!plan.ok) {
        this.closeMapModal();
        return;
      }
      if (plan.cost > 0 && !this.sim.canAfford(plan.cost)) {
        this.sim.addLog(`Không đủ ${fmt(plan.cost)} để đi bằng ${plan.label}.`, 'warn');
        this.renderLogs();
        return;
      }
      if (plan.cost > 0 || plan.hours > 0 || plan.staminaDelta !== 0) {
        this.sim.applyAction({
          hours: plan.hours,
          moneyDelta: -plan.cost,
          staminaDelta: plan.staminaDelta,
          allowExhaustion: true,
          logText: `Di chuyển bằng ${plan.label} tới ${Zones.getZone(targetId).name}.`
        });
      }
      this.closeMapModal();
      const hintIcon = mode === 'bus' ? '🚌 Đang đi xe buýt tới...' : (mode === 'bike' ? '🏍️ Đang chạy xe tới...' : '🚶 Đang đi bộ tới...');
      this.world.moveToZone(targetId, 420, { travelHint: hintIcon });
      this.refreshAll();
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
    }

    renderMapGrid() {
      if (!this.elMapGrid) return;
      this.elMapGrid.innerHTML = '';

      for (const z of Object.values(Zones.ZONES)) {
        const isCurrent = z.id === this.world.zoneId;
        const card = document.createElement('div');
        card.className = 'map-node' + (isCurrent ? ' current' : '');

        const title = document.createElement('h4');
        title.textContent = (isCurrent ? '📍 ' : '') + z.name;
        card.appendChild(title);

        const sub = document.createElement('p');
        sub.style.fontSize = '11.5px';
        sub.style.color = '#98a0b2';
        sub.textContent = z.subtitle;
        card.appendChild(sub);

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

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn' + (isCurrent ? '' : ' primary');
        if (isCurrent) {
          btn.textContent = 'Đang đứng tại đây';
          btn.disabled = true;
        } else {
          const plan = Zones.computeTravelCost(this.world.zoneId, z.id, this.travelMode, this.sim);
          btn.textContent = `Đi tới (${plan.cost > 0 ? fmt(plan.cost) : '0đ'}${plan.hours ? ` • ${plan.hours}h` : ' • Nhanh'})`;
          btn.addEventListener('click', () => this.travelToZone(z.id, this.travelMode, false));
        }
        card.appendChild(btn);

        this.elMapGrid.appendChild(card);
      }
    }

    _isModalOpen() {
      return Boolean(
        (this.elModal && !this.elModal.classList.contains('hidden')) ||
        (this.elMapModal && !this.elMapModal.classList.contains('hidden'))
      );
    }

    refreshAll() {
      this.renderHUD();
      this.renderStoryBanner();
      this.renderPortrait();
      this.renderLogs();
      this.sim.saveToStorage();
      if (this.sim.isGameOver()) {
        this.openEndingModal();
        return;
      }
      if (!this._isModalOpen()) {
        this._maybeShowPendingAlertsOrBeats();
      }
    }

    renderStoryBanner() {
      if (!Story) return;
      const st = Story.getStoryState(this.sim);
      if (this.elStoryChapter) this.elStoryChapter.textContent = st.chapter;
      if (this.elStoryObjective) this.elStoryObjective.textContent = st.objective;
    }

    _maybeShowPendingAlertsOrBeats() {
      if (this.sim.isGameOver() || this._isModalOpen()) return;
      // 1. Trigger milestone story beats when reached
      const beat = Story ? Story.checkPendingStoryBeat(this.sim) : null;
      if (beat) {
        this.sim.markStorySeen(beat.id);
        this.sim.saveToStorage();
        this.openStoryBeatModal(beat);
        return;
      }
      // 2. Proactively alert player if any vital drops dangerously low (prevents surprise collapse)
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
        this.elDeadline.textContent = dl.isFinal
          ? `Hạn cuối Ngày ${dl.dueDay}: còn ${fmt(dl.remainingMin)}`
          : `Chốt tuần Ngày ${dl.dueDay}: cần thêm ${fmt(dl.remainingMin)}`;
      }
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

      this.sound?.setContext({ zoneId: z.id, hour: this.sim.hour, mood: this.sim.mood });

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

    openModal(title, builder) {
      if (!this.elModal || !this.elModalBody) return;
      if (this._modalCleanup) {
        this._modalCleanup();
        this._modalCleanup = null;
      }
      this.elModal.querySelector('.modal-card')?.classList.remove('minigame-card');
      this.world.paused = true;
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
      if (!this.sim.isGameOver() && !this._isModalOpen()) {
        this._maybeShowPendingAlertsOrBeats();
      }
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
          info.textContent = `Chỗ ở hiện tại: ${tier.name} (${fmt(tier.rentPerNight)}/đêm) • Sạch sẽ: ${this.sim.hygiene}/100.`;
          body.appendChild(info);
          const napStam = 18 + (tier.id * 6);
          const napMood = 4 + (tier.id * 2);
          actions.appendChild(this._makeBtn(`💤 Chợp mắt nghỉ lấy sức (0đ • +${napStam} Thể lực, +${napMood} Tinh thần • 2h)`, '', () => {
            this.sim.restAtLodging();
            this.sound?.playSfx('click');
            this.closeModal();
            this.refreshAll();
          }));
          actions.appendChild(this._makeBtn('🛏️ Ngủ qua đêm (Sang ngày mới)', 'primary', () => {
            this.sim.sleep(false);
            this.sound?.playSfx('transition');
            this.closeModal();
            this.refreshAll();
          }));
          actions.appendChild(this._makeBtn('🚿 Tắm rửa & Giặt đồ (0đ • Sạch 100% • +6 Tinh thần • 1h)', '', () => {
            this.sim.washAndClean('bath');
            this.sound?.playSfx('wash');
            this.closeModal();
            this.refreshAll();
          }));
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
          }));
          actions.appendChild(this._makeBtn('🚿 Tắm rửa & Giặt sạch quần áo (0đ • Sạch sẽ 100% • +6 Tinh thần • 1h)', 'primary', () => {
            this.sim.washAndClean('bath');
            this.sound?.playSfx('wash');
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'debt_ledger') {
          const dl = this.sim.getNextDebtDeadline();
          const info = document.createElement('p');
          info.className = 'modal-note';
          info.textContent = `Nợ còn lại: ${fmt(this.sim.debt)}. Mốc ngày ${dl.dueDay} cần nộp thêm tối thiểu ${fmt(dl.remainingMin)}.`;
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
          actions.appendChild(this._makeBtn('🍚 Ăn cơm bình dân (35.000đ • +45 No, +8 Thể lực • 1h)', 'primary', () => {
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -35000, hungerDelta: 45, staminaDelta: 8, moodDelta: 4,
              logText: 'Ăn suất cơm bụi nóng hổi bên mặt phố cổ, bụng no ấm hẳn.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Không đủ 35.000đ ăn cơm bình dân!', 'warn');
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'banhmi_cart') {
          actions.appendChild(this._makeBtn('🥖 Mua bánh mì trứng (20.000đ • +26 No • 1h)', 'primary', () => {
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -20000, hungerDelta: 26, staminaDelta: 4,
              logText: 'Ăn vội ổ bánh mì nóng trên vỉa hè.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Không đủ 20.000đ mua bánh mì.', 'warn');
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'pharmacy_market') {
          if (this.sim.statuses.injured > 0) {
            actions.appendChild(this._makeBtn(`🩹 Khám & bó vết thương (${fmt(CFG.CLINIC_HEAL_COST)} • Hết chấn thương)`, 'primary', () => {
              const res = this.sim.treatInjury();
              if (!res.ok) this.sim.addLog('Không đủ tiền khám vết thương!', 'warn');
              this.closeModal();
              this.refreshAll();
            }));
          }
          actions.appendChild(this._makeBtn('💊 Mua thuốc bổ (60.000đ • +20 Sức khỏe • 1h)', '', () => {
            const res = this.sim.applyAction({
              hours: 1, moneyDelta: -60000, healthDelta: 20,
              logText: 'Uống liều thuốc bổ ở quầy thuốc đầu chợ, người bớt nhức mỏi.', tone: 'good'
            });
            if (!res.ok) this.sim.addLog('Không đủ 60.000đ mua thuốc.', 'warn');
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'park_bench') {
          actions.appendChild(this._makeBtn('🌿 Ngồi ghế đá hóng gió (0đ • +7 Tinh thần • Giải tỏa đỏ đen • 1h)', 'primary', () => {
            this.sim.relaxAtPark('bench');
            this.closeModal();
            this.refreshAll();
          }));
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
          }));
          actions.appendChild(this._makeBtn('♟️ Xem & đánh cờ tướng với các cụ (0đ • +2 Thông minh, +5 Tinh thần • 1h)', '', () => {
            this.sim.relaxAtPark('chess');
            this.sound?.playSfx('coin');
            this.closeModal();
            this.refreshAll();
          }));
        } else if (spot.id === 'ring_toss') {
          const gate = this.sim.checkVitalGate('game');
          if (!gate.ok) {
            this._renderVitalBlockInsideModal(body, actions, gate);
          } else if (ParkGambling) {
            this.elModal.querySelector('.modal-card')?.classList.add('minigame-card');
            this._modalCleanup = ParkGambling.mountRingToss(body, {
              sim: this.sim,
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
              }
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
            note.textContent = `Thời lượng: ${job.hours} tiếng • Lương cơ bản ~${fmt(job.basePay)}/${job.hours}h • Tiêu hao ${job.staminaCost} Thể lực, ${job.hungerCost} Độ no • Rủi ro: ${job.risk.label}.`;
            body.appendChild(note);

            actions.appendChild(this._makeBtn(`🎮 Bắt đầu ca ${job.name} (${job.hours}h)`, 'primary', () => {
              const liveGate = this.sim.checkVitalGate('job', jobId);
              if (!liveGate.ok) {
                this._openVitalWarningModal(liveGate);
                return;
              }
              this._launchJobMinigame(runner, jobId, job);
            }));
          } else {
            const note = document.createElement('p');
            note.className = 'modal-note';
            note.textContent = `Thời lượng: ${job.hours} tiếng • Lương cơ bản ~${fmt(job.basePay)}/${job.hours}h • Rủi ro: ${job.risk.label}.`;
            body.appendChild(note);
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
              actions.appendChild(this._makeBtn('📜 Thi chứng chỉ Shipper (200.000đ • 3h)', '', () => {
                const res = this.sim.earnCertificate('delivery');
                if (!res.ok) this.sim.addLog('Chưa đủ 200.000đ học chứng chỉ Shipper.', 'warn');
                this.closeModal();
                this.refreshAll();
              }));
            }
          } else if (spot.id === 'repair_shop' && !this.sim.certificates.repair) {
            actions.appendChild(this._makeBtn('📜 Học bằng nghề Sửa xe (400.000đ • 4h)', '', () => {
              const res = this.sim.earnCertificate('repair');
              if (!res.ok) this.sim.addLog('Chưa đủ 400.000đ học nghề Sửa xe.', 'warn');
              this.closeModal();
              this.refreshAll();
            }));
          } else if (spot.id === 'barista_job' && !this.sim.certificates.barista) {
            actions.appendChild(this._makeBtn('📜 Học chứng chỉ Pha chế (150.000đ • 3h)', '', () => {
              const res = this.sim.earnCertificate('barista');
              if (!res.ok) this.sim.addLog('Chưa đủ 150.000đ học Pha chế.', 'warn');
              this.closeModal();
              this.refreshAll();
            }));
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

    _launchJobMinigame(runner, jobId, job) {
      if (!this.elModal || !this.elModalBody || !runner) return;
      if (this._modalCleanup) {
        this._modalCleanup();
        this._modalCleanup = null;
      }
      this.elModal.querySelector('.modal-card')?.classList.add('minigame-card');
      this.elModalTitle.textContent = `Ca làm: ${job.name}`;
      this.elModalBody.innerHTML = '';

      this._modalCleanup = runner.start(jobId, this.elModalBody, {
        sim: this.sim,
        onComplete: (outcome) => {
          this._modalCleanup = null;
          const res = this.sim.resolveJobShift(jobId, outcome.performanceRatio, outcome.triggeredRisk);
          this.sound?.playSfx((outcome.triggeredRisk || res.fainted) ? 'error' : 'coin');
          this._renderMinigameResult(job, outcome, res);
          this.refreshAll();
        }
      });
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
      });
      container.appendChild(laundryBtn);
    }

    _renderMinigameResult(job, outcome, res) {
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

      const stats = document.createElement('p');
      if (res.fainted) {
        stats.textContent = `Làm quá sức nên ngất xỉu, tốn ${fmt(CFG.FAINT_HOSPITAL_FEE)} tiền trạm xá và phải nghỉ qua ngày mới.`;
      } else {
        const net = res.netMoney ?? 0;
        const payLine = net >= 0 ? `Thu nhập ròng: +${fmt(net)}` : `Thiệt hại ròng: ${fmt(net)}`;
        const statusNote = outcome.triggeredRisk && job.risk.type === 'injury'
          ? ' • Bị chấn thương (giảm 20% công 2 ngày)'
          : '';
        stats.textContent = `${payLine} • Hiệu suất ${Math.round(outcome.performanceRatio * 100)}%${statusNote}`;
      }
      box.appendChild(stats);

      this.elModalBody.appendChild(box);
      const actions = document.createElement('div');
      actions.className = 'modal-actions';
      actions.appendChild(this._makeBtn('✓ Xác nhận & Về phố', 'primary', () => {
        this.closeModal();
      }));
      this.elModalBody.appendChild(actions);
    }

    openNpcDialogue(npc) {
      if (!npc || !Npcs) return;
      const talkRes = this.sim.talkToNpc(npc.id, npc.name);
      this.refreshAll();

      this.openModal(`💬 ${npc.name}`, (body) => {
        const role = document.createElement('p');
        role.className = 'modal-note';
        role.textContent = `${npc.role}${talkRes.firstToday ? ' • (+2 Tinh thần lần đầu trò chuyện hôm nay)' : ''}`;
        body.appendChild(role);

        const adviceList = Npcs.buildContextualAdvice(npc, this.sim, CFG);
        const adviceBox = document.createElement('div');
        adviceBox.className = 'mg-summary-box good';
        adviceBox.innerHTML = `<strong>🧭 Chỉ dẫn cho Minh lúc này:</strong><p>${adviceList[0]}</p>`;
        if (adviceList.length > 1) {
          const extra = document.createElement('p');
          extra.style.color = '#d4ccb8';
          extra.textContent = adviceList[1];
          adviceBox.appendChild(extra);
        }
        body.appendChild(adviceBox);

        const replyBox = document.createElement('div');
        replyBox.className = 'mg-feedback';
        replyBox.textContent = npc.topics.work;
        body.appendChild(replyBox);

        const topics = document.createElement('div');
        topics.className = 'mg-actions';
        topics.appendChild(this._makeBtn('💼 Hỏi việc làm & kiếm tiền', 'primary', () => {
          this.sound?.playSfx('click');
          replyBox.textContent = npc.topics.work;
        }));
        topics.appendChild(this._makeBtn('🏠 Hỏi ăn ở & sinh tồn', '', () => {
          this.sound?.playSfx('click');
          replyBox.textContent = npc.topics.life;
        }));
        topics.appendChild(this._makeBtn('🗣️ Nghe chuyện phố cổ', '', () => {
          this.sound?.playSfx('click');
          replyBox.textContent = npc.topics.story;
        }));
        topics.appendChild(this._makeBtn('🗺️ Mở Bản Đồ [M]', '', () => {
          this.closeModal();
          this.openMapModal();
        }));
        body.appendChild(topics);

        // NPC Side Quest hook if applicable
        const npcQuest = Object.values(CFG.QUEST_DEFS || {}).find((q) => q.npcId === npc.id);
        if (npcQuest) {
          const qStatus = this.sim.quests?.[npcQuest.id] || 'available';
          const qCard = document.createElement('div');
          qCard.className = `mg-outfit-card${qStatus === 'claimed' ? ' equipped' : ' wishlist'}`;
          qCard.innerHTML = `
            <div class="mg-outfit-head">
              <strong>📜 Nhiệm vụ: ${npcQuest.title}</strong>
              <span>${qStatus === 'claimed' ? 'Đã hoàn thành ✅' : (qStatus === 'active' ? 'Đang làm' : 'Chưa nhận')}</span>
            </div>
            <p class="mg-outfit-desc">${npcQuest.desc}<br>🎁 Thưởng: ${npcQuest.rewardText}</p>
          `;
          if (qStatus !== 'claimed') {
            if (this.sim.canClaimQuest(npcQuest.id)) {
              qCard.appendChild(this._makeBtn('🎁 Hoàn thành & Nhận thưởng ngay!', 'primary', () => {
                this.sim.claimQuest(npcQuest.id);
                this.sound?.playSfx('coin');
                this.closeModal();
                this.refreshAll();
              }));
            } else if (qStatus === 'available') {
              qCard.appendChild(this._makeBtn('📌 Nhận nhiệm vụ này', 'primary', () => {
                this.sim.acceptQuest(npcQuest.id);
                this.sound?.playSfx('click');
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
        const dl = this.sim.getNextDebtDeadline();
        const mainGoal = document.createElement('div');
        mainGoal.className = 'mg-summary-box good';
        mainGoal.innerHTML = `
          <strong>🎯 Mục tiêu chính (30 ngày): Trả hết 15.000.000đ nợ</strong>
          <p>Đã trả: ${fmt(this.sim.totalDebtPaid)} • Còn nợ: ${fmt(this.sim.debt)} • Mốc tiếp theo: Ngày ${dl.dueDay} (cần thêm ${fmt(dl.remainingMin)})</p>
        `;
        body.appendChild(mainGoal);

        const list = document.createElement('div');
        list.className = 'mg-outfit-list';
        for (const q of Object.values(CFG.QUEST_DEFS || {})) {
          const st = this.sim.quests?.[q.id] || 'available';
          const ready = st !== 'claimed' && this.sim.canClaimQuest(q.id);
          const npcName = Npcs?.NAMED_NPCS?.[q.npcId]?.name || q.npcId;
          const card = document.createElement('div');
          card.className = `mg-outfit-card${st === 'claimed' ? ' equipped' : (ready ? ' wishlist' : '')}`;
          card.innerHTML = `
            <div class="mg-outfit-head">
              <strong>${st === 'claimed' ? '✅' : (ready ? '🎁' : '📜')} ${q.title} (${npcName})</strong>
              <span>${st === 'claimed' ? 'Đã nhận thưởng' : (ready ? 'Đủ điều kiện!' : (st === 'active' ? 'Đang làm' : 'Có thể nhận'))}</span>
            </div>
            <p class="mg-outfit-desc">${q.desc}<br>Phần thưởng: ${q.rewardText}</p>
          `;
          if (ready) {
            card.appendChild(this._makeBtn('🎁 Nhận thưởng ngay', 'primary', () => {
              this.sim.claimQuest(q.id);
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
          this._pendingLodgingOpen = true;
          if (this.world.zoneId === 'alley') {
            this._pendingLodgingOpen = false;
            const lodgingSpot = Zones.getZone('alley').spots.find((s) => s.id === 'lodging');
            if (lodgingSpot) this.openSpotInteraction(lodgingSpot);
          } else {
            this.world.moveToZone('alley', 360, { travelHint: '🏠 Đang về Ngõ Trọ nghỉ ngơi...' });
          }
        }));
      }
      if (suggestions.includes('eat')) {
        actions.appendChild(this._makeBtn('🍚 Sang Khu 2 ăn Cơm Bình Dân (35k) hoặc Bánh Mì', 'primary', () => {
          this.closeModal();
          this.travelToZone('street', 'walk', true);
        }));
      }
      if (suggestions.includes('park')) {
        actions.appendChild(this._makeBtn('🌿 Ra Công Viên Bờ Hồ hóng gió (0đ • +7 Tinh thần)', 'primary', () => {
          this.closeModal();
          this.travelToZone('park', 'walk', true);
        }));
      }
      if (suggestions.includes('clinic')) {
        actions.appendChild(this._makeBtn('💊 Sang Nhà Thuốc Chợ Hôm (Khu 6) mua thuốc', 'primary', () => {
          this.closeModal();
          this.travelToZone('market', 'walk', true);
        }));
      }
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
          2. <b>Lên tay nghề (Ngày 5–14):</b> Tắm sạch ở Ngõ Trọ, ghé Chợ Cô Lan (Khu 6) mua đồ gọn gàng, học chứng chỉ Pha chế (150k) hoặc Shipper (200k + thuê xe) / Sửa xe (400k).<br>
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
