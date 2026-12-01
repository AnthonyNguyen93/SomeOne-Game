# Nguồn giọng phố

Bốn đoạn `voices-*.mp3` dùng lời tiếng Việt viết cho Vô Danh, dựng bằng model Piper `vi_VN-vais1000-medium`. Tệp trong game đã được cân âm lượng, lọc nhẹ và trộn vang stereo. Nhạc và tiếng chim được tổng hợp cho dự án trong `scripts/audio/render.py`.

- Mô hình tiếng Việt do dự án Piper phân phối và được Sherpa-ONNX đóng gói. [Tải model và đọc MODEL_CARD trong gói](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-vi_VN-vais1000-medium.tar.bz2)
- Dữ liệu huấn luyện VAIS 1000 Vietnamese Speech Synthesis Corpus do VAIS cung cấp theo CC BY 4.0. [Corpus VAIS 1000](https://ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
