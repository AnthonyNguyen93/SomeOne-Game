(function (global) {
  "use strict";
  const state = {
    blocked: false,
    mobile: false,
    compact: false,
    pausedTotal: 0,
    pausedAt: null,
  };
  const raw = () => performance.now();
  state.now = () => (state.pausedAt ?? raw()) - state.pausedTotal;
  let oldFocus = null;
  const inertBefore = new Map();
  function audio() {
    const sound = global.NobodyApp?.sound;
    if (sound?.ctx && sound.masterGain)
      sound.masterGain.gain.setTargetAtTime(
        state.blocked || sound.muted || document.hidden ? 0 : 0.72,
        sound.ctx.currentTime,
        0.06,
      );
  }
  function layout() {
    if (!state.compact || state.blocked) return;
    const stage = document.querySelector(".stage-wrap");
    if (!stage) return;
    const box = stage.getBoundingClientRect();
    stage.style.setProperty(
      "--phone-world-width",
      Math.floor(Math.min(box.width, (box.height * 16) / 9)) + "px",
    );
  }
  function portrait() {
    // A physical orientation reading also handles the on-screen keyboard shrinking
    // a portrait viewport until CSS would otherwise call it landscape.
    if (typeof global.orientation === "number")
      return Math.abs(global.orientation) !== 90;
    const type = global.screen?.orientation?.type;
    if (type) return type.startsWith("portrait");
    return global.matchMedia("(orientation: portrait)").matches;
  }
  function sync() {
    state.mobile =
      global.matchMedia("(pointer: coarse)").matches &&
      Math.min(global.screen.width, global.screen.height) <= 1024;
    const next = state.mobile && portrait(),
      gate = document.getElementById("orientation-gate");
    document.documentElement.dataset.phoneLandscape = String(
      state.mobile && !next,
    );
    state.compact = !next && (state.mobile ||
      global.matchMedia("(max-height: 540px) and (orientation: landscape)").matches);
    document.documentElement.dataset.compactLandscape = String(state.compact);
    if (gate) gate.hidden = !next;
    if (next !== state.blocked) {
      const at = raw();
      if (next) state.pausedAt = at;
      else {
        state.pausedTotal += at - state.pausedAt;
        state.pausedAt = null;
      }
      state.blocked = next;
      for (const el of document.querySelectorAll(
        ".shell,#action-modal,#map-modal",
      )) {
        if (next) {
          inertBefore.set(el, el.inert);
          el.inert = true;
        } else {
          el.inert = inertBefore.get(el) || false;
          inertBefore.delete(el);
        }
      }
      if (next) {
        oldFocus = document.activeElement;
        const w = global.NobodyApp?.world;
        if (w) {
          w.keys.left = false;
          w.keys.right = false;
        }
        const progress = global.NobodyApp?.sim.activeShift?.progress;
        if (progress) progress.hold = 0;
        gate?.focus({ preventScroll: true });
      } else if (oldFocus?.isConnected && !oldFocus.inert)
        oldFocus.focus({ preventScroll: true });
      global.dispatchEvent(
        new global.CustomEvent("nobody:orientation", {
          detail: { blocked: next },
        }),
      );
    }
    document.body.classList.toggle("phone-portrait-blocked", next);
    audio();
    requestAnimationFrame(layout);
  }
  function stats() {
    const app = global.NobodyApp;
    if (!app || state.blocked) return;
    app.openModal("Thể trạng của Minh", (body) => {
      const picture = document.createElement("canvas");
      picture.width = 96;
      picture.height = 96;
      picture.getContext("2d").drawImage(app.elPortrait, 0, 0, 96, 96);
      picture.className = "phone-stats-portrait";
      const heading = document.createElement("div");
      heading.className = "character-summary";
      const name = document.createElement("p");
      name.textContent = "Nguyễn Văn Minh · " + app.sim.getFormattedClock();
      heading.append(picture, name);
      body.append(heading);
      for (const [key, label] of [
        ["stamina", "Thể lực"],
        ["mood", "Tinh thần"],
        ["hunger", "Độ no"],
        ["health", "Sức khỏe"],
        ["hygiene", "Sạch sẽ"],
      ]) {
        const row = document.createElement("div");
        row.className = "phone-stat-row";
        const title = document.createElement("span"),
          bar = document.createElement("progress"),
          value = document.createElement("b");
        title.textContent = label;
        bar.max = 100;
        bar.value = app.sim[key];
        value.textContent = app.sim[key] + "/100";
        row.append(title, bar, value);
        body.append(row);
      }
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = "Kỹ năng, trang phục & nhật ký";
      details.append(summary);
      const profile = document.createElement("p");
      profile.textContent = [app.elVehicle.textContent, app.elOutfit.textContent, app.sim.getWeatherLabel()].join(" · ");
      details.append(profile);
      const skills = document.querySelector(".skills-mini").cloneNode(true);
      skills.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
      details.append(skills);
      for (const log of app.sim.logs.slice(0, 8)) {
        const line = document.createElement("p");
        line.textContent = `Ngày ${log.day}, ${global.NobodyFormatClock(log.hour)} · ${log.text}`;
        details.append(line);
      }
      body.append(details);
    });
  }
  global.NobodyMobileOrientation = state;
  document.addEventListener("DOMContentLoaded", () => {
    sync();
    document
      .getElementById("btn-phone-stats")
      ?.addEventListener("click", stats);
    if (typeof global.ResizeObserver === "function") {
      const observer = new global.ResizeObserver(layout);
      const stage = document.querySelector(".stage-wrap");
      if (stage) observer.observe(stage);
    }
  });
  global.addEventListener("resize", sync);
  global.addEventListener("orientationchange", sync);
  global.screen?.orientation?.addEventListener("change", sync);
  document.addEventListener("visibilitychange", audio);
  global.addEventListener(
    "keydown",
    (e) => {
      if (state.blocked && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
})(typeof window !== "undefined" ? window : globalThis);
