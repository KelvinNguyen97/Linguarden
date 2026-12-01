/** AI router: one active provider (Settings → AI), all exposed as the shared LLM interface. */
import { invoke } from "@tauri-apps/api/core";
import type { LLM } from "@linguarden/content";
import { builtinAiConfigured, builtinComplete } from "./builtinAi";
import { detectProviders } from "./native";
import { inTauri } from "./platform";
import { store, today } from "./store";

export type ProviderKind = "builtin" | "codex" | "claude" | "ollama" | "lmstudio" | "gemini_key";

export interface AiSettings {
  provider: ProviderKind;
  model?: string;
  baseUrl?: string;
  /** Own Gemini key. Kept in the local database for now (OS keychain planned). */
  geminiKey?: string;
}

export const DAILY_ALLOWANCE = 30;
export const DEFAULT_AI: AiSettings = { provider: "builtin" };

export type AiErrorCode = "not_configured" | "not_installed" | "not_running" | "auth" | "limit" | "allowance" | "offline" | "failed";
export class AiError extends Error {
  constructor(public code: AiErrorCode, detail: string) {
    super(detail);
  }
}

export async function getAiSettings(): Promise<AiSettings> {
  return (await store.getSetting<AiSettings>("ai")) ?? DEFAULT_AI;
}
export async function setAiSettings(s: AiSettings): Promise<void> {
  await store.setSetting("ai", s);
}

/** Whether a provider choice can actually be used (built-in AI needs a configured build, a key provider needs a key). */
export function aiReady(s: AiSettings): boolean {
  if (s.provider === "builtin") return builtinAiConfigured;
  if (s.provider === "gemini_key") return !!s.geminiKey;
  if (s.provider === "ollama" || s.provider === "lmstudio") return !!s.model;
  return true;
}

/**
 * First launch in a build without built-in AI: pick the first provider that is ready on this
 * computer (signed-in Codex or Claude Code, then a running Ollama or LM Studio with a model).
 * Does nothing once the learner has chosen a provider.
 */
export async function autoPickProvider(): Promise<AiSettings | null> {
  if (builtinAiConfigured || !inTauri || (await store.getSetting<AiSettings>("ai"))) return null;
  const d = await detectProviders();
  let pick: AiSettings | null = null;
  if (d.codex.installed && d.codex.signedIn !== false) pick = { provider: "codex" };
  else if (d.claude.installed && d.claude.signedIn !== false) pick = { provider: "claude" };
  else if (d.ollama.running && d.ollama.models[0]) pick = { provider: "ollama", model: d.ollama.models[0] };
  else if (d.lmstudio.running && d.lmstudio.models[0]) pick = { provider: "lmstudio", model: d.lmstudio.models[0] };
  if (pick) await setAiSettings(pick);
  return pick;
}

function parseNativeError(e: unknown): AiError {
  const s = String(e);
  const i = s.indexOf(":");
  const code = s.slice(0, i) as AiErrorCode;
  return new AiError(["not_installed", "not_running", "auth", "limit", "failed"].includes(code) ? code : "failed", s.slice(i + 1));
}

async function geminiKeyComplete(key: string, model: string, system: string, prompt: string, json: boolean): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: json ? { responseMimeType: "application/json" } : {},
      }),
    });
  } catch (e) {
    throw new AiError("offline", String(e));
  }
  if (res.status === 429) throw new AiError("limit", await res.text());
  if (res.status === 400 || res.status === 401 || res.status === 403) throw new AiError("auth", await res.text());
  if (!res.ok) throw new AiError("failed", `HTTP ${res.status}`);
  const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
  if (!text) throw new AiError("failed", "empty reply");
  return text;
}

/** Whether the built-in allowance applies (only for the included Gemini). */
export function usesAllowance(s: AiSettings): boolean {
  return s.provider === "builtin";
}

export async function allowanceLeft(): Promise<number> {
  return Math.max(0, DAILY_ALLOWANCE - (await store.usage(today())));
}

/** The active provider as an LLM. Throws AiError when it can't be used right now. */
export async function activeLlm(): Promise<LLM> {
  const s = await getAiSettings();
  if (s.provider === "builtin") {
    if (!builtinAiConfigured) throw new AiError("not_configured", "Built-in AI is not set up in this build.");
    return { id: "builtin:gemini", complete: (r) => builtinComplete(r.system, r.prompt, r.json).catch((e) => Promise.reject(new AiError(navigator.onLine ? "failed" : "offline", String(e)))) };
  }
  if (s.provider === "gemini_key") {
    if (!s.geminiKey) throw new AiError("not_configured", "No Gemini key saved.");
    const model = s.model || "gemini-3.8-flash";
    return { id: `gemini:${model}`, complete: (r) => geminiKeyComplete(s.geminiKey!, model, r.system, r.prompt, r.json) };
  }
  if (!inTauri) throw new AiError("not_configured", "This provider needs the desktop app.");
  return {
    id: `${s.provider}:${s.model ?? "default"}`,
    complete: (r) =>
      invoke<string>("ai_complete", { request: { provider: s.provider, model: s.model ?? null, baseUrl: s.baseUrl ?? null, system: r.system, prompt: r.prompt, json: r.json } }).catch((e) => Promise.reject(parseNativeError(e))),
  };
}
