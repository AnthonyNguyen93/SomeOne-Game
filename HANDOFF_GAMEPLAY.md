# Bàn giao gameplay — Vô Danh: Đời Phố Cổ

> Bản minigame 2.0 tiếp nối sau bản ghép Anti: xem [AUDIT_MINIGAMES.md](AUDIT_MINIGAMES.md) về phần chơi, tranh, save và kiểm chứng mới. Tài liệu này ghi lại phạm vi và kết quả của đợt gameplay ban đầu.

## Nền và phạm vi

- Repository: `AnthonyNguyen93/SomeOne-Game`.
- Đã fetch `origin/main`; nền local và main cùng `24fea54b5b8751e73c0f70395ef794a243ce83f1`.
- Nhánh triển khai: `codex/gameplay-campaign`. Workspace ban đầu sạch, không có nhánh `codex/parking-prototype` và không có ZIP prototype; dựng lại từ đặc tả.
- Không sửa ảnh, ánh sáng, HUD chung hoặc `styles.css`. Không merge/push vào main.

## Những luồng đã triển khai

1. **Trông xe:** giữ lượt tập và ca thật; 12 giây/lượt trả, lượt vé mờ có biển số đầy đủ để đối chiếu. Pha đọc không chạy giờ. Tra sổ dừng đồng hồ để đọc, cung cấp đúng cặp vé/biển và bỏ thưởng tốc độ của lượt đó. Theo dõi riêng đúng trực tiếp / đúng sau tra sổ / hết giờ bỏ lượt / giao nhầm gây trầy xe. Hết giờ chỉ giảm công; trầy xe mới đền 90.000đ/ca. Phiếu ghi đủ bốn số và các khoản, nhật ký ghi thực nhận.
2. **Chìa khóa:** giữ nhận/từ chối, đúng hẹn trước 10:00, muộn và bỏ hẹn. Bỏ qua cả ngày hẹn trở thành `missed`, vẫn có thể quay lại trả chìa không nhận thưởng. Ghim `food_street/chi_hoa`, đúng x=410 là nơi mở hội thoại để giao/nhận việc. Có lời Anh Tuấn theo kết quả ca vừa rồi, bằng Shipper, chuyến sạch và thưởng đã nhận.
3. **Shipper:** ca thường dùng lưới hai điểm thay đổi theo ngày/số ca, không còn luôn hai góc. Chuyến nước dùng của Chị Hoa mở khi đủ điều kiện nghề, nhận tới 18:00; có bản giới thiệu trước đồng hồ: người nhận, hai điểm, lịch ca 5h, giờ hẹn, công và lịch phải bỏ lỡ. Chọn thứ tự giao, đường tắt qua ô vàng (+4 giây mỗi lần) hoặc đường vòng tránh tắc. Thời gian tuyến gồm cả thời gian thực và 1 giây/bước, tối đa 55 giây; hạn 18/32 giây. Mỗi đơn đúng hẹn nhận đủ phần công, muộn 55%, chưa giao 0%; chậm đơn không tự tạo tiền đền hàng. Kết quả có phản ứng Chị Hoa và việc rửa nồi 1h, -5 thể lực, +2 Uy tín từ sáng hôm sau tới 10:00 để hàn gắn.
4. **Ngày 15:** sáng chỉ có lời mời, chưa thưởng. 18:00–20:00 mở lựa chọn từ Chị Hoa hoặc sự kiện truyện. Ở lại 3h: +18 tinh thần, +45 no, +2 giao tiếp, không tiền công; hoặc vào ca trông xe thật 4h khi đủ thể trạng. Lời mời nhắc đúng chuyến trước/chưa mở/từ chối/lỡ. Chỉ chọn một lần, giữ qua reload; Chị Hoa nhớ lựa chọn sau ngày 15.
5. **Tuần cuối:** ngày 25–29, tới 17:00, đã sạch nợ hoặc có quan hệ tốt (giao nước dùng đúng hẹn/đã hàn gắn), đủ nghề Shipper thì nhận giao bếp cho quán mới và trả dụng cụ cho Anh Tuấn. Có hạn và thao tác giao trên lưới, kết quả đổi hội thoại và kỷ niệm màn kết. Wave chính chủ mở chuyến riêng một lần/ngày, +50.000đ khi có đơn đúng hẹn; xe thuê không nhận được.
6. **Nợ và nghề:** hướng dẫn dùng trực tiếp học phí `CERTIFICATES.delivery.cost` (350.000đ hiện tại). Các hành động qua ngày, gồm đi lại, học, ăn/nghỉ/tắm, hoạt động công viên và trò dân gian, cảnh báo khi chưa nộp kỳ đến hạn. Ngủ có “Mở sổ nợ” / “Vẫn ngủ”, ghi tiền túi, thiếu kỳ, lần trễ và hậu quả. Đủ khoản đã nộp thì ngủ một bấm. Không tự lấy tiền túi trả nợ. Ngày 25 sạch nợ dùng lời mời quán mới.
7. **Nhịp lặp:** sau 3 ca sạch của một nghề mở ca rút gọn, cùng giờ game và hiệu suất cố định 96%, không thưởng tốc độ. Ca tương tác có cơ hội công cao hơn. Thử thêm ca Wave hai phương án: đo/siết cọc bình 5h, phụ tùng 0đ; thay bình bảo hành 4h, phụ tùng 80.000đ; đều cần đo điện và thao tác sửa theo thứ tự. Bưng bê cho chọn thứ tự bàn, bàn 2 vội xe buýt: để sau chỉ còn 4 giây thay vì 7; có phản ứng khách, không thêm công thức.
8. **Mục tiêu tiền:** bảng nhiệm vụ cho chọn Wave, Vest hoặc gửi mẹ khám bệnh. Hai mục tiêu đầu dùng hệ thống mua sẵn có. Gửi quê là chi một lần 1.500.000đ, +15 tinh thần/+3 uy tín và kỷ niệm, có xác nhận tiền còn lại và nhắc không thay khoản trả nợ.

## Save và quyết toán

- Save v5, cùng storage key cũ; v2/v3/v4 thiếu trường mới nhận mặc định. Giữ nghề, bằng, nhiệm vụ và tài sản cũ.
- `beginShift` cấp mã ca, lưu trước khi mở minigame. `settleShift` tiêu thụ đúng mã một lần, lưu phiếu/kết quả/cốt truyện trước khi UI xác nhận. Xác nhận phiếu chỉ đóng UI, xem phiếu cũ không nhận tiền lần nữa.
- Shipper lưu cả người/điểm giao, tọa độ, bước, thời gian và trạng thái từng đơn; reload tiếp tục cùng tuyến. Các minigame khác reload giữ ca đã nhận và khởi động lại bài chơi của ca; chưa thưởng/cộng giờ khi chưa quyết toán. Có nút dừng ca quyết toán phần đã làm.
- Phiếu hiển thị lương nền, hệ số tay nghề/trang phục, hiệu suất, hệ số thể trạng, làm tròn 1.000đ, điều chỉnh theo kết quả, phí/đền và thực nhận. Nhật ký qua đêm ghi trọ/thuê xe riêng để giải thích HUD khi qua ngày.
- Màn kết có lời Minh/NPC, tối đa 3 kỷ niệm từ save và gợi ý lựa chọn khác. Siết nợ nêu thiếu kỳ và lần trễ, chỉ rõ tiền túi chưa phải khoản đã nộp.

## Kiểm chứng đã chạy

- `node --test tests/*.test.js`: **52/52 pass**, không skip/fail; gồm 41 test nền và 11 test mới.
- Kiểm tra `no-undef` bằng ESLint trên các file JS gameplay/core/app đã sửa: đạt. Công cụ kiểm tra cài ngoài checkout, không thêm dependency/lockfile vào game.
- Bộ kiểm tra trình duyệt dùng Playwright và `/usr/bin/chromium` có sẵn trong môi trường cloud này; đây không phải dependency của game.
- `node tests/browser/campaign.cjs`: **18 tình huống đạt**, không page error. Hai tuyến mới ngày 1 → sáng ngày 3 là **liền mạch**, có đi lại bằng thanh khu vực và bấm điểm trên canvas, trừ chi phí thật: nhận/giao chìa đúng hẹn và ca hỏng/từ chối. Bốn kết quả vé, shipper đúng/muộn/một phần/từ chối được kiểm tra qua nút game; các tình huống tập trung mở menu bằng entry point UI, không gọi hàm quyết toán từ test.
- Các mốc ngày 15 ở bốn trạng thái chuyến trước và ngày 25 sạch nợ/còn nợ là **tải từ save hợp lệ**, không mô tả là chơi liền từ đầu. Mốc ngày 15 được bấm nghỉ/ăn theo UI từ 06:00 đến lựa chọn 18:00, sau đó reload để kiểm tra không thưởng lại.
- `node tests/browser/campaign-checkpoints.cjs`: **9 tình huống đạt**, không page error: trông xe mobile, tra sổ đứng giờ; reload khi nhận/đang chạy shipper; hai phương án Wave; bưng bàn gấp trước; cảnh báo tắm/trà đá/Bầu Cua lúc 23:00; chọn ca tối thay lẩu mở minigame thật.
- `node tests/browser/campaign-30days.cjs`: tuyến **ngày 1 → hết ngày 30 liền mạch qua UI**, không nạp save giữa chừng; 60 ca trông xe (rút gọn sau 3 ca sạch), di chuyển/ăn/tiền trọ đều tính thật, nộp nợ qua sổ. Sạch nợ **ngày 23**, ngày 30 còn **5.444.000đ**, kết `DEBT_FREE_SURVIVOR`, 0 lần trễ. Có biến cố ngẫu nhiên trong tuyến này nên con số có thể khác ở lần chạy sau.
- Nhánh riêng **ngày 1 → 14 liền mạch qua UI**, mỗi ngày một ca, ăn/nghỉ và cố ý giữ tiền không nộp nợ: ngày 14 còn **3.913.000đ**, chưa nộp **2.000.000đ** kỳ thứ hai, `DEBT_CRUSHED`, đúng 2 lần trễ. Chạy riêng bằng `GAME_ONLY_MISSED=1 node tests/browser/campaign-30days.cjs`.
- Chromium desktop 1440×1000, mobile cảm ứng 390×844; đã xem ảnh chụp game, phiếu công, vé mờ và màn kết. Chưa có người chơi thật/điện thoại vật lý.
- Evidence máy hiện tại: `/workspace/setup-validation/campaign/` (JSON kết quả và PNG), `/workspace/setup-validation/unit-tests-final.txt`, `economy-comparison.json`, `balance-after.json`. Ảnh/JSON chạy thử nằm ngoài checkout.

## Kinh tế và giới hạn của số đo

`node tests/campaign-economy-audit.js` chạy lịch xác định, bỏ tiền nhặt được ngẫu nhiên, tách tổng công, phần cao hơn lương nền, ăn/học/trọ/thuê xe/tiền đền. Đây là mô phỏng luật, không phải playtest người thật và không bao gồm toàn bộ đường đi ngoài phố.

| Lịch | Trước trần | Trần hệ số bậc 3 = 1,4 |
|---|---:|---:|
| 2 ca/ngày, hiệu suất 120%, 1 sự cố/30 ca: tổng công 60 ca | 36.995.000đ | 34.121.000đ |
| Phần tăng trên lương nền (gồm hiệu suất) | 17.437.000đ | 14.497.000đ |
| Chi phí/tiền đền theo lịch | 4.030.000đ | 4.030.000đ |
| Ngày sạch nợ | 19 | 19 |
| Tiền trước ngủ ngày 30 | 18.410.000đ | 15.536.000đ |

Trần chỉ tác động bậc 3 ở tay nghề cao; không hạ lương nền hay nghề bậc 1. Lịch **một ca trông xe/ngày, hiệu suất 98%, sai mỗi 4 ca** vẫn hụt kỳ và thua ngày 14 cả trước lẫn sau trần. Không tuyên bố nhịp một ca/ngày đã cân bằng; phải thử với người mới, xem họ có hiểu cảnh báo và tự chọn thêm ca/học nghề hay không trước khi siết thêm kinh tế. Tuyến UI 30 ngày phía trên dùng trông xe, không đại diện cảm giác chơi chuyến shipper 30 ngày.

## Điểm ghép với Anti

- `js/app.js` dùng chung: móc mở ca/phiếu, hội thoại/nhiệm vụ, cảnh báo và màn kết. Có hai móc nhỏ bắt buộc ở init/đi lại để ca đã nhận không bị intro ghi đè hoặc đi sang ngày giữa ca. Giữ các lời gọi `_appendCampaignNpc`, `_appendCampaignQuests`, `_appendEndingReflection`, `_withDebtWarning` và API `_launchJobMinigame(runner, jobId, job, mode, resuming, confirmed)`; ba đối số cũ vẫn dùng được.
- `index.html`: giữ stylesheet `gameplay.css`, script `campaign-jobs.js` trước `app.js`, và `campaign-ui.js` sau `app.js` (cả ba defer). `campaign-ui.js` bổ sung prototype trước DOMContentLoaded.
- `styles.css` giữ nguyên. `gameplay.css` chỉ phục vụ ca/nút mobile, không tạo layout HUD mới. Rà cascade `.mg-actions`, `.mg-parking-grid`, `.mg-map-cell` lúc ghép.
- `js/world/zones.js`: thêm đúng điểm hẹn `chi_hoa`, cùng tọa độ NPC; không đổi ảnh hay vị trí NPC. `npcs.js` chỉ đổi phản ứng gameplay.
- Các file luật `sim.js`, `config.js`, `story.js` và minigame đều có thay đổi liên quan, tránh ghi đè bằng bản cũ từ nhánh hình ảnh.
- **Cập nhật tích hợp:** đã nhận ZIP của Anti và ghép trên `codex/integrated-playtest`; đã kiểm tra HUD mobile → ca trông xe qua đổi buổi → lưu/reload cùng bốn buổi và mưa đêm sau polish. Xem `HANDOFF_INTEGRATION.md` để biết kết quả và giới hạn hiện tại. Chưa merge vào main.

## Playtest người thật còn cần

Hỏi sau ca: “Vì sao nhận số công này?”, “Lượt sau sẽ làm khác điều gì?”, “Sáng mai định gặp ai trước?”. Ưu tiên thời gian đọc vé trên màn nhỏ, độ gấp của 18/32 giây tuyến, chênh lệch ca tương tác/rút gọn và khả năng người mới đọc sổ nợ trước khi ngủ. Không dùng tốc độ của tự động hóa làm bằng chứng về độ khó.
