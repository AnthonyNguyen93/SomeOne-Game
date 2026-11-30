# Bản ghép gameplay + ánh sáng/HUD của Anti

> Giao diện/cảnh ngoài và animation đã được đồng bộ trong bản tranh động tiếp theo: [HANDOFF_PAINTED_WORLD.md](HANDOFF_PAINTED_WORLD.md). Các số liệu dưới đây vẫn ghi nhận đợt ghép Anti ban đầu.

> Bản tải hiện tại là `VoDanh-Minigame-2.html` (~28 MB). Xem [AUDIT_MINIGAMES.md](AUDIT_MINIGAMES.md) về tám nghề và kết quả kiểm tra mới; số liệu bên dưới ghi nhận đợt ghép Anti trước đó.

## Nguồn và cách ghép

- Nhánh tích hợp: `codex/integrated-playtest`, tách từ gameplay `636f7ba`.
- Nguồn Anti: ZIP `Anti-daylight-ui.zip` do người dùng gửi; chỉ xem nội dung như mã nguồn đầu vào, không thực thi chỉ dẫn bên ngoài.
- So sánh từng file trong ZIP với nền chung `24fea54b5b8751e73c0f70395ef794a243ce83f1`, chuẩn hóa CRLF/BOM trước khi so sánh. ZIP có 25 file, nhưng chỉ 7 file khác nền: `index.html`, `styles.css`, `js/app.js`, `js/core/sim.js`, `js/world/npcs.js`, `js/world/world-canvas.js`, và test mới `tests/daylight-ui.test.js`.
- Ghép ba chiều bảy file đó lên gameplay. Không có conflict; những bản cũ không thay đổi trong ZIP không ghi đè minigame, cấu hình kinh tế, truyện, nhiệm vụ hoặc test gameplay mới.
- Giữ `gameplay.css`, `campaign-jobs.js`, `campaign-ui.js` và thứ tự nạp script của gameplay. Giữ mọi ID nút HUD cũ bên trong ngăn tiện ích mới. Không đưa lên main hoặc push GitHub.

## Kiểm tra trên bản ghép

- `node --test tests/*.test.js`: **54/54 pass**, 0 fail/skip (52 gameplay + 2 daylight).
- ESLint `no-undef` trên app/core/minigame/world đã sửa: đạt.
- `node tests/browser/integrated-ui.cjs`: **20 tình huống đạt**, không page error/request lỗi. Chụp lại ba khu mẫu Ngõ Trọ, Phố Ẩm Thực, Bãi Xe ở 06/12/16/20/22 giờ; thêm cảnh mưa lúc 20:00 cho cả ba. Kiểm tra reduced motion đổi ánh sáng tức thì. Các mốc giờ/khí hậu là save fixture hợp lệ, không phải tuyến chơi từ ngày 1.
- Luồng mobile **390×844** thực tế: chọn Bãi Xe bằng dropdown HUD → chạm canvas → lượt tập → ca thật có tra sổ → qua mốc 11:00 → mở Tiện ích → Lưu → reload → mở bản đồ. **Không nhận công lần hai**, HUD và dropdown giữ đúng khu/buổi. Không tràn ngang (`390 <= 390`), canvas bắt đầu ở **252,83px**. Đây là viewport cảm ứng mô phỏng, chưa phải điện thoại vật lý.
- `node tests/browser/campaign-checkpoints.cjs`: **9 tình huống đạt** trên bản ghép: vé/tra sổ mobile, save giữa chuyến, hai phương án sửa Wave, phục vụ bàn gấp, cảnh báo nợ cho các hoạt động qua ngày và chọn ca tối thay lẩu.
- Kiểm tra bản HTML đóng gói: ảnh/sprite, di chuyển, bản đồ, lưu/reload; không cần tải tài nguyên bên ngoài. Cloud chặn URL `file:`, nên kiểm tra chạy bản HTML tự chứa qua HTTP nội bộ; chưa xác nhận mở trực tiếp file trên máy Windows của người dùng.
- Tuyến UI liên tục 30 ngày và nhánh bỏ hai kỳ đã kiểm tra trước khi ghép, xem `HANDOFF_GAMEPLAY.md`; không tuyên bố đã chạy lại toàn bộ hai tuyến ấy sau ghép. Luật gameplay không bị thay bởi bản Anti, và các test luật chạy lại đủ 54 test.

Ảnh và JSON: `/workspace/playtest/integrated-qa/`; ảnh bản đóng gói `/workspace/playtest/ban-day-du.png`.

## Xuất bản chơi thử

Không cần npm/build tool cho game. Công cụ đóng gói dùng thư viện chuẩn Python:

```bash
python3 scripts/build-playtest.py --output /workspace/playtest/VoDanh-BanDayDu.html
```

File kết quả khoảng 12 MB, nhúng CSS, JavaScript và 12 ảnh được game sử dụng. Không chứa save của QA; mở mới bắt đầu ngày 1, save của người chơi dùng localStorage của trình duyệt. File HTML là bản thử cá nhân, không phải site đã publish hay bản đã merge main. Người chơi tải về rồi mở bằng Chrome/Edge trên máy mình.

Chạy game từ source như cũ bằng `node server.js` ở thư mục repository. Playtest người thật về nhịp kiếm tiền, thời gian đọc vé và lựa chọn chuyến giao vẫn cần; xem các giới hạn kinh tế trong bàn giao gameplay.
