/**
 * The AI proxy's logic, kept free of Firebase so it can be tested with fakes.
 *
 * The app sends { system, prompt, json, model? }. The proxy checks the model against the
 * allowlist, counts the request against the caller's daily limit and a project-wide daily cap,
 * calls OpenRouter with the project's key (which never leaves the server) and returns the text.
 */

export interface ProxyConfig {
  /** OpenRouter model ids the app may ask for, e.g. "google/gemini-2.5-flash". */
  allowedModels: string[];
  /** Used when the app asks for no model; always one of allowedModels. */
  defaultModel: string;
  /** Model calls one user may make per UTC day. A live quiz makes several calls. */
  dailyLimit: number;
  /** Model calls the whole project may make per UTC day, a hard ceiling on cost. */
  globalDailyLimit: number;
  maxOutputTokens: number;
  /** System + prompt length limit, in characters. */
  maxInputChars: number;
}

export interface RawConfig {
  allowedModels: string;
  defaultModel: string;
  dailyLimit: number;
  globalDailyLimit: number;
  maxOutputTokens: number;
  maxInputChars: number;
}

export type ProxyErrorCode = "invalid-argument" | "resource-exhausted" | "unavailable" | "internal" | "permission-denied" | "unauthenticated" | "failed-precondition";

/** `reason` tells the app which message to show (see apps/desktop/src/lib/cloudAi.ts). */
export type ProxyReason = "bad_request" | "model_not_allowed" | "too_long" | "daily_limit" | "global_limit" | "upstream_limit" | "no_credits" | "upstream_error" | "bad_key" | "app_check" | "sign_in" | "not_configured";

export class ProxyError extends Error {
  constructor(public code: ProxyErrorCode, public reason: ProxyReason, message: string) {
    super(message);
  }
}

export function parseConfig(raw: RawConfig): ProxyConfig {
  const allowedModels = raw.allowedModels.split(",").map((m) => m.trim()).filter(Boolean);
  if (!allowedModels.length) throw new ProxyError("failed-precondition", "not_configured", "ALLOWED_MODELS is empty");
  const defaultModel = raw.defaultModel.trim() || allowedModels[0]!;
  if (!allowedModels.includes(defaultModel)) throw new ProxyError("failed-precondition", "not_configured", "DEFAULT_MODEL is not in ALLOWED_MODELS");
  const positive = (n: number, name: string) => {
    if (!Number.isInteger(n) || n <= 0) throw new ProxyError("failed-precondition", "not_configured", `${name} must be a positive whole number`);
    return n;
  };
  return {
    allowedModels,
    defaultModel,
    dailyLimit: positive(raw.dailyLimit, "DAILY_LIMIT"),
    globalDailyLimit: positive(raw.globalDailyLimit, "GLOBAL_DAILY_LIMIT"),
    maxOutputTokens: positive(raw.maxOutputTokens, "MAX_OUTPUT_TOKENS"),
    maxInputChars: positive(raw.maxInputChars, "MAX_INPUT_CHARS"),
  };
}

export interface CompleteRequest {
  system: string;
  prompt: string;
  json: boolean;
  model: string;
}

export function parseRequest(data: unknown, cfg: ProxyConfig): CompleteRequest {
  if (!data || typeof data !== "object") throw new ProxyError("invalid-argument", "bad_request", "expected an object");
  const d = data as Record<string, unknown>;
  if (typeof d.prompt !== "string" || !d.prompt.trim()) throw new ProxyError("invalid-argument", "bad_request", "prompt is required");
  if (d.system !== undefined && typeof d.system !== "string") throw new ProxyError("invalid-argument", "bad_request", "system must be text");
  if (d.json !== undefined && typeof d.json !== "boolean") throw new ProxyError("invalid-argument", "bad_request", "json must be true or false");
  if (d.model !== undefined && d.model !== null && typeof d.model !== "string") throw new ProxyError("invalid-argument", "bad_request", "model must be text");
  const system = (d.system as string | undefined) ?? "";
  if (system.length + d.prompt.length > cfg.maxInputChars) throw new ProxyError("invalid-argument", "too_long", `request is longer than ${cfg.maxInputChars} characters`);
  const model = (d.model as string | null | undefined) || cfg.defaultModel;
  if (!cfg.allowedModels.includes(model)) throw new ProxyError("invalid-argument", "model_not_allowed", `model ${model} is not offered`);
  return { system, prompt: d.prompt, json: d.json === true, model };
}

export function openRouterBody(req: CompleteRequest, cfg: ProxyConfig): Record<string, unknown> {
  const messages = [...(req.system ? [{ role: "system", content: req.system }] : []), { role: "user", content: req.prompt }];
  return {
    model: req.model,
    messages,
    max_tokens: cfg.maxOutputTokens,
    stream: false,
    ...(req.json ? { response_format: { type: "json_object" } } : {}),
  };
}

export type FetchFn = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ status: number; text(): Promise<string> }>;

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

function contentText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((p) => (p && typeof p === "object" && typeof (p as { text?: unknown }).text === "string" ? (p as { text: string }).text : "")).join("");
  return "";
}

/** One OpenRouter chat completion. Retries once on a server error. */
export async function callOpenRouter(fetchFn: FetchFn, key: string, body: Record<string, unknown>, opts: { timeoutMs?: number; retryDelayMs?: number } = {}): Promise<string> {
  let last: ProxyError | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, opts.retryDelayMs ?? 800));
    let res: { status: number; text(): Promise<string> };
    try {
      res = await fetchFn(OPENROUTER_URL, {
        method: "POST",
        headers: {
          authorization: `Bearer ${key}`,
          "content-type": "application/json",
          // shown on openrouter.ai/activity and in OpenRouter's app rankings
          "http-referer": "https://github.com/KelvinNguyen97/Linguarden",
          "x-title": "Linguarden",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 100_000),
      });
    } catch (e) {
      last = new ProxyError("unavailable", "upstream_error", `could not reach OpenRouter: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }
    const text = await res.text();
    if (res.status === 401 || res.status === 403) throw new ProxyError("internal", "bad_key", `OpenRouter refused the key (HTTP ${res.status})`);
    if (res.status === 402) throw new ProxyError("unavailable", "no_credits", "the OpenRouter account is out of credits");
    if (res.status === 429) throw new ProxyError("resource-exhausted", "upstream_limit", "OpenRouter rate limit reached");
    if (res.status >= 500) {
      last = new ProxyError("unavailable", "upstream_error", `OpenRouter HTTP ${res.status}`);
      continue;
    }
    if (res.status !== 200) throw new ProxyError("internal", "upstream_error", `OpenRouter HTTP ${res.status}: ${text.slice(0, 300)}`);
    let parsed: { choices?: { message?: { content?: unknown } }[]; error?: { message?: string; code?: number } };
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new ProxyError("internal", "upstream_error", "OpenRouter sent a reply that isn't JSON");
    }
    if (parsed.error) {
      const code = parsed.error.code;
      if (code === 429) throw new ProxyError("resource-exhausted", "upstream_limit", "OpenRouter rate limit reached");
      if (code === 402) throw new ProxyError("unavailable", "no_credits", "the OpenRouter account is out of credits");
      if (typeof code === "number" && code >= 500) {
        last = new ProxyError("unavailable", "upstream_error", `OpenRouter error ${code}`);
        continue;
      }
      throw new ProxyError("internal", "upstream_error", `OpenRouter: ${String(parsed.error.message ?? code).slice(0, 300)}`);
    }
    const out = contentText(parsed.choices?.[0]?.message?.content);
    if (!out) throw new ProxyError("internal", "upstream_error", "OpenRouter sent an empty reply");
    return out;
  }
  throw last ?? new ProxyError("unavailable", "upstream_error", "OpenRouter failed");
}

/** Counts model calls. Implementations throw ProxyError("resource-exhausted", …) when a limit is reached. */
export interface UsageStore {
  /** Adds one call for `uid` on `day`; returns how many calls the user has left today. */
  consume(uid: string, day: string, limit: number, globalLimit: number): Promise<number>;
}

export function utcDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** In-memory store with the same rules as the Firestore one; used by the tests and the emulator-free dev mode. */
export class MemoryUsage implements UsageStore {
  users = new Map<string, number>();
  global = new Map<string, number>();
  async consume(uid: string, day: string, limit: number, globalLimit: number): Promise<number> {
    const g = this.global.get(day) ?? 0;
    if (g >= globalLimit) throw new ProxyError("resource-exhausted", "global_limit", "the project's daily AI limit is reached");
    const key = `${day}/${uid}`;
    const u = this.users.get(key) ?? 0;
    if (u >= limit) throw new ProxyError("resource-exhausted", "daily_limit", "today's AI requests are used up");
    this.users.set(key, u + 1);
    this.global.set(day, g + 1);
    return limit - u - 1;
  }
}

export interface Caller {
  /** Firebase Auth user id (anonymous sign-in is enough). */
  uid?: string;
  /** Whether the request carried a valid App Check token. */
  appCheck: boolean;
}

export interface Deps {
  cfg: ProxyConfig;
  key: string;
  usage: UsageStore;
  fetch: FetchFn;
  now: () => Date;
  requireAppCheck: boolean;
}

export function checkCaller(caller: Caller, requireAppCheck: boolean): string {
  if (requireAppCheck && !caller.appCheck) throw new ProxyError("permission-denied", "app_check", "this app could not be verified");
  if (!caller.uid) throw new ProxyError("unauthenticated", "sign_in", "sign in first");
  return caller.uid;
}

export interface CompleteResult {
  text: string;
  model: string;
  /** Calls the user has left today. */
  left: number;
}

export async function complete(deps: Deps, caller: Caller, data: unknown): Promise<CompleteResult> {
  const uid = checkCaller(caller, deps.requireAppCheck);
  if (!deps.key) throw new ProxyError("failed-precondition", "not_configured", "OPENROUTER_API_KEY is not set");
  const req = parseRequest(data, deps.cfg);
  // count first, so a burst of failing requests can't get round the limits
  const left = await deps.usage.consume(uid, utcDay(deps.now()), deps.cfg.dailyLimit, deps.cfg.globalDailyLimit);
  const text = await callOpenRouter(deps.fetch, deps.key, openRouterBody(req, deps.cfg));
  return { text, model: req.model, left };
}

export interface ModelsResult {
  models: string[];
  defaultModel: string;
  dailyLimit: number;
}

export function models(deps: Pick<Deps, "cfg" | "requireAppCheck">, caller: Caller): ModelsResult {
  checkCaller(caller, deps.requireAppCheck);
  return { models: deps.cfg.allowedModels, defaultModel: deps.cfg.defaultModel, dailyLimit: deps.cfg.dailyLimit };
}
