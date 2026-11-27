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

## 2. Trạng thái hiện tại (Tính tới sau M4 + Âm thanh & Ngoại hình/Trang phục)

### Đã hoàn thành ✅
- **M0 — Art Benchmark:** Phong cách tranh sơn dầu / màu nước 2D u ám kiểu *Nobody: The Turnaround* bối cảnh Phố cổ Hà Nội, nhân vật **Nguyễn Văn Minh** (`assets/minh_walk.jpg`, `assets/benchmark_protagonist.jpg`).
- **M1 & M1.5 — `js/core/config.js` & `js/core/sim.js`:**
  - Đồng hồ Ngày/Giờ (`06:00–24:00`), `30` ngày, nợ `15.000.000đ`, chốt hạn tuần (Ngày `7 / 14 / 21 / 30`).
  - Chỉ số sinh tồn (`stamina`, `mood`, `hunger`, `health`, `hygiene` Sạch sẽ), 6 kỹ năng/thuộc tính (`physical`, `social`, `craft`, `logistics`, `dexterity` Khéo léo, `intelligence` Thông minh), chấn thương, trạng thái tâm lý (*Say máu đỏ đen*), chứng chỉ nghề, thuê/mua xe máy, **4 bộ trang phục (`OUTFIT_DEFS`)** + nhánh truyện phụ ngắm/mua đồ (`outfitWishlist`).
  - **Cơ chế cân bằng mới:** Vệ sinh `hygiene >= 55` bắt buộc cho nghề dịch vụ (`waiter`, `barista`); `Khéo léo` tăng lương thủ công & mở rộng vùng trúng *Ném vòng*; `Thông minh` tăng lương phân tích, mở khóa *Soi Cầu Lô Đề* & tăng nhẹ tỷ lệ đọc vị *Bầu Cua / Tài Xỉu*.
- **M2 & M2.5 — `js/world/` & UI (`index.html`, `styles.css`, `js/app.js`):**
  - **8 khu vực Phố cổ Hà Nội** nối 2 chiều với đầy đủ **8 bức tranh nền 2D đồng bộ** + hiệu ứng chuyển cảnh + Bản Đồ `[M]` + giao diện **tràn toàn màn hình (`100vw × 100dvh`)** & nút Fullscreen.
  - **Ngoại hình & Vầng sáng động:** Sprite đi bộ & chân dung tự đổi màu áo theo `outfit` (`tintOutfitCanvas`), kèm vầng sáng vàng ấm / hạt sáng khi Tinh thần cao (`>= 75`), sương xám u ám khi Tinh thần thấp (`< 40`), vết bụi khi Sạch sẽ thấp (`< 45`).
- **M3-A & M3-B — 8 Minigame Nghề Nghiệp Tương Tác (`js/minigames/tier1-jobs.js`, `tier23-jobs.js`):**
  - Bậc 1 (`scrap`, `flyer`, `parking`, `mason`) + Bậc 2–3 (`waiter`, `barista`, `shipper`, `mechanic`) với thử thách thật & rủi ro thật.
- **M4 — Công Viên, Trò Chơi Dân Gian, Lô Đề & Shop Quần Áo (`js/minigames/park-gambling.js`):**
  - **Ném vòng Hội Chợ** (thanh lực 3 vòng, hưởng lợi từ *Khéo léo*), **Bầu Cua & Tài Xỉu** (hưởng lợi từ *Thông minh*), **Ghi Lô Đề 19h** có *Soi Cầu*, **Sạp Quần Áo & May Mặc Cô Lan** (ngắm đồ -> ghim mục tiêu -> mua đồ hoàn thành truyện phụ), **Tắm rửa/Giặt đồ**, **Đánh cờ tướng** (`+2 Thông minh`), nâng cấp trọ, mua đứt xe Wave (`3.500.000đ`), trả nợ tùy chọn.
- **M6 (Audio) — `js/audio/soundscape.js`:**
  - Nhạc nền ngũ cung Hà Nội theo khu vực/tâm trạng, âm thanh môi trường phố/công viên/công trường & đầy đủ SFX bước chân, nhận tiền, xóc đĩa, tắm rửa, chuyển cảnh + nút bật/tắt `🔊 Âm thanh`.
- **Kiểm thử hiện có:** `node --test tests/*.test.js` -> **28/28** pass.

---

## 3. Việc CẦN LÀM TIẾP THEO (Theo thứ tự ưu tiên)

### Bước tiếp theo — M5: Phố Sống Động, NPC, Biến Cố 30 Ngày & Đa Kết Cục
- NPC đi lại trên phố, xe cộ/thời tiết (mưa phùn Hà Nội), lịch trình & hội thoại NPC phố cổ (Chú Hùng, Cô Lan, Cai thầu).
- Biến cố ngẫu nhiên trong 30 ngày & mở rộng đa kết cục + playtest tổng 30 ngày.

---

## 4. Quy tắc làm việc bắt buộc
- Làm từng module nhỏ gọn, có **Quality Gate**: chạy `node --test tests/*.test.js` + kiểm tra trực quan bằng trình duyệt thật + đọc screenshot kiểm chứng trước khi commit & `git push`.
- Giữ ngôn ngữ tiếng Việt tự nhiên, chân thực đời sống sinh viên/lao động phổ thông ở Hà Nội.
- Khu `Ngõ Đèn Mờ` chỉ làm phong cách gợi cảm nhẹ **PG-13**, tuyệt đối không nội dung `18+`.
