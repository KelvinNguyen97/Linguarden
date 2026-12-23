import { describe, expect, it } from "vitest";
import { callOpenRouter, complete, MemoryUsage, models, openRouterBody, parseConfig, parseRequest, ProxyError, type Deps, type FetchFn } from "../src/proxy.js";

const cfg = parseConfig({ allowedModels: "a/cheap, b/smart", defaultModel: "", dailyLimit: 2, globalDailyLimit: 3, maxOutputTokens: 500, maxInputChars: 100 });

type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

/** A fake OpenRouter that answers with the given replies in turn. */
function fakeFetch(replies: { status: number; body: unknown }[]) {
  const calls: Call[] = [];
  const fn: FetchFn = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    const r = replies[Math.min(calls.length - 1, replies.length - 1)]!;
    return { status: r.status, text: async () => (typeof r.body === "string" ? r.body : JSON.stringify(r.body)) };
  };
  return { fn, calls };
}

const ok = (content: unknown) => ({ status: 200, body: { choices: [{ message: { content } }] } });

function deps(fetch: FetchFn, over: Partial<Deps> = {}): Deps {
  return { cfg, key: "sk-or-test", usage: new MemoryUsage(), fetch, now: () => new Date("2026-12-23T10:00:00Z"), requireAppCheck: true, ...over };
}

async function reason(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ProxyError) return e.reason;
    throw e;
  }
  return "no error";
}

describe("config", () => {
  it("uses the first allowed model by default and checks the rest", () => {
    expect(cfg.allowedModels).toEqual(["a/cheap", "b/smart"]);
    expect(cfg.defaultModel).toBe("a/cheap");
    expect(() => parseConfig({ allowedModels: "", defaultModel: "", dailyLimit: 1, globalDailyLimit: 1, maxOutputTokens: 1, maxInputChars: 1 })).toThrow(ProxyError);
    expect(() => parseConfig({ allowedModels: "a", defaultModel: "z", dailyLimit: 1, globalDailyLimit: 1, maxOutputTokens: 1, maxInputChars: 1 })).toThrow(/DEFAULT_MODEL/);
    expect(() => parseConfig({ allowedModels: "a", defaultModel: "", dailyLimit: 0, globalDailyLimit: 1, maxOutputTokens: 1, maxInputChars: 1 })).toThrow(/DAILY_LIMIT/);
  });
});

describe("requests", () => {
  it("accepts a normal request and fills in the model", () => {
    expect(parseRequest({ system: "s", prompt: "p", json: true }, cfg)).toEqual({ system: "s", prompt: "p", json: true, model: "a/cheap" });
    expect(parseRequest({ prompt: "p", model: "b/smart" }, cfg).model).toBe("b/smart");
  });
  it("refuses models that aren't offered, long requests and junk", () => {
    expect(() => parseRequest({ prompt: "p", model: "openai/expensive" }, cfg)).toThrow(/not offered/);
    expect(() => parseRequest({ prompt: "x".repeat(101) }, cfg)).toThrow(/longer/);
    expect(() => parseRequest({ prompt: "" }, cfg)).toThrow(ProxyError);
    expect(() => parseRequest("hi", cfg)).toThrow(ProxyError);
    expect(() => parseRequest({ prompt: "p", json: "yes" }, cfg)).toThrow(ProxyError);
  });
  it("builds the OpenRouter body with the output cap and JSON mode", () => {
    expect(openRouterBody({ system: "s", prompt: "p", json: true, model: "a/cheap" }, cfg)).toEqual({
      model: "a/cheap",
      messages: [{ role: "system", content: "s" }, { role: "user", content: "p" }],
      max_tokens: 500,
      stream: false,
      response_format: { type: "json_object" },
    });
    expect(openRouterBody({ system: "", prompt: "p", json: false, model: "a/cheap" }, cfg)).not.toHaveProperty("response_format");
  });
});

describe("OpenRouter calls", () => {
  it("sends the key and returns the text, also from content parts", async () => {
    const f = fakeFetch([ok([{ type: "text", text: "こん" }, { type: "text", text: "にちは" }])]);
    expect(await callOpenRouter(f.fn, "sk-or-1", { model: "m" })).toBe("こんにちは");
    expect(f.calls[0]!.url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(f.calls[0]!.headers.authorization).toBe("Bearer sk-or-1");
  });
  it("retries once on a server error", async () => {
    const f = fakeFetch([{ status: 502, body: "bad gateway" }, ok("fine")]);
    expect(await callOpenRouter(f.fn, "k", {}, { retryDelayMs: 0 })).toBe("fine");
    expect(f.calls).toHaveLength(2);
    const g = fakeFetch([{ status: 503, body: "" }]);
    expect(await reason(callOpenRouter(g.fn, "k", {}, { retryDelayMs: 0 }))).toBe("upstream_error");
    expect(g.calls).toHaveLength(2);
  });
  it("maps OpenRouter's errors", async () => {
    expect(await reason(callOpenRouter(fakeFetch([{ status: 429, body: {} }]).fn, "k", {}))).toBe("upstream_limit");
    expect(await reason(callOpenRouter(fakeFetch([{ status: 402, body: {} }]).fn, "k", {}))).toBe("no_credits");
    expect(await reason(callOpenRouter(fakeFetch([{ status: 401, body: {} }]).fn, "k", {}))).toBe("bad_key");
    expect(await reason(callOpenRouter(fakeFetch([{ status: 200, body: { error: { code: 429, message: "slow down" } } }]).fn, "k", {}))).toBe("upstream_limit");
    expect(await reason(callOpenRouter(fakeFetch([{ status: 200, body: "<html>" }]).fn, "k", {}))).toBe("upstream_error");
    expect(await reason(callOpenRouter(fakeFetch([ok("")]).fn, "k", {}))).toBe("upstream_error");
  });
  it("reports a network failure as unavailable", async () => {
    const fn: FetchFn = async () => {
      throw new Error("ECONNRESET");
    };
    await expect(callOpenRouter(fn, "k", {}, { retryDelayMs: 0 })).rejects.toMatchObject({ code: "unavailable" });
  });
});

describe("the proxy", () => {
  const me = { uid: "u1", appCheck: true };

  it("answers and counts down the user's allowance", async () => {
    const f = fakeFetch([ok('{"ok":true}')]);
    const d = deps(f.fn);
    expect(await complete(d, me, { system: "s", prompt: "p", json: true })).toEqual({ text: '{"ok":true}', model: "a/cheap", left: 1 });
    expect((await complete(d, me, { prompt: "p" })).left).toBe(0);
    expect(await reason(complete(d, me, { prompt: "p" }))).toBe("daily_limit");
    expect(f.calls).toHaveLength(2); // the refused request never reached OpenRouter
  });

  it("stops everyone at the project-wide cap", async () => {
    const d = deps(fakeFetch([ok("x")]).fn);
    await complete(d, { uid: "a", appCheck: true }, { prompt: "p" });
    await complete(d, { uid: "b", appCheck: true }, { prompt: "p" });
    await complete(d, { uid: "c", appCheck: true }, { prompt: "p" });
    expect(await reason(complete(d, { uid: "d", appCheck: true }, { prompt: "p" }))).toBe("global_limit");
  });

  it("starts a new day at midnight UTC", async () => {
    let now = new Date("2026-12-23T23:59:00Z");
    const d = deps(fakeFetch([ok("x")]).fn, { now: () => now });
    await complete(d, me, { prompt: "p" });
    await complete(d, me, { prompt: "p" });
    now = new Date("2026-12-24T00:01:00Z");
    expect((await complete(d, me, { prompt: "p" })).left).toBe(1);
  });

  it("counts a request even when OpenRouter fails, so failures can't be used to get round the limit", async () => {
    const d = deps(fakeFetch([{ status: 400, body: "bad" }]).fn);
    await expect(complete(d, me, { prompt: "p" })).rejects.toThrow(ProxyError);
    await expect(complete(d, me, { prompt: "p" })).rejects.toThrow(ProxyError);
    expect(await reason(complete(d, me, { prompt: "p" }))).toBe("daily_limit");
  });

  it("needs App Check and a signed-in user", async () => {
    const f = fakeFetch([ok("x")]);
    expect(await reason(complete(deps(f.fn), { uid: "u", appCheck: false }, { prompt: "p" }))).toBe("app_check");
    expect(await reason(complete(deps(f.fn), { appCheck: true }, { prompt: "p" }))).toBe("sign_in");
    expect((await complete(deps(f.fn, { requireAppCheck: false }), { uid: "u", appCheck: false }, { prompt: "p" })).text).toBe("x");
    expect(f.calls).toHaveLength(1);
  });

  it("refuses to run without a key", async () => {
    expect(await reason(complete(deps(fakeFetch([ok("x")]).fn, { key: "" }), me, { prompt: "p" }))).toBe("not_configured");
  });

  it("lists the offered models", () => {
    expect(models({ cfg, requireAppCheck: true }, me)).toEqual({ models: ["a/cheap", "b/smart"], defaultModel: "a/cheap", dailyLimit: 2 });
    expect(() => models({ cfg, requireAppCheck: true }, { uid: "u", appCheck: false })).toThrow(ProxyError);
  });
});
