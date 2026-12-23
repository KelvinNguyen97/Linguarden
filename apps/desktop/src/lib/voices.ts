/**
 * Offline voices (sherpa-onnx, see src-tauri/src/voice.rs): downloaded once, then speech for
 * listening practice, the tutor and the dictionary is generated on this computer.
 * Japanese can also use VOICEVOX character voices (src-tauri/src/voicevox.rs), chosen per
 * character in Settings → Offline voices.
 */
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { inTauri } from "./platform";
import { store } from "./store";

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
    vv = await invoke<VvCatalog>("voicevox_catalog").catch(() => null);
    vvChoices = (await store.getSetting<Record<string, VvChoice>>("voicevoxVoices").catch(() => undefined)) ?? {};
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
  return (!!p && installed.has(p.id)) || (lang === "ja" && vvInUse().length > 0);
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

function cached(key: string, make: () => Promise<ArrayBuffer>): Promise<ArrayBuffer> {
  let p = cache.get(key);
  if (!p) {
    p = make();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
    if (cache.size > 60) cache.delete(cache.keys().next().value!);
  }
  return p;
}

export function synth(lang: string, text: string, female: boolean, variant: number, speed: number): Promise<ArrayBuffer> {
  const style = lang === "ja" ? vvStyleFor(female, variant) : undefined;
  if (style !== undefined) return synthVv(style, text, speed);
  const key = [lang, female ? "f" : "m", variant, speed.toFixed(2), text].join("|");
  return cached(key, () => invoke<ArrayBuffer>("tts_synth", { lang, text, female, variant, speed }));
}

// ---------- VOICEVOX character voices (Japanese) ----------

export interface VvStyle {
  id: number;
  name: string;
}
export interface VvCharacter {
  id: string;
  name: string;
  latin: string;
  /** The credit line the character's terms ask for, e.g. "VOICEVOX:ずんだもん". */
  credit: string;
  gender: "f" | "m" | "n";
  /** The download (voice model file) it comes in; one file holds one to five characters. */
  file: string;
  size: number;
  styles: VvStyle[];
  freeAppOnly: boolean;
  installed: boolean;
}
export interface VvCatalog {
  supported: boolean;
  engineInstalled: boolean;
  engineSize: number;
  characters: VvCharacter[];
}
/** The learner's choice per character: used in Japanese or not, and which speaking style. */
export interface VvChoice {
  on: boolean;
  style: number;
}

let vv: VvCatalog | null = null;
let vvChoices: Record<string, VvChoice> = {};

export const vvCatalog = () => vv;
export function vvChoice(c: VvCharacter): VvChoice {
  const ch = vvChoices[c.id];
  return { on: ch?.on ?? true, style: ch && c.styles.some((s) => s.id === ch.style) ? ch.style : c.styles[0]!.id };
}
export async function setVvChoice(id: string, choice: VvChoice): Promise<void> {
  vvChoices = { ...vvChoices, [id]: choice };
  clearCache();
  await store.setSetting("voicevoxVoices", vvChoices);
  listeners.forEach((f) => f());
}

/** Downloaded characters the learner uses, in catalog order. */
export function vvInUse(): VvCharacter[] {
  if (!vv?.supported || !vv.engineInstalled) return [];
  return vv.characters.filter((c) => c.installed && vvChoice(c).on);
}

/** The VOICEVOX style for a dialogue voice: same gender first, then any. Undefined: none in use. */
export function vvStyleFor(female: boolean, variant: number): number | undefined {
  const use = vvInUse();
  if (!use.length) return undefined;
  const want = female ? "f" : "m";
  const same = use.filter((c) => c.gender === want);
  const either = use.filter((c) => c.gender === "n");
  const pool = same.length ? [...same, ...either] : either.length ? either : use;
  return vvChoice(pool[variant % pool.length]!).style;
}

export function synthVv(style: number, text: string, speed: number): Promise<ArrayBuffer> {
  return cached(["vv", style, speed.toFixed(2), text].join("|"), () => invoke<ArrayBuffer>("voicevox_synth", { style, text, speed }));
}

/** Downloads a voice file (and, the first time, the VOICEVOX engine). */
export async function installVv(file: string, onProgress?: (f: number) => void): Promise<void> {
  if (!inTauri) throw new Error("Voices can be downloaded in the app.");
  const un = await listen<{ file: string; done: number; total: number }>("voicevox-progress", (e) => {
    if (e.payload.file === file) onProgress?.(Math.min(1, e.payload.done / (e.payload.total || 1)));
  });
  try {
    await invoke("voicevox_install", { file });
  } finally {
    un();
    changed();
  }
}

export async function removeVv(file: string): Promise<void> {
  if (inTauri) await invoke("voicevox_remove", { file });
  clearCache();
  changed();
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
