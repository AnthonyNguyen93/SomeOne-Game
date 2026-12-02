(function () {
  "use strict";
  document.addEventListener("DOMContentLoaded", () => {
    const stage = document.querySelector(".stage-wrap");
    const nodes = [
      document.querySelector(".top-hud"),
      document.querySelector(".story-banner"),
      document.getElementById("phone-vitals"),
    ];
    const homes = nodes.map((node) => {
      const anchor = document.createComment("Responsive HUD position");
      node.before(anchor);
      return anchor;
    });
    let lastMode = null;
    function sync() {
      const desktop =
        innerWidth >= 961 && !window.NobodyMobileOrientation?.mobile && !window.NobodyMobileOrientation?.compact;
      if (lastMode !== null && lastMode !== desktop)
        window.NobodyApp?._setHudToolsOpen(false);
      lastMode = desktop;
      document.documentElement.dataset.desktopPlay = String(desktop);
      nodes.forEach((node, i) =>
        desktop
          ? node.parentElement !== stage && stage.append(node)
          : node.previousSibling !== homes[i] && homes[i].after(node),
      );
      stage.style.setProperty(
        "--desktop-frame-height",
        stage.getBoundingClientRect().height + "px",
      );
      document.querySelector(".hud-utils-head strong").textContent = desktop
        ? "Cài đặt"
        : "Tiện ích";
      const tools = document.getElementById("btn-hud-tools");
      if (!document.getElementById("hud-utils").classList.contains("open"))
        tools.textContent = desktop ? "⚙ Cài đặt" : "⚙️ Tiện ích";
      document
        .getElementById("btn-phone-stats")
        .setAttribute("aria-label", desktop ? "Nhân vật" : "Thể trạng");
    }
    sync();
    window.addEventListener("resize", sync);
    window.addEventListener("nobody:orientation", sync);
  });
})();
