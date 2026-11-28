(function (global) {
  'use strict';

  const Zones = global.HanoiZones;
  const Loader = global.HanoiSpriteLoader;
  const Npcs = global.HanoiNpcs;

  const WALK_SPEED = 290;
  const WALK_CYCLE = [1, 2, 3, 2];

  class HanoiWorld {
    constructor(opts = {}) {
      this.canvas = opts.canvas || null;
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.onZoneChange = opts.onZoneChange || null;
      this.onInteractSpot = opts.onInteractSpot || null;
      this.onInteractNpc = opts.onInteractNpc || null;
      this.getHour = opts.getHour || (() => 8);
      this.getWeather = opts.getWeather || (() => 'clear');
      this.getAppearance = opts.getAppearance || (() => ({
        mood: 65,
        hygiene: 85,
        injured: 0,
        gamblerRush: 0,
        outfit: 'workwear',
        tint: null
      }));
      this.onStepAudio = opts.onStepAudio || null;
      this.onAmbientClickAudio = opts.onAmbientClickAudio || null;
      this.onEdgeExit = opts.onEdgeExit || null;
      this.onTransitionEnd = opts.onTransitionEnd || null;
      this.getPinnedDest = opts.getPinnedDest || (() => null);

      this.zoneId = 'street';
      this.playerX = 520;
      this.cameraX = 0;
      this.facing = 1;
      this.targetX = null;
      this.pendingSpot = null;
      this.pendingNpc = null;
      this.hoveredNpcId = null;
      this.walkAnim = 0;
      this._lastWalkStep = -1;
      this.isMoving = false;
      this.nearbySpot = null;
      this.paused = false;
      this.transition = null;

      this.keys = { left: false, right: false };
      this.imageCache = {};
      this.walkFrames = [];
      this.npcFrames = [];
      this.crowdFrames = [];
      this.ambientState = {};
      this.ambientBubble = null;
      this.npcTintCache = {};
      this.outfitWalkCache = {};
      this.portraits = [];

      this._rafId = null;
      this._lastTime = 0;
      this._light = this._getTargetLightWeights(this.getHour());
      this.dust = Array.from({ length: 28 }, () => ({
        x: Math.random() * 2560,
        y: 80 + Math.random() * 540,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 10,
        r: 1 + Math.random() * 1.8,
        a: 0.2 + Math.random() * 0.45
      }));
      this.rain = Array.from({ length: 65 }, () => ({
        x: Math.random() * Zones.VIEW_W,
        y: Math.random() * Zones.WORLD_H,
        len: 10 + Math.random() * 12,
        vy: 460 + Math.random() * 180
      }));
    }

    loadAssets(onPortraitsReady) {
      if (typeof Image === 'undefined') return;

      for (const z of Object.values(Zones.ZONES)) {
        for (const seg of z.segments || []) {
          if (seg.img && !this.imageCache[seg.img]) {
            const img = new Image();
            img.src = seg.img;
            this.imageCache[seg.img] = img;
          }
        }
      }

      const walkImg = new Image();
      walkImg.onload = () => {
        this.walkFrames = Loader.extractFramesFromImage(walkImg, 4);
      };
      walkImg.src = 'assets/minh_walk.jpg';

      const npcImg = new Image();
      npcImg.onload = () => {
        this.npcFrames = Loader.extractFramesFromImage(npcImg, 4);
      };
      npcImg.src = 'assets/hanoi_npcs.jpg';

      const crowdImg = new Image();
      crowdImg.onload = () => {
        this.crowdFrames = Loader.extractFramesFromImage(crowdImg, 4);
      };
      crowdImg.src = 'assets/hanoi_crowd.jpg';

      const sheetImg = new Image();
      sheetImg.onload = () => {
        this.portraits = Loader.extractPortraitsFromSheet(sheetImg);
        if (typeof onPortraitsReady === 'function') {
          onPortraitsReady(this.portraits);
        }
      };
      sheetImg.src = 'assets/benchmark_protagonist.jpg';
    }

    start() {
      if (!this.canvas || typeof window === 'undefined') return;
      this._bindEvents();
      this._lastTime = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, Math.max(0, (now - this._lastTime) / 1000));
        this._lastTime = now;
        if (!this.paused) {
          this.step(dt);
        }
        this.render(now);
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    }

    _bindEvents() {
      window.addEventListener('keydown', (e) => {
        if (this.paused) return;
        const code = e.code;
        if (code === 'ArrowLeft' || code === 'KeyA') {
          this.keys.left = true;
          this.targetX = null;
          this.pendingSpot = null;
        } else if (code === 'ArrowRight' || code === 'KeyD') {
          this.keys.right = true;
          this.targetX = null;
          this.pendingSpot = null;
        } else if ((code === 'KeyE' || code === 'Enter' || code === 'Space') && this.nearbySpot) {
          const tag = document.activeElement && document.activeElement.tagName;
          if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT') return;
          e.preventDefault();
          if (typeof this.onInteractSpot === 'function') {
            this.onInteractSpot(this.nearbySpot);
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
      });

      window.addEventListener('blur', () => {
        this.keys.left = false;
        this.keys.right = false;
      });

      if (this.canvas) {
        this.canvas.addEventListener('mousemove', (e) => {
          if (this.paused || !Npcs) return;
          const rect = this.canvas.getBoundingClientRect();
          const sx = ((e.clientX - rect.left) / rect.width) * Zones.VIEW_W;
          const sy = ((e.clientY - rect.top) / rect.height) * Zones.WORLD_H;
          const wx = sx + this.cameraX;
          const hovered = this._findNpcAt(wx, sy);
          this.hoveredNpcId = hovered ? hovered.id : null;
        });

        this.canvas.addEventListener('click', (e) => {
          if (this.paused) return;
          const rect = this.canvas.getBoundingClientRect();
          const sx = ((e.clientX - rect.left) / rect.width) * Zones.VIEW_W;
          const sy = ((e.clientY - rect.top) / rect.height) * Zones.WORLD_H;
          const wx = sx + this.cameraX;

          const z = Zones.getZone(this.zoneId);
          if (z.leftExit && sx < 130 && sy > 480 && sy < 580) {
            this.walkTo(16, null);
            return;
          }
          if (z.rightExit && sx > Zones.VIEW_W - 130 && sy > 480 && sy < 580) {
            this.walkTo(z.width - 16, null);
            return;
          }

          // Check click on Named NPC for dialogue/guidance
          const clickedNpc = this._findNpcAt(wx, sy);
          if (clickedNpc) {
            if (Math.abs(this.playerX - clickedNpc.x) <= 95) {
              if (typeof this.onInteractNpc === 'function') {
                this.onInteractNpc(clickedNpc);
              }
            } else {
              this.walkTo(clickedNpc.x, null, clickedNpc);
            }
            return;
          }

          // Check click on ambient street citizen for atmospheric Hanoi chatter
          const clickedAmbient = this._findAmbientAt(wx, sy);
          if (clickedAmbient) {
            const st = this.ambientState[clickedAmbient.id] || clickedAmbient;
            this.ambientBubble = {
              id: clickedAmbient.id,
              text: clickedAmbient.line,
              x: st.x,
              until: performance.now() + 4500
            };
            if (typeof this.onAmbientClickAudio === 'function') {
              this.onAmbientClickAudio();
            }
            return;
          }

          const clickedSpot = Zones.findNearbySpot(this.zoneId, wx);
          if (clickedSpot) {
            if (Math.abs(this.playerX - clickedSpot.x) <= 36) {
              if (typeof this.onInteractSpot === 'function') {
                this.onInteractSpot(clickedSpot);
              }
            } else {
              this.walkTo(clickedSpot.x, clickedSpot);
            }
          } else {
            this.walkTo(wx, null);
          }
        });
      }
    }

    _findNpcAt(wx, sy) {
      if (!Npcs) return null;
      for (const npc of Npcs.getZoneNpcs(this.zoneId)) {
        if (npc.useBackgroundFigure) {
          if (sy >= 285 && sy <= 610 && Math.abs(wx - npc.x) <= 50) return npc;
        } else {
          if (sy >= 455 && sy <= 675 && Math.abs(wx - npc.x) <= 34) return npc;
        }
      }
      return null;
    }

    _findAmbientAt(wx, sy) {
      if (!Npcs || !Npcs.getZoneAmbientLocals || sy < 465 || sy > 670) return null;
      for (const loc of Npcs.getZoneAmbientLocals(this.zoneId, this.getHour())) {
        const st = this.ambientState[loc.id] || loc;
        if (Math.abs(wx - st.x) <= 30) return loc;
      }
      return null;
    }

    walkTo(x, spot = null, npc = null) {
      const z = Zones.getZone(this.zoneId);
      this.targetX = Math.max(12, Math.min(z.width - 12, x));
      this.pendingSpot = spot;
      this.pendingNpc = npc;
    }

    moveToZone(zoneId, spawnX, opts = {}) {
      const nextZone = Zones.getZone(zoneId);
      if (opts.instant || (!this.canvas && !opts.animate)) {
        this._applyZoneSwap(nextZone, spawnX);
        return;
      }
      if (this.transition) return;
      this.targetX = null;
      this.pendingSpot = null;
      this.isMoving = false;
      this.transition = {
        phase: 'out',
        timer: 0,
        alpha: 0,
        targetZoneId: nextZone.id,
        spawnX,
        travelHint: opts.travelHint || 'Đang chuyển khu vực...'
      };
    }

    _applyZoneSwap(nextZone, spawnX) {
      this.zoneId = nextZone.id;
      this.playerX = Math.max(70, Math.min(nextZone.width - 70, spawnX));
      this.targetX = null;
      this.pendingSpot = null;
      this._updateCamera();
      this.nearbySpot = Zones.findNearbySpot(this.zoneId, this.playerX);
      if (typeof this.onZoneChange === 'function') {
        this.onZoneChange(nextZone);
      }
    }

    _stepTransition(dt) {
      const tr = this.transition;
      tr.timer += dt;
      if (tr.phase === 'out') {
        const dur = 0.25;
        tr.alpha = Math.min(1, tr.timer / dur);
        if (tr.timer >= dur) {
          this._applyZoneSwap(Zones.getZone(tr.targetZoneId), tr.spawnX);
          tr.phase = 'hold';
          tr.timer = 0;
          tr.alpha = 1;
        }
      } else if (tr.phase === 'hold') {
        const dur = 0.36;
        tr.alpha = 1;
        if (tr.timer >= dur) {
          tr.phase = 'in';
          tr.timer = 0;
        }
      } else if (tr.phase === 'in') {
        const dur = 0.30;
        tr.alpha = Math.max(0, 1 - tr.timer / dur);
        if (tr.timer >= dur) {
          this.transition = null;
          if (typeof this.onTransitionEnd === 'function') {
            this.onTransitionEnd();
          }
        }
      }
    }

    _updateCamera() {
      const z = Zones.getZone(this.zoneId);
      const maxCam = Math.max(0, z.width - Zones.VIEW_W);
      this.cameraX = Math.max(0, Math.min(maxCam, this.playerX - Zones.VIEW_W * 0.5));
    }

    step(dt) {
      if (this.transition) {
        this._stepTransition(dt);
        return;
      }

      const z = Zones.getZone(this.zoneId);
      let dir = 0;
      if (this.keys.left) dir -= 1;
      if (this.keys.right) dir += 1;

      if (dir !== 0) {
        this.facing = dir;
        this.playerX += dir * WALK_SPEED * dt;
        this.isMoving = true;
      } else if (this.targetX !== null) {
        const diff = this.targetX - this.playerX;
        if (Math.abs(diff) <= 6) {
          this.playerX = this.targetX;
          this.targetX = null;
          this.isMoving = false;
          if (this.pendingNpc && typeof this.onInteractNpc === 'function') {
            const npc = this.pendingNpc;
            this.pendingNpc = null;
            this.onInteractNpc(npc);
          } else if (this.pendingSpot && typeof this.onInteractSpot === 'function') {
            const spot = this.pendingSpot;
            this.pendingSpot = null;
            this.onInteractSpot(spot);
          }
        } else {
          this.facing = diff > 0 ? 1 : -1;
          this.playerX += this.facing * WALK_SPEED * dt;
          this.isMoving = true;
        }
      } else {
        this.isMoving = false;
      }

      this.walkAnim = this.isMoving ? this.walkAnim + dt * 7.2 : 0;
      if (this.isMoving) {
        const stepIdx = Math.floor(this.walkAnim);
        if (stepIdx !== this._lastWalkStep) {
          this._lastWalkStep = stepIdx;
          if ((stepIdx % 2 === 1) && typeof this.onStepAudio === 'function') {
            this.onStepAudio();
          }
        }
      } else {
        this._lastWalkStep = -1;
      }

      const minBound = z.leftExit ? 0 : 46;
      const maxBound = z.rightExit ? z.width : z.width - 46;
      this.playerX = Math.max(minBound, Math.min(maxBound, this.playerX));

      if (this.playerX <= 34 && z.leftExit) {
        if (typeof this.onEdgeExit === 'function') {
          this.onEdgeExit(z.leftExit.target, z.leftExit.spawnX, z.leftExit.label);
        } else {
          this.moveToZone(z.leftExit.target, z.leftExit.spawnX);
        }
      } else if (this.playerX >= z.width - 34 && z.rightExit) {
        if (typeof this.onEdgeExit === 'function') {
          this.onEdgeExit(z.rightExit.target, z.rightExit.spawnX, z.rightExit.label);
        } else {
          this.moveToZone(z.rightExit.target, z.rightExit.spawnX);
        }
      } else {
        this._updateCamera();
        this.nearbySpot = Zones.findNearbySpot(this.zoneId, this.playerX);
      }

      for (const d of this.dust) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y < 30) {
          d.y = 660;
          d.x = Math.random() * z.width;
        }
        if (d.x < 0) d.x = z.width;
        if (d.x > z.width) d.x = 0;
      }

      // Smooth time-of-day light transition (instant when prefers-reduced-motion is set)
      const targetLight = this._getTargetLightWeights(this.getHour());
      if (this._prefersReducedMotion()) {
        this._light = targetLight;
      } else {
        const blend = Math.min(1, dt * 5.2);
        for (const k of ['m', 'n', 'a', 'e', 'late', 'sunX', 'shadowScale']) {
          this._light[k] += (targetLight[k] - this._light[k]) * blend;
        }
      }

      // Gentle ambient painted locals stepping along background sidewalks
      if (Npcs && Npcs.getZoneAmbientLocals) {
        for (const loc of Npcs.getZoneAmbientLocals(this.zoneId, this.getHour())) {
          let st = this.ambientState[loc.id];
          if (!st) {
            st = { x: loc.x, facing: loc.facing || 1, pause: 0 };
            this.ambientState[loc.id] = st;
          }
          if (loc.patrolMin !== undefined && loc.patrolMax !== undefined && loc.speed) {
            if (st.pause > 0) {
              st.pause -= dt;
            } else {
              st.x += st.facing * loc.speed * dt;
              if (st.x >= loc.patrolMax) {
                st.x = loc.patrolMax;
                st.facing = -1;
                st.pause = 1.4;
              } else if (st.x <= loc.patrolMin) {
                st.x = loc.patrolMin;
                st.facing = 1;
                st.pause = 1.4;
              }
            }
          }
        }
      }

      if (this.getWeather() === 'rain') {
        for (const r of this.rain) {
          r.y += r.vy * dt;
          r.x -= 65 * dt;
          if (r.y > Zones.WORLD_H) {
            r.y = -20;
            r.x = Math.random() * (Zones.VIEW_W + 120);
          }
        }
      }
    }

    render(now = 0) {
      const ctx = this.ctx;
      if (!ctx) return;

      ctx.clearRect(0, 0, Zones.VIEW_W, Zones.WORLD_H);
      const z = Zones.getZone(this.zoneId);
      const camX = Math.round(this.cameraX);

      ctx.save();
      ctx.translate(-camX, 0);

      if (z.customScene === 'park') {
        this._renderParkScene(ctx, z, now);
      } else {
        for (const seg of z.segments || []) {
          const img = this.imageCache[seg.img];
          if (img && img.complete && img.naturalWidth > 0) {
            ctx.save();
            if (seg.flipX) {
              ctx.translate(seg.x + seg.w, 0);
              ctx.scale(-1, 1);
              if (seg.cropW) {
                ctx.drawImage(img, 0, 0, seg.cropW, img.naturalHeight, 0, 0, seg.w, Zones.WORLD_H);
              } else {
                ctx.drawImage(img, 0, 0, seg.w, Zones.WORLD_H);
              }
            } else if (seg.cropW) {
              ctx.drawImage(img, 0, 0, seg.cropW, img.naturalHeight, seg.x, 0, seg.w, Zones.WORLD_H);
            } else {
              ctx.drawImage(img, seg.x, 0, seg.w, Zones.WORLD_H);
            }
            ctx.restore();
          } else {
            ctx.fillStyle = '#191b22';
            ctx.fillRect(seg.x, 0, seg.w, Zones.WORLD_H);
          }

          if (seg.overlay) {
            this._renderSegmentOverlay(ctx, seg, now);
          }
        }
      }

      const hour = this.getHour();
      const light = this._light || this._getTargetLightWeights(hour);
      const phase = this._getDayPhase(hour);

      // World-space daylight beams, shadows, and time-specific street props
      this._drawZonePhaseBackdropProps(ctx, z, light, phase, hour, now);

      // Dust motes (visible mostly in morning/afternoon sunbeams)
      const dustAlpha = 0.35 + light.m * 0.55 + light.a * 0.65;
      for (const d of this.dust) {
        if (d.x < camX - 20 || d.x > camX + Zones.VIEW_W + 20) continue;
        ctx.fillStyle = `rgba(248, 226, 178, ${(d.a * dustAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Spot curb markers (highlight ONLY pinned target spot if active)
      const pinned = this.getPinnedDest ? this.getPinnedDest() : null;
      for (const sp of z.spots) {
        const isNear = this.nearbySpot && this.nearbySpot.id === sp.id;
        const isPinned = Boolean(pinned && pinned.zoneId === z.id && pinned.spotId === sp.id);
        this._drawSpotMarker(ctx, sp, isNear, now, isPinned);
      }

      // Calm hand-painted ambient locals in background sidewalk layer
      if (Npcs && Npcs.getZoneAmbientLocals && this.crowdFrames.length) {
        for (const loc of Npcs.getZoneAmbientLocals(this.zoneId, hour)) {
          this._drawAmbientLocal(ctx, loc, now, light);
        }
      }

      // Named stationary hand-painted NPC (matching Minh's art style)
      if (Npcs) {
        for (const npc of Npcs.getZoneNpcs(this.zoneId)) {
          this._drawNpc(ctx, npc, now, light);
        }
      }

      // Draw protagonist Minh
      this._drawPlayer(ctx, now, light);

      // Ambient citizen speech bubble (if recently clicked)
      if (this.ambientBubble) {
        if (now <= this.ambientBubble.until) {
          this._drawAmbientBubble(ctx, this.ambientBubble);
        } else {
          this.ambientBubble = null;
        }
      }

      ctx.restore();

      // Time-of-day Hanoi atmospheric grading + evening light blooms (screen space)
      this._drawPhaseAtmosphere(ctx, z, camX, light, phase);

      // Hanoi drizzle rain overlay (independent layer so rainy noon stays distinct from rainy night)
      if (this.getWeather() === 'rain') {
        this._drawRainWeatherOverlay(ctx, light);
      }

      // Screen-edge navigation signs + scroll indicator
      const pinnedZone = pinned && pinned.zoneId && pinned.zoneId !== z.id ? Zones.getZone(pinned.zoneId) : null;
      const pinLeft = Boolean(pinnedZone && (pinnedZone.order ?? 0) < (z.order ?? 0));
      const pinRight = Boolean(pinnedZone && (pinnedZone.order ?? 0) > (z.order ?? 0));
      if (z.leftExit) this._drawExitBadge(ctx, 20, z.leftExit.label, false, pinLeft);
      if (z.rightExit) this._drawExitBadge(ctx, Zones.VIEW_W - 20, z.rightExit.label, true, pinRight);
      if (z.width > Zones.VIEW_W) {
        const ratio = camX / (z.width - Zones.VIEW_W);
        ctx.fillStyle = 'rgba(12, 14, 20, 0.65)';
        ctx.fillRect(Zones.VIEW_W / 2 - 90, 14, 180, 6);
        ctx.fillStyle = '#e5b869';
        ctx.fillRect(Zones.VIEW_W / 2 - 90 + Math.round(ratio * 130), 14, 50, 6);
      }

      // Smooth fade-to-black & Hanoi district transition card
      if (this.transition) {
        const tr = this.transition;
        ctx.save();
        ctx.fillStyle = `rgba(10, 11, 16, ${tr.alpha.toFixed(3)})`;
        ctx.fillRect(0, 0, Zones.VIEW_W, Zones.WORLD_H);

        if (tr.alpha > 0.35) {
          const dest = Zones.getZone(tr.targetZoneId);
          ctx.globalAlpha = Math.min(1, (tr.alpha - 0.35) / 0.65);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          ctx.fillStyle = '#9aa3b5';
          ctx.font = '600 15px system-ui, sans-serif';
          ctx.fillText(tr.travelHint, Zones.VIEW_W / 2, Zones.WORLD_H / 2 - 42);

          ctx.fillStyle = '#e5b869';
          ctx.font = 'bold 30px Georgia, serif';
          ctx.fillText(dest.name.toUpperCase(), Zones.VIEW_W / 2, Zones.WORLD_H / 2);

          ctx.fillStyle = '#d4ccb8';
          ctx.font = '14px system-ui, sans-serif';
          ctx.fillText(dest.subtitle, Zones.VIEW_W / 2, Zones.WORLD_H / 2 + 38);
        }
        ctx.restore();
      }
    }

    _drawSignboard(ctx, x, y, w, h, text, bg = '#8d2420', fg = '#ffefc8') {
      ctx.save();
      ctx.fillStyle = '#181412';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#d9b26f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = fg;
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + w / 2, y + h / 2);
      ctx.restore();
    }

    _renderSegmentOverlay(ctx, seg, now) {
      if (seg.overlay === 'food_cafe') {
        // Warm street food evening tint so it feels distinct from the daytime market plate
        ctx.fillStyle = 'rgba(135, 65, 20, 0.14)';
        ctx.fillRect(seg.x, 0, seg.w, Zones.WORLD_H);
        this._drawSignboard(ctx, seg.x + 275, 232, 175, 40, 'PHỞ - BÚN CHẢ', '#8f221d', '#fff0c8');
        this._drawSignboard(ctx, seg.x + 565, 260, 155, 34, 'BÁNH MÌ NÓNG', '#9a5a1a', '#fff4d4');
        this._drawSignboard(ctx, seg.x + 845, 232, 195, 40, 'TRÀ SỮA - CAFE', '#264f47', '#ffe29a');
        // Warm string bulb accents over cafe
        for (let bx = seg.x + 810; bx <= seg.x + 1070; bx += 36) {
          ctx.fillStyle = 'rgba(255, 210, 120, 0.35)';
          ctx.beginPath();
          ctx.arc(bx, 315 + Math.sin(bx) * 4, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff3c4';
          ctx.beginPath();
          ctx.arc(bx, 315 + Math.sin(bx) * 4, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (seg.overlay === 'parking') {
        // Subtle cool office-quarter tone so it distinguishes from Phố Cổ
        ctx.fillStyle = 'rgba(24, 52, 92, 0.15)';
        ctx.fillRect(seg.x, 0, seg.w, Zones.WORLD_H);
        this._drawSignboard(ctx, seg.x + 290, 230, 185, 42, 'GIỮ XE MÁY 5K', '#1d3c6e', '#ffffff');
        this._drawSignboard(ctx, seg.x + 885, 248, 165, 36, 'VĂN PHÒNG', '#2f3542', '#d8e0ef');
      } else if (seg.overlay === 'night_alley') {
        // Pink & magenta evening neon lanterns & PG-13 hostess silhouettes
        const pulse = 0.24 + Math.sin(now * 0.004) * 0.05;
        const g1 = ctx.createRadialGradient(430, 360, 20, 430, 360, 240);
        g1.addColorStop(0, `rgba(255, 70, 145, ${pulse})`);
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, 1280, 720);

        const g2 = ctx.createRadialGradient(860, 350, 20, 860, 350, 240);
        g2.addColorStop(0, `rgba(215, 65, 205, ${pulse})`);
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, 1280, 720);

        this._drawSignboard(ctx, 330, 222, 200, 42, 'TẨM QUẤT ĐÊM', '#7a164c', '#ffd6ee');
        this._drawSignboard(ctx, 760, 222, 210, 42, 'KARAOKE - BAR', '#50186c', '#ffd8fa');

        // Tasteful PG-13 evening hostess figures in short stylish dresses under doorway glow
        this._drawStylishHostess(ctx, 495, Zones.SIDEWALK_Y + 20, '#d83a76');
        this._drawStylishHostess(ctx, 820, Zones.SIDEWALK_Y + 20, '#a642c8');
      }
    }

    _drawStylishHostess(ctx, x, footY, dressColor) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.ellipse(x, footY, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.fillStyle = '#e0b496';
      ctx.fillRect(x - 7, footY - 56, 5, 52);
      ctx.fillRect(x + 2, footY - 56, 5, 52);
      // Heels
      ctx.fillStyle = '#18141c';
      ctx.fillRect(x - 8, footY - 6, 7, 6);
      ctx.fillRect(x + 2, footY - 6, 7, 6);
      // Stylish short evening dress
      ctx.fillStyle = dressColor;
      ctx.beginPath();
      ctx.moveTo(x - 10, footY - 108);
      ctx.lineTo(x + 10, footY - 108);
      ctx.lineTo(x + 14, footY - 54);
      ctx.lineTo(x - 14, footY - 54);
      ctx.closePath();
      ctx.fill();
      // Shoulders / arms
      ctx.fillStyle = '#e0b496';
      ctx.fillRect(x - 14, footY - 106, 4, 34);
      ctx.fillRect(x + 10, footY - 106, 4, 34);
      // Head & long dark hair
      ctx.fillStyle = '#1c1820';
      ctx.beginPath();
      ctx.arc(x, footY - 122, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 12, footY - 122, 24, 24);
      ctx.fillStyle = '#eac0a2';
      ctx.beginPath();
      ctx.arc(x, footY - 121, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderParkScene(ctx, z, now) {
      // Atmospheric hand-painted style Hanoi lakeside park (1920px wide)
      const sky = ctx.createLinearGradient(0, 0, 0, 480);
      sky.addColorStop(0, '#18243c');
      sky.addColorStop(0.55, '#344158');
      sky.addColorStop(1, '#4c4654');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, z.width, 480);

      // Distant Hanoi rooftops & pagoda silhouette across the lake
      ctx.fillStyle = '#1d2636';
      for (let rx = 0; rx < z.width; rx += 180) {
        ctx.fillRect(rx + 20, 290, 95, 70);
        ctx.fillRect(rx + 120, 310, 70, 50);
      }
      // Small Turtle-Tower style pagoda silhouette on lake islet
      ctx.fillStyle = '#151c28';
      ctx.fillRect(910, 245, 70, 90);
      ctx.fillRect(922, 215, 46, 32);
      ctx.fillRect(934, 192, 22, 24);

      // Reflective lake water
      const lake = ctx.createLinearGradient(0, 350, 0, 515);
      lake.addColorStop(0, '#1e2c42');
      lake.addColorStop(1, '#121c2c');
      ctx.fillStyle = lake;
      ctx.fillRect(0, 350, z.width, 165);
      for (let lx = 80; lx < z.width; lx += 140) {
        const wave = Math.sin(now * 0.002 + lx) * 8;
        ctx.fillStyle = 'rgba(240, 200, 120, 0.22)';
        ctx.fillRect(lx + wave, 395, 44, 3);
        ctx.fillRect(lx - wave, 430, 30, 2);
      }

      // Wrought-iron lakeside railing
      ctx.fillStyle = '#1a1e26';
      ctx.fillRect(0, 492, z.width, 8);
      for (let rx = 0; rx < z.width; rx += 32) {
        ctx.fillRect(rx, 462, 5, 50);
      }
      ctx.fillRect(0, 460, z.width, 5);

      // Stone-paved park walkway
      ctx.fillStyle = '#3c4048';
      ctx.fillRect(0, 512, z.width, 208);
      ctx.fillStyle = '#2c3038';
      ctx.fillRect(0, 512, z.width, 6);
      for (let sx = 0; sx < z.width; sx += 64) {
        ctx.fillRect(sx, 512, 2, 208);
      }

      // Spreading banyan canopies & park lamps
      for (const tx of [220, 680, 1140, 1620]) {
        ctx.fillStyle = '#241c18';
        ctx.fillRect(tx - 16, 180, 32, 336);
        ctx.fillStyle = '#182b22';
        ctx.beginPath();
        ctx.arc(tx, 150, 115, 0, Math.PI * 2);
        ctx.arc(tx - 75, 185, 80, 0, Math.PI * 2);
        ctx.arc(tx + 75, 185, 80, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stone Bench (x=320)
      ctx.fillStyle = '#6c727e';
      ctx.fillRect(255, 575, 130, 14);
      ctx.fillRect(272, 589, 16, 26);
      ctx.fillRect(352, 589, 16, 26);

      // Pull-up bars (x=740)
      ctx.fillStyle = '#7c8696';
      ctx.fillRect(685, 420, 8, 195);
      ctx.fillRect(785, 420, 8, 195);
      ctx.fillRect(685, 420, 108, 8);

      // Fairground Ring Toss stall (x=1180)
      ctx.fillStyle = '#4e3422';
      ctx.fillRect(1095, 455, 170, 160);
      ctx.fillStyle = '#7a2220';
      ctx.fillRect(1085, 430, 190, 32);
      this._drawSignboard(ctx, 1110, 424, 140, 34, 'NÉM VÒNG', '#a62620', '#fff0b8');
      for (let bx = 1115; bx <= 1245; bx += 22) {
        ctx.fillStyle = bx % 44 === 0 ? '#4ec474' : '#e5b869';
        ctx.fillRect(bx, 512, 10, 26);
      }

      // Bau Cua wooden table & stools (x=1620)
      ctx.fillStyle = '#5c3c22';
      ctx.fillRect(1545, 535, 150, 14);
      ctx.fillRect(1560, 549, 12, 66);
      ctx.fillRect(1668, 549, 12, 66);
      this._drawSignboard(ctx, 1540, 435, 160, 34, 'BẦU CUA TÔM CÁ', '#24583c', '#ffefc4');
    }

    _drawSpotMarker(ctx, sp, isNear, now, isPinned = false) {
      const bob = Math.sin(now * 0.005) * 3;
      const mx = sp.x;
      const my = Zones.SIDEWALK_Y - 12 + bob;

      ctx.save();
      if (isNear || isPinned) {
        const prefix = isNear ? '[E]' : '📌 Đích ghim:';
        const text = `${prefix} ${sp.label}`;
        ctx.font = 'bold 16px system-ui, sans-serif';
        const tw = ctx.measureText(text).width + 28;
        ctx.fillStyle = isPinned && !isNear ? 'rgba(42, 32, 14, 0.94)' : 'rgba(14, 16, 22, 0.94)';
        ctx.strokeStyle = isPinned ? '#ffd269' : '#e5b869';
        ctx.lineWidth = isPinned ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.roundRect(mx - tw / 2, (isPinned && !isNear ? 396 : 408) + bob, tw, 36, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isPinned ? '#fff1b8' : '#ffe9b2';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, mx, (isPinned && !isNear ? 414 : 426) + bob);

        if (isPinned) {
          ctx.fillStyle = '#ffd269';
          ctx.beginPath();
          ctx.arc(mx, my - 10, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(229, 184, 105, 0.84)';
        ctx.beginPath();
        ctx.arc(mx, my - 10, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(18, 20, 26, 0.95)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawExitBadge(ctx, edgeX, label, alignRight, isPinnedDir = false) {
      ctx.save();
      const displayLabel = isPinnedDir ? `📌 ${label}` : label;
      ctx.font = 'bold 14.5px system-ui, sans-serif';
      const w = ctx.measureText(displayLabel).width + 26;
      const bx = alignRight ? edgeX - w : edgeX;
      const by = 524;
      ctx.fillStyle = isPinnedDir ? 'rgba(46, 34, 14, 0.95)' : 'rgba(16, 18, 25, 0.88)';
      ctx.strokeStyle = isPinnedDir ? '#ffd269' : 'rgba(229, 184, 105, 0.65)';
      ctx.lineWidth = isPinnedDir ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, 32, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isPinnedDir ? '#fff1b8' : '#f4e2c6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayLabel, bx + w / 2, by + 16);
      ctx.restore();
    }

    _getNpcSprite(npc) {
      if (!this.npcFrames.length) return null;
      const base = this.npcFrames[npc.spriteIdx] || this.npcFrames[0];
      if (!npc.tint || !Loader || !Loader.tintOutfitCanvas) return base;
      if (!this.npcTintCache[npc.id]) {
        this.npcTintCache[npc.id] = Loader.tintOutfitCanvas(base, npc.tint, { yMin: 0.2, yMax: 0.62 });
      }
      return this.npcTintCache[npc.id];
    }

    _prefersReducedMotion() {
      return typeof window !== 'undefined'
        && typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    _getDayPhase(hour) {
      if (typeof global.NobodyGetDayPhase === 'function') {
        return global.NobodyGetDayPhase(hour);
      }
      const h = Number.isFinite(hour) ? Math.floor(hour) : 6;
      if (h < 11) return { id: 'morning', label: 'Sáng', icon: '🌅', isLateNight: false };
      if (h < 14) return { id: 'noon', label: 'Trưa', icon: '☀️', isLateNight: false };
      if (h < 18) return { id: 'afternoon', label: 'Chiều', icon: '🌇', isLateNight: false };
      if (h >= 22) return { id: 'evening', label: 'Đêm khuya', icon: '🌃', isLateNight: true };
      return { id: 'evening', label: 'Tối', icon: '🌙', isLateNight: false };
    }

    _getTargetLightWeights(hour) {
      const p = this._getDayPhase(hour);
      return {
        m: p.id === 'morning' ? 1 : 0,
        n: p.id === 'noon' ? 1 : 0,
        a: p.id === 'afternoon' ? 1 : 0,
        e: p.id === 'evening' ? 1 : 0,
        late: p.isLateNight ? 1 : 0,
        sunX: p.id === 'morning' ? -0.85 : (p.id === 'noon' ? -0.05 : (p.id === 'afternoon' ? 0.88 : 0)),
        shadowScale: p.id === 'morning' ? 1.65 : (p.id === 'noon' ? 0.44 : (p.id === 'afternoon' ? 1.55 : 0.72))
      };
    }

    syncLighting(instant = true) {
      if (instant || this._prefersReducedMotion()) {
        this._light = this._getTargetLightWeights(this.getHour());
      }
    }

    _drawCastShadow(ctx, x, footY, baseRx, light) {
      const l = light || this._getTargetLightWeights(this.getHour());
      ctx.save();
      // Ground contact shadow right beneath feet
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.34 + (l.n || 0) * 0.14).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(x, footY, baseRx, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Directional sun cast shadow across Hanoi pavement
      const daylight = 1 - (l.e || 0) * 0.88;
      const sunX = l.sunX || 0;
      const sc = l.shadowScale || 0.7;
      if (daylight > 0.08 && Math.abs(sunX) > 0.04) {
        const dx = sunX * 36 * sc;
        const rx = baseRx * (0.85 + sc * 0.95);
        const ry = 5 + sc * 2.2;
        const alpha = (0.28 * daylight).toFixed(3);
        ctx.fillStyle = (l.a || 0) > 0.4
          ? `rgba(42, 18, 12, ${alpha})`
          : `rgba(10, 18, 34, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(x + dx * 0.55, footY + 3, rx * 0.92, ry, sunX * 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x + dx, footY + 5, rx * 0.65, ry * 0.72, sunX * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawZonePhaseBackdropProps(ctx, z, light, phase, hour, now) {
      const reduced = this._prefersReducedMotion();
      const l = light;
      const eveVis = Math.max(0, l.e - l.late * 0.25);

      ctx.save();

      // 1. Directional sunbeams / midday glare across rooftops (world-space)
      if (l.m > 0.03) {
        for (let i = 0; i < 3; i++) {
          const sx = 240 + i * 380;
          const beam = ctx.createLinearGradient(sx + 210, 20, sx - 160, Zones.SIDEWALK_Y + 30);
          beam.addColorStop(0, `rgba(214, 240, 255, ${(0.18 * l.m).toFixed(3)})`);
          beam.addColorStop(0.6, `rgba(255, 244, 210, ${(0.09 * l.m).toFixed(3)})`);
          beam.addColorStop(1, 'rgba(214, 240, 255, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(sx + 130, 0);
          ctx.lineTo(sx + 320, 0);
          ctx.lineTo(sx + 20, Zones.SIDEWALK_Y + 45);
          ctx.lineTo(sx - 180, Zones.SIDEWALK_Y + 45);
          ctx.closePath();
          ctx.fill();
        }
        // Subtle morning mist near alley/street ground
        const mist = ctx.createLinearGradient(0, 500, 0, Zones.WORLD_H);
        mist.addColorStop(0, 'rgba(204, 226, 248, 0)');
        mist.addColorStop(1, `rgba(204, 226, 248, ${(0.14 * l.m).toFixed(3)})`);
        ctx.fillStyle = mist;
        ctx.fillRect(0, 500, z.width, Zones.WORLD_H - 500);
      }

      if (l.n > 0.03) {
        // High noon sunlit asphalt strip & upper facade brightness
        const glare = ctx.createLinearGradient(0, 520, 0, Zones.WORLD_H);
        glare.addColorStop(0, 'rgba(255, 252, 228, 0)');
        glare.addColorStop(0.45, `rgba(255, 250, 224, ${(0.22 * l.n).toFixed(3)})`);
        glare.addColorStop(1, `rgba(255, 244, 210, ${(0.16 * l.n).toFixed(3)})`);
        ctx.fillStyle = glare;
        ctx.fillRect(0, 520, z.width, Zones.WORLD_H - 520);
      }

      if (l.a > 0.03) {
        // Golden-orange afternoon beams sweeping west-to-east (opposite morning slant)
        for (let i = 0; i < 3; i++) {
          const sx = 120 + i * 380;
          const beam = ctx.createLinearGradient(sx - 120, 25, sx + 230, Zones.SIDEWALK_Y + 35);
          beam.addColorStop(0, `rgba(255, 198, 108, ${(0.24 * l.a).toFixed(3)})`);
          beam.addColorStop(0.65, `rgba(246, 152, 68, ${(0.14 * l.a).toFixed(3)})`);
          beam.addColorStop(1, 'rgba(246, 152, 68, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(sx - 110, 0);
          ctx.lineTo(sx + 80, 0);
          ctx.lineTo(sx + 340, Zones.SIDEWALK_Y + 45);
          ctx.lineTo(sx + 130, Zones.SIDEWALK_Y + 45);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 2. Showcase Zone & District Specific Props per Time of Day
      if (z.id === 'alley') {
        if (l.m > 0.05) {
          // Morning puddle reflection beside Bể Nước
          ctx.fillStyle = `rgba(176, 218, 248, ${(0.28 * l.m).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(640, 650, 52, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (l.n > 0.05) {
          // Smooth noon eave shade under corrugated roof + bright sunlit center alley lane
          const eaveShade = ctx.createLinearGradient(0, 315, 0, 645);
          eaveShade.addColorStop(0, `rgba(10, 16, 30, ${(0.34 * l.n).toFixed(3)})`);
          eaveShade.addColorStop(0.7, `rgba(10, 16, 30, ${(0.22 * l.n).toFixed(3)})`);
          eaveShade.addColorStop(1, 'rgba(10, 16, 30, 0)');
          ctx.fillStyle = eaveShade;
          ctx.beginPath();
          ctx.moveTo(115, 315);
          ctx.lineTo(435, 315);
          ctx.lineTo(410, 645);
          ctx.lineTo(95, 645);
          ctx.closePath();
          ctx.fill();

          const noonSunStrip = ctx.createLinearGradient(0, 380, 0, Zones.WORLD_H);
          noonSunStrip.addColorStop(0, `rgba(255, 252, 224, ${(0.12 * l.n).toFixed(3)})`);
          noonSunStrip.addColorStop(1, `rgba(255, 250, 222, ${(0.22 * l.n).toFixed(3)})`);
          ctx.fillStyle = noonSunStrip;
          ctx.beginPath();
          ctx.moveTo(475, 360);
          ctx.lineTo(845, 360);
          ctx.lineTo(935, Zones.WORLD_H);
          ctx.lineTo(440, Zones.WORLD_H);
          ctx.closePath();
          ctx.fill();
        }
        if (l.a > 0.05) {
          // Afternoon warm plaster glow & bike cast shadow right
          const wallWash = ctx.createLinearGradient(580, 120, 1220, 560);
          wallWash.addColorStop(0, `rgba(255, 178, 86, ${(0.24 * l.a).toFixed(3)})`);
          wallWash.addColorStop(1, 'rgba(255, 178, 86, 0)');
          ctx.fillStyle = wallWash;
          ctx.fillRect(580, 110, 660, 480);
          ctx.fillStyle = `rgba(38, 18, 12, ${(0.34 * l.a).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(980, 646, 74, 11, 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
        if (l.e > 0.05) {
          // Soft doorway spill from interior bulb + subtle shutter crack warm glow + alley lamp pools (no flat boxy rects)
          const doorSpill = ctx.createLinearGradient(340, 385, 340, 650);
          doorSpill.addColorStop(0, `rgba(255, 212, 132, ${(0.44 * l.e).toFixed(3)})`);
          doorSpill.addColorStop(1, 'rgba(255, 186, 92, 0)');
          ctx.fillStyle = doorSpill;
          ctx.beginPath();
          ctx.moveTo(312, 415);
          ctx.lineTo(395, 415);
          ctx.lineTo(445, 650);
          ctx.lineTo(255, 650);
          ctx.closePath();
          ctx.fill();
          // Subtle shutter crack glow on far left window before late-night
          const crackAlpha = Math.max(0, l.e * (1 - l.late * 0.85)) * 0.45;
          if (crackAlpha > 0.03) {
            this._drawWarmPool(ctx, 22, 425, 58, crackAlpha);
          }
          this._drawWarmPool(ctx, 368, 290, 95, 0.34 * l.e);
          this._drawWarmPool(ctx, 640, 340, 175, 0.34 * l.e);
          this._drawWarmPool(ctx, 955, 415, 155, 0.36 * eveVis);
        }
      } else if (z.id === 'food_street') {
        if (l.m > 0.05) {
          // Morning Phở steam plumes & charcoal pot glow + closed Café dimness
          ctx.fillStyle = `rgba(255, 128, 42, ${(0.34 * l.m).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(205, 515, 24, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          for (let i = 0; i < 4; i++) {
            const prog = reduced ? (i * 0.25) : ((now * 0.00055 + i * 0.25) % 1);
            const sx = 205 + Math.sin(prog * Math.PI * 2 + i) * 11;
            const sy = 456 - prog * 110;
            const sr = 12 + prog * 18;
            ctx.fillStyle = `rgba(245, 248, 255, ${((1 - prog) * 0.38 * l.m).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(sx, sy, sr, sr * 0.62, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          // Morning "PHỞ SÁNG" sign board
          ctx.globalAlpha = l.m;
          ctx.fillStyle = '#26201a';
          ctx.strokeStyle = '#d9b266';
          ctx.lineWidth = 2;
          ctx.fillRect(118, 535, 62, 56);
          ctx.strokeRect(118, 535, 62, 56);
          ctx.fillStyle = '#ffdf9a';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('PHỞ', 149, 557);
          ctx.fillText('SÁNG', 149, 574);
          // Trà Sữa shop soft shaded gradient in early morning
          const cafeDim = ctx.createLinearGradient(835, 345, 835, 575);
          cafeDim.addColorStop(0, 'rgba(18, 28, 46, 0.28)');
          cafeDim.addColorStop(1, 'rgba(18, 28, 46, 0.08)');
          ctx.fillStyle = cafeDim;
          ctx.fillRect(835, 345, 275, 230);
          ctx.globalAlpha = 1;
        }
        if (l.n > 0.05) {
          // Soft noon canopy shadows under Phở & Bánh Mì awnings + plastic lunch stools
          const phoShade = ctx.createLinearGradient(0, 360, 0, 625);
          phoShade.addColorStop(0, `rgba(10, 14, 24, ${(0.34 * l.n).toFixed(3)})`);
          phoShade.addColorStop(0.65, `rgba(10, 14, 24, ${(0.2 * l.n).toFixed(3)})`);
          phoShade.addColorStop(1, 'rgba(10, 14, 24, 0)');
          ctx.fillStyle = phoShade;
          ctx.beginPath();
          ctx.moveTo(85, 360);
          ctx.lineTo(415, 360);
          ctx.lineTo(400, 625);
          ctx.lineTo(75, 625);
          ctx.closePath();
          ctx.fill();

          const cartShade = ctx.createLinearGradient(0, 425, 0, 620);
          cartShade.addColorStop(0, `rgba(10, 14, 24, ${(0.26 * l.n).toFixed(3)})`);
          cartShade.addColorStop(1, 'rgba(10, 14, 24, 0)');
          ctx.fillStyle = cartShade;
          ctx.fillRect(585, 425, 165, 195);

          ctx.globalAlpha = l.n;
          const stools = [148, 196, 244];
          for (const sx of stools) {
            ctx.fillStyle = '#c83e3e';
            ctx.fillRect(sx, 588, 26, 8);
            ctx.fillStyle = '#8b2424';
            ctx.fillRect(sx + 4, 596, 4, 16);
            ctx.fillRect(sx + 18, 596, 4, 16);
          }
          ctx.globalAlpha = 1;
        }
        if (l.a > 0.05) {
          // Afternoon warm radial glow on Trà Sữa awning + Phở afternoon break board
          this._drawWarmPool(ctx, 965, 435, 185, 0.26 * l.a);
          ctx.globalAlpha = l.a;
          ctx.fillStyle = '#332419';
          ctx.strokeStyle = '#e5b869';
          ctx.lineWidth = 1.6;
          ctx.fillRect(236, 444, 78, 30);
          ctx.strokeRect(236, 444, 78, 30);
          ctx.fillStyle = '#ffd999';
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('MỞ LẠI 18H', 275, 463);
          ctx.globalAlpha = 1;
        }
        if (l.e > 0.05) {
          // Evening Trà Sữa string lights + glowing Bánh Mì showcase + Phở lantern
          this._drawWarmPool(ctx, 250, 415, 195, 0.44 * l.e);
          this._drawWarmPool(ctx, 675, 455, 150, 0.42 * l.e);
          for (let i = 0; i < 6; i++) {
            const bx = 848 + i * 48;
            const by = 334 + Math.sin(i * 0.65) * 6;
            this._drawWarmPool(ctx, bx, by, 58, 0.28 * eveVis);
            ctx.fillStyle = `rgba(255, 224, 138, ${(0.9 * l.e).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(bx, by, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (z.id === 'parking_office') {
        if (l.m > 0.05) {
          // Morning commuter board & soft cyan-gold reflection aligned inside VĂN PHÒNG lobby glass
          ctx.globalAlpha = l.m;
          ctx.fillStyle = '#1e2c3e';
          ctx.strokeStyle = '#7db8f0';
          ctx.lineWidth = 2;
          ctx.fillRect(508, 468, 64, 48);
          ctx.strokeRect(508, 468, 64, 48);
          ctx.fillStyle = '#e6f4ff';
          ctx.font = 'bold 10.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('NHẬN XE', 540, 489);
          ctx.fillText('SÁNG', 540, 504);
          this._drawWarmPool(ctx, 885, 495, 135, 0.22 * l.m, 'rgba(176, 224, 255,');
          ctx.globalAlpha = 1;
        }
        if (l.n > 0.05) {
          // Smooth canopy shadow under corrugated shed vs bright open noon asphalt
          const shedShade = ctx.createLinearGradient(0, 345, 0, 625);
          shedShade.addColorStop(0, `rgba(10, 16, 28, ${(0.38 * l.n).toFixed(3)})`);
          shedShade.addColorStop(0.75, `rgba(10, 16, 28, ${(0.22 * l.n).toFixed(3)})`);
          shedShade.addColorStop(1, 'rgba(10, 16, 28, 0)');
          ctx.fillStyle = shedShade;
          ctx.fillRect(55, 345, 480, 280);
          ctx.fillStyle = `rgba(255, 252, 222, ${(0.2 * l.n).toFixed(3)})`;
          ctx.fillRect(560, 575, 690, 140);
        }
        if (l.a > 0.05) {
          // Ground-perspective yellow chalk empty pickup bays beside desk (aligned onto pavement, not floating on bikes)
          ctx.globalAlpha = l.a;
          ctx.strokeStyle = 'rgba(255, 214, 102, 0.85)';
          ctx.lineWidth = 2.2;
          for (let b = 0; b < 2; b++) {
            const bx = 435 + b * 66;
            ctx.beginPath();
            ctx.moveTo(bx + 8, 598);
            ctx.lineTo(bx + 58, 598);
            ctx.lineTo(bx + 48, 628);
            ctx.lineTo(bx - 2, 628);
            ctx.closePath();
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(255, 226, 138, 0.92)';
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('TRỐNG Ô', 492, 592);
          this._drawWarmPool(ctx, 885, 490, 150, 0.25 * l.a, 'rgba(255, 178, 92,');
          ctx.globalAlpha = 1;
        }
        if (l.e > 0.05) {
          // Shed bulb, ticket desk lamp, tall central streetlight cone, and aligned radial lobby glass glow
          this._drawWarmPool(ctx, 335, 365, 185, 0.42 * l.e);
          this._drawWarmPool(ctx, 545, 475, 130, 0.4 * l.e);
          const cone = ctx.createRadialGradient(790, 235, 14, 790, 520, 240);
          cone.addColorStop(0, `rgba(255, 224, 152, ${(0.48 * l.e).toFixed(3)})`);
          cone.addColorStop(1, 'rgba(255, 200, 110, 0)');
          ctx.fillStyle = cone;
          ctx.beginPath();
          ctx.moveTo(772, 220);
          ctx.lineTo(808, 220);
          ctx.lineTo(940, 665);
          ctx.lineTo(640, 665);
          ctx.closePath();
          ctx.fill();
          // Smooth interior lobby light aligned within VĂN PHÒNG doorway (no boxy squares outside glass)
          this._drawWarmPool(ctx, 885, 495, 155, 0.38 * l.e, 'rgba(176, 226, 255,');
          this._drawWarmPool(ctx, 885, 260, 120, Math.max(0.05, 0.3 * (1 - l.late * 0.85)) * l.e);
        }
      } else if (z.id === 'night_alley') {
        // Closed cool daylight atmosphere before 18:00, neon glow from 18:00+
        const dayVis = 1 - l.e;
        if (dayVis > 0.05) {
          ctx.fillStyle = `rgba(14, 20, 34, ${(0.32 * dayVis).toFixed(3)})`;
          ctx.fillRect(0, 0, z.width, Zones.WORLD_H);
          ctx.globalAlpha = dayVis;
          ctx.fillStyle = 'rgba(20, 24, 34, 0.86)';
          ctx.strokeStyle = 'rgba(180, 192, 218, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.fillRect(365, 342, 200, 30);
          ctx.strokeRect(365, 342, 200, 30);
          ctx.fillStyle = '#cfd8ea';
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('MỞ CỬA TỪ 18:00', 465, 361);
          ctx.globalAlpha = 1;
        }
        if (l.e > 0.05) {
          this._drawWarmPool(ctx, 360, 390, 195, 0.45 * l.e, 'rgba(255, 118, 196,');
          this._drawWarmPool(ctx, 565, 385, 205, 0.45 * l.e, 'rgba(255, 168, 92,');
        }
      } else {
        // Shared 4-phase lighting cues across street, construction, market, park
        if (l.n > 0.05) {
          ctx.fillStyle = `rgba(10, 15, 28, ${(0.24 * l.n).toFixed(3)})`;
          ctx.fillRect(140, 380, 360, 245);
          ctx.fillRect(760, 380, 340, 245);
        }
        if (l.e > 0.05) {
          for (const sp of z.spots) {
            this._drawWarmPool(ctx, sp.x, 420, 175, 0.36 * eveVis);
          }
        }
      }

      ctx.restore();
    }

    _drawWarmPool(ctx, x, y, radius, alpha, prefix = 'rgba(255, 206, 122,') {
      if (alpha <= 0.01) return;
      const g = ctx.createRadialGradient(x, y, 8, x, y, radius);
      g.addColorStop(0, `${prefix} ${Math.min(0.85, alpha).toFixed(3)})`);
      g.addColorStop(0.55, `${prefix} ${(alpha * 0.42).toFixed(3)})`);
      g.addColorStop(1, `${prefix} 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawPhaseAtmosphere(ctx, z, camX, light, phase) {
      const l = light;
      ctx.save();

      // 1. Unified 4-phase screen-space grading
      if (l.m > 0.02) {
        ctx.fillStyle = `rgba(104, 166, 234, ${(0.15 * l.m).toFixed(3)})`;
        ctx.fillRect(0, 0, Zones.VIEW_W, Zones.WORLD_H);
      }
      if (l.n > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = `rgba(255, 250, 224, ${(0.16 * l.n).toFixed(3)})`;
        ctx.fillRect(0, 0, Zones.VIEW_W, Zones.WORLD_H);
        ctx.restore();
      }
      if (l.a > 0.02) {
        const dusk = ctx.createLinearGradient(0, 0, Zones.VIEW_W, Zones.WORLD_H);
        dusk.addColorStop(0, `rgba(246, 146, 52, ${(0.26 * l.a).toFixed(3)})`);
        dusk.addColorStop(1, `rgba(182, 86, 44, ${(0.15 * l.a).toFixed(3)})`);
        ctx.fillStyle = dusk;
        ctx.fillRect(0, 0, Zones.VIEW_W, Zones.WORLD_H);
      }
      if (l.e > 0.02) {
        const isNightAlley = z.id === 'night_alley';
        const baseNight = isNightAlley ? 0.36 : (0.48 + l.late * 0.12);
        ctx.fillStyle = isNightAlley
          ? `rgba(16, 8, 30, ${(baseNight * l.e).toFixed(3)})`
          : `rgba(8, 14, 34, ${(baseNight * l.e).toFixed(3)})`;
        ctx.fillRect(0, 0, Zones.VIEW_W, Zones.WORLD_H);

        // Post-wash warm light blooms so streetlamps & characters near lamps stay clear and lively
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.translate(-camX, 0);
        if (z.id === 'alley') {
          this._drawWarmPool(ctx, 340, 495, 165, 0.36 * l.e);
          this._drawWarmPool(ctx, 640, 420, 175, 0.34 * l.e);
          this._drawWarmPool(ctx, 955, 455, 150, 0.32 * l.e);
        } else if (z.id === 'food_street') {
          this._drawWarmPool(ctx, 250, 470, 210, 0.42 * l.e);
          this._drawWarmPool(ctx, 675, 480, 155, 0.38 * l.e);
          this._drawWarmPool(ctx, 985, 450, 225, 0.42 * l.e);
        } else if (z.id === 'parking_office') {
          this._drawWarmPool(ctx, 335, 440, 195, 0.38 * l.e);
          this._drawWarmPool(ctx, 545, 505, 130, 0.34 * l.e);
          this._drawWarmPool(ctx, 790, 450, 210, 0.38 * l.e);
          this._drawWarmPool(ctx, 1020, 490, 180, 0.3 * l.e, 'rgba(148, 212, 255,');
        } else if (z.id === 'night_alley') {
          this._drawWarmPool(ctx, 360, 450, 185, 0.44 * l.e, 'rgba(255, 118, 196,');
          this._drawWarmPool(ctx, 565, 450, 185, 0.44 * l.e, 'rgba(255, 172, 92,');
        } else {
          for (const sp of z.spots) {
            this._drawWarmPool(ctx, sp.x, 475, 170, 0.32 * l.e);
          }
        }
        // Subtle lamp-spill lift near Minh so protagonist reads cleanly even in late night
        this._drawWarmPool(ctx, this.playerX, Zones.SIDEWALK_Y - 70, 110, 0.18 * l.e);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawRainWeatherOverlay(ctx, light) {
      ctx.save();
      // Independent cool overcast sheen so noon rain differs clearly from night rain
      const overcastAlpha = 0.14 - (light.e || 0) * 0.06;
      if (overcastAlpha > 0.02) {
        ctx.fillStyle = `rgba(62, 82, 106, ${overcastAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, Zones.VIEW_W, Zones.WORLD_H);
      }
      // Subtle wet street sheen at bottom sidewalk
      const sheen = ctx.createLinearGradient(0, Zones.SIDEWALK_Y, 0, Zones.WORLD_H);
      sheen.addColorStop(0, 'rgba(130, 165, 210, 0)');
      sheen.addColorStop(1, `rgba(145, 185, 232, ${(0.18 + (light.e || 0) * 0.1).toFixed(3)})`);
      ctx.fillStyle = sheen;
      ctx.fillRect(0, Zones.SIDEWALK_Y, Zones.VIEW_W, Zones.WORLD_H - Zones.SIDEWALK_Y);

      ctx.strokeStyle = `rgba(196, 220, 248, ${(0.34 - (light.e || 0) * 0.05).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (const r of this.rain) {
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 4, r.y + r.len);
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawNpc(ctx, npc, now, light) {
      const footY = Zones.SIDEWALK_Y + 24;
      const nx = Math.round(npc.x);
      const isHighlighted = Math.abs(this.playerX - nx) <= 95 || this.hoveredNpcId === npc.id;

      if (!npc.useBackgroundFigure) {
        this._drawCastShadow(ctx, nx, footY, 24, light);
        ctx.save();
        if (isHighlighted) {
          ctx.strokeStyle = 'rgba(243, 200, 107, 0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(nx, footY, 29, 8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        const spr = this._getNpcSprite(npc);
        if (spr) {
          const targetH = 176;
          const scale = targetH / spr.height;
          const drawW = Math.round(spr.width * scale);
          const facing = this.playerX < nx ? -1 : 1;
          const breathY = Math.sin(now * 0.0024 + nx) * 0.8;

          ctx.save();
          ctx.translate(nx, footY + breathY);
          ctx.scale(facing, 1);
          ctx.drawImage(spr, -drawW / 2, -targetH, drawW, targetH);
          ctx.restore();
        }
      }

      // Subtle name & speech prompt tag above NPC
      ctx.save();
      ctx.font = isHighlighted ? 'bold 14.5px system-ui, sans-serif' : '600 13.5px system-ui, sans-serif';
      const label = `💬 ${npc.name}`;
      const tw = ctx.measureText(label).width + 18;
      // For background figures painted higher on doorway steps, place tag directly above their head
      const by = npc.useBackgroundFigure ? 292 : footY - 204;
      ctx.fillStyle = isHighlighted ? 'rgba(28, 24, 16, 0.94)' : 'rgba(16, 18, 25, 0.8)';
      ctx.strokeStyle = isHighlighted ? '#f3c86b' : 'rgba(229, 184, 105, 0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(nx - tw / 2, by, tw, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isHighlighted ? '#ffe9b2' : '#eee4d0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, nx, by + 13);
      ctx.restore();
    }

    _drawAmbientLocal(ctx, loc, now, light) {
      const frames = loc.sheet === 'npc' ? this.npcFrames : this.crowdFrames;
      const spr = frames[loc.spriteIdx] || frames[0];
      if (!spr) return;

      const st = this.ambientState[loc.id] || loc;
      const footY = Zones.SIDEWALK_Y + 14;
      const lx = Math.round(st.x);
      const facing = st.facing || loc.facing || 1;
      const isWalking = loc.patrolMin !== undefined && loc.speed && (!st.pause || st.pause <= 0);
      const bob = isWalking ? Math.abs(Math.sin(now * 0.008 + lx * 0.04)) * -2.2 : Math.sin(now * 0.0022 + lx) * 0.7;

      const targetH = 166;
      const scale = targetH / spr.height;
      const drawW = Math.round(spr.width * scale);

      this._drawCastShadow(ctx, lx, footY, 21, light);
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.translate(lx, footY + bob);
      ctx.scale(facing, 1);
      ctx.drawImage(spr, -drawW / 2, -targetH, drawW, targetH);
      ctx.restore();
    }

    _drawAmbientBubble(ctx, bubble) {
      const st = this.ambientState[bubble.id];
      const bx = Math.round(st ? st.x : bubble.x);
      const text = bubble.text || '';
      ctx.save();
      ctx.font = '600 13.5px system-ui, sans-serif';
      const maxW = 280;
      const tw = Math.min(maxW + 22, ctx.measureText(text).width + 24);
      const clampedX = Math.max(tw / 2 + 12, Math.min(1280 - tw / 2 - 12, bx));
      const by = Zones.SIDEWALK_Y - 196;

      ctx.fillStyle = 'rgba(18, 22, 30, 0.94)';
      ctx.strokeStyle = 'rgba(229, 184, 105, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(clampedX - tw / 2, by, tw, 30, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f2eadb';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, clampedX, by + 15, maxW);
      ctx.restore();
    }

    _getOutfitFrames(outfitId, tint) {
      if (!tint || outfitId === 'workwear' || !this.walkFrames.length) {
        return this.walkFrames;
      }
      if (!this.outfitWalkCache[outfitId]) {
        this.outfitWalkCache[outfitId] = this.walkFrames.map((f) => Loader.tintOutfitCanvas(f, tint));
      }
      return this.outfitWalkCache[outfitId];
    }

    _drawPlayer(ctx, now, light) {
      const footY = Zones.SIDEWALK_Y + 26;
      const px = Math.round(this.playerX);
      const app = this.getAppearance();
      const mood = app.mood ?? 65;
      const hygiene = app.hygiene ?? 85;
      const injured = app.injured ?? 0;

      // Ground & directional daylight shadow
      this._drawCastShadow(ctx, px, footY, 26, light);
      ctx.save();

      // Mood & Status visual aura around Minh on the street
      if (mood >= 75) {
        const pulse = 0.24 + Math.sin(now * 0.004) * 0.07;
        const g = ctx.createRadialGradient(px, footY - 90, 12, px, footY - 90, 82);
        g.addColorStop(0, `rgba(255, 214, 112, ${pulse})`);
        g.addColorStop(1, 'rgba(255, 214, 112, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, footY - 90, 82, 0, Math.PI * 2);
        ctx.fill();

        // Gentle uplifting golden motes
        for (let i = 0; i < 3; i++) {
          const t = ((now * 0.0012 + i * 0.33) % 1);
          const mx = px + Math.sin(now * 0.003 + i * 2.1) * 24;
          const my = footY - 24 - t * 145;
          ctx.fillStyle = `rgba(255, 226, 138, ${(1 - t) * 0.72})`;
          ctx.beginPath();
          ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mood < 40) {
        const g = ctx.createRadialGradient(px, footY - 90, 10, px, footY - 90, 74);
        g.addColorStop(0, 'rgba(72, 104, 152, 0.28)');
        g.addColorStop(1, 'rgba(24, 34, 54, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, footY - 90, 74, 0, Math.PI * 2);
        ctx.fill();

        // Subtle overcast mood mist over Minh's head
        ctx.fillStyle = 'rgba(130, 154, 188, 0.24)';
        ctx.beginPath();
        ctx.ellipse(px, footY - 192 + Math.sin(now * 0.003) * 2, 22, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (injured > 0) {
        const ip = 0.22 + Math.sin(now * 0.008) * 0.1;
        ctx.strokeStyle = `rgba(235, 76, 76, ${ip})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px, footY, 32, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (hygiene < 45) {
        for (let i = 0; i < 3; i++) {
          const sy = footY - 55 - ((now * 0.02 + i * 28) % 85);
          const sx = px + Math.cos(now * 0.004 + i * 1.9) * 22;
          ctx.fillStyle = 'rgba(165, 148, 110, 0.45)';
          ctx.beginPath();
          ctx.arc(sx, sy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      const frameIdx = this.isMoving
        ? WALK_CYCLE[Math.floor(this.walkAnim) % WALK_CYCLE.length]
        : 0;
      const frames = this._getOutfitFrames(app.outfit || 'workwear', app.tint);
      const spr = frames[frameIdx] || frames[0];

      if (spr) {
        const targetH = 178;
        const scale = targetH / spr.height;
        const drawW = Math.round(spr.width * scale);
        const slumpY = mood < 40 ? 3 : 0;
        const bobY = (this.isMoving ? Math.abs(Math.sin(this.walkAnim * Math.PI * 0.5)) * -3 : Math.sin(now * 0.003) * 1) + slumpY;

        ctx.save();
        ctx.translate(px, footY + bobY);
        ctx.scale(this.facing, 1);
        ctx.drawImage(spr, -drawW / 2, -targetH, drawW, targetH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#4e5850';
        ctx.fillRect(px - 18, footY - 140, 36, 140);
      }
    }
  }

  global.HanoiWorld = HanoiWorld;
})(typeof window !== 'undefined' ? window : globalThis);
