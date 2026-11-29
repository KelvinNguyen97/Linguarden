# Listening voice bake-off (Phase 0)

Goal: pick the voices for listening practice (docs/TTS.md). Voice the same 10 original N5–N4 dialogues (`dialogues.json`) with each candidate, then score them.

## Candidates
| Model | Role | How to run |
|---|---|---|
| Kokoro-82M | on-device (CPU) | `run_kokoro.py` (this folder) |
| MeloTTS (Japanese) | on-device backup | follow the MeloTTS README; same dialogues |
| Qwen3-TTS 0.6B / 1.7B CustomVoice | pipeline (GPU) | follow github.com/QwenLM/Qwen3-TTS; use the Japanese preset voice for F/N and a male preset or voice description for M |
| CosyVoice 3, Ming-3.0-tts | pipeline alternatives | their READMEs |

Put each model's WAV files in `out/<model>/<id>.wav` (git-ignored).

## Scoring (`scores.csv`)
- **Readings correct** (0–2): every word read with the right reading (e.g. 今日 = きょう, 一日 = ついたち/いちにち in context).
- **Pitch accent** (0–2): judged by a native speaker.
- **Naturalness** (1–5) and **speakers distinct** (1–5).
- On-device candidates: also time each clip on a typical laptop CPU; must be faster than real time.

Decision rule: best total score per role, and on-device must run faster than real time. Record the result in docs/TTS.md.
