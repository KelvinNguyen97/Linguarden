import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CloudDownload, Loader2, Mic, Square, Trash2 } from "lucide-react";
import { ASR_PACKS, asrPackFor, canListen, cancelRecording, installAsr, isAsrInstalled, removeAsr, startRecording, stopRecording, transcribe, useAsrVersion, type AsrPack } from "../lib/listen";
import { stopSpeaking } from "../lib/speech";
import { inTauri } from "../lib/platform";
import { useTrack } from "../lib/track";

const mb = (n: number) => `${Math.round(n / 1e6)} MB`;

export function AsrRow({ pack }: { pack: AsrPack }) {
  const { t } = useTranslation();
  useAsrVersion();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const installed = isAsrInstalled(pack.id);
  const install = async () => {
    setError("");
    setProgress(0);
    try {
      await installAsr(pack, setProgress);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
    setProgress(null);
  };
  return (
    <div className="row" style={{ flexWrap: "wrap" }}>
      <span className="ico" style={{ background: "var(--purple)" }}><Mic /></span>
      <div className="grow">
        {t(`asr.pack.${pack.id}`)}
        <small>{installed ? t("voices.installed") : t("voices.size", { size: mb(pack.size) })} · {t(`asr.packSub.${pack.id}`)}</small>
        {progress !== null && <div className="meter" style={{ marginTop: 6 }}><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>}
        {error && <small className="err">{error}</small>}
      </div>
      {installed ? (
        <button type="button" className="btn icon" title={t("voices.remove")} aria-label={t("voices.remove")} onClick={() => void removeAsr(pack.id)}><Trash2 /></button>
      ) : (
        <button type="button" className="btn bordered" disabled={progress !== null || !inTauri} onClick={() => void install()}>
          <CloudDownload /> {progress !== null ? `${Math.round(progress * 100)}%` : t("voices.download")}
        </button>
      )}
    </div>
  );
}

/** Speech recognition packs, the one for the current language first. */
export function AsrSettings() {
  const { t } = useTranslation();
  const { track } = useTrack();
  useAsrVersion();
  const mine = asrPackFor(track.language);
  const packs = mine ? [mine, ...ASR_PACKS.filter((p) => p !== mine)] : ASR_PACKS;
  return (
    <>
      <h3 className="section">{t("asr.title")}</h3>
      <div className="group">{packs.map((p) => <AsrRow key={p.id} pack={p} />)}</div>
      <p className="note">{mine ? t("asr.note") : t("asr.noneForLanguage", { language: track.languageName })} {ASR_PACKS.map((p) => p.credit).join("; ")}; packaged by sherpa-onnx (k2-fsa, Apache-2.0).</p>
    </>
  );
}

type MicState = "idle" | "starting" | "recording" | "working";

/**
 * Press to talk, press again to stop: records, then hands what was heard to `onText`.
 * `onAudio` gets the recording (a WAV) before recognition starts.
 */
export function MicButton({ lang, onText, onAudio, onError, onState, big }: {
  lang: string;
  onText: (text: string) => void;
  onAudio?: (wav: ArrayBuffer) => void;
  onError?: (message: string) => void;
  onState?: (s: MicState) => void;
  big?: boolean;
}) {
  const { t } = useTranslation();
  useAsrVersion();
  const [state, setStateRaw] = useState<MicState>("idle");
  const [level, setLevel] = useState(0);
  const stateRef = useRef<MicState>("idle");
  const setState = (s: MicState) => {
    stateRef.current = s;
    setStateRaw(s);
    onState?.(s);
  };
  useEffect(() => () => {
    if (stateRef.current === "recording") cancelRecording();
  }, []);

  const stop = async () => {
    if (stateRef.current !== "recording") return;
    setState("working");
    setLevel(0);
    try {
      const wav = await stopRecording();
      onAudio?.(wav);
      onText(await transcribe(lang));
    } catch (e) {
      onError?.(String(e instanceof Error ? e.message : e));
    }
    setState("idle");
  };
  const start = async () => {
    stopSpeaking();
    setState("starting");
    try {
      await startRecording(setLevel, () => void stop());
      setState("recording");
    } catch (e) {
      setState("idle");
      onError?.(String(e instanceof Error ? e.message : e));
    }
  };
  const toggle = () => {
    if (state === "idle") void start();
    else if (state === "recording") void stop();
  };

  if (!canListen(lang)) return null;
  const label = state === "recording" ? t("speaking.stop") : state === "working" ? t("speaking.hearing") : t("speaking.record");
  return (
    <button type="button" className={`btn ${big ? "prominent mic-big" : "icon"} mic${state === "recording" ? " live" : ""}`} style={{ ["--lvl" as string]: level.toFixed(2) }}
      aria-label={label} title={label} aria-pressed={state === "recording"} disabled={state === "starting" || state === "working"} onClick={toggle}>
      {state === "recording" ? <Square /> : state === "working" ? <Loader2 className="spin" /> : <Mic />}
      {big && <span>{label}</span>}
    </button>
  );
}
