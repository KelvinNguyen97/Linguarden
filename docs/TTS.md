# Text-to-speech for listening practice

> Part of the [Linguarden spec](SPEC.md). Status: **Decided** (D24) · 2026-11-29. Final voice choices per language are confirmed by the Phase 0 bake-off; re-check licenses on each model card before shipping.

## Requirements
- Natural, clear voices, especially **Japanese** (correct readings and pitch accent matter for JLPT listening).
- **Several distinct voices** per language (man / woman / older / younger) for dialogues.
- **Many languages**, following the exam profiles (ja, en, zh, ko, es, fr, de, pt, it, ru, hi, …).
- **License that allows free redistribution**, including in an MIT app that anyone can download. Non-commercial-only models are excluded.
- Works **offline** on an ordinary Windows/macOS computer for live questions.

## Candidates

| Model | License | Languages (incl.) | Size / runs on | Notes | Verdict |
|---|---|---|---|---|---|
| **Qwen3-TTS** (Alibaba) | Apache-2.0 | zh, en, **ja**, ko, de, fr, ru, pt, es, it (10) | 0.6B and 1.7B; GPU recommended | Top quality among open models; preset voices (incl. a Japanese female voice), style control by text instruction; 1.7B adds voice design from a description. | ✅ **Pipeline voice** for ready-made packs |
| **Kokoro-82M** | Apache-2.0 (weights) | en, **ja**, zh, es, fr, hi, it, pt-BR | 82M; real-time on CPU; ONNX | 54 preset voices, very light. Japanese via `misaki[ja]`; Japanese training data (Koniwa) is CC BY 3.0, so it needs attribution. No Korean, German or Russian. | ✅ **Local voice** (primary) |
| **MeloTTS** (MyShell) | MIT | en, es, fr, zh, **ja**, ko | small; real-time on CPU | Fills Kokoro's Korean gap; fewer voices per language. | ✅ **Local voice** (Korean, backup for ja/zh) |
| **sherpa-onnx** (k2-fsa) | Apache-2.0 | runtime, not a model | C/C++ with many bindings | Runs Kokoro, MeloTTS, Piper, Matcha and others offline on desktop and mobile. One engine for all local voices. | ✅ **Local runtime** |
| Chatterbox Multilingual (Resemble AI) | MIT | 23+ incl. ja | ~0.5B, GPU preferred | Good quality and wide coverage, but Resemble **retired it in Aug 2026** (archived, no updates). | ⚠️ Optional pipeline fallback only |
| Ming-3.0-tts (Ant Group) | MIT | zh, en, de, es, fr, ko, **ja** | GPU | Newer, 44.1 kHz. | 🔍 Evaluate in bake-off |
| CosyVoice 3 (Alibaba) | Apache-2.0 (to verify on repo) | zh, en, **ja**, ko, de, es, fr, it, ru | 0.5B, GPU | Strong for CJK. | 🔍 Evaluate in bake-off |
| Piper | check current license | many (40+) | tiny, CPU | Robotic compared to the above; weak/no Japanese. Useful only for languages nothing else covers. | ⚠️ Gap-filler |
| XTTS-v2 (Coqui) | Coqui Public Model License (non-commercial) | 17 | GPU | — | ❌ License |
| Fish Speech / OpenAudio | CC BY-NC-SA | many | GPU | — | ❌ License |

## Design: three layers

```
listening set ─► has pre-rendered audio (ready-made pack)? ──yes──► play Opus files (Qwen3-TTS voices)
                    │ no (live-generated)
                    ▼
                 local voice model for this language installed/available? ──yes──► sherpa-onnx + Kokoro / MeloTTS (offline, CPU)
                    │ no
                    ▼
                 operating-system voices (fallback, with a note)
```

1. **Pipeline (best quality).** `tools/content-gen` voices every ready-made listening set with Qwen3-TTS on a GPU machine. Each speaker role gets a fixed voice per pack (e.g. 女 = voice A, 男 = voice B). Audio ships as Opus files (~16–24 kbps speech, so a 30-second dialogue is ~60–90 KB), downloaded with the language pack.
2. **On-device (live questions).** The Tauri app bundles **sherpa-onnx** (native library, called from Rust). On first listening session in a language, it downloads that language's Kokoro or MeloTTS voice (~80–330 MB) with progress and checksum. Dialogue lines are synthesised with different preset voices per speaker, cached as audio for replays.
3. **OS fallback.** For languages with no local model (e.g. Vietnamese, Arabic, Indonesian for now) the app uses system voices and says so.

## Language coverage today

| Language | Pipeline (packs) | On-device (live) |
|---|---|---|
| Japanese | Qwen3-TTS | Kokoro (MeloTTS backup) |
| English | Qwen3-TTS | Kokoro |
| Chinese | Qwen3-TTS | Kokoro / MeloTTS |
| Korean | Qwen3-TTS | MeloTTS |
| Spanish, French, Italian, Portuguese | Qwen3-TTS | Kokoro (MeloTTS for es/fr) |
| German, Russian | Qwen3-TTS | OS voices (or Piper) |
| Hindi | OS / evaluate others | Kokoro |
| Others | evaluate per language | OS voices |

## Next step: listening bake-off (Phase 0)
Before committing, voice the same **10 JLPT N5–N4 listening dialogues** with Qwen3-TTS (0.6B and 1.7B), Kokoro, MeloTTS, CosyVoice 3 and Ming-3.0-tts, then:
- check Japanese readings and pitch accent (a native speaker review of the clips), naturalness and speaker distinctness;
- measure CPU speed for the on-device candidates on a typical laptop (target: faster than real time);
- record the chosen voices in `exams/jlpt.json`.

## Sources
- Qwen3-TTS: [GitHub](https://github.com/QwenLM/Qwen3-TTS), [model card](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice)
- Kokoro-82M: [model card](https://huggingface.co/hexgrad/Kokoro-82M), [kokoro-js](https://npmjs.com/package/kokoro-js)
- MeloTTS: [Japanese model card](https://huggingface.co/myshell-ai/MeloTTS-Japanese)
- sherpa-onnx: [TTS models](https://k2-fsa.github.io/sherpa/onnx/tts/pretrained_models/kokoro.html)
- Chatterbox: [model card](https://huggingface.co/ResembleAI/chatterbox), [Resemble announcement](https://www.resemble.ai/resources/chatterbox-multilingual-v3-tts-with-embedded-watermarking-for-25-languages)
- Overviews: [AssemblyAI 2026](https://www.assemblyai.com/blog/free-open-source-text-to-speech), [presenc.ai 2026](https://presenc.ai/research/best-open-weight-text-to-speech-models-2026)
