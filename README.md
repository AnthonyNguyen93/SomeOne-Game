# Vô Danh — Đời Phố Cổ (Nobody: Hanoi Turnaround)

Tựa game mô phỏng sinh tồn đô thị & cốt truyện 2D phong cách **Nobody: The Turnaround**, lấy bối cảnh **Phố cổ Hà Nội**.

Bạn vào vai **Minh** (22 tuổi), thanh niên từ quê lên Hà Nội mang theo khoản nợ gia đình **15.000.000đ**, phải tự lực mưu sinh qua từng ngày, giữ gìn thể lực – tinh thần và tìm đường đổi đời trong **30 ngày** của Chương 1.

## Lộ Trình Phát Triển Theo Module

| Module | Trạng thái | Nội dung |
|---|---|---|
| **M0 — Spec & Art Benchmark** | ✅ Hoàn thành | [SPEC.md](SPEC.md), tranh mẫu Phố cổ Hà Nội & thiết kế nhân vật Minh |
| **M1 — `core-sim`** | ✅ Hoàn thành | Đồng hồ Ngày/Giờ, chỉ số sinh tồn, cơ chế nợ 30 ngày, Save/Load, test cân bằng |
| **M2 — `hanoi-world`** | ✅ Hoàn thành | Bản đồ 4 khu Phố cổ Hà Nội, tách nền sprite, di chuyển 2D 60 FPS & HUD sống |
| **M3 — `jobs-minigames`** | ⏳ Chờ | 5 nghề từ phụ hồ, ve chai, phát tờ rơi tới Shipper, thợ sửa xe |
| **M4 — `life-economy`** | ⏳ Chờ | Cơm bình dân, trà đá vỉa hè, nâng cấp phòng trọ, học nghề |
| **M5 — `story-npcs`** | ⏳ Chờ | NPC Phố cổ, sự kiện ngẫu nhiên hàng ngày & 4 cái kết |
| **M6 — `audio-polish`** | ⏳ Chờ | Âm thanh đường phố Hà Nội, nhạc nền mộc & playtest tổng |

## Chạy Kiểm Thử & Xem Mẫu Tại Nhà

Yêu cầu cài sẵn **Node.js (>= 20)**:

```bash
# Chạy toàn bộ unit test cho các module đã hoàn thành
node --test tests/*.test.js

# Chạy server xem tranh mẫu / chạy game trên trình duyệt (http://127.0.0.1:4175)
node server.js
```
