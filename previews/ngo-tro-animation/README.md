# Ngõ Trọ — nghiên cứu chuyển động

Cảnh thử độc lập từ khung concept người dùng đã duyệt. Dùng nền tách nhân vật, atlas PNG trong suốt của Minh (6 khung đi + 2 khung đứng) và Bà Tâm (4 khung quạt). Canvas dùng neo thân trên và chân để hạn chế giật vị trí khi đổi khung; bóng tiếp xúc và hơi trà được vẽ lúc chạy. Đi bộ trái dùng lật sprite phải, chưa phải bộ vẽ riêng cho phụ kiện bất đối xứng.

Mở `previews/ngo-tro-animation/` qua server repository, hoặc chạy `python3 previews/ngo-tro-animation/build.py` để xuất HTML tự chứa ở `/workspace/playtest/VoDanh-NgoTro-Animation.html`.

Tự diễn bật khi mở, có thể tắt và dùng A/D, mũi tên hoặc nút giữ trên màn hình để đi. Tới gần Bà Tâm, nhấn E hoặc nút Nói chuyện. Có tạm dừng và phát chậm; thiết lập giảm chuyển động của hệ điều hành được tôn trọng khi mở.

Giao diện/ngõ trọ nền là tranh concept, các điều khiển thử chuyển động và hội thoại là thật. Các nút Lưu/Bản đồ/Nhiệm vụ trên tranh không nối với game chính. Cảnh thử không đọc/ghi localStorage, không đổi tiến trình, kinh tế hoặc bản minigame 2.0. Chưa chuyển toàn bộ khu phố/NPC sang bộ tranh này. Đây là sprite animation khung hình vẽ, không phải rig xương hay video AI.

Kiểm tra bằng Chromium: alpha sprite, cả hai hướng, đứng nghỉ, nói chuyện theo khoảng cách, tạm dừng, phím/giữ nút, viewport desktop và mobile, tải HTML tự chứa không request ngoài. Video MP4 là bản quay canvas chạy thực tế.
