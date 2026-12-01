# Audit giao diện PC — Ngõ Nhỏ, Đời Lớn

Ngày 01/12/2026, nền mã `ffbc013`.

## Vấn đề

Thông tin phải xem liên tục (ngày/giờ, tiền/nợ, nghỉ và nhiệm vụ) nằm phía trên cảnh. Thanh tám khu lặp lựa chọn đã có trong bản đồ. Cột nhân vật/nhật ký và banner hướng dẫn chiếm thêm chiều ngang/dọc; tiện ích ít dùng vẫn hiện như nút chính. Người chơi phải chuyển mắt giữa nhiều vùng.

## Thay đổi đã làm

- PC từ 961px: một khung chơi 16:9 vừa màn hình. Ngày, giờ, thời tiết, tiền/nợ, Về trọ, Nhiệm vụ, Nhân vật và Cài đặt ở mép trên của chính khung này.
- Năm chỉ số ở mép dưới, lời nhắc hiện tại ở ngay trên. Bản đồ ở góc phải, dưới HUD. Cảnh báo/hướng dẫn vẫn lấy từ tiến trình thật; tiền nợ chi tiết có trong tooltip và Nhiệm vụ.
- Âm thanh, các mức âm lượng, phụ đề, toàn màn hình, Lưu và Chơi lại nằm trong Cài đặt. Có nút Đóng cố định khi cuộn, Escape và chạm/click ngoài để thoát. Mở tương tác/bản đồ sẽ đóng Cài đặt.
- Nhân vật chứa chỉ số cùng phần mở rộng kỹ năng, trang phục/phương tiện, thời tiết và nhật ký. Giữ dữ liệu gốc để cập nhật; không nhân bản các ID HUD.
- Bỏ thanh chọn tám khu và cột bên trên PC; bản đồ vẫn cho chọn đủ các điểm đến. Phím di chuyển, tương tác, cạnh khu và bản đồ vẫn dùng như trước.
- Giữ bố cục mobile với năm chỉ số cố định phía trên. Resize qua breakpoint trả các node về đúng vị trí, dùng lại sự kiện và trạng thái hiện có.

## Đo và kiểm tra

Trong Chromium tại 1440×900, cùng cảnh Ngõ Trọ: canvas bố cục cũ khoảng **1075×605**, mới **1414×795**, tăng khoảng **73% diện tích canvas**. Số đo cũ lấy bằng khôi phục vị trí DOM/CSS cũ trong cùng trang; bố cục mới có HUD phủ ở mép nên đây không phải tỷ lệ tăng diện tích cảnh không bị che. Chưa có nghiên cứu người chơi để định lượng mỏi mắt.

- `tests/browser/desktop-layout.cjs`: 1024×768, 1280×720, 1440×900, 1920×1080; kiểm tra HUD trong khung, tỷ lệ cảnh, các nút, mở/đóng Cài đặt, Nhân vật, bản đồ/nhiệm vụ/về trọ và resize qua lại.
- Nhóm mobile kiểm tra xoay máy, thoát Cài đặt và năm chỉ số trên 568/667/844/932px.
- Các kiểm tra nhạc/phim, nợ, nhật ký, giấc ngủ và bản đóng gói tiếp tục chạy. Driver kiểm thử đã chuyển từ thanh khu cũ sang bản đồ và mở Cài đặt trước khi bấm Lưu.
- `npm test` kiểm tra quy tắc và save; không đổi công thức mô phỏng trong đợt này.

## Giới hạn và bước tiếp

HUD ở mép giúp gom điểm nhìn nhưng vẫn phủ một phần mái nhà/chân cảnh. Cần người chơi thử vị trí nút, độ tương phản và mức che cảnh ở các khu đông người. Với cửa sổ hẹp dưới 961px, bố cục dự phòng trước đây vẫn được dùng. Chưa xác minh bằng máy Safari/Windows thật hoặc thử người dùng về độ mỏi mắt.
