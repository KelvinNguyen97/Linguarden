/**
 * Phones: records in the webview (getUserMedia, which asks for the microphone permission), as
 * the desktop app does with cpal on the Rust side (src-tauri/src/rec.rs). The speech is mixed to
 * mono and resampled to 16 kHz, which is what the speech recognizers use.
 */

export const TARGET_RATE = 16000;

/** Averages blocks of samples down to `to` Hz (simple, and enough for speech). */
export function downsample(input: Float32Array, from: number, to: number = TARGET_RATE): Float32Array {
  if (from <= to) return input.slice();
  const ratio = from / to;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio);
    const b = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = a; j < b; j++) sum += input[j]!;
    out[i] = b > a ? sum / (b - a) : 0;
  }
  return out;
}

/** The same rough loudness (0–1) the desktop recorder sends: speech is around 0.05–0.3 RMS. */
export function meterLevel(chunk: Float32Array): number {
  if (!chunk.length) return 0;
  let s = 0;
  for (const v of chunk) s += v * v;
  return Math.min(1, Math.sqrt(Math.sqrt(s / chunk.length) * 4));
}

export interface WebRecording {
  samples: Float32Array;
  rate: number;
}

export interface WebRecorder {
  stop(): WebRecording;
  cancel(): void;
}

export async function startWebMic(onLevel: (level: number) => void, onLimit: () => void, maxSeconds: number): Promise<WebRecorder> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("This phone's web view can't record sound.");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    const name = (e as { name?: string }).name;
    throw new Error(name === "NotAllowedError" || name === "SecurityError" ? "microphone access was denied" : `could not open the microphone: ${String(e)}`);
  }
  const ctx = new AudioContext();
  if (ctx.state !== "running") await ctx.resume().catch(() => {});
  const src = ctx.createMediaStreamSource(stream);
  // ScriptProcessor is deprecated but needs no extra module file, and every Android web view has it
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const chunks: Float32Array[] = [];
  let total = 0;
  const cap = ctx.sampleRate * maxSeconds;
  let limited = false;
  proc.onaudioprocess = (ev) => {
    if (total >= cap) {
      if (!limited) {
        limited = true;
        onLimit();
      }
      return;
    }
    const data = ev.inputBuffer.getChannelData(0);
    const copy = data.slice(0, Math.min(data.length, cap - total));
    chunks.push(copy);
    total += copy.length;
    onLevel(meterLevel(copy));
  };
  src.connect(proc);
  // some web views only run the processor when it is connected to the output; it writes silence
  proc.connect(ctx.destination);
  const close = () => {
    proc.onaudioprocess = null;
    src.disconnect();
    proc.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close().catch(() => {});
  };
  return {
    stop() {
      close();
      const all = new Float32Array(total);
      let at = 0;
      for (const c of chunks) {
        all.set(c, at);
        at += c.length;
      }
      return { samples: downsample(all, ctx.sampleRate), rate: Math.min(ctx.sampleRate, TARGET_RATE) };
    },
    cancel: close,
  };
}
