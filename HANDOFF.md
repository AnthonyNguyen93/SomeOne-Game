# Bàn giao Ngõ Nhỏ, Đời Lớn

## Bắt đầu ở workspace mới

Repo là [AnthonyNguyen93/SomeOne-Game](https://github.com/AnthonyNguyen93/SomeOne-Game). Mã nguồn làm việc nằm trên `main`. Mở `README.md` để chạy từ một bản clone. Sau khi sửa, commit mã nguồn và tài sản thực tế được game sử dụng. Nhánh `gh-pages` chứa bản HTML đã dựng để phục vụ [link chơi online](https://anthonynguyen93.github.io/SomeOne-Game/). README trên nhánh đó ghi commit nguồn của bản đã phát hành.

Mã nguồn, cấu hình môi trường và dữ liệu ván chơi có vòng đời riêng. Game chạy bằng Node.js 22+ khi vừa clone. Gói npm ở thư mục gốc dành cho kiểm thử trình duyệt. Tiến độ ván chơi và âm lượng nằm trong `localStorage` của từng trang và trình duyệt. Khóa lưu ván là `nobody_hanoi_save_v1`. Khi mở từ địa chỉ mới, trình duyệt dùng dữ liệu lưu riêng cho địa chỉ đó.

## Bản hiện tại

- **Cài đặt / Tiện ích → Thông tin & bản quyền** ghi tên phát hành, link chơi chính thức và nguồn của bên thứ ba. Bản HTML nhúng nguyên văn giấy phép Noto để mở được cả khi tải game về. [Quyền sử dụng](QUYEN_SU_DUNG.md)

- Tám kết cục lấy tên, lời kết, tranh khu phố và huy hiệu từ `NobodyDebtArc.ENDINGS`. Bộ sưu tập lưu trong `nobody_hanoi_endings_v1`, tách khỏi ván chơi. Trả sạch nợ và có 12 triệu cuối tháng cũng đủ đạt Đổi đời với trọ thường. Sau khi sạch nợ, hướng dẫn chuyển sang mục tiêu Wave, quỹ gia đình và chuyện quán mới.
- Chế độ ngang thu gọn áp dụng cho điện thoại hoặc viewport ngang cao tối đa 540px. Nhiệm vụ mở được Cốt truyện & Hướng đi. Pha chế hiện bước chưa chọn đường/đá và chia bàn thao tác với nút hành động thành hai cột. Biển mép đường cho bấm E trong phạm vi 72 đơn vị và nhận click theo vị trí đã vẽ.
- Save v6 lưu thu, chi và tiền trả nợ theo các giao dịch tiền túi. Tổng kết bao gồm phí đêm, thu/chi của vé cược hoặc ca quyết toán theo số tiền thực cộng/trừ. Ván cũ bắt đầu ghi từ khi tải bản mới. Mỗi chuỗi 3 ngày đủ no, không chấn thương hay ngất cộng 5 Tinh thần vào sáng hôm sau.
- Phát tờ rơi có 12 mẫu khách. Ném vòng thêm 10.000đ hoặc 20.000đ khi trúng liền 2 hoặc 3 vòng. Giải thế cờ của Cụ Kính thưởng thêm 1 Thông minh một lần trong mỗi ván. Kiểm tra các phần mới bằng `tests/browser/playtest-polish.cjs`, `tests/balance-audit-30days.js` và `tests/campaign-economy-audit.js`.

- Đã xử lý các lỗi P0–P2 trong [báo cáo Anti](https://github.com/AnthonyNguyen93/SomeOne-Game/blob/9563fc45c06c83a808bf608e97400bba9feeced7/AUDIT_ANTI.md). Băng bó xóa chấn thương và hạn dưỡng thương. Bản lưu đã băng bó nhưng mắc khóa ca cũ tự hết khóa khi nạp. Các điều kiện nhận ca khác vẫn tính bình thường.
- Nhãn ghim có chữ tối trên nền giấy sáng. Ở Quán Phở, vùng bưng bê và vùng nói chuyện với Chị Hoa tách riêng. Ghim lời hẹn đưa tới Chị Hoa. Trông xe nhận biết lối vướng qua hình xe, với mô tả hỗ trợ trình đọc màn hình. Kết quả Bầu Cua và Tài Xỉu gọn hơn trên PC và điện thoại ngang. Giữ A/D trong lúc đổi khu có hiệu lực ngay khi chuyển cảnh kết thúc. Nhật ký dùng ngôi “mình” cho các hành động.

- Intro giữ một ảnh trên sân khấu và tối nhẹ giữa các cảnh. Phố lấy một ô tranh theo buổi, nội suy ánh sáng riêng. Nhân vật nền nhỏ hơn và dùng bóng chân ngắn. Kiểm tra nhãn ở cả tám khu lúc 11h, 18h, 19h và 20h.
- Đi bộ tốn 15 phút và 1 Thể lực cho mỗi khu đi qua. Bản đồ và mép đường dùng chung cách tính. Xe buýt tốn 7.000đ và 30 phút khi đi từ ba khu trở lên, không mất Thể lực. Đồng hồ, nhật ký và giờ hẹn hiện cả phút. Bản đồ đưa Minh tới điểm ghim trong khu, hoặc tới quán cơm/xe bánh mì khi đến Khu 2/3. Về trọ từ khu khác hiện giá chuyến trước khi xác nhận. Khi Độ no ≤19, tốc độ đi bộ là 230 đơn vị cảnh/giây so với 250 khi đủ no.
- Băng bó tại Nhà Thuốc giá 55.000đ trong ngày 1–2, 90.000đ kể từ ngày 3. Bảng thoại hiển thị chấn thương riêng và giữ lời hỏi han của NPC. Chị Hoa chỉ báo kết quả giao chìa ở lượt trao chìa. Gợi ý ăn tại Khu 2/3 mở quán ăn trong khu.
- Sổ Nợ có lịch ngày 7/14/21/30 và hậu quả khi lỡ hạn. Tin từ Mẹ và Dì Liên xuất hiện khi đón ngày 4/6/13/20/27, có lưu vào nhật ký. Nói chuyện với Linh sau 18h mở một lựa chọn phát giấy mời vào sới hoặc từ chối. Lựa chọn lưu trong ván và chỉ có hiệu lực một lần.
- Kịch bản nghiệm thu thêm tại `tests/browser/story-and-travel.cjs`, gồm phim mở đầu chạy đủ 42 giây, báo giá về trọ, băng bó, Sổ Nợ, giao chìa, lựa chọn trong Ngõ Đèn Mờ và nhắc từ quê nhà.

- Đợt sửa UX theo checklist: bỏ nhãn phiên bản kỹ thuật trên minigame, chỉnh tương phản nút cinematic/ngủ và trạng thái hover. Trông xe desktop dùng bốn cột với ảnh xe gọn, các nút và lối dắt nằm trong modal không cuộn tại 1024×768, 1015×922, 1280×800; đọc bãi không đếm giờ, feedback được thay ở mỗi khách, tiền dùng định dạng VND. Phụ hồ dùng ảnh gạch cho cả hai lựa chọn tải; thông báo đang chơi lưu ở `activePrompt`, kết quả dùng số liệu và `summaryText`, không kéo câu hướng dẫn vào phiếu công.
- Cảnh ngủ chỉ gắn một ảnh vào DOM ở mỗi trạng thái. Khi sáng, cập nhật eyebrow theo ngày mới và gộp nhắc nhủ/nút ghim chìa khóa vào cùng màn sáng; xác nhận ra phố một lần. Ảnh trên PC và lời nhắc trên điện thoại được thu gọn để giữ nút xác nhận trong khung. Đóng sớm bằng Escape vẫn có luồng nhắc sáng dự phòng như trước. Giá trọ, hồi phục, kỳ nợ và mọi phép tính giữ nguyên. `tests/browser/sleep-dawn.cjs` kiểm tra ảnh/ngày, nút đóng/ghim/ra phố và focus ở ba kích thước PC, ba điện thoại ngang.
- Đóng UI trả focus về canvas có `tabindex=0`; E hoạt động ngay sau đi bằng bản đồ. Ở mép khu, giữ A/D thêm 0,3 giây hoặc bấm E để sang; mỗi lần giữ chỉ kích hoạt một lần, vẫn dùng hàm tính phí/thời gian di chuyển cũ. Gợi ý E hiện tại mép. Bấm biển chỉ đường vẫn đi tới mép rồi chuyển như trước. Canvas không nhận điều khiển khi đang có chuyển cảnh hoặc Cài đặt.
- Nhãn điểm tương tác, tên NPC và đích ghim tách các hàng; lời chào ở hàng trên, tạm nhường banner thời gian. Banner 11/18/20h căn dưới đáy HUD thực tế. Chuyển khu tạm ẩn nhãn cảnh. CSS ghi đè tại `ux-fixes.css`; nghiệm thu `tests/browser/ux-acceptance.cjs` và `scene-notices.cjs`.


- Chân dung Minh là nút mở nhân vật ở góc trái trên HUD, trước ngày/giờ, trên PC và điện thoại ngang. Canvas HUD 96×96 hiển thị 32px (PC), 24px (mobile), cập nhật cùng portrait theo tâm trạng/trang phục. Avatar trong hộp thoại được nhóm với tên trong `.character-summary`, chốt kích thước 72px/56px và `flex: none`, không còn bị flex kéo ngang. CSS ở `character-ui.css`; kiểm tra `tests/browser/character-ui.cjs` trên bảy kích thước PC/mobile, DPR 2, thay tâm trạng và resize.


- PC từ 961px gom HUD vào khung chơi 16:9: ngày/giờ, thời tiết, tiền/nợ, Về trọ, Nhiệm vụ, Nhân vật, Cài đặt. Dải năm chỉ số ở mép dưới, hướng dẫn hiện tại ở ngay trên. Bỏ thanh tám khu và cột bên khi chơi trên PC; bản đồ vẫn chọn đủ tám khu. Nhân vật mở chỉ số, kỹ năng, trang phục/phương tiện và nhật ký. Âm thanh, âm lượng, toàn màn hình, lưu và chơi lại nằm trong Cài đặt, có nút Đóng/chạm ngoài/Escape. Hạn nợ chi tiết có trong tooltip của Nợ và bảng Nhiệm vụ. `js/desktop-layout.js` chuyển chính các node HUD theo breakpoint, giữ ID, sự kiện và trả về vị trí mobile khi đổi kích thước; CSS ở `desktop-play.css`. Kiểm tra tại `tests/browser/desktop-layout.cjs`.


Tên hiển thị đã đổi thành **Ngõ Nhỏ, Đời Lớn**. Giữ nguyên repo, các global `Nobody*`, khóa save và các khóa âm thanh để ván cũ tiếp tục được.

- Tiếng phố có **48 câu được dựng sẵn**, mỗi khu có hai câu ban ngày, hai câu buổi tối và hai câu mưa. Chọn đúng khu và điều kiện; xáo túi câu, dùng hết trước khi lặp, tránh trùng ở ranh giới túi. Đây là một giọng tổng hợp VAIS1000, chưa phải dàn diễn viên lồng tiếng NPC. Câu rao không thay thế hội thoại cốt truyện.
- Trên điện thoại ngang, dải thể trạng 36px luôn hiện ở đầu màn hình: Thể lực, Tinh thần, Độ no, Sức khỏe, Sạch sẽ, gồm số /100 và thanh mức. Dải nằm ngoài overlay; hộp thoại/phim/minigame chừa chỗ phía trên, không che nút đóng. Chỉ số cập nhật từ cùng `_setBar()` với desktop, kể cả khi tải save hoặc quyết toán hành động. Mức thấp có màu vàng/đỏ và dấu !; ARIA nêu mức và cảnh báo. Nút Thể trạng vẫn mở chi tiết. Điện thoại rộng từ 800px đưa điều hướng về một hàng để giữ không gian cho cảnh phố. CSS tại `mobile-vitals.css`, kiểm tra tại `tests/browser/mobile-vitals.cjs` (568/667/844/932px).
- Trên điện thoại, bảng **Tiện ích** có nút **Đóng ✕** cố định khi cuộn. Có thể bấm lại nút Tiện ích, chạm ngoài bảng hoặc nhấn Escape để thoát; bảng tự đóng khi mở bản đồ/tương tác. Đóng bảng cũng thu gọn Âm lượng để lần mở sau không mắc lại ở phần đang cuộn. `tests/browser/mobile-settings.cjs` kiểm tra chạm ở 667×375, 844×390 và 932×430, cùng điều khiển desktop.
- Thanh **Tiếng người** độc lập với **Tiếng phố**; phụ đề có thể tắt riêng. Giọng ngừng khi đổi khu/buổi/thời tiết, vào menu, tắt tiếng, chuyển tab hoặc xoay dọc. Chỉ tải trước câu phù hợp bối cảnh và hai tiếng chim; các đoạn được giữ trong cache của phiên.
- Ngủ chủ động có cảnh ngõ trọ/bờ hồ → Minh chìm vào giấc ngủ → sáng mới. Hiện phí trọ/xe, tiền còn lại, cảnh báo đói và thiếu tiền trọ. Tranh phòng chỉ dùng khi có chỗ ở; ngủ ngoài trời dùng cảnh bờ hồ. Cảnh báo kỳ nợ vẫn xuất hiện trước cảnh ngủ.
- Phí và tiến độ đêm được tính/lưu một lần lúc xác nhận, trước hoạt cảnh. Hủy trước xác nhận không mất ngày/tiền; đóng hoặc reload sau xác nhận không trừ lần nữa. Nút Đón sáng ngay bỏ qua chuyển cảnh. `prefers-reduced-motion` bỏ hiệu ứng; xoay dọc tạm dừng thời gian chuyển cảnh. Ngất xỉu/qua ngày do hành động vẫn dùng cơ chế cũ.
- Audit mới: [AUDIT_NGO_NHO.md](AUDIT_NGO_NHO.md), gồm phạm vi đã kiểm tra và backlog ưu tiên.


- Minh lên Hà Nội nhập học. Dì Liên vay nặng lãi 15 triệu đồng để lo tiền mổ cho mẹ Minh và học phí. Các kỳ góp rơi vào ngày 7, 14 và 21. Ván chính chốt vào cuối ngày 30.
- Các phim giữa game dẫn tới việc tìm và đối chiếu biên nhận. Kết cục phụ thuộc vào việc trả đủ đúng kỳ, trả trễ hoặc thương lượng gia hạn, hay phải bảo lưu. Ngày 37 là mốc hẹn được nhắc ở kết gia hạn.
- Mỗi khu có tranh và ánh sáng theo buổi. Bản đồ màu nước quanh hồ Hoàn Kiếm cho chọn, ghim và di chuyển giữa tám khu. Chi phí đi bộ, xe buýt và xe máy lấy từ cùng quy tắc di chuyển với giao diện chính.
- Các nghề có minigame, kết quả theo thao tác và phiếu ca được lưu. Ca ngoài trời khó hơn khi mưa. Làm quá sức có thể khiến Minh phải dưỡng thương và lỡ kỳ nợ.
- Bảng Nhiệm vụ liệt kê các lời nhờ và mục tiêu Minh đã nhận hoặc tự chọn. Khi danh sách trống, bảng đề xuất bước tiếp theo. Nhắc nợ và cảnh mới được ưu tiên. Nhiệm vụ phụ mở qua người giao khi đủ mốc. Quay lại gặp họ để nhận thưởng. Các mục tiêu tiết kiệm xuất hiện ở phòng trọ, sạp quần áo hoặc trạm shipper khi chơi tới đó.
- Phim mở đầu dùng bản nhạc 42 giây `ve-pho.mp3`. Khi đi phố, bản `bong-cay-ben-ho.mp3` phát xen giữa tiếng môi trường và hạ nhỏ khi có câu nói. Các câu tiếng Việt dùng giọng VAIS1000, có âm lượng và phụ đề riêng. Điện thoại dùng giao diện ngang và tạm dừng phiên chơi khi xoay dọc.

## Tìm phần cần sửa

| Phần | Mã nguồn và tài sản |
|---|---|
| Giao diện, điều hướng, thoại và nhiệm vụ | `index.html`, `js/app.js`, `js/quest-journal.js`, `js/debt-story-ui.js`, `styles.css`, `painted-ui.css`, `mobile-landscape.css` |
| Quy tắc ván, nợ, thời tiết và lưu game | `js/core/sim.js`, `js/core/config.js`, `js/core/story.js`, `js/core/debt-arc.js`, `js/core/street-life.js` |
| Cảnh phố, nhân vật và ánh sáng | `js/world/`, `assets/painted/`, `assets/painted-times/` |
| Tọa độ, tuyến và tranh bản đồ | `js/world/street-map.js`, `js/world/zones.js`, `street-map-opening.css`, `assets/maps/hoan-kiem.webp` |
| Phim, lời thoại và manh mối | `js/opening-film.js`, `js/core/debt-arc.js`, `assets/opening/` |
| Nghề nghiệp và minigame | `js/minigames/`, `work-games.css`, các tệp `assets/work-*` và `assets/workplaces-atlas.png` |
| Nhạc và tiếng phố | `js/audio/soundscape.js`, danh mục lời `js/audio/street-voices.js`, `assets/audio/dialogue/`, `scripts/audio/` |
| Chuyển cảnh giấc ngủ | `js/sleep-transition.js`, `night-and-voices.css`, `assets/lodging/sleep.webp`, `NobodySim.getNightStay()` |
| Phông tiếng Việt | `fonts.css`, `assets/fonts/` |

`SPEC.md`, các tệp `HANDOFF_*.md` và `AUDIT_*.md` ghi lại các mốc phát triển cũ. Dùng bảng trên và mã nguồn trên `main` để tra hành vi hiện tại.

## Kiểm tra sau khi sửa

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
```

Chạy `node server.js` ở terminal riêng trước khi chạy nhóm Playwright. Mặc định test gọi `http://127.0.0.1:4175/`. Có thể đặt `PORT` cho máy chủ, `GAME_TEST_URL` cho đường dẫn kiểm thử và `GAME_TEST_OUTPUT` cho thư mục ảnh chụp. Nhóm mặc định có thêm `night-and-voices.cjs` kiểm tra 48 MP3, phụ đề, ngủ trên desktop/điện thoại, hủy, reload, cảnh ngoài trời, hạn nợ và kết ngày 30. `tests/browser/campaign-checkpoints.cjs` kiểm tra các mốc nghề/cốt truyện; `tests/campaign-economy-audit.js` là mô phỏng lịch cố định, không phải số liệu độ khó người chơi. Nếu workspace đã có Chromium, dùng `CHROMIUM_PATH` trỏ đến tệp thực thi. Ví dụ trên Linux:

```sh
CHROMIUM_PATH=/usr/bin/chromium npm run test:browser
```

Trên Windows PowerShell, đặt biến bằng `$env:CHROMIUM_PATH = "C:\đường-dẫn\chrome.exe"` trước khi chạy lệnh npm. Có thể chạy riêng từng kịch bản bằng `node tests/browser/tên-kịch-bản.cjs`.

## Dựng và phát hành

Để đưa bản chơi lên Vercel, chủ tài khoản import `AnthonyNguyen93/SomeOne-Game` trong [Vercel Dashboard](https://vercel.com/new). Giữ thư mục gốc của repo và các thiết lập trong `vercel.json`. Lệnh build dùng Python 3 để tạo `dist/index.html`. Vercel công khai thư mục `dist/` và dùng `VERCEL_PROJECT_PRODUCTION_URL` làm link chính thức trong bản dựng nếu biến được cung cấp. Kiểm tra link production trong cửa sổ ẩn danh trước khi đổi quyền xem repo GitHub. Dữ liệu save trên GitHub Pages và Vercel lưu riêng theo tên miền.

Dùng Python 3.10 trở lên để dựng một HTML chứa các tài sản mà game tải khi chơi. Dựng từ thư mục repo. Trên Windows có thể dùng `py -3` thay cho `python3`.

```sh
python3 scripts/build-playtest.py --output dist/index.html
npm run test:bundle
```

Giữ máy chủ dev đang chạy để test mở `/dist/index.html`. `GAME_BUNDLE_URL` có thể trỏ sang một URL bản dựng khác.

Để cập nhật link online, dựng từ commit nguồn đã kiểm thử, rồi tạo một worktree cho nhánh xuất bản. Nếu đã có worktree, cập nhật nó tới `origin/gh-pages` trước khi dựng.

```sh
git fetch origin refs/heads/gh-pages:refs/remotes/origin/gh-pages
git worktree add --detach ../SomeOne-Game-pages origin/gh-pages
python3 scripts/build-playtest.py --output ../SomeOne-Game-pages/index.html
git rev-parse --short HEAD
```

Ghi commit nguồn vừa in ở trên vào `README.md` trong worktree xuất bản, sau đó commit và push.

```sh
git -C ../SomeOne-Game-pages add index.html README.md
git -C ../SomeOne-Game-pages commit -m "Publish playtest"
git -C ../SomeOne-Game-pages push origin HEAD:gh-pages
```

Kiểm tra workflow **pages build and deployment** của đúng commit xuất bản. [GitHub Actions](https://github.com/AnthonyNguyen93/SomeOne-Game/actions/workflows/pages/pages-build-deployment)

## Dựng lại nhạc và tiếng phố

Các tệp MP3 đã nằm trong `assets/audio/` và được nhúng khi dựng game. Khi cần sửa, chỉnh nốt nhạc trong `scripts/audio/render.py` hoặc lời tiếng Việt trong `scripts/audio/voices.py`. Dùng Node.js 22+, Python 3.12 và FFmpeg. Tải và giải nén gói VAIS1000 bản chuẩn vào thư mục local, rồi thay đường dẫn model trong lệnh dưới đây. Chạy pip trong môi trường Python dành cho dự án. [Gói VAIS1000](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-vi_VN-vais1000-medium.tar.bz2) · [Ghi nguồn](assets/audio/ATTRIBUTION.md)

```sh
python3 -m pip install -r scripts/audio/requirements.txt
python3 scripts/audio/voices.py /path/to/vits-piper-vi_VN-vais1000-medium
python3 scripts/audio/render.py
```

`voices.py` đọc danh mục duy nhất `js/audio/street-voices.js`, tạo WAV tạm trong `scripts/audio/.work/` rồi cân âm và mã hóa 48 MP3 vào `assets/audio/dialogue/`. Cần Node nạp `street-voices.js` trước `soundscape.js` (đã khai báo trong index). `render.py` chỉ dựng nhạc/tiếng chim, không ghi lại các giọng. Không cần model hoặc thư viện Python khi chạy/chơi game. Hãy thử lại phim mở đầu và tiếng phố nếu thay tài sản âm thanh.
