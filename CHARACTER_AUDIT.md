# Audit hình nhân vật

## Chu kỳ đi hiện tại

Minh và bốn mẫu NPC dùng tranh vẽ nguyên người từ các bảng `minh-walk.webp` và `crowd.webp` của bản đầu. Ảnh đứng lấy từ `minh-idle.webp` và `crowd-idle.webp`. Hai bảng dùng trong game là `full-body-walk.webp` và `full-body-idle.webp`. Các tư thế được căn theo thân và mặt đường. Những đoạn chuyển tư thế phù hợp có thêm ảnh trung gian tạo bằng cách theo dõi dịch chuyển của các điểm ảnh. Một số đoạn giữ tư thế gần nhất để tránh nhòe hoặc biến dạng bàn chân khi hai chân lướt qua nhau.

Chu kỳ chạy theo quãng đường. Minh đi ở tốc độ bản đầu là 225 pixel/giây và bắt đầu lại từ tư thế chân gần nhau khi đổi hướng. NPC giảm tốc trước điểm dừng rồi quay đầu trong lúc đứng. Mỗi chu kỳ có 32 vị trí phát, trong đó có một số tư thế được giữ qua hai vị trí để bảo toàn hình vẽ.

Kiểm tra tự động bao phủ 160 vị trí phát của Minh và NPC. Kiểm tra xác nhận eo liền, không có mảnh tay chân tách rời và bàn chân giữ đường nền. Video cảnh phố trên trình duyệt điện thoại giả lập cho thấy đi, dừng và đổi hướng.

## Các lần sửa trước bằng khung ghép

## Lỗi tay và cách sửa

Thân áo trong `minh-rig.webp` đã chứa bắp tay và tay áo. Renderer trước đó đặt thêm một bắp tay độc lập ở sai vị trí vai. Khi vung tay, phần này nhô ra khỏi áo; việc đổi lớp vẽ không giải quyết được hình vẽ bị lặp.

Lần sửa bằng cách ghép riêng cẳng tay đã bỏ được phần vẽ trùng, nhưng tiếp tục ép nhỏ bàn tay so với hình nhân vật gốc. Kiểm tra đường viền vai không đo được lỗi tỷ lệ này.

Bản ghép cuối lấy nguyên thân trên, tay áo, cổ tay và bàn tay từ hình toàn thân tham chiếu trong cùng sprite sheet. Các phần này dùng chung một tỷ lệ theo chiều cao nhân vật; không co riêng từng mảnh tay. Hình được đặt theo tâm hông và giữ đủ cổ tay/ngón tay dưới mép áo.

## Chân rời thân và nhịp đi

Bản ghép trước cắt thân sát eo, không giữ đủ phần hông/quần che gốc đùi. Thân dưới còn bị dịch riêng trong khi hai chân dùng tọa độ khác; chiều dài đùi/cẳng chân thay đổi theo pha để cố giữ bàn chân sát nền. Kiểm tra pixel liền nhau không đánh giá được các lỗi chuyển động này.

Bản ghép đó giữ vùng hông nguyên từ tranh để phủ cả hai gốc đùi. Thân, hông và hai khớp háng dùng chung tọa độ gốc. Đùi và cẳng chân giữ chiều dài cố định; thân chuyển trọng lượng theo chân trụ. Bàn chân có pha chạm gót, đặt phẳng và nhấc gót; chân đang đưa về trước nhấc thấp rồi tiếp đất với vận tốc tương thích với nền. Khi mục tiêu nằm ngoài tầm với, cả mắt cá/giày dùng điểm đã giải được, tránh vẽ giày tách khỏi cẳng chân.

Sải chân Minh được khớp với khoảng 148 pixel mỗi chu kỳ, tốc độ đi 175 pixel/giây. Bắt đầu bước từ tư thế hai chân gần nhau; đổi hướng theo vận tốc thực; không diễn bước đi/phát tiếng chân khi bị tường chặn. NPC tăng/giảm tốc trước điểm dừng, đứng lại rồi mới quay đầu và đi tiếp. Vùng hông và bàn tay dùng chung chuyển động với thân, không có phép dịch riêng làm lệch khớp.

## Phạm vi đã kiểm tra

- 65 tư thế đứng/đi của Minh và 48 tư thế cho mỗi mẫu người đi phố; hai hướng quay.
- Đường viền vai phía trên khuỷu tay, các mảnh hình rời, độ dày chân, giày chạm đất, nón và túi. Kiểm tra thêm các khung NPC đứng và Bà Tâm.
- Diện tích và chiều rộng bàn tay lớn nhất so với hình toàn thân gốc, qua toàn bộ chu kỳ bước và tư thế đứng.
- Chiều dài xương cố định, khớp háng theo tọa độ gốc của thân, chân trụ đứng yên trên nền khi thân tiến, không xuyên nền, mắt cá luôn nối với cẳng chân. Kiểm tra đổi hướng, NPC dừng/quay/tăng tốc và nhân vật chạm tường.
- 64 lần vẽ qua renderer thật: 4 trang phục × sáng/trưa/chiều/tối × đứng/đi × trái/phải.
- 46 trường hợp kiểm tra phố: 8 khu, ánh sáng, mưa đêm, hội thoại, bản đồ, di chuyển/dừng, lưu/tải, cảm ứng và giảm chuyển động.
- Điện thoại: xoay dọc khóa thao tác và dừng ca; xoay ngang chơi tiếp; giữ trạng thái tạm dừng thủ công.

## Bằng chứng hồi quy

Kiểm tra cũ tập trung vào chân nên đã bỏ sót tay. Bài kiểm tra mới so đường viền phần vai qua cả chu kỳ bước với tư thế đứng, đồng thời tìm mảnh tay/chân/phụ kiện tách rời.

Chạy lại renderer vẽ trùng tay phát hiện phần tay áo thừa ở vai: tỷ lệ pixel nhô ngoài đường viền khoảng 2,5%. Lượt sửa đó có tỷ lệ này bằng 0.

Bài kiểm tra tỷ lệ mới phát hiện bản ghép cẳng tay chỉ còn khoảng 55–60% diện tích vùng da bàn tay tham chiếu, chiều rộng nhỏ nhất chỉ bằng một nửa. Bản lấy trọn tay từ tranh gốc giữ gần kích thước tham chiếu qua các tư thế; sai khác nhỏ đến từ lấy mẫu pixel. Sau thay đổi chuyển động, tay, nón, phụ kiện và đường viền vai vẫn được kiểm tra. Các kiểm tra hình tĩnh được bổ sung bằng video đi/dừng/đổi hướng quay ngay trong cảnh phố trên màn hình điện thoại giả lập.

```sh
node tests/browser/character-anatomy.cjs
node tests/browser/painted-world.cjs
node tests/browser/mobile-landscape.cjs
node tests/browser/living-street.cjs
node --test tests/*.test.js
```

Các kiểm tra trình duyệt dùng Chromium và thiết bị di động giả lập. Ảnh phóng to và video chu kỳ bước được xem lại trước khi phát hành; chưa thay cho kiểm tra trên mọi mẫu điện thoại thật.
