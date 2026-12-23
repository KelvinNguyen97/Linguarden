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
 * The Firebase app and App Check are set up in firebase.ts.
 */
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";
import { firebase, firebaseConfigured } from "./firebase";

const env = import.meta.env;
const DEFAULT_MODEL = "gemini-3.8-flash"; // same default as tools/content-gen; override with VITE_GEMINI_MODEL

export const builtinAiConfigured = firebaseConfigured;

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
