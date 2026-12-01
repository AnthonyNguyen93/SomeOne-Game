# Bản chơi trên điện thoại

- Điện thoại phải xoay ngang; màn hình dọc hiện hướng dẫn tắt khóa xoay.
- Khi xoay dọc: khóa thao tác, tạm dừng chuyển động và đồng hồ ca làm, giảm âm thanh. Xoay ngang tiếp tục ca; giữ nguyên trạng thái tạm dừng thủ công.
- Giao diện ngang giữ tiền, nợ, giờ, bản đồ, nhiệm vụ và nút cảm ứng. Nút **Thể trạng** mở các chỉ số đã thu gọn khỏi khung chơi.
- Đã sửa chân nhân vật chính và người đi phố: giữ đủ độ rộng quần, nối khớp gối/cổ chân, tách nón và túi khỏi chân; chân trụ gần thẳng, chân nhấc gập gối. Người dùng đã xác nhận mở được website trên điện thoại trước khi sửa.
- Thân trên và tay Minh lấy trọn từ hình toàn thân gốc, dùng chung tỷ lệ để giữ đủ tay áo, cổ tay và bàn tay; không ghép/co riêng từng mảnh tay.

## Kiểm tra

```sh
PORT=3000 node server.js
node tests/browser/mobile-landscape.cjs
node tests/browser/character-anatomy.cjs
node --test tests/*.test.js
```

Bài kiểm tra trình duyệt dùng Chromium, xoay thiết bị giả lập giữa 390×844, 844×390 và 667×375, kiểm tra cảm ứng, bản đồ, thể trạng, đóng băng/tiếp tục ca và tạm dừng thủ công. Máy tính có màn hình dọc vẫn chơi được.

Kiểm tra hình người quét 65 tư thế đứng/đi của Minh, 48 tư thế cho mỗi mẫu người đi phố, chân của NPC đứng tại chỗ và 4 tư thế Bà Tâm. Kiểm tra độ dày bắp chân, hàng pixel liên tục, nền bàn chân, giữ nguyên nón và ảnh hai hướng. Hông và hai đùi được nối dưới cùng tọa độ gốc, chiều dài chân cố định; tốc độ và sải chân được chỉnh cùng nhau để hạn chế trượt nền. Không thay đổi dữ liệu lưu.

Lượt audit bổ sung kiểm tra đường viền vai, các mảnh tay/chân/phụ kiện rời, kích thước bàn tay so với hình tham chiếu và 64 trường hợp qua đường render thật: 4 trang phục × 4 buổi × đứng/đi × trái/phải. Xem `CHARACTER_AUDIT.md` để biết nguyên nhân lỗi tay và bằng chứng hồi quy.

## Phát hành

```sh
python3 scripts/build-playtest.py --output /workspace/playtest/VoDanh-DienThoai.html
```

Nhánh `gh-pages` chỉ chứa bản HTML độc lập dưới tên `index.html`, `.nojekyll` và thông tin bản phát hành. Cần chủ repo bật **Settings → Pages → Deploy from a branch → gh-pages → /(root)**. Việc đẩy nhánh không tự xác nhận website đã được bật; kiểm tra URL do GitHub cung cấp sau khi triển khai thành công.
