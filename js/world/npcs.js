(function (global) {
  "use strict";

  const NAMED_NPCS = {
    ba_tam: {
      id: "ba_tam",
      zoneId: "alley",
      name: "Bà Tâm (Chủ trọ)",
      role: "Chủ xóm trọ ngõ sâu",
      x: 785,
      spriteIdx: 1,
      tint: { r: 78, g: 82, b: 98, strength: 0.55 },
      topics: {
        work: "Hồi mới lên bà cũng hỏi việc từng cửa. Cháu thử một lượt ở bãi xe bên phố văn phòng trước, quen mặt quen vé rồi hãy nhận ca.",
        life: "Bể nước là của cả dãy. Cháu cứ giặt bộ áo ở đấy rồi đem phơi, áo sạch xin việc quán ăn cũng dễ nói chuyện hơn.",
        story: "Hồi cái ngõ còn hay ngập, nhà nào kê giường cao thì nhường một góc cho người về muộn. Giờ bà vẫn để đèn ngoài cửa.",
      },
    },
    chu_hung: {
      id: "chu_hung",
      zoneId: "street",
      name: "Chú Hùng (Trà đá)",
      role: "Thổ địa Mặt Phố Cổ",
      x: 375,
      spriteIdx: 0,
      tint: null,
      topics: {
        work: "Chú từng rửa cốc ở quán này cả tháng mới pha được ấm trà vừa ý khách. Muốn học pha chế hay sửa xe, sang đầu chợ hỏi người ta cho xem việc trước.",
        life: "Cốc trà năm nghìn để ngồi nghỉ chân thôi. Chú từng thấy người ta gửi cả tiền cơm vào tờ vé rồi ngồi chờ đến tối.",
        story: "Sáng mở hàng chú để một cái ghế quay ra đầu ngõ. Ngày trước bố chú ngồi đấy, nghe tiếng chân đã biết ai đi làm về.",
      },
    },
    chi_hoa: {
      id: "chi_hoa",
      zoneId: "food_street",
      name: "Chị Hoa (Quán Phở)",
      role: "Chủ quán Phở - Bún Chả",
      x: 410,
      interactionRadius: 68,
      spriteIdx: 1,
      tint: null,
      topics: {
        work: "Lúc quán đông, người bưng bê mà biết nghe khách dặn thì chị yên tâm hơn cả người chạy nhanh. Rèn giao tiếp ở bãi xe rồi ghé chị, nhớ mặc đồ sạch.",
        life: "Em có thể mua ổ bánh mì trứng hai chục ngay bên cạnh. Nếu sắp khuân gạch thì ăn bữa cơm tử tế đã, đừng chỉ uống nước cầm hơi.",
        story: "Hồi mẹ chị còn bán phở, bà nhận ra khách quen qua tiếng kéo ghế. Có người nhiều tháng không ghé, bà vẫn nhớ họ ăn ít hành.",
      },
    },
    anh_tuan: {
      id: "anh_tuan",
      zoneId: "parking_office",
      name: "Anh Tuấn (Trông xe)",
      role: "Tổ trưởng bãi xe văn phòng",
      x: 545,
      spriteIdx: 2,
      tint: null,
      topics: {
        work: "Cậu cứ đối sổ nếu chưa chắc biển xe. Khách có giục cũng kệ, trả đúng người rồi mình mới nói đến tiền thưởng.",
        life: "Tôi từng phát tờ rơi ngoài ngã tư. Nhớ chừa lối cho người ra vào sảnh, bảo vệ nhắc thì đừng cố đứng lại.",
        story: "Trời đổ mưa, ai cũng muốn lấy xe trước. Lúc ấy mới biết xếp gọn một lối dắt từ đầu đỡ cho cả bãi bao nhiêu việc.",
      },
    },
    bac_ba: {
      id: "bac_ba",
      zoneId: "construction",
      name: "Bác Ba (Thợ cả)",
      role: "Cai công trường phố cổ",
      x: 685,
      spriteIdx: 2,
      tint: { r: 128, g: 102, b: 54, strength: 0.6 },
      topics: {
        work: "Mới lên ván thì lấy hai chồng gạch thôi. Chuyến nhẹ làm được tới nơi còn hơn ôm đầy rồi phải nhặt từng viên dưới đất.",
        life: "Tay cứ rát hay lưng còn đau thì báo bác. Nhà thuốc ở đầu chợ nhận băng bó, đi sớm hai ngày đầu họ bớt tiền cho.",
        story: "Hồi bằng tuổi cháu, bác giấu cái cổ tay sưng dưới tay áo để khỏi mất ca. Đến lúc không cầm được bay mới hiểu nghỉ một bữa còn rẻ.",
      },
    },
    co_lan: {
      id: "co_lan",
      zoneId: "market",
      name: "Cô Lan (Hàng vải)",
      role: "Chủ sạp Quần áo Chợ Hôm",
      x: 590,
      spriteIdx: 1,
      tint: { r: 58, g: 88, b: 112, strength: 0.55 },
      topics: {
        work: "Đứng quầy cả buổi, cháu chọn cái áo vừa vai trước đã. Mấy bộ cô treo ngoài sạp hợp ca quán ăn và phát tờ rơi, bảng giá ghi rõ từng bộ.",
        life: "Cần mai có áo sạch thì để cô giặt ủi, mười lăm nghìn một lượt. Chỗ nhà thuốc ở bên kia sạp, từ đây nhìn đã thấy biển.",
        story: "Cô còn giữ chiếc áo đầu tiên tự may bằng vải thừa. Lúc mới ra chợ không đủ vải may hai tay giống nhau, vậy mà mặc đi mở hàng cả mùa.",
      },
    },
    cu_kinh: {
      id: "cu_kinh",
      zoneId: "park",
      name: "Cụ Kính (Cờ tướng)",
      role: "Kỳ thủ Bờ Hồ",
      x: 310,
      spriteIdx: 3,
      tint: null,
      topics: {
        work: "Ngồi một ván với ta, chậm tay lại và nghĩ xem đối phương muốn gì. Tập được thói ấy đi làm cũng bớt hấp tấp.",
        life: "Thấy nóng ruột muốn gỡ tiền thì ngồi ghế đá một lúc. Ngày trước ta cũng từng mất cả tiền chợ vì cái ý chơi thêm một ván.",
        story: "Bên hồ có một bác đánh cờ kém mà ngày nào cũng đến. Sau này ta mới biết bác ra để có người hỏi hôm nay đã ăn cơm chưa.",
      },
    },
    be_linh: {
      id: "be_linh",
      zoneId: "night_alley",
      name: "Bé Linh (Tiếp tân)",
      role: "Nhân viên Ngõ Đèn Mờ",
      x: 425,
      spriteIdx: 1,
      tint: null,
      topics: {
        work: "Em đến thay cô ca từ sáu giờ tối. Khách thấy đèn sáng tưởng ai ở đây cũng nhàn, chứ hết ca em còn ghi sổ từng chai rồi mới về.",
        life: "Anh cần nghỉ vai thì có quán tẩm quất, giá ghi ở cửa. Nếu chỉ cần ngồi yên, ghế đầu ngõ vẫn còn, khỏi chi tiền hát.",
        story: "Có chị bên quán hát làm hai ca để gửi tiền về nuôi con. Em nhìn chị đếm từng tờ mới hiểu cuối tháng ai cũng có một khoản đang đợi.",
      },
    },
  };

  const AMBIENT_LOCALS = {
    alley: [
      {
        id: "amb_alley_1",
        sheet: "crowd",
        spriteIdx: 1,
        x: 215,
        facing: 1,
        phases: ["morning", "afternoon"],
        lateNight: false,
        line: "Sáng sớm chịu khó ra bến xe hay bãi xe là có khách ngay đấy.",
      },
      {
        id: "amb_alley_2",
        sheet: "crowd",
        spriteIdx: 3,
        x: 1095,
        facing: -1,
        phases: ["morning", "noon", "afternoon", "evening"],
        lateNight: false,
        line: "Xóm trọ nhỏ nhưng tối về có chỗ ngả lưng là quý lắm rồi.",
      },
    ],
    street: [
      {
        id: "amb_street_1",
        sheet: "crowd",
        spriteIdx: 2,
        x: 220,
        facing: 1,
        phases: ["morning", "noon", "afternoon", "evening"],
        lateNight: false,
        line: "Làm cốc trà đá vỉa hè cho tỉnh táo rồi cày tiếp chú em!",
      },
      {
        id: "amb_street_2",
        sheet: "crowd",
        spriteIdx: 0,
        x: 830,
        facing: -1,
        patrolMin: 745,
        patrolMax: 910,
        speed: 34,
        phases: ["morning", "noon", "afternoon"],
        lateNight: false,
        line: "Xôi sáng bánh khúc đây! Ăn no mới có sức bưng bê khuân vác chứ.",
      },
      {
        id: "amb_street_3",
        sheet: "crowd",
        spriteIdx: 3,
        x: 1155,
        facing: -1,
        phases: ["morning", "afternoon", "evening"],
        lateNight: true,
        line: "Phố cổ đêm muộn vắng người hơn hẳn, giữ sức mai cày tiếp nhé.",
      },
    ],
    food_street: [
      {
        id: "amb_food_1",
        sheet: "crowd",
        spriteIdx: 1,
        x: 145,
        facing: 1,
        phases: ["morning", "noon", "evening"],
        lateNight: false,
        line: "Quán phở chị Hoa sáng trưa đều đông khách, làm bưng bê quen tay lương khá lắm.",
      },
      {
        id: "amb_food_2",
        sheet: "crowd",
        spriteIdx: 0,
        x: 545,
        facing: 1,
        patrolMin: 500,
        patrolMax: 605,
        speed: 28,
        phases: ["morning", "noon", "afternoon"],
        lateNight: false,
        line: "Bánh mì nóng giòn 20 nghìn một ổ, ăn vội chạy ca chiều rất tiện.",
      },
      {
        id: "amb_food_3",
        sheet: "crowd",
        spriteIdx: 3,
        x: 845,
        facing: 1,
        phases: ["noon", "afternoon", "evening"],
        lateNight: true,
        line: "Tối lên đèn tiệm trà sữa bên này ấm cúng hẳn, nhớ mặc đồ sạch sẽ vào xin làm nhé.",
      },
    ],
    parking_office: [
      {
        id: "amb_park_1",
        sheet: "crowd",
        spriteIdx: 2,
        x: 185,
        facing: 1,
        phases: ["morning", "afternoon"],
        lateNight: false,
        line: "Gửi xe cẩn thận, chiều tan tầm mọi người ra lấy xe đông lắm.",
      },
      {
        id: "amb_park_2",
        sheet: "crowd",
        spriteIdx: 1,
        x: 725,
        facing: 1,
        patrolMin: 665,
        patrolMax: 815,
        speed: 38,
        phases: ["morning", "noon", "afternoon"],
        lateNight: false,
        line: "Dân văn phòng giờ nghỉ trưa xuống đông lắm, phát tờ rơi nhớ né ông bảo vệ ra!",
      },
      {
        id: "amb_park_3",
        sheet: "crowd",
        spriteIdx: 3,
        x: 1110,
        facing: -1,
        phases: ["morning", "afternoon", "evening"],
        lateNight: false,
        line: "Mỗi ngày một cố gắng, ở Hà Nội ai cũng phải bươn chải cả.",
      },
    ],
    construction: [
      {
        id: "amb_const_1",
        sheet: "crowd",
        spriteIdx: 2,
        x: 205,
        facing: 1,
        phases: ["morning", "noon", "afternoon"],
        lateNight: false,
        line: "Làm phụ hồ nặng nhọc nhưng tiền công tươi rói, nhớ ăn cơm đầy đủ kẻo tụt sức.",
      },
      {
        id: "amb_const_2",
        sheet: "crowd",
        spriteIdx: 0,
        x: 825,
        facing: -1,
        phases: ["morning", "afternoon", "evening"],
        lateNight: false,
        line: "Bìa carton với lon nhôm dạo này thu mua được giá phết đấy.",
      },
    ],
    market: [
      {
        id: "amb_mkt_1",
        sheet: "crowd",
        spriteIdx: 0,
        x: 365,
        facing: 1,
        phases: ["morning", "noon", "afternoon"],
        lateNight: false,
        line: "Chợ Hôm cái gì cũng có, từ quần áo mới tới thuốc thang.",
      },
      {
        id: "amb_mkt_2",
        sheet: "crowd",
        spriteIdx: 3,
        x: 660,
        facing: -1,
        patrolMin: 635,
        patrolMax: 705,
        speed: 26,
        phases: ["morning", "afternoon", "evening"],
        lateNight: false,
        line: "Sạp Cô Lan bán đồ vừa túi tiền mà mặc đi làm dịch vụ nhìn sáng sủa hẳn.",
      },
      {
        id: "amb_mkt_3",
        sheet: "crowd",
        spriteIdx: 1,
        x: 920,
        facing: -1,
        phases: ["noon", "afternoon", "evening"],
        lateNight: true,
        line: "Chạy Shipper quanh 36 phố phường quen đường rồi kiếm tiền nhanh lắm.",
      },
    ],
    park: [
      {
        id: "amb_pk_1",
        sheet: "crowd",
        spriteIdx: 3,
        x: 105,
        facing: 1,
        phases: ["morning", "afternoon", "evening"],
        lateNight: true,
        line: "Gió hồ thổi mát rượi, căng thẳng quá cứ ra đây ngồi hít thở một lát.",
      },
      {
        id: "amb_pk_2",
        sheet: "crowd",
        spriteIdx: 1,
        x: 645,
        facing: 1,
        patrolMin: 590,
        patrolMax: 745,
        speed: 35,
        phases: ["morning", "noon", "afternoon"],
        lateNight: false,
        line: "Chiều nào các cụ cũng ra đây đánh cờ tướng, ngồi xem học lỏm được khối nước hay.",
      },
      {
        id: "amb_pk_3",
        sheet: "crowd",
        spriteIdx: 2,
        x: 995,
        facing: -1,
        phases: ["afternoon", "evening"],
        lateNight: false,
        line: "Sạp ném vòng với sới bầu cua chỉ nên giải trí vui thôi, đừng sa đà quá kẻo mất vốn!",
      },
    ],
    night_alley: [
      {
        id: "amb_night_1",
        sheet: "crowd",
        spriteIdx: 2,
        x: 205,
        facing: 1,
        phases: ["morning", "noon", "afternoon", "evening"],
        lateNight: true,
        line: "Tối muộn mới lên đèn, ban ngày con ngõ này đóng cửa im ỉm.",
      },
      {
        id: "amb_night_2",
        sheet: "crowd",
        spriteIdx: 1,
        x: 790,
        facing: -1,
        phases: ["evening"],
        lateNight: true,
        line: "Đêm phố cổ yên tĩnh hơn hẳn, đi thư giãn xong nhớ về trọ ngủ giữ sức mai cày tiếp.",
      },
    ],
  };

  const HOURS = {
    ba_tam: [[6, 22]],
    chu_hung: [[5, 22]],
    chi_hoa: [[6, 22]],
    anh_tuan: [[6, 22]],
    bac_ba: [[6, 18]],
    co_lan: [[7, 20]],
    cu_kinh: [
      [6, 11],
      [15, 21],
    ],
    be_linh: [[18, 24]],
  };
  function getZoneNpcs(zoneId, hour = null) {
    return Object.values(NAMED_NPCS).filter(
      (n) =>
        n.zoneId === zoneId &&
        (hour === null ||
          HOURS[n.id].some(([from, to]) => hour >= from && hour < to)),
    );
  }
  function visitingHint(npc, hour) {
    if (getZoneNpcs(npc.zoneId, hour).some((n) => n.id === npc.id))
      return "Đang ở đây";
    const next = HOURS[npc.id].find(([start]) => start > hour);
    return next
      ? `Quay lại lúc ${String(next[0]).padStart(2, "0")}:00`
      : `Mai ${String(HOURS[npc.id][0][0]).padStart(2, "0")}:00`;
  }

  function getZoneAmbientLocals(zoneId, hour = null) {
    const list = AMBIENT_LOCALS[zoneId] || [];
    if (typeof hour !== "number" || !Number.isFinite(hour)) return list;
    const phaseId =
      hour < 11
        ? "morning"
        : hour < 14
          ? "noon"
          : hour < 18
            ? "afternoon"
            : "evening";
    const isLateNight = hour >= 22;
    return list.filter((loc) => {
      if (isLateNight) return Boolean(loc.lateNight);
      return !Array.isArray(loc.phases) || loc.phases.includes(phaseId);
    });
  }

  function formatVND(amount) {
    const abs = Math.abs(Math.round(amount || 0));
    return (
      (amount < 0 ? "-" : "") +
      abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") +
      "đ"
    );
  }

  /**
   * Builds a concise (<=2 sentences) priority reaction for Bà Tâm, Chú Hùng, Anh Tuấn, or Chị Hoa.
   */
  function buildPersonalNpcReaction(npcId, sim) {
    if (!sim) return null;
    const dl = sim.getNextDebtDeadline
      ? sim.getNextDebtDeadline()
      : { dueDay: 7, remainingMin: 2000000 };
    const debtText = sim.formatDebtProgressText
      ? sim.formatDebtProgressText()
      : `Đã trả ${formatVND(sim.totalDebtPaid)}`;

    if (npcId === "ba_tam") {
      if (sim.debt === 0 && sim.lodgingTier < 2 && !sim.statuses?.injured)
        return "Sổ nợ khép rồi, cháu tính chỗ ở lâu dài đi. Lên trọ bậc 2 nghỉ khỏe hơn, miễn để lại đủ tiền ăn và đi học.";
      if ((sim.statuses?.injured || 0) > 0 || sim.health <= 45) {
        return "Ơ, cháu chống tay vào tường thế kia, lưng đau lắm à? Vào ngồi đi, bà rót chén nước ấm rồi mình tính.";
      }
      if (sim.hunger <= 35) {
        return "Mặt mày xanh xao thế kia là bụng đói lả rồi đấy! Ghé ngay Quán Cơm Bình Dân ở Mặt Phố Cổ (Khu 2) làm suất cơm nóng lấy sức đi!";
      }
      if ((sim.stats?.shiftsAttempted || 0) >= 1) {
        return "Chịu khó lăn lộn kiếm tiền thế là quý rồi, nhớ giữ sức và tắm giặt trước khi xin việc quán ăn. Có mệt thì về ngay phòng trọ ngả lưng một lát!";
      }
      return "Ngõ tuy cũ nhưng có chỗ che mưa nắng giá 35.000đ/đêm là ổn định rồi. Mới tới cứ sang Bãi Xe Khu 4 tập thử một lượt rồi nhận ca đầu tiên nhé!";
    }

    if (npcId === "chu_hung") {
      if (
        sim.keyErrand?.status === "accepted" &&
        sim.day <= sim.keyErrand.dueDay
      ) {
        return "Nghe nói cậu vừa nhận lời mai đưa chùm chìa khóa cho chị Hoa hộ anh Tuấn à? Giữ đúng hẹn trước 10:00 sáng mai để lấy uy tín đầu phố nhé!";
      }
      if (sim.quests?.chu_hung_trust === "active") {
        return `Lời hứa "Chữ Tín Đầu Phố" ta vẫn nhớ: ${debtText} · Uy tín ${sim.reputation}/14. Đủ mốc qua đây ta lì xì mở hàng!`;
      }
      if ((sim.totalDebtPaid || 0) > 0) {
        return `Ta nhớ rõ cậu đã trả được ${formatVND(sim.totalDebtPaid)} tiền nợ rồi (${debtText}). Giữ nhịp làm ăn đàng hoàng thì chủ nợ không làm khó nổi đâu!`;
      }
      return `Ngồi nghỉ uống chút nước đã cháu. Chuyện làm ăn cứ từng bước; khi cần chú nhắc giúp lịch sổ nợ (${debtText}), còn muốn hỏi đường thì cứ hỏi nhé.`;
    }

    if (npcId === "chi_hoa") {
      const b = sim.campaign?.broth;
      if (sim.campaign?.finale.status === "completed")
        return "Bếp quán mới đã lắp xong nhờ chuyến em giao. Mai ghé nhé, chị giữ một chỗ cho em.";
      if (sim.campaign?.finale.status === "missed")
        return "Bếp tới chưa kịp nên chị phải lùi buổi mở quán. Chị vẫn nhớ em đã tới giúp.";
      if (sim.day >= 16 && sim.campaign?.hotpot === "stay")
        return "Tối ngày 15 em ngồi cùng nồi lẩu, xóm trọ vui hẳn. Rảnh lại ghé chị trước ca sáng nhé.";
      if (sim.day >= 16 && sim.campaign?.hotpot === "work")
        return "Hôm nồi lẩu em chọn đi làm, chị có để phần. Đừng để những ca kiếm sống làm mình quên ăn nhé.";
      if (b?.repair === "done")
        return "Em đã quay lại rửa nồi một giờ dù không có công. Chuyện lỡ chuyến cũ, chị bỏ qua rồi.";
      if (b?.status === "ontime")
        return "Nồi nước dùng em mang tới kịp, khách không phải chờ mở hàng. Lần sau chị còn nhờ em nữa.";
      if (b?.status === "late")
        return "Nồi nước dùng có tới nhưng muộn, chị phải xin lỗi khách. Sáng hôm sau ghé trước 10:00 giúp chị rửa nồi một giờ nhé.";
      if (b?.status === "partial")
        return "Còn một điểm chưa giao nên chị phải nhờ hàng bên. Sáng hôm sau ghé trước 10:00 rửa nồi giúp chị để mình làm lại nhé.";
      if (b?.status === "declined")
        return "Em đã nói rõ không nhận chuyến, chị nhờ người khác rồi. Khi rảnh vẫn ghé quán nhé.";
      if (sim.keyErrand?.status === "missed")
        return "Hôm hẹn chìa khóa chị đã đợi rồi phải nhờ người khác. Còn giữ thì mang trả giúp chị nhé.";
      return sim.hour < 11
        ? "Nồi nước vừa sôi. Em ngồi trong hiên đợi chị vớt bọt rồi mình nói chuyện nhé."
        : "Qua giờ đông rồi, chị mới kịp ngồi xuống. Em hôm nay chạy được mấy việc?";
    }

    if (npcId === "anh_tuan") {
      if (
        sim.stats?.lastShift?.jobId === "parking" &&
        sim.stats.lastShift.day === sim.day
      ) {
        const report = {
          mistake:
            "Ca vừa rồi có xe trầy do giao nhầm, tiền đền 90.000đ đã nằm trên phiếu.",
          timeout:
            "Ca vừa rồi khách bỏ lượt vì hết giờ: giảm công, không thiệt hại thì không đền.",
          checked:
            "Ca vừa rồi cậu tra sổ rồi trả đúng; lượt ấy không thưởng tốc độ nhưng an toàn.",
          clean: "Ca vừa rồi cậu trả xe đúng trực tiếp, khách rất hài lòng.",
        }[sim.stats.lastParkingOutcome];
        const career =
          sim.quests?.anh_tuan_wheel === "claimed"
            ? "Thưởng Tay Lái 300.000đ đã nhận, có Wave chính chủ thì thử đơn riêng nhé."
            : sim.certificates?.delivery
              ? "Cậu đã có bằng Shipper, đủ Vận hành 15 và có xe thì nhận chuyến, không đóng học phí lại."
              : `Muốn lên Shipper thì học bằng ${formatVND(global.NobodyConfig.CERTIFICATES.delivery.cost)}, đủ Vận hành 15 và có xe; trước mắt mai có việc giao chìa nếu cậu rảnh.`;
        if (report) return report + " " + career;
      }

      if (sim.quests?.anh_tuan_wheel === "claimed")
        return "Thưởng tay lái tôi đã gửi đủ 300.000đ rồi nhé. Có Wave chính chủ thì gặp tôi nhận chuyến riêng, thêm 50.000đ mỗi ngày.";
      if ((sim.stats?.jobCounts?.shipper || 0) > 0)
        return "Cậu đã giao được chuyến sạch rồi! Nhận nhiệm vụ Tay Lái và lĩnh thưởng một lần ở đây nhé.";
      if (sim.certificates?.delivery)
        return `Đã có bằng rồi, không cần đóng học phí nữa. Vận hành ${sim.skills.logistics}/15; ${sim.hasBike() ? "có xe rồi, đủ điều kiện thì nhận chuyến" : "thuê hoặc mua xe ở trạm để nhận chuyến"}.`;
      if (sim.keyErrand?.status === "completed_ontime")
        return "Chị Hoa bảo cậu giao chìa đúng hẹn. Tôi tin cậu giữ lời; khi đủ tay nghề thì thử chuyến Shipper.";
      if (
        sim.keyErrand?.status === "completed_late" ||
        sim.keyErrand?.status === "missed"
      )
        return "Lời hẹn chìa khóa hôm ấy lỡ rồi, nhớ ghé Chị Hoa trả lại. Ca mới vẫn có chỗ cho người chịu sửa sai.";
      if (sim.stats?.lastParkingOutcome === "timeout")
        return "Khách vừa đợi hết giờ nên bỏ lượt: công giảm, không trầy xe thì không đền. Lần sau tra sổ sớm và đọc kỹ rồi trả nhé.";
      if (sim.stats?.lastParkingOutcome === "checked")
        return "Ca vừa rồi cậu tra sổ rồi trả đúng, an toàn là được. Lượt tra sổ không có thưởng tốc độ, nhưng không phải đền.";

      if (
        sim.keyErrand?.status === "declined" &&
        sim.day > sim.keyErrand.declinedDay
      ) {
        return "Hôm qua tôi nhờ người khác chạy qua đưa chùm chìa cho chị Hoa rồi, cậu đừng ngại. Cứ lo cày cuốc ổn định, rảnh quay lại bãi xe phụ tôi tiếp!";
      }
      if (sim.stats?.lastParkingOutcome === "mistake") {
        return "Ca trông xe vừa rồi cậu nhầm vé làm trầy xe nên bị trừ tiền đền đấy, lần sau nhớ đọc kỹ số vé phấn nhé. Chăm chỉ sửa sai rồi anh em mình tính tiếp việc khác!";
      }
      if (sim.stats?.lastParkingOutcome === "clean") {
        return `Hôm trước cậu trả xe đúng vé chuẩn từng chiếc một, khách bãi này ưng cái bụng lắm! Quen tay rồi thì cứ qua phụ tôi hoặc học bằng Shipper ở trạm (${formatVND(global.NobodyConfig.CERTIFICATES.delivery.cost)}) nhé!`;
      }
      return "Làm bãi xe văn phòng nhớ đọc đúng số vé phấn kẻo đền 90.000đ oan. Nếu chưa quen, vào bãi bấm tập thử 1 lượt miễn phí trước rồi hãy bấm ca thật!";
    }

    if (sim.statuses?.injured > 0) {
      const concern = {
        co_lan: "Cổ tay còn sưng thì đừng xách túi nặng. Cháu đặt xuống đây, cô gói lại cho nhẹ tay.",
        cu_kinh: "Ngồi xuống chơi với ta một ván. Tay còn đau thì cứ chỉ quân, ta đi hộ.",
        be_linh: "Anh tựa lưng vào ghế nhé. Đau kiểu ấy thì em gọi cốc nước, anh khoan vào tẩm quất."
      };
      if (concern[npcId]) return concern[npcId];
    }
    return NAMED_NPCS[npcId]?.topics.story || null;
  }

  /**
   * Builds context-aware guidance tailored to Minh's current vitals, debt, hygiene, and goals.
   */
  function buildContextualAdvice(npc, sim, cfg) {
    const tips = [];
    const dl = sim.getNextDebtDeadline
      ? sim.getNextDebtDeadline()
      : { dueDay: 7, remainingMin: 2000000 };
    const daysLeft = dl.dueDay - sim.day;

    if ((sim.hygiene ?? 100) < 55) {
      tips.push(
        "🧼 Người đang bẩn (< 55): Về Khu 1 Ngõ Trọ tắm giặt miễn phí ở Bể Nước trước khi xin việc Bưng bê hoặc Pha chế!",
      );
    }
    if (sim.statuses?.gamblerRush > 0) {
      tips.push(
        '🎲 Đang dính "Say máu đỏ đen": Hãy ra Ghế Đá Công Viên (Khu 7) hóng gió để giải tỏa tâm lý!',
      );
    }
    if (sim.health < 40) {
      tips.push(
        "❤️ Sức khỏe dưới 40 không thể đi Phụ hồ — nhớ ăn cơm hoặc mua thuốc bổ ở Khu 6 Chợ.",
      );
    }
    if (daysLeft <= 2 && dl.remainingMin > 0 && sim.debt > 0) {
      tips.push(
        `📅 Sắp chốt nợ Ngày ${dl.dueDay} (còn ${daysLeft} ngày)! Cần trả thêm tối thiểu ${formatVND(dl.remainingMin)} tại Sổ Nợ Khu 1.`,
      );
    }
    if (sim.flags?.outfitWishlist) {
      const wDef = cfg?.OUTFIT_DEFS?.[sim.flags.outfitWishlist];
      if (wDef) {
        if (sim.money >= wDef.cost) {
          tips.push(
            `⭐ Tin vui: Bạn đã đủ tiền mua "${wDef.name}" rồi! Quay lại Sạp Cô Lan (Khu 6 Chợ) để rước về!`,
          );
        } else {
          tips.push(
            `⭐ Mục tiêu: Còn thiếu ${formatVND(wDef.cost - sim.money)} nữa là mua được "${wDef.name}" ở Khu 6 Chợ.`,
          );
        }
      }
    }
    return tips;
  }

  global.HanoiNpcs = {
    NAMED_NPCS,
    AMBIENT_LOCALS,
    getZoneNpcs,
    visitingHint,
    getZoneAmbientLocals,
    buildPersonalNpcReaction,
    buildContextualAdvice,
  };
})(typeof window !== "undefined" ? window : globalThis);
