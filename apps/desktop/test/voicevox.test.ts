import { beforeEach, describe, expect, it, vi } from "vitest";

const settings = new Map<string, unknown>();
const calls: { cmd: string; args: unknown }[] = [];

const ch = (id: string, gender: "f" | "m" | "n", file: string, styles: number[], installed = true) => ({
  id,
  name: id,
  latin: id,
  credit: `VOICEVOX:${id}`,
  gender,
  file,
  size: 60e6,
  styles: styles.map((s) => ({ id: s, name: "ノーマル" })),
  freeAppOnly: false,
  installed,
});
const catalog = {
  supported: true,
  engineInstalled: true,
  engineSize: 30e6,
  characters: [ch("zundamon", "f", "0", [3, 1]), ch("metan", "f", "0", [2]), ch("rito", "m", "19", [99]), ch("kobako", "n", "25", [127]), ch("himari", "f", "1", [14], false)],
};

vi.mock("../src/lib/platform", () => ({ inTauri: true, isMobile: false, isAndroid: false, isMac: false, isWindows: false }));
vi.mock("../src/lib/store", () => ({
  store: { getSetting: async (k: string) => settings.get(k), setSetting: async (k: string, v: unknown) => void settings.set(k, v) },
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: async () => () => {} }));
vi.mock("@tauri-apps/api/core", () => ({
  invoke: async (cmd: string, args: unknown) => {
    calls.push({ cmd, args });
    if (cmd === "voice_status") return [{ id: "multi", installed: true }];
    if (cmd === "voicevox_catalog") return catalog;
    return new ArrayBuffer(8);
  },
}));

beforeEach(() => {
  settings.clear();
  calls.length = 0;
  vi.resetModules();
});

describe("VOICEVOX character voices", () => {
  it("casts women's lines to female characters and men's to male ones", async () => {
    const v = await import("../src/lib/voices");
    await v.loadVoices();
    expect(v.vvInUse().map((c) => c.id)).toEqual(["zundamon", "metan", "rito", "kobako"]);
    expect(v.vvStyleFor(true, 0)).toBe(3);
    expect(v.vvStyleFor(true, 1)).toBe(2);
    expect(v.vvStyleFor(true, 2)).toBe(127); // then the characters for any role
    expect(v.vvStyleFor(false, 0)).toBe(99);
    expect(v.vvStyleFor(false, 1)).toBe(127);
    expect(v.hasOfflineVoice("ja")).toBe(true);
  });

  it("follows the learner's choices and routes Japanese to VOICEVOX", async () => {
    const v = await import("../src/lib/voices");
    await v.loadVoices();
    await v.setVvChoice("zundamon", { on: true, style: 1 });
    await v.setVvChoice("rito", { on: false, style: 99 });
    expect(v.vvStyleFor(true, 0)).toBe(1);
    expect(v.vvStyleFor(false, 0)).toBe(127);
    await v.synth("ja", "こんにちは", true, 0, 1);
    expect(calls.at(-1)).toEqual({ cmd: "voicevox_synth", args: { style: 1, text: "こんにちは", speed: 1 } });
    await v.synth("ko", "안녕", true, 0, 1);
    expect(calls.at(-1)?.cmd).toBe("tts_synth");
  });

  it("uses the other voices when no character is switched on", async () => {
    settings.set("voicevoxVoices", Object.fromEntries(["zundamon", "metan", "rito", "kobako"].map((id) => [id, { on: false, style: 0 }])));
    const v = await import("../src/lib/voices");
    await v.loadVoices();
    expect(v.vvInUse()).toEqual([]);
    expect(v.vvStyleFor(true, 0)).toBeUndefined();
    await v.synth("ja", "はい", true, 0, 1);
    expect(calls.at(-1)?.cmd).toBe("tts_synth");
  });
});
