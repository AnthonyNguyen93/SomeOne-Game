# Audit hình nhân vật

## Lỗi tay và cách sửa

Thân áo trong `minh-rig.webp` đã chứa bắp tay và tay áo. Renderer trước đó đặt thêm một bắp tay độc lập ở sai vị trí vai. Khi vung tay, phần này nhô ra khỏi áo; việc đổi lớp vẽ không giải quyết được hình vẽ bị lặp.

Renderer hiện giữ bắp tay đã vẽ trong tranh, chỉ ghép cẳng tay vào mép tay áo. Cẳng tay phía sau nằm sau thân; cẳng tay phía trước nằm trước thân. Điểm nối di chuyển cùng nhịp thân, không dùng thêm một vai độc lập. Giữ nguyên sửa chữa chân và phụ kiện đã phát hành.

## Phạm vi đã kiểm tra

- 65 tư thế đứng/đi của Minh và 48 tư thế cho mỗi mẫu người đi phố; hai hướng quay.
- Đường viền vai phía trên khuỷu tay, các mảnh hình rời, độ dày chân, giày chạm đất, nón và túi. Kiểm tra thêm các khung NPC đứng và Bà Tâm.
- 64 lần vẽ qua renderer thật: 4 trang phục × sáng/trưa/chiều/tối × đứng/đi × trái/phải.
- 46 trường hợp kiểm tra phố: 8 khu, ánh sáng, mưa đêm, hội thoại, bản đồ, di chuyển/dừng, lưu/tải, cảm ứng và giảm chuyển động.
- Điện thoại: xoay dọc khóa thao tác và dừng ca; xoay ngang chơi tiếp; giữ trạng thái tạm dừng thủ công.

## Bằng chứng hồi quy

Kiểm tra cũ tập trung vào chân nên đã bỏ sót tay. Bài kiểm tra mới so đường viền phần vai qua cả chu kỳ bước với tư thế đứng, đồng thời tìm mảnh tay/chân/phụ kiện tách rời.

Chạy cùng bài kiểm tra trên renderer trước sửa phát hiện phần tay áo thừa ở vai: tỷ lệ pixel nhô ngoài đường viền khoảng 2,5%. Renderer đã sửa có tỷ lệ này bằng 0. Qua các trang phục và buổi, biến động diện tích hình người khoảng 0,43%, dưới ngưỡng 3% dành cho sai khác lấy mẫu khi đổi ánh sáng.

```sh
node tests/browser/character-anatomy.cjs
node tests/browser/painted-world.cjs
node tests/browser/mobile-landscape.cjs
node --test tests/*.test.js
```

Các kiểm tra trình duyệt dùng Chromium và thiết bị di động giả lập. Ảnh phóng to và video chu kỳ bước được xem lại trước khi phát hành; chưa thay cho kiểm tra trên mọi mẫu điện thoại thật.
