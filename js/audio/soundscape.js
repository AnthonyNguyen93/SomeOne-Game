(function (global) {
  'use strict';

  const MUTE_KEY = 'nobody_hanoi_muted_v1';
  const PENTATONIC_MELANCHOLY = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33]; // D4, F4, G4, A4, C5, D5
  const PENTATONIC_BRIGHT = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33]; // D4, E4, G4, A4, B4, D5

  class HanoiSoundscape {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.ambientGain = null;
      this.sfxGain = null;
      this.ambientNode = null;
      this.ambientFilter = null;
      this.muted = this._readSavedMute();
      this.started = false;
      this.zoneId = 'street';
      this.hour = 6;
      this.mood = 65;
      this._musicTimer = null;
      this._ambientTimer = null;
      this._stepIdx = 0;
    }

    _readSavedMute() {
      try {
        return global.localStorage?.getItem(MUTE_KEY) === '1';
      } catch {
        return false;
      }
    }

    _saveMute() {
      try {
        global.localStorage?.setItem(MUTE_KEY, this.muted ? '1' : '0');
      } catch {
        // ignore storage errors
      }
    }

    unlock() {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.ambientGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.masterGain.gain.value = this.muted ? 0 : 0.72;
        this.musicGain.gain.value = 0.22;
        this.ambientGain.gain.value = 0.14;
        this.sfxGain.gain.value = 0.42;

        this.musicGain.connect(this.masterGain);
        this.ambientGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.started = true;
        this._startAmbientBed();
        this._startMusicLoop();
      } catch {
        // AudioContext unavailable
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      this._saveMute();
      if (!this.started && !this.muted) {
        this.unlock();
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
      }
      return this.muted;
    }

    setContext({ zoneId, hour, mood }) {
      if (zoneId) this.zoneId = zoneId;
      if (typeof hour === 'number') this.hour = hour;
      if (typeof mood === 'number') this.mood = mood;
      if (this.ambientFilter && this.ctx) {
        const cutoff = this.zoneId === 'park' ? 520 : (this.zoneId === 'night_alley' ? 380 : 760);
        this.ambientFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.4);
      }
    }

    _startAmbientBed() {
      if (!this.ctx) return;
      const bufSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = data[i];
        data[i] *= 2.4;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 650;

      src.connect(filter);
      filter.connect(this.ambientGain);
      src.start();
      this.ambientNode = src;
      this.ambientFilter = filter;

      // Occasional Hanoi street / park ambient micro-cues
      this._ambientTimer = setInterval(() => {
        if (!this.started || this.muted || !this.ctx || this.ctx.state !== 'running') return;
        if (this.zoneId === 'park' && Math.random() < 0.45) {
          this._playTone(1320 + Math.random() * 380, 0.08, 'sine', 0.04, this.ambientGain, 1680);
        } else if ((this.zoneId === 'street' || this.zoneId === 'parking_office') && Math.random() < 0.3) {
          // Distant soft motorbike beep
          this._playTone(540, 0.09, 'triangle', 0.045, this.ambientGain);
        } else if (this.zoneId === 'construction' && Math.random() < 0.35) {
          this._playTone(145, 0.14, 'square', 0.03, this.ambientGain, 90);
        }
      }, 3600);
    }

    _startMusicLoop() {
      const pattern = [0, 2, 3, 2, 4, 3, 1, 0];
      this._musicTimer = setInterval(() => {
        if (!this.started || this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const scale = this.mood >= 72 ? PENTATONIC_BRIGHT : PENTATONIC_MELANCHOLY;
        const noteIdx = pattern[this._stepIdx % pattern.length];
        this._stepIdx++;

        let freq = scale[noteIdx];
        if (this.zoneId === 'night_alley') freq *= 0.75; // deeper warm evening register
        const wave = this.zoneId === 'night_alley' ? 'sine' : 'triangle';

        this._playTone(freq, 1.35, wave, 0.11, this.musicGain);
        if (this._stepIdx % 4 === 1) {
          this._playTone(freq * 0.5, 1.9, 'sine', 0.09, this.musicGain);
        }
      }, 1050);
    }

    _playTone(freq, duration, type, volume, dest, endFreq = null) {
      if (!this.ctx || !dest) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    playSfx(type) {
      this.unlock();
      if (!this.started || this.muted || !this.ctx) return;

      if (type === 'step') {
        this._playTone(115 + Math.random() * 25, 0.055, 'triangle', 0.08, this.sfxGain, 65);
      } else if (type === 'click') {
        this._playTone(520, 0.06, 'sine', 0.14, this.sfxGain, 380);
      } else if (type === 'coin') {
        this._playTone(880, 0.12, 'sine', 0.22, this.sfxGain);
        setTimeout(() => this._playTone(1174.66, 0.22, 'sine', 0.22, this.sfxGain), 75);
      } else if (type === 'error' || type === 'hurt') {
        this._playTone(210, 0.18, 'sawtooth', 0.18, this.sfxGain, 120);
        setTimeout(() => this._playTone(150, 0.25, 'sawtooth', 0.16, this.sfxGain, 95), 90);
      } else if (type === 'dice') {
        for (let i = 0; i < 4; i++) {
          setTimeout(() => this._playTone(300 + Math.random() * 240, 0.05, 'triangle', 0.18, this.sfxGain, 160), i * 65);
        }
      } else if (type === 'wash') {
        this._playTone(420, 0.28, 'sine', 0.14, this.sfxGain, 760);
      } else if (type === 'transition') {
        this._playTone(260, 0.26, 'sine', 0.12, this.sfxGain, 170);
      }
    }
  }

  global.HanoiSoundscape = HanoiSoundscape;
})(typeof window !== 'undefined' ? window : globalThis);
