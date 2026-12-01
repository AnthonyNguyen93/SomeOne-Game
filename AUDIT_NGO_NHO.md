# Audit Ngõ Nhỏ, Đời Lớn

Ngày 01/12/2026. Nền mã nguồn được kiểm tra: `91304bc` trên `main`; các thay đổi tiếng phố, giấc ngủ và tên game đi cùng tài liệu này.

## Những điểm đã sửa trong đợt này

| Vấn đề quan sát được | Thay đổi và kiểm chứng |
|---|---|
| Bốn câu dùng chung cho tám khu; công trường và bờ hồ có thể nghe cùng câu ngõ trọ | 48 MP3 với danh mục duy nhất theo tám khu × ngày/tối/mưa, hai câu mỗi nhóm. Test kiểm tra mọi nhóm, tính duy nhất, chống lặp và giải mã cả 48 file trong Chromium. |
| Không chỉnh riêng giọng nói, không biết chính xác câu vừa nghe | Thêm âm lượng Tiếng người và phụ đề có thể tắt. Dừng giọng cũ khi đổi cảnh/menu/mute/ẩn tab/xoay dọc, không chen vào phim hay minigame. Một model tổng hợp, chưa phải nhiều giọng nhân vật. |
| Ngủ nhảy ngày ngay, thiếu cảm giác về nhà và nghỉ | Cảnh ngõ trọ, tranh Minh ngủ, tối dần, sáng mới; có bỏ qua và giảm chuyển động. Test desktop 1440×1000 và điện thoại ngang 844×390; nút nằm trong viewport. |
| Khó dự tính phí xe + trọ, nhất là trường hợp phí xe làm hết tiền trọ | Hiện chi phí trước xác nhận, cảnh báo đói và phải ngủ ngoài trời. Cùng hàm `getNightStay()` được dùng trong dự tính và quyết toán. Giữ thứ tự thuê xe → tiền trọ như trước. Vé số chưa dò được ghi rõ là ước tính. |
| Đóng/reload trong cảnh mới có thể làm mất hoặc tính lặp một đêm nếu chỉ dựa vào timer | Quyết toán/lưu một lần ngay khi xác nhận; hoạt cảnh chỉ trình bày. Test hủy trước xác nhận, đóng/reload sau xác nhận, ngủ ngoài trời, kỳ nợ ngày 7 và kết thúc ngày 30. |
| Tab có thể lọt ra nền ở modal thông thường | Mở rộng giữ focus cho các modal, gồm button, input, select và summary; focus vào dialog khi mở. |

## Gameplay: phát hiện còn lại, theo ưu tiên

### P1 — Nhịp kinh tế dễ nghiêng mạnh theo số ca và kỹ năng

Chạy `node tests/campaign-economy-audit.js` với lịch có sẵn (tắt sự kiện/thời tiết ngẫu nhiên, không tiền trời cho): một ca/ngày và sai mỗi bốn ca kết `DEBT_CRUSHED` ở ngày 14; hai ca/ngày, sai mỗi 30 ca, trả hết ngày 19, kết `DEBT_FREE_SURVIVOR`, giữ 18.410.000đ ngày 30. Phần công trên lương nền do kỹ năng/thành tích là 17.437.000đ trong tổng 36.995.000đ. Thử cap 1,4 trong chính audit vẫn trả hết ngày 19.

Đây là lịch máy biết luật, không chứng minh người mới quá dễ hay quá khó. Nên đo 5–10 phiên người mới: ngày lỡ hạn đầu, số ca bỏ dở, thời gian tìm việc/ăn/nghỉ, và tỷ lệ hiểu nợ. Ưu tiên cải thiện hướng dẫn/nhịp thưởng trước khi giảm lương hàng loạt. Đợt này giữ nguyên cân bằng và save.

### P1 — Chất lượng diễn xuất và đối thoại cần vòng biên tập/lồng tiếng riêng

Đã khắc phục sai bối cảnh và lặp bốn câu, nhưng vẫn là một model TTS. Giải mã/độ dài đúng không thay thế nghe duyệt của người Việt. Nên nghe chọn lọc câu dài, số tiền, tên riêng và các câu cảm xúc; thu hoặc cấp phép thêm giọng Bắc nam/nữ cho NPC chính. Nếu thêm giọng mới phải giữ nguồn/quyền sử dụng và giới hạn âm lượng. Chưa lồng tiếng toàn bộ nhánh thoại/cốt truyện.

### P2 — Giảm lặp ở nửa sau ván

Tám nghề có thao tác khác nhau và ca quen, nhưng lịch tối ưu vẫn có thể lặp một nghề. Có thể thêm đơn hàng theo ngày, khách quen có thay đổi nhỏ và hệ quả quan hệ; thưởng lựa chọn thay vì buộc làm thêm. Cần thử nghiệm riêng để tránh vô tình ép người chơi làm hai ca mỗi ngày.

### P2 — Giao diện đang có nhiều đường vào cùng một việc

Desktop vẫn có thanh tám khu, bản đồ, chọn khu và nút Về Trọ; hướng dẫn và nhật ký ở nhiều chỗ. Nên thử thu gọn điều hướng desktop, ưu tiên lời hẹn hiện tại, và thử luồng người mới không đọc tài liệu. Điện thoại ngang đã có cổng xoay dọc và kiểm tra chạm, nhưng cần thêm máy thật iOS/Android cho bàn phím ảo, tai nghe/Bluetooth và safe area; Chromium giả lập không xác minh các điểm đó.

### P2 — Phân phối và lưu game

Bản đóng gói khoảng 33 MB, thuận tiện offline nhưng tải HTML đầu lớn. Nên cân nhắc bản Pages nhiều file có cache cho lần sau, đồng thời giữ bản một file để chia sẻ. Game vẫn dùng localStorage theo origin; cần thiết kế xuất/nhập save nếu muốn người chơi đổi máy. Đổi tên lần này giữ nguyên khóa lưu để không làm mất ván cũ.

## Phạm vi và bằng chứng

- `npm test`: kiểm tra quy tắc, lịch nợ, nghề, save và thư viện thoại/phí ngủ.
- `npm run test:browser`: xoay màn hình, điều khiển chạm, nhạc/phim/bản đồ, tuyến nợ, nhật ký và giấc ngủ/tiếng phố mới.
- `node tests/browser/campaign-checkpoints.cjs`: các mốc nghề, giao hàng, sức khỏe và cốt truyện.
- `python3 scripts/build-playtest.py --output dist/index.html`, `npm run test:bundle`: bản HTML tự chứa, minigame, ảnh, save/reload và không tải ngoài.
- Chạy thêm `night-and-voices.cjs` với `GAME_TEST_URL` trỏ bản đóng gói: kiểm tra thực sự các MP3 đã nhúng và cảnh ngủ.

Ảnh/báo cáo sinh trong `.test-output/` được bỏ qua Git. Chưa thực hiện nghiên cứu người chơi, nghe duyệt bởi diễn viên, đo FPS trên máy thật hoặc xác minh trình duyệt Safari. Các mục đề xuất phía trên là backlog, không phải tính năng đã hoàn tất.

## Kết quả xác minh bản phát hành

- **85/85** kiểm thử logic đạt; năm nhóm trong `npm run test:browser` đạt; chín checkpoint gameplay đạt. Bản một file đạt kiểm tra minigame/ảnh/save/reload/không tải ngoài và kiểm tra 48 giọng/cảnh ngủ. Kiểm tra bổ sung ở 667×375 xác nhận nút ngủ nằm trong màn hình và chế độ giảm chuyển động hoạt động. UI âm lượng và phụ đề giữ thiết lập qua reload trên desktop/điện thoại.
- Ván liên tục qua UI ngày 1–30: 60 ca trông xe, ba ca đầu thao tác thật, các ca sau dùng ca quen khi đủ điều kiện; đi lại, ăn, nghỉ, nợ và tiền trọ đều qua hành động game. Trả sạch ngày 23; cuối ngày 30 có **5.419.000đ**, không trễ kỳ nào, kết `DEBT_FREE_SURVIVOR`. Đây là tuyến trông xe, khác lịch chọn nghề trong mô phỏng kinh tế phía trên.
- Nhánh liên tục cố tình không nộp nợ ngày 1–14: đúng một strike sau ngày 7, đúng hai strike và kết `DEBT_CRUSHED` ngày 14 dù còn **3.809.000đ**. Nhánh này được chạy riêng bằng `GAME_ONLY_MISSED=1` sau khi hoàn tất tuyến 30 ngày.
- Hai lần dừng của runner dài cũ được xác định ở bước chờ phiếu ca: runner chưa đi qua phim mưa, và chưa kiểm tra lại độ no/thể lực sau hành trình/chợp mắt. Đã sửa driver để đi qua phim, ăn/nghỉ bằng UI khi có rủi ro và lưu ảnh/trạng thái nếu còn lỗi. Ca mưa rút gọn đã được tái hiện và quyết toán thành công; nhánh bỏ nợ chạy lại hoàn tất, không bỏ qua cảnh báo hay thay chỉ số để làm test đạt. Không phát hiện lỗi ứng dụng mới trong các tuyến này.
- GitHub Actions xác nhận Pages triển khai thành công cho bản chơi nguồn `467ae24`, nhánh phát hành `0f95c91` ([run](https://github.com/AnthonyNguyen93/SomeOne-Game/actions/runs/46619984803)). HTML xuất bản có cùng SHA-256 với bản đóng gói đã kiểm tra. Mạng môi trường chặn mở trực tiếp domain Pages; xác minh triển khai dùng trạng thái Actions và đúng commit, kiểm thử chức năng dùng bản dựng local.
