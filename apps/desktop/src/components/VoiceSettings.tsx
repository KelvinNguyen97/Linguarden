import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AudioLines, CloudDownload, Loader2, Play, Square, Trash2 } from "lucide-react";
import { installVoice, isInstalled, removeVoice, useVoicesVersion, voicePackFor, VOICE_PACKS, type VoicePack } from "../lib/voices";
import { setPreferSystemVoices, speak, stopSpeaking, systemSpeech, voicesFor } from "../lib/speech";
import { inTauri } from "../lib/platform";
import { store } from "../lib/store";
import { useTrack } from "../lib/track";

const mb = (n: number) => `${Math.round(n / 1e6)} MB`;

/** A short line to try a voice with, per language. */
export const SAMPLE: Record<string, string> = {
  ja: "こんにちは。今日はいい天気ですね。",
  zh: "你好，今天天气很好。",
  ko: "안녕하세요. 오늘 날씨가 좋네요.",
  en: "Hello! The weather is lovely today.",
  es: "¡Hola! Hoy hace muy buen tiempo.",
  fr: "Bonjour ! Il fait très beau aujourd'hui.",
  de: "Hallo! Heute ist das Wetter sehr schön.",
  it: "Ciao! Oggi il tempo è bellissimo.",
  pt: "Olá! Hoje o tempo está ótimo.",
  ru: "Здравствуйте! Сегодня прекрасная погода.",
  vi: "Xin chào! Hôm nay trời đẹp quá.",
  id: "Halo! Hari ini cuacanya cerah sekali.",
  ar: "مرحبا! الطقس جميل اليوم.",
  hi: "नमस्ते! आज मौसम बहुत अच्छा है।",
};

function VoiceRow({ pack, lang }: { pack: VoicePack; lang: string }) {
  const { t } = useTranslation();
  useVoicesVersion();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState<"" | "preparing" | "playing">("");
  const installed = isInstalled(pack.id);
  const tryLang = pack.langs.includes(lang) ? lang : pack.langs[0]!;
  const install = async () => {
    setError("");
    setProgress(0);
    try {
      await installVoice(pack, setProgress);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
    setProgress(null);
  };
  const tryIt = async () => {
    if (playing) {
      stopSpeaking();
      setPlaying("");
      return;
    }
    setError("");
    setPlaying("preparing");
    try {
      await speak([{ speaker: "F", text: SAMPLE[tryLang] ?? SAMPLE.en! }, { speaker: "M", text: SAMPLE[tryLang] ?? SAMPLE.en! }], { lang: tryLang, onLine: () => setPlaying("playing") });
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
    setPlaying("");
  };
  return (
    <div className="row" style={{ flexWrap: "wrap" }}>
      <span className="ico" style={{ background: "var(--blue)" }}><AudioLines /></span>
      <div className="grow">
        {t(`voices.pack.${pack.id}`)}
        <small>{installed ? t("voices.installed") : t("voices.size", { size: mb(pack.size) })}</small>
        {progress !== null && <div className="meter" style={{ marginTop: 6 }}><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>}
        {error && <small className="err">{error}</small>}
      </div>
      {installed ? (
        <>
          <button type="button" className="btn bordered" aria-live="polite" onClick={() => void tryIt()}>
            {playing === "preparing" ? <><Loader2 className="spin" /> {t("voices.preparing")}</> : playing === "playing" ? <><Square /> {t("voices.playing")}</> : <><Play /> {t("voices.try")}</>}
          </button>
          <button type="button" className="btn icon" title={t("voices.remove")} aria-label={t("voices.remove")} onClick={() => { stopSpeaking(); void removeVoice(pack.id); }}><Trash2 /></button>
        </>
      ) : (
        <button type="button" className="btn bordered" disabled={progress !== null || !inTauri} onClick={() => void install()}>
          <CloudDownload /> {progress !== null ? `${Math.round(progress * 100)}%` : t("voices.download")}
        </button>
      )}
    </div>
  );
}

export function VoiceSettings() {
  const { t } = useTranslation();
  const { track } = useTrack();
  useVoicesVersion();
  const [preferSystem, setPrefer] = useState(false);
  useEffect(() => {
    void store.getSetting<boolean>("preferSystemVoices").then((v) => setPrefer(v ?? false));
  }, []);
  const mine = voicePackFor(track.language);
  const packs = mine ? [mine, ...VOICE_PACKS.filter((p) => p !== mine)] : VOICE_PACKS;
  return (
    <>
      <h3 className="section">{t("voices.title")}</h3>
      <div className="group">
        {packs.map((p) => <VoiceRow key={p.id} pack={p} lang={track.language} />)}
        {systemSpeech() && (
          <div className="row">
            <div className="grow">{t("voices.preferSystem")}<small>{t("voices.preferSystemSub", { count: voicesFor(track.language).length, language: track.languageName })}</small></div>
            <label className="toggle">
              <input type="checkbox" checked={preferSystem} onChange={(e) => { setPrefer(e.target.checked); setPreferSystemVoices(e.target.checked); void store.setSetting("preferSystemVoices", e.target.checked); }} />
            </label>
          </div>
        )}
      </div>
      <p className="note">{mine ? t("voices.note") : t("voices.noneForLanguage", { language: track.languageName })} {VOICE_PACKS.map((p) => p.credit).join(" ")}</p>
    </>
  );
}
