/**
 * Speech recognition and the microphone for speaking practice (sherpa-onnx and cpal, see
 * src-tauri/src/asr.rs and rec.rs; on phones the webview records, see webMic.ts). Recordings
 * stay in memory on this device.
 */
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { inTauri, isMobile } from "./platform";
import { startWebMic, type WebRecorder } from "./webMic";

export interface AsrPack {
  id: "sensevoice" | "qwen3";
  /** Download size in bytes. */
  size: number;
  langs: string[];
  credit: string;
}

export const SENSEVOICE_LANGS = ["ja", "zh", "ko", "en"];
export const QWEN_LANGS = ["zh", "en", "yue", "ar", "de", "fr", "es", "pt", "id", "it", "ko", "ru", "th", "vi", "ja", "tr", "hi", "ms", "nl", "sv", "da", "fi", "pl", "cs", "fil", "fa", "el", "hu", "mk", "ro"];

export const ASR_PACKS: AsrPack[] = [
  {
    id: "sensevoice",
    size: 163_002_883,
    langs: SENSEVOICE_LANGS,
    credit: "SenseVoice Small by FunAudioLLM (FunASR model licence)",
  },
  {
    id: "qwen3",
    size: 878_702_423,
    langs: QWEN_LANGS,
    credit: "Qwen3-ASR 0.6B by the Qwen team (Apache-2.0)",
  },
];

/** The pack to suggest for a language: the small SenseVoice where it covers it. */
export function asrPackFor(lang: string): AsrPack | undefined {
  return ASR_PACKS.find((p) => p.langs.includes(lang));
}

let installed = new Set<string>();
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function loadAsr(): Promise<void> {
  loaded ??= (async () => {
    if (!inTauri) return;
    const st = await invoke<{ id: string; installed: boolean }[]>("asr_status").catch(() => []);
    installed = new Set(st.filter((s) => s.installed).map((s) => s.id));
  })();
  return loaded;
}

function changed() {
  loaded = null;
  void loadAsr().then(() => listeners.forEach((f) => f()));
}

export const isAsrInstalled = (id: string) => installed.has(id);

/** True when an installed pack can listen to `lang` (call loadAsr() first). */
export function canListen(lang: string): boolean {
  return ASR_PACKS.some((p) => installed.has(p.id) && p.langs.includes(lang));
}

export async function installAsr(p: AsrPack, onProgress?: (f: number) => void): Promise<void> {
  if (!inTauri) throw new Error("Speech recognition can be downloaded in the desktop app.");
  const un = await listen<{ id: string; done: number; total: number }>("asr-progress", (e) => {
    if (e.payload.id === p.id) onProgress?.(Math.min(1, e.payload.done / (e.payload.total || p.size)));
  });
  try {
    await invoke("asr_install", { id: p.id });
  } finally {
    un();
    changed();
  }
}

export async function removeAsr(id: string): Promise<void> {
  if (inTauri) await invoke("asr_remove", { id });
  changed();
}

/** Re-renders when packs are installed or removed (and loads the list the first time). */
export function useAsrVersion(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    void loadAsr().then(() => live && setN((x) => x + 1));
    const f = () => setN((x) => x + 1);
    listeners.add(f);
    return () => {
      live = false;
      listeners.delete(f);
    };
  }, []);
  return n;
}

// ---------- recording ----------

/** Same limit as MAX_SECONDS in src-tauri/src/rec.rs. */
const MAX_SECONDS = 30;
let web: WebRecorder | null = null;
let offLevel: UnlistenFn | null = null;
let offLimit: UnlistenFn | null = null;

function unlisten() {
  offLevel?.();
  offLimit?.();
  offLevel = offLimit = null;
}

/**
 * Starts the microphone. `onLevel` gets a loudness of 0–1 about 10 times a second; `onLimit` fires
 * when the 30-second limit is reached (call stopRecording then).
 */
export async function startRecording(onLevel: (level: number) => void, onLimit: () => void): Promise<void> {
  if (isMobile) {
    web?.cancel();
    web = await startWebMic(onLevel, onLimit, MAX_SECONDS);
    return;
  }
  unlisten();
  offLevel = await listen<number>("rec-level", (e) => onLevel(e.payload));
  offLimit = await listen("rec-limit", () => onLimit());
  try {
    await invoke("rec_start");
  } catch (e) {
    unlisten();
    throw e;
  }
}

/** Stops the microphone and returns the speech as a WAV (silence trimmed). */
export async function stopRecording(): Promise<ArrayBuffer> {
  if (isMobile) {
    const r = web?.stop();
    web = null;
    if (!r) throw new Error("not recording");
    // raw little-endian f32 samples; rec_submit trims the silence and keeps them for asr_transcribe
    return invoke<ArrayBuffer>("rec_submit", new Uint8Array(r.samples.buffer, r.samples.byteOffset, r.samples.byteLength), { headers: { "x-sample-rate": String(r.rate) } });
  }
  unlisten();
  return invoke<ArrayBuffer>("rec_stop");
}

export function cancelRecording(): void {
  if (isMobile) {
    web?.cancel();
    web = null;
    return;
  }
  unlisten();
  if (inTauri) void invoke("rec_cancel").catch(() => {});
}

/** What was said in the last recording. */
export function transcribe(lang: string): Promise<string> {
  return invoke<string>("asr_transcribe", { lang });
}
