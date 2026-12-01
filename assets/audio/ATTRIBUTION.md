# Nguồn giọng phố

48 đoạn `dialogue/*.mp3` dùng lời tiếng Việt viết riêng cho **Ngõ Nhỏ, Đời Lớn**, dựng bằng model Piper `vi_VN-vais1000-medium` qua Sherpa-ONNX. Model có một người nói, sample rate gốc 22.050 Hz; đây là giọng tổng hợp, không phải thu âm diễn viên. Danh mục lời và bối cảnh nằm trong `js/audio/street-voices.js`. `scripts/audio/voices.py` lọc nhẹ 75 Hz, cân âm -20 LUFS/true peak -2 dB rồi xuất MP3 24 kHz/64 kbps, không đổi cao độ hay trộn vang nặng. Các giọng thay bốn câu rao cũ.

Nhạc và tiếng chim được tổng hợp cho dự án trong `scripts/audio/render.py`.

- Mô hình tiếng Việt do dự án Piper phân phối và được Sherpa-ONNX đóng gói. [Tải model và đọc MODEL_CARD trong gói](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-vi_VN-vais1000-medium.tar.bz2)
- Dữ liệu huấn luyện VAIS 1000 Vietnamese Speech Synthesis Corpus do VAIS cung cấp theo CC BY 4.0. [Corpus VAIS 1000](https://ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
