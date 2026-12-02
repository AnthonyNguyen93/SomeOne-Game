(function (global) {
  'use strict';

  function formatVND(amount) {
    const abs = Math.abs(Math.round(amount || 0));
    return (amount < 0 ? '-' : '') + abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
  }

  const DEBT_ORIGIN = 'Dì Liên ứng 9 triệu tiền mổ cổ tay cho mẹ Minh, rồi cho mượn thêm 6 triệu đóng học phí kỳ đầu. Dì cũng đi vay khoản này. Hẹn cuối tháng bị đổi thành nộp từng kỳ từ ngày 7.';

  function familyMessage(sim) {
    switch (sim.day) {
      case 4: return 'Mẹ nhắn: “Mẹ cầm được bát cơm bằng tay đau rồi. Con ở trên ấy ăn uống thế nào? Hôm nào rảnh gọi mẹ nghe giọng một chút.”';
      case 6:
        return sim.debt > 0
          ? 'Dì Liên nhắn: “Mai đến ngày góp kỳ đầu. Dì cũng lo, nhưng con cứ nói thật với dì nếu còn thiếu. Ăn một bữa nóng trước đã.”'
          : 'Dì Liên nhắn: “Dì đã đối chiếu sổ, khoản ấy xong rồi. Tuần này con thu xếp giờ đi học nhé.”';
      case 13: return 'Mẹ gọi: “Mẹ cất tờ giấy báo nhập học trong ngăn tủ. Hôm qua lau tủ lại lấy ra đọc. Con kể mẹ nghe phố con ở đi.”';
      case 20: return 'Dì Liên nhắn: “Hôm nay dì đưa mẹ con đi khám lại. Về qua đầu làng mẹ cứ hỏi không biết Hà Nội có mưa như ở đây không.”';
      case 27: return 'Mẹ nhắn: “Cuối tháng có về thì báo mẹ để mẹ nấu cơm. Chưa về được, gọi một tiếng cũng được con ạ.”';
      default: return null;
    }
  }

  const STORY_BEATS = {
    week1_reminder: {
      id: 'week1_reminder',
      chapter: 'Chương 2 • Hạn Chốt Tuần Đầu',
      title: 'Tiếng Gõ Cửa Nhắc Nợ Ngày 7',
      body: 'Bà Tâm ghé tai dặn nhỏ: ngày mai là Ngày 7 chốt nợ tuần đầu tiên rồi đấy! Nếu chưa nộp đủ 2.000.000đ trong tuần, khoản nợ sẽ cộng thêm 1.000.000đ tiền phạt lãi.\n\n👉 Kiểm tra ngay số còn thiếu ở thanh Nợ phía trên và tới Bảng Tin Sổ Nợ (Khu 1) để nộp kịp!'
    },
    day15_hotpot: {
      id: 'day15_hotpot',
      chapter: 'Chương 3 • Nửa Chặng Đường',
      title: 'Nồi Lẩu Xóm Trọ Đêm Ngày 15',
      body: 'Đã đi được một nửa chặng đường 30 ngày tại Hà Nội. Tối nay mấy anh em thợ hồ và sinh viên cùng dãy trọ góp nhau nồi lẩu nhỏ ngoài sân ngõ. Giữa phố thị bon chen, vẫn còn chút hơi ấm tình người để Minh vững tin cày tiếp.'
    },
    day25_sprint: {
      id: 'day25_sprint',
      chapter: 'Chương 4 • Chặng Nước Rút',
      title: '5 Ngày Cuối Định Đoạt Số Phận',
      body: 'Chỉ còn 5 ngày nữa là đến hạn tổng kết Ngày 30. Nếu đã có tay nghề cao (Pha chế / Shipper / Thợ sửa xe), hãy tận dụng tối đa thời gian nhưng tuyệt đối đừng để kiệt sức hay quá đói!'
    }
  };

  function buildFirstShiftBeat(sim) {
    const clean = sim?.stats?.firstShiftClean !== false;
    const last = sim?.stats?.lastShift;
    const isParking = last?.jobId === 'parking';
    if (clean) {
      return {
        id: 'after_first_shift',
        chapter: 'Chương 1 • Ca Đầu Thuận Lợi',
        title: 'Những Đồng Tiền Đầu Tiên Giữa Phố Lạ',
        body: `Cầm ${formatVND(last?.netMoney || 0)} tiền công ca ${last?.jobName || 'đầu tiên'} trên tay, lưng hơi mỏi nhưng Minh thấy mình hoàn toàn trụ được ở đất này.\n\n👉 ${isParking ? 'Anh Tuấn ở Bãi Xe (Khu 4) vừa dặn lại: nói chuyện với anh ấy một lát trước khi về ngõ nhé!' : 'Ghé Khu 4 Bãi Xe trò chuyện với Anh Tuấn hoặc sang Khu 2 Phố Cổ gặp Chú Hùng để mở thêm việc mới.'}`
      };
    }
    return {
      id: 'after_first_shift',
      chapter: 'Chương 1 • Bài Học Ca Đầu',
      title: 'Vấp Váp Đầu Đời Trên Đất Phố Cổ',
      body: `Ca ${last?.jobName || 'đầu tiên'} gặp sự cố nên tiền công bị trừ còn ${formatVND(last?.netMoney || 0)} — bài học nhớ đời về sự cẩn thận.\n\n👉 ${isParking ? 'Nói chuyện với Anh Tuấn ngay tại Bãi Xe (Khu 4) để nghe anh góp ý và xem anh có việc gì gửi gắm ngày mai không.' : 'Đừng nản! Hãy nói chuyện với Anh Tuấn (Khu 4) hoặc Chú Hùng (Khu 2) để tìm đường gỡ lại.'}`
    };
  }

  function buildFirstDebtBeat(sim) {
    const summary = sim.formatDebtProgressText ? sim.formatDebtProgressText() : `Đã trả ${formatVND(sim.totalDebtPaid)}`;
    return {
      id: 'first_debt_payment',
      chapter: 'Chương 2 • Giữ Chữ Tín',
      title: 'Gạch Bớt Những Con Số Đỏ',
      body: `Khoản tiền đầu tiên đã được gạch khỏi cuốn sổ nợ ở bảng tin đầu ngõ (${summary}).\n\n👉 Nhớ chừa ít nhất ~150.000đ phòng thân ăn uống & tiền trọ mỗi ngày trước khi nộp thêm nợ!`
    };
  }

  function buildWishlistBeat(sim) {
    const wDef = global.NobodyConfig?.OUTFIT_DEFS?.[sim?.flags?.outfitWishlist];
    return {
      id: 'wishlist_story',
      chapter: 'Chương 2 • Mong Ước Đổi Đời',
      title: wDef ? `Ngắm "${wDef.name}" Ở Sạp Cô Lan` : 'Bộ Đồ Mới Ở Sạp Cô Lan',
      body: 'Đứng trước sạp vải nhìn bộ đồ gọn gàng mà trong túi chưa đủ tiền, Minh hơi chạnh lòng nhớ bộ áo lao động sờn vai trên người. Cô Lan cười hiền động viên: "Cứ cày thêm vài ca rồi quay lại, cô giữ phần cho!"'
    };
  }

  function getStoryState(sim) {
    if (!sim) {
      return {
        chapter: 'Chương 1',
        objective: 'Nói chuyện với Bà Tâm hoặc ra Phố Cổ gặp Chú Hùng.',
        zoneHint: 'alley'
      };
    }

    const attempted = Math.max(sim.stats?.shiftsAttempted || 0, sim.stats?.shiftsCompleted || 0);
    const dl = sim.getNextDebtDeadline ? sim.getNextDebtDeadline() : { dueDay: 7, remainingMin: 2000000 };
    const ke = sim.keyErrand || {};

    if (sim.day === 15 && sim.hour >= 18 && sim.hour <= 20 && sim.campaign?.hotpot === 'none') return { chapter: 'Chuyện xóm trọ', objective: 'Tối nay ghé quán phở thăm Chị Hoa trước 20:00.', zoneHint: 'food_street' };
    if (sim.canStartFinale?.()) return { chapter: 'Tuần cuối • Một chỗ đứng', objective: 'Ghé Chị Hoa để nhận chuyến giao bếp cho quán mới trước ngày 30.', zoneHint: 'food_street' };
    if (sim.campaign?.broth.repair === 'available' && sim.day > sim.campaign.broth.completedDay && sim.hour <= 10) return { chapter: 'Sửa lời hẹn lỡ', objective: 'Ghé Chị Hoa trước hoặc đúng 10:00, rửa nồi 1h giúp chị để hàn gắn chuyến giao lỡ.', zoneHint: 'food_street' };
    if (sim.debt <= 0) {
      const chapter = 'Sạch nợ · Gây dựng cuộc sống';
      if (sim.vehicle !== 'owned_bike') {
        return { chapter, objective: 'Tích lũy mua Wave chính chủ ở Trạm Shipper. Có xe và bằng nghề, hỏi Chị Hoa về chuyến giao cho quán mới.', zoneHint: 'market' };
      }
      if (sim.money < 5000000 || !sim.campaign?.homeSupport) {
        return { chapter, objective: `Dành quỹ 5.000.000đ (${formatVND(sim.money)} đang có) và xem mục gửi tiền tái khám cho mẹ ở phòng trọ.`, zoneHint: 'alley' };
      }
      return { chapter, objective: 'Đổi lên trọ bậc 2 để ổn định chỗ ở, hoặc giữ 12.000.000đ tới cuối ngày 30. Tuần cuối ghé hỏi Chị Hoa về quán mới.', zoneHint: 'alley' };
    }
    if (ke.status === 'accepted' && sim.day === ke.dueDay && sim.hour < 10) {
      return {
        chapter: 'Cuộc Hẹn Sáng Nay',
        objective: 'Trước 10:00: Sang Khu 3 gặp Chị Hoa (Quán Phở) giao chùm chìa khóa nhận 40.000đ.',
        zoneHint: 'food_street'
      };
    }
    if (sim.campaign?.debtArc?.extension && sim.debt > 0) {
      return { chapter: 'Một kỳ hẹn mới', objective: `Bà Tâm làm chứng cho phần nợ ${formatVND(sim.debt)} đến ngày 37. Có thể nộp thêm tại Sổ nợ đầu ngõ.`, zoneHint: 'alley' };
    }
    if (sim.day >= 25) {
      return {
        chapter: 'Chương 4 • Nước Rút',
        objective: `Còn ${30 - sim.day + 1} ngày để trả dứt ${formatVND(sim.debt)} tại Sổ Nợ Khu 1.`,
        zoneHint: 'alley'
      };
    }
    if (attempted === 0 && (sim.talkedNpcsToday || []).length === 0) {
      return {
        chapter: 'Chương 1 • Ngày Đầu',
        objective: 'Hỏi Bà Tâm về việc làm đầu tiên, hoặc mở bản đồ sang Phố Bãi Xe thử trông xe.',
        zoneHint: 'alley'
      };
    }
    if (attempted === 0) {
      return {
        chapter: 'Chương 1 • Khởi Nghiệp',
        objective: 'Sang Khu 4 (Bãi Xe) hoặc Khu 5 (Công Trường) hoàn thành ca làm đầu tiên.',
        zoneHint: 'parking_office'
      };
    }
    if (sim.canOfferKeyErrand?.()) {
      return {
        chapter: 'Chương 1 • Gặp Anh Tuấn',
        objective: 'Nói chuyện với Anh Tuấn ở Bãi Xe (Khu 4) — anh đang có việc cần gửi gắm sáng mai.',
        zoneHint: 'parking_office'
      };
    }
    if (sim.totalDebtPaid < 500000) {
      return {
        chapter: 'Chương 2 • Từng Đồng Lẻ',
        objective: `${sim.formatDebtProgressText()} (Hạn kỳ Ngày ${dl.dueDay} ở Sổ Nợ Khu 1).`,
        zoneHint: 'alley'
      };
    }
    if (!sim.certificates?.barista && !sim.certificates?.delivery && !sim.certificates?.repair) {
      return {
        chapter: 'Chương 3 • Lên Tay Nghề',
        objective: 'Tắm sạch & sang Khu 3 / Khu 6 học chứng chỉ Pha chế (150.000đ) hoặc Shipper để mở khóa nghề mới.',
        zoneHint: 'market'
      };
    }
    return {
      chapter: sim.day >= 15 ? 'Chương 3 • Vững Tay Nghề' : 'Chương 2 • Giữ Nhịp Cày',
      objective: `${sim.formatDebtProgressText()} (Kỳ Ngày ${dl.dueDay}).`,
      zoneHint: 'alley'
    };
  }

  function checkPendingStoryBeat(sim) {
    if (!sim || !sim.flags) return null;
    if (!Array.isArray(sim.flags.seenStories)) sim.flags.seenStories = [];
    const seen = new Set(sim.flags.seenStories);

    if (Math.max(sim.stats?.shiftsAttempted || 0, sim.stats?.shiftsCompleted || 0) >= 1 && !seen.has('after_first_shift')) {
      return buildFirstShiftBeat(sim);
    }
    if (sim.flags.outfitWishlist && !seen.has('wishlist_story')) {
      return buildWishlistBeat(sim);
    }
    if (sim.totalDebtPaid > 0 && !seen.has('first_debt_payment')) {
      return buildFirstDebtBeat(sim);
    }
    if (sim.day === 6 && sim.debt > 0 && sim.weeklyPaid < 2000000 && !seen.has('week1_reminder')) {
      return STORY_BEATS.week1_reminder;
    }
    if (sim.day === 15 && sim.hour >= 18 && sim.hour <= 20 && sim.campaign?.hotpot === 'none' && !seen.has('day15_hotpot')) {
      return STORY_BEATS.day15_hotpot;
    }
    if (sim.day === 25 && !seen.has('day25_sprint')) {
      return sim.debt > 0 ? STORY_BEATS.day25_sprint : { ...STORY_BEATS.day25_sprint, title: 'Sạch nợ, còn người để ghé thăm', body: 'Chị Hoa nhắn: Đã nhẹ gánh rồi thì ghé chị, quán mới còn thiếu chuyến giao bếp. Có tay lái và xe máy, mình làm cùng một việc trước ngày 30 nhé.' };
    }
    return null;
  }

  global.HanoiStory = {
    DEBT_ORIGIN,
    familyMessage,
    STORY_BEATS,
    getStoryState,
    checkPendingStoryBeat
  };
})(typeof window !== 'undefined' ? window : globalThis);
