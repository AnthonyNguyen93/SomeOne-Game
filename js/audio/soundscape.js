(function (global) {
  "use strict";
  const MUTE_KEY = "nobody_hanoi_muted_v1",
    MIX_KEY = "nobody_hanoi_mix_v2";
  const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
  const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const PROFILES = [
    {
      name: "morning",
      roots: [50, 55, 57, 53],
      notes: [0, 7, 9, 12, 7, 4, 2, 7],
      beat: 0.39,
      density: 3,
    },
    {
      name: "noon",
      roots: [48, 55, 53, 57],
      notes: [7, 4, 2, 9, 7, 0, 4, 2],
      beat: 0.32,
      density: 5,
    },
    {
      name: "afternoon",
      roots: [48, 53, 55, 57],
      notes: [0, 4, 7, 12, 9, 7, 4, 2],
      beat: 0.37,
      density: 3,
    },
    {
      name: "evening",
      roots: [45, 50, 53, 52],
      notes: [0, 7, 10, 12, 7, 3, 2, 0],
      beat: 0.49,
      density: 5,
    },
  ];
  const phase = (h) => (h < 11 ? 0 : h < 14 ? 1 : h < 18 ? 2 : 3);
  const OPENING_SCORE = "assets/audio/ve-pho.mp3";
  const STREET_SCORE = "assets/audio/bong-cay-ben-ho.mp3";
  const BIRD_CALLS = [
    "assets/audio/birds-sparrows.mp3",
    "assets/audio/birds-doves.mp3",
  ];
  const VOICES = global.HanoiStreetVoices || [];
  const RAIN_SCENES = new Set([
    "rain_shift",
    "debt_collector",
    "debt_call",
    "debt_overdue",
  ]);

  class HanoiSoundscape {
    constructor() {
      this.ctx = null;
      this.started = false;
      this.muted = false;
      this.zoneId = "alley";
      this.hour = 6;
      this.mood = 65;
      this.weather = "clear";
      this.activity = "street";
      this.jobId = null;
      this.levels = { music: 42, ambience: 70, voices: 65, sfx: 55 };
      this.subtitles = true;
      this._voiceBags = new Map();
      this._activeSpeech = null;
      this._clipLoads = new Map();
      this._pluckCache = new Map();
      this._stepCount = 0;
      this._beat = 0;
      this._nextBeat = 0;
      this._nextAmbient = 0;
      this._nextVoice = 0;
      this._nextBird = 0;
      this._nextStreetMusic = 0;
      this._ambienceClips = new Map();
      try {
        this.muted = global.localStorage?.getItem(MUTE_KEY) === "1";
        const mix = JSON.parse(global.localStorage?.getItem(MIX_KEY) || "null");
        this.subtitles = mix?.subtitles !== false;
        if (mix)
          for (const k of Object.keys(this.levels))
            if (Number.isFinite(mix[k])) this.levels[k] = clamp(mix[k]);
      } catch {}
    }
    _connect(ctx) {
      this.ctx = ctx;
      this.masterGain = ctx.createGain();
      this.musicGain = ctx.createGain();
      this.scoreGain = ctx.createGain();
      this.streetMusicGain = ctx.createGain();
      this.streetDucker = ctx.createGain();
      this.ambientGain = ctx.createGain();
      this.sfxGain = ctx.createGain();
      this.voiceGain = ctx.createGain();
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = "lowpass";
      this.musicFilter.frequency.value = 3700;
      this.musicGain.connect(this.musicFilter);
      this.streetMusicGain.connect(this.streetDucker);
      this.streetDucker.connect(this.musicFilter);
      this.musicFilter.connect(this.masterGain);
      this.scoreGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 5;
      limiter.attack.value = 0.006;
      limiter.release.value = 0.18;
      this.masterGain.connect(limiter);
      limiter.connect(ctx.destination);
      const impulse = ctx.createBuffer(
        2,
        Math.floor(ctx.sampleRate * 1.6),
        ctx.sampleRate,
      );
      for (let ch = 0; ch < 2; ch++) {
        const d = impulse.getChannelData(ch);
        for (let i = 0; i < d.length; i++)
          d[i] =
            (Math.random() * 2 - 1) *
            Math.exp(-i / (ctx.sampleRate * 0.29)) *
            0.18;
      }
      const reverb = ctx.createConvolver();
      reverb.buffer = impulse;
      const wet = ctx.createGain();
      wet.gain.value = 0.13;
      this.musicFilter.connect(reverb);
      reverb.connect(wet);
      wet.connect(this.masterGain);
      this._noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const noise = this._noise.getChannelData(0);
      for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
      this.masterGain.gain.value =
        this.muted || global.NobodyMobileOrientation?.blocked ? 0 : 0.72;
      this.started = true;
      this._mix(true);
    }
    unlock() {
      if (this.started) {
        if (this.ctx?.state === "suspended") this.ctx.resume().catch(() => {});
        return;
      }
      const Context = global.AudioContext || global.webkitAudioContext;
      if (!Context) return;
      try {
        this._connect(new Context());
        this._startBeds();
        this._loadAmbience();
        this._loadClip(STREET_SCORE).then((clip) => {
          this._streetScore = clip;
        });
        this._nextStreetMusic = this.ctx.currentTime + 4;
        this._nextBeat = this.ctx.currentTime + 0.12;
        this._nextAmbient = this.ctx.currentTime + 0.8;
        this._resetStreetCues();
        this._timer = setInterval(() => this._schedule(), 80);
        if (typeof document !== "undefined")
          document.addEventListener("visibilitychange", () => {
            if (!this.ctx) return;
            if (document.hidden) this._stopSpeech();
            this.masterGain.gain.setTargetAtTime(
              document.hidden ||
                this.muted ||
                global.NobodyMobileOrientation?.blocked
                ? 0
                : 0.72,
              this.ctx.currentTime,
              0.12,
            );
            if (!document.hidden) {
              this._nextBeat = this.ctx.currentTime + 0.1;
              this._nextAmbient = this.ctx.currentTime + 0.5;
              this._resetStreetCues();
            }
          });
      } catch (error) {
        console.warn("Không khởi tạo được âm thanh", error);
      }
    }
    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) this._stopSpeech();
      try {
        global.localStorage?.setItem(MUTE_KEY, this.muted ? "1" : "0");
      } catch {}
      if (!this.started && !this.muted) this.unlock();
      if (this.ctx)
        this.masterGain.gain.setTargetAtTime(
          this.muted || global.NobodyMobileOrientation?.blocked ? 0 : 0.72,
          this.ctx.currentTime,
          0.05,
        );
      return this.muted;
    }
    setLevels(values) {
      for (const k of Object.keys(this.levels))
        if (Number.isFinite(values[k])) this.levels[k] = clamp(values[k]);
      try {
        global.localStorage?.setItem(
          MIX_KEY,
          JSON.stringify({ ...this.levels, subtitles: this.subtitles }),
        );
      } catch {}
      if (this.levels.voices === 0) this._stopSpeech();
      this._mix();
    }
    setSubtitles(enabled) {
      this.subtitles = Boolean(enabled);
      this.setLevels({});
      if (!this.subtitles) this.onSpeech?.(null);
    }
    setActivity(kind, jobId = null) {
      const changed = this.activity !== kind || this.jobId !== jobId;
      if (changed && kind !== "street") this._stopSpeech();
      this.activity = kind;
      this.jobId = jobId;
      if (changed && this.ctx) {
        if (kind === "street") this._resetStreetCues();
        if (kind === "film") {
          this._nextBeat = this.ctx.currentTime + 0.15;
          this._beat = 0;
        }
      }
      this._mix();
    }
    setContext({ zoneId, hour, mood, weather }) {
      const before = this._voiceContextKey();
      if (zoneId && zoneId !== this.zoneId) {
        this._stopSpeech();
        this.zoneId = zoneId;
        this._resetStreetCues();
      }
      if (Number.isFinite(hour)) this.hour = hour;
      if (Number.isFinite(mood)) this.mood = mood;
      if (weather) this.weather = weather;
      if (before !== this._voiceContextKey()) {
        this._stopSpeech();
        this._resetStreetCues();
        if (this.started) this._loadAmbience();
      }
      this._mix();
    }
    prepareOpening() {
      if (!this._openingAudio && global.Audio) {
        this._openingAudio = new global.Audio(OPENING_SCORE);
        this._openingAudio.preload = "auto";
      }
    }
    setOpeningPlayback(elapsed, playing) {
      const score = this._openingAudio;
      if (!score) return;
      if (!playing) {
        score.pause();
        return;
      }
      this.unlock();
      if (!this.ctx) return;
      if (!this._openingSource) {
        this._openingSource = this.ctx.createMediaElementSource(score);
        this._openingSource.connect(this.scoreGain);
      }
      if (Math.abs(score.currentTime - elapsed) > 0.12)
        score.currentTime = elapsed;
      score.play().catch(() => {});
    }
    _resetStreetCues() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this._nextVoice = now + 3.5 + Math.random() * 3;
      this._nextBird = now + 2 + Math.random() * 2.5;
    }
    _loadAmbience() {
      for (const url of [
        ...BIRD_CALLS,
        ...this.voiceCandidates().map((line) => line.src),
      ]) {
        this._loadClip(url).then((clip) => {
          if (clip) this._ambienceClips.set(url, clip);
        });
      }
    }
    _voiceContextKey() {
      return `${this.zoneId}:${this.weather === "rain" ? "rain" : this.hour >= 18 ? "evening" : "day"}`;
    }
    voiceCandidates() {
      const period =
        this.weather === "rain" ? "rain" : this.hour >= 18 ? "evening" : "day";
      return VOICES.filter(
        (line) => line.zone === this.zoneId && line.period === period,
      );
    }
    nextVoice() {
      const key = this._voiceContextKey();
      let bag = this._voiceBags.get(key);
      if (!bag?.length) {
        bag = this.voiceCandidates().slice();
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        // Do not repeat across a reshuffle or a quick visit to another district.
        if (bag.length > 1 && bag[bag.length - 1].id === this._lastVoiceId)
          [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
        this._voiceBags.set(key, bag);
      }
      const line = bag.pop();
      if (line) this._lastVoiceId = line.id;
      return line;
    }
    _loadClip(url) {
      if (!this._clipLoads.has(url)) {
        const load = (async () => {
          try {
            const response = await global.fetch(url);
            if (response.ok)
              return await this.ctx.decodeAudioData(
                await response.arrayBuffer(),
              );
          } catch {}
          this._clipLoads.delete(url); // A later visit can retry an interrupted load.
          return null;
        })();
        this._clipLoads.set(url, load);
      }
      return this._clipLoads.get(url);
    }
    _stopSpeech() {
      const active = this._activeSpeech;
      this._activeSpeech = null;
      if (active) {
        active.source.onended = null;
        active.source.stop();
      }
      if (this.ctx && this.streetDucker) {
        this.streetDucker.gain.cancelScheduledValues(this.ctx.currentTime);
        this.streetDucker.gain.setTargetAtTime(1, this.ctx.currentTime, 0.12);
      }
      this.onSpeech?.(null);
    }
    _speak(line, at, volume, pan) {
      if (!line || this._activeSpeech || this.levels.voices === 0) return;
      const buffer = this._ambienceClips.get(line.src);
      if (!buffer) return;
      const source = this.ctx.createBufferSource(),
        gain = this.ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = volume;
      source.connect(gain);
      this._route(gain, this.voiceGain, pan);
      this._activeSpeech = { source, line };
      source.onended = () => {
        if (this._activeSpeech?.source === source) {
          this._activeSpeech = null;
          this.onSpeech?.(null);
        }
      };
      this.streetDucker.gain.cancelScheduledValues(at);
      this.streetDucker.gain.setTargetAtTime(0.5, at, 0.15);
      this.streetDucker.gain.setTargetAtTime(1, at + buffer.duration, 0.4);
      this.onSpeech?.(this.subtitles ? line : null);
      source.start(at);
    }
    _playAmbience(url, at, volume, pan) {
      const buffer = this._ambienceClips.get(url);
      if (!buffer) return;
      const source = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = 0.94 + Math.random() * 0.12;
      gain.gain.value = volume;
      source.connect(gain);
      this._route(gain, this.ambientGain, pan);
      source.start(at);
    }
    _playStreetMusic(now) {
      const buffer = this._streetScore;
      if (!buffer || now < this._nextStreetMusic) return;
      const at = now + 0.03;
      const source = this.ctx.createBufferSource();
      const envelope = this.ctx.createGain();
      source.buffer = buffer;
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(1, at + 1.8);
      envelope.gain.setValueAtTime(1, at + buffer.duration - 3);
      envelope.gain.linearRampToValueAtTime(0, at + buffer.duration);
      source.connect(envelope);
      envelope.connect(this.streetMusicGain);
      source.start(at);
      this._nextStreetMusic = at + buffer.duration + 21 + Math.random() * 16;
    }
    _mix(instant = false) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime,
        profile = PROFILES[phase(this.hour)],
        film = this.activity === "film",
        opening = film && this.jobId === "opening",
        menu = this.activity === "menu",
        sleeping = this.activity === "sleep",
        work = this.activity === "work";
      const put = (node, value) =>
        instant
          ? node.gain.setValueAtTime(value, t)
          : node.gain.setTargetAtTime(value, t, 0.35);
      put(
        this.musicGain,
        (this.levels.music / 100) * (film && !opening ? 0.37 : 0),
      );
      put(this.scoreGain, opening ? 0.87 * (this.levels.music / 100) : 0);
      put(
        this.streetMusicGain,
        (this.levels.music / 100) *
          (film ? 0 : sleeping ? 0.06 : menu ? 0.19 : work ? 0.15 : 0.48),
      );
      put(
        this.ambientGain,
        (this.levels.ambience / 100) *
          (opening
            ? 0
            : sleeping
              ? 0.12
              : film
                ? 0.47
                : menu
                  ? 0.23
                  : work
                    ? 0.42
                    : 0.79),
      );
      put(this.voiceGain, (this.levels.voices / 100) * 0.85);
      put(this.sfxGain, (this.levels.sfx / 100) * 0.8);
      this.musicFilter.frequency.setTargetAtTime(
        film ? 2000 : menu ? 2100 : profile.name === "evening" ? 2900 : 3900,
        t,
        0.4,
      );
      if (this._bedGain)
        put(
          this._bedGain,
          this.zoneId === "park" ? 0.085 : this.hour >= 22 ? 0.036 : 0.065,
        );
      if (this._rainGain)
        put(
          this._rainGain,
          this.weather === "rain" || (film && RAIN_SCENES.has(this.jobId))
            ? work
              ? 0.21
              : 0.27
            : 0,
        );
    }
    _route(source, destination, pan = 0) {
      if (this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.value = pan;
        source.connect(p);
        p.connect(destination);
      } else source.connect(destination);
    }
    _noiseVoice(
      at,
      duration,
      volume,
      cutoff = 700,
      pan = 0,
      destination = this.ambientGain,
      highpass = false,
    ) {
      const c = this.ctx,
        source = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        gain = c.createGain();
      source.buffer = this._noise;
      source.loop = true;
      filter.type = highpass ? "highpass" : "lowpass";
      filter.frequency.value = cutoff;
      gain.gain.setValueAtTime(0.00001, at);
      gain.gain.exponentialRampToValueAtTime(
        Math.max(0.00002, volume),
        at + Math.min(0.1, duration * 0.15),
      );
      gain.gain.exponentialRampToValueAtTime(0.00001, at + duration);
      source.connect(filter);
      filter.connect(gain);
      this._route(gain, destination, pan);
      source.start(at, Math.random() * 1.2);
      source.stop(at + duration + 0.02);
    }
    _tone(
      at,
      freq,
      duration,
      volume,
      destination = this.sfxGain,
      end = null,
      pan = 0,
    ) {
      const c = this.ctx,
        o = c.createOscillator(),
        g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, at);
      if (end) o.frequency.exponentialRampToValueAtTime(end, at + duration);
      g.gain.setValueAtTime(0.00001, at);
      g.gain.linearRampToValueAtTime(volume, at + 0.009);
      g.gain.exponentialRampToValueAtTime(0.00001, at + duration);
      o.connect(g);
      this._route(g, destination, pan);
      o.start(at);
      o.stop(at + duration + 0.02);
    }
    _pluck(
      at,
      midi,
      volume = 0.12,
      duration = 2.4,
      destination = this.musicGain,
    ) {
      const c = this.ctx,
        key = midi + ":" + c.sampleRate;
      let buffer = this._pluckCache.get(key);
      if (!buffer) {
        const hz = frequency(midi),
          period = Math.round(c.sampleRate / hz);
        buffer = c.createBuffer(
          1,
          Math.floor(c.sampleRate * 2.6),
          c.sampleRate,
        );
        const d = buffer.getChannelData(0);
        for (let i = 0; i < period; i++) d[i] = (Math.random() * 2 - 1) * 0.6;
        for (let i = period; i < d.length; i++)
          d[i] = 0.497 * (d[i - period] + d[i - period + 1]);
        let energy = 0;
        const from = Math.floor(c.sampleRate * 0.04),
          to = Math.floor(c.sampleRate * 0.6);
        for (let i = from; i < to; i++) energy += d[i] * d[i];
        const normalize = Math.min(
          20,
          0.32 / Math.sqrt(energy / (to - from) || 1),
        );
        for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * normalize);
        this._pluckCache.set(key, buffer);
      }
      const src = c.createBufferSource(),
        gain = c.createGain();
      src.buffer = buffer;
      gain.gain.setValueAtTime(0.00001, at);
      gain.gain.linearRampToValueAtTime(volume, at + 0.006);
      gain.gain.setTargetAtTime(0.00001, at + 0.08, duration * 0.23);
      src.connect(gain);
      gain.connect(destination);
      src.start(at);
      src.stop(at + duration);
    }
    _startBeds() {
      const c = this.ctx;
      for (const [name, cutoff] of [
        ["_bedGain", 420],
        ["_rainGain", 3300],
      ]) {
        const src = c.createBufferSource(),
          filter = c.createBiquadFilter(),
          gain = c.createGain();
        src.buffer = this._noise;
        src.loop = true;
        filter.type = "lowpass";
        filter.frequency.value = cutoff;
        gain.gain.value = 0;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ambientGain);
        src.start();
        this[name] = gain;
      }
      this._mix();
    }
    _musicBeat(at, step, profile) {
      const bar = Math.floor(step / 8),
        beat = step % 8,
        root = profile.roots[Math.floor(bar / 2) % 4],
        quiet = this.activity === "work";
      if (beat === 0) this._pluck(at, root - 12, quiet ? 0.12 : 0.19, 2.2);
      if ([0, 3, 6].includes(beat) && !(profile.name === "noon" && beat === 6))
        this._pluck(
          at + 0.018,
          root + [0, 7, 12][[0, 3, 6].indexOf(beat)],
          0.075,
          1.8,
        );
      // Phrases leave breathing room. Eight changing phrases replace the short fixed loop.
      if (
        (beat + Math.floor(bar / 4)) % profile.density === 0 &&
        bar % 4 !== 3
      ) {
        const offset =
          profile.notes[
            (bar + beat + Math.floor(bar / 8)) % profile.notes.length
          ];
        this._pluck(
          at + 0.028,
          root + 12 + offset,
          this.mood < 35 ? 0.075 : 0.105,
          2.1,
        );
      }
    }
    _ambientEvent(at) {
      const night = this.hour >= 18,
        late = this.hour >= 22,
        park = this.zoneId === "park",
        pan = Math.random() * 1.3 - 0.65;
      if (
        this.weather === "rain" ||
        (this.activity === "film" && RAIN_SCENES.has(this.jobId))
      ) {
        this._noiseVoice(at, 0.12, 0.055, 2100, pan, this.ambientGain);
        this._noiseVoice(
          at + 0.19,
          0.05,
          0.035,
          3300,
          -pan,
          this.ambientGain,
          true,
        );
        return;
      }
      if (park && !night) {
        this._noiseVoice(at, 1.6, 0.052, 1050, pan);
      } else if (night && (park || this.zoneId === "alley")) {
        for (let i = 0; i < 4; i++)
          this._tone(
            at + i * 0.12,
            3600,
            0.035,
            0.012,
            this.ambientGain,
            3500,
            pan,
          );
      } else if (
        ["street", "parking_office", "market"].includes(this.zoneId) &&
        !late
      ) {
        this._noiseVoice(at, 2.6, 0.11, 350, pan);
        this._tone(at, 72, 1.9, 0.035, this.ambientGain, 50, pan);
      } else if (this.zoneId === "construction" && !night) {
        for (let i = 0; i < 3; i++) {
          this._noiseVoice(at + i * 0.43, 0.06, 0.12, 1200, pan);
          this._tone(at + i * 0.43, 155, 0.08, 0.06, this.ambientGain, 95, pan);
        }
      } else if (["food_street", "street"].includes(this.zoneId)) {
        this._tone(at, 1640, 0.18, 0.025, this.ambientGain, null, pan);
        this._tone(at + 0.04, 2860, 0.11, 0.012, this.ambientGain, null, pan);
      }
    }
    _streetCues(now) {
      const rainy = this.weather === "rain";
      const dawn = this.hour < 11;
      const green = this.zoneId === "park" || this.zoneId === "alley";
      const pan = () => Math.random() * 1.5 - 0.75;
      if (now >= this._nextBird) {
        if (!rainy && this.hour < 18 && (green || dawn)) {
          const bird = Math.random() < 0.67 ? BIRD_CALLS[0] : BIRD_CALLS[1];
          this._playAmbience(bird, now + 0.03, green ? 0.18 : 0.105, pan());
        }
        this._nextBird = now + (green ? 7 : 14) + Math.random() * 9;
      }
      if (now >= this._nextVoice && !this._activeSpeech) {
        const social = [
          "street",
          "food_street",
          "market",
          "night_alley",
        ].includes(this.zoneId);
        const open =
          this.hour < 22 ||
          ["night_alley", "food_street"].includes(this.zoneId);
        if (open && this.levels.voices > 0) {
          const candidates = this.voiceCandidates();
          if (candidates.every((line) => this._ambienceClips.has(line.src)))
            this._speak(
              this.nextVoice(),
              now + 0.03,
              rainy ? 0.43 : 0.6,
              pan(),
            );
        }
        this._nextVoice = now + (social ? 22 : 32) + Math.random() * 13;
      }
    }

    _schedule() {
      if (
        global.NobodyMobileOrientation?.blocked ||
        (typeof document !== "undefined" && document.hidden)
      )
        this._stopSpeech();
      if (
        !this.started ||
        global.NobodyMobileOrientation?.blocked ||
        this.ctx.state !== "running" ||
        this.muted ||
        (typeof document !== "undefined" && document.hidden)
      )
        return;
      const now = this.ctx.currentTime;
      const film = this.activity === "film";
      if (film && this.jobId === "opening") return;
      if (film) {
        const profile = PROFILES[3];
        if (this._nextBeat < now - 0.3) this._nextBeat = now + 0.05;
        while (this._nextBeat < now + 0.16) {
          this._musicBeat(this._nextBeat, this._beat++, profile);
          this._nextBeat += profile.beat * 1.55;
        }
      }
      if (
        this._nextAmbient < now + 0.16 &&
        (!film || RAIN_SCENES.has(this.jobId))
      ) {
        this._ambientEvent(Math.max(now + 0.03, this._nextAmbient));
        this._nextAmbient =
          now + (this.hour >= 22 ? 10 : 5) + Math.random() * 5;
      }
      if (this.activity === "street") {
        this._streetCues(now);
        this._playStreetMusic(now);
      }
    }
    playSfx(type) {
      this.unlock();
      if (!this.started || this.muted || !this.ctx) return;
      const at = this.ctx.currentTime + 0.006;
      if (this.activity === "film" && type === "popup") return;
      if (type === "step") {
        const pan = this._stepCount++ % 2 ? 0.1 : -0.1;
        this._noiseVoice(
          at,
          this.weather === "rain" ? 0.13 : 0.08,
          0.13,
          this.weather === "rain" ? 1460 : 650,
          pan,
          this.sfxGain,
        );
        this._tone(at, 84, 0.06, 0.07, this.sfxGain, 45, pan);
      } else if (["click", "popup"].includes(type)) {
        this._noiseVoice(at, 0.035, 0.09, 1700, 0, this.sfxGain, true);
      } else if (type === "coin") {
        for (const [i, n] of [72, 76, 79].entries())
          this._pluck(at + i * 0.11, n, 0.15, 1.5, this.sfxGain);
        this._tone(at, 1850, 0.16, 0.045, this.sfxGain);
      } else if (type === "thanks") {
        for (const [i, n] of [60, 64, 67, 72, 71, 67].entries())
          this._pluck(at + i * 0.19, n, 0.17, 2.4, this.sfxGain);
      } else if (type === "small-win") {
        this._pluck(at, 67, 0.065, 1.1, this.sfxGain);
        this._pluck(at + 0.1, 72, 0.05, 1.1, this.sfxGain);
      } else if (type === "accept") {
        this._pluck(at, 67, 0.14, 1.3, this.sfxGain);
        this._pluck(at + 0.12, 72, 0.12, 1.3, this.sfxGain);
      } else if (["warn", "error", "hurt"].includes(type)) {
        this._tone(at, 155, 0.18, 0.1, this.sfxGain, 110);
        this._noiseVoice(at, 0.08, 0.06, 600, 0, this.sfxGain);
      } else if (type === "dice") {
        for (let i = 0; i < 4; i++)
          this._noiseVoice(
            at + i * 0.065,
            0.04,
            0.11,
            1700,
            Math.random() * 0.4 - 0.2,
            this.sfxGain,
          );
      } else if (type === "wash") {
        this._noiseVoice(at, 0.65, 0.15, 3200, 0, this.sfxGain);
      } else if (type === "transition") {
        this._noiseVoice(at, 0.26, 0.025, 550, 0, this.sfxGain);
      } else if (type === "work") {
        const job = this.jobId;
        if (job === "barista")
          this._noiseVoice(at, 0.13, 0.12, 1500, 0, this.sfxGain);
        else if (job === "mechanic" || job === "parking")
          this._tone(at, 1400, 0.065, 0.04, this.sfxGain, 950);
        else this._noiseVoice(at, 0.065, 0.08, 950, 0, this.sfxGain);
      }
    }
    static async renderStudy(seconds = 24) {
      const C = global.OfflineAudioContext || global.webkitOfflineAudioContext;
      if (!C) throw new Error("Offline audio unavailable");
      const c = new C(2, 44100 * seconds, 44100),
        s = new HanoiSoundscape();
      s.muted = false;
      s.levels = { music: 42, ambience: 70, sfx: 55 };
      s._connect(c);
      s.masterGain.gain.value = 0.72;
      s.musicGain.gain.value = 0.15;
      const slice = seconds / 4;
      for (let phaseIndex = 0; phaseIndex < 4; phaseIndex++) {
        const p = PROFILES[phaseIndex];
        let at = phaseIndex * slice + 0.1,
          step = 0;
        while (at < (phaseIndex + 1) * slice - 0.1) {
          s._musicBeat(at, step++, p);
          at += p.beat;
        }
        s.hour = [6, 12, 16, 20][phaseIndex];
        s.zoneId = phaseIndex === 3 ? "park" : "food_street";
        s._ambientEvent(phaseIndex * slice + 0.5);
      }
      return c.startRendering();
    }
  }
  HanoiSoundscape.PROFILES = PROFILES;
  HanoiSoundscape.VOICES = VOICES;
  global.HanoiSoundscape = HanoiSoundscape;
})(typeof window !== "undefined" ? window : globalThis);
