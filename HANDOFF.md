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

## 2. Trạng thái hiện tại (Tính tới commit `b4e5537`+)

### Đã hoàn thành ✅
- **M0 — Art Benchmark:** Chốt phong cách tranh sơn dầu / màu nước 2D u ám kiểu *Nobody: The Turnaround* bối cảnh Phố cổ Hà Nội, nhân vật **Nguyễn Văn Minh** (`assets/minh_walk.jpg`, `assets/benchmark_protagonist.jpg`).
- **M1 & M1.5 — `js/core/config.js` & `js/core/sim.js`:**
  - Đồng hồ Ngày/Giờ (`06:00–24:00`), `30` ngày, nợ `15.000.000đ`, chốt hạn tuần (Ngày `7 / 14 / 21 / 30`).
  - Chỉ số sinh tồn (`stamina`, `mood`, `hunger`, `health`), kỹ năng (`physical`, `social`, `craft`, `logistics`), chấn thương, trạng thái tâm lý (*Say máu đỏ đen*), chứng chỉ nghề, thuê/mua xe máy.
  - Logic **8 nghề** (yêu cầu mở khóa + rủi ro), **Lô/Đề miền Bắc quay 19h**, **Ném vòng**, **Bầu Cua Tôm Cá**, và **Ngõ Đèn Mờ PG-13 (`18:00–24:00`)**.
- **M2 & M2.5 — `js/world/` & UI (`index.html`, `styles.css`, `js/app.js`):**
  - Sprite đi bộ 4 khung hình mượt từ `minh_walk.jpg` + 3 biểu cảm chân dung (`portrait-canvas`).
  - **8 khu vực Phố cổ Hà Nội** nối 2 chiều + **hiệu ứng chuyển cảnh fade-to-black + tên khu vực** (`alley`, `street`, `food_street`, `parking_office`, `construction`, `market`, `park`, `night_alley`).
  - **Bản Đồ Tổng Quan `[M]`** hỗ trợ chọn 3 phương tiện di chuyển: *Đi bộ (0đ)*, *Xe buýt (7k)*, *Xe ôm (20k) / Tự chạy xe máy (0đ)*.
- **Kiểm thử hiện có:** `node --test tests/*.test.js` -> **13/13** pass.

---

## 3. Việc CẦN LÀM TIẾP THEO (Theo thứ tự ưu tiên)

### Bước A — Hoàn thiện 3 bức tranh nền 2D còn thiếu (để đồng bộ 100% style)
Trước đó 5 khu đã có tranh vẽ riêng (`zone_alley.jpg`, `zone_street.jpg`, `zone_construction.jpg`, `zone_market.jpg`, `zone_night_alley.jpg`). Do hết quota tạo ảnh tạm thời (`HTTP 429`), hiện còn **3 bức chưa vẽ xong**:
1. **`assets/zone_food_cafe.jpg`** — Thay cho nền tạm ở Khu `3. Ẩm Thực` (`food_street`, hiện tạm lật `zone_market.jpg`). Mô tả: Quán *Phở - Bún Chả* (bàn inox, ghế xanh, nồi nước dùng bốc khói) bên trái + Tiệm *Trà Sữa - Cafe* (đèn dây ấm, quầy gỗ xanh đậm) bên phải, style tranh màu nước u ám y hệt `zone_street.jpg`, trống lề vỉa hè dưới cùng cho nhân vật đi bộ.
2. **`assets/zone_parking.jpg`** — Thay cho nền tạm ở Khu `4. Bãi Xe` (`parking_office`, hiện tạm lật `zone_street.jpg`). Mô tả: Mái tôn xanh bãi trông xe máy có vài chiếc Wave/Dream + bàn ghi vé phấn và góc ngã tư cao ốc văn phòng Hà Nội lúc chạng vạng, cùng style tranh vẽ với `zone_street.jpg`.
3. **`assets/zone_park.jpg`** — Thay cho nền Canvas tạm ở Khu `7. Công Viên` (`park`). Mô tả: Vườn hoa Bờ Hồ chạng vạng có Tháp Rùa xa xa, lan can sắt, ghế đá, xà đơn, sạp *Ném vòng* & sới *Bầu cua vỉa hè* dưới tán cây bàng/xà cừ, cùng style `Nobody`.
- Lưu ý: Không bao giờ ghép cắt đôi 2 ảnh `.jpg` khác nhau cạnh nhau (gây vệt cắt dọc ở `x = 1280`). Mỗi khu dùng **1 bức liền mạch** (hoặc rộng `1920px–2560px` vẽ nguyên tấm).

### Bước B — M3-A: 4 Minigame Việc Làm Bậc 1 (Thử thách thật + Rủi ro thật)
Thay các nút "Làm 1 ca (auto)" bằng modal **Minigame tương tác ngắn (15–30 giây/ca)** kết nối thẳng vào `NobodySim`:
1. **Nhặt ve chai (`scrap`):** Kéo/click phân loại bìa carton, lon nhựa, đồng nát vs mảnh kính vỡ/kim tiêm (bấm nhầm kính -> *Đứt tay* `-8 Health`).
2. **Phát tờ rơi (`flyer`):** Chọn người qua đường thiện cảm để phát, tránh bảo vệ/người vội gắt (bị bảo vệ đuổi -> thu tờ rơi `-50%` lương, `-10 Mood`).
3. **Trông xe máy (`parking`):** Ghi nhớ số vé/biển kiểm soát khi khách gửi vào và trả đúng xe lúc khách lấy (trả nhầm/xước xe -> đền tiền `-80k..150k`).
4. **Phụ hồ công trường (`mason`):** Căn thanh cân bằng/timing vác gạch – xúc vữa (rớt gạch -> trừ lương `-60k`, nguy cơ *Đau lưng* `-12 Health`).

### Bước C — Các module sau M3-A (chi tiết trong `SPEC.md`)
- **M3-B:** 4 minigame Bậc 2–3 (*Bưng bê quán ăn*, *Pha chế Trà sữa - Cafe*, *Shipper Phố Cổ*, *Sửa xe máy*).
- **M4:** Minigame **Ném vòng**, **Bầu Cua Tôm Cá**, hệ thống **Lô Đề 19h** chi tiết + mua thuốc, học chứng chỉ, nâng cấp trọ.
- **M5:** NPC đi lại trên phố, xe cộ/thời tiết, biến cố ngẫu nhiên 30 ngày & đa kết cục.
- **M6:** Âm thanh đường phố Hà Nội + playtest tổng.

---

## 4. Quy tắc làm việc bắt buộc
- Làm từng module nhỏ gọn, có **Quality Gate**: chạy `node --test tests/*.test.js` + kiểm tra trực quan bằng trình duyệt thật + đọc screenshot kiểm chứng trước khi commit & `git push`.
- Giữ ngôn ngữ tiếng Việt tự nhiên, chân thực đời sống sinh viên/lao động phổ thông ở Hà Nội.
- Khu `Ngõ Đèn Mờ` chỉ làm phong cách gợi cảm nhẹ **PG-13**, tuyệt đối không nội dung `18+`.
