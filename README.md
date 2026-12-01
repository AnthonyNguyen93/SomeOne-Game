# Ngõ Nhỏ, Đời Lớn — Bản chơi

[Chơi ngay](https://anthonynguyen93.github.io/SomeOne-Game/)

Bản dựng từ commit nguồn [`cec0c70`](https://github.com/AnthonyNguyen93/SomeOne-Game/commit/cec0c70a992e3a0c48e9d23d5b3a89bb4425f412) trên nhánh `main`.

Sửa tương phản nút, banner thời gian và nhãn cảnh; ca Trông xe vừa khung laptop, Phụ hồ đúng ảnh/nội dung, cảnh ngủ chỉ một ảnh và một màn sáng. Đóng bảng trả focus về game; giữ A/D ở mép hoặc bấm E để chuyển khu. Giữ nguyên kinh tế, chỉ số và cốt truyện.

Chân dung Minh ở góc trái HUD trên PC/mobile, bấm để mở thông tin nhân vật. Avatar trong hộp thoại giữ kích thước nhỏ, không còn bị kéo giãn.

PC: ngày/giờ, tiền/nợ, Về trọ và Nhiệm vụ nằm trong khung chơi; tiện ích gom vào Cài đặt, Nhân vật mở kỹ năng/trang phục/nhật ký. Khung 16:9 lớn hơn, có chỉ số và hướng dẫn ở mép dưới.

Năm chỉ số thể trạng luôn hiện trên màn hình điện thoại ngang, kể cả trong tương tác và minigame. Có số /100, thanh mức và cảnh báo thấp; thanh điều hướng gọn hơn trên điện thoại rộng.

Sửa bảng Tiện ích trên điện thoại: có nút Đóng luôn hiện khi cuộn, bấm lại Tiện ích hoặc chạm ngoài bảng để thoát, tự đóng khi mở tương tác/bản đồ.

48 câu tiếng phố theo bối cảnh, âm lượng/phụ đề riêng và cảnh về trọ — ngủ — thức dậy. Giữ tương thích dữ liệu ván trước khi đổi tên.

Kiểm chứng: 88 kiểm thử logic, nhóm trình duyệt (desktop/điện thoại ngang), nghiệm thu trọn ca Trông xe/Phụ hồ tại 1024×768, 1015×922, 1280×800, màn sáng ở ba kích thước điện thoại ngang, bản HTML tự chứa và lưu/tải lại.

Mã nguồn và hướng dẫn phát triển ở [nhánh main](https://github.com/AnthonyNguyen93/SomeOne-Game/tree/main). Nhánh này chứa bản HTML được dựng bằng `scripts/build-playtest.py`; không sửa mã game trực tiếp tại đây.

## Nguồn âm thanh

Giọng tổng hợp Piper VAIS1000, dữ liệu VAIS 1000 theo CC BY 4.0; lời thoại được viết và âm thanh được xử lý cho dự án. [Nguồn giọng phố và giấy phép](https://github.com/AnthonyNguyen93/SomeOne-Game/blob/main/assets/audio/ATTRIBUTION.md).
