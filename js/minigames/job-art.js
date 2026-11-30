(function (global) {
  "use strict";
  const scenes = {
    scrap: 0,
    flyer: 1,
    parking: 2,
    mason: 3,
    waiter: 4,
    barista: 5,
    shipper: 6,
    mechanic: 7,
  };
  const backdrops = "assets/workplaces-atlas.png",
    props = "assets/work-props-atlas.png";
  function element(tag, cls, text) {
    const e = document.createElement(tag);
    e.className = cls || "";
    if (text !== undefined) e.textContent = text;
    return e;
  }
  const kitchen = "assets/work-kitchen-atlas.png";
  function prop(index, label) {
    const e = element("span", "work-prop");
    if (index >= 24) {
      const i = index - 24;
      e.style.backgroundImage = `url("${kitchen}")`;
      e.style.backgroundSize = "400% 200%";
      e.style.backgroundPosition = `${((i % 4) * 100) / 3}% ${Math.floor(i / 4) * 100}%`;
    } else {
      e.style.backgroundImage = `url("${props}")`;
      e.style.backgroundPosition = `${(index % 6) * 20}% ${(Math.floor(index / 6) * 100) / 3}%`;
    }
    e.setAttribute("role", "img");
    e.setAttribute("aria-label", label);
    return e;
  }
  function mount(container, jobId) {
    const root = element("section", "work-scene");
    root.dataset.job = jobId;
    root.dataset.edition = "workshop-2";
    const hero = element("div", "work-scene-art");
    hero.style.backgroundImage = `url("${backdrops}")`;
    const n = scenes[jobId] ?? 0;
    hero.style.backgroundPosition = `${(n % 2) * 100}% ${(Math.floor(n / 2) * 100) / 3}%`;
    const caption = element("div", "work-scene-caption");
    caption.append(
      element("span", "work-edition", "CA LÀM • BẢN TRANH 2.0"),
      element("strong", "", global.NobodyConfig.JOB_DEFS[jobId].name),
    );
    hero.append(caption);
    const host = element("div", "work-content");
    root.append(hero, host);
    container.append(root);
    return { root, host, hero };
  }
  function decorateParking(container) {
    container.querySelectorAll(".mg-bike-card").forEach((card, i) => {
      if (!card.querySelector(".work-prop"))
        card.prepend(prop(12 + (i % 4), "Xe trong bãi"));
    });
  }
  function mountActivity(
    container,
    title,
    background = global.HanoiZones.ZONES.park.segments[0].img,
  ) {
    const root = element("section", "work-scene work-park");
    const hero = element("div", "work-scene-art");
    const zone = Object.keys(global.HanoiZones.ZONES).find(id=>global.HanoiZones.ZONES[id].segments[0].img===background);
    const picture = zone && global.NobodyApp ? global.HanoiTimeScenes.thumbnail(global.NobodyApp.world,zone,global.NobodyApp.sim.hour) : background;
    hero.style.backgroundImage = `url("${picture || background}")`;
    hero.style.backgroundSize = "cover";
    hero.style.backgroundPosition = "center 60%";
    const caption = element("div", "work-scene-caption");
    caption.append(
      element("span", "work-edition", "GÓC PHỐ • BẢN TRANH 2.0"),
      element("strong", "", title),
    );
    hero.append(caption);
    const host = element("div", "work-content");
    root.append(hero, host);
    container.append(root);
    return host;
  }
  global.NobodyJobArt = {
    element,
    prop,
    mount,
    decorateParking,
    mountActivity,
    backdrops,
    props,
  };
})(typeof window !== "undefined" ? window : globalThis);
