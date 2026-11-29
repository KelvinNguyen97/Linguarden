# Phase 0: Foundation & spikes

> Status as of 2026-11-29. Spec: [SPEC.md](SPEC.md) §11.

## Done in the repo

| Item | Where | Status |
|---|---|---|
| Monorepo (pnpm workspaces, shared TS config) | `package.json`, `pnpm-workspace.yaml` | ✅ |
| Core logic: FSRS scheduler wrapper, garden stages, exam-style quiz assembler | `packages/core` | ✅ unit-tested |
| JLPT exam profile (types × levels, relative weights) | `packages/exams` | ✅ tested: 1,000 random quizzes across N5–N1 add up to exactly 10 questions |
| Tauri 2 desktop shell (React + TypeScript), sidebar, i18n (English locale file) | `apps/desktop` | ✅ |
| SQLite database with migrations (full schema from the spec) | `apps/desktop/src-tauri/migrations` | ✅ runs at startup |
| AI provider detection (Codex CLI, Claude Code, Ollama, LM Studio) | `apps/desktop/src-tauri/src/providers.rs` | ✅ read-only detection |
| Quiz plan preview screen (shows the random JLPT type mix) | `apps/desktop/src/screens/Quiz.tsx` | ✅ |
| CI: TypeScript tests + Rust tests on Linux, macOS, Windows | `.github/workflows/ci.yml` | ✅ |
| Release builds: macOS universal `.dmg` + Windows installers as a draft GitHub Release on tag `v*` | `.github/workflows/release.yml` | ✅ (first run happens on your first tag) |
| App icon | `design/icon.svg` → `apps/desktop/src-tauri/icons` | ✅ |

## Run it locally

Requirements: Node 22, pnpm 10, Rust (stable). Windows also needs the WebView2 runtime (preinstalled on Windows 11) and the "Desktop development with C++" build tools; macOS needs Xcode command-line tools.

```bash
pnpm install
```
```bash
pnpm dev
```
`pnpm dev` opens the desktop app with hot reload. `pnpm test` runs all tests. `pnpm build` makes an installer for your current OS.

To publish a preview build for both platforms, push a tag:
```bash
git tag v0.0.1
```
```bash
git push origin v0.0.1
```
GitHub Actions then builds the macOS and Windows installers and attaches them to a **draft** release for you to review and publish.

## Spikes that need you

### 1. Firebase built-in AI (decides how built-in Gemini is delivered)
The code is ready (`apps/desktop/src/lib/builtinAi.ts`); it needs a Firebase project, which only the project owner can create.

1. Go to the Firebase console, **create a project** (e.g. `linguarden`). Google Analytics: off.
2. **Add a Web app** to the project. Copy `apiKey`, `projectId`, `appId`.
3. Open **AI Logic** in the console → **Get started** → choose the **Gemini Developer API** (free tier, Spark plan).
4. *(App Check, recommended)* In **App Check**, register the web app with **reCAPTCHA Enterprise** and copy the site key. Add `tauri.localhost` and `localhost` to the key's allowed domains.
5. In Google Cloud console → **APIs & Services → Quotas**, set low caps for the Gemini / Firebase AI Logic API (e.g. requests per day). Add a **budget alert** if you ever enable billing.
6. Copy `apps/desktop/.env.example` to `apps/desktop/.env.local` and fill in the values. Never commit this file.
7. Run `pnpm dev`, open **Settings**, click **Test built-in AI (Phase 0 spike)**. Try it on **Windows and macOS**.

Record for each OS: works / error message, response time, and whether App Check succeeds. If App Check fails in the webview, the fallback is calling Firebase from the Rust side with a custom App Check provider (spec §8).

### 2. Listening voices bake-off
Kit in `spikes/tts-bakeoff/`: 10 original N5–N4 dialogues, a Kokoro script, a scoring sheet. Qwen3-TTS needs a computer with a GPU (or a rented cloud GPU for an hour). A native Japanese speaker should score readings and pitch accent.

### 3. Codex CLI and Claude Code: terms and commands
Before building provider support (Phase 2), check and record here:

| Check | Codex CLI | Claude Code |
|---|---|---|
| Terms allow another app to run the CLI non-interactively for a signed-in user | ☐ | ☐ |
| Official install command (macOS, Windows) | ☐ | ☐ |
| Non-interactive command + JSON output flag | ☐ | ☐ |
| How to check sign-in state without a model call | ☐ (`codex login status` is used by detection; confirm) | ☐ (detection currently reports "installed" only) |
| How to run with tools/file edits disabled | ☐ | ☐ |
| Error text/exit code for "usage limit reached" | ☐ | ☐ |

### 4. Name check
Official trademark searches for **Linguarden** (USPTO, EUIPO, WIPO; classes 9 and 41), domain registration, and renaming the GitHub repo to `linguarden`.

## Next: Phase 1 (content pipeline)
`tools/content-gen`: question-type prompt cards for JLPT N5–N4, generation + verification (schema, level lists, dictionary, blind solve), JMdict/KANJIDIC2 import, pack format, publishing to GitHub Releases.
