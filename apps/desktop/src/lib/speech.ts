/**
 * Text-to-speech for listening practice, the tutor and the dictionary.
 *  - Offline voices (lib/voices.ts, sherpa-onnx) when one is downloaded for the language;
 *  - otherwise the operating system's voices through the Web Speech API (macOS, Windows).
 * See docs/TTS.md.
 */
import { spokenText } from "@linguarden/core";
import { hasOfflineVoice, synth } from "./voices";
import i18n from "../i18n";

export function systemSpeech(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Whether anything can speak `lang` (offline voice, or the system's speech engine). */
export function speechAvailable(lang?: string): boolean {
  return (lang !== undefined && offlineFor(lang)) || systemSpeech();
}

const LOCALE: Record<string, string> = { ja: "ja-JP", en: "en-US", zh: "zh-CN", ko: "ko-KR", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-BR", ru: "ru-RU", vi: "vi-VN", id: "id-ID", th: "th-TH", ar: "ar-SA", hi: "hi-IN" };

export function voicesFor(lang: string): SpeechSynthesisVoice[] {
  if (!systemSpeech()) return [];
  const prefix = lang.split("-")[0]!.toLowerCase();
  return window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(prefix));
}
export const japaneseVoices = () => voicesFor("ja");

let preferSystem = false;
/** Settings → Voices: use the system's voices even when an offline voice is downloaded. */
export function setPreferSystemVoices(v: boolean) {
  preferSystem = v;
}
export function offlineFor(lang: string): boolean {
  return hasOfflineVoice(lang) && !(preferSystem && voicesFor(lang).length > 0);
}

export interface Line {
  speaker: string;
  text: string;
}

/** Female or male voice, and which one, for each speaker of a dialogue. */
export function castVoices(lines: Line[]): Map<string, { female: boolean; variant: number }> {
  const out = new Map<string, { female: boolean; variant: number }>();
  let f = 0;
  let m = 0;
  for (const sp of new Set(lines.map((l) => l.speaker))) {
    const female = sp === "F" ? true : sp === "M" ? false : out.size % 2 === 0;
    out.set(sp, { female, variant: female ? f++ : m++ });
  }
  return out;
}

let job: { stopped: boolean; source?: AudioBufferSourceNode; done?: () => void } | null = null;
let ctx: AudioContext | null = null;

/**
 * Plays a WAV through Web Audio. An <audio> element would need the platform's media
 * framework (GStreamer on Linux) to accept the file; decoding a WAV ourselves does not.
 */
async function playWav(buf: ArrayBuffer, j: NonNullable<typeof job>): Promise<void> {
  ctx ??= new AudioContext();
  if (ctx.state !== "running") await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
  // a paused audio engine would wait forever without a sound: say so instead
  if (ctx.state !== "running") throw new Error(i18n.t("voices.blocked"));
  // decodeAudioData detaches its input, and synth() caches buffers, so decode a copy
  const audio = await ctx.decodeAudioData(buf.slice(0));
  if (j.stopped) return;
  await new Promise<void>((resolve) => {
    const src = ctx!.createBufferSource();
    src.buffer = audio;
    src.connect(ctx!.destination);
    j.source = src;
    // in case "ended" never comes (audio device gone), finish a little after the clip would
    const guard = setTimeout(() => end(), (audio.duration + 2) * 1000);
    const end = () => {
      clearTimeout(guard);
      j.done = undefined;
      j.source = undefined;
      resolve();
    };
    j.done = end;
    src.onended = end;
    src.start();
  });
}

// Some web engines only start audio from a click: wake the audio engine on the first one.
if (typeof window !== "undefined" && typeof AudioContext !== "undefined") {
  const wake = () => {
    try {
      ctx ??= new AudioContext();
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
    } catch {
      // no audio device
    }
  };
  window.addEventListener("pointerdown", wake, { capture: true });
  window.addEventListener("keydown", wake, { capture: true });
}

async function speakOffline(lines: Line[], opts: { rate?: number; lang: string; onLine?: (i: number) => void }): Promise<void> {
  const j = { stopped: false } as NonNullable<typeof job>;
  job = j;
  const cast = castVoices(lines);
  const speed = 0.95 * (opts.rate ?? 1);
  const make = (i: number) => {
    const l = lines[i]!;
    const v = cast.get(l.speaker)!;
    return synth(opts.lang, spokenText(l.text, opts.lang === "ja"), v.female, v.variant, speed);
  };
  // generate the next line while this one plays
  let next = make(0);
  for (let i = 0; i < lines.length; i++) {
    const buf = await next;
    if (j.stopped) return;
    if (i + 1 < lines.length) next = make(i + 1);
    opts.onLine?.(i);
    await playWav(buf, j);
    if (j.stopped) return;
    if (i + 1 < lines.length) await new Promise((r) => setTimeout(r, 250));
  }
}

/** Plays a WAV, such as the learner's own recording, stopping any other speech. */
export function playAudio(buf: ArrayBuffer): Promise<void> {
  stopSpeaking();
  const j = { stopped: false } as NonNullable<typeof job>;
  job = j;
  return playWav(buf, j);
}

/** Plays lines in order with a different voice (or pitch) per speaker. Resolves when finished or stopped. */
export function speak(lines: Line[], opts: { rate?: number; lang?: string; onLine?: (i: number) => void } = {}): Promise<void> {
  stopSpeaking();
  const lang = opts.lang ?? "ja";
  if (offlineFor(lang)) return speakOffline(lines, { ...opts, lang });
  return new Promise((resolve, reject) => {
    if (!systemSpeech()) return reject(new Error("no-speech"));
    const synth = window.speechSynthesis;
    const voices = voicesFor(lang);
    const speakers = [...new Set(lines.map((l) => l.speaker))];
    lines.forEach((l, i) => {
      const u = new SpeechSynthesisUtterance(spokenText(l.text, lang === "ja"));
      u.lang = LOCALE[lang] ?? lang;
      const k = speakers.indexOf(l.speaker);
      if (voices.length) u.voice = voices[k % voices.length]!;
      // with a single voice, vary pitch so speakers stay distinct
      u.pitch = voices.length > 1 ? 1 : l.speaker === "M" ? 0.75 : l.speaker === "F" ? 1.2 : 1;
      u.rate = 0.95 * (opts.rate ?? 1);
      u.onstart = () => opts.onLine?.(i);
      if (i === lines.length - 1) {
        u.onend = () => resolve();
        u.onerror = () => resolve();
      }
      synth.speak(u);
    });
  });
}

export function stopSpeaking(): void {
  if (job) {
    job.stopped = true;
    try {
      job.source?.stop();
    } catch {
      // already stopped
    }
    job.done?.();
    job = null;
  }
  if (systemSpeech()) window.speechSynthesis.cancel();
}
