"""Generate the Vietnamese street calls with the Piper VAIS1000 voice."""
import argparse
import wave
from pathlib import Path

import numpy as np
import sherpa_onnx

LINES = {
    "alley": "Cháu đi làm đấy à? Hôm nay trời dịu hơn rồi.",
    "food": "Chị ơi, cho em một bát phở ít hành nhé.",
    "market": "Bác ơi, hôm nay có rau cải mới đấy.",
    "night": "Chị về đấy à? Mai lại ghé em nhé.",
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model_dir", type=Path, help="Extracted VAIS1000 archive")
    model_dir = parser.parse_args().model_dir
    voice = sherpa_onnx.OfflineTtsVitsModelConfig(
        model=str(model_dir / "vi_VN-vais1000-medium.onnx"),
        tokens=str(model_dir / "tokens.txt"),
        data_dir=str(model_dir / "espeak-ng-data"),
    )
    config = sherpa_onnx.OfflineTtsConfig(
        model=sherpa_onnx.OfflineTtsModelConfig(vits=voice, num_threads=2),
    )
    if not config.validate():
        parser.error("VAIS1000 model is incomplete")
    tts = sherpa_onnx.OfflineTts(config)
    output = Path(__file__).resolve().parent / ".work"
    output.mkdir(exist_ok=True)
    for zone, phrase in LINES.items():
        audio = tts.generate(phrase, speed=0.95)
        samples = np.asarray(np.clip(audio.samples, -1, 1) * 32767, dtype="<i2")
        if not samples.size:
            raise RuntimeError(f"No samples for {zone}")
        with wave.open(str(output / (zone + ".wav")), "wb") as wav:
            wav.setparams((1, 2, audio.sample_rate, 0, "NONE", "not compressed"))
            wav.writeframes(samples.tobytes())


if __name__ == "__main__":
    main()
