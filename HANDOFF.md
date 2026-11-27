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

## 2. Trạng thái hiện tại (Tính tới sau M3-B)

### Đã hoàn thành ✅
- **M0 — Art Benchmark:** Chốt phong cách tranh sơn dầu / màu nước 2D u ám kiểu *Nobody: The Turnaround* bối cảnh Phố cổ Hà Nội, nhân vật **Nguyễn Văn Minh** (`assets/minh_walk.jpg`, `assets/benchmark_protagonist.jpg`).
- **M1 & M1.5 — `js/core/config.js` & `js/core/sim.js`:**
  - Đồng hồ Ngày/Giờ (`06:00–24:00`), `30` ngày, nợ `15.000.000đ`, chốt hạn tuần (Ngày `7 / 14 / 21 / 30`).
  - Chỉ số sinh tồn (`stamina`, `mood`, `hunger`, `health`), kỹ năng (`physical`, `social`, `craft`, `logistics`), chấn thương, trạng thái tâm lý (*Say máu đỏ đen*), chứng chỉ nghề, thuê/mua xe máy.
  - Logic **8 nghề** (yêu cầu mở khóa + rủi ro; `Trông xe máy` cộng cả `Social` và `Logistics` để mở khóa hợp lệ nghề `Shipper`), **Lô/Đề miền Bắc quay 19h**, **Ném vòng**, **Bầu Cua Tôm Cá**, và **Ngõ Đèn Mờ PG-13 (`18:00–24:00`)**.
- **M2 & M2.5 — `js/world/` & UI (`index.html`, `styles.css`, `js/app.js`):**
  - Sprite đi bộ 4 khung hình mượt từ `minh_walk.jpg` + 3 biểu cảm chân dung (`portrait-canvas`).
  - **8 khu vực Phố cổ Hà Nội** nối 2 chiều + **hiệu ứng chuyển cảnh fade-to-black + tên khu vực** (`alley`, `street`, `food_street`, `parking_office`, `construction`, `market`, `park`, `night_alley`), đầy đủ **8 bức tranh nền 2D vẽ đồng bộ** (đã bổ sung `assets/zone_food_cafe.jpg`, `assets/zone_parking.jpg`, `assets/zone_park.jpg`).
  - **Bản Đồ Tổng Quan `[M]`** hỗ trợ chọn 3 phương tiện di chuyển: *Đi bộ (0đ)*, *Xe buýt (7k)*, *Xe ôm (20k) / Tự chạy xe máy (0đ)*.
- **M3-A — `js/minigames/tier1-jobs.js`: 4 Minigame Việc Làm Bậc 1:**
  - **Nhặt ve chai (`scrap`)**, **Phát tờ rơi (`flyer`)**, **Trông xe máy (`parking`)**, **Phụ hồ công trường (`mason`)** với thử thách tương tác & rủi ro thật.
- **M3-B — `js/minigames/tier23-jobs.js`: 4 Minigame Việc Làm Bậc 2–3:**
  - **Bưng bê quán ăn (`waiter`):** Ghi nhớ order 3 bàn & chọn đúng 2 món/bàn trong bếp giờ cao điểm (nhầm món/trễ -> vỡ bát `-50k`, `-3 Rep`, `-10 Mood`).
  - **Pha chế Trà sữa – Cafe (`barista`):** Bấm đúng thứ tự 4 nguyên liệu cho 3 ly trong 24s (sai nguyên liệu -> hỏng ly `-35k`, `-8 Mood`).
  - **Chạy Shipper Phố Cổ (`shipper`):** Mini-map lưới 6x5 (có kiểm tra BFS đảm bảo luôn có đường đi), né rào chắn `🚧` & tắc đường `⚠️` (`-3s`) để giao đủ 2 đơn trong 25s (trễ đơn -> bom hàng `-60k`, `-4 Rep`, `-9 Mood`).
  - **Thợ sửa xe máy (`mechanic`):** Đọc triệu chứng bắt đúng 1/3 bệnh + thực hiện 3 bước dụng cụ đúng thứ tự cho 2 xe trong 26s (sai bệnh/sai bước -> đền phụ tùng `-75k`, `-10 Mood`).
- **Kiểm thử hiện có:** `node --test tests/*.test.js` -> **23/23** pass.

---

## 3. Việc CẦN LÀM TIẾP THEO (Theo thứ tự ưu tiên)

### Bước tiếp theo — M4: Công Viên, Trò Chơi Dân Gian, Lô Đề 19h & Kinh Tế Chi Tiết
- Minigame tương tác cho **Ném vòng Hội Chợ** (thanh lực & góc ném 3 vòng/lượt) và **Bầu Cua Tôm Cá** (chọn linh vật đặt cược 10k/20k/50k/100k + lắc bát 3 xúc xắc).
- Giao diện ghi **Lô / Đề miền Bắc** tùy chọn số `00–99`, mức điểm/tiền cược & bảng xem 27 giải KQXS lúc `19:00`.
- Hệ thống **Nâng cấp phòng trọ** (tầng 1/2/3), **Mua đứt xe Wave cũ (`3.500.000đ`)**, **Trả nợ tùy chọn số tiền**, và mua sắm vật phẩm/thuốc ở chợ.

### Các module sau M4 (chi tiết trong `SPEC.md`)
- **M5:** NPC đi lại trên phố, xe cộ/thời tiết, biến cố ngẫu nhiên 30 ngày & đa kết cục.
- **M6:** Âm thanh đường phố Hà Nội + playtest tổng.

---

## 4. Quy tắc làm việc bắt buộc
- Làm từng module nhỏ gọn, có **Quality Gate**: chạy `node --test tests/*.test.js` + kiểm tra trực quan bằng trình duyệt thật + đọc screenshot kiểm chứng trước khi commit & `git push`.
- Giữ ngôn ngữ tiếng Việt tự nhiên, chân thực đời sống sinh viên/lao động phổ thông ở Hà Nội.
- Khu `Ngõ Đèn Mờ` chỉ làm phong cách gợi cảm nhẹ **PG-13**, tuyệt đối không nội dung `18+`.
