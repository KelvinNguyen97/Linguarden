# Mobile (Android first, iOS later)

> Status as of 2026-12-23: first Android build. The code is written and unit-tested; it has not
> run on a real phone yet (see [Tested so far](#tested-so-far)).

The phone app is the same Tauri 2 app as the desktop one (`apps/desktop`): the same React screens,
the same SQLite database and the same Rust commands where a phone can run them. Tauri builds it
for Android from `src-tauri`, with `tauri.android.conf.json` on top of `tauri.conf.json`.

## What changes on a phone

| Feature | Desktop | Phone |
|---|---|---|
| Layout | Sidebar | The sidebar becomes a drawer; a top bar opens it and shows the language and due reviews. Bigger touch targets, 16px text in fields (no zoom on focus), safe-area padding. Same CSS file, `@media (max-width: 640px)`, so a narrow browser window shows it too. |
| AI | Built-in Gemini, ChatGPT plan (Codex CLI), Claude plan (Claude Code), Ollama, LM Studio, own Gemini key | **Built-in AI through OpenRouter** (default, no setup), own OpenRouter key, own Gemini key. The CLI and local-model providers run programs on the computer, so `ai.rs` and `providers.rs` aren't built for phones. |
| Offline voices (Listening, tutor, dictionary) | sherpa-onnx | Same. sherpa-onnx ships Android libraries and copies them into the APK. The 128–147 MB voice packs download on demand, as on desktop. |
| Japanese character voices (VOICEVOX) | Engine libraries download with the first character | The engine libraries are in the APK (`scripts/android-voicevox.mjs`, run by the Android workflow after `tauri android init`); the dictionary and each character's voice model download on demand. See [TTS.md](TTS.md#japanese-character-voices-voicevox). |
| Speaking practice | cpal records on the Rust side | The webview records (`getUserMedia`, which asks for the microphone), resamples to 16 kHz and hands the samples to `rec_submit`; trimming and speech recognition are the same Rust code. cpal isn't built for phones. |
| Offline dictionaries | Download on demand | Same (stored in the app's own folder). |
| Word look-up popup | Select a word with the mouse | Long-press a word; the popup appears when the selection settles. |
| Grammar check | harper | Same. |
| Backup export | Downloads folder | The phone's Download folder if the system allows it, otherwise the app's documents folder. Import works as on desktop. |
| Update check | GitHub releases | Off: phones update from the store. |

Code: `lib/platform.ts` (`isMobile`), `lib/cloudAi.ts`, `lib/firebase.ts`, `lib/webMic.ts`,
`src-tauri/src/lib.rs` (`#[cfg(desktop)]` / `#[cfg(mobile)]` command lists), `src-tauri/src/rec.rs`
(`rec_submit`), `scripts/android-manifest.mjs`, `scripts/android-voicevox.mjs`.

## Built-in AI through OpenRouter

Phones can't use a ChatGPT or Claude subscription the way the desktop app does, and the built-in
Gemini offers few models. So the phone app uses OpenRouter, with the project's key kept on a small
server the project controls:

```
app ── anonymous Firebase sign-in + App Check token ──► aiComplete (Cloud Function)
                                                          │ checks: signed in, App Check,
                                                          │ model on the allowlist, request size,
                                                          │ user's daily limit, project's daily cap
                                                          ▼
                                                   OpenRouter (key in Secret Manager)
```

- **No setup for learners.** The app signs in to Firebase anonymously in the background; nobody
  sees an account screen. Learning data still stays on the device (SPEC decision D2).
- **The key never ships in the app.** `OPENROUTER_API_KEY` is a Cloud Functions secret.
- **Limits** (deploy-time parameters, see `firebase/functions/src/index.ts`):
  - `ALLOWED_MODELS`: the OpenRouter model ids the app may offer (Settings → AI provider shows them).
  - `DEFAULT_MODEL`: used when the learner picks none (empty = the first allowed model).
  - `DAILY_LIMIT` (150): model calls per user per UTC day. A live quiz makes several calls, so this
    is higher than the 30 "AI actions" the app's meter shows.
  - `GLOBAL_DAILY_LIMIT` (5000): model calls for everyone together per day, a ceiling on cost.
  - `MAX_OUTPUT_TOKENS` (4096) and `MAX_INPUT_CHARS` (40000).
  - `REQUIRE_APP_CHECK` (true): refuse calls without a valid App Check token. Turn it off only
    while testing.
- **Counting** is in Firestore (`aiUsage/{day}` and `aiUsage/{day}/users/{uid}`), done before
  OpenRouter is called so failing requests can't get round it. The rules file refuses all client
  access; only the function writes there.
- **Errors** come back with a `reason` the app turns into a message: today's actions used up,
  "busy for everyone" (project cap, OpenRouter rate limit or credits), "not available" (App
  Check, sign-in, key), offline.
- `aiModels` returns the allowlist, the default model and the daily limit.
- Learners can also paste their **own OpenRouter key** (Settings → AI provider → Own OpenRouter
  key); the app then calls OpenRouter directly and Linguarden's limits don't apply.

The desktop app can use the proxy too: it appears as a second "Built-in AI" when
`VITE_CLOUD_AI_REGION` is set. Desktop builds without it keep built-in Gemini as before.

### App Check on Android: what's still to do before a public release

App Check's strong check on Android is Play Integrity, which is a native Android API. The app's
AI code runs in the webview, where the JavaScript SDK only offers reCAPTCHA, which isn't a
reliable check inside an Android webview. So for now:

- **Testing:** register an App Check *debug token* (Firebase console → App Check → Apps → ⋮ →
  Manage debug tokens) and build with `VITE_APPCHECK_DEBUG_TOKEN` set, or deploy with
  `REQUIRE_APP_CHECK=false` for a short test.
- **Before the Play Store:** add a small Tauri plugin (Kotlin) that gets a Play Integrity App Check
  token from the Firebase Android SDK and hands it to the webview through a `CustomProvider`.
  Until then the limits above, plus a credit limit on the OpenRouter key, are what cap the cost.

## Set it up (project owner)

Cloud Functions need Firebase's **pay-as-you-go Blaze plan**. Its free monthly allowance (2 million
calls) covers a lot, and Secret Manager's free tier covers the one key; the AI itself is billed by
OpenRouter. Set a budget alert in Google Cloud and a credit limit on the OpenRouter key.

1. **Firebase project** (console.firebase.google.com): create one or use the existing Linguarden
   project, and switch it to Blaze.
2. **Authentication** → Sign-in method → enable **Anonymous**.
3. **Firestore** → Create database (Native mode, region `asia-northeast1` to match the functions).
4. **OpenRouter** (openrouter.ai): add credits, create an API key with a credit limit, and pick the
   models to offer from openrouter.ai/models (ids look like `vendor/model`; `:free` models cost
   nothing but have tight rate limits).
5. **Deploy** from the `firebase` folder (Node 22):
   ```bash
   npm install -g firebase-tools
   firebase login
   cd firebase
   firebase use --add            # pick the project; writes .firebaserc
   (cd functions && npm ci)
   firebase functions:secrets:set OPENROUTER_API_KEY
   firebase deploy --only functions,firestore:rules
   ```
   The first deploy asks for `ALLOWED_MODELS` and the other parameters and saves the answers in
   `functions/.env.<project-id>` (no secrets in it).
6. **App config:** Project settings → Your apps → add a Web app, then set these as GitHub
   repository variables (Settings → Secrets and variables → Actions → Variables), or in
   `apps/desktop/.env.local` for a local build: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`,
   `VITE_FIREBASE_APP_ID`, `VITE_CLOUD_AI_REGION=asia-northeast1`. For testing App Check, add the
   debug token as the repository *secret* `VITE_APPCHECK_DEBUG_TOKEN`.

## Get the APK

The **Android** workflow (`.github/workflows/android.yml`) builds a debug APK on every pull request
that touches the app, and by hand from the Actions tab (Android → Run workflow). The APK is under
**Artifacts** on the run's page for 14 days. It holds arm64 (phones) and x86_64 (emulator) code.

On the phone: download the zip, open the `.apk` inside, allow installs from that app when Android
asks, and install. A debug APK is signed with a throwaway key: uninstall it before installing a
store build later.

### Build it on your own computer

Requirements: everything in the README, plus Android Studio (or the command-line SDK), JDK 17 and
the NDK, with `ANDROID_HOME` and `NDK_HOME` set (see tauri.app/start/prerequisites, Android).

```bash
rustup target add aarch64-linux-android x86_64-linux-android
pnpm install
cd apps/desktop
pnpm tauri android init                  # creates src-tauri/gen/android (not committed)
node scripts/android-manifest.mjs        # adds the microphone permission
pnpm tauri android dev                   # on a connected phone or emulator
pnpm tauri android build --debug --apk   # or a debug APK
```

## Tested so far

- Unit tests: the proxy (15 tests against a fake OpenRouter: limits, day rollover, allowlist, App
  Check and sign-in checks, error mapping, retry), the app's cloud and own-key OpenRouter clients,
  phone recording helpers (resampling, level meter), `rec_submit`'s sample parsing, the manifest
  script. All packages' tests pass.
- Not yet run: the APK on a phone, the deployed function against real OpenRouter and Firestore,
  the microphone permission prompt in the Android webview, sherpa-onnx voices on Android, the
  layout on real screens (it was written for phone widths but not looked at on one yet).

## Next

1. Play Integrity App Check bridge (above), then a signed release build for the Play Store.
2. Share sheet for backups (Android's own "save to…" dialog).
3. System voices: Android webviews have no Web Speech voices, so Listening needs a downloaded
   offline voice; a small plugin could use Android's own text-to-speech instead.
4. iOS: the same code with `tauri ios`; App Attest for App Check.
