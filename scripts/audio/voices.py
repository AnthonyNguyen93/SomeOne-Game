"""Render the canonical contextual street dialogue using Piper VAIS1000.

Only writes voices; does not regenerate music or overwrite other audio assets.
"""
import argparse
import json
import subprocess
import wave
from pathlib import Path

import numpy as np
import sherpa_onnx

ROOT = Path(__file__).resolve().parents[2]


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
    catalogue = subprocess.run([
        "node", "-e",
        "require(process.argv[1]); process.stdout.write(JSON.stringify(globalThis.HanoiStreetVoices))",
        str(ROOT / "js/audio/street-voices.js"),
    ], check=True, capture_output=True, text=True)
    lines = json.loads(catalogue.stdout)
    output = Path(__file__).resolve().parent / ".work"
    output.mkdir(exist_ok=True)
    for line in lines:
        audio = tts.generate(line["text"], speed=1.0)
        samples = np.asarray(np.clip(audio.samples, -1, 1) * 32767, dtype="<i2")
        if not samples.size:
            raise RuntimeError(f"No samples for {line['id']}")
        wav_path = output / (line["id"] + ".wav")
        with wave.open(str(wav_path), "wb") as wav:
            wav.setparams((1, 2, audio.sample_rate, 0, "NONE", "not compressed"))
            wav.writeframes(samples.tobytes())
        destination = ROOT / line["src"]
        destination.parent.mkdir(parents=True, exist_ok=True)
        # Light cleanup and loudness normalization; no pitch tricks or heavy reverb.
        subprocess.run([
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-i", str(wav_path), "-af",
            "highpass=f=75,loudnorm=I=-20:TP=-2:LRA=7,apad=pad_dur=0.18",
            "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", "64k",
            str(destination),
        ], check=True)
        print(line["id"], flush=True)


if __name__ == "__main__":
    main()
