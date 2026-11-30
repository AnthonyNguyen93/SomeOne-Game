# Phố sống — audit cảm giác chơi và bản sửa

## Kết luận từ bản trước

Biết trước cốt truyện có thể giảm bất ngờ, nhưng không giải thích hết cảm giác chán. Bản trước có các nguyên nhân cụ thể:

1. Tám nền dùng cùng ảnh ở mọi giờ; sáng/trưa chỉ phủ màu khoảng 5–12%, chưa có khác biệt rõ về việc hàng quán đang làm gì. Cảnh đẹp chưa đồng nghĩa người chơi cảm thấy một ngày đã trôi qua.
2. Sprite Minh có nhiều tư thế sinh ảnh độc lập, dễ lệch hình thể giữa khung. Đo được khoảng 60 FPS chưa kiểm chứng được chuyển động có liền mạch. Người đi đường chỉ đổi tư thế khoảng 1–2 lần/giây và có thể trông như trượt trên đường.
3. Nhạc cũ là vòng giai điệu khoảng 15 giây, gần như giống nhau ở mọi khu/buổi. Nhiều phản hồi là tiếng oscillator ngắn, khá giống tiếng báo UI; tiếng phố ít phân lớp.
4. Vòng chơi chủ yếu làm ca → nhận tiền/chỉ số → lặp lại. Người dân chủ yếu cung cấp thông tin; làm tốt chưa tạo nhiều lý do muốn quay lại gặp họ. Thêm hình đẹp không tự giải quyết vấn đề này.

Người dùng chọn hướng **mưu sinh có tình người**, không tăng độ khắc nghiệt. Phạm vi sửa được thực hiện từ `e38f788`, nhánh `codex/living-street-feel`.

## Thay đổi đã ghép

### Một phố, bốn trạng thái thực

- Sinh **32 tranh trạng thái** cho tám khu, đóng trong tám atlas 2×2: sáng, trưa, chiều, tối. Có thay đổi cửa/quầy, quần áo phơi, bàn ăn, đồ đạc, lượng xe, bạt và ánh đèn; không chỉ đổi màu.
- Sáng có hơi lạnh/chuẩn bị mở hàng; trưa nắng cao và bóng mái rõ; chiều nắng nghiêng, dọn đồ/tan ca; tối cửa sổ/quầy và đèn phát sáng trên nền trời tối. Vị trí cửa và lối đi được giữ để tương tác vẫn khớp.
- Chuyển giữa các cảnh bằng dissolve có trọng số; không để một ảnh atlas bốn ô xuất hiện trong thế giới hoặc ảnh bản đồ. Bản đồ, mở đầu và cửa sổ địa điểm lấy đúng một ô của buổi đang chơi.
- Giữ bóng tiếp xúc/chiếu của người và hiệu ứng mưa, giảm lớp màu phủ để không làm tối chồng lên tranh đêm đã có ánh sáng.
- Chiếu màu/độ sáng riêng lên sprite: người xa đèn tối và lạnh hơn, gần đèn ấm hơn; đèn bàn mới ở ngõ trọ cũng được tính. Cache màu có giới hạn để không tạo lại hình và rác bộ nhớ mỗi khung. Giao diện/chân dung trong bảng vẫn đọc rõ.
- Khi qua buổi hoặc qua từ hai giờ trở lên, có tín hiệu giờ trong cảnh. Ca 6→10h vẫn được nhận biết dù cùng buổi sáng. Ánh sáng cập nhật cả khi đang xem phiếu ca; thông báo giờ chờ lúc trở lại đi phố.
- NPC có giờ xuất hiện: Bác Ba về sau 18h, Cô Lan sau 20h, Cụ Kính nghỉ trưa và trở lại 15h, Linh chỉ có buổi tối. Bản đồ ghi người đó đang ở đây hoặc giờ quay lại.

### Chuyển động ổn định

- Tạo atlas bộ phận Minh rồi ghép chuyển động khớp: thân/mặt/ba lô giữ cùng một hình, tay đối nhịp chân, chân giải vị trí hông–gối–cổ chân. **64 tư thế được tính từ cùng bộ phận**, không phải 64 ảnh người được sinh độc lập.
- Khung đi lấy theo quãng đường; chân trụ bám mặt đường, giảm độ nhấc chân và giữ chuyển tiếp tăng/dừng tốc. Bộ đi trái dùng lật hướng.
- Người đi đường dùng thân và khuôn mặt đứng cố định với phần chân chuyển động riêng; có 24 mẫu chu kỳ/người. Không đổi qua bốn ảnh mặt/người khác nhau khi đi. Tốc độ đi đã chỉnh lại.
- Người quen chào khi Minh tới gần, tùy buổi, thể trạng, đồ đang mang và quan hệ; đây là lời trong cảnh, không tự bật modal ngắt đường đi.

### Âm thanh có khoảng thở và ngữ cảnh

- Thay vòng nhạc cũ bằng âm dây gảy tổng hợp có cộng hưởng, đuôi vang, khoảng nghỉ và các câu biến đổi theo buổi/tâm trạng; giảm khi đọc menu/làm việc.
- Tiếng phố tách lớp: chim/nước ở hồ ban ngày, tiếng côn trùng buổi tối, xe ở phố/văn phòng/chợ, gõ việc công trường, tiếng chén/quầy ăn, mưa riêng. Bước chân dùng tiếng tiếp đất, thao tác bớt tiếng beep; có phản hồi nhẹ khi hoàn thành phần việc và câu nhạc khi được cảm ơn.
- Ba thanh âm lượng riêng **Nhạc / Tiếng phố / Thao tác**, lưu lựa chọn, cùng nút tắt toàn bộ cũ. Không phát tiếng khi trang bị ẩn. Có compressor hạn chế đỉnh tín hiệu.
- Âm thanh vẫn là tổng hợp Web Audio, chưa phải thu âm hiện trường Hà Nội hoặc diễn viên lồng tiếng. Kiểm tra tín hiệu/clip không thể thay cho nghe và đánh giá cảm xúc.

### Việc làm dẫn tới người quen

- Từ ngày 2, sau ca đầu, có tối đa một lời nhờ nhỏ/ngày. Sáu tuyến giữa hàng xóm kế cận: bình trà, hộp đũa, cặp lồng cơm, găng tay, gói vải, khăn tay. Seed theo lượt chơi và lời nhờ được lưu, reload không đổi tuyến.
- Người chơi phải nhận lời rồi thực sự đi tới người nhận. Đến nơi chọn ăn cùng (**+30 no, +4 tinh thần**) hoặc **20.000đ đi đường, +2 tinh thần**. Có thể bận/từ chối/lỡ giờ, không sinh tiền đền hoặc trừ quan hệ. Giữ nhiệm vụ chính và trả lại ghim cũ khi xong/lỡ việc.
- Làm ca sạch thật cũng khiến người trong phố nhớ mặt, giới hạn ghi nhận một lần/người/ngày. Ca rút gọn hoặc chưa xong không tự cho mức quen mới; tiền công vẫn theo luật cũ.
- Khi đã quen và Minh mệt, NPC có thể mời nghỉ/uống nước (**+8 thể lực, +5 tinh thần**, tối đa một lần/ngày). Đây là tác động nhỏ của quan hệ tới việc chơi, không chỉ thêm một câu thoại.
- Người nhận còn lời cảm ơn sau đó; khi đủ thân có kỷ niệm vào chiến dịch. Không có tự nhận thưởng hay nhận tiền lặp sau reload/nhấn hai lần.

## Kiểm chứng

- `node --test tests/*.test.js`: **74/74 đạt**. Bổ sung lưu/tuyến ổn định, giao đúng người, lựa chọn thưởng nguyên tử, từ chối/lỡ không bị phạt, giờ NPC, nghỉ theo quan hệ và ghi nhận từ ca sạch không lặp.
- `tests/browser/living-street.cjs`: **6 nhóm kiểm tra đạt**; 64 tư thế giữ độ cao đầu/chân ổn định, cảnh sáng–trưa/chiều/tối khác rõ trên mẫu pixel, nhận lời → đi bộ → lưu/reload → giao → chọn bữa ăn → được nhớ, mixer lưu riêng, âm thanh offline không clip và mobile.
- `painted-world.cjs`: **46 tình huống đạt**; tám khu × 06/12/16/20/23h, mưa, bản đồ, hội thoại và điều khiển.
- `workshop-v2.cjs`: **21 tình huống đạt**, tám nghề đầy đủ trên desktop và mobile mô phỏng. `campaign.cjs`: **18 đạt**, `campaign-checkpoints.cjs`: **9 đạt**, `integrated-ui.cjs`: **20 đạt**. Không page error ở các kết quả này.
- HTML đóng gói chơi ve chai trọn ca, giữ tiền sau lưu/reload, không request tài nguyên bên ngoài. Test tín hiệu audio dùng OfflineAudioContext; không lấy đó làm bằng chứng nhạc đã có cảm xúc.
- ESLint `no-undef`, kiểm tra cú pháp và `git diff --check` đạt.
- Đo cảnh đêm khi đi bộ và audio đang chạy: trung vị 16,7 ms, p95 16,8 ms; có một khoảng khung 66,6 ms trong mẫu. Cache màu giữ ở 128 phần tử. Không suy ra “không bao giờ giật” hoặc độ mượt cảm nhận chỉ từ số FPS này.

Bằng chứng: `/workspace/playtest/street-life-qa/` và các thư mục con. Ảnh chụp giờ/khu và video dùng fixture để đối chiếu; không phải tuyến chơi liên tục 30 ngày. Mobile là viewport Chromium mô phỏng, chưa đo trên điện thoại vật lý. Các lần kiểm tra trước thay đổi nhỏ về quan hệ được bổ sung bằng test model quyết toán và kiểm tra HTML cuối.

## Chơi thử và phần còn cần đánh giá

```bash
node server.js
python3 scripts/build-playtest.py --output /workspace/playtest/VoDanh-PhoSong.html
```

Bản tải mới có nhãn **BẢN PHỐ SỐNG**, file khoảng 25 MB, nhúng 17 ảnh, không chứa save QA. Âm thanh cần lần chạm/bấm đầu tiên theo chính sách trình duyệt; người chơi có thể bật lại nếu đã lưu trạng thái tắt tiếng. Save v5 vẫn đọc dữ liệu cũ; quan hệ mới nằm trong `campaign.streetLife`.

Bộ sửa này xử lý các nguyên nhân cảm giác rõ ràng và thử một vòng tương tác người quen. Sáu lời nhờ vẫn là nội dung ngắn; các nghề vẫn còn lặp thao tác, không biến thành một trò chơi có độ sâu bằng một game thương mại lớn chỉ sau đợt này. Cần chơi tay liên tục 3–5 ngày để quan sát: có muốn gặp lại ai không, có cân nhắc ăn cùng/tiền vì hoàn cảnh hay luôn chọn một đáp án, và có muốn làm thêm ca sau khi đã hiểu luật không. Đó mới là bằng chứng về sức cuốn, không phải số test hay FPS.
