(function (global) {
  'use strict';

  const TIER23_JOBS = ['waiter', 'barista', 'shipper', 'mechanic'];

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /**
   * Pure outcome evaluator for Tier-2 & Tier-3 job minigames (unit-testable in Node).
   * Returns { performanceRatio, triggeredRisk, gradeLabel, detail }.
   */
  function computeJobOutcome(jobId, metrics = {}) {
    if (jobId === 'waiter') {
      const served = Math.max(0, metrics.served || 0);
      const total = Math.max(1, metrics.total || 3);
      const mistakes = Math.max(0, metrics.mistakes || 0);
      const avgTimeLeft = Math.max(0, metrics.avgTimeLeft || 0);
      const speedBonus = mistakes === 0 ? Math.min(0.18, avgTimeLeft * 0.03) : 0;
      const ratio = clamp(0.68 + (served / total) * 0.44 + speedBonus - mistakes * 0.08, 0.6, 1.3);
      const triggeredRisk = mistakes > 0;
      return {
        performanceRatio: Number(ratio.toFixed(2)),
        triggeredRisk,
        gradeLabel: triggeredRisk ? 'Nhầm bàn / vỡ bát đền chủ!' : 'Bưng bê thoăn thoắt, khách khen',
        detail: `Phục vụ chuẩn ${served}/${total} bàn${mistakes > 0 ? `, nhầm/đổ ${mistakes} lượt` : ', không vỡ chiếc bát nào'}.`
      };
    }

    if (jobId === 'barista') {
      const completed = Math.max(0, metrics.completed || 0);
      const total = Math.max(1, metrics.total || 3);
      const ruined = Math.max(0, metrics.ruined || 0);
      const timeLeft = Math.max(0, metrics.timeLeft || 0);
      const speedBonus = ruined === 0 && completed === total ? Math.min(0.18, timeLeft * 0.015) : 0;
      const ratio = clamp(0.68 + (completed / total) * 0.44 + speedBonus - ruined * 0.08, 0.6, 1.3);
      const triggeredRisk = ruined > 0 || completed < total;
      return {
        performanceRatio: Number(ratio.toFixed(2)),
        triggeredRisk,
        gradeLabel: triggeredRisk ? 'Pha sai công thức bị trừ nguyên liệu!' : 'Chuẩn vị phố cổ, khách tip thêm',
        detail: `Ra đồ chuẩn ${completed}/${total} ly${ruined > 0 ? `, pha hỏng ${ruined} ly` : ''}.`
      };
    }

    if (jobId === 'shipper') {
      const delivered = Math.max(0, metrics.delivered || 0);
      const target = Math.max(1, metrics.target || 2);
      const jamHits = Math.max(0, metrics.jamHits || 0);
      const timeLeft = Math.max(0, metrics.timeLeft || 0);
      const late = delivered < target;
      const speedBonus = !late ? Math.min(0.2, timeLeft * 0.016) : 0;
      const ratio = clamp(0.68 + (delivered / target) * 0.42 + speedBonus - jamHits * 0.04, 0.6, 1.3);
      return {
        performanceRatio: Number(ratio.toFixed(2)),
        triggeredRisk: late,
        gradeLabel: late ? 'Trễ đơn bị khách bom hàng!' : 'Ship thần tốc xuyên 36 phố phường',
        detail: `Giao thành công ${delivered}/${target} đơn${jamHits > 0 ? `, dính kẹt xe ${jamHits} lần` : ', né tắc đường mượt mà'}.`
      };
    }

    if (jobId === 'mechanic') {
      const fixed = Math.max(0, metrics.fixed || 0);
      const total = Math.max(1, metrics.total || 2);
      const wrongSteps = Math.max(0, metrics.wrongSteps || 0);
      const timeLeft = Math.max(0, metrics.timeLeft || 0);
      const speedBonus = wrongSteps === 0 && fixed === total ? Math.min(0.18, timeLeft * 0.014) : 0;
      const ratio = clamp(0.68 + (fixed / total) * 0.44 + speedBonus - wrongSteps * 0.09, 0.6, 1.3);
      const triggeredRisk = wrongSteps > 0 || fixed < total;
      return {
        performanceRatio: Number(ratio.toFixed(2)),
        triggeredRisk,
        gradeLabel: triggeredRisk ? 'Bắt sai bệnh hỏng phụ tùng!' : 'Thợ cứng mát tay, nổ máy êm ru',
        detail: `Sửa xong ${fixed}/${total} xe${wrongSteps > 0 ? `, thao tác nhầm ${wrongSteps} lần` : ', chẩn đoán chính xác 100%'}.`
      };
    }

    return { performanceRatio: 1.0, triggeredRisk: false, gradeLabel: 'Hoàn thành ca', detail: '' };
  }

  function isTier23Job(jobId) {
    return TIER23_JOBS.includes(jobId);
  }

  /**
   * 1. BƯNG BÊ QUÁN ĂN (Waiter Order Memory & Rush Delivery)
   */
  function mountWaiterGame(container, finish) {
    const MENU = [
      { id: 'pho_bo', icon: '🍜', name: 'Phở Bò' },
      { id: 'bun_cha', icon: '🥩', name: 'Bún Chả' },
      { id: 'nem', icon: '🥟', name: 'Nem Rán' },
      { id: 'quay', icon: '🥖', name: 'Quẩy Giòn' },
      { id: 'tra_da', icon: '🧊', name: 'Trà Đá' },
      { id: 'chanh', icon: '🍋', name: 'Chanh Muối' }
    ];

    const tables = [1, 2, 3].map((num) => {
      const pool = [...MENU].sort(() => Math.random() - 0.5);
      return { tableNum: num, items: [pool[0], pool[1]] };
    });

    let phase = 'memorize'; // 'memorize' | 'serve'
    let tableIdx = 0;
    let pickedIds = [];
    let timeLeft = 7.0;
    let served = 0;
    let mistakes = 0;
    let timeLeftSum = 0;
    let ended = false;

    const wrap = el('div', 'mg-wrap');
    const head = el('div', 'mg-header');
    const phaseEl = el('span', 'mg-pill gold', '📝 Pha 1: Ghi nhớ order 3 bàn');
    const timerEl = el('span', 'mg-pill', '⏱ 7s');
    const scoreEl = el('span', 'mg-pill', 'Đã bưng: 0/3');
    head.append(phaseEl, timerEl, scoreEl);

    const orderDisplay = el('div', 'mg-waiter-orders');
    const kitchenGrid = el('div', 'mg-kitchen-grid hidden');
    const feedback = el('div', 'mg-feedback', 'Nhìn kỹ món của từng bàn trước khi khách giục!');
    const actionRow = el('div', 'mg-actions');
    const readyBtn = el('button', 'btn primary', 'Đã nhớ order — Vào bếp bưng đồ ▶');
    readyBtn.type = 'button';
    actionRow.appendChild(readyBtn);

    wrap.append(head, orderDisplay, kitchenGrid, feedback, actionRow);
    container.appendChild(wrap);

    function renderOrdersPreview() {
      orderDisplay.innerHTML = '';
      for (const t of tables) {
        const card = el('div', 'mg-order-card');
        card.innerHTML = `<strong>Bàn ${t.tableNum}</strong><span>${t.items.map((i) => `${i.icon} ${i.name}`).join(' + ')}</span>`;
        orderDisplay.appendChild(card);
      }
    }

    function startServePhase() {
      if (phase !== 'memorize' || ended) return;
      phase = 'choose';
      readyBtn.classList.add('hidden');
      kitchenGrid.classList.remove('hidden');
      phaseEl.textContent = '🍽️ Pha 2: Bưng đúng món ra bàn';
      nextTable();
    }

    function nextTable() {
      if (tableIdx >= tables.length) {
        endGame();
        return;
      }
      if (phase !== 'serve') {
        phase = 'choose';
        kitchenGrid.classList.add('hidden');
        orderDisplay.innerHTML = '';
        orderDisplay.appendChild(el('p', 'mg-tip', 'Chọn bàn phục vụ tiếp. Bàn 2 cần kịp xe buýt: nếu để sau chỉ còn 4 giây thay vì 7 giây cho lượt đó. Bàn 1 và 3 sẵn lòng đợi. Đồng hồ dừng để bạn đọc lựa chọn.'));
        for (let i = tableIdx; i < tables.length; i++) {
          const t = tables[i];
          const choice = el('button', 'btn', `Phục vụ Bàn ${t.tableNum}${t.tableNum === 2 ? ' — khách vội kịp xe buýt' : ' — khách chờ được'}`);
          choice.type = 'button';
          choice.addEventListener('click', () => {
            if (ended || phase !== 'choose') return;
            [tables[tableIdx], tables[i]] = [tables[i], tables[tableIdx]];
            phase = 'serve'; kitchenGrid.classList.remove('hidden'); nextTable();
          });
          orderDisplay.appendChild(choice);
        }
        return;
      }
      pickedIds = [];
      timeLeft = tables[tableIdx].tableNum === 2 && tableIdx > 0 ? 4.0 : 7.0;
      const cur = tables[tableIdx];
      orderDisplay.innerHTML = '';
      const banner = el('div', 'mg-parking-prompt');
      banner.innerHTML = `Khách <strong>Bàn ${cur.tableNum}</strong> đang vẫy tay! Hãy chọn đủ <strong>2 món</strong> đúng order của Bàn ${cur.tableNum}: <span class="mg-picked-tags">(Đã lấy: 0/2)</span>`;
      orderDisplay.appendChild(banner);
      renderKitchenButtons();
    }

    function renderKitchenButtons() {
      kitchenGrid.innerHTML = '';
      for (const dish of MENU) {
        const isPicked = pickedIds.includes(dish.id);
        const btn = el('button', `mg-dish-btn${isPicked ? ' picked' : ''}`);
        btn.type = 'button';
        btn.disabled = isPicked;
        btn.innerHTML = `<span class="mg-ico">${dish.icon}</span><span class="mg-lbl">${dish.name}</span>`;
        btn.addEventListener('click', () => handlePickDish(dish));
        kitchenGrid.appendChild(btn);
      }
    }

    function handlePickDish(dish) {
      if (ended || phase !== 'serve') return;
      const cur = tables[tableIdx];
      const expectedIds = cur.items.map((i) => i.id);

      if (!expectedIds.includes(dish.id)) {
        mistakes++;
        feedback.className = 'mg-feedback danger';
        feedback.textContent = `Nhầm rồi! Bàn ${cur.tableNum} không gọi ${dish.name} — vỡ bát đền chủ (-50k)!`;
        scoreEl.textContent = `Đã bưng: ${served}/3`;
        tableIdx++;
        phase = 'choose';
        nextTable();
        return;
      }

      pickedIds.push(dish.id);
      const tag = orderDisplay.querySelector('.mg-picked-tags');
      if (tag) tag.textContent = `(Đã lấy: ${pickedIds.length}/2)`;
      renderKitchenButtons();

      if (pickedIds.length >= 2) {
        served++;
        timeLeftSum += timeLeft;
        scoreEl.textContent = `Đã bưng: ${served}/3`;
        feedback.className = 'mg-feedback good';
        feedback.textContent = `Bưng chuẩn cho Bàn ${cur.tableNum}! ${cur.tableNum === 2 ? (tableIdx === 0 ? 'Khách cảm ơn vì kịp xe buýt.' : 'Khách đã chờ lâu, vội chạy ra bến.') : 'Khách cảm ơn đã nhớ đúng món.'}`;
        tableIdx++;
        phase = 'choose';
        nextTable();
      }
    }

    readyBtn.addEventListener('click', startServePhase);
    renderOrdersPreview();

    const tickMs = 200;
    const timerId = setInterval(() => {
      if (global.NobodyMobileOrientation?.blocked) return;
      if (ended || phase === 'choose') return;
      timeLeft = Math.max(0, Number((timeLeft - tickMs / 1000).toFixed(1)));
      timerEl.textContent = `⏱ ${Math.ceil(timeLeft)}s`;

      if (phase === 'memorize' && timeLeft <= 0) {
        startServePhase();
      } else if (phase === 'serve' && timeLeft <= 0) {
        mistakes++;
        feedback.className = 'mg-feedback danger';
        feedback.textContent = `Chậm quá! Khách Bàn ${tables[tableIdx].tableNum} chờ lâu bỏ về!`;
        tableIdx++;
        phase = 'choose';
        nextTable();
      }
    }, tickMs);

    function endGame() {
      if (ended) return;
      ended = true;
      clearInterval(timerId);
      finish(computeJobOutcome('waiter', {
        served,
        total: tables.length,
        mistakes,
        avgTimeLeft: served > 0 ? timeLeftSum / served : 0
      }));
    }

    return () => {
      ended = true;
      clearInterval(timerId);
    };
  }

  /**
   * 2. PHA CHẾ TRÀ SỮA – CAFE (Barista Exact Recipe Sequence - 24s)
   */
  function mountBaristaGame(container, finish) {
    const INGREDIENTS = [
      { id: 'boba', icon: '🧋', name: 'Trân châu' },
      { id: 'ice', icon: '🧊', name: 'Đá viên' },
      { id: 'black_tea', icon: '🍵', name: 'Hồng trà' },
      { id: 'oolong', icon: '🫖', name: 'Trà Ô Long' },
      { id: 'fresh_milk', icon: '🥛', name: 'Sữa tươi' },
      { id: 'cond_milk', icon: '🍯', name: 'Sữa đặc' },
      { id: 'espresso', icon: '☕', name: 'Cốt Cafe' },
      { id: 'peach', icon: '🍑', name: 'Mứt đào' },
      { id: 'cheese', icon: '🧀', name: 'Kem cheese' }
    ];

    const RECIPES = [
      { name: 'Trà sữa trân châu', steps: ['boba', 'ice', 'black_tea', 'fresh_milk'] },
      { name: 'Bạc xỉu Phố Cổ', steps: ['cond_milk', 'ice', 'fresh_milk', 'espresso'] },
      { name: 'Trà đào Ô Long', steps: ['peach', 'ice', 'oolong', 'cheese'] },
      { name: 'Trà sữa Kem Cheese', steps: ['boba', 'ice', 'oolong', 'cheese'] }
    ];

    const queue = [...RECIPES].sort(() => Math.random() - 0.5).slice(0, 3);
    let drinkIdx = 0;
    let stepIdx = 0;
    let completed = 0;
    let ruined = 0;
    let timeLeft = 24.0;
    let ended = false;

    const ingMap = Object.fromEntries(INGREDIENTS.map((x) => [x.id, x]));

    const wrap = el('div', 'mg-wrap');
    const head = el('div', 'mg-header');
    const timerEl = el('span', 'mg-pill', '⏱ 24s');
    const progEl = el('span', 'mg-pill gold', '🧋 Đơn: 0/3');
    const errEl = el('span', 'mg-pill danger hidden', '⚠️ Sai nguyên liệu!');
    head.append(timerEl, progEl, errEl);

    const recipeCard = el('div', 'mg-recipe-card');
    const ingGrid = el('div', 'mg-ing-grid');
    const feedback = el('div', 'mg-feedback', 'Bấm đúng thứ tự từng nguyên liệu từ trái sang phải để pha chế!');

    wrap.append(head, recipeCard, ingGrid, feedback);
    container.appendChild(wrap);

    function renderCurrentRecipe() {
      if (drinkIdx >= queue.length) {
        endGame();
        return;
      }
      const drink = queue[drinkIdx];
      recipeCard.innerHTML = `<div class="mg-recipe-title">Ly ${drinkIdx + 1}/3: <strong>${drink.name}</strong></div>`;
      const stepsRow = el('div', 'mg-recipe-steps');
      drink.steps.forEach((id, idx) => {
        const ing = ingMap[id];
        const cls = idx < stepIdx ? 'done' : (idx === stepIdx ? 'active' : '');
        const chip = el('span', `mg-step-chip ${cls}`, `${idx + 1}. ${ing.icon} ${ing.name}`);
        stepsRow.appendChild(chip);
      });
      recipeCard.appendChild(stepsRow);
    }

    for (const ing of INGREDIENTS) {
      const btn = el('button', 'mg-dish-btn');
      btn.type = 'button';
      btn.innerHTML = `<span class="mg-ico">${ing.icon}</span><span class="mg-lbl">${ing.name}</span>`;
      btn.addEventListener('click', () => {
        if (ended || drinkIdx >= queue.length) return;
        const drink = queue[drinkIdx];
        const expectedId = drink.steps[stepIdx];

        if (ing.id === expectedId) {
          stepIdx++;
          feedback.className = 'mg-feedback good';
          feedback.textContent = `Chuẩn bước ${stepIdx}/4: Thêm ${ing.name}.`;
          if (stepIdx >= drink.steps.length) {
            completed++;
            progEl.textContent = `🧋 Đơn: ${completed}/3`;
            feedback.className = 'mg-feedback good';
            feedback.textContent = `Hoàn hảo ly ${drink.name}! Giao ngay cho khách.`;
            drinkIdx++;
            stepIdx = 0;
          }
        } else {
          ruined++;
          errEl.classList.remove('hidden');
          feedback.className = 'mg-feedback danger';
          feedback.textContent = `Sai rồi! Cần ${ingMap[expectedId].name} nhưng lại đổ ${ing.name} — hỏng ly bị trừ tiền nguyên liệu (-35k)!`;
          drinkIdx++;
          stepIdx = 0;
        }
        renderCurrentRecipe();
      });
      ingGrid.appendChild(btn);
    }

    renderCurrentRecipe();

    const tickMs = 200;
    const timerId = setInterval(() => {
      if (global.NobodyMobileOrientation?.blocked) return;
      if (ended) return;
      timeLeft = Math.max(0, Number((timeLeft - tickMs / 1000).toFixed(1)));
      timerEl.textContent = `⏱ ${Math.ceil(timeLeft)}s`;
      if (timeLeft <= 0) {
        endGame();
      }
    }, tickMs);

    function endGame() {
      if (ended) return;
      ended = true;
      clearInterval(timerId);
      finish(computeJobOutcome('barista', {
        completed,
        total: queue.length,
        ruined,
        timeLeft
      }));
    }

    return () => {
      ended = true;
      clearInterval(timerId);
    };
  }

  /**
   * 3. CHẠY SHIPPER PHỐ CỔ (36-Street Route Mini-Map - 2 deliveries in 25s)
   */
  function mountShipperGame(container, finish) {
    const COLS = 6;
    const ROWS = 5;
    const TARGET = 2;
    const STREETS = ['Hàng Bạc', 'Tạ Hiện', 'Hàng Đào', 'Hàng Mã', 'Cầu Gỗ'];

    let player = { r: 4, c: 0 };
    let goal = { r: 0, c: 5 };
    let blocks = new Set();
    let jams = new Set();
    let delivered = 0;
    let jamHits = 0;
    let timeLeft = 25.0;
    let ended = false;

    function key(r, c) {
      return `${r},${c}`;
    }

    function hasPath(start, target, blockedSet) {
      const q = [start];
      const vis = new Set([key(start.r, start.c)]);
      while (q.length > 0) {
        const cur = q.shift();
        if (cur.r === target.r && cur.c === target.c) return true;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nr = cur.r + dr;
          const nc = cur.c + dc;
          const k = key(nr, nc);
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !vis.has(k) && !blockedSet.has(k)) {
            vis.add(k);
            q.push({ r: nr, c: nc });
          }
        }
      }
      return false;
    }

    function generateRoute(roundNum) {
      if (roundNum === 1) {
        player = { r: 4, c: 0 };
        goal = { r: 0, c: 5 };
      } else {
        player = { r: 0, c: 5 };
        goal = { r: 4, c: 0 };
      }

      for (let attempt = 0; attempt < 30; attempt++) {
        const nextBlocks = new Set();
        const nextJams = new Set();
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if ((r === player.r && c === player.c) || (r === goal.r && c === goal.c)) continue;
            const roll = Math.random();
            if (roll < 0.18) nextBlocks.add(key(r, c));
            else if (roll < 0.34) nextJams.add(key(r, c));
          }
        }
        if (hasPath(player, goal, nextBlocks)) {
          blocks = nextBlocks;
          jams = nextJams;
          return;
        }
      }
      blocks = new Set(['1,1', '2,3', '3,2']);
      jams = new Set(['1,3', '3,4']);
    }

    const wrap = el('div', 'mg-wrap');
    const head = el('div', 'mg-header');
    const timerEl = el('span', 'mg-pill', '⏱ 25s');
    const orderEl = el('span', 'mg-pill gold', `📦 Đơn giao: 0/${TARGET}`);
    const jamEl = el('span', 'mg-pill', '⚠️ Kẹt xe: 0');
    head.append(timerEl, orderEl, jamEl);

    const tip = el('p', 'mg-tip', 'Dùng phím [W/A/S/D] / Mũi tên hoặc bấm vào ô kề bên để lái xe tới 📍 Khách. Tránh 🚧 Rào chắn và ⚠️ Tắc đường (-3s)!');
    const gridEl = el('div', 'mg-shipper-grid');
    const dpad = el('div', 'mg-dpad');
    const feedback = el('div', 'mg-feedback', `Đơn 1/2: Chạy thẳng từ ${STREETS[0]} tới giao cho khách!`);

    const dirBtns = [
      { label: '⬆ Lên', dr: -1, dc: 0 },
      { label: '⬅ Trái', dr: 0, dc: -1 },
      { label: '⬇ Xuống', dr: 1, dc: 0 },
      { label: 'Phải ➡', dr: 0, dc: 1 }
    ];
    for (const d of dirBtns) {
      const b = el('button', 'btn', d.label);
      b.type = 'button';
      b.addEventListener('click', () => moveStep(d.dr, d.dc));
      dpad.appendChild(b);
    }

    wrap.append(head, tip, gridEl, dpad, feedback);
    container.appendChild(wrap);

    function renderGrid() {
      gridEl.innerHTML = '';
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const k = key(r, c);
          const cell = el('button', 'mg-map-cell');
          cell.type = 'button';
          if (r === player.r && c === player.c) {
            cell.classList.add('player');
            cell.textContent = '🛵';
          } else if (r === goal.r && c === goal.c) {
            cell.classList.add('goal');
            cell.textContent = '📍';
          } else if (blocks.has(k)) {
            cell.classList.add('block');
            cell.textContent = '🚧';
          } else if (jams.has(k)) {
            cell.classList.add('jam');
            cell.textContent = '⚠️';
          } else {
            cell.textContent = '·';
          }
          cell.addEventListener('click', () => {
            const dr = r - player.r;
            const dc = c - player.c;
            if (Math.abs(dr) + Math.abs(dc) === 1) {
              moveStep(dr, dc);
            }
          });
          gridEl.appendChild(cell);
        }
      }
    }

    function moveStep(dr, dc) {
      if (ended) return;
      const nr = player.r + dr;
      const nc = player.c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return;
      const k = key(nr, nc);
      if (blocks.has(k)) {
        feedback.className = 'mg-feedback warn';
        feedback.textContent = 'Đường cấm 🚧 rào chắn! Phải vòng qua ngõ khác.';
        return;
      }

      player = { r: nr, c: nc };
      if (jams.has(k)) {
        jams.delete(k);
        jamHits++;
        timeLeft = Math.max(0.2, Number((timeLeft - 3.0).toFixed(1)));
        jamEl.className = 'mg-pill warn';
        jamEl.textContent = `⚠️ Kẹt xe: ${jamHits}`;
        feedback.className = 'mg-feedback warn';
        feedback.textContent = `Dính tắc đường phố ${STREETS[nr]}! Mất thêm 3 giây luồn lách!`;
      }

      if (player.r === goal.r && player.c === goal.c) {
        delivered++;
        orderEl.textContent = `📦 Đơn giao: ${delivered}/${TARGET}`;
        if (delivered >= TARGET) {
          feedback.className = 'mg-feedback good';
          feedback.textContent = 'Đã giao xong sạch đơn, khách đánh giá 5 sao!';
          renderGrid();
          endGame();
          return;
        }
        feedback.className = 'mg-feedback good';
        feedback.textContent = `Giao xong đơn 1! Quay xe nhận đơn 2 tới góc ${STREETS[4]}!`;
        generateRoute(2);
      }
      renderGrid();
    }

    function onKeyDown(e) {
      if (ended) return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); moveStep(-1, 0); }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); moveStep(1, 0); }
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); moveStep(0, -1); }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); moveStep(0, 1); }
    }

    window.addEventListener('keydown', onKeyDown);
    generateRoute(1);
    renderGrid();

    const tickMs = 200;
    const timerId = setInterval(() => {
      if (global.NobodyMobileOrientation?.blocked) return;
      if (ended) return;
      timeLeft = Math.max(0, Number((timeLeft - tickMs / 1000).toFixed(1)));
      timerEl.textContent = `⏱ ${Math.ceil(timeLeft)}s`;
      if (timeLeft <= 0) {
        endGame();
      }
    }, tickMs);

    function endGame() {
      if (ended) return;
      ended = true;
      clearInterval(timerId);
      window.removeEventListener('keydown', onKeyDown);
      finish(computeJobOutcome('shipper', {
        delivered,
        target: TARGET,
        jamHits,
        timeLeft
      }));
    }

    return () => {
      ended = true;
      clearInterval(timerId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }

  /**
   * 4. THỢ SỬA XE MÁY (Mechanic Diagnose + 3-Step Repair - 2 bikes in 26s)
   */
  function mountMechanicGame(container, finish) {
    const CASES = [
      {
        bike: 'Honda Wave Alpha',
        symptom: 'Đề im re, còi lí nhí, đèn pha tối om dù mới đổ đầy xăng.',
        diagnoses: ['Hỏng bình ắc quy / cầu chì', 'Thủng săm bánh sau', 'Mòn má phanh đĩa'],
        correctDiag: 0,
        steps: [
          { id: 'fuse', icon: '🔌', label: 'Kiểm tra cầu chì' },
          { id: 'battery', icon: '🔋', label: 'Thay ắc quy mới' },
          { id: 'start', icon: '🔑', label: 'Đề nổ kiểm tra' }
        ],
        decoys: [
          { id: 'patch', icon: '🩹', label: 'Vá săm lốp' },
          { id: 'brake_oil', icon: '🛢️', label: 'Châm dầu phanh' }
        ]
      },
      {
        bike: 'Honda Dream Việt',
        symptom: 'Dắt bộ nặng trịch, bánh sau xẹp lép vì cán phải đinh sắt.',
        diagnoses: ['Bẩn bugi & lọc gió', 'Thủng săm bánh sau', 'Cháy bóng đèn hậu'],
        correctDiag: 1,
        steps: [
          { id: 'pry', icon: '🔧', label: 'Tháo bánh & nạy lốp' },
          { id: 'patch', icon: '🩹', label: 'Vá chín săm' },
          { id: 'pump', icon: '💨', label: 'Bơm hơi cân áp' }
        ],
        decoys: [
          { id: 'plug', icon: '🪛', label: 'Tháo bugi' },
          { id: 'battery', icon: '🔋', label: 'Thay ắc quy' }
        ]
      },
      {
        bike: 'Yamaha Sirius',
        symptom: 'Máy nổ giật cục, hụt ga giữa dốc cầu, pô xả mùi xăng sống.',
        diagnoses: ['Mòn nhông xích', 'Thủng lốp trước', 'Bẩn bugi & lọc gió'],
        correctDiag: 2,
        steps: [
          { id: 'plug', icon: '🪛', label: 'Tháo bugi cũ' },
          { id: 'clean', icon: '🧹', label: 'Vệ sinh lọc gió' },
          { id: 'tune', icon: '⚙️', label: 'Lắp bugi chỉnh ga' }
        ],
        decoys: [
          { id: 'pump', icon: '💨', label: 'Bơm hơi bánh' },
          { id: 'fuse', icon: '🔌', label: 'Thay cầu chì' }
        ]
      }
    ];

    const queue = [...CASES].sort(() => Math.random() - 0.5).slice(0, 2);
    let caseIdx = 0;
    let stage = 'diag'; // 'diag' | 'tools'
    let toolStep = 0;
    let fixed = 0;
    let wrongSteps = 0;
    let timeLeft = 26.0;
    let ended = false;

    const wrap = el('div', 'mg-wrap');
    const head = el('div', 'mg-header');
    const timerEl = el('span', 'mg-pill', '⏱ 26s');
    const progEl = el('span', 'mg-pill gold', '🔧 Đã sửa: 0/2 xe');
    const errEl = el('span', 'mg-pill danger hidden', '⚠️ Sai quy trình!');
    head.append(timerEl, progEl, errEl);

    const caseBox = el('div', 'mg-parking-prompt');
    const board = el('div', 'mg-mech-board');
    const feedback = el('div', 'mg-feedback', 'Đọc triệu chứng xe rồi chọn đúng bệnh trước khi đụng đồ nghề!');

    wrap.append(head, caseBox, board, feedback);
    container.appendChild(wrap);

    function renderCase() {
      if (caseIdx >= queue.length) {
        endGame();
        return;
      }
      const c = queue[caseIdx];
      board.innerHTML = '';

      if (stage === 'diag') {
        caseBox.innerHTML = `<strong>Xe ${caseIdx + 1}/2 (${c.bike}):</strong> "${c.symptom}"<br><small>Bước 1: Chẩn đoán đúng bệnh của xe</small>`;
        const list = el('div', 'modal-actions');
        c.diagnoses.forEach((diagText, idx) => {
          const btn = el('button', 'btn', `🩺 ${diagText}`);
          btn.type = 'button';
          btn.addEventListener('click', () => {
            if (ended) return;
            if (idx === c.correctDiag) {
              stage = 'tools';
              toolStep = 0;
              feedback.className = 'mg-feedback good';
              feedback.textContent = 'Bắt bệnh chuẩn! Giờ thực hiện đúng 3 bước sửa chữa theo thứ tự.';
              renderCase();
            } else {
              wrongSteps++;
              errEl.classList.remove('hidden');
              feedback.className = 'mg-feedback danger';
              feedback.textContent = 'Bắt sai bệnh rồi! Tháo nhầm làm hỏng phụ tùng khách (-75k)!';
            }
          });
          list.appendChild(btn);
        });
        board.appendChild(list);
      } else {
        const orderPreview = c.steps.map((s, i) => (
          `<span class="mg-step-chip ${i < toolStep ? 'done' : (i === toolStep ? 'active' : '')}">${i + 1}. ${s.icon} ${s.label}</span>`
        )).join('');
        caseBox.innerHTML = `<strong>Sửa ${c.bike}:</strong> Thực hiện đúng thứ tự Bước ${toolStep + 1}/3<div class="mg-recipe-steps" style="margin-top:6px">${orderPreview}</div>`;

        const tools = [...c.steps, ...c.decoys].sort((a, b) => a.id.localeCompare(b.id));
        const grid = el('div', 'mg-ing-grid');
        for (const t of tools) {
          const btn = el('button', 'mg-dish-btn');
          btn.type = 'button';
          btn.innerHTML = `<span class="mg-ico">${t.icon}</span><span class="mg-lbl">${t.label}</span>`;
          btn.addEventListener('click', () => {
            if (ended) return;
            const expected = c.steps[toolStep];
            if (t.id === expected.id) {
              toolStep++;
              feedback.className = 'mg-feedback good';
              feedback.textContent = `Xong bước ${toolStep}/3: ${t.label}.`;
              if (toolStep >= c.steps.length) {
                fixed++;
                progEl.textContent = `🔧 Đã sửa: ${fixed}/2 xe`;
                feedback.textContent = `Xe ${c.bike} nổ êm ru! Khách trả tiền vui vẻ.`;
                caseIdx++;
                stage = 'diag';
                toolStep = 0;
              }
              renderCase();
            } else {
              wrongSteps++;
              errEl.classList.remove('hidden');
              feedback.className = 'mg-feedback danger';
              feedback.textContent = `Sai thao tác! Cần "${expected.label}" chứ không phải "${t.label}" (-75k phụ tùng)!`;
            }
          });
          grid.appendChild(btn);
        }
        board.appendChild(grid);
      }
    }

    renderCase();

    const tickMs = 200;
    const timerId = setInterval(() => {
      if (global.NobodyMobileOrientation?.blocked) return;
      if (ended) return;
      timeLeft = Math.max(0, Number((timeLeft - tickMs / 1000).toFixed(1)));
      timerEl.textContent = `⏱ ${Math.ceil(timeLeft)}s`;
      if (timeLeft <= 0) {
        endGame();
      }
    }, tickMs);

    function endGame() {
      if (ended) return;
      ended = true;
      clearInterval(timerId);
      finish(computeJobOutcome('mechanic', {
        fixed,
        total: queue.length,
        wrongSteps,
        timeLeft
      }));
    }

    return () => {
      ended = true;
      clearInterval(timerId);
    };
  }

  function start(jobId, container, callbacks = {}) {
    if (global.NobodyWorkGames?.isWorkJob(jobId)) return global.NobodyWorkGames.start(jobId, container, callbacks);
    container.innerHTML = '';
    const finish = (outcome) => {
      if (typeof callbacks.onComplete === 'function') {
        callbacks.onComplete(outcome);
      }
    };

    if (jobId === 'waiter') return mountWaiterGame(container, finish);
    if (jobId === 'barista') return mountBaristaGame(container, finish);
    if (jobId === 'shipper') return mountShipperGame(container, finish);
    if (jobId === 'mechanic') return mountMechanicGame(container, finish);

    finish(computeJobOutcome(jobId, {}));
    return () => {};
  }

  global.NobodyTier23Minigames = {
    TIER23_JOBS,
    isTier23Job,
    computeJobOutcome,
    start
  };
})(typeof window !== 'undefined' ? window : globalThis);
