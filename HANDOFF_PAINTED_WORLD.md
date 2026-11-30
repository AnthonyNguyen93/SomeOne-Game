# Bàn giao bản tranh động — tám khu phố

> Bản tiếp nối xử lý cảm giác thời gian, chuyển động, âm thanh và quan hệ: [AUDIT_GAME_FEEL.md](AUDIT_GAME_FEEL.md). File mới là `VoDanh-PhoSong.html`; nội dung dưới ghi lại đợt tranh động trước đó.

## Phạm vi

Tiếp nối `afe2ab7` (minigame 2.0) và `f66f9cf` (cảnh thử Ngõ Trọ). Người dùng đã duyệt khung Ngõ Trọ và bản animation, sau đó yêu cầu áp dụng cùng phong cách cho toàn bộ cảnh ngoài, giao diện, nhân vật, ánh sáng theo buổi và chuyển động. Nhánh triển khai: `codex/painted-world`.

Đây là tích hợp vào game chính, có tiến trình nghề, nhiệm vụ, nợ và tám minigame; không phải chỉ là màn concept với nút vẽ trong ảnh. Nút giao diện dùng DOM thật, ảnh nền không chứa chữ/UI hay người đứng cố định. Giữ game save và luật kinh tế hiện có.

## Tranh và giao diện

- Tạo lại tám nền: Ngõ Trọ, Mặt Phố Cổ, Phố Ẩm Thực, Bãi Xe/Văn Phòng, Công Trường/Phế Liệu, Chợ/Sửa Xe, Công Viên Bờ Hồ, Ngõ Đèn Mờ. Dùng khung Ngõ Trọ đã duyệt và tranh minigame làm tham chiếu. Mỗi khu là một nền liền, không ghép lặp các nửa phố khác nhau.
- Tạo atlas NPC mới cho Chú Hùng, Chị Hoa, Anh Tuấn, Bác Ba, Cô Lan, Cụ Kính, tiếp tân Linh và một người bán hàng; Bà Tâm dùng atlas quạt đã duyệt. Tách toàn bộ NPC khỏi nền, gồm tiếp tân từng được vẽ sẵn trong ảnh cũ.
- Tạo ba chân dung Minh theo tâm trạng, bộ đi bộ mới và bộ người đi đường có cả đi/đứng. Giữ bản đứng của Minh và Bà Tâm từ cảnh thử đã duyệt.
- Tạo chất giấy xanh rêu/giấy vàng để dùng cho HUD, thanh khu, phiếu truyện, nhật ký và modal. Bản đồ có tám ảnh địa điểm thật; hội thoại có chân dung NPC. Mở đầu và các cửa sổ địa điểm có ảnh theo khu. Giữ các thông tin tiền/nợ, nút và ID thao tác.
- `assets/painted/manifest.json` ghi nguồn PNG do công cụ sinh ảnh tạo ra và SHA-256. Các PNG gốc giữ ở `/workspace/generated_images/`. Bản chạy dùng WebP chất lượng 92, giữ alpha, tổng khoảng 8 MB cho 16 asset; chuyển định dạng để giảm tải, không vẽ sửa ảnh bằng Python.

## Ánh sáng và chuyển động

- Nền được tạo dưới sáng trung tính, không có bóng nắng dài và đèn phát sáng vẽ sẵn. Game dựng màu sáng 06–10h, trưa 11–13h, chiều 14–17h, tối từ 18h và đêm khuya từ 22h theo cùng mốc HUD.
- Sáng và chiều đổi hướng bóng; trưa bóng ngắn. Bóng có phần tiếp xúc chân và bóng dáng người chiếu lên mặt đường, lấy từ alpha sprite hiện tại. Tối chọn hướng theo đèn gần nhân vật; mưa giảm độ đậm bóng.
- Vị trí đèn được căn theo bóng đèn thật trên từng nền, thêm quầng đèn và phản sáng mặt đường. Công viên có lớp trời tối riêng. Nhãn người/địa điểm được vẽ sau lớp màu đêm/mưa để vẫn đọc được. Không có quầng sáng chạy theo Minh.
- Minh có 12 khung đi, hai khung đứng; neo thân và chân ổn định, tỷ lệ cả chu kỳ cố định. Chạy bằng `requestAnimationFrame`, tăng/giảm vận tốc nhẹ và chọn khung theo quãng đường đi, tránh chân chạy tại chỗ khi đang giảm tốc. Hướng trái lật sprite phải.
- Bà Tâm có bốn tư thế quạt; các NPC khác thở nhẹ. Người đi đường có bốn khung đi/người và tư thế đứng riêng. Hơi trà, hơi nồi, lá rơi và gợn nước là lớp chuyển động nhẹ trong cảnh.
- Tạm dừng khi mở menu/hội thoại giữ cả chuyển động nhân vật. Reduced motion bỏ chuyển động trang trí/nhịp thở và đổi ánh sáng tức thì; thao tác di chuyển của người chơi vẫn hoạt động.
- Có nút giữ trái/phải và Tương tác trên mobile, xử lý cả pointer cancel/lost capture. E nói chuyện khi đứng gần NPC. Click người sẽ dừng cạnh người đó, không đi chồng vào cùng tọa độ. Khung cảnh giữ tỷ lệ 16:9 và tự tính kích thước theo khoảng màn hình còn lại.
- Điểm Karaoke chuyển từ x=565 sang x=800 để khớp cửa mới. Các điểm cốt truyện như Chị Hoa x=410 giữ nguyên.

## Kiểm chứng và giới hạn

- `node --test tests/*.test.js`: **65/65 đạt**, gồm kiểm tra quãng đường/chu kỳ ở 30/60/120 FPS, dừng bên NPC/quyết toán callback một lần và cấu hình tám khu/đèn/buổi.
- `tests/browser/painted-world.cjs`: **46 tình huống đạt**, không page error hoặc request lỗi. Chụp tám khu × năm mốc 06/12/16/20/23h; so độ sáng đêm/trưa, thêm mưa đêm, hội thoại E, bản đồ có tranh, đi/dừng, lưu/reload, mobile giữ/hủy chạm và reduced motion.
- `tests/browser/workshop-v2.cjs`: **21 tình huống đạt**, không page error; đủ tám nghề hoàn chỉnh trên desktop và mobile, cộng các nhánh sai/lưu ca. Minigame 2.0 giữ luật và bộ tranh đã có.
- Hồi quy: `campaign.cjs` **18 đạt**, `campaign-checkpoints.cjs` **9 đạt**, `integrated-ui.cjs` **20 đạt**, không page error. Giữ luồng cốt truyện, ca đặc biệt, ánh sáng/HUD mobile và lưu/reload.
- `workshop-bundle.cjs`: bắt đầu game mới trong HTML xuất cuối, chơi ve chai 9/9, không tiền đền, giữ tiền sau lưu/reload và không request tài nguyên ngoài. Ảnh CSS và sprite/nền mới nằm trong file.
- Đo 179 khoảng khung khi Minh đi ở Công Viên trong HTML xuất, Chromium headless: trung vị **16,7 ms**, p95 **16,8 ms** (xấp xỉ 60 FPS trong phép đo này). Kiểm tra thêm nhập liệu không làm nhân vật chạy và toàn bộ canvas nằm trong viewport desktop 1440×900. Kết quả trong `performance.json`; đây không phải phép đo trên điện thoại người dùng.
- Ảnh/JSON/log được ghi trong `/workspace/playtest/painted-qa/` và các thư mục con `workshop`, `campaign`, `checkpoints`, `integrated`, `bundle`. Không dùng tuyến 30 ngày của đợt cũ làm bằng chứng cân bằng mới.

Đây là animation sprite vẽ khung hình, không phải rig 3D; các NPC không có cùng số khung với Minh. Viewport mobile là mô phỏng Chromium, chưa đo trên điện thoại vật lý. Không cam kết cùng FPS trên mọi máy. Video là quay bản đang chạy với các mốc giờ/khu đặt bằng fixture để so phong cách, không phải tuyến chơi kiếm tiền liên tục.

## Bản chơi

```bash
node server.js
python3 scripts/build-playtest.py --output /workspace/playtest/VoDanh-BanTranh-Dong.html
```

HTML tự chứa khoảng 25 MB, 19 ảnh nhúng gồm 16 ảnh ngoài phố/UI và ba atlas minigame. Công cụ đóng gói nhúng cả URL ảnh trong CSS và JavaScript, hỗ trợ PNG/JPEG/WebP. Không kèm save QA. Kiểm tra HTML qua HTTP nội bộ; Cloud chặn URL `file:`, nên không xác nhận bằng trình duyệt Cloud việc mở file trực tiếp trên Windows. Người dùng tải HTML rồi mở Chrome/Edge.

Video `/workspace/playtest/VoDanh-Tranh-Dong-8Khu.mp4` dài khoảng 27 giây quay giao diện game thật; ảnh `/workspace/playtest/VoDanh-BonBuoi.jpg` so bốn buổi tại cùng Ngõ Trọ. Save cũ được đọc theo cùng định dạng/storage key khi dùng cùng origin; trình duyệt có thể tách dữ liệu của các file HTML khác đường dẫn, nên không khẳng định file tải mới tự lấy save của file tải cũ.

Bản minigame 2.0 và cảnh thử HTML cũ vẫn giữ trong thư mục playtest để đối chiếu. Chưa push/merge main.
