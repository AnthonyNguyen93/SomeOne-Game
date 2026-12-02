(function (global) {
  "use strict";
  const FAVORS = [
    {
      from: "ba_tam",
      to: "chu_hung",
      item: "bình trà nóng",
      prop: 24,
      line: "Chú Hùng để quên bình trà. Cháu tiện qua đầu phố thì mang giúp bác nhé?",
      thanks: "Trà vẫn còn ấm. Bà Tâm lúc nào cũng chu đáo, cả cháu nữa.",
    },
    {
      from: "chu_hung",
      to: "chi_hoa",
      item: "hộp đũa sạch",
      prop: 27,
      line: "Quán Hoa đang đông mà thiếu đũa sạch. Cháu có tiện mang hộp này sang giúp chú không?",
      thanks: "May có em, bàn khách vừa vào đủ đũa rồi. Ngồi nghỉ một lát đã.",
    },
    {
      from: "chi_hoa",
      to: "anh_tuan",
      item: "cặp lồng cơm",
      prop: 18,
      line: "Anh Tuấn trực bãi xe chưa ăn gì. Tiện đường, em mang giúp chị cặp lồng này nhé?",
      thanks:
        "Đúng lúc anh đói bụng. Cảm ơn em, hôm nào cần hỏi đường cứ ghé đây.",
    },
    {
      from: "anh_tuan",
      to: "bac_ba",
      item: "đôi găng tay",
      prop: 5,
      line: "Bác Ba gửi đôi găng ở bãi. Qua công trường thì mang lại giúp anh, bác đang cần.",
      thanks:
        "Găng cũ mà vừa tay lắm. Tốt quá, bác khỏi phải làm tay trần hôm nay.",
    },
    {
      from: "bac_ba",
      to: "co_lan",
      item: "gói vải sạch",
      prop: 11,
      line: "Cô Lan nhờ bác giữ gói vải tránh bụi. Cháu qua chợ thì đưa lại hộ bác nhé?",
      thanks: "Vải còn sạch nguyên. Cảm ơn cháu, chợ đông mà cháu vẫn nhớ ghé.",
    },
    {
      from: "co_lan",
      to: "cu_kinh",
      item: "khăn tay mới",
      prop: 11,
      line: "Cụ Kính đặt chiếc khăn này. Nếu cháu ra hồ sau giờ nghỉ trưa thì mang giúp cô nhé?",
      thanks:
        "Cô Lan chọn màu hợp quá. Cháu ngồi xem ván cờ với cụ một lát nhé.",
    },
  ];
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function ensure(s) {
    const life = (s.campaign.streetLife ||= {
      seed: Math.floor(Math.random() * 0x7fffffff),
      daily: null,
      active: null,
      rapport: {},
      history: [],
    });
    if (!Number.isFinite(life.seed)) life.seed = 1739;
    life.rapport ||= {};
    if (!Array.isArray(life.history)) life.history = [];
    return life;
  }
  function description(offer) {
    return offer && FAVORS[offer.template];
  }
  function expire(s) {
    const l = ensure(s),
      a = l.active;
    if (a?.status === "carrying" && (s.day > a.day || s.hour >= 18)) {
      a.status = "missed";
      if (s.pinnedDest?.npcId === description(a)?.to)
        s.setPinnedDest(a.previousPin || null);
      l.history.unshift({ day: a.day, template: a.template, status: "missed" });
      l.history = l.history.slice(0, 12);
      l.active = null;
      s.addLog(
        "Việc nhờ trong phố đã qua giờ. Người quen tự thu xếp được; không mất tiền hay bị trừ quan hệ.",
        "info",
      );
    }
  }
  function offer(s, create = true) {
    const l = ensure(s);
    if (create) expire(s);
    if (l.active) return l.active;
    if (
      s.day < 2 ||
      !(s.stats.shiftsAttempted >= 1) ||
      s.hour < 7 ||
      s.hour >= 18 ||
      s.isGameOver()
    )
      return null;
    if (l.daily?.day === s.day)
      return l.daily.status === "available" ? l.daily : null;
    if (!create) return null;
    // A saved per-run seed makes each playthrough differ; reload never rerolls it.
    const template = ((l.seed ^ (s.day * 2654435761)) >>> 0) % FAVORS.length;
    l.daily = { day: s.day, template, status: "available" };
    return l.daily;
  }
  function accept(s, npcId) {
    if (s.activeShift) return { ok: false, reason: "SHIFT_ACTIVE" };
    const o = offer(s),
      d = description(o);
    if (!o || o.status !== "available" || d.from !== npcId)
      return { ok: false, reason: "NO_OFFER" };
    o.status = "accepted";
    const a = (ensure(s).active = {
      day: o.day,
      template: o.template,
      status: "carrying",
      previousPin: s.pinnedDest ? { ...s.pinnedDest } : null,
    });
    s.addLog(
      `Mình nhận lời mang ${d.item} tới ${global.HanoiNpcs.NAMED_NPCS[d.to].name} trước 18h.`,
      "info",
    );
    return { ok: true, active: a };
  }
  function deliver(s, npcId) {
    expire(s);
    const a = ensure(s).active,
      d = description(a);
    if (s.activeShift || a?.status !== "carrying" || d.to !== npcId)
      return { ok: false, reason: "NOT_CARRYING" };
    a.status = "delivered";
    return { ok: true, line: d.thanks };
  }
  function claim(s, npcId, choice) {
    const l = ensure(s),
      a = l.active,
      d = description(a);
    if (
      s.activeShift ||
      a?.status !== "delivered" ||
      d.to !== npcId ||
      !["meal", "cash"].includes(choice)
    )
      return { ok: false, reason: "NOT_READY" };
    // Consume entitlement before changing money/stats. A second click cannot pay again.
    l.active = null;
    a.status = "completed";
    l.history.unshift({
      day: a.day,
      template: a.template,
      status: "completed",
      choice,
    });
    l.history = l.history.slice(0, 12);
    for (const id of [d.from, d.to])
      l.rapport[id] = clamp((Number(l.rapport[id]) || 0) + 1, 0, 5);
    if (choice === "meal") {
      s.hunger = clamp(s.hunger + 30, 0, 100);
      s.mood = clamp(s.mood + 4, 0, 100);
    } else {
      s.changeCash(20000);
      s.mood = clamp(s.mood + 2, 0, 100);
    }
    s.addLog(
      `Mang ${d.item} tới nơi. ${choice === "meal" ? "Ngồi ăn cùng người quen (+30 Độ no, +4 Tinh thần)." : "Nhận 20.000đ đi đường, +2 Tinh thần."} Người trong phố nhớ tên mình.`,
      "good",
    );
    if (l.rapport[d.to] === 3) {
      const memory = `Có người ở ${global.HanoiNpcs.NAMED_NPCS[d.to].zoneId === "park" ? "bờ hồ" : "phố cổ"} đã nhớ tên mình sau những việc giúp nhau.`;
      if (!s.campaign.memories.includes(memory))
        s.campaign.memories.push(memory);
    }
    if (s.pinnedDest?.npcId === npcId) s.setPinnedDest(a.previousPin || null);
    return { ok: true, choice, rapport: l.rapport[d.to] };
  }
  function decline(s, npcId) {
    const o = offer(s),
      d = description(o);
    if (o?.status !== "available" || d.from !== npcId) return false;
    o.status = "declined";
    return true;
  }
  function rapport(s, id) {
    return Number(s.campaign.streetLife?.rapport?.[id]) || 0;
  }
  function canRest(s, id) {
    return (
      !s.activeShift &&
      !s.isGameOver() &&
      rapport(s, id) >= 3 &&
      ensure(s).restDay !== s.day &&
      (s.stamina < 65 || s.mood < 55)
    );
  }
  function rest(s, id) {
    if (!canRest(s, id)) return { ok: false };
    ensure(s).restDay = s.day;
    s.stamina = clamp(s.stamina + 8, 0, 100);
    s.mood = clamp(s.mood + 5, 0, 100);
    s.addLog(
      `${global.HanoiNpcs.NAMED_NPCS[id].name.split(" (")[0]} mời mình ngồi nghỉ, uống chút nước (+8 Thể lực, +5 Tinh thần).`,
      "good",
    );
    return { ok: true };
  }
  function relation(s, id) {
    const n = rapport(s, id);
    return n >= 3 ? "Người quen trong phố" : n ? "Đã nhớ mặt" : "";
  }
  function recordShift(s, jobId, outcome, result, day = s.day) {
    if (!result.ok || result.fainted || outcome.triggeredRisk) return null;
    const clean =
      outcome.work?.clean === true ||
      (outcome.parking &&
        (outcome.parking.direct || 0) + (outcome.parking.checked || 0) === 3 &&
        !outcome.parking.timedOut &&
        !outcome.parking.damaged) ||
      (outcome.delivery?.onTime === 2 &&
        !outcome.delivery.late &&
        !outcome.delivery.undelivered);
    if (!clean) return null;
    const id = {
      scrap: "bac_ba",
      mason: "bac_ba",
      flyer: "anh_tuan",
      parking: "anh_tuan",
      waiter: "chi_hoa",
      barista: "chi_hoa",
      shipper: "anh_tuan",
      mechanic: "anh_tuan",
    }[jobId];
    if (!id) return null;
    const life = ensure(s);
    life.workDays ||= {};
    if (life.workDays[id] === day) return null;
    life.workDays[id] = day;
    life.rapport[id] = clamp(rapport(s, id) + 1, 0, 5);
    const name = global.HanoiNpcs.NAMED_NPCS[id].name.split(" (")[0];
    if (life.rapport[id] === 3)
      s.remember(`${name} đã nhớ tên mình qua những ca làm chỉn chu.`);
    return life.rapport[id] >= 3
      ? `${name} đã coi mình là người quen và dặn hôm nào mệt thì cứ ghé nghỉ chân.`
      : `${name} nhớ mặt mình sau một ca làm chỉn chu.`;
  }
  function greeting(s, npc) {
    const l = s.campaign.streetLife,
      a = l?.active,
      d = description(a);
    if (
      a?.status === "carrying" &&
      d?.to === npc.id &&
      a.day === s.day &&
      s.hour < 18
    )
      return `Minh ơi, ${global.HanoiNpcs.NAMED_NPCS[d.from].name.split(" (")[0]} nhờ mang đồ qua phải không?`;
    if (canRest(s, npc.id))
      return "Minh trông mệt đấy. Ghé ngồi nghỉ, uống chút nước rồi hãy đi.";
    if (rapport(s, npc.id) >= 3)
      return s.hunger < 45
        ? "Minh đấy à? Đói thì nghỉ tay ăn gì đã, rồi làm tiếp."
        : "Minh lại ghé đấy à? Hôm nay làm có ổn không?";
    if (
      l?.daily?.day === s.day &&
      l.daily.status === "available" &&
      description(l.daily)?.from === npc.id
    )
      return "Tiện đường không Minh? Có chút việc muốn nhờ, không gấp đâu.";
    if (s.hour >= 18)
      return "Phố lên đèn rồi. Làm xong nhớ về nghỉ, giữ sức cho ngày mai.";
    if (s.hunger < 35)
      return "Bụng đói thì ăn chút gì đã cháu. Việc để lát làm cũng được.";
    if (s.stats.lastShift?.jobId && npc.id === "ba_tam")
      return "Về rồi đấy à? Đi làm cả ca, nghỉ chân uống chút nước đi.";
    return (
      {
        morning: "Sáng nay phố còn vắng, đi từ từ cháu nhé.",
        noon: "Nắng lên rồi, đứng vào bóng râm mà nghỉ một lát.",
        afternoon: "Sắp tan ca rồi. Hôm nay làm có thuận không?",
      }[s.getDayPhase().id] || "Cứ ghé chơi khi rảnh nhé."
    );
  }
  function pin(s, id) {
    const n = global.HanoiNpcs.NAMED_NPCS[id];
    s.setPinnedDest({ zoneId: n.zoneId, npcId: id, label: n.name });
    s.saveToStorage();
  }
  function hint(app) {
    const s = app.sim,
      o = offer(s),
      d = description(o),
      parent = document.querySelector(".story-banner-actions");
    if (!parent) return;
    let button = document.getElementById("street-rumor");
    if (!button) {
      button = document.createElement("button");
      button.id = "street-rumor";
      button.type = "button";
      button.className = "btn street-rumor";
      parent.prepend(button);
    }
    button.hidden = !o;
    if (!o) return;
    const id =
        o.status === "carrying" || o.status === "delivered" ? d.to : d.from,
      n = global.HanoiNpcs.NAMED_NPCS[id];
    button.textContent =
      o.status === "carrying"
        ? `Đang mang ${d.item}`
        : o.status === "delivered"
          ? "Ngồi lại cùng người quen"
          : `${n.name.split(" (")[0]} có việc nhờ`;
    button.onclick = () => {
      pin(s, id);
      app.renderStoryBanner();
      app.openMapModal();
    };
  }
  function append(app, body, npc) {
    const s = app.sim,
      o = offer(s),
      d = description(o),
      l = ensure(s),
      a = l.active;
    const tag = relation(s, npc.id);
    if (tag) {
      const p = document.createElement("p");
      p.className = "street-relation";
      p.textContent = tag;
      body.append(p);
    }
    if (canRest(s, npc.id))
      body.append(
        app._makeBtn(
          "Ngồi nghỉ với người quen · +8 Thể lực, +5 Tinh thần",
          "",
          () => {
            if (!rest(s, npc.id).ok) return;
            s.saveToStorage();
            app.sound?.playSfx("thanks");
            app.openNpcDialogue(npc);
            app.refreshAll({ skipAlerts: true });
          },
        ),
      );
    const recent = l.history.find(
      (h) =>
        h.status === "completed" &&
        s.day - h.day <= 3 &&
        [FAVORS[h.template]?.from, FAVORS[h.template]?.to].includes(npc.id),
    );
    if (recent) {
      const memory = document.createElement("p");
      memory.className = "street-relation";
      memory.textContent =
        FAVORS[recent.template].to === npc.id
          ? FAVORS[recent.template].thanks
          : "Việc hôm trước cháu mang giúp đã tới nơi rồi. Cảm ơn Minh nhé!";
      body.append(memory);
    }
    if (!o || !d) return;
    const source = o.status === "available" && d.from === npc.id,
      destination = a && d.to === npc.id;
    if (!source && !destination) return;
    const card = document.createElement("section");
    card.className = "street-favor";
    const title = document.createElement("strong");
    title.textContent = "CHUYỆN NHỎ TRONG PHỐ";
    card.append(title);
    if (global.NobodyJobArt)
      card.append(global.NobodyJobArt.prop(d.prop, d.item));
    const p = document.createElement("p");
    card.append(p);
    body.append(card);
    const button = (label, fn) => card.append(app._makeBtn(label, "", fn));
    const refresh = () => {
      s.saveToStorage();
      app.openNpcDialogue(npc);
      app.refreshAll({ skipAlerts: true });
    };
    if (source) {
      p.textContent =
        d.line +
        " Nếu tiện thì giao trước 18h; đến nơi có thể ăn cùng hoặc nhận 20.000đ đi đường.";
      button("Tiện đường, để cháu mang giúp", () => {
        if (!accept(s, npc.id).ok) return;
        pin(s, d.to);
        app.sound?.playSfx("accept");
        app.closeModal();
        app.refreshAll({ skipAlerts: true });
      });
      button("Hôm nay cháu bận ca làm rồi", () => {
        decline(s, npc.id);
        refresh();
      });
    } else if (a.status === "carrying") {
      p.textContent = `Mang ${d.item} tới rồi. Một việc nhỏ, nhưng người nhận đang chờ.`;
      button(`Gửi ${d.item}`, () => {
        if (deliver(s, npc.id).ok) refresh();
      });
    } else if (a.status === "delivered") {
      p.textContent = d.thanks;
      for (const [choice, label] of [
        ["meal", "Ngồi ăn cùng · +30 Độ no, +4 Tinh thần"],
        ["cash", "Xin nhận 20.000đ để lo ca sau"],
      ])
        button(label, () => {
          if (!claim(s, npc.id, choice).ok) return;
          app.sound?.playSfx("thanks");
          refresh();
        });
    }
  }
  global.NobodyStreetLife = {
    FAVORS,
    ensure,
    offer,
    expire,
    accept,
    deliver,
    claim,
    decline,
    rapport,
    canRest,
    rest,
    recordShift,
    relation,
    greeting,
    hint,
    append,
  };
})(typeof window !== "undefined" ? window : globalThis);
