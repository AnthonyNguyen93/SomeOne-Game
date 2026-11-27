(function (global) {
  'use strict';

  const Zones = global.HanoiZones;
  const Loader = global.HanoiSpriteLoader;

  const WALK_SPEED = 270; // px/sec on 1280-wide canvas
  const WALK_CYCLE = [1, 2, 3, 2];

  class HanoiWorld {
    constructor(opts = {}) {
      this.canvas = opts.canvas || null;
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.onZoneChange = opts.onZoneChange || null;
      this.onInteractSpot = opts.onInteractSpot || null;
      this.getHour = opts.getHour || (() => 8);

      this.zoneId = 'street';
      this.playerX = 520;
      this.facing = 1; // 1 = right, -1 = left
      this.targetX = null;
      this.pendingSpot = null;
      this.walkAnim = 0;
      this.isMoving = false;
      this.nearbySpot = null;
      this.paused = false;

      this.keys = { left: false, right: false };
      this.zoneImages = {};
      this.walkFrames = [];
      this.portraits = [];

      this._rafId = null;
      this._lastTime = 0;
      this.dust = Array.from({ length: 22 }, () => ({
        x: Math.random() * Zones.WORLD_W,
        y: 80 + Math.random() * 540,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 10,
        r: 1 + Math.random() * 1.8,
        a: 0.2 + Math.random() * 0.45
      }));
    }

    loadAssets(onPortraitsReady) {
      if (typeof Image === 'undefined') return;

      for (const [id, z] of Object.entries(Zones.ZONES)) {
        const img = new Image();
        img.src = z.img;
        this.zoneImages[id] = img;
      }

      const walkImg = new Image();
      walkImg.onload = () => {
        this.walkFrames = Loader.extractFramesFromImage(walkImg, 4);
      };
      walkImg.src = 'assets/minh_walk.jpg';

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
          if (tag === 'BUTTON' || tag === 'INPUT') return;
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
        this.canvas.addEventListener('click', (e) => {
          if (this.paused) return;
          const rect = this.canvas.getBoundingClientRect();
          const wx = ((e.clientX - rect.left) / rect.width) * Zones.WORLD_W;
          const wy = ((e.clientY - rect.top) / rect.height) * Zones.WORLD_H;

          // Check if user clicked an exit arrow on edges
          const z = Zones.getZone(this.zoneId);
          if (z.leftExit && wx < 115 && wy > 360) {
            this.walkTo(16, null);
            return;
          }
          if (z.rightExit && wx > Zones.WORLD_W - 115 && wy > 360) {
            this.walkTo(Zones.WORLD_W - 16, null);
            return;
          }

          // Check if user clicked near a spot marker/building
          const clickedSpot = Zones.findNearbySpot(this.zoneId, wx);
          if (clickedSpot) {
            if (Math.abs(this.playerX - clickedSpot.x) <= 32) {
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

    walkTo(x, spot = null) {
      this.targetX = Math.max(12, Math.min(Zones.WORLD_W - 12, x));
      this.pendingSpot = spot;
    }

    moveToZone(zoneId, spawnX) {
      const nextZone = Zones.getZone(zoneId);
      this.zoneId = nextZone.id;
      this.playerX = Math.max(70, Math.min(Zones.WORLD_W - 70, spawnX));
      this.targetX = null;
      this.pendingSpot = null;
      this.nearbySpot = Zones.findNearbySpot(this.zoneId, this.playerX);
      if (typeof this.onZoneChange === 'function') {
        this.onZoneChange(nextZone);
      }
    }

    step(dt) {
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
          if (this.pendingSpot && typeof this.onInteractSpot === 'function') {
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

      if (this.isMoving) {
        this.walkAnim += dt * 7.2;
      } else {
        this.walkAnim = 0;
      }

      const z = Zones.getZone(this.zoneId);
      const minBound = z.leftExit ? 0 : 46;
      const maxBound = z.rightExit ? Zones.WORLD_W : Zones.WORLD_W - 46;
      this.playerX = Math.max(minBound, Math.min(maxBound, this.playerX));

      if (this.playerX <= 34 && z.leftExit) {
        this.moveToZone(z.leftExit.target, z.leftExit.spawnX);
      } else if (this.playerX >= Zones.WORLD_W - 34 && z.rightExit) {
        this.moveToZone(z.rightExit.target, z.rightExit.spawnX);
      }

      this.nearbySpot = Zones.findNearbySpot(this.zoneId, this.playerX);

      for (const d of this.dust) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y < 30) {
          d.y = 660;
          d.x = Math.random() * Zones.WORLD_W;
        }
        if (d.x < 0) d.x = Zones.WORLD_W;
        if (d.x > Zones.WORLD_W) d.x = 0;
      }
    }

    render(now = 0) {
      const ctx = this.ctx;
      if (!ctx) return;

      ctx.clearRect(0, 0, Zones.WORLD_W, Zones.WORLD_H);
      const z = Zones.getZone(this.zoneId);
      const bg = this.zoneImages[this.zoneId];

      if (bg && bg.complete && bg.naturalWidth > 0) {
        ctx.drawImage(bg, 0, 0, Zones.WORLD_W, Zones.WORLD_H);
      } else {
        ctx.fillStyle = '#191b22';
        ctx.fillRect(0, 0, Zones.WORLD_W, Zones.WORLD_H);
      }

      // Time-of-day Hanoi atmospheric color grading
      const hour = this.getHour();
      if (hour < 9) {
        ctx.fillStyle = 'rgba(110, 155, 210, 0.10)';
        ctx.fillRect(0, 0, Zones.WORLD_W, Zones.WORLD_H);
      } else if (hour >= 17 && hour < 20) {
        ctx.fillStyle = 'rgba(210, 115, 45, 0.10)';
        ctx.fillRect(0, 0, Zones.WORLD_W, Zones.WORLD_H);
      } else if (hour >= 20) {
        ctx.fillStyle = 'rgba(10, 16, 36, 0.34)';
        ctx.fillRect(0, 0, Zones.WORLD_W, Zones.WORLD_H);
      }

      // Subtle atmospheric dust motes
      for (const d of this.dust) {
        ctx.fillStyle = `rgba(245, 224, 180, ${d.a})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Spot curb markers
      for (const sp of z.spots) {
        const isNear = this.nearbySpot && this.nearbySpot.id === sp.id;
        this._drawSpotMarker(ctx, sp, isNear, now);
      }

      // Edge exit signs
      if (z.leftExit) this._drawExitBadge(ctx, 20, z.leftExit.label, false);
      if (z.rightExit) this._drawExitBadge(ctx, Zones.WORLD_W - 20, z.rightExit.label, true);

      // Draw protagonist Minh on the sidewalk
      this._drawPlayer(ctx, now);
    }

    _drawSpotMarker(ctx, sp, isNear, now) {
      const bob = Math.sin(now * 0.005) * 3;
      const mx = sp.x;
      const my = Zones.SIDEWALK_Y - 12 + bob;

      ctx.save();
      if (isNear) {
        // Highlight interaction pill
        const text = `[E] ${sp.label}`;
        ctx.font = 'bold 14px system-ui, sans-serif';
        const tw = ctx.measureText(text).width + 24;
        ctx.fillStyle = 'rgba(16, 18, 25, 0.92)';
        ctx.strokeStyle = '#e5b869';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(mx - tw / 2, 412 + bob, tw, 30, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffe5a8';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, mx, 427 + bob);
      } else {
        // Subtle curb pin
        ctx.fillStyle = 'rgba(229, 184, 105, 0.72)';
        ctx.beginPath();
        ctx.arc(mx, my - 10, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(18, 20, 26, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawExitBadge(ctx, edgeX, label, alignRight) {
      ctx.save();
      ctx.font = 'bold 13px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 22;
      const bx = alignRight ? edgeX - w : edgeX;
      const by = 528;
      ctx.fillStyle = 'rgba(16, 18, 25, 0.84)';
      ctx.strokeStyle = 'rgba(229, 184, 105, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, w, 28, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f2dec0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + w / 2, by + 14);
      ctx.restore();
    }

    _drawPlayer(ctx, now) {
      const footY = Zones.SIDEWALK_Y + 26;
      const px = Math.round(this.playerX);

      // Contact shadow
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(px, footY, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const frameIdx = this.isMoving
        ? WALK_CYCLE[Math.floor(this.walkAnim) % WALK_CYCLE.length]
        : 0;
      const spr = this.walkFrames[frameIdx] || this.walkFrames[0];

      if (spr) {
        const targetH = 178;
        const scale = targetH / spr.height;
        const drawW = Math.round(spr.width * scale);
        const bobY = this.isMoving ? Math.abs(Math.sin(this.walkAnim * Math.PI * 0.5)) * -3 : Math.sin(now * 0.003) * 1;

        ctx.save();
        ctx.translate(px, footY + bobY);
        ctx.scale(this.facing, 1);
        ctx.drawImage(spr, -drawW / 2, -targetH, drawW, targetH);
        ctx.restore();
      } else {
        // Fallback silhouette while image loads
        ctx.fillStyle = '#4e5850';
        ctx.fillRect(px - 18, footY - 140, 36, 140);
      }
    }
  }

  global.HanoiWorld = HanoiWorld;
})(typeof window !== 'undefined' ? window : globalThis);
