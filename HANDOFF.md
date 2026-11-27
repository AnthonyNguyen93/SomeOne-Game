# HANDOFF — Tiếp tục phát triển **Vô Danh — Đời Phố Cổ (Nobody: Hanoi Turnaround)**

Tài liệu bàn giao nhanh để tiếp tục làm việc trên máy khác qua Antigravity / AI Coding Agent mà không mất ngữ cảnh.

---

## 1. Repository & Môi trường
- **GitHub Repo:** `https://github.com/AnthonyNguyen93/SomeOne-Game.git` (nhánh `main`)
- **Công nghệ:** Pure HTML5 Canvas 2D + Vanilla JavaScript (ES/IIFE modular, chạy trực tiếp qua `node server.js`, test qua Node `node:test`).
- **Port dev server:** `http://127.0.0.1:4175/`

### Khởi động trên máy nhà:
```bash
git clone https://github.com/AnthonyNguyen93/SomeOne-Game.git
# (nếu đã clone sẵn chỉ cần: git pull)
cd SomeOne-Game
node --test tests/*.test.js
node server.js
```

---

## 2. Trạng thái hiện tại (Tính tới sau M5 — Hoàn thiện Core Gameplay Loop)

### Đã hoàn thành ✅
- **M0 — Art Benchmark:** Phong cách tranh sơn dầu / màu nước 2D u ám kiểu *Nobody: The Turnaround* bối cảnh Phố cổ Hà Nội, nhân vật **Nguyễn Văn Minh** (`assets/minh_walk.jpg`, `assets/benchmark_protagonist.jpg`).
- **M1 & M1.5 — `js/core/config.js` & `js/core/sim.js`:**
  - Đồng hồ Ngày/Giờ (`06:00–24:00`), `30` ngày, nợ `15.000.000đ`, chốt hạn tuần (Ngày `7 / 14 / 21 / 30`).
  - Chỉ số sinh tồn (`stamina`, `mood`, `hunger`, `health`, `hygiene` Sạch sẽ), 6 kỹ năng/thuộc tính (`physical`, `social`, `craft`, `logistics`, `dexterity` Khéo léo, `intelligence` Thông minh), chấn thương, trạng thái tâm lý (*Say máu đỏ đen*), chứng chỉ nghề, thuê/mua xe máy, **4 bộ trang phục (`OUTFIT_DEFS`)** + nhánh truyện phụ ngắm/mua đồ (`outfitWishlist`).
- **M2 & M2.5 — `js/world/` & UI (`index.html`, `styles.css`, `js/app.js`):**
  - **8 khu vực Phố cổ Hà Nội** nối 2 chiều với đầy đủ **8 bức tranh nền 2D đồng bộ** + hiệu ứng chuyển cảnh + Bản Đồ `[M]` + giao diện **tràn toàn màn hình (`100vw × 100dvh`)** & nút Fullscreen.
  - **Ngoại hình & Vầng sáng động:** Sprite đi bộ & chân dung tự đổi màu áo theo `outfit`, kèm vầng sáng vàng ấm / hạt sáng khi Tinh thần cao (`>= 75`), sương xám u ám khi Tinh thần thấp (`< 40`), vết bụi khi Sạch sẽ thấp (`< 45`).
- **M3-A & M3-B — 8 Minigame Nghề Nghiệp Tương Tác (`js/minigames/tier1-jobs.js`, `tier23-jobs.js`):**
  - Đủ 8 nghề Bậc 1–3 với thử thách & rủi ro thật.
- **M4 — Công Viên, Trò Chơi Dân Gian, Lô Đề & Shop Quần Áo (`js/minigames/park-gambling.js`):**
  - **Ném vòng**, **Bầu Cua & Tài Xỉu**, **Lô Đề 19h (có Soi Cầu)**, **Sạp Quần Áo Cô Lan**, **Tắm rửa/Giặt đồ**, **Đánh cờ tướng**, nâng cấp trọ, mua xe Wave, trả nợ tùy chọn.
- **M5 — Phố Sống Động, NPC, Nhiệm vụ & Biến Cố (`js/world/npcs.js`, `assets/hanoi_npcs.jpg`):**
  - **8 NPC định danh vẽ tay đồng bộ style (`assets/hanoi_npcs.jpg`)** đứng đúng vị trí tại 8 khu (*Bà Tâm*, *Chú Hùng*, *Chị Hoa*, *Anh Tuấn*, *Bác Ba*, *Cô Lan*, *Cụ Kính*, *Bé Linh*): Click trực tiếp vào NPC trên phố để nói chuyện (`+2 Tinh thần`/ngày), xem **Chỉ dẫn thông minh theo trạng thái hiện tại của Minh** & hỏi 3 chủ đề (*Việc làm*, *Ăn ở*, *Chuyện phố cổ*).
  - **3 Nhiệm vụ NPC (`QUEST_DEFS`) & Bảng `📜 Nhiệm Vụ`:** *Chữ Tín Đầu Phố* (Chú Hùng), *Phụ Quán Giờ Cao Điểm* (Chị Hoa), *Tay Lái 36 Phố Phường* (Anh Tuấn) với phần thưởng tiền mặt, độ no, kỹ năng & uy tín.
  - **Thời tiết 3 trạng thái** (Nắng nhẹ, Gió mát, Mưa phùn Hà Nội), **biến cố ngẫu nhiên + cột mốc Ngày 15/25**, và đa kết cục (`TURNAROUND_KING`, `PROUD_CRAFTSMAN`, `DEBT_FREE_SURVIVOR`, `DEBT_CRUSHED`, `HEALTH_COLLAPSE`, `MOOD_BURNOUT`, `TIME_UP_DEBT`).
- **M6 (Audio) — `js/audio/soundscape.js`:**
  - Nhạc nền ngũ cung Hà Nội theo khu vực/tâm trạng, âm thanh môi trường & đầy đủ SFX + nút `🔊 Âm thanh`.
- **Kiểm thử hiện có:** `node --test tests/*.test.js` -> **34/34** pass (bao gồm giả lập cân bằng kinh tế 30 ngày với toàn bộ nghề & nhiệm vụ thực tế).

---

## 3. Việc có thể mở rộng tiếp (Playtest & Polish nâng cao)
- Playtest cân bằng toàn bộ 30 ngày qua nhiều lối chơi (cày công nhân lương thiện vs vay mượn/cờ bạc/nâng cấp Vest & Wave).
- Thêm các tuyến nhiệm vụ NPC nhiều ngày nối tiếp (VD: giúp Chị Hoa / Anh Tuấn / Cô Lan mở thêm phần thưởng uy tín hoặc giảm giá).

---

## 4. Quy tắc làm việc bắt buộc
- Làm từng module nhỏ gọn, có **Quality Gate**: chạy `node --test tests/*.test.js` + kiểm tra trực quan bằng trình duyệt thật + đọc screenshot kiểm chứng trước khi commit & `git push`.
- Giữ ngôn ngữ tiếng Việt tự nhiên, chân thực đời sống sinh viên/lao động phổ thông ở Hà Nội.
- Khu `Ngõ Đèn Mờ` chỉ làm phong cách gợi cảm nhẹ **PG-13**, tuyệt đối không nội dung `18+`.
