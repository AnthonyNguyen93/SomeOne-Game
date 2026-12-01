# AUDIT_ANTI.md — Báo cáo Audit Chuyên sâu Game "Ngõ Nhỏ, Đời Lớn"

- **Phiên bản kiểm tra:** Build `0821156` (`https://anthonynguyen93.github.io/SomeOne-Game/?v=0821156`)
- **Phương pháp:** Chơi thử trực tiếp từ đầu (New Game trên desktop `1280x800`, 0 console error, 0 failed network request) kết hợp đối chiếu mã nguồn tại commit `0821156`.
- **Góc nhìn:** Chuyên gia Thiết kế Game (Game Design), UX/UI & Khả năng giữ chân người chơi (Retention & Virality).

---

## 1. Đánh giá Tổng quan (Executive Verdict)

**"Ngõ Nhỏ, Đời Lớn"** sở hữu một nền móng cực kỳ hiếm và có giá trị thương mại/lan tỏa cao trong phân khúc web game Việt Nam: **Life-sim sinh tồn tài chính 30 ngày mang đậm bản sắc Hà Nội phố cổ**. Điểm sáng lớn nhất của bản `0821156` là bộ tranh nền vẽ tay theo từng khung giờ, ánh sáng ngày/đêm giàu cảm xúc, hệ thống âm thanh theo bối cảnh (`soundscape.js`) và cấu trúc cốt truyện nợ nần có chiều sâu (từ mẹ ở quê, dì Liên, manh mối biên nhận `"hai gạch xanh"`, nồi lẩu đêm Ngày 15 cho tới 8 kết cục khác nhau).

**Tuy nhiên, để từ một game "đẹp và có tâm" trở thành một game "cuốn đến mức chơi một mạch tới Ngày 30 và rủ bạn bè chơi cùng"**, bản `0821156` vẫn đang vướng **1 bug gameplay nghiêm trọng (P0)** ở cơ chế chữa chấn thương, một vài lỗ hổng cân bằng di chuyển/minigame, và còn thiếu các "móc dopamine" cuối ngày/cuối lượt giúp người chơi thấy rõ thành quả cày cuốc của mình.

---

## 2. Kiểm chứng các bản sửa lỗi ở `0821156`

### 2.1. Những hạng mục đã sửa tốt và hoạt động ổn định
- **Phim mở đầu (`opening-film.js`):** Nút `Tạm dừng` đã có độ tương phản cao (chữ đậm trên nền vàng kem). Chuyển cảnh giữa 4 slide (`Nhà Minh -> Trạm xá -> Đêm mưa -> Hà Nội ngày đầu tiên`) không còn hiện tượng chồng mờ bóng mặt người.
- **Banner khung giờ (`06:00`, `11:00`, `14:00`, `19:00`, `20:00`, `22:00`):** Hiển thị gọn gàng phía dưới thanh HUD trên cùng, không còn bị cắt chữ.
- **Người đi bộ nền vs NPC:** Khách qua đường không gắn nameplate và tách biệt rõ với NPC tương tác.
- **Trả focus bàn phím:** Đóng `Bản đồ` sau khi bấm `Đi tới` (và đóng các modal khác) trả focus mượt về canvas, phím `E` hoạt động ngay lập tức không cần click chuột lại.
- **Minigame `Trông xe máy` (Khu 4):** Vừa trọn màn hình desktop `1280x800` không cần cuộn chuột; Pha 1 nhất quán nhãn `"Đọc bãi xe — không đếm giờ"`; toast hết giờ được reset sạch khi sang lượt vé mờ; số tiền format đúng `90.000đ/ca`; không còn nhãn kỹ thuật `2.0 / BẢN TRANH 2.0`.
- **Minigame `Phụ hồ công trường` (Khu 5):** Thẻ `4 chồng đầy` đã hiển thị đúng ảnh 4 chồng gạch; không lặp đoạn hướng dẫn mở đầu; không rò rỉ câu nhắc đang chơi vào màn tổng kết.
- **Bảng Tin & Sổ Nợ (Khu 1):** Đã hiển thị đủ lộ trình các mốc (`Ngày 7, 14, 21`: `2.000.000đ/kỳ`; `Ngày 30`: tất toán hoặc xin gia hạn tới `Ngày 37`) và quy tắc phạt trễ hạn (`+1.000.000đ` nợ, `-24 Tinh thần`, `-12 Sức khỏe`; 2 lần trễ = thua).
- **Cá tính NPC khi Minh bị chấn thương:** `Bà Tâm`, `Chú Hùng`, `Cô Lan`, `Cụ Kính`, `Bé Linh` đều giữ đúng giọng thoại riêng; nhắc nhở đi `Nhà Thuốc` (`55.000đ`) được tách riêng thành banner gợi ý.
- **Chuyển sang Ngày 2 & Nhiệm vụ Chị Hoa:** Modal buổi sáng đã gộp gọn thành 1 màn hình (`NGÀY 2 · PHỐ THỨC GIẤC / Sáng ngày 2`), nút `Bước ra ngày mới` tương phản rõ, chuyển ảnh qua đêm sạch; trả chìa khóa cho `Chị Hoa` trước `10:00` cập nhật sạch hội thoại sau nhiệm vụ.

### 2.2. Lỗi còn tồn đọng & Bug mới phát hiện (Xếp theo mức độ ưu tiên)

#### [P0 - NGHIÊM TRỌNG] Chữa chấn thương `55.000đ` ở `Nhà Thuốc` không mở khóa lại ca làm
- **Hiện tượng chơi thực tế:** Sau khi bị chấn thương khi làm `Phụ hồ` và sang `Nhà Thuốc & Sạp Chợ` (Khu 6) trả `55.000đ` (`Khám & bó vết thương`), trạng thái chấn thương biến mất khỏi hồ sơ `Minh`, nút bó vết thương ở `Nhà Thuốc` biến mất, `Nhật ký` ghi `"Tay đã đỡ nhức khi cử động"`, banner nhắc chấn thương biến mất khỏi NPC. **Thế nhưng mọi công việc (`Tiệm Sửa Xe`, `Trạm Shipper`, `Thu Mua Ve Chai`) vẫn khóa cứng** với thông báo: `"Chưa đủ điều kiện: Cần dưỡng thương đến sáng ngày 3 mới nhận ca được."`
- **Nguyên nhân gốc trong code:**
  - Trong `js/core/sim.js:424-438`, hàm `treatInjury()` chỉ reset `this.statuses.injured = 0;` mà **quên reset `this.statuses.workRestUntilDay = 0;`**.
  - Trong khi đó, `canDoJob()` (`js/core/sim.js:940-942`) vẫn kiểm tra `if (this.day < this.statuses.workRestUntilDay)` để chặn tất cả các ca làm.
- **Tác động:** Người chơi mất oan `55.000đ` + `1 giờ` (khoản tiền rất lớn ở Ngày 1–2) mà vẫn không thể đi làm kiếm tiền trong ngày. Đây là lỗi nặng nhất cần vá đầu tiên.

#### [P1] Lỗi tương phản `.pin-badge` trên thanh câu chuyện phía dưới
- **Hiện tượng:** Thẻ `📌 Đích ghim: ...` trong `.story-banner` rất khó đọc vì chữ vàng kem nhạt nằm trên nền vàng nhạt.
- **Nguyên nhân gốc trong code:** `painted-ui.css:169` đặt nền `.story-banner` là màu sáng `#e0cca1`, còn `styles.css:259-266` vẫn giữ `.pin-badge` với `color: #ffe9b2` trên nền trong suốt `rgba(255, 210, 105, 0.16)`.
- **Đề xuất sửa:** Đổi `.pin-badge` trong `painted-ui.css` sang chữ nâu/xanh đậm (ví dụ `#352e20` hoặc `#223026`) với nền vàng đậm hơn hoặc viền rõ tương tự `.story-chapter-pill`.

#### [P1] Lệch / chồng hitbox giữa `Chị Hoa` và `Quán Phở` (Khu 3)
- **Hiện tượng:** Trong Khu 3 (`js/world/zones.js:55-56`), điểm tương tác `waiter_job` (`x: 275, width: 195`) và `chi_hoa` (`x: 410, width: 70`) nằm quá sát/giao nhau ở phần bên trái Chị Hoa, khiến người chơi đứng trước cửa quán bấm `E` dễ mở nhầm bảng việc `Quán Phở — Bưng Bê` thay vì nói chuyện trả chìa khóa cho `Chị Hoa`.
- **Đề xuất sửa:** Dịch tâm hitbox hoặc tách ưu tiên khi người chơi đứng ngay trước NPC `Chị Hoa` (hoặc có quest đang active ở `chi_hoa`).

#### [P1] Lộ đáp án (Spoiler) trong minigame `Trông xe máy`
- **Hiện tượng:** Ở pha chọn lối dắt xe (`js/minigames/tier1-jobs.js:657`), tên nút bấm viết thẳng đáp án: `"Lối Trái — trống, dắt an toàn"` và `"Lối Giữa — có xe chắn, sẽ trầy"`.
- **Tác động:** Biến pha dắt xe thành thao tác đọc chữ chọn câu đúng miễn phí, triệt tiêu hoàn toàn tính quan sát/phán đoán của minigame.
- **Đề xuất sửa:** Bỏ chữ `"trống, dắt an toàn"` / `"có xe chắn, sẽ trầy"` trên nhãn nút; chỉ giữ nhãn `Lối Trái / Giữa / Phải` và thể hiện xe chắn bằng hình minh họa rõ ràng (hoặc gợi ý tình huống lối hẹp/có vật cản ở hình) để người chơi tự nhìn và chọn.

#### [P2] Các lỗi hoàn thiện nhỏ khác
- **Ngôi kể trong `Nhật ký` chưa đồng nhất:** Một số dòng dùng `"Mình..."` (ngôi 1), một số dòng vẫn lẫn `"Minh..."` hoặc `"Cậu..."` (ngôi 3).
- **`Sới Bầu Cua & Tài Xỉu` (Khu 7):** Khi mở kết quả xúc xắc, chiều cao modal hơi nở ra làm xuất hiện thanh cuộn dọc nhẹ.
- **Nuốt phím `A`/`D` ~0.5s lúc vừa chuyển cảnh:** Khi hiệu ứng fade chuyển khu đang hoàn tất, phím di chuyển đầu tiên có thể bị bỏ qua nhẹ.

---

## 3. Audit Gameplay, Kinh tế & Độ cuốn (Core Loop & Balance)

### 3.1. Lỗ hổng cân bằng di chuyển (Edge-Walk Exploit)
- **Hiện tượng:** Trong `js/world/zones.js:166-171`, `computeTravelCost` tính `walk` với `dist === 1` là **`0h · 0 Thể lực · 0đ`**, còn `dist >= 2` là **`1h · -5 Thể lực`**.
- **Hệ quả thiết kế:** Người chơi chỉ cần đi bộ `A`/`D` + bấm `E` qua từng khu liền kề (`1 -> 2 -> 3 -> 4 -> 5 -> 6`) là **đi xuyên cả thành phố mà tốn đúng 0 giờ và 0 thể lực**, biến lựa chọn `Đi bộ` (`1h / -5 Thể lực`), `Xe buýt` (`7.000đ`) và `Xe ôm` (`20.000đ`) trên Bản đồ thành lựa chọn "bị phạt" cho ai không biết mẹo đi mép đường.
- **Đề xuất cân bằng:**
  - Cách 1 (mượt nhất): Tính thời gian di chuyển theo đơn vị **15–20 phút** cho mỗi bước sang khu liền kề (hoặc tích lũy 2–3 lần qua khu = `1h`), đồng thời cho `Bản đồ -> Đi bộ` đi nhanh đúng bằng tổng chi phí đó để Bản đồ là công cụ tiết kiệm thao tác chứ không phải cái bẫy tốn giờ.
  - Cách 2: Giữ đi bộ mép đường miễn phí giờ nhưng trừ `-2 Thể lực` mỗi lần qua khu liền kề, để `Xe buýt 7.000đ` và `Xe máy` thực sự có giá trị bảo toàn sức lực.

### 3.2. Đánh giá từng Minigame & Hoạt động (Độ vui vs Độ lặp)
- **`Trông xe máy` (Khu 4):** Thiết kế tốt nhất trong nhóm Tier 1 (ghi nhớ -> đối chiếu biển khi vé mờ -> chọn lối). Chỉ cần bỏ spoiler ở nút lối dắt và thêm **thưởng combo nhanh tay** (`+10.000đ – 20.000đ` tiền tip khi trả đúng cả 3 xe dưới thời gian chuẩn) sẽ rất kích thích.
- **`Phụ hồ công trường` (Khu 5):** Có tính rủi ro/phần thưởng rõ (`2 chồng` an toàn vs `4 chồng` thưởng cao, vùng giữ hẹp). Nên bổ sung thêm hiệu ứng rung nhẹ hoặc âm thanh lạch cạch khi con trỏ chạm mép đỏ để tăng cảm giác căng thẳng tay nghề.
- **`Phát tờ rơi` (Khu 4):** Ý tưởng tốt (chọn loại tờ rơi, phát đúng người có nhu cầu, né bảo vệ), nhưng **độ lặp cao**: 2 lựa chọn tờ rơi dùng chung ảnh minh họa, và cả 8 lượt đều xoay vòng đúng 3 kiểu câu thoại khách quen mặt. Cần tăng lên 10–12 kiểu khách đa dạng (sinh viên, dân văn phòng vội, người đeo tai nghe, bảo vệ đi tuần bất ngờ) và tách ảnh riêng cho 2 loại tờ rơi.
- **`Ném vòng hội chợ` (Khu 7):** Snappy, dễ hiểu (`Space`), nhưng chưa có tầng thưởng leo thang (ví dụ ném trúng liên tiếp 3 vòng nhân hệ số thưởng hoặc chọn chai gần/dễ vs chai xa/hiếm).
- **`Xà đơn & Đánh cờ tướng` (Khu 7):** Hiện mới là nút bấm 1-click nhận chỉ số (`+Thông minh / +Thể chất`). Nếu biến `Đánh cờ tướng` thành mini-puzzle 1 nước chiếu hết đơn giản (giải đúng thưởng thêm `+1 Thông minh`) và `Xà đơn` thành thanh nhịp bấm 3 nhịp, Khu 7 sẽ sống động hơn hẳn.
- **`Ngõ Đèn Mờ` (Khu 8):** Đã có `Quán Tẩm Quất` (`180k`) và `Karaoke & Quán Rượu Đêm` (`350k`, `-3 Uy tín`). Tuy nhiên, phần lớn người chơi cày trả nợ Ngày 7 sẽ hiếm khi đốt 180k–350k ở đây. Nếu thêm một lựa chọn **tình huống đạo đức/cơ hội kiếm tiền mạo hiểm ban đêm** (ví dụ trông cửa/chạy việc khuya lương cao nhưng tụt `Uy tín` hoặc rủi ro gặp dân đòi nợ) thì `Ngõ Đèn Mờ` sẽ gắn chặt vào cốt truyện sinh tồn hơn rất nhiều.

### 3.3. Nhịp độ giữ chân người chơi ("One More Day" Hooks)
- **Thiếu bảng tổng kết tài chính cuối ngày:** Khi đi ngủ, người chơi nên thấy 1 thẻ nhỏ tổng kết: *"Hôm nay kiếm: +X · Chi ăn/ở: -Y · Ròng: +Z · Còn thiếu N cho mốc Ngày 7"*. Cảm giác nhìn thanh tiến độ nợ nhích lên mỗi đêm tạo động lực chơi tiếp cực mạnh.
- **Thiếu chuỗi thưởng thói quen (Streak Bonus):** Ví dụ *"3 ngày liên tiếp không bỏ bữa / không chấn thương -> +5 Tinh thần, +10% hiệu suất"* để thưởng cho người chơi quản lý cuộc sống kỷ luật.
- **Mục tiêu nghề nghiệp trung hạn chưa đủ "mồi câu":** `Shipper` và `Thợ sửa xe` là động lực nâng cấp rất hay, nhưng trong `Cốt truyện & Hướng đi` nên ghi rõ mức thu nhập dự kiến (ví dụ `~450k–600k/ca`) để người chơi biết vì sao mình nên bỏ `150k–350k` đi học nghề/thuê xe.

---

## 4. Audit Cốt truyện, Lối dẫn dắt & Tính tình cảm

- **Điểm xuất sắc:**
  - Đường dây cảm xúc xuyên suốt 30 ngày được viết rất có tâm (`js/core/story.js`, `js/core/debt-arc.js`): từ lá thư đỗ đại học, cổ tay mẹ ở trạm xá, tin nhắn của Mẹ/Dì Liên vào Ngày 4, 6, 13, 20, 27, cho tới cao trào Người thu nợ Ngày 6 (`hai gạch xanh`), Nồi lẩu xóm trọ Ngày 15 và các kết cục giàu dư vị (`DEBT_FREE_SURVIVOR`, `PROUD_CRAFTSMAN`, `TURNAROUND_KING`, `DEBT_EXTENDED`...).
  - `getEndingReflection()` có dòng gợi ý chơi lại theo nhánh khác (*"Lần sau, thử ở lại nồi lẩu để nghe chuyện Chị Hoa"*), cực tốt cho replayability.
- **Điểm cần nâng cấp:**
  - **Tối ưu 3 phút đầu tiên (Time-to-Fun):** Phim mở đầu 4 cảnh rất chạm cảm xúc, nhưng với người chơi mới trên web/mobile thích vào tay chơi ngay, nên đặt nút bỏ qua rõ ràng ngay cạnh tiến trình (ví dụ `Bỏ qua vào ngõ` luôn sáng rõ ngay từ giây đầu) và để mục xem lại phim trong `Nhiệm Vụ`.
  - **Làm sâu sắc hơn mục `Hỏi thêm thông tin / Tra cứu`:** Một số câu trả lời của NPC vẫn mang âm hưởng đọc hướng dẫn thông số (*"Thông minh >= 10"*, *"Sang phải là Khu 3"*). Nên bọc các gợi ý cơ chế vào câu chuyện đời thường của chính nhân vật để giữ trọn sự nhập vai.

---

## 5. Audit Màu sắc, Ánh sáng & Âm thanh

- **Màu sắc & Ánh sáng:** Đây là tài sản đắt giá nhất giúp game khác biệt hoàn toàn với mặt bằng web game thông thường. Tông xanh rêu đậm – vàng đồng của UI hòa quyện mượt với bảng màu Hà Nội cũ; chuyển sắc từ sáng sớm (`06:00`), nắng trưa (`11:00`), chiều tà (`16:00`) tới đêm (`18:00–22:00`) tạo được cảm giác thời gian trôi thật. Cảnh `Công Viên Bờ Hồ` buổi tối có Tháp Rùa phản chiếu trên mặt nước và `Ngõ Đèn Mờ` ánh đèn lồng đỏ là hai khung hình rất "ăn ảnh" để làm thumbnail/trailer truyền thông.
- **Âm thanh (`js/audio/soundscape.js`):** Đã đầu tư nhạc nền riêng cho mở đầu (`ve-pho.mp3`) và dạo phố (`bong-cay-ben-ho.mp3`), chia 4 mood theo giờ trong ngày, có tiếng chim, tiếng bước chân, voice street ambience và thanh chỉnh âm lượng chi tiết.
- **Đề xuất thêm cảm giác "sướng tay" (Game Feel / Juice):**
  - Thêm hiệu ứng âm thanh đặc trưng khi **gạch nợ trong `Sổ Nợ`** (tiếng sột soạt bút/đóng dấu + chime nhẹ) và khi **lên nghề / nhận bằng** để khoảnh khắc vượt mốc thật sự đáng nhớ.
  - Thêm hiệu ứng môi trường nhẹ (hơi nước bốc từ nồi phở, vài giọt mưa chéo khi `weather === 'rain'`, đốm sáng đèn lồng khẽ nhấp nháy buổi tối).

---

## 6. Chiến lược giúp game hấp dẫn & thu hút nhiều người chơi trong tương lai

Để game có thể lan tỏa mạnh trên cộng đồng (TikTok, Facebook Gaming, group sinh viên/indie game Việt), đề xuất 4 tính năng định hướng sản phẩm:

1. **Thẻ tổng kết cuối game dễ chia sẻ (Shareable Result Card):** Khi đạt 1 trong các kết cục Ngày 30 (hoặc phá sản/nằm viện), tạo 1 tấm thẻ ảnh tóm tắt đẹp mắt: *"Minh đã trụ được 30 ngày phố cổ · Nghề cao nhất: ... · Tổng nợ đã trả: ... · Danh hiệu: Vua Lội Ngược Dòng / Thợ Lành Nghề"* kèm nút tải ảnh/chia sẻ — đây là mồi kéo người chơi mới tự nhiên nhất.
2. **Mở rộng tính năng trên Mobile Landscape mượt mà:** Nhiều người dùng Việt chơi web game trực tiếp qua link trên điện thoại; cần đảm bảo mọi modal minigame (đặc biệt `Phụ hồ`, `Trông xe`, `Phát tờ rơi`) bấm cảm ứng mượt bằng ngón tay cái, không dính hover/keyboard prompt gây khó hiểu trên điện thoại.
3. **Chế độ chơi lại & Thử thách (Replay Hooks):** Hiển thị bộ sưu tập **Ending / Danh hiệu đã mở khóa (1/8)** ở màn hình chính hoặc `Cài đặt` để kích thích người chơi cày lại thử hướng đi mới (hướng `Pha chế`, hướng `Shipper`, hướng `Thợ sửa xe`, hay hướng "tất tay cờ bạc").
4. **Sự kiện ngẫu nhiên mang tính đời sống ("Hôm nay phố có chuyện"):** Mỗi vài ngày sinh ra một biến cố nhỏ bất ngờ (mưa rào tăng giá ship, khách sộp boa đậm, xe hỏng bất thình lình, bạn cùng phòng rủ chia tiền trọ) để mỗi lần chơi 30 ngày đều có câu chuyện khác nhau, không bị lặp kịch bản.

---

## 7. Danh sách Action Items đề xuất ưu tiên

1. **[P0] Sửa ngay `treatInjury()` trong `js/core/sim.js`:** Reset `this.statuses.workRestUntilDay = 0;` khi đã trả tiền chữa chấn thương ở `Nhà Thuốc`.
2. **[P1] Sửa `.pin-badge` trong `painted-ui.css` / `styles.css`:** Đổi màu chữ sang tông đậm trên nền vàng nhạt của `.story-banner`.
3. **[P1] Tách rõ ưu tiên tương tác `Chị Hoa` vs `Quán Phở`** trong `js/world/zones.js` / `world-canvas.js`.
4. **[P1] Bỏ chữ spoiler `"trống, dắt an toàn"` / `"có xe chắn, sẽ trầy"`** trong `js/minigames/tier1-jobs.js:657`.
5. **[P1] Đóng lỗ hổng đi mép đường `0h / 0 Thể lực`** trong `js/world/zones.js:166-171` để `Bản đồ`, `Xe buýt` và `Xe máy` thực sự có ý nghĩa chiến thuật.
6. **[P2] Thống nhất ngôi kể `"Mình"` trong `Nhật ký`**, sửa tràn dọc nhẹ ở `Sới Bầu Cua` và buffer phím `A`/`D` khi chuyển cảnh.
7. **[P3] Bổ sung thẻ tổng kết cuối ngày, streak bonus, đa dạng hóa khách `Phát tờ rơi`, chiều sâu cho `Ngõ Đèn Mờ`, và Shareable Ending Card** cho bản cập nhật kế tiếp.
