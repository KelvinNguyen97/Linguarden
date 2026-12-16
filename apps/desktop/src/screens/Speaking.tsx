import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Eye, Library, Mic, PenLine, Play, RefreshCw, RotateCcw, Sparkles, Turtle, Volume2 } from "lucide-react";
import { SpeakingSet, checkSpeaking, runSkill, speakingPrompt } from "@linguarden/content";
import { AsrRow, MicButton } from "../components/AsrSettings";
import { Markup } from "../components/Markup";
import { hasDict, jaSpeechSegs } from "../lib/dict";
import { asrPackFor, canListen, useAsrVersion } from "../lib/listen";
import { aiErrorMessage } from "../lib/live";
import { inTauri } from "../lib/platform";
import { skillContext, withAi } from "../lib/skill";
import { bankSentences, score, segmentPlain, segmentTarget, sentences, type Scored, type Seg } from "../lib/speaking";
import { playAudio, speak, speechAvailable, stopSpeaking } from "../lib/speech";
import { store } from "../lib/store";
import { useTrack } from "../lib/track";
import { useAiReady } from "../lib/useAi";
import { useVoicesVersion, voicePackFor } from "../lib/voices";

const TOPICS = ["daily_life", "travel", "food", "work", "nature", "culture"] as const;
type Mode = "read" | "shadow";
interface Item {
  text: string;
  translation?: string;
  tip?: string;
}
interface Attempt {
  result: Scored;
  heard: string;
  wav: ArrayBuffer | null;
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const grade = (n: number) => (n >= 85 ? "good" : n >= 60 ? "fair" : "low");

/** Scores what was heard against the sentence; Japanese uses the dictionary for readings when installed. */
async function compare(lang: string, markup: string, heard: string): Promise<Scored> {
  let plain = (x: string): Seg[] | Promise<Seg[]> => segmentPlain(lang, x);
  if (lang === "ja" && (await hasDict("ja").catch(() => false))) {
    plain = (x) => jaSpeechSegs(x).catch(() => segmentPlain(lang, x));
  }
  return score(await segmentTarget(lang, markup, plain), await plain(heard));
}

export function Speaking({ onSettings }: { onSettings?: () => void }) {
  const { t } = useTranslation();
  const { track, level } = useTrack();
  const lang = track.language;
  useAsrVersion();
  useVoicesVersion();
  const ready = useAiReady();
  const [mode, setMode] = useState<Mode>("read");
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [own, setOwn] = useState("");
  const [bank, setBank] = useState<string[]>([]);
  const [items, setItems] = useState<Item[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [best, setBest] = useState<(number | null)[]>([]);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [mic, setMic] = useState("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const wavRef = useRef<ArrayBuffer | null>(null);

  useEffect(() => {
    void store.getSetting<Mode>("speakingMode").then((m) => m && setMode(m));
    void store.sets(track.exam, level).then((sets) => setBank(bankSentences(sets)));
    return () => stopSpeaking();
  }, [track.exam, level]);

  const item = items?.[idx];
  const canSpeak = speechAvailable(lang);
  const done = !!items && idx >= items.length;

  const listen = (rate = 1) => {
    if (item) void speak([{ speaker: "F", text: item.text }], { lang, rate }).catch(() => {});
  };

  // shadowing: hear it first
  useEffect(() => {
    setAttempt(null);
    setRevealed(false);
    if (item && mode === "shadow" && canSpeak) listen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, idx]);

  const begin = (list: Item[]) => {
    if (!list.length) return;
    setItems(list);
    setBest(list.map(() => null));
    setIdx(0);
    setError("");
  };

  const fromAi = async () => {
    setBusy(true);
    setError("");
    try {
      const ctx = await skillContext(track, level);
      const known = (await store.allReviews()).map((x) => x.word);
      const out = await withAi((llm) => runSkill(llm, speakingPrompt(ctx, { topic: t(`reading.topic.${topic}`), count: 8, knownWords: known }), SpeakingSet, (x) => checkSpeaking(x, lang)));
      begin(out.sentences);
    } catch (e) {
      setError(aiErrorMessage(e));
    }
    setBusy(false);
  };

  const onHeard = async (heard: string) => {
    if (!item) return;
    const result = await compare(lang, item.text, heard);
    setAttempt({ result, heard, wav: wavRef.current });
    setRevealed(true);
    setBest((b) => b.map((x, i) => (i === idx ? Math.max(x ?? 0, result.score) : x)));
  };

  const pickMode = (m: Mode) => {
    setMode(m);
    void store.setSetting("speakingMode", m);
  };

  const pack = asrPackFor(lang);

  return (
    <div className="page-inner">
      <h1 className="title">{t("speaking.title")}</h1>
      <p className="subtitle">{t("speaking.sub", { language: track.languageName })}</p>

      {!inTauri && <p className="notice">{t("speaking.desktopOnly")}</p>}

      {inTauri && !canListen(lang) && (
        <>
          <p className="note">{pack ? t("speaking.needAsr", { language: track.languageName }) : t("speaking.noAsr", { language: track.languageName })}</p>
          {pack && <div className="group"><AsrRow pack={pack} /></div>}
        </>
      )}

      {inTauri && canListen(lang) && !items && (
        <>
          <div className="card vstack">
            <div className="chips" role="radiogroup" aria-label={t("speaking.mode")}>
              {(["read", "shadow"] as const).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} className={`chip${mode === m ? " on" : ""}`} onClick={() => pickMode(m)}>
                  {m === "read" ? <Mic size={14} /> : <Volume2 size={14} />} {t(`speaking.modes.${m}`)}
                </button>
              ))}
            </div>
            <p className="note" style={{ margin: 0 }}>{t(`speaking.modesSub.${mode}`)}</p>
            {mode === "shadow" && !canSpeak && <p className="note err" style={{ margin: 0 }}>{t("speaking.shadowNeedsVoice")} {voicePackFor(lang) && onSettings && <button type="button" className="btn link" onClick={onSettings}>{t("listening.getVoice")}</button>}</p>}
          </div>

          <h3 className="section">{t("speaking.pick")}</h3>
          <div className="group">
            <div className="row">
              <span className="ico" style={{ background: "var(--accent)" }}><Sparkles /></span>
              <div className="grow">
                {t("speaking.fromAi")}
                <small>{ready === false ? t("speaking.fromAiOff") : t("speaking.fromAiSub", { level })}</small>
                <div className="chips" style={{ marginTop: 8 }}>
                  {TOPICS.map((k) => <button key={k} type="button" className={`chip${topic === k ? " on" : ""}`} onClick={() => setTopic(k)}>{t(`reading.topic.${k}`)}</button>)}
                </div>
              </div>
              <button type="button" className="btn prominent" disabled={busy || ready === false} onClick={() => void fromAi()}>
                {busy ? t("reading.writing") : t("speaking.start")}
              </button>
            </div>
            <div className="row">
              <span className="ico" style={{ background: "var(--blue)" }}><Library /></span>
              <div className="grow">{t("speaking.fromBank")}<small>{t("speaking.fromBankSub", { count: bank.length })}</small></div>
              <button type="button" className="btn bordered" disabled={!bank.length} onClick={() => begin(shuffle(bank).slice(0, 10).map((text) => ({ text })))}>{t("speaking.start")}</button>
            </div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              <span className="ico" style={{ background: "var(--orange)" }}><PenLine /></span>
              <div className="grow">
                {t("speaking.fromOwn")}
                <small>{t("speaking.fromOwnSub")}</small>
                <textarea className="jp" rows={3} value={own} onChange={(e) => setOwn(e.target.value)} placeholder={t("speaking.ownPlaceholder", { language: track.languageName })}
                  aria-label={t("speaking.fromOwn")} style={{ width: "100%", marginTop: 8 }} />
              </div>
              <button type="button" className="btn bordered" disabled={!sentences(own).length} onClick={() => begin(sentences(own).slice(0, 30).map((text) => ({ text })))}>{t("speaking.start")}</button>
            </div>
          </div>
          {error && <p className="note err">{error}</p>}
        </>
      )}

      {item && !done && (
        <div className="card vstack say-card">
          <div className="spread">
            <small className="muted">{t("speaking.progress", { n: idx + 1, total: items!.length })}</small>
            <button type="button" className="btn link" onClick={() => { stopSpeaking(); setItems(null); }}>{t("speaking.quit")}</button>
          </div>

          {mode === "shadow" && !revealed ? (
            <div className="say-hidden">
              <p>{t("speaking.hidden")}</p>
              <button type="button" className="btn link" onClick={() => setRevealed(true)}><Eye size={14} /> {t("speaking.show")}</button>
            </div>
          ) : (
            <p className="say-sentence jp" lang={lang}>
              {attempt ? attempt.result.target.map((s, i) => <span key={i} className={`say-${s.mark}`}>{s.text}</span>) : <Markup text={item.text} />}
            </p>
          )}
          {(revealed || mode === "read") && item.translation && <p className="note" style={{ margin: 0 }}>{item.translation}</p>}
          {(revealed || mode === "read") && item.tip && <p className="note" style={{ margin: 0 }}>💡 {item.tip}</p>}

          <div className="say-actions">
            {canSpeak && (
              <>
                <button type="button" className="btn bordered" onClick={() => listen()}><Play /> {t("speaking.listen")}</button>
                <button type="button" className="btn bordered" title={t("speaking.slow")} aria-label={t("speaking.slow")} onClick={() => listen(0.75)}><Turtle /></button>
              </>
            )}
            <MicButton big lang={lang} onAudio={(w) => (wavRef.current = w)} onText={(x) => void onHeard(x)} onState={setMic}
              onError={(m) => { setError(m); setAttempt(null); }} />
          </div>
          {mic === "recording" && <p className="note" style={{ margin: 0 }}>{t("speaking.recordingHint")}</p>}
          {error && mic === "idle" && !attempt && <p className="note err" style={{ margin: 0 }}>{error}</p>}

          {attempt && (
            <div className="say-result" aria-live="polite">
              <div className={`say-score ${grade(attempt.result.score)}`}>
                <b>{attempt.result.score}</b>
                <span>{t(`speaking.grade.${grade(attempt.result.score)}`)}</span>
              </div>
              <div className="grow">
                <small className="muted">{t("speaking.heard")}</small>
                <p className="jp" lang={lang} style={{ margin: "2px 0 0" }}>
                  {attempt.heard ? attempt.result.heard.map((s, i) => <span key={i} className={s.mark === "miss" ? "say-extra" : s.mark === "close" ? "say-close" : ""}>{s.text}</span>) : <i>{t("speaking.nothing")}</i>}
                </p>
                <div className="say-actions" style={{ marginTop: 10 }}>
                  {attempt.wav && <button type="button" className="btn bordered" onClick={() => void playAudio(attempt.wav!)}><Volume2 /> {t("speaking.yours")}</button>}
                  <button type="button" className="btn bordered" onClick={() => { setAttempt(null); setError(""); }}><RotateCcw /> {t("speaking.again")}</button>
                  <button type="button" className="btn prominent" onClick={() => { stopSpeaking(); setError(""); setIdx((i) => i + 1); }}>{t("speaking.next")} <ArrowRight /></button>
                </div>
              </div>
            </div>
          )}
          {!attempt && (
            <div className="spread">
              <span />
              <button type="button" className="btn link" onClick={() => { stopSpeaking(); setIdx((i) => i + 1); }}>{t("speaking.skip")}</button>
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="card vstack">
          <h3 className="section" style={{ marginTop: 0 }}>{t("speaking.summary")}</h3>
          {(() => {
            const tried = best.filter((x): x is number => x !== null);
            const avg = tried.length ? Math.round(tried.reduce((a, b) => a + b, 0) / tried.length) : 0;
            return <p>{tried.length ? t("speaking.average", { score: avg, count: tried.length }) : t("speaking.noneTried")}</p>;
          })()}
          <div className="group">
            {items!.map((it, i) => (
              <div className="row" key={i}>
                <div className="grow jp" lang={lang}><Markup text={it.text} />{it.translation && <small>{it.translation}</small>}</div>
                {best[i] !== null ? <span className={`badge say-badge ${grade(best[i]!)}`}>{best[i]}</span> : <small className="muted">–</small>}
              </div>
            ))}
          </div>
          <div className="say-actions">
            <button type="button" className="btn bordered" onClick={() => begin(items!.filter((_, i) => (best[i] ?? 0) < 85))} disabled={items!.every((_, i) => (best[i] ?? 0) >= 85)}>
              <RotateCcw /> {t("speaking.retryWeak")}
            </button>
            <button type="button" className="btn prominent" onClick={() => setItems(null)}><RefreshCw /> {t("speaking.newSet")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
