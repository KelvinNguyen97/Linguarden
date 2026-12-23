import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AudioLines, CloudDownload, Loader2, Play, Square, Trash2 } from "lucide-react";
import { installVoice, installVv, isInstalled, removeVoice, removeVv, setVvChoice, synthVv, useVoicesVersion, voicePackFor, vvCatalog, vvChoice, vvInUse, VOICE_PACKS, type VoicePack, type VvCharacter } from "../lib/voices";
import { playAudio, setPreferSystemVoices, speak, stopSpeaking, systemSpeech, voicesFor } from "../lib/speech";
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
      <CharacterVoices lang={track.language} />
    </>
  );
}

/** English glosses for VOICEVOX's style names. */
const STYLE_EN: Record<string, string> = {
  ノーマル: "normal", あまあま: "sweet", ツンツン: "prickly", クイーン: "queen", おどろき: "surprised", こわがり: "timid", へろへろ: "worn out",
  第二形態: "second form", ロリ: "childlike", 楽々: "relaxed", 恐怖: "scared", 内緒話: "secret", おちつき: "calm", うきうき: "cheerful",
  人見知り: "shy", 元気: "lively", ぶりっ子: "cutesy", ボーイ: "boyish", 怒り: "angry", ヒソヒソ: "whispering", おどおど: "nervous",
  シリアス: "serious", つよつよ: "tough", よわよわ: "weak", けだるげ: "languid", 明るい: "bright", 哀しみ: "sad", 呆れ: "fed up",
  ささやき: "whisper", つぼみ: "bud",
};
const styleLabel = (n: string) => (STYLE_EN[n] ? `${n} (${STYLE_EN[n]})` : n);

function CharacterRow({ c, busy, onInstall }: { c: VvCharacter; busy: number | null; onInstall: () => void }) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState<"" | "preparing" | "playing">("");
  const [error, setError] = useState("");
  const choice = vvChoice(c);
  const shared = vvCatalog()!.characters.filter((o) => o.file === c.file && o.id !== c.id).map((o) => o.name);
  const tryIt = async () => {
    if (playing) {
      stopSpeaking();
      setPlaying("");
      return;
    }
    setError("");
    setPlaying("preparing");
    try {
      const buf = await synthVv(choice.style, SAMPLE.ja!, 0.95);
      setPlaying("playing");
      await playAudio(buf);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
    setPlaying("");
  };
  return (
    <div className="row" style={{ flexWrap: "wrap" }}>
      <div className="grow">
        <span className="jp">{c.name}</span> <span className="note">{c.latin}</span>
        <small>
          {t(`voices.vv.gender.${c.gender}`)} · {c.installed ? t("voices.installed") : t("voices.size", { size: mb(c.size) })}
          {shared.length > 0 && <> · {t("voices.vv.sameDownload", { names: shared.join("、") })}</>}
        </small>
        {busy !== null && <div className="meter" style={{ marginTop: 6 }}><i style={{ width: `${Math.round(busy * 100)}%` }} /></div>}
        {error && <small className="err">{error}</small>}
      </div>
      {c.installed ? (
        <>
          {c.styles.length > 1 && (
            <select className="pop" aria-label={t("voices.vv.style")} value={choice.style} onChange={(e) => void setVvChoice(c.id, { ...choice, style: Number(e.target.value) })}>
              {c.styles.map((s) => <option key={s.id} value={s.id}>{styleLabel(s.name)}</option>)}
            </select>
          )}
          <button type="button" className="btn bordered" aria-live="polite" onClick={() => void tryIt()}>
            {playing === "preparing" ? <><Loader2 className="spin" /> {t("voices.preparing")}</> : playing === "playing" ? <><Square /> {t("voices.playing")}</> : <><Play /> {t("voices.try")}</>}
          </button>
          <label className="toggle" title={t("voices.vv.use")}>
            <input type="checkbox" aria-label={t("voices.vv.useFor", { name: c.name })} checked={choice.on} onChange={(e) => void setVvChoice(c.id, { ...choice, on: e.target.checked })} />
          </label>
          <button type="button" className="btn icon" title={t("voices.vv.remove", { names: [c.name, ...shared].join("、") })} aria-label={t("voices.remove")} onClick={() => { stopSpeaking(); void removeVv(c.file); }}><Trash2 /></button>
        </>
      ) : (
        <button type="button" className="btn bordered" disabled={busy !== null || !inTauri} onClick={onInstall}>
          <CloudDownload /> {busy !== null ? `${Math.round(busy * 100)}%` : t("voices.download")}
        </button>
      )}
    </div>
  );
}

/** Japanese anime-style character voices from VOICEVOX, each with the credit line its terms ask for. */
function CharacterVoices({ lang }: { lang: string }) {
  const { t } = useTranslation();
  useVoicesVersion();
  const [busy, setBusy] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const cat = vvCatalog();
  if (!cat?.supported) return null;
  const anyInstalled = cat.characters.some((c) => c.installed);
  if (lang !== "ja" && !anyInstalled) return null;
  const install = async (file: string) => {
    setError("");
    setBusy((b) => ({ ...b, [file]: 0 }));
    try {
      await installVv(file, (f) => setBusy((b) => ({ ...b, [file]: f })));
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
    setBusy((b) => {
      const { [file]: _, ...rest } = b;
      return rest;
    });
  };
  const inUse = vvInUse();
  const credits = [...new Set(cat.characters.filter((c) => c.installed).map((c) => c.credit))];
  return (
    <>
      <h3 className="section">{t("voices.vv.title")}</h3>
      <p className="note">{t("voices.vv.intro")} {!cat.engineInstalled && t("voices.vv.engineFirst", { size: mb(cat.engineSize) })}</p>
      {error && <p className="note err">{error}</p>}
      <div className="group">
        {cat.characters.map((c) => <CharacterRow key={c.id} c={c} busy={busy[c.file] ?? null} onInstall={() => void install(c.file)} />)}
      </div>
      <p className="note">
        {anyInstalled && (inUse.length ? t("voices.vv.inUse") : t("voices.vv.noneInUse"))} {t("voices.vv.about")}
        {credits.length > 0 && <><br />{t("voices.vv.credits")}: <span className="jp">{credits.join(", ")}</span></>}
      </p>
    </>
  );
}
