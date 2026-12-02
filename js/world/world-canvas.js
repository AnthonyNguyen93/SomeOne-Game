(function (global) {
  "use strict";

  const Zones = global.HanoiZones;
  const Loader = global.HanoiSpriteLoader;
  const Npcs = global.HanoiNpcs;

  const EDGE_INTERACT_RANGE = 72;
  const WALK_SPEED = 250;
  const HUNGRY_WALK_SPEED = 230;

  class HanoiWorld {
    constructor(opts = {}) {
      this.canvas = opts.canvas || null;
      this.ctx = this.canvas ? this.canvas.getContext("2d") : null;
      this.onZoneChange = opts.onZoneChange || null;
      this.onInteractSpot = opts.onInteractSpot || null;
      this.onInteractNpc = opts.onInteractNpc || null;
      this.getHour = opts.getHour || (() => 8);
      this.getDay = opts.getDay || (() => 1);
      this.getNpcLine = opts.getNpcLine || (() => "");
      this._greeted = new Set();
      this.getWeather = opts.getWeather || (() => "clear");
      this.getAppearance =
        opts.getAppearance ||
        (() => ({
          mood: 65,
          hygiene: 85,
          injured: 0,
          gamblerRush: 0,
          outfit: "workwear",
          tint: null,
        }));
      this.onStepAudio = opts.onStepAudio || null;
      this.onAmbientClickAudio = opts.onAmbientClickAudio || null;
      this.getHunger = opts.getHunger || (() => 100);
      this.onEdgeExit = opts.onEdgeExit || null;
      this.onTransitionEnd = opts.onTransitionEnd || null;
      this.getPinnedDest = opts.getPinnedDest || (() => null);

      this.zoneId = "street";
      this.playerX = 520;
      this.cameraX = 0;
      this.facing = 1;
      this.targetX = null;
      this.pendingSpot = null;
      this.pendingNpc = null;
      this.hoveredNpcId = null;
      this.walkAnim = 0;
      this.velocity = 0;
      this.visualTime = 0;
      this._lastWalkStep = -1;
      this.isMoving = false;
      this.nearbySpot = null;
      this.paused = false;
      this.transition = null;
      this.exitBadges = {};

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
      this._lastPhase = this._getDayPhase(this.getHour()).id;
      this._lastHour = this.getHour();
      this.dust = Array.from({ length: 28 }, () => ({
        x: Math.random() * 2560,
        y: 80 + Math.random() * 540,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 10,
        r: 1 + Math.random() * 1.8,
        a: 0.2 + Math.random() * 0.45,
      }));
      this.rain = Array.from({ length: 65 }, () => ({
        x: Math.random() * Zones.VIEW_W,
        y: Math.random() * Zones.WORLD_H,
        len: 10 + Math.random() * 12,
        vy: 460 + Math.random() * 180,
      }));
    }

    loadAssets(onPortraitsReady) {
      if (typeof Image === "undefined") return;
      global.HanoiPaintedWorld.load(this, onPortraitsReady);
    }

    start() {
      if (!this.canvas || typeof window === "undefined") return;
      this._bindEvents();
      this._lastTime = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, Math.max(0, (now - this._lastTime) / 1000));
        this._lastTime = now;
        if (!this.paused && !global.NobodyMobileOrientation?.blocked) {
          this.step(dt);
        } else this._stepLighting(dt);
        this.render(now);
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    }

    _bindEvents() {
      const fitScene = () => {
        const stage = document.querySelector(".stage-wrap");
        if (!stage) return;
        const top = stage.getBoundingClientRect().top;
        const caption =
          stage.querySelector(".world-caption")?.offsetHeight || 35;
        const available = Math.max(
          180,
          window.innerHeight - top - caption - 10,
        );
        stage.style.setProperty(
          "--world-fit-width",
          window.innerWidth <= 960
            ? "100%"
            : Math.floor((available * 16) / 9) + "px",
        );
      };
      fitScene();
      window.addEventListener("resize", fitScene);
      if (typeof window.ResizeObserver === "function") {
        const observer = new window.ResizeObserver(fitScene);
        for (const selector of [".top-hud", ".zone-bar", ".story-banner"]) {
          const element = document.querySelector(selector);
          if (element) observer.observe(element);
        }
      }
      for (const [id, key] of [
        ["world-left", "left"],
        ["world-right", "right"],
      ]) {
        const button = document.getElementById(id);
        if (!button) continue;
        button.addEventListener("pointerdown", (e) => {
          if (this.paused) return;
          e.preventDefault();
          button.setPointerCapture(e.pointerId);
          this.targetX = null;
          this.pendingSpot = null;
          this.pendingNpc = null;
          this.keys[key] = true;
        });
        for (const event of [
          "pointerup",
          "pointercancel",
          "lostpointercapture",
        ])
          button.addEventListener(event, () => {
            this.keys[key] = false;
          });
      }
      document
        .getElementById("world-interact")
        ?.addEventListener("click", () => {
          if (this.paused) return;
          this._interactNearby();
        });
      window.addEventListener("keydown", (e) => {
        if (
          this.paused ||
          document.getElementById("hud-utils")?.classList.contains("open")
        )
          return;
        if (
          ["INPUT", "SELECT", "TEXTAREA"].includes(
            document.activeElement?.tagName,
          )
        )
          return;
        const code = e.code;
        if (code === "ArrowLeft" || code === "KeyA") {
          e.preventDefault();
          // Record a held direction during the fade; step() moves only after the swap.
          this.keys.left = true;
          this.targetX = null;
          this.pendingSpot = null;
          this.pendingNpc = null;
        } else if (code === "ArrowRight" || code === "KeyD") {
          e.preventDefault();
          this.keys.right = true;
          this.targetX = null;
          this.pendingSpot = null;
          this.pendingNpc = null;
        } else if (code === "KeyE" || code === "Enter" || code === "Space") {
          if (this.transition) return;
          const tag = document.activeElement && document.activeElement.tagName;
          if (
            code !== "KeyE" &&
            (tag === "BUTTON" || tag === "INPUT" || tag === "SELECT")
          )
            return;
          e.preventDefault();
          if (!e.repeat) this._interactNearby();
        }
      });

      window.addEventListener("keyup", (e) => {
        if (e.code === "ArrowLeft" || e.code === "KeyA") this.keys.left = false;
        if (e.code === "ArrowRight" || e.code === "KeyD")
          this.keys.right = false;
      });

      window.addEventListener("blur", () => {
        this.keys.left = false;
        this.keys.right = false;
      });

      if (this.canvas) {
        this.canvas.addEventListener("mousemove", (e) => {
          if (this.paused || this.transition || global.NobodyMobileOrientation?.blocked) {
            this.canvas.style.cursor = "";
            return;
          }
          const rect = this.canvas.getBoundingClientRect();
          const sx = ((e.clientX - rect.left) / rect.width) * Zones.VIEW_W;
          const sy = ((e.clientY - rect.top) / rect.height) * Zones.WORLD_H;
          const wx = sx + this.cameraX;
          const hovered = this._findNpcAt(wx, sy);
          this.hoveredNpcId = hovered ? hovered.id : null;
          this.canvas.style.cursor = this._exitBadgeAt(sx, sy) || hovered ? "pointer" : "";
        });

        this.canvas.addEventListener("click", (e) => {
          if (this.paused || this.transition) return;
          const rect = this.canvas.getBoundingClientRect();
          const sx = ((e.clientX - rect.left) / rect.width) * Zones.VIEW_W;
          const sy = ((e.clientY - rect.top) / rect.height) * Zones.WORLD_H;
          const wx = sx + this.cameraX;

          const z = Zones.getZone(this.zoneId);
          const badge = this._exitBadgeAt(sx, sy);
          if (badge) {
            const edge = badge === "left" ? z.leftExit : z.rightExit;
            const distance = badge === "left" ? this.playerX : z.width - this.playerX;
            if (distance <= EDGE_INTERACT_RANGE) this._activateEdge(edge);
            else this.walkTo(badge === "left" ? 16 : z.width - 16, null);
            return;
          }

          // Check click on Named NPC for dialogue/guidance
          const clickedNpc = this._findNpcAt(wx, sy);
          if (clickedNpc) {
            if (Math.abs(this.playerX - clickedNpc.x) <= (clickedNpc.interactionRadius ?? 95)) {
              if (typeof this.onInteractNpc === "function") {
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
              until: performance.now() + 4500,
            };
            if (typeof this.onAmbientClickAudio === "function") {
              this.onAmbientClickAudio();
            }
            return;
          }

          const clickedSpot = Zones.findNearbySpot(this.zoneId, wx);
          if (clickedSpot) {
            if (Math.abs(this.playerX - clickedSpot.x) <= 36) {
              if (typeof this.onInteractSpot === "function") {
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

    nearbyNpc() {
      const npc = Npcs?.getZoneNpcs(this.zoneId, this.getHour()).find(
        n => Math.abs(n.x - this.playerX) <= (n.interactionRadius ?? 95),
      );
      if (!npc || !this.nearbySpot) return npc;
      return Math.abs(npc.x - this.playerX) <= Math.abs(this.nearbySpot.x - this.playerX)
        ? npc
        : null;
    }

    _exitBadgeAt(x, y) {
      return Object.keys(this.exitBadges).find(key => {
        const bounds = this.exitBadges[key];
        return x >= bounds.x && x <= bounds.x + bounds.w &&
          y >= bounds.y && y <= bounds.y + bounds.h;
      });
    }

    _interactNearby() {
      if (this.transition) return;
      const npc = this.nearbyNpc();
      const target = npc || this.nearbySpot;
      const zone = Zones.getZone(this.zoneId);
      const distance = Math.min(this.playerX, zone.width - this.playerX);
      const edge = this.playerX < zone.width / 2 ? zone.leftExit : zone.rightExit;
      if (edge && distance <= EDGE_INTERACT_RANGE &&
          (!target || distance <= Math.abs(this.playerX - target.x))) {
        this._activateEdge(edge);
      } else if (npc) {
        this.onInteractNpc?.(npc);
      } else if (this.nearbySpot) {
        this.onInteractSpot?.(this.nearbySpot);
      }
    }

    _findNpcAt(wx, sy) {
      if (!Npcs) return null;
      for (const npc of Npcs.getZoneNpcs(this.zoneId, this.getHour())) {
        if (npc.id === "be_linh" && this.getHour() < 18) continue;
        const h = npc.id === "ba_tam" ? 182 : 248;
        if (sy >= 648 - h && sy <= 655 && Math.abs(wx - npc.x) <= 43)
          return npc;
      }
      return null;
    }

    _findAmbientAt(wx, sy) {
      if (!Npcs || !Npcs.getZoneAmbientLocals || sy < 465 || sy > 670)
        return null;
      for (const loc of Npcs.getZoneAmbientLocals(
        this.zoneId,
        this.getHour(),
      )) {
        const st = this.ambientState[loc.id] || loc;
        if (Math.abs(wx - st.x) <= 30) return loc;
      }
      return null;
    }

    walkTo(x, spot = null, npc = null) {
      const z = Zones.getZone(this.zoneId);
      const approach = (npc?.interactionRadius ?? 95) - 11;
      const dest = npc ? x + (this.playerX < x ? -approach : approach) : x;
      this.targetX = Math.max(12, Math.min(z.width - 12, dest));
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
        phase: "out",
        timer: 0,
        alpha: 0,
        targetZoneId: nextZone.id,
        spawnX,
        travelHint: opts.travelHint || "Đang chuyển khu vực...",
      };
    }

    _applyZoneSwap(nextZone, spawnX) {
      this.exitBadges = {};
      this.zoneId = nextZone.id;
      this.streetSpeech = null;
      this.ambientBubble = null;
      this.hoveredNpcId = null;
      this.velocity = 0;
      this.pendingNpc = null;
      this.playerX = Math.max(70, Math.min(nextZone.width - 70, spawnX));
      this.targetX = null;
      this.pendingSpot = null;
      this._updateCamera();
      this.nearbySpot = Zones.findNearbySpot(this.zoneId, this.playerX);
      if (typeof document !== "undefined") {
        const caption = document.getElementById("world-scene-name");
        if (caption) caption.textContent = nextZone.name;
      }
      if (typeof this.onZoneChange === "function") {
        this.onZoneChange(nextZone);
      }
    }

    _stepTransition(dt) {
      const tr = this.transition;
      tr.timer += dt;
      if (tr.phase === "out") {
        const dur = 0.25;
        tr.alpha = Math.min(1, tr.timer / dur);
        if (tr.timer >= dur) {
          this._applyZoneSwap(Zones.getZone(tr.targetZoneId), tr.spawnX);
          tr.phase = "hold";
          tr.timer = 0;
          tr.alpha = 1;
        }
      } else if (tr.phase === "hold") {
        const dur = 0.36;
        tr.alpha = 1;
        if (tr.timer >= dur) {
          tr.phase = "in";
          tr.timer = 0;
        }
      } else if (tr.phase === "in") {
        const dur = 0.3;
        tr.alpha = Math.max(0, 1 - tr.timer / dur);
        if (tr.timer >= dur) {
          this.transition = null;
          if (typeof this.onTransitionEnd === "function") {
            this.onTransitionEnd();
          }
        }
      }
    }

    _updateCamera() {
      const z = Zones.getZone(this.zoneId);
      const maxCam = Math.max(0, z.width - Zones.VIEW_W);
      this.cameraX = Math.max(
        0,
        Math.min(maxCam, this.playerX - Zones.VIEW_W * 0.5),
      );
    }

    step(dt) {
      if (this.transition) {
        this._stepTransition(dt);
        return;
      }

      const z = Zones.getZone(this.zoneId);
      this.visualTime += dt;
      if (Npcs)
        for (const npc of Npcs.getZoneNpcs(this.zoneId, this.getHour())) {
          const key =
            this.getDay() +
            ":" +
            this._getDayPhase(this.getHour()).id +
            ":" +
            npc.id;
          if (Math.abs(npc.x - this.playerX) < 140 && !this._greeted.has(key)) {
            this._greeted.add(key);
            const text = this.getNpcLine(npc);
            if (text)
              this.streetSpeech = {
                x: npc.x,
                npcId: npc.id,
                text,
                until: this.visualTime + 5,
              };
          }
        }
      let dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const walkTarget = this.targetX;
      const before = this.playerX;
      if (!dir && this.targetX !== null) {
        const diff = this.targetX - this.playerX;
        if (Math.abs(diff) <= 7) {
          this.playerX = this.targetX;
          this.targetX = null;
          this.velocity = 0;
          if (this.pendingNpc && typeof this.onInteractNpc === "function") {
            const npc = this.pendingNpc;
            this.pendingNpc = null;
            this.onInteractNpc(npc);
          } else if (
            this.pendingSpot &&
            typeof this.onInteractSpot === "function"
          ) {
            const spot = this.pendingSpot;
            this.pendingSpot = null;
            this.onInteractSpot(spot);
          }
        } else dir = diff > 0 ? 1 : -1;
      }
      // Hunger affects pace without making recovery trips take too long.
      const speed = this.getHunger() <= 19 ? HUNGRY_WALK_SPEED : WALK_SPEED;
      const desired = dir * speed;
      this.velocity += (desired - this.velocity) * (1 - Math.exp(-dt * 17));
      if (!dir && Math.abs(this.velocity) < 2) this.velocity = 0;
      let delta = this.velocity * dt;
      if (this.targetX !== null && dir) {
        const distance = this.targetX - this.playerX;
        if (Math.abs(delta) > Math.abs(distance)) delta = distance;
      }
      this.playerX += delta;
      const minBound = z.leftExit ? 0 : 46;
      const maxBound = z.rightExit ? z.width : z.width - 46;
      this.playerX = Math.max(minBound, Math.min(maxBound, this.playerX));
      if (
        (this.playerX === minBound && this.velocity < 0) ||
        (this.playerX === maxBound && this.velocity > 0)
      )
        this.velocity = 0;
      const wasMoving = this.isMoving;
      this.isMoving = Math.abs(this.playerX - before) > 0.02;
      const previousFacing = this.facing;
      if (Math.abs(this.velocity) > 2) this.facing = Math.sign(this.velocity);
      else if (dir) this.facing = dir;
      if (this.isMoving) {
        // Distance-driven gait keeps planted feet in sync with movement at any FPS.
        if (!wasMoving || this.facing !== previousFacing) {
          this.walkAnim = 3;
          this._lastWalkStep = 0;
        }
        this.walkAnim += (Math.abs(this.playerX - before) / 148) * 12;
        const stepIdx = Math.floor(this.walkAnim / 6);
        if (
          stepIdx !== this._lastWalkStep &&
          typeof this.onStepAudio === "function"
        )
          this.onStepAudio();
        this._lastWalkStep = stepIdx;
      } else this._lastWalkStep = -1;

      const edge =
        this.playerX <= 34 && this.keys.left
          ? z.leftExit
          : this.playerX >= z.width - 34 && this.keys.right
            ? z.rightExit
            : null;
      const clickedEdge =
        walkTarget !== null && this.playerX <= 34 && walkTarget <= 34
          ? z.leftExit
          : walkTarget !== null &&
              this.playerX >= z.width - 34 &&
              walkTarget >= z.width - 34
            ? z.rightExit
            : null;
      if (clickedEdge) {
        this.targetX = null;
        this._activateEdge(clickedEdge);
      } else if (edge) {
        this._edgeHold = (this._edgeHold || 0) + dt;
        if (this._edgeHold >= 0.3 && !this._edgeLatched) {
          this._edgeLatched = true;
          this._activateEdge(edge);
        }
      } else {
        this._edgeHold = 0;
        this._edgeLatched = false;
      }
      this._updateCamera();
      this.nearbySpot = Zones.findNearbySpot(this.zoneId, this.playerX);

      for (const d of this.dust) {
        if (this._prefersReducedMotion()) continue;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y < 30) {
          d.y = 660;
          d.x = Math.random() * z.width;
        }
        if (d.x < 0) d.x = z.width;
        if (d.x > z.width) d.x = 0;
      }

      this._stepLighting(dt);

      // Gentle ambient painted locals stepping along background sidewalks
      if (Npcs && Npcs.getZoneAmbientLocals) {
        for (const loc of Npcs.getZoneAmbientLocals(
          this.zoneId,
          this.getHour(),
        )) {
          let st = this.ambientState[loc.id];
          if (!st) {
            st = {
              x: loc.x,
              facing: loc.facing || 1,
              pause: 0,
              velocity: 0,
              distance: 0,
            };
            this.ambientState[loc.id] = st;
          }
          if (
            loc.patrolMin !== undefined &&
            loc.patrolMax !== undefined &&
            loc.speed
          ) {
            if (st.pause > 0) {
              st.pause = Math.max(0, st.pause - dt);
              st.velocity = 0;
              // Turn only while standing, after settling at the patrol end.
              if (st.pause <= 0.7 && st.nextFacing) {
                st.facing = st.nextFacing;
                st.nextFacing = 0;
                st.distance = 0;
              }
            } else {
              const remaining =
                st.facing > 0 ? loc.patrolMax - st.x : st.x - loc.patrolMin;
              const pace =
                loc.speed *
                1.6 *
                Math.min(1, Math.sqrt(Math.max(0, remaining) / 26));
              st.velocity =
                (st.velocity || 0) +
                (st.facing * pace - (st.velocity || 0)) *
                  (1 - Math.exp(-dt * 8));
              const movement = st.velocity * dt;
              const actual =
                Math.sign(movement) *
                Math.min(Math.abs(movement), Math.max(0, remaining));
              st.x += actual;
              st.distance = (st.distance || 0) + Math.abs(actual);
              if (remaining <= 1 || Math.abs(movement) >= remaining) {
                const end = st.facing > 0 ? loc.patrolMax : loc.patrolMin;
                st.distance += Math.abs(end - st.x);
                st.x = end;
                st.velocity = 0;
                st.pause = 1.4;
                st.nextFacing = -st.facing;
              }
            }
          }
        }
      }

      if (this.getWeather() === "rain") {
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

    _stepLighting(dt) {
      const hour = this.getHour();
      const phase = this._getDayPhase(hour).id;
      if (
        phase !== this._lastPhase ||
        Math.abs(hour - this._lastHour) >= 2 ||
        [11, 18, 19, 20].some(mark => this._lastHour < mark && hour >= mark)
      ) {
        this.timeCue = {
          hour: this.getHour(),
          fromHour: this._lastHour,
          until: this.visualTime + 3.4,
        };
        this._lastPhase = phase;
      }
      this._lastHour = this.getHour();
      const targetLight = this._getTargetLightWeights(this.getHour());
      if (this._prefersReducedMotion()) {
        this._light = targetLight;
      } else {
        const blend = Math.min(1, dt * 5.2);
        for (const k of ["m", "n", "a", "e", "late", "sunX", "shadowScale"]) {
          this._light[k] += (targetLight[k] - this._light[k]) * blend;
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

      if (z.customScene === "park") {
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
                ctx.drawImage(
                  img,
                  0,
                  0,
                  seg.cropW,
                  img.naturalHeight,
                  0,
                  0,
                  seg.w,
                  Zones.WORLD_H,
                );
              } else {
                ctx.drawImage(img, 0, 0, seg.w, Zones.WORLD_H);
              }
            } else if (seg.cropW) {
              ctx.drawImage(
                img,
                0,
                0,
                seg.cropW,
                img.naturalHeight,
                seg.x,
                0,
                seg.w,
                Zones.WORLD_H,
              );
            } else {
              global.HanoiTimeScenes.draw(ctx, img, seg, this._light);
            }
            ctx.restore();
          } else {
            ctx.fillStyle = "#191b22";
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
      const dustAlpha = 0.09 + light.m * 0.15 + light.a * 0.2;
      for (const d of this.dust) {
        if (d.x < camX - 20 || d.x > camX + Zones.VIEW_W + 20) continue;
        ctx.fillStyle = `rgba(248, 226, 178, ${(d.a * dustAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Spot curb markers (highlight ONLY pinned target spot if active)
      const pinned = this.getPinnedDest ? this.getPinnedDest() : null;

      // Calm hand-painted ambient locals in background sidewalk layer
      if (Npcs && Npcs.getZoneAmbientLocals && this.crowdFrames.length) {
        for (const loc of Npcs.getZoneAmbientLocals(this.zoneId, hour)) {
          this._drawAmbientLocal(ctx, loc, now, light);
        }
      }

      // Named stationary hand-painted NPC (matching Minh's art style)
      if (Npcs) {
        for (const npc of Npcs.getZoneNpcs(this.zoneId, this.getHour())) {
          this._drawNpc(ctx, npc, now, light);
        }
      }

      // Draw protagonist Minh
      this._drawPlayer(ctx, now, light);

      // Ambient citizen speech bubble (if recently clicked)
      if (!this.transition && this.ambientBubble) {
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
      if (this.getWeather() === "rain") {
        this._drawRainWeatherOverlay(ctx, light);
      }

      // Give transitions their own layer, without scene labels underneath.
      if (!this.transition) {
        // Interaction text is UI: keep it readable after night/rain grading.
        ctx.save();
        ctx.translate(-camX, 0);
        for (const sp of z.spots) {
          const near = this.nearbySpot && this.nearbySpot.id === sp.id;
          const isPinned = Boolean(
            pinned && pinned.zoneId === z.id && pinned.spotId === sp.id,
          );
          this._drawSpotMarker(ctx, sp, near, now, isPinned);
        }
        if (Npcs)
          for (const npc of Npcs.getZoneNpcs(this.zoneId, this.getHour()))
            global.HanoiPaintedWorld.npc(this, ctx, npc, now, light, true);
        this._drawStreetSpeech(ctx);
        ctx.restore();
        global.HanoiTimeScenes.cue(ctx, this);

        // Screen-edge navigation signs + scroll indicator
        const pinnedZone =
          pinned && pinned.zoneId && pinned.zoneId !== z.id
            ? Zones.getZone(pinned.zoneId)
            : null;
        const pinLeft = Boolean(
          pinnedZone && (pinnedZone.order ?? 0) < (z.order ?? 0),
        );
        const pinRight = Boolean(
          pinnedZone && (pinnedZone.order ?? 0) > (z.order ?? 0),
        );
        if (z.leftExit)
          this._drawExitBadge(ctx, 20, z.leftExit.label, false, pinLeft);
        if (z.rightExit)
          this._drawExitBadge(
            ctx,
            Zones.VIEW_W - 20,
            z.rightExit.label,
            true,
            pinRight,
          );
        if (z.width > Zones.VIEW_W) {
          const ratio = camX / (z.width - Zones.VIEW_W);
          ctx.fillStyle = "rgba(12, 14, 20, 0.65)";
          ctx.fillRect(Zones.VIEW_W / 2 - 90, 14, 180, 6);
          ctx.fillStyle = "#e5b869";
          ctx.fillRect(
            Zones.VIEW_W / 2 - 90 + Math.round(ratio * 130),
            14,
            50,
            6,
          );
        }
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
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          ctx.fillStyle = "#9aa3b5";
          ctx.font = "600 15px 'Noto Sans VN', system-ui, sans-serif";
          ctx.fillText(tr.travelHint, Zones.VIEW_W / 2, Zones.WORLD_H / 2 - 42);

          ctx.fillStyle = "#e5b869";
          ctx.font = "bold 30px 'Noto Serif VN', Georgia, serif";
          ctx.fillText(
            dest.name.toUpperCase(),
            Zones.VIEW_W / 2,
            Zones.WORLD_H / 2,
          );

          ctx.fillStyle = "#d4ccb8";
          ctx.font = "14px 'Noto Sans VN', system-ui, sans-serif";
          ctx.fillText(dest.subtitle, Zones.VIEW_W / 2, Zones.WORLD_H / 2 + 38);
        }
        ctx.restore();
      }
    }

    _drawSignboard(ctx, x, y, w, h, text, bg = "#8d2420", fg = "#ffefc8") {
      ctx.save();
      ctx.fillStyle = "#181412";
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#d9b26f";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = fg;
      ctx.font = "bold 17px 'Noto Sans VN', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x + w / 2, y + h / 2);
      ctx.restore();
    }

    _renderSegmentOverlay(ctx, seg, now) {
      if (seg.overlay === "food_cafe") {
        // Warm street food evening tint so it feels distinct from the daytime market plate
        ctx.fillStyle = "rgba(135, 65, 20, 0.14)";
        ctx.fillRect(seg.x, 0, seg.w, Zones.WORLD_H);
        this._drawSignboard(
          ctx,
          seg.x + 275,
          232,
          175,
          40,
          "PHỞ - BÚN CHẢ",
          "#8f221d",
          "#fff0c8",
        );
        this._drawSignboard(
          ctx,
          seg.x + 565,
          260,
          155,
          34,
          "BÁNH MÌ NÓNG",
          "#9a5a1a",
          "#fff4d4",
        );
        this._drawSignboard(
          ctx,
          seg.x + 845,
          232,
          195,
          40,
          "TRÀ SỮA - CAFE",
          "#264f47",
          "#ffe29a",
        );
        // Warm string bulb accents over cafe
        for (let bx = seg.x + 810; bx <= seg.x + 1070; bx += 36) {
          ctx.fillStyle = "rgba(255, 210, 120, 0.35)";
          ctx.beginPath();
          ctx.arc(bx, 315 + Math.sin(bx) * 4, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fff3c4";
          ctx.beginPath();
          ctx.arc(bx, 315 + Math.sin(bx) * 4, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (seg.overlay === "parking") {
        // Subtle cool office-quarter tone so it distinguishes from Phố Cổ
        ctx.fillStyle = "rgba(24, 52, 92, 0.15)";
        ctx.fillRect(seg.x, 0, seg.w, Zones.WORLD_H);
        this._drawSignboard(
          ctx,
          seg.x + 290,
          230,
          185,
          42,
          "GIỮ XE MÁY 5K",
          "#1d3c6e",
          "#ffffff",
        );
        this._drawSignboard(
          ctx,
          seg.x + 885,
          248,
          165,
          36,
          "VĂN PHÒNG",
          "#2f3542",
          "#d8e0ef",
        );
      } else if (seg.overlay === "night_alley") {
        // Pink & magenta evening neon lanterns & PG-13 hostess silhouettes
        const pulse = 0.24 + Math.sin(now * 0.004) * 0.05;
        const g1 = ctx.createRadialGradient(430, 360, 20, 430, 360, 240);
        g1.addColorStop(0, `rgba(255, 70, 145, ${pulse})`);
        g1.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, 1280, 720);

        const g2 = ctx.createRadialGradient(860, 350, 20, 860, 350, 240);
        g2.addColorStop(0, `rgba(215, 65, 205, ${pulse})`);
        g2.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, 1280, 720);

        this._drawSignboard(
          ctx,
          330,
          222,
          200,
          42,
          "TẨM QUẤT ĐÊM",
          "#7a164c",
          "#ffd6ee",
        );
        this._drawSignboard(
          ctx,
          760,
          222,
          210,
          42,
          "KARAOKE - BAR",
          "#50186c",
          "#ffd8fa",
        );

        // Tasteful PG-13 evening hostess figures in short stylish dresses under doorway glow
        this._drawStylishHostess(ctx, 495, Zones.SIDEWALK_Y + 20, "#d83a76");
        this._drawStylishHostess(ctx, 820, Zones.SIDEWALK_Y + 20, "#a642c8");
      }
    }

    _drawStylishHostess(ctx, x, footY, dressColor) {
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
      ctx.beginPath();
      ctx.ellipse(x, footY, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.fillStyle = "#e0b496";
      ctx.fillRect(x - 7, footY - 56, 5, 52);
      ctx.fillRect(x + 2, footY - 56, 5, 52);
      // Heels
      ctx.fillStyle = "#18141c";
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
      ctx.fillStyle = "#e0b496";
      ctx.fillRect(x - 14, footY - 106, 4, 34);
      ctx.fillRect(x + 10, footY - 106, 4, 34);
      // Head & long dark hair
      ctx.fillStyle = "#1c1820";
      ctx.beginPath();
      ctx.arc(x, footY - 122, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 12, footY - 122, 24, 24);
      ctx.fillStyle = "#eac0a2";
      ctx.beginPath();
      ctx.arc(x, footY - 121, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderParkScene(ctx, z, now) {
      // Atmospheric hand-painted style Hanoi lakeside park (1920px wide)
      const sky = ctx.createLinearGradient(0, 0, 0, 480);
      sky.addColorStop(0, "#18243c");
      sky.addColorStop(0.55, "#344158");
      sky.addColorStop(1, "#4c4654");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, z.width, 480);

      // Distant Hanoi rooftops & pagoda silhouette across the lake
      ctx.fillStyle = "#1d2636";
      for (let rx = 0; rx < z.width; rx += 180) {
        ctx.fillRect(rx + 20, 290, 95, 70);
        ctx.fillRect(rx + 120, 310, 70, 50);
      }
      // Small Turtle-Tower style pagoda silhouette on lake islet
      ctx.fillStyle = "#151c28";
      ctx.fillRect(910, 245, 70, 90);
      ctx.fillRect(922, 215, 46, 32);
      ctx.fillRect(934, 192, 22, 24);

      // Reflective lake water
      const lake = ctx.createLinearGradient(0, 350, 0, 515);
      lake.addColorStop(0, "#1e2c42");
      lake.addColorStop(1, "#121c2c");
      ctx.fillStyle = lake;
      ctx.fillRect(0, 350, z.width, 165);
      for (let lx = 80; lx < z.width; lx += 140) {
        const wave = Math.sin(now * 0.002 + lx) * 8;
        ctx.fillStyle = "rgba(240, 200, 120, 0.22)";
        ctx.fillRect(lx + wave, 395, 44, 3);
        ctx.fillRect(lx - wave, 430, 30, 2);
      }

      // Wrought-iron lakeside railing
      ctx.fillStyle = "#1a1e26";
      ctx.fillRect(0, 492, z.width, 8);
      for (let rx = 0; rx < z.width; rx += 32) {
        ctx.fillRect(rx, 462, 5, 50);
      }
      ctx.fillRect(0, 460, z.width, 5);

      // Stone-paved park walkway
      ctx.fillStyle = "#3c4048";
      ctx.fillRect(0, 512, z.width, 208);
      ctx.fillStyle = "#2c3038";
      ctx.fillRect(0, 512, z.width, 6);
      for (let sx = 0; sx < z.width; sx += 64) {
        ctx.fillRect(sx, 512, 2, 208);
      }

      // Spreading banyan canopies & park lamps
      for (const tx of [220, 680, 1140, 1620]) {
        ctx.fillStyle = "#241c18";
        ctx.fillRect(tx - 16, 180, 32, 336);
        ctx.fillStyle = "#182b22";
        ctx.beginPath();
        ctx.arc(tx, 150, 115, 0, Math.PI * 2);
        ctx.arc(tx - 75, 185, 80, 0, Math.PI * 2);
        ctx.arc(tx + 75, 185, 80, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stone Bench (x=320)
      ctx.fillStyle = "#6c727e";
      ctx.fillRect(255, 575, 130, 14);
      ctx.fillRect(272, 589, 16, 26);
      ctx.fillRect(352, 589, 16, 26);

      // Pull-up bars (x=740)
      ctx.fillStyle = "#7c8696";
      ctx.fillRect(685, 420, 8, 195);
      ctx.fillRect(785, 420, 8, 195);
      ctx.fillRect(685, 420, 108, 8);

      // Fairground Ring Toss stall (x=1180)
      ctx.fillStyle = "#4e3422";
      ctx.fillRect(1095, 455, 170, 160);
      ctx.fillStyle = "#7a2220";
      ctx.fillRect(1085, 430, 190, 32);
      this._drawSignboard(
        ctx,
        1110,
        424,
        140,
        34,
        "NÉM VÒNG",
        "#a62620",
        "#fff0b8",
      );
      for (let bx = 1115; bx <= 1245; bx += 22) {
        ctx.fillStyle = bx % 44 === 0 ? "#4ec474" : "#e5b869";
        ctx.fillRect(bx, 512, 10, 26);
      }

      // Bau Cua wooden table & stools (x=1620)
      ctx.fillStyle = "#5c3c22";
      ctx.fillRect(1545, 535, 150, 14);
      ctx.fillRect(1560, 549, 12, 66);
      ctx.fillRect(1668, 549, 12, 66);
      this._drawSignboard(
        ctx,
        1540,
        435,
        160,
        34,
        "BẦU CUA TÔM CÁ",
        "#24583c",
        "#ffefc4",
      );
    }

    _activateEdge(edge) {
      if (this.onEdgeExit)
        this.onEdgeExit(edge.target, edge.spawnX, edge.label);
      else this.moveToZone(edge.target, edge.spawnX);
    }

    hudSafeTop() {
      if (typeof document === "undefined" || !this.canvas) return 24;
      const canvas = this.canvas.getBoundingClientRect();
      const hud = document.querySelector(".top-hud")?.getBoundingClientRect();
      return hud &&
        canvas.height &&
        hud.top >= canvas.top &&
        hud.bottom < canvas.bottom
        ? Math.max(24, ((hud.bottom - canvas.top) * 720) / canvas.height + 16)
        : 24;
    }

    _drawSpotMarker(ctx, sp, isNear, now, isPinned = false) {
      const bob = this._prefersReducedMotion()
        ? 0
        : Math.sin(this.visualTime * 2) * 1.5;
      const mx = sp.x;
      const my = Zones.SIDEWALK_Y - 12 + bob;

      ctx.save();
      if (isNear || isPinned) {
        const prefix = isNear ? "[E]" : "📌 Đích ghim:";
        const npc = isNear && this.nearbyNpc();
        const text = `${npc ? '' : prefix + ' '}${sp.label}`;
        ctx.font = "bold 16px 'Noto Sans VN', system-ui, sans-serif";
        const tw = ctx.measureText(text).width + 28;
        const x = Math.max(this.cameraX + tw / 2 + 8,
          Math.min(this.cameraX + Zones.VIEW_W - tw / 2 - 8, mx));
        ctx.fillStyle =
          isPinned && !isNear
            ? "rgba(42, 32, 14, 0.94)"
            : "rgba(25, 44, 33, 0.94)";
        ctx.strokeStyle = isPinned ? "#ffd269" : "#e5b869";
        ctx.lineWidth = isPinned ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.roundRect(
          x - tw / 2,
          (isPinned && !isNear ? 238 : 284) + bob,
          tw,
          36,
          7,
        );
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isPinned ? "#fff1b8" : "#ffe9b2";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, x, (isPinned && !isNear ? 256 : 302) + bob);

        if (isPinned) {
          ctx.fillStyle = "#ffd269";
          ctx.beginPath();
          ctx.arc(mx, my - 10, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = "rgba(229, 184, 105, 0.84)";
        ctx.beginPath();
        ctx.arc(mx, my - 10, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(18, 20, 26, 0.95)";
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawExitBadge(ctx, edgeX, label, alignRight, isPinnedDir = false) {
      ctx.save();
      const zone = Zones.getZone(this.zoneId);
      const distance = alignRight ? zone.width - this.playerX : this.playerX;
      const target = this.nearbyNpc() || this.nearbySpot;
      const near = distance <= EDGE_INTERACT_RANGE &&
        (!target || distance <= Math.abs(this.playerX - target.x));
      const exit = alignRight ? zone.rightExit : zone.leftExit;
      const plan = near ? Zones.computeTravelCost(zone.id, exit.target, "walk") : null;
      const displayLabel = (near ? "[E] " : "") + (isPinnedDir ? `📌 ${label}` : label) +
        (plan ? ` · ${Zones.formatTravelDuration(plan.hours)} · ${plan.staminaDelta} thể lực` : "");
      ctx.font = "bold 14.5px 'Noto Sans VN', system-ui, sans-serif";
      const w = ctx.measureText(displayLabel).width + 26;
      const bx = alignRight ? edgeX - w : edgeX;
      const by = 524;
      this.exitBadges[alignRight ? "right" : "left"] = { x: bx, y: by, w, h: 32 };
      ctx.fillStyle = isPinnedDir
        ? "rgba(46, 34, 14, 0.95)"
        : "rgba(25, 44, 33, 0.92)";
      ctx.strokeStyle = isPinnedDir ? "#ffd269" : "rgba(229, 184, 105, 0.65)";
      ctx.lineWidth = isPinnedDir ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, 32, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isPinnedDir ? "#fff1b8" : "#f4e2c6";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(displayLabel, bx + w / 2, by + 16);
      ctx.restore();
    }

    _getNpcSprite(npc) {
      if (!this.npcFrames.length) return null;
      const base = this.npcFrames[npc.spriteIdx] || this.npcFrames[0];
      if (!npc.tint || !Loader || !Loader.tintOutfitCanvas) return base;
      if (!this.npcTintCache[npc.id]) {
        this.npcTintCache[npc.id] = Loader.tintOutfitCanvas(base, npc.tint, {
          yMin: 0.2,
          yMax: 0.62,
        });
      }
      return this.npcTintCache[npc.id];
    }

    _prefersReducedMotion() {
      return (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    }

    _getDayPhase(hour) {
      if (typeof global.NobodyGetDayPhase === "function") {
        return global.NobodyGetDayPhase(hour);
      }
      const h = Number.isFinite(hour) ? Math.floor(hour) : 6;
      if (h < 11)
        return { id: "morning", label: "Sáng", icon: "🌅", isLateNight: false };
      if (h < 14)
        return { id: "noon", label: "Trưa", icon: "☀️", isLateNight: false };
      if (h < 18)
        return {
          id: "afternoon",
          label: "Chiều",
          icon: "🌇",
          isLateNight: false,
        };
      if (h >= 22)
        return {
          id: "evening",
          label: "Đêm khuya",
          icon: "🌃",
          isLateNight: true,
        };
      return { id: "evening", label: "Tối", icon: "🌙", isLateNight: false };
    }

    _getTargetLightWeights(hour) {
      const p = this._getDayPhase(hour);
      return {
        m: p.id === "morning" ? 1 : 0,
        n: p.id === "noon" ? 1 : 0,
        a: p.id === "afternoon" ? 1 : 0,
        e: p.id === "evening" ? 1 : 0,
        late: p.isLateNight ? 1 : 0,
        sunX:
          p.id === "morning"
            ? -0.85
            : p.id === "noon"
              ? -0.05
              : p.id === "afternoon"
                ? 0.88
                : 0,
        shadowScale:
          p.id === "morning"
            ? 1.65
            : p.id === "noon"
              ? 0.44
              : p.id === "afternoon"
                ? 1.55
                : 0.72,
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
        ctx.fillStyle =
          (l.a || 0) > 0.4
            ? `rgba(42, 18, 12, ${alpha})`
            : `rgba(10, 18, 34, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(
          x + dx * 0.55,
          footY + 3,
          rx * 0.92,
          ry,
          sunX * 0.08,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(
          x + dx,
          footY + 5,
          rx * 0.65,
          ry * 0.72,
          sunX * 0.1,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();
    }

    _drawZonePhaseBackdropProps(ctx, z, light) {
      global.HanoiPaintedWorld.backdrop(this, ctx, z, light);
    }

    _drawWarmPool(ctx, x, y, radius, alpha, prefix = "rgba(255, 206, 122,") {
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

    _drawPhaseAtmosphere(ctx, z, camX, light) {
      global.HanoiPaintedWorld.atmosphere(this, ctx, z, camX, light);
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
      const sheen = ctx.createLinearGradient(
        0,
        Zones.SIDEWALK_Y,
        0,
        Zones.WORLD_H,
      );
      sheen.addColorStop(0, "rgba(130, 165, 210, 0)");
      sheen.addColorStop(
        1,
        `rgba(145, 185, 232, ${(0.18 + (light.e || 0) * 0.1).toFixed(3)})`,
      );
      ctx.fillStyle = sheen;
      ctx.fillRect(
        0,
        Zones.SIDEWALK_Y,
        Zones.VIEW_W,
        Zones.WORLD_H - Zones.SIDEWALK_Y,
      );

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
      global.HanoiPaintedWorld.npc(this, ctx, npc, now, light);
    }

    _drawAmbientLocal(ctx, loc, now, light) {
      global.HanoiPaintedWorld.ambient(this, ctx, loc, now, light);
    }

    _drawAmbientBubble(ctx, bubble) {
      const st = this.ambientState[bubble.id];
      const bx = Math.round(st ? st.x : bubble.x);
      const text = bubble.text || "";
      ctx.save();
      ctx.font = "600 13.5px 'Noto Sans VN', system-ui, sans-serif";
      const maxW = 280;
      const tw = Math.min(maxW + 22, ctx.measureText(text).width + 24);
      const clampedX = Math.max(tw / 2 + 12, Math.min(1280 - tw / 2 - 12, bx));
      const by = Zones.SIDEWALK_Y - 196;

      ctx.fillStyle = "rgba(18, 22, 30, 0.94)";
      ctx.strokeStyle = "rgba(229, 184, 105, 0.72)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(clampedX - tw / 2, by, tw, 30, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f2eadb";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, clampedX, by + 15, maxW);
      ctx.restore();
    }

    _getOutfitFrames(outfitId, tint) {
      if (!tint || outfitId === "workwear" || !this.walkFrames.length) {
        return this.walkFrames;
      }
      if (!this.outfitWalkCache[outfitId]) {
        this.outfitWalkCache[outfitId] = this.walkFrames.map((f) =>
          Loader.tintOutfitCanvas(f, tint),
        );
      }
      return this.outfitWalkCache[outfitId];
    }

    _drawStreetSpeech(ctx) {
      const bubble = this.streetSpeech;
      if (
        !bubble ||
        bubble.until < this.visualTime ||
        (this.timeCue && this.timeCue.until > this.visualTime)
      )
        return;
      const x = Math.max(168, Math.min(1112, bubble.x));
      const y = Math.min(140, this.hudSafeTop() + 12);
      ctx.save();
      ctx.font = "15px 'Noto Serif VN', Georgia, serif";
      const words = bubble.text.split(" "),
        lines = [];
      let line = "";
      for (const word of words) {
        const next = line ? line + " " + word : word;
        if (ctx.measureText(next).width > 292 && line) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      if (line) lines.push(line);
      if (lines.length > 3) {
        lines.length = 3;
        lines[2] += "…";
      }
      const height = lines.length * 21 + 22;
      ctx.fillStyle = "#e5d2a7f5";
      ctx.strokeStyle = "#9b8556";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x - 160, y, 320, height, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#443b27";
      ctx.textAlign = "center";
      lines.forEach((text, i) => ctx.fillText(text, x, y + 24 + i * 21));
      ctx.restore();
    }

    _drawPlayer(ctx, now, light) {
      global.HanoiPaintedWorld.player(this, ctx, now, light);
    }
  }

  global.HanoiWorld = HanoiWorld;
})(typeof window !== "undefined" ? window : globalThis);
