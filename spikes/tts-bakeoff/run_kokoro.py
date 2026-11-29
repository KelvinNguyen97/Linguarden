"""Voice every dialogue with Kokoro-82M (Apache-2.0) for the listening bake-off.

Setup (Python 3.10+):  pip install "kokoro>=0.9" "misaki[ja]" soundfile numpy
Run:                   python -I run_kokoro.py dialogues.json out/kokoro
Voices: jf_* are Japanese female, jm_* Japanese male (see the Kokoro VOICES.md on Hugging Face).
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

VOICES = {"F": "jf_alpha", "M": "jm_kumo", "N": "jf_nezumi"}
RATE = 24000
GAP = np.zeros(int(RATE * 0.6), dtype=np.float32)


def main(src: str, out_dir: str) -> None:
    data = json.loads(Path(src).read_text(encoding="utf-8"))
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    pipeline = KPipeline(lang_code="j")
    for d in data["dialogues"]:
        parts = []
        for speaker, text in d["lines"]:
            for _, _, audio in pipeline(text, voice=VOICES[speaker]):
                parts.append(np.asarray(audio, dtype=np.float32))
            parts.append(GAP)
        sf.write(out / f"{d['id']}.wav", np.concatenate(parts), RATE)
        print("wrote", d["id"])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
