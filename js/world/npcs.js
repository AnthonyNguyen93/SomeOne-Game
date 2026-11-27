(function (global) {
  'use strict';

  const NAMED_NPCS = {
    ba_tam: {
      id: 'ba_tam',
      zoneId: 'alley',
      name: 'Bà Tâm (Chủ trọ)',
      role: 'Chủ xóm trọ ngõ sâu',
      x: 470,
      patrol: [410, 560],
      colors: { coat: '#6e5248', pants: '#2b2d36', hair: '#4a4a52', skin: '#d8ab8e', hat: null },
      topics: {
        work: 'Mới lên Hà Nội chưa có vốn thì sang Khu 4 Bãi Xe trông xe máy hoặc Khu 5 Công Trường nhặt ve chai kiếm mấy trăm nghìn một ca trước đã.',
        life: 'Nhớ ra Bể Nước giữa ngõ tắm giặt cho sạch sẽ rồi hãy đi xin việc bưng bê hay pha chế kẻo chủ quán đuổi về đấy!',
        story: 'Xóm trọ này toàn sinh viên nghèo với thợ hồ tỉnh lẻ. Đóng trọ 35k/đêm tuy chật nhưng còn hơn ngủ ghế đá ngoài công viên.'
      }
    },
    chu_hung: {
      id: 'chu_hung',
      zoneId: 'street',
      name: 'Chú Hùng (Trà đá)',
      role: 'Thổ địa Mặt Phố Cổ',
      x: 385,
      patrol: [350, 440],
      colors: { coat: '#3c564b', pants: '#2a2e34', hair: '#5c5e66', skin: '#cfa082', hat: '#6d624c' },
      topics: {
        work: 'Muốn lương cao thì bấm [M] sang Khu 6 Chợ học chứng chỉ Pha chế (150k) hoặc Sửa xe, rồi thuê/mua con Wave chạy Shipper.',
        life: 'Trà đá 5k giải khuây thì được, chứ đừng ham Lô Đề quá 19h mà mang cái bệnh "Say máu đỏ đen" vào người nhé cháu!',
        story: 'Phố này từ sáng tới tối tấp nập lắm. Sang bên phải là Phố Ẩm Thực (Khu 3), sang trái là về Ngõ Trọ (Khu 1).'
      }
    },
    chi_hoa: {
      id: 'chi_hoa',
      zoneId: 'food_street',
      name: 'Chị Hoa (Quán Phở)',
      role: 'Chủ quán Phở - Bún Chả',
      x: 425,
      patrol: [340, 520],
      colors: { coat: '#7d3a3a', pants: '#252932', hair: '#1d1c22', skin: '#e0b599', hat: null },
      topics: {
        work: 'Quán chị cần người bưng bê có Giao tiếp >= 12 và người ngợm phải Sạch sẽ (>= 55). Em chịu khó phát tờ rơi/trông xe vài ca rồi qua đây làm!',
        life: 'Đói thì làm ổ bánh mì trứng 20k ngay cạnh quán chị, còn muốn ăn no lâu lấy sức phụ hồ thì quay lại Khu 2 ăn cơm bình dân 35k.',
        story: 'Giờ cao điểm trưa khách gọi Phở Bò, Bún Chả, Nem Rán tới tấp, nhớ ghi kỹ order 3 bàn đừng để vỡ bát nha em.'
      }
    },
    anh_tuan: {
      id: 'anh_tuan',
      zoneId: 'parking_office',
      name: 'Anh Tuấn (Trông xe)',
      role: 'Tổ trưởng bãi xe văn phòng',
      x: 540,
      patrol: [470, 650],
      colors: { coat: '#2b4a70', pants: '#262b33', hair: '#1e1f26', skin: '#d4a384', hat: '#203652' },
      topics: {
        work: 'Làm trông xe ở đây vừa được tiền vừa tăng cả Giao tiếp lẫn Vận hành (để sau mở nghề Shipper). Chú ý nhớ kỹ số vé phấn kẻo đền 90k!',
        life: 'Góc ngã tư bên phải có việc phát tờ rơi, nhớ canh chừng ông Bảo vệ tòa nhà — ổng nhìn thấy là tịch thu tờ rơi mất nửa lương đấy.',
        story: 'Dân văn phòng gửi Wave với Dream kín bãi từ sáng tới chiều, nhìn biển số giống nhau phết nên phải thật tinh mắt.'
      }
    },
    bac_ba: {
      id: 'bac_ba',
      zoneId: 'construction',
      name: 'Bác Ba (Thợ cả)',
      role: 'Cai công trường phố cổ',
      x: 590,
      patrol: [500, 740],
      colors: { coat: '#8a6b2e', pants: '#34363d', hair: '#4a4c54', skin: '#c89678', hat: '#d6a536' },
      topics: {
        work: 'Phụ hồ trả tới 350k+/ca nhưng ngốn 30 Thể lực và làm bẩn người (-22 Sạch sẽ). Nhặt ve chai bên cạnh nhẹ hơn, chỉ cần né mảnh kính với kim tiêm!',
        life: 'Nếu lỡ bị Đứt tay hay Đau lưng, chạy sang Khu 6 Chợ vào Nhà Thuốc băng bó (90k), đừng để chấn thương làm tụt 20% tiền công.',
        story: 'Thân thể là vốn quý nhất cháu ạ, đừng cày quá mà ngất xỉu tốn 180k tiền trạm xá đấy.'
      }
    },
    co_lan: {
      id: 'co_lan',
      zoneId: 'market',
      name: 'Cô Lan (Hàng vải)',
      role: 'Chủ sạp Quần áo Chợ Hôm',
      x: 575,
      patrol: [520, 640],
      colors: { coat: '#634375', pants: '#272932', hair: '#211f26', skin: '#deb295', hat: '#b89f6e' },
      topics: {
        work: 'Mặc Áo Polo (220k) hay Bộ Vest Đổi Đời (1.2M) đi bưng bê, pha chế hoặc phát tờ rơi đều được cộng thêm 10%–18% tiền công đấy cháu!',
        life: 'Ngoài sạp cô cũng nhận giặt ủi thơm tho (15k) và ngay bên phải có Nhà Thuốc lẫn Trạm Shipper thuê xe máy 60k/đêm.',
        story: 'Thích bộ nào mà chưa đủ tiền thì cứ bấm Ngắm thử lấy động lực cày cuốc, khi nào quay lại rước về cô chúc mừng cho!'
      }
    },
    cu_kinh: {
      id: 'cu_kinh',
      zoneId: 'park',
      name: 'Cụ Kính (Cờ tướng)',
      role: 'Kỳ thủ Bờ Hồ',
      x: 340,
      patrol: [260, 420],
      colors: { coat: '#6d6b5e', pants: '#2d3038', hair: '#c8ccd4', skin: '#d8ae90', hat: null },
      topics: {
        work: 'Ngồi đánh cờ với ta tăng Thông minh (+2), lên Thông minh >= 10 biết Soi Cầu Lô Đề và dễ bắt bài lắc bát ở sới Bầu Cua / Tài Xỉu đấy!',
        life: 'Nếu lỡ sa đà đỏ đen mà bị "Say máu đỏ đen", cứ ra Ghế Đá hóng gió hồ là đầu óc thanh thản lại ngay.',
        story: 'Tập xà đơn ở đây miễn phí lại tăng Thể chất để đủ sức đi phụ hồ công trường. Người trẻ có chí là quý lắm.'
      }
    },
    be_linh: {
      id: 'be_linh',
      zoneId: 'night_alley',
      name: 'Bé Linh (Tiếp tân)',
      role: 'Nhân viên Ngõ Đèn Mờ',
      x: 455,
      patrol: [400, 520],
      colors: { coat: '#b53f74', pants: '#231d2b', hair: '#18151d', skin: '#e8bfa4', hat: null },
      topics: {
        work: 'Ngõ này chỉ mở từ 18:00 đến 24:00 thôi anh ơi. Ban ngày cứ đi cày kiếm tiền trả nợ đã nha!',
        life: 'Stress quá thì ghé Tẩm quất thư giãn (180k, hồi +32 Tinh thần) cho khỏe người, chứ đi Karaoke (350k) nhiều dễ bị đồn làm tụt Uy tín lắm.',
        story: 'Ánh đèn hồng tối nhìn vui vậy thôi chứ ai cũng có nỗi niềm mưu sinh cả anh ạ.'
      }
    }
  };

  const AMBIENT_LINES = [
    'Phố cổ giờ này đông vui phết!',
    'Bún chả đầu ngõ thơm nức mũi...',
    'Hôm nay không biết Đề về con gì nhỉ?',
    'Cày cuốc trả nợ từng ngày thôi!',
    'Cẩn thận xe máy qua lại nhé!',
    'Hà Nội mùa này đi dạo Bờ Hồ thích thật.'
  ];

  const AMBIENT_PALETTES = [
    { coat: '#4c5c70', pants: '#242934', skin: '#dbb093', hair: '#1d1d24' },
    { coat: '#6e5a44', pants: '#29292e', skin: '#d2a283', hair: '#2a221c' },
    { coat: '#3f6255', pants: '#22282c', skin: '#e0b599', hair: '#181920' },
    { coat: '#73454d', pants: '#2a242c', skin: '#d9ab8f', hair: '#1f1c24' }
  ];

  function getZoneNpcs(zoneId) {
    return Object.values(NAMED_NPCS).filter((n) => n.zoneId === zoneId);
  }

  /**
   * Builds context-aware guidance tailored to Minh's current vitals, debt, hygiene, and goals.
   */
  function buildContextualAdvice(npc, sim, cfg) {
    const tips = [];
    const dl = sim.getNextDebtDeadline ? sim.getNextDebtDeadline() : { dueDay: 7, remainingMin: 2000000 };
    const daysLeft = dl.dueDay - sim.day;

    if (sim.statuses?.injured > 0) {
      tips.push('⚠️ Chú ý: Bạn đang bị chấn thương (giảm 20% tiền công)! Hãy sang Khu 6 Chợ vào Nhà Thuốc băng bó (90.000đ).');
    }
    if ((sim.hygiene ?? 100) < 55) {
      tips.push('🧼 Người đang bẩn (< 55): Về Khu 1 Ngõ Trọ tắm giặt miễn phí ở Bể Nước trước khi xin việc Bưng bê hoặc Pha chế!');
    }
    if (sim.statuses?.gamblerRush > 0) {
      tips.push('🎲 Đang dính "Say máu đỏ đen": Hãy ra Ghế Đá Công Viên (Khu 7) hóng gió để giải tỏa tâm lý!');
    }
    if (sim.health < 40) {
      tips.push('❤️ Sức khỏe dưới 40 không thể đi Phụ hồ — nhớ ăn cơm hoặc mua thuốc bổ ở Khu 6 Chợ.');
    }
    if (daysLeft <= 2 && dl.remainingMin > 0 && sim.debt > 0) {
      tips.push(`📅 Sắp chốt nợ Ngày ${dl.dueDay} (còn ${daysLeft} ngày)! Cần trả thêm tối thiểu ${Math.round(dl.remainingMin / 1000)}k tại Sổ Nợ Khu 1.`);
    }
    if (sim.flags?.outfitWishlist) {
      const wDef = cfg?.OUTFIT_DEFS?.[sim.flags.outfitWishlist];
      if (wDef) {
        if (sim.money >= wDef.cost) {
          tips.push(`⭐ Tin vui: Bạn đã đủ tiền mua "${wDef.name}" rồi! Quay lại Sạp Cô Lan (Khu 6 Chợ) để rước về!`);
        } else {
          tips.push(`⭐ Mục tiêu: Còn thiếu ${Math.round((wDef.cost - sim.money) / 1000)}k nữa là mua được "${wDef.name}" ở Khu 6 Chợ.`);
        }
      }
    }
    if (tips.length === 0) {
      if ((sim.skills?.logistics || 5) < 15 && !sim.certificates?.delivery) {
        tips.push('💡 Gợi ý thăng tiến: Chăm làm Trông xe máy (Khu 4) để tăng Giao tiếp & Vận hành, rồi học chứng chỉ mở nghề Bưng bê / Shipper!');
      } else if ((sim.skills?.intelligence || 5) < 10) {
        tips.push('💡 Gợi ý: Ra Công Viên Bờ Hồ (Khu 7) đánh cờ với Cụ Kính để nâng Thông minh >= 10, giúp tăng tỷ lệ thắng Lô Đề & Bầu Cua!');
      } else {
        tips.push('👍 Phong độ ổn định! Nhấn [M] để mở Bản Đồ tổng quan chọn tuyến xe buýt/xe máy di chuyển nhanh.');
      }
    }
    return tips;
  }

  function createZonePopulation(zoneWidth) {
    const walkers = [];
    const count = zoneWidth > 1400 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const palette = AMBIENT_PALETTES[i % AMBIENT_PALETTES.length];
      walkers.push({
        id: `amb_${i}`,
        x: 160 + i * Math.floor((zoneWidth - 320) / count),
        dir: i % 2 === 0 ? 1 : -1,
        speed: 44 + (i % 3) * 14,
        anim: Math.random() * 10,
        palette,
        hasConicalHat: i === 1,
        bubbleText: null,
        bubbleTimer: 0
      });
    }

    const traffic = [
      {
        x: 240,
        dir: 1,
        speed: 195,
        kind: 'moto',
        color: '#2c3d4f'
      },
      {
        x: zoneWidth - 180,
        dir: -1,
        speed: 130,
        kind: 'bicycle',
        color: '#5a4332'
      }
    ];

    return { walkers, traffic };
  }

  function stepZonePopulation(pop, npcs, zoneWidth, dt) {
    if (!pop) return;
    for (const w of pop.walkers) {
      w.x += w.dir * w.speed * dt;
      w.anim += dt * 4.5;
      if (w.x < 75) { w.x = 75; w.dir = 1; }
      if (w.x > zoneWidth - 75) { w.x = zoneWidth - 75; w.dir = -1; }
      if (w.bubbleTimer > 0) {
        w.bubbleTimer = Math.max(0, w.bubbleTimer - dt);
        if (w.bubbleTimer === 0) w.bubbleText = null;
      }
    }

    for (const t of pop.traffic) {
      t.x += t.dir * t.speed * dt;
      if (t.dir > 0 && t.x > zoneWidth + 160) t.x = -160;
      if (t.dir < 0 && t.x < -160) t.x = zoneWidth + 160;
    }

    for (const n of npcs || []) {
      if (!n.patrol) continue;
      if (typeof n._x !== 'number') {
        n._x = n.x;
        n._dir = 1;
        n._pause = 1 + Math.random() * 2;
        n._anim = 0;
      }
      if (n._pause > 0) {
        n._pause -= dt;
        continue;
      }
      n._x += n._dir * 26 * dt;
      n._anim += dt * 3.5;
      if (n._x <= n.patrol[0]) {
        n._x = n.patrol[0];
        n._dir = 1;
        n._pause = 2.0 + Math.random() * 2.5;
      } else if (n._x >= n.patrol[1]) {
        n._x = n.patrol[1];
        n._dir = -1;
        n._pause = 2.0 + Math.random() * 2.5;
      }
    }
  }

  function drawPainterlyPerson(ctx, x, footY, opts) {
    const { colors, facing = 1, anim = 0, moving = false, scale = 0.92, hat = null, isNamed = false, highlighted = false } = opts;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(footY));
    ctx.scale(scale * facing, scale);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (highlighted) {
      ctx.strokeStyle = 'rgba(243, 200, 107, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const stride = moving ? Math.sin(anim) * 8 : 0;
    const bob = moving ? Math.abs(Math.sin(anim)) * -2 : 0;
    ctx.translate(0, bob);

    // Legs
    ctx.strokeStyle = '#121318';
    ctx.lineWidth = 1.6;
    ctx.fillStyle = colors.pants || '#2a2d36';
    // Back leg
    ctx.beginPath();
    ctx.roundRect(-7 - stride * 0.5, -62, 10, 58, 3);
    ctx.fill();
    ctx.stroke();
    // Front leg
    ctx.beginPath();
    ctx.roundRect(-1 + stride * 0.5, -62, 10, 58, 3);
    ctx.fill();
    ctx.stroke();

    // Shoes
    ctx.fillStyle = '#1b1c22';
    ctx.fillRect(-9 - stride * 0.5, -6, 14, 6);
    ctx.fillRect(-1 + stride * 0.5, -6, 14, 6);

    // Torso / Jacket
    ctx.fillStyle = colors.coat || '#4e5850';
    ctx.beginPath();
    ctx.roundRect(-15, -118, 30, 58, 6);
    ctx.fill();
    ctx.stroke();

    // Subtle inner shirt collar
    ctx.fillStyle = '#cfd3d8';
    ctx.fillRect(-4, -117, 9, 14);

    // Arm
    ctx.fillStyle = colors.coat || '#4e5850';
    ctx.beginPath();
    ctx.roundRect(-5 - stride * 0.35, -114, 10, 44, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = colors.skin || '#d8ab8e';
    ctx.beginPath();
    ctx.arc(-stride * 0.35, -68, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = colors.skin || '#d8ab8e';
    ctx.beginPath();
    ctx.arc(1, -133, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair
    ctx.fillStyle = colors.hair || '#1c1d24';
    ctx.beginPath();
    ctx.arc(0, -136, 12.8, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    // Face eye dot
    ctx.fillStyle = '#18181c';
    ctx.fillRect(5, -135, 2.5, 2.5);

    // Hat (nón lá or cap)
    if (hat === 'conical' || hat === '#b89f6e') {
      ctx.fillStyle = '#b89f6e';
      ctx.beginPath();
      ctx.moveTo(-22, -138);
      ctx.lineTo(24, -138);
      ctx.lineTo(1, -156);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hat) {
      ctx.fillStyle = hat;
      ctx.beginPath();
      ctx.roundRect(-12, -148, 26, 9, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(4, -142, 14, 3);
    }

    ctx.restore();

    if (isNamed) {
      ctx.save();
      ctx.font = highlighted ? 'bold 12.5px system-ui, sans-serif' : '600 11.5px system-ui, sans-serif';
      const label = `💬 ${opts.name}`;
      const tw = ctx.measureText(label).width + 14;
      const by = Math.round(footY - 165 * scale);
      ctx.fillStyle = highlighted ? 'rgba(28, 24, 16, 0.92)' : 'rgba(16, 18, 25, 0.78)';
      ctx.strokeStyle = highlighted ? '#f3c86b' : 'rgba(229, 184, 105, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x - tw / 2, by, tw, 22, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = highlighted ? '#ffe7a8' : '#e6dcc8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, by + 11);
      ctx.restore();
    }
  }

  function drawTrafficVehicle(ctx, v, footY) {
    ctx.save();
    ctx.translate(Math.round(v.x), Math.round(footY + 34));
    ctx.scale(v.dir, 1);
    ctx.globalAlpha = 0.85;

    // Wheels
    ctx.fillStyle = '#12141a';
    ctx.beginPath();
    ctx.arc(-22, 0, 12, 0, Math.PI * 2);
    ctx.arc(24, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    // Frame
    ctx.fillStyle = v.color || '#2c3d4f';
    if (v.kind === 'moto') {
      ctx.beginPath();
      ctx.roundRect(-24, -22, 46, 14, 5);
      ctx.fill();
      ctx.fillRect(10, -34, 8, 16);
      // Warm headlight beam
      ctx.fillStyle = 'rgba(255, 226, 145, 0.25)';
      ctx.beginPath();
      ctx.moveTo(22, -26);
      ctx.lineTo(88, -36);
      ctx.lineTo(88, -10);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = v.color || '#5a4332';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(0, -18);
      ctx.lineTo(24, 0);
      ctx.moveTo(14, -28);
      ctx.lineTo(24, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSpeechBubble(ctx, x, y, text) {
    if (!text) return;
    ctx.save();
    ctx.font = '12px system-ui, sans-serif';
    const w = Math.min(240, ctx.measureText(text).width + 18);
    ctx.fillStyle = 'rgba(18, 22, 30, 0.92)';
    ctx.strokeStyle = '#e5b869';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 28, w, 24, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5ecd8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y - 16, w - 10);
    ctx.restore();
  }

  global.HanoiNpcs = {
    NAMED_NPCS,
    AMBIENT_LINES,
    getZoneNpcs,
    buildContextualAdvice,
    createZonePopulation,
    stepZonePopulation,
    drawPainterlyPerson,
    drawTrafficVehicle,
    drawSpeechBubble
  };
})(typeof window !== 'undefined' ? window : globalThis);
