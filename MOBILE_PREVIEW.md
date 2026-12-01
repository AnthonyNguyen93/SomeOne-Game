# Bản chơi trên điện thoại

- Điện thoại phải xoay ngang; màn hình dọc hiện hướng dẫn tắt khóa xoay.
- Khi xoay dọc: khóa thao tác, tạm dừng chuyển động và đồng hồ ca làm, giảm âm thanh. Xoay ngang tiếp tục ca; giữ nguyên trạng thái tạm dừng thủ công.
- Giao diện ngang giữ tiền, nợ, giờ, bản đồ, nhiệm vụ và nút cảm ứng. Nút **Thể trạng** mở các chỉ số đã thu gọn khỏi khung chơi.
- Minh và NPC đi bằng khung vẽ nguyên người lấy từ bản đầu. Các khung đã căn theo thân và mặt đường, có thêm ảnh trung gian qua những đoạn chuyển tư thế phù hợp.

## Kiểm tra

```sh
PORT=3000 node server.js
node tests/browser/mobile-landscape.cjs
node tests/browser/character-anatomy.cjs
node --test tests/*.test.js
```

Bài kiểm tra trình duyệt dùng Chromium, xoay thiết bị giả lập giữa 390×844, 844×390 và 667×375, kiểm tra cảm ứng, bản đồ, thể trạng, đóng băng/tiếp tục ca và tạm dừng thủ công. Máy tính có màn hình dọc vẫn chơi được.

Kiểm tra hình người quét 32 vị trí phát cho Minh và từng mẫu NPC để kiểm tra đường nền chân, khớp eo và các mảnh hình rời. Xem `CHARACTER_AUDIT.md` để biết nguồn tranh và cách căn khung.

## Phát hành

```sh
python3 scripts/build-playtest.py --output /workspace/playtest/VoDanh-DienThoai.html
```

Nhánh `gh-pages` chỉ chứa bản HTML độc lập dưới tên `index.html`, `.nojekyll` và thông tin bản phát hành. Cần chủ repo bật **Settings → Pages → Deploy from a branch → gh-pages → /(root)**. Việc đẩy nhánh không tự xác nhận website đã được bật; kiểm tra URL do GitHub cung cấp sau khi triển khai thành công.
