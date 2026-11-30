# Audit và bàn giao minigame 2.0

> Bản game tiếp nối đã đưa phong cách tranh này vào tám khu phố và giao diện: [HANDOFF_PAINTED_WORLD.md](HANDOFF_PAINTED_WORLD.md). File chơi mới là `VoDanh-BanTranh-Dong.html`.

## Kết luận audit

Bản gameplay trước bổ sung tiến trình nghề, nhiệm vụ, cách quyết toán và một số lựa chọn ở Trông xe/Shipper/Sửa Wave. Sáu nghề còn lại vẫn chủ yếu dùng màn hình chữ, emoji và thao tác cũ. Vì vậy nhận xét “vào minigame chưa thấy thay đổi” là có cơ sở. Bản này thay phần chơi của cả tám nghề bằng cảnh làm việc có tranh, vật dụng và quyết định gắn với công việc.

Nhánh triển khai: `codex/minigame-overhaul`, từ bản ghép Anti `d58317d`. Giữ HUD/ánh sáng của Anti và cốt truyện hiện có. Chưa push hoặc merge main.

## Thay đổi từng trò

| Nghề/trò | Vấn đề trước | Phần chơi hiện tại |
| --- | --- | --- |
| Nhặt ve chai | Bấm lựa chọn lặp, thiếu cảm giác nhặt đồ | Chọn từng món trong ba đống, phân giấy/nhựa/kim loại; nhận biết kính vỡ, dùng găng hoặc chấp nhận nguy cơ. Có tranh chai, lon, bìa, đồng và găng. |
| Phát tờ rơi | Chọn một đáp án quen tay | Chọn chiến dịch, đọc nhu cầu khách đổi theo lượt, chọn người phù hợp; cân nhắc đổi góc tránh bảo vệ hoặc giữ vị trí nhanh hơn. |
| Trông xe | Chủ yếu đối chiếu vé và biển số | Có tranh xe, vé và làn ra. Tự quyết định khi đã nhớ xong, trả xe trong 12 giây; sau khi chọn đúng xe còn phải chọn lối ra tránh xe chắn. Tra sổ bỏ thưởng tốc độ. |
| Phụ hồ | Thử thách thiếu bối cảnh và lựa chọn | Chọn gánh nhẹ hoặc nặng, giữ thăng bằng khi mang gạch qua ba lượt; tải nặng có công tốt hơn nhưng vùng an toàn nhỏ. Hỗ trợ giữ nút và bàn phím. |
| Bưng bê | Bấm theo yêu cầu, khó phân biệt từng bàn | Phiếu ba bàn, một bàn vội có đồng hồ riêng; xếp món lên khay rồi chọn đường đi an toàn hoặc giữ thăng bằng khi đi nhanh. Sai món mất thời gian; làm vỡ mới đền. |
| Pha chế | Thiếu thao tác pha thật | Đọc phiếu đổi theo ca, rót vào ly đến mức yêu cầu, thêm sữa/trân châu/đường/đá rồi giao. Ly có lớp nước và topping; sai vị giảm chất lượng, tràn hoặc bỏ ly mới tốn nguyên liệu. |
| Shipper | Tuyến và thao tác giao dễ học thuộc | Chọn chằng hàng hoặc đi nhanh, bản đồ có đường chặn/tắc biến đổi nhưng luôn có đường tới cả hai khách. Đến nơi phải chọn đúng kiện hàng. Giao nhầm mất thời gian, không tự sinh tiền đền. |
| Sửa xe | Ít tình huống chẩn đoán, dễ bấm thuộc | Đọc triệu chứng, dùng dụng cụ đo đúng, chẩn đoán, báo phương án sửa/thay rồi làm theo trình tự. Có ca bình điện, lốp và nhiên liệu; ca Wave giữ hai phương án 4/5 giờ. Chỉ thu tiền phụ tùng khi thực sự lắp. |
| Ném vòng | Một đích cố định, ít hình minh họa | Ba chai có tranh với ba vị trí đích khác nhau và vòng ném hiển thị. |
| Bầu Cua, Tài Xỉu, xổ số, trà đá | Màn chơi đơn giản | Thêm bàn/quầy có tranh. Giữ luật xác suất, tiền cược và quyết toán; đây vẫn là hoạt động ngẫu nhiên, không chuyển thành trò kỹ năng. |

## Hình ảnh và cách nhận biết bản mới

Đã tạo tranh dựa trên bảng màu, nét mực và chất liệu tranh của các khu phố có sẵn: **8 cảnh nghề và 32 hình vật dụng/nhân vật** trong ba atlas PNG. Hình hiện ngay trong thao tác chơi, không chỉ ở màn giới thiệu.

- `assets/workplaces-atlas.png`: 2 cột × 4 hàng, tám bối cảnh nghề.
- `assets/work-props-atlas.png`: 6 cột × 4 hàng, 24 vật dụng/người.
- `assets/work-kitchen-atlas.png`: 4 cột × 2 hàng, tám vật dụng bổ sung.

Các atlas được dùng qua CSS, không sửa tranh khu phố gốc. Màn ca có nhãn **CA LÀM · BẢN TRANH 2.0**; chọn ca tương tác để chơi. Ca rút gọn có ghi rõ “bỏ minigame”.

## Mã nguồn, save và tính tiền

- `job-art.js` dựng cảnh và cắt atlas; `work-games.js` quản lý đồng hồ, điểm, trạng thái và quyết toán sáu nghề. Các task ở `work-sort.js`, `work-physical.js`, `work-craft.js`. Trông xe và Shipper mở rộng bộ chơi riêng. `work-games.css` chỉ bổ sung giao diện phần chơi.
- Đồng hồ chỉ bắt đầu sau giới thiệu; có tạm dừng. Trạng thái `work-v2` lưu tiến độ, vật liệu, lựa chọn và giờ còn lại. Trông xe lưu hàng đợi, vé, xe và số lượt đã trả; Shipper giữ tuyến và kiện đã giao. Khi phục hồi gánh gạch, trạng thái giữ nút được thả để tránh kẹt điều khiển.
- Đóng một ca chưa xong quyết toán phần đã làm. Đồ uống đã đổ và phụ tùng đã lắp vẫn tính phí khi đóng ca; báo giá chưa lắp chưa mất tiền. Chọn sai món, sai vị hoặc sai khách giảm công/thời gian thay vì tạo hư hại không có thật.
- Ca chưa hoàn thành không được tính “ca sạch” để mở nhiệm vụ hoặc ca rút gọn. Giữ cơ chế quyết toán mã ca một lần, tránh nhận tiền lại khi reload.
- Giữ lương nền, thời gian game, học phí và cốt truyện. Chất lượng/lựa chọn trong các bài mới ảnh hưởng công thực nhận; chưa có đánh giá cân bằng dài hạn bằng người chơi trên bản 2.0.
- Save cũ giữ nghề, bằng, tiền và tiến trình. Sáu bài cũ chưa có tiến độ `work-v2` sẽ bắt đầu bài mới trong ca đang nhận; không nhận công trước khi quyết toán.

## Kiểm chứng

Các bộ kiểm tra sau đã đạt trên source cuối cùng:

| Bộ kiểm tra | Kết quả và phạm vi |
| --- | --- |
| `node --test tests/*.test.js` | **62/62**; gồm tám test mới cho chất lượng, phí thật, lưu ca, tuyến giao và biến thể bài. |
| `tests/browser/workshop-v2.cjs` | **21 tình huống**, không page error; hoàn thành cả tám nghề trên desktop 1440×1000 và mobile cảm ứng mô phỏng 390×844, thêm các nhánh sai và lưu/tiếp tục. |
| `tests/browser/workshop-safety.cjs` | **9 tình huống**, không page error; đóng ca vẫn tính nguyên liệu/phụ tùng, lưu Trông xe, giao nhầm kiện, điều khiển gánh gạch trong màn hình, pha ly thật và các trò công viên. |
| `tests/browser/campaign.cjs` | **18 tình huống** đạt; gồm tuyến đầu game và các mốc truyện bằng save fixture. |
| `tests/browser/campaign-checkpoints.cjs` | **9 tình huống** đạt; Wave, bàn gấp, Shipper, Trông xe và cảnh báo nợ. |
| `tests/browser/integrated-ui.cjs` | **20 tình huống** đạt, không page error/request lỗi; kiểm tra lại HUD, ánh sáng và luồng mobile của bản Anti. |
| `tests/browser/workshop-bundle.cjs` | HTML tự chứa: bắt đầu game mới, chơi ve chai 9/9, ảnh tải được, không request tài nguyên ngoài, giữ tiền sau lưu/reload. |

ESLint `no-undef` trên mã đã sửa và `git diff --check` đạt. Test trình duyệt dùng Chromium tự động, chưa phải chơi tay trên điện thoại vật lý. Các mốc truyện sử dụng fixture được phân biệt với tuyến chơi liên tục. Tuyến 30 ngày trong bàn giao gameplay cũ không được tính là kiểm tra cân bằng đầy đủ cho bản 2.0.

Ảnh và kết quả mới: `/workspace/playtest/workshop-qa/` (`results.json`, `safety.json`, `bundle.json`, `unit-tests.txt`, ảnh tám nghề). Ảnh thao tác thực có `barista-mixing-mobile.png`, `mason-mobile-carry.png`, `parking-resume-mobile.png`, `bundle-scrap.png`.

## Bản tải chơi

```bash
python3 scripts/build-playtest.py --output /workspace/playtest/VoDanh-Minigame-2.html
```

HTML khoảng **28 MB**, nhúng JavaScript/CSS và 15 ảnh, không kèm save QA. Tải rồi mở bằng Chrome/Edge. Trình duyệt Cloud chặn URL `file:`, nên kiểm tra bản đóng gói qua HTTP nội bộ và xác nhận không tải tài nguyên ngoài; chưa xác nhận mở file trực tiếp trên Windows của người chơi. Chạy source bằng `node server.js`.

Bản này có lựa chọn, thao tác và hình ảnh khác rõ so với bản ghép trước. Độ vui và nhịp chơi vẫn cần phản hồi chơi tay; ưu tiên quan sát độ khó gánh gạch, thời gian đọc phiếu pha chế và độ lặp sau nhiều ca.
