(function (global) {
  "use strict";

  const MIN_EXTENSION_PAYMENT = 10000000;
  const FIRST_CALL_DAY = 3;
  const COLLECTOR_DAY = 6;
  const EXTENSION_DAY = 22;
  const OUTDOOR = new Set(["scrap", "flyer", "parking", "mason", "shipper"]);

  const CALL = "debt_call";
  const COLLECTOR = "debt_collector";
  const OVERDUE = "debt_overdue";
  const RAIN = "rain_shift";
  const OFFER = "debt_offer";
  const FILMS = {
    [CALL]: {
      name: "Cuộc gọi của dì Liên",
      picture: "assets/opening/debt-call.webp",
      rain: true,
      place: "Quê nhà · Sau cuộc gọi của mẹ",
      captions: [
        [
          0,
          "Dì Liên: Dì đã giấu con. Mười lăm triệu đó là tiền dì đi vay ngoài, lãi tính theo kỳ.",
        ],
        [
          5.7,
          "Dì cứ nghĩ xin được cả tháng. Người cho vay vừa báo sẽ đến ngõ trọ lấy kỳ đầu vào ngày 7.",
        ],
      ],
      duration: 11.8,
    },
    [COLLECTOR]: {
      name: "Người đợi ở đầu ngõ",
      picture: "assets/opening/collector.webp",
      rain: true,
      place: "Ngõ Trọ · Trước kỳ trả đầu",
      captions: [
        [
          0,
          "Người thu nợ: Tiền có trong túi chưa tính là đã nộp. Ngày 7, 14 và 21, mỗi kỳ đủ hai triệu.",
        ],
        [
          6.2,
          "Bà Tâm: Ta giữ một tờ biên nhận có hai gạch xanh. Dấu đó mới khớp với giấy vay của dì con.",
        ],
        [
          12.4,
          "Minh cất tờ giấy vào sổ ở bảng tin. Cậu sẽ cần đối chiếu đúng dấu nếu muốn xin thêm thời gian.",
        ],
      ],
      duration: 17.7,
      clue: "hai gạch xanh",
    },
    [OVERDUE]: {
      name: "Tiếng gõ cửa sau kỳ trễ",
      picture: "assets/opening/collector.webp",
      rain: true,
      place: "Ngõ Trọ · Sau kỳ trả trễ",
      captions: [
        [
          0,
          "Người thu nợ quay lại đầu ngõ. Kỳ trước nộp thiếu, sổ cộng thêm một triệu tiền lãi.",
        ],
        [
          6,
          "Bà Tâm: Còn một lần nữa trước khi họ dừng thỏa thuận. Nộp kỳ tiếp đúng hẹn và giữ biên nhận.",
        ],
      ],
      duration: 12,
    },
    [RAIN]: {
      name: "Ca làm dưới mưa",
      picture: "assets/opening/rain-shift.webp",
      rain: true,
      place: "Phố cổ · Một buổi mưa",
      captions: [
        [
          0,
          "Anh Tuấn: Mưa rồi, đứng ngoài hao sức hơn. Vé xe nhòe thì mở sổ đối chiếu, đừng đoán.",
        ],
        [
          5.5,
          "Anh chỉ chỗ nền gạch trơn. Bụng đói hoặc chân tay rã rời thì nên ăn và nghỉ trước khi nhận ca.",
        ],
      ],
      duration: 11.5,
    },
    [OFFER]: {
      name: "Một kỳ hẹn mới",
      picture: "assets/opening/debt-offer.webp",
      place: "Ngõ Trọ · Sau kỳ nợ thứ ba",
      captions: [
        [
          0,
          "Dì Liên mang sổ tới. Bà Tâm đối chiếu từng lần Minh đã nộp tiền và xác nhận biên nhận.",
        ],
        [
          5.8,
          "Người thu nợ: Đã nộp ít nhất mười triệu thì tôi cho ghi phần còn lại tới ngày 37. Ký vào sổ trước ngày 30.",
        ],
      ],
      duration: 12,
      clue: "mười triệu",
    },
  };

  function state(sim) {
    return (sim.campaign.debtArc ||= {
      viewed: [],
      verified: false,
      extension: null,
    });
  }

  function canWatch(sim, id) {
    if (id === CALL) return sim.day >= FIRST_CALL_DAY;
    if (id === COLLECTOR)
      return sim.day >= COLLECTOR_DAY && state(sim).viewed.includes(CALL);
    if (id === OVERDUE)
      return sim.flags.overdueStrikes > 0 && sim.debt > 0 && !sim.isGameOver();
    if (id === OFFER)
      return sim.day >= EXTENSION_DAY && state(sim).verified && sim.debt > 0;
    return id === RAIN && sim.weather === "rain";
  }

  function markWatched(sim, id) {
    if (!canWatch(sim, id)) return false;
    const arc = state(sim);
    if (!arc.viewed.includes(id)) arc.viewed.push(id);
    return true;
  }

  function nextFilm(sim) {
    if (sim.debt <= 0) return null;
    return (
      [CALL, COLLECTOR, OVERDUE, OFFER].find(
        (id) => canWatch(sim, id) && !state(sim).viewed.includes(id),
      ) || null
    );
  }

  function verifyReceipt(sim, answer) {
    const arc = state(sim);
    if (!arc.viewed.includes(COLLECTOR) || answer !== "two_blue") return false;
    if (!arc.verified)
      sim.remember(
        "Minh đối chiếu được biên nhận có hai gạch xanh. Bà Tâm đồng ý làm chứng cho các khoản đã nộp.",
      );
    arc.verified = true;
    return true;
  }

  function extensionStatus(sim) {
    const arc = state(sim);
    if (arc.extension)
      return { ok: false, message: "Đã hẹn trả phần còn lại vào ngày 37." };
    if (sim.debt <= 0 || sim.isGameOver())
      return { ok: false, message: "Khoản nợ đã được chốt." };
    if (sim.day < EXTENSION_DAY)
      return { ok: false, message: "Có thể xin giãn hạn từ ngày 22." };
    if (!arc.verified)
      return { ok: false, message: "Cần đối chiếu dấu trên biên nhận trước." };
    if (!arc.viewed.includes(OFFER))
      return {
        ok: false,
        message: "Xem cuộc gặp của dì Liên và Bà Tâm trước khi ký.",
      };
    if (sim.totalDebtPaid < MIN_EXTENSION_PAYMENT)
      return { ok: false, message: "Cần đã nộp ít nhất 10.000.000đ trong sổ." };
    return {
      ok: true,
      message: "Người thu nợ đồng ý cho trả phần còn lại vào ngày 37.",
    };
  }

  function acceptExtension(sim) {
    if (!extensionStatus(sim).ok) return false;
    state(sim).extension = { signedDay: sim.day, dueDay: 37 };
    sim.remember(
      "Bà Tâm làm chứng. Minh và dì Liên ký hẹn mới trả phần còn lại vào ngày 37.",
    );
    return true;
  }

  function conditions(sim, jobId) {
    const job = global.NobodyConfig.JOB_DEFS[jobId];
    if (!job) return { rain: false, extraStamina: 0, restDays: 0 };
    const rain = sim.weather === "rain" && OUTDOOR.has(jobId);
    const extraStamina = rain ? 4 : 0;
    const projection = sim.previewActionOutcome({
      hours: job.hours,
      hungerDelta: -job.hungerCost,
      staminaDelta: -job.staminaCost - extraStamina,
    });
    const lowFuel = sim.hunger <= 32 && projection.projectedHunger < 13;
    const lowStrength =
      sim.stamina <= job.staminaCost + 15 && projection.projectedStamina < 13;
    const restDays =
      lowFuel && lowStrength ? 2 : lowFuel || lowStrength ? 1 : 0;
    return {
      rain,
      extraStamina,
      restDays: rain && restDays ? 2 : restDays,
      injury: ["scrap", "mason", "mechanic", "barista"].includes(jobId)
        ? "cổ tay"
        : "cổ chân",
    };
  }

  const ENDINGS = {
    TURNAROUND_KING: { title: "ĐỔI ĐỜI GIỮA LÒNG HÀ NỘI!", badge: "Vốn tự tay gây dựng", zone: "market", line: "Sổ nợ đã khép. Minh dành được một khoản vốn đủ để lo cho mẹ và bắt đầu tính chuyện lâu dài ở Hà Nội." },
    PROUD_CRAFTSMAN: { title: "THỢ CỨNG TRỤ CỘT PHỐ CỔ!", badge: "Tay nghề vững", zone: "construction", line: "Minh rời ca cuối với cuốn sổ nợ đã gạch hết. Những người từng chỉ việc cho Minh giờ yên tâm giao cho cậu một ca khó." },
    DEBT_FREE_SURVIVOR: { title: "TRẢ SẠCH NỢ — TRỤ LẠI THÀNH CÔNG", badge: "Kịp ngày lên lớp", zone: "alley", line: "Minh cất biên nhận cuối vào chiếc ba lô cũ. Sáng mai cậu có thể đi học mà không còn phải tính kỳ góp kế tiếp." },
    DEBT_EXTENDED: { title: "MỘT KỲ HẸN MỚI (GIA HẠN NGÀY 37)", badge: "Giữ được chỗ học", zone: "alley", line: "Bà Tâm làm chứng cho lịch trả phần còn lại vào ngày 37. Minh vẫn đi học và có thêm thời gian thu xếp công việc." },
    TIME_UP_DEBT: { title: "HẾT HẠN 30 NGÀY", badge: "Sổ nợ còn mở", zone: "street", line: "Ngày cuối khép lại mà khoản nợ vẫn còn. Minh xin bảo lưu một kỳ để cùng mẹ và dì Liên tìm cách lo nốt." },
    DEBT_CRUSHED: { title: "LỠ HAI KỲ TRẢ NỢ", badge: "Hai kỳ góp lỡ hẹn", zone: "night_alley", line: "Người thu nợ quay lại sau kỳ góp thứ hai bị lỡ. Minh rời ngõ sớm hơn dự định, mang cuốn sổ về bàn với dì Liên." },
    HEALTH_COLLAPSE: { title: "KIỆT SỨC NHẬP VIỆN", badge: "Đã quá sức", zone: "alley", line: "Minh không còn đủ sức đứng hết ca. Hành trình dừng lại ở trạm xá, nơi cậu cần hồi phục trước khi nghĩ đến tiền công." },
    MOOD_BURNOUT: { title: "SUY SỤP TINH THẦN", badge: "Một quãng nghỉ", zone: "park", line: "Áp lực ở phố đã quá sức chịu đựng. Minh gọi về nhà, xin một quãng nghỉ để được ở cạnh những người biết lắng nghe." },
  };

  function ending(sim) {
    const key = sim.flags.ending;
    const result = Object.hasOwn(ENDINGS, key) ? ENDINGS[key] : null;
    if (!result) return null;
    const context = sim.isVictory()
      ? sim.flags.overdueStrikes
        ? "Dì Liên nhận biên nhận đã thanh toán cả tiền gốc lẫn lãi phát sinh sau lần lỡ hẹn."
        : "Mẹ nhắn đã đỡ đau tay. Dì Liên cất biên nhận cuối vào ngăn tủ nhà."
      : "";
    return { ...result, context };
  }

  global.NobodyDebtArc = {
    CALL,
    COLLECTOR,
    OVERDUE,
    RAIN,
    OFFER,
    FILMS,
    state,
    canWatch,
    markWatched,
    nextFilm,
    verifyReceipt,
    extensionStatus,
    acceptExtension,
    conditions,
    ENDINGS,
    ending,
  };
})(typeof window !== "undefined" ? window : globalThis);
