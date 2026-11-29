/**
 * Text-to-speech for listening practice. Phase 2 uses the operating system's voices through the
 * Web Speech API (macOS WKWebView, Windows WebView2). Kokoro/MeloTTS via sherpa-onnx and
 * pre-rendered Qwen3-TTS audio replace this later (docs/TTS.md).
 */
import { spokenText } from "@linguarden/core";

export function speechAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function japaneseVoices(): SpeechSynthesisVoice[] {
  if (!speechAvailable()) return [];
  return window.speechSynthesis.getVoices().filter((v) => /^ja/i.test(v.lang));
}

export interface Line {
  speaker: string;
  text: string;
}

/** Plays lines in order with a different voice (or pitch) per speaker. Resolves when finished or stopped. */
export function speak(lines: Line[], opts: { rate?: number; onLine?: (i: number) => void } = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!speechAvailable()) return reject(new Error("no-speech"));
    const synth = window.speechSynthesis;
    synth.cancel();
    const voices = japaneseVoices();
    const speakers = [...new Set(lines.map((l) => l.speaker))];
    lines.forEach((l, i) => {
      const u = new SpeechSynthesisUtterance(spokenText(l.text));
      u.lang = "ja-JP";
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
  if (speechAvailable()) window.speechSynthesis.cancel();
}
