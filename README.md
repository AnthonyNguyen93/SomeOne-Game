# Ngõ Nhỏ, Đời Lớn

Game mô phỏng mưu sinh ở Hà Nội. Minh lên thành phố học đại học, mang theo khoản nợ 15 triệu đồng và có 30 ngày để tìm cách trả. Có tám khu phố, tám nghề, các tuyến quan hệ với hàng xóm và ba kết cục cho tuyến nợ.

[Chơi bản online](https://anthonynguyen93.github.io/SomeOne-Game/) · [Tài liệu bàn giao](HANDOFF.md) · [Quyền sử dụng](QUYEN_SU_DUNG.md)

## Chạy từ một workspace mới

Khi kết nối GitHub trong Antigravity, Codex hoặc công cụ khác, chọn **AnthonyNguyen93/SomeOne-Game** và nhánh **`main`**. Nếu dùng terminal thì clone theo cách dưới đây.

```sh
git clone https://github.com/AnthonyNguyen93/SomeOne-Game.git
cd SomeOne-Game
node server.js
```

Mở [http://127.0.0.1:4175/](http://127.0.0.1:4175/). Dùng Node.js 22 trở lên. Game chạy bằng HTML, CSS và JavaScript. Tranh, phông chữ và âm thanh đã có trong repo. Máy chủ dev dùng Node.js chuẩn và chạy được ngay sau khi clone.

- Trên PC, thông tin chính và nút thường dùng nằm ngay trong khung chơi. Mở **Cài đặt** để chỉnh âm thanh, lưu hoặc chơi lại; **chân dung Minh ở góc trái** để xem chỉ số, kỹ năng, trang phục và nhật ký.
- Trên điện thoại, xoay ngang trước khi chơi. Năm chỉ số Thể lực, Tinh thần, Độ no, Sức khỏe, Sạch sẽ luôn hiện ở đầu màn hình, cả khi mở tương tác hoặc làm ca. Số và thanh chuyển vàng/đỏ kèm dấu ! khi xuống thấp.
- **Âm lượng → Tiếng người** điều chỉnh riêng 48 câu tiếng phố theo khu, buổi và trời mưa. Có thể bật/tắt **Phụ đề tiếng phố**.
- **Về Trọ → Ngủ qua đêm** mở tranh ngõ trọ và dự kiến phí. Xác nhận **Tắt đèn, đi ngủ** để qua đêm, rồi xem cảnh thức dậy. Có thể bỏ qua chuyển cảnh; ván vẫn tự lưu ngay khi xác nhận ngủ.
- Bấm **Bắt đầu phim** để nghe nhạc mở đầu. Với ván đang chơi, chọn **Nhiệm vụ → Xem lại → Xem lại phim mở đầu**.
- Bảng **Nhiệm vụ** chỉ hiện việc trước mắt và những lời hẹn hoặc mục tiêu Minh đang theo dõi. Hỏi người trong phố để tìm thêm việc.
- Dùng **A/D** để di chuyển, **E** để tương tác, **M** hoặc bản đồ thu nhỏ để chọn khu. Đến mép khu, giữ hướng đi thêm 0,3 giây hoặc bấm **E** để sang; cũng có thể bấm biển chỉ đường. Đi bộ tốn 15 phút và 1 Thể lực cho mỗi khu đi qua, dù đi qua mép đường hay dùng bản đồ. Đóng bảng hoặc đi bằng bản đồ xong có thể dùng phím ngay.

## Kiểm thử

```sh
npm ci
npm test
npx playwright install chromium
```

Giữ `node server.js` chạy trong terminal thứ nhất. Ở terminal thứ hai, chạy `npm run test:browser` để thử giao diện điện thoại, nhạc phim, bản đồ và tuyến nợ. Kết quả và ảnh chụp nằm trong `.test-output/`.

[Xem cách dùng Chromium đã có sẵn, tìm mã nguồn, dựng HTML và cập nhật GitHub Pages](HANDOFF.md).
