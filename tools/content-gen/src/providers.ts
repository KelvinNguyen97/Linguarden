/** Language-model backends for the content pipeline. All return raw JSON text. */
import { GoogleGenAI } from "@google/genai";

export interface CompleteRequest {
  system: string;
  prompt: string;
  /** Ask the backend for JSON output. */
  json: boolean;
  temperature?: number;
}

export interface LLM {
  /** e.g. "gemini:gemini-3.8-flash", recorded on every generated set. */
  readonly id: string;
  complete(req: CompleteRequest): Promise<string>;
}

/** Google Gemini via the official Gen AI SDK. Needs GEMINI_API_KEY. */
export function geminiProvider(opts: { apiKey: string; model: string }): LLM {
  const ai = new GoogleGenAI({ apiKey: opts.apiKey });
  return {
    id: `gemini:${opts.model}`,
    async complete(req) {
      const res = await ai.models.generateContent({
        model: opts.model,
        contents: req.prompt,
        config: {
          systemInstruction: req.system,
          ...(req.json ? { responseMimeType: "application/json" } : {}),
          ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
        },
      });
      const text = res.text;
      if (!text) throw new Error("Gemini returned no text");
      return text;
    },
  };
}

/** Any OpenAI-compatible chat endpoint: Ollama (http://127.0.0.1:11434/v1), LM Studio (http://127.0.0.1:1234/v1), … */
export function openAiCompatibleProvider(opts: { baseUrl: string; model: string; apiKey?: string }): LLM {
  return {
    id: `openai-compatible:${opts.model}`,
    async complete(req) {
      const res = await fetch(`${opts.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(opts.apiKey ? { authorization: `Bearer ${opts.apiKey}` } : {}) },
        body: JSON.stringify({
          model: opts.model,
          messages: [
            { role: "system", content: req.system },
            { role: "user", content: req.prompt },
          ],
          ...(req.json ? { response_format: { type: "json_object" } } : {}),
          ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
        }),
      });
      if (!res.ok) throw new Error(`${opts.baseUrl} returned HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const text = body.choices?.[0]?.message?.content;
      if (!text) throw new Error("No content in response");
      return text;
    },
  };
}

/** Replays scripted responses in order; for tests and dry runs. */
export function scriptedProvider(responses: (string | ((req: CompleteRequest) => string))[], id = "scripted"): LLM & { calls: CompleteRequest[] } {
  const calls: CompleteRequest[] = [];
  return {
    id,
    calls,
    async complete(req) {
      calls.push(req);
      const next = responses[calls.length - 1];
      if (next === undefined) throw new Error(`scripted provider ran out of responses at call ${calls.length}`);
      return typeof next === "function" ? next(req) : next;
    },
  };
}

/** Pulls a JSON object out of a model reply (tolerates ```json fences and leading text). */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const candidate = fenced ? fenced[1]! : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No JSON object found in model reply");
  return JSON.parse(candidate.slice(start, end + 1));
}

/** Builds a provider from environment variables (used by the CLI). */
export function providerFromEnv(env: NodeJS.ProcessEnv, role: "generate" | "solve" = "generate"): LLM {
  const kind = env[role === "solve" ? "SOLVER_PROVIDER" : "GEN_PROVIDER"] ?? env.GEN_PROVIDER ?? "gemini";
  const model = env[role === "solve" ? "SOLVER_MODEL" : "GEN_MODEL"] ?? env.GEN_MODEL;
  if (kind === "gemini") {
    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Set GEMINI_API_KEY (or GEN_PROVIDER=openai-compatible with GEN_BASE_URL)");
    return geminiProvider({ apiKey, model: model ?? "gemini-3.8-flash" });
  }
  if (kind === "openai-compatible") {
    return openAiCompatibleProvider({ baseUrl: env.GEN_BASE_URL ?? "http://127.0.0.1:11434/v1", model: model ?? "qwen3:8b", apiKey: env.GEN_API_KEY });
  }
  throw new Error(`Unknown provider ${kind}`);
}
