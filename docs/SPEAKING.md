# Speaking practice and speech recognition

> Part of the [Linguarden spec](SPEC.md). Shipped in 0.4.0.

The **Speaking** screen (Practice → Speaking) lets the learner say sentences out loud and shows how close they got. The tutor chat has the same microphone button, to speak a message instead of typing it. Everything runs on the user's computer: recordings stay in memory, are never written to disk and are never sent anywhere.

## How it works

1. **Recording** (`src-tauri/src/rec.rs`, [cpal](https://github.com/RustAudio/cpal)): the default microphone through CoreAudio (macOS), WASAPI (Windows) or ALSA (Linux). Mono, up to 30 seconds, with a level meter. The silence before and after the speech is trimmed; a recording with no speech is rejected with a hint to check the microphone.
2. **Recognition** (`src-tauri/src/asr.rs`, [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)): the recording is transcribed in the target language.
3. **Scoring** (`src/lib/speaking.ts`, unit-tested): the expected sentence and what was heard are lined up by edit distance. Units are words for languages written with spaces, and characters for Japanese, Chinese, Korean and Thai (with combining marks kept on their letter, so a missing Thai tone mark counts). Each word is marked right, partly right or missed; extra words lower the score. Score = matched units ÷ the longer side.
   - **Japanese is compared by reading**, so a different but valid spelling isn't marked wrong (気に入って vs 気にいって). Readings come from furigana in the sentence and, when the Japanese dictionary pack is installed, from JMdict, including inflected forms (食べなかった → たべなかった).

## Recognition packs

Downloaded on demand from sherpa-onnx's GitHub releases (Settings → Speech recognition, or from the Speaking screen), checked against a SHA-256 pinned in the app, stored in the app's data folder under `asr/`.

| Pack | Model | Languages | Download | Licence |
|---|---|---|---|---|
| Fast recognition | SenseVoice Small (int8) | Japanese, Chinese, Korean, English (and Cantonese) | 163 MB | FunASR model licence (FunAudioLLM) |
| Recognition for 30 languages | Qwen3-ASR 0.6B (int8) | zh, en, yue, ar, de, fr, es, pt, id, it, ko, ru, th, vi, ja, tr, hi, ms, nl, sv, da, fi, pl, cs, fil, fa, el, hu, mk, ro | 879 MB | Apache-2.0 (Qwen) |

- **Why two.** SenseVoice is small, about 5× faster, and writes down what was said rather than what was probably meant, which is what pronunciation feedback needs. In testing it also heard Japanese more reliably (Qwen3-ASR heard 毎朝 as 早めに in a clip SenseVoice got right). Qwen3-ASR covers every other language the app teaches, including Thai.
- **Which is used.** SenseVoice for its four languages when installed, otherwise Qwen3-ASR. Only one model stays loaded at a time (Qwen3-ASR needs about 1 GB of memory).
- **Language.** The recognizer is told the language (SenseVoice by its config, Qwen3-ASR per stream), so accented speech isn't taken for another language. Qwen3-ASR also gets a token budget that fits the recording's length, since it can repeat itself on speech it doesn't understand.
- **Speed** on a 2-core machine: about 0.2 s (SenseVoice) and 1 s (Qwen3-ASR) for a short sentence, plus a few seconds to load the model the first time.

## Sentences

- **New sentences** (AI): eight everyday sentences at the learner's level on a chosen topic, with translations and optional pronunciation tips (`speakingPrompt` / `checkSpeaking` in `packages/content`; rejected if not in the target language or too long for one breath).
- **From your questions**: dialogue lines and passage sentences from the question bank, without blanks.
- **Your own text**: anything pasted, split into sentences.

Two modes: **Read aloud** (sentence shown) and **Shadowing** (the sentence is played first and the text appears only after the attempt; needs a voice, see [TTS.md](TTS.md)). After each attempt: the score, the marked sentence, what was heard, playback of the learner's recording, try again or next. At the end, a summary with the best score per sentence and "practise the ones under 85".

## Platforms

- **macOS**: the app declares `NSMicrophoneUsageDescription` (Info.plist) and the `com.apple.security.device.audio-input` entitlement (the build uses the hardened runtime), so macOS asks for microphone access the first time.
- **Windows**: Settings → Privacy → Microphone must allow desktop apps.
- **Linux**: ALSA's default capture device (PulseAudio and PipeWire provide one). Building needs `libasound2-dev`.

## Testing

- `cargo test` covers trimming, channel mixing and pack choice; `hears_what_the_voices_say` (ignored by default) speaks sentences with the offline voices and checks that the recognizers hear them exactly: `LINGUARDEN_VOICES=… LINGUARDEN_ASR=… cargo test -- --ignored`.
- On a machine without a microphone, `LINGUARDEN_FAKE_MIC=/path/to/file.wav` makes the recorder "hear" that file.
