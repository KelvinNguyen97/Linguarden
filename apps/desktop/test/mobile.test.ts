import { describe, expect, it } from "vitest";
import { AiError, cloudErrorCode, openrouterKeyComplete, providerAvailable } from "../src/lib/ai";
import { CloudAiError, toCloudError } from "../src/lib/cloudAi";
import { downsample, meterLevel } from "../src/lib/webMic";

describe("phone recording", () => {
  it("resamples to 16 kHz by averaging", () => {
    const x = new Float32Array([1, 1, 1, 0, 0, 0, -1, -1, -1]);
    expect([...downsample(x, 48000)]).toEqual([1, 0, -1]);
    expect(downsample(new Float32Array(48000), 48000)).toHaveLength(16000);
    expect(downsample(new Float32Array(44100), 44100)).toHaveLength(16000);
    expect([...downsample(new Float32Array([0.5, 0.25]), 16000)]).toEqual([0.5, 0.25]);
  });
  it("gives the same loudness scale as the desktop recorder", () => {
    expect(meterLevel(new Float32Array(0))).toBe(0);
    expect(meterLevel(new Float32Array(100))).toBe(0);
    expect(meterLevel(new Float32Array(100).fill(0.25))).toBe(1);
    expect(meterLevel(new Float32Array(100).fill(0.01))).toBeCloseTo(0.2, 5);
  });
});

describe("cloud AI errors", () => {
  it("reads the proxy's reason from Firebase errors", () => {
    expect(toCloudError({ code: "functions/resource-exhausted", message: "x", details: { reason: "daily_limit" } }, true).reason).toBe("daily_limit");
    expect(toCloudError({ code: "functions/permission-denied", message: "x" }, true).reason).toBe("app_check");
    expect(toCloudError({ code: "functions/unauthenticated", message: "x" }, true).reason).toBe("sign_in");
    expect(toCloudError({ code: "functions/internal", message: "x" }, false).reason).toBe("offline");
    expect(toCloudError(new Error("boom"), true).reason).toBe("upstream_error");
  });
  it("turns reasons into the app's messages", () => {
    expect(cloudErrorCode(new CloudAiError("daily_limit", ""))).toBe("allowance");
    expect(cloudErrorCode(new CloudAiError("no_credits", ""))).toBe("busy");
    expect(cloudErrorCode(new CloudAiError("global_limit", ""))).toBe("busy");
    expect(cloudErrorCode(new CloudAiError("app_check", ""))).toBe("unavailable");
    expect(cloudErrorCode(new CloudAiError("offline", ""))).toBe("offline");
    expect(cloudErrorCode(new CloudAiError("too_long", ""))).toBe("failed");
  });
});

describe("own OpenRouter key", () => {
  const reply = (status: number, body: unknown) => async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

  it("sends the key, the model and JSON mode, and returns the text", async () => {
    let sent: { url: string; init: RequestInit } | null = null;
    const fetchFn = (async (url: string, init: RequestInit) => {
      sent = { url, init };
      return new Response(JSON.stringify({ choices: [{ message: { content: "{\"ok\":true}" } }] }), { status: 200 });
    }) as unknown as typeof fetch;
    expect(await openrouterKeyComplete("sk-or-x", "m/1", "sys", "hi", true, fetchFn)).toBe('{"ok":true}');
    expect(sent!.url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect((sent!.init.headers as Record<string, string>).authorization).toBe("Bearer sk-or-x");
    expect(JSON.parse(sent!.init.body as string)).toEqual({ model: "m/1", messages: [{ role: "system", content: "sys" }, { role: "user", content: "hi" }], response_format: { type: "json_object" } });
  });
  it("maps errors", async () => {
    const code = (p: Promise<unknown>) => p.then(() => "none", (e) => (e instanceof AiError ? e.code : "other"));
    expect(await code(openrouterKeyComplete("k", "m", "", "p", false, reply(401, "no") as unknown as typeof fetch))).toBe("auth");
    expect(await code(openrouterKeyComplete("k", "m", "", "p", false, reply(402, "no") as unknown as typeof fetch))).toBe("limit");
    expect(await code(openrouterKeyComplete("k", "m", "", "p", false, reply(500, "no") as unknown as typeof fetch))).toBe("failed");
    expect(await code(openrouterKeyComplete("k", "m", "", "p", false, reply(200, { choices: [] }) as unknown as typeof fetch))).toBe("failed");
    const offline = (async () => {
      throw new TypeError("network");
    }) as unknown as typeof fetch;
    expect(await code(openrouterKeyComplete("k", "m", "", "p", false, offline))).toBe("offline");
  });
});

describe("providers on this device", () => {
  it("offers the desktop programs on a computer, and own keys everywhere", () => {
    // tests run outside a phone
    expect(providerAvailable("codex")).toBe(true);
    expect(providerAvailable("openrouter_key")).toBe(true);
    expect(providerAvailable("gemini_key")).toBe(true);
    // no Firebase config in tests
    expect(providerAvailable("cloud")).toBe(false);
  });
});

describe("Android manifest", () => {
  it("adds the microphone permissions once", async () => {
    // @ts-expect-error plain JS script without types
    const { addPermissions } = await import("../scripts/android-manifest.mjs");
    const xml = '<manifest>\n    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application android:label="x">\n    </application>\n</manifest>\n';
    const out: string = addPermissions(xml);
    expect(out).toContain('    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n    <application');
    expect(out.match(/INTERNET/g)).toHaveLength(1);
    expect(addPermissions(out)).toBe(out);
  });
});
