/** Model interface shared by the app and the pipeline. Implementations return raw text (JSON when asked). */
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
