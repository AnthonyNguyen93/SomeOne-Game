(function (global) {
  'use strict';

  const MUTE_KEY = 'nobody_hanoi_muted_v1';

  // Gentle nostalgic A-minor ballad progression inspired by old Hanoi evenings (Am - Dm7 - G7 - C - F - Dm - E7 - Am)
  // Frequencies in Hz
  const N = {
    A2: 110.0, B2: 123.47, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, Gs3: 207.65,
    A3: 220.0, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, Gs4: 415.3,
    A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99
  };

  // 32-step lyrical Hanoi slow ballad (each step = 480ms -> ~15.3s gentle loop)
  const HANOI_MELODY = [
    // Phrase 1 (Am): "Hà Nội mùa thu, cây cơm nguội vàng..." style nostalgic contour
    N.E4, N.A4, N.C5, null,   N.B4, N.A4, N.G4, null,
    // Phrase 2 (Dm -> G):
    N.F4, N.A4, N.D5, N.C5,   N.B4, N.G4, N.E4, null,
    // Phrase 3 (F -> Dm -> E7):
    N.A4, N.C5, N.E5, null,   N.D5, N.C5, N.B4, N.Gs4,
    // Phrase 4 (Am cadence):
    N.A4, N.E4, N.C4, N.E4,   N.A4, null, null, null
  ];

  // Warm soft plucked bass/arpeggio root every 2 steps
  const HANOI_CHORD_BASS = [
    [N.A2, N.E3, N.A3], [N.D3, N.A3, N.D4],
    [N.G3, N.D4, N.B3], [N.C3, N.G3, N.E4],
    [N.F3, N.C4, N.A3], [N.D3, N.A3, N.F4],
    [N.E3, N.B3, N.Gs4], [N.A2, N.E3, N.C4]
  ];

  class HanoiSoundscape {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.musicFilter = null;
      this.ambientGain = null;
      this.sfxGain = null;
      this.ambientNode = null;
      this.ambientFilter = null;
      this.muted = this._readSavedMute();
      this.started = false;
      this.zoneId = 'alley';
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
        this.musicFilter = this.ctx.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.frequency.value = 1450;

        this.ambientGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.masterGain.gain.value = this.muted ? 0 : 0.85;
        this.musicGain.gain.value = 0.16; // soft Hanoi background ballad
        this.ambientGain.gain.value = 0.10;
        this.sfxGain.gain.value = 0.72; // crisp tactile UI clicks & feedback

        this.musicGain.connect(this.musicFilter);
        this.musicFilter.connect(this.masterGain);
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
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
      }
      return this.muted;
    }

    setContext({ zoneId, hour, mood }) {
      if (zoneId) this.zoneId = zoneId;
      if (typeof hour === 'number') this.hour = hour;
      if (typeof mood === 'number') this.mood = mood;
      if (this.ambientFilter && this.ctx) {
        const cutoff = this.zoneId === 'park' ? 500 : (this.zoneId === 'night_alley' ? 360 : 720);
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
        data[i] *= 2.2;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;

      src.connect(filter);
      filter.connect(this.ambientGain);
      src.start();
      this.ambientNode = src;
      this.ambientFilter = filter;

      this._ambientTimer = setInterval(() => {
        if (!this.started || this.muted || !this.ctx || this.ctx.state !== 'running') return;
        if (this.zoneId === 'park' && Math.random() < 0.42) {
          this._playTone(1340 + Math.random() * 340, 0.08, 'sine', 0.035, this.ambientGain, 1680);
        } else if ((this.zoneId === 'street' || this.zoneId === 'parking_office') && Math.random() < 0.25) {
          this._playTone(540, 0.08, 'triangle', 0.04, this.ambientGain);
        } else if (this.zoneId === 'construction' && Math.random() < 0.3) {
          this._playTone(145, 0.12, 'square', 0.025, this.ambientGain, 90);
        }
      }, 4200);
    }

    _startMusicLoop() {
      this._musicTimer = setInterval(() => {
        if (!this.started || this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const step = this._stepIdx % HANOI_MELODY.length;
        const note = HANOI_MELODY[step];
        const barIdx = Math.floor(step / 4) % HANOI_CHORD_BASS.length;
        const beatInBar = step % 4;
        const chord = HANOI_CHORD_BASS[barIdx];

        // Gentle acoustic guitar / electric piano arpeggio chord voice
        if (beatInBar < chord.length) {
          const chordFreq = chord[beatInBar];
          this._playTone(chordFreq, 1.35, 'triangle', 0.065, this.musicGain);
        }
        // Soft melody flute/piano lead
        if (note) {
          const shift = this.zoneId === 'night_alley' ? 0.94387 : 1.0; // slightly deeper warm evening key at night alley
          this._playTone(note * shift, 0.92, 'sine', 0.095, this.musicGain);
          this._playTone(note * shift * 2, 0.45, 'sine', 0.018, this.musicGain);
        }
        this._stepIdx++;
      }, 480);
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
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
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
        this._playTone(125 + Math.random() * 22, 0.055, 'triangle', 0.10, this.sfxGain, 68);
      } else if (type === 'click') {
        // Crisp, unmistakable two-layer tactile UI button click
        this._playTone(680, 0.045, 'triangle', 0.24, this.sfxGain, 420);
        this._playTone(1180, 0.032, 'sine', 0.14, this.sfxGain, 860);
      } else if (type === 'warn' || type === 'popup') {
        this._playTone(440, 0.12, 'triangle', 0.22, this.sfxGain, 330);
        setTimeout(() => this._playTone(330, 0.16, 'triangle', 0.18, this.sfxGain), 95);
      } else if (type === 'coin') {
        this._playTone(880, 0.12, 'sine', 0.25, this.sfxGain);
        setTimeout(() => this._playTone(1174.66, 0.22, 'sine', 0.24, this.sfxGain), 75);
      } else if (type === 'error' || type === 'hurt') {
        this._playTone(210, 0.18, 'sawtooth', 0.20, this.sfxGain, 120);
        setTimeout(() => this._playTone(150, 0.25, 'sawtooth', 0.18, this.sfxGain, 95), 90);
      } else if (type === 'dice') {
        for (let i = 0; i < 4; i++) {
          setTimeout(() => this._playTone(300 + Math.random() * 240, 0.05, 'triangle', 0.20, this.sfxGain, 160), i * 65);
        }
      } else if (type === 'wash') {
        this._playTone(420, 0.28, 'sine', 0.18, this.sfxGain, 760);
      } else if (type === 'transition') {
        this._playTone(260, 0.24, 'sine', 0.15, this.sfxGain, 185);
      }
    }
  }

  global.HanoiSoundscape = HanoiSoundscape;
})(typeof window !== 'undefined' ? window : globalThis);
