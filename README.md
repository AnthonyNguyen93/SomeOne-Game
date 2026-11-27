# Vô Danh — Đời Phố Cổ (Nobody: Hanoi Turnaround)

Tựa game mô phỏng sinh tồn đô thị & cốt truyện 2D phong cách **Nobody: The Turnaround**, lấy bối cảnh **Phố cổ Hà Nội**.

Bạn vào vai **Minh** (22 tuổi), thanh niên từ quê lên Hà Nội mang theo khoản nợ gia đình **15.000.000đ**, phải tự lực mưu sinh qua từng ngày, giữ gìn thể lực – tinh thần, né cạm bẫy đỏ đen và tìm đường đổi đời trong **30 ngày** của Chương 1.

## Lộ Trình Phát Triển Theo Bước (Quality-Gated)

| Bước / Module | Trạng thái | Nội dung |
|---|---|---|
| **M0 — Art Benchmark** | ✅ Hoàn thành | Phong cách tranh Phố cổ Hà Nội & thiết kế nhân vật Minh |
| **M1 — `core-sim` v1** | ✅ Hoàn thành | Đồng hồ Ngày/Giờ, chỉ số sinh tồn, cơ chế nợ 30 ngày, Save/Load |
| **M2 — `hanoi-world` v1** | ✅ Hoàn thành | 4 khu Phố cổ, tách nền sprite đi bộ 60 FPS & HUD cơ bản |
| **M1.5 — `core-sim` v2** | ✅ Hoàn thành | Chấn thương, hiệu ứng tâm lý, thuê/mua xe máy, quay số Lô Đề 19h, luật rủi ro 8 nghề & Ngõ Đèn Mờ |
| **M2.5 — `hanoi-world` v2** | ✅ Hoàn thành | 8 khu Hà Nội (chuyển cảnh fade mượt, **Bản đồ `[M]`**, *Công Viên Bờ Hồ* & *Ngõ Đèn Mờ PG-13*) |
| **M3-A — 4 Nghề Bậc 1** | ⏳ Tiếp theo | Minigame & rủi ro thật: *Ve chai, Phát tờ rơi, Trông xe máy, Phụ hồ* |
| **M3-B — 4 Nghề Bậc 2–3** | ⏳ Chờ | Minigame & rủi ro thật: *Bưng bê quán ăn, Pha chế Trà sữa–Cafe, Shipper, Sửa xe* |
| **M4 — Công viên, Lô đề & Kinh tế** | ⏳ Chờ | *Ném vòng, Bầu Cua Tôm Cá, Lô Đề 19h*, học nghề, nhà thuốc, nâng cấp trọ |
| **M5 — NPC & Cốt truyện** | ⏳ Chờ | NPC sống động trên phố, xe cộ/thời tiết, biến cố 30 ngày & đa kết cục |
| **M6 — Âm thanh & Tổng duyệt** | ⏳ Chờ | Âm thanh đường phố Hà Nội, nhạc nền mộc & playtest tổng |

## Trạng Thái Tranh Nền 2D (Art Assets)

- **Đã vẽ riêng hoàn chỉnh (6 ảnh gốc chuẩn style Nobody):** `minh_walk.jpg`, `benchmark_protagonist.jpg`, `zone_alley.jpg`, `zone_street.jpg`, `zone_construction.jpg`, `zone_market.jpg`, `zone_night_alley.jpg`.
- **3 khu cần bổ sung tranh vẽ tay riêng khi mở lại quota vẽ (hoặc vẽ thêm từ máy nhà):**
  1. `assets/zone_food_cafe.jpg` (Khu 3: Phố Ẩm Thực & Trà Sữa — hiện tạm dùng `zone_market.jpg` lật + biển hiệu để giữ đúng style tranh vẽ).
  2. `assets/zone_parking.jpg` (Khu 4: Phố Văn Phòng & Bãi Xe — hiện tạm dùng `zone_street.jpg` lật + biển hiệu).
  3. `assets/zone_park.jpg` (Khu 7: Công Viên Bờ Hồ — hiện tạm dùng cảnh Canvas 1920px).

## Chạy Kiểm Thử & Xem Trên Máy Nhà

```bash
git pull
node --test tests/*.test.js
node server.js
```
Mở trình duyệt vào `http://127.0.0.1:4175`.
