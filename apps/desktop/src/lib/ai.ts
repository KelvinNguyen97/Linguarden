/** AI router: one active provider (Settings → AI), all exposed as the shared LLM interface. */
import { invoke } from "@tauri-apps/api/core";
import type { LLM } from "@linguarden/content";
import { builtinAiConfigured, builtinComplete } from "./builtinAi";
import { CloudAiError, cloudAiConfigured, cloudComplete } from "./cloudAi";
import { detectProviders } from "./native";
import { inTauri, isMobile } from "./platform";
import { store, today } from "./store";

/**
 * builtin: Gemini through Firebase AI Logic. cloud: many models through the project's OpenRouter
 * proxy (the phone app's default). codex / claude / ollama / lmstudio: programs on this computer
 * (desktop only). gemini_key / openrouter_key: the learner's own key.
 */
export type ProviderKind = "builtin" | "cloud" | "codex" | "claude" | "ollama" | "lmstudio" | "gemini_key" | "openrouter_key";

export interface AiSettings {
  provider: ProviderKind;
  model?: string;
  baseUrl?: string;
  /** Own Gemini key. Kept in the local database for now (OS keychain planned). */
  geminiKey?: string;
  /** Own OpenRouter key, same storage as the Gemini key. */
  openrouterKey?: string;
}

export const DAILY_ALLOWANCE = 30;
/** Providers that run programs or servers on this computer; phones can't use them. */
export const LOCAL_PROVIDERS: ProviderKind[] = ["codex", "claude", "ollama", "lmstudio"];
export const DEFAULT_OPENROUTER_MODEL = "openrouter/auto";

/** Built-in AI for this build: the OpenRouter proxy on phones (or when it's the only one set up), Gemini otherwise. */
export function defaultAi(): AiSettings {
  if (cloudAiConfigured && (isMobile || !builtinAiConfigured)) return { provider: "cloud" };
  return { provider: "builtin" };
}
export const DEFAULT_AI: AiSettings = defaultAi();

/** Whether a provider can be offered on this device. */
export function providerAvailable(k: ProviderKind): boolean {
  if (k === "builtin") return builtinAiConfigured && !isMobile;
  if (k === "cloud") return cloudAiConfigured;
  if (LOCAL_PROVIDERS.includes(k)) return !isMobile;
  return true;
}

export type AiErrorCode = "not_configured" | "not_installed" | "not_running" | "auth" | "limit" | "allowance" | "busy" | "unavailable" | "offline" | "failed";
export class AiError extends Error {
  constructor(public code: AiErrorCode, detail: string) {
    super(detail);
  }
}

export async function getAiSettings(): Promise<AiSettings> {
  const s = await store.getSetting<AiSettings>("ai");
  // e.g. a desktop backup restored on a phone: fall back to this device's built-in AI
  return s && providerAvailable(s.provider) ? s : DEFAULT_AI;
}
export async function setAiSettings(s: AiSettings): Promise<void> {
  await store.setSetting("ai", s);
}

/** Whether a provider choice can actually be used (built-in AI needs a configured build, a key provider needs a key). */
export function aiReady(s: AiSettings): boolean {
  if (!providerAvailable(s.provider)) return false;
  if (s.provider === "builtin") return builtinAiConfigured;
  if (s.provider === "cloud") return cloudAiConfigured;
  if (s.provider === "gemini_key") return !!s.geminiKey;
  if (s.provider === "openrouter_key") return !!s.openrouterKey;
  if (s.provider === "ollama" || s.provider === "lmstudio") return !!s.model;
  return true;
}

/**
 * First launch in a build without built-in AI: pick the first provider that is ready on this
 * computer (signed-in Codex or Claude Code, then a running Ollama or LM Studio with a model).
 * Does nothing once the learner has chosen a provider.
 */
export async function autoPickProvider(): Promise<AiSettings | null> {
  if (builtinAiConfigured || cloudAiConfigured || !inTauri || isMobile || (await store.getSetting<AiSettings>("ai"))) return null;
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

/** The learner's own OpenRouter key, straight from the app (OpenRouter allows browser requests). */
export async function openrouterKeyComplete(key: string, model: string, system: string, prompt: string, json: boolean, fetchFn: typeof fetch = fetch): Promise<string> {
  let res: Response;
  try {
    res = await fetchFn("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}`, "x-title": "Linguarden" },
      body: JSON.stringify({
        model,
        messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: prompt }],
        ...(json ? { response_format: { type: "json_object" } } : {}),
      }),
    });
  } catch (e) {
    throw new AiError("offline", String(e));
  }
  if (res.status === 429 || res.status === 402) throw new AiError("limit", await res.text());
  if (res.status === 401 || res.status === 403) throw new AiError("auth", await res.text());
  if (!res.ok) throw new AiError("failed", `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[]; error?: { message?: string; code?: number } };
  if (body.error) throw new AiError(body.error.code === 429 || body.error.code === 402 ? "limit" : "failed", body.error.message ?? "error");
  const text = body.choices?.[0]?.message?.content;
  if (!text) throw new AiError("failed", "empty reply");
  return text;
}

/** The proxy's reasons → the app's error codes (messages in locales → aiError). */
export function cloudErrorCode(e: CloudAiError): AiErrorCode {
  switch (e.reason) {
    case "offline":
      return "offline";
    case "daily_limit":
      return "allowance";
    case "global_limit":
    case "upstream_limit":
    case "no_credits":
      return "busy";
    case "app_check":
    case "sign_in":
    case "bad_key":
    case "not_configured":
      return "unavailable";
    default:
      return "failed";
  }
}

/** Whether the built-in allowance applies (the included Gemini and the OpenRouter proxy). */
export function usesAllowance(s: AiSettings): boolean {
  return s.provider === "builtin" || s.provider === "cloud";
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
  if (s.provider === "cloud") {
    if (!cloudAiConfigured) throw new AiError("not_configured", "Built-in AI is not set up in this build.");
    return {
      id: `cloud:${s.model ?? "default"}`,
      complete: (r) => cloudComplete(r.system, r.prompt, r.json, s.model).catch((e) => Promise.reject(e instanceof CloudAiError ? new AiError(cloudErrorCode(e), e.message) : new AiError("failed", String(e)))),
    };
  }
  if (s.provider === "openrouter_key") {
    if (!s.openrouterKey) throw new AiError("not_configured", "No OpenRouter key saved.");
    const model = s.model || DEFAULT_OPENROUTER_MODEL;
    return { id: `openrouter:${model}`, complete: (r) => openrouterKeyComplete(s.openrouterKey!, model, r.system, r.prompt, r.json) };
  }
  if (s.provider === "gemini_key") {
    if (!s.geminiKey) throw new AiError("not_configured", "No Gemini key saved.");
    const model = s.model || "gemini-3.8-flash";
    return { id: `gemini:${model}`, complete: (r) => geminiKeyComplete(s.geminiKey!, model, r.system, r.prompt, r.json) };
  }
  if (!inTauri || isMobile) throw new AiError("not_configured", "This provider needs the desktop app.");
  return {
    id: `${s.provider}:${s.model ?? "default"}`,
    complete: (r) =>
      invoke<string>("ai_complete", { request: { provider: s.provider, model: s.model ?? null, baseUrl: s.baseUrl ?? null, system: r.system, prompt: r.prompt, json: r.json } }).catch((e) => Promise.reject(parseNativeError(e))),
  };
}
