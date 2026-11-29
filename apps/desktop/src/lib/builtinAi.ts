/**
 * Phase 0 spike: built-in AI (Gemini) through Firebase AI Logic + App Check,
 * running inside the Tauri webview. See docs/PHASE0.md → "Firebase spike".
 *
 * Configure with a `.env.local` file in apps/desktop (never committed):
 *   VITE_FIREBASE_API_KEY=...
 *   VITE_FIREBASE_PROJECT_ID=...
 *   VITE_FIREBASE_APP_ID=...
 *   VITE_RECAPTCHA_ENTERPRISE_SITE_KEY=...   (optional: App Check)
 *   VITE_GEMINI_MODEL=...                    (optional: defaults below)
 *
 * The Firebase web config is not a secret (it identifies the project), but abuse
 * protection relies on App Check plus quota caps on the Google Cloud project.
 */
import { initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";

const env = import.meta.env;
const DEFAULT_MODEL = "gemini-3.8-flash"; // same default as tools/content-gen; override with VITE_GEMINI_MODEL

export const builtinAiConfigured = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID);

let app: FirebaseApp | null = null;

function firebase(): FirebaseApp {
  if (app) return app;
  app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    authDomain: `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
  });
  if (env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
  }
  return app;
}

export interface SpikeResult {
  ok: boolean;
  ms: number;
  text?: string;
  error?: string;
}

/** Sends one tiny request and reports timing, so the spike can be judged on Windows and macOS. */
export async function testBuiltinAi(): Promise<SpikeResult> {
  const start = performance.now();
  try {
    const ai = getAI(firebase(), { backend: new GoogleAIBackend() });
    const model = getGenerativeModel(ai, { model: env.VITE_GEMINI_MODEL || DEFAULT_MODEL });
    const res = await model.generateContent("Reply with one short Japanese sentence greeting a student.");
    return { ok: true, ms: Math.round(performance.now() - start), text: res.response.text() };
  } catch (e) {
    return { ok: false, ms: Math.round(performance.now() - start), error: e instanceof Error ? e.message : String(e) };
  }
}

/** One completion through built-in Gemini (used by the AI router). */
export async function builtinComplete(system: string, prompt: string, json: boolean): Promise<string> {
  const ai = getAI(firebase(), { backend: new GoogleAIBackend() });
  const model = getGenerativeModel(ai, {
    model: env.VITE_GEMINI_MODEL || DEFAULT_MODEL,
    systemInstruction: system,
    generationConfig: json ? { responseMimeType: "application/json" } : {},
  });
  const res = await model.generateContent(prompt);
  return res.response.text();
}
