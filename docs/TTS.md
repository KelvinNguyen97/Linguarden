# Text-to-speech for listening practice

> Part of the [Linguarden spec](SPEC.md). Status: **Decided** (D24) · 2026-11-29. Final voice choices per language are confirmed by the Phase 0 bake-off; re-check licenses on each model card before shipping.

## What the app ships today (0.3.0)

Voices are made **on the user's computer** with [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), linked into the Rust side of the Tauri app (the `sherpa-onnx` crate, static build). Voice packs download from sherpa-onnx's GitHub releases on demand (Settings → Offline voices), are checked against a SHA-256 written into the app, and are stored in the app's data folder under `voices/`. After that, no internet is needed.

| Pack | Model | Languages | Download | Licence |
|---|---|---|---|---|
| Natural voices for 31 languages | Supertonic 3 (int8), 10 voices (5 female, 5 male), 44.1 kHz | ja, ko, en, es, fr, de, it, pt, ru, vi, id, ar, hi, tr, nl, pl, sv, uk and 13 more European languages | 129 MB | model OpenRAIL-M (Supertone), code MIT |
| Natural Chinese voices | Kokoro 82M v1.1 multi-lang (int8), 100 Chinese voices, 24 kHz | zh (and en) | 147 MB | Apache-2.0 (hexgrad) |

- **How a dialogue is voiced.** Speakers marked 女/F get female voices and 男/M male voices; other speakers alternate. Each speaker keeps one voice for the whole set. The next line is generated while the current one plays, and recent lines are cached for replays. On a 2-core machine Supertonic runs about 3× faster than real time.
- **Playback** goes through Web Audio (the WAV is decoded in the page), so it does not depend on the platform's media framework. This matters on Linux, where WebKitGTK has no speech synthesis and its `<audio>` element needs GStreamer plugins.
- **Fallback.** Without a pack, the app uses the system's voices (Web Speech). Settings has "Use the system's voices instead" for people who prefer them. Thai has no offline voice yet.
- **Japanese character voices (VOICEVOX)** sit next to these, see [below](#japanese-character-voices-voicevox).
- The earlier plan below (Qwen3-TTS pre-rendered packs, MeloTTS) is still the route for ready-made content; Supertonic replaced Kokoro/MeloTTS for live questions because one 129 MB pack covers 31 languages, including Korean, German and Russian, with natural quality.

## Japanese character voices (VOICEVOX)

Added in December 2026 for learners who want livelier, anime-style Japanese voices. Settings → Offline voices → *Japanese character voices* lists the characters; each can be downloaded, tried, given a speaking style and switched on or off. When at least one is switched on, Japanese speech (listening, tutor, dictionary) uses them: women's lines get female characters, men's lines male ones, and characters marked "any role" fill in. Without any, Japanese uses Supertonic as before.

**Engine.** [VOICEVOX CORE](https://github.com/VOICEVOX/voicevox_core) 0.17.1 (MIT) through its C API, with the [VOICEVOX ONNX Runtime](https://github.com/VOICEVOX/onnxruntime-builder) 1.23.2 and the Open JTalk dictionary 1.11 (modified BSD), loaded at run time with `libloading` (`src-tauri/src/voicevox.rs`). Every file is pinned by URL and sha256.

| | Desktop (Windows x64, macOS, Linux x64/arm64) | Android |
|---|---|---|
| Engine libraries | Downloaded with the first character (about 7–10 MB) | In the APK (`scripts/android-voicevox.mjs`, with the NDK's `libc++_shared.so`), because Android apps may not download native code |
| Dictionary | Downloaded with the first character (24 MB, 103 MB unpacked) | Same |
| Voice models | One `.vvm` file per download, 58–75 MB, holding one to five characters | Same |

At most four model files stay in memory on desktop (two on phones); older ones are unloaded. macOS needs `com.apple.security.cs.disable-library-validation` (Entitlements.plist) to load the downloaded libraries.

**Terms.** The VOICEVOX voice-model terms and the VOICEVOX ONNX Runtime terms both allow commercial and non-commercial use and "アプリケーションに組み込んで再配布すること" (putting them in an app and redistributing them), forbid reverse engineering, and ask for a credit that shows VOICEVOX was used. Each character also has its own terms; generated speech follows them. The app shows the credit line of every downloaded character under the list. The characters offered were checked against their own terms pages on 2026-12-23:

| Character | Model | Credit | Notes |
|---|---|---|---|
| ずんだもん, 四国めたん | 0 | VOICEVOX:ずんだもん, VOICEVOX:四国めたん | [zunko.jp terms](https://zunko.jp/con_ongen_kiyaku.html): commercial OK with credit (in an app, on its introduction screen or where users can find it); no political/religious use, information products, misleading content, adult businesses |
| 春日部つむぎ | 0 | VOICEVOX:春日部つむぎ | Commercial OK with credit |
| 冥鳴ひまり | 1 | VOICEVOX:冥鳴ひまり | Commercial OK with credit |
| 九州そら | 2 | VOICEVOX:九州そら | zunko.jp terms |
| 波音リツ, 中国うさぎ | 3 | VOICEVOX:波音リツ, VOICEVOX:中国うさぎ | リツ: commercial OK, the software's credit applies; うさぎ: zunko.jp terms |
| ちび式じい | 10 | VOICEVOX:ちび式じい | Commercial OK with credit |
| 櫻歌ミコ, ナースロボ＿タイプＴ | 11 | VOICEVOX:櫻歌ミコ, VOICEVOX:ナースロボ＿タイプＴ | Commercial OK with credit; no AI training on the output |
| 春歌ナナ, 猫使アル, 猫使ビィ | 13 | VOICEVOX:春歌ナナ, VOICEVOX:猫使アル, VOICEVOX:猫使ビィ | 猫使: companies ask first for commercial use |
| あいえるたん, 満別花丸 | 14 | VOICEVOX:あいえるたん, VOICEVOX:満別花丸 | あいえるたん's terms list apps as allowed |
| 小夜/SAYO | 15 | VOICEVOX:小夜/SAYO | Commercial OK with credit |
| 中部つるぎ | 18 | VOICEVOX:中部つるぎ | zunko.jp terms |
| 離途 | 19 | VOICEVOX 離途 | Voice: commercial OK for individuals and companies |
| 東北ずん子, 東北きりたん, 東北イタコ | 21 | VOICEVOX:東北ずん子 etc. | zunko.jp terms |
| あんこもん | 22 | VOICEVOX:あんこもん | zunko.jp terms |
| 夜語トバリ, 暁記ミタマ | 24 | VOICEVOX:夜語トバリ, VOICEVOX:暁記ミタマ | **Free app only**: non-commercial is free; commercial use needs a request to the rights holder |
| 里石ユカ | 24 | VOICEVOX:里石ユカ（つぼみ） | **Free app only** in practice: companies, and individuals earning well above costs, ask first |
| ブイブイ・コバコ | 25 | VOICEVOX:ブイブイ・コバコ | **Free app only**: individuals may sell works only at cost; companies ask first |
| VOICEVOX Nemo (6 women, 3 men) | n0 | VOICEVOX Nemo | Commercial OK with credit; no machine learning |

The four **free app only** characters are marked `free_app_only` in `voicevox.rs`. If Linguarden is ever sold or charges for use, ask those rights holders first or drop them.

**Not offered**, and why:
- Ask before commercial or company use: 青山龍星, もち子さん, 後鬼, No.7, Voidoll, ぞん子, ユーレイちゃん.
- Own terms page couldn't be read on 2026-12-23 (site under maintenance, page gone or incomplete): 玄野武宏, 白上虎太郎, 雀松朱司, 麒ヶ島宗麟, 黒沢冴白 (VirVox Project), 剣崎雌雄, 栗田まろん, WhiteCUL, 琴詠ニア, †聖騎士 紅桜†. Add them to `CHARACTERS` once their terms are checked.
- 雨晴はう is in model 0 but has no entry in the VOICEVOX voice-model terms.

**Updating.** New characters come with new `voicevox_vvm` releases. Add the file to `VVM_FILES` (size and sha256), the character and its style ids to `CHARACTERS` after reading its terms, and run `cargo test voicevox` (with `VOICEVOX_TEST_ARCHIVES` set, it also unpacks the real downloads and speaks).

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
