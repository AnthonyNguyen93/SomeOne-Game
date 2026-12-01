# Audit hình nhân vật

## Lỗi tay và cách sửa

Thân áo trong `minh-rig.webp` đã chứa bắp tay và tay áo. Renderer trước đó đặt thêm một bắp tay độc lập ở sai vị trí vai. Khi vung tay, phần này nhô ra khỏi áo; việc đổi lớp vẽ không giải quyết được hình vẽ bị lặp.

Lần sửa bằng cách ghép riêng cẳng tay đã bỏ được phần vẽ trùng, nhưng tiếp tục ép nhỏ bàn tay so với hình nhân vật gốc. Kiểm tra đường viền vai không đo được lỗi tỷ lệ này.

Renderer hiện lấy nguyên thân trên, tay áo, cổ tay và bàn tay từ hình toàn thân tham chiếu trong cùng sprite sheet. Các phần này dùng chung một tỷ lệ theo chiều cao nhân vật; không co riêng từng mảnh tay. Hình được đặt theo tâm hông, giữ cổ tay/ngón tay dưới mép áo và đung đưa nhẹ bằng biến dạng liên tục dưới khuỷu. Giữ nguyên sửa chữa chân và phụ kiện đã phát hành.

## Phạm vi đã kiểm tra

- 65 tư thế đứng/đi của Minh và 48 tư thế cho mỗi mẫu người đi phố; hai hướng quay.
- Đường viền vai phía trên khuỷu tay, các mảnh hình rời, độ dày chân, giày chạm đất, nón và túi. Kiểm tra thêm các khung NPC đứng và Bà Tâm.
- Diện tích và chiều rộng bàn tay lớn nhất so với hình toàn thân gốc, qua toàn bộ chu kỳ bước và tư thế đứng.
- 64 lần vẽ qua renderer thật: 4 trang phục × sáng/trưa/chiều/tối × đứng/đi × trái/phải.
- 46 trường hợp kiểm tra phố: 8 khu, ánh sáng, mưa đêm, hội thoại, bản đồ, di chuyển/dừng, lưu/tải, cảm ứng và giảm chuyển động.
- Điện thoại: xoay dọc khóa thao tác và dừng ca; xoay ngang chơi tiếp; giữ trạng thái tạm dừng thủ công.

## Bằng chứng hồi quy

Kiểm tra cũ tập trung vào chân nên đã bỏ sót tay. Bài kiểm tra mới so đường viền phần vai qua cả chu kỳ bước với tư thế đứng, đồng thời tìm mảnh tay/chân/phụ kiện tách rời.

Chạy lại renderer vẽ trùng tay phát hiện phần tay áo thừa ở vai: tỷ lệ pixel nhô ngoài đường viền khoảng 2,5%. Renderer hiện có tỷ lệ này bằng 0.

Bài kiểm tra tỷ lệ mới phát hiện bản ghép cẳng tay chỉ còn khoảng 55–60% diện tích vùng da bàn tay tham chiếu, chiều rộng nhỏ nhất chỉ bằng một nửa. Bản lấy trọn tay từ tranh gốc đạt khoảng 96–102% diện tích tham chiếu qua các tư thế; sai khác nhỏ đến từ lấy mẫu pixel. Qua các trang phục và buổi, biến động diện tích hình người khoảng 0,41%, dưới ngưỡng 3% khi đổi ánh sáng.

```sh
node tests/browser/character-anatomy.cjs
node tests/browser/painted-world.cjs
node tests/browser/mobile-landscape.cjs
node --test tests/*.test.js
```

Các kiểm tra trình duyệt dùng Chromium và thiết bị di động giả lập. Ảnh phóng to và video chu kỳ bước được xem lại trước khi phát hành; chưa thay cho kiểm tra trên mọi mẫu điện thoại thật.
