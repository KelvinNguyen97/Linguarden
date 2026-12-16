/**
 * Offline voices (sherpa-onnx, see src-tauri/src/voice.rs): downloaded once, then speech for
 * listening practice, the tutor and the dictionary is generated on this computer.
 */
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { inTauri } from "./platform";

export interface VoicePack {
  id: "multi" | "zh";
  /** Download size in bytes. */
  size: number;
  langs: string[];
  credit: string;
}

export const SUPERTONIC_LANGS = ["en", "ko", "ja", "ar", "bg", "cs", "da", "de", "el", "es", "et", "fi", "fr", "hi", "hr", "hu", "id", "it", "lt", "lv", "nl", "pl", "pt", "ro", "ru", "sk", "sl", "sv", "tr", "uk", "vi"];

export const VOICE_PACKS: VoicePack[] = [
  {
    id: "multi",
    size: 128_774_318,
    langs: SUPERTONIC_LANGS,
    credit: "Supertonic 3 by Supertone Inc. (model under the OpenRAIL-M licence), packaged by sherpa-onnx (k2-fsa, Apache-2.0).",
  },
  {
    id: "zh",
    size: 147_052_523,
    langs: ["zh"],
    credit: "Kokoro 82M v1.1 by hexgrad (Apache-2.0), packaged by sherpa-onnx (k2-fsa, Apache-2.0).",
  },
];

export function voicePackFor(lang: string): VoicePack | undefined {
  return VOICE_PACKS.find((p) => p.langs.includes(lang));
}

let installed = new Set<string>();
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function loadVoices(): Promise<void> {
  loaded ??= (async () => {
    if (!inTauri) return;
    const st = await invoke<{ id: string; installed: boolean }[]>("voice_status").catch(() => []);
    installed = new Set(st.filter((s) => s.installed).map((s) => s.id));
  })();
  return loaded;
}

function changed() {
  loaded = null;
  void loadVoices().then(() => listeners.forEach((f) => f()));
}
export function onVoicesChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** True once loadVoices() has run and the voice for `lang` is on this computer. */
export function hasOfflineVoice(lang: string): boolean {
  const p = voicePackFor(lang);
  return !!p && installed.has(p.id);
}
export const isInstalled = (id: string) => installed.has(id);

export async function installVoice(p: VoicePack, onProgress?: (f: number) => void): Promise<void> {
  if (!inTauri) throw new Error("Voices can be downloaded in the desktop app.");
  const un = await listen<{ id: string; done: number; total: number }>("voice-progress", (e) => {
    if (e.payload.id === p.id) onProgress?.(Math.min(1, e.payload.done / (e.payload.total || p.size)));
  });
  try {
    await invoke("voice_install", { id: p.id });
  } finally {
    un();
    changed();
  }
}

export async function removeVoice(id: string): Promise<void> {
  if (inTauri) await invoke("voice_remove", { id });
  clearCache();
  changed();
}

// ---------- generation, with a small cache so "play again" is instant ----------

const cache = new Map<string, Promise<ArrayBuffer>>();
function clearCache() {
  cache.clear();
}

export function synth(lang: string, text: string, female: boolean, variant: number, speed: number): Promise<ArrayBuffer> {
  const key = [lang, female ? "f" : "m", variant, speed.toFixed(2), text].join("|");
  let p = cache.get(key);
  if (!p) {
    p = invoke<ArrayBuffer>("tts_synth", { lang, text, female, variant, speed });
    p.catch(() => cache.delete(key));
    cache.set(key, p);
    if (cache.size > 60) cache.delete(cache.keys().next().value!);
  }
  return p;
}

/** Re-renders when voices are installed or removed (and loads the list the first time). */
export function useVoicesVersion(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    void loadVoices().then(() => live && setN((x) => x + 1));
    const off = onVoicesChange(() => setN((x) => x + 1));
    return () => {
      live = false;
      off();
    };
  }, []);
  return n;
}
