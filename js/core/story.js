(function (global) {
  'use strict';

  const OPENING_SLIDES = [
    {
      tag: 'Mở Đầu — Đêm Mưa Bến Xe',
      title: 'Từ Quê Ra Phố Cổ Tay Trắng',
      body: 'Minh rời quê lên Hà Nội chỉ còn đúng 350.000đ nhàu nát trong túi và tờ giấy nợ 15.000.000đ cho gia đình. Chủ nợ cho đúng 30 ngày — cứ mỗi cuối tuần (Ngày 7, 14, 21) phải nộp tối thiểu 2.000.000đ.'
    },
    {
      tag: 'Chốn Nương Thân — Ngõ Trọ Bà Tâm',
      title: 'Từng Bữa Cơm, Từng Giọt Mồ Hôi',
      body: 'May mắn gặp Bà Tâm thương tình cho thuê tạm giường tầng giá 35.000đ/đêm trong ngõ sâu. Muốn trụ lại, Minh phải giữ Thể lực, Độ no, Tinh thần và sự Sạch sẽ — nếu kiệt sức hay quá đói, cơ thể sẽ không thể làm việc tiếp.'
    },
    {
      tag: 'Hướng Đi Sống Còn',
      title: 'Từ Phố Cổ Đi Lên Bằng Đôi Tay',
      body: 'Hãy bắt đầu bằng việc hỏi thăm Bà Tâm ngay tại Ngõ Trọ hoặc ra Mặt Phố Cổ gặp Chú Hùng, nhận những ca làm tay chân đầu tiên ở Bãi Xe (Khu 4) hay Công Trường (Khu 5), rồi tích tiền sắm đồ, học nghề để đổi đời!'
    }
  ];

  const STORY_BEATS = {
    after_first_shift: {
      id: 'after_first_shift',
      chapter: 'Chương 1 • Đồng Tiền Đổ Mồ Hôi',
      title: 'Những Đồng Tiền Đầu Tiên Giữa Phố Lạ',
      body: 'Cầm tiền công ca đầu tiên trên tay, lưng mỏi nhừ nhưng lòng Minh bỗng nhẹ nhõm hơn một chút. Phố cổ ồn ào và khắc nghiệt, nhưng cứ chăm chỉ thì vẫn còn đường sống.\n\n👉 Gợi ý tiếp theo: Ghé Khu 2 Phố Cổ trò chuyện với Chú Hùng (Trà đá) để nhận nhiệm vụ đầu tiên, hoặc sang Khu 6 Chợ Hôm xem thử tiệm Quần Áo & Chứng chỉ học nghề!'
    },
    wishlist_story: {
      id: 'wishlist_story',
      chapter: 'Chương 2 • Mong Ước Đổi Đời',
      title: 'Bộ Đồ Mới Ở Sạp Cô Lan',
      body: 'Đứng trước sạp vải nhìn bộ đồ gọn gàng mà trong túi chưa đủ tiền, Minh hơi chạnh lòng nhớ bộ áo lao động sờn vai trên người. Cô Lan cười hiền động viên: "Cứ cày thêm vài ca rồi quay lại, cô giữ phần cho!"\n\n👉 Từ nay mục tiêu sắm đồ đã được ghim — quay lại mua được sẽ tăng mạnh Tinh thần & Uy tín!'
    },
    first_debt_payment: {
      id: 'first_debt_payment',
      chapter: 'Chương 2 • Giữ Chữ Tín',
      title: 'Gạch Bớt Những Con Số Đỏ',
      body: 'Khoản tiền đầu tiên đã được gạch khỏi cuốn sổ nợ ở bảng tin đầu ngõ. Tuy chặng đường 15.000.000đ vẫn còn dài, Minh thấy mình không còn là kẻ trốn chạy nữa.\n\n👉 Nhớ cân đối chừa ít nhất ~150.000đ phòng thân ăn uống & tiền trọ mỗi ngày trước khi nộp nợ!'
    },
    week1_reminder: {
      id: 'week1_reminder',
      chapter: 'Chương 2 • Hạn Chốt Tuần Đầu',
      title: 'Tiếng Gõ Cửa Nhắc Nợ Ngày 7',
      body: 'Bà Tâm ghé tai dặn nhỏ: ngày mai là Ngày 7 chốt nợ tuần đầu tiên rồi đấy! Nếu chưa nộp đủ 2.000.000đ trong tuần, bọn đòi nợ sẽ tính thêm 1.000.000đ tiền phạt lãi.\n\n👉 Kiểm tra ngay số còn thiếu ở thanh Nợ phía trên và tới Bảng Tin Sổ Nợ (Khu 1) để nộp kịp!'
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

  function getStoryState(sim) {
    if (!sim) {
      return {
        chapter: 'Chương 1',
        objective: 'Nói chuyện với Bà Tâm hoặc ra Phố Cổ gặp Chú Hùng.',
        zoneHint: 'alley'
      };
    }

    const shifts = sim.stats?.shiftsCompleted || 0;
    const dl = sim.getNextDebtDeadline ? sim.getNextDebtDeadline() : { dueDay: 7, remainingMin: 2000000 };

    if (sim.debt <= 0) {
      return {
        chapter: 'Chương Cuối • Sạch Nợ',
        objective: 'Đã trả hết nợ! Tích lũy thêm tiền, nâng cấp nhà trọ hoặc mua xe trước Ngày 30.',
        zoneHint: 'market'
      };
    }
    if (sim.day >= 25) {
      return {
        chapter: 'Chương 4 • Nước Rút',
        objective: `Còn ${30 - sim.day + 1} ngày để trả dứt ${Math.round(sim.debt / 1000).toLocaleString('vi-VN')}k tại Sổ Nợ Khu 1.`,
        zoneHint: 'market'
      };
    }
    if (shifts === 0 && (sim.talkedNpcsToday || []).length === 0) {
      return {
        chapter: 'Chương 1 • Ngày Đầu',
        objective: 'Click vào Bà Tâm (cạnh bảng tin) hỏi đường, rồi làm ca đầu tiên ở Khu 4/5.',
        zoneHint: 'alley'
      };
    }
    if (shifts === 0) {
      return {
        chapter: 'Chương 1 • Khởi Nghiệp',
        objective: 'Sang Khu 4 (Bãi Xe) hoặc Khu 5 (Công Trường) hoàn thành ca làm đầu tiên.',
        zoneHint: 'parking_office'
      };
    }
    if (sim.totalDebtPaid < 500000) {
      return {
        chapter: 'Chương 2 • Từng Đồng Lẻ',
        objective: `Kiếm tiền và tới Sổ Nợ (Khu 1) trả khoản nợ đầu tiên (Mốc Ngày ${dl.dueDay}: thiếu ${Math.round(dl.remainingMin / 1000).toLocaleString('vi-VN')}k).`,
        zoneHint: 'alley'
      };
    }
    if (!sim.certificates?.barista && !sim.certificates?.delivery && !sim.certificates?.repair) {
      return {
        chapter: 'Chương 3 • Lên Tay Nghề',
        objective: 'Tắm sạch & sang Khu 3 / Khu 6 học chứng chỉ Pha chế (150k) hoặc Shipper để lương cao hơn.',
        zoneHint: 'market'
      };
    }
    return {
      chapter: sim.day >= 15 ? 'Chương 3 • Vững Tay Nghề' : 'Chương 2 • Giữ Nhịp Cày',
      objective: `Mốc Ngày ${dl.dueDay}: ${dl.remainingMin > 0 ? `cần nộp thêm ${Math.round(dl.remainingMin / 1000).toLocaleString('vi-VN')}k` : 'đã đủ chỉ tiêu tuần! Tiếp tục gom tiền trả gốc.'}`,
      zoneHint: 'alley'
    };
  }

  function checkPendingStoryBeat(sim) {
    if (!sim || !sim.flags) return null;
    if (!Array.isArray(sim.flags.seenStories)) sim.flags.seenStories = [];
    const seen = new Set(sim.flags.seenStories);

    if ((sim.stats?.shiftsCompleted || 0) >= 1 && !seen.has('after_first_shift')) {
      return STORY_BEATS.after_first_shift;
    }
    if (sim.flags.outfitWishlist && !seen.has('wishlist_story')) {
      return STORY_BEATS.wishlist_story;
    }
    if (sim.totalDebtPaid > 0 && !seen.has('first_debt_payment')) {
      return STORY_BEATS.first_debt_payment;
    }
    if (sim.day === 6 && sim.debt > 0 && sim.weeklyPaid < 2000000 && !seen.has('week1_reminder')) {
      return STORY_BEATS.week1_reminder;
    }
    if (sim.day === 15 && !seen.has('day15_hotpot')) {
      return STORY_BEATS.day15_hotpot;
    }
    if (sim.day === 25 && sim.debt > 0 && !seen.has('day25_sprint')) {
      return STORY_BEATS.day25_sprint;
    }
    return null;
  }

  global.HanoiStory = {
    OPENING_SLIDES,
    STORY_BEATS,
    getStoryState,
    checkPendingStoryBeat
  };
})(typeof window !== 'undefined' ? window : globalThis);
