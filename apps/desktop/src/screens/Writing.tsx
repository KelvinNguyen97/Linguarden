import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { PenLine, RotateCcw, SpellCheck } from "lucide-react";
import { WRITING_TOPICS, WritingReview, runSkill, writingPrompt } from "@linguarden/content";
import { aiErrorMessage } from "../lib/live";
import { skillContext, withAi } from "../lib/skill";
import { useTrack } from "../lib/track";
import { useAiReady } from "../lib/useAi";
import { Markup } from "../components/Markup";
import { grammarAvailable, hasDict, onDictChange } from "../lib/dict";
import { TextCheck } from "./Dictionary";

export function Writing({ onSettings }: { onSettings?: () => void }) {
  const { t } = useTranslation();
  const ready = useAiReady();
  const { track, level } = useTrack();
  const [topic, setTopic] = useState<string>(WRITING_TOPICS[0]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<WritingReview | null>(null);
  const [offline, setOffline] = useState(false);
  const [checked, setChecked] = useState<string | null>(null);
  useEffect(() => {
    const load = () => void hasDict(track.language).then((d) => setOffline(d || grammarAvailable(track.language)));
    load();
    return onDictChange(load);
  }, [track.language]);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const ctx = await skillContext(track, level);
      const topicText = (WRITING_TOPICS as readonly string[]).includes(topic) ? t(`writing.topic.${topic}`) : topic;
      setReview(await withAi((llm) => runSkill(llm, writingPrompt(ctx, { topic: topicText, text }), WritingReview)));
    } catch (e) {
      setError(aiErrorMessage(e));
    }
    setBusy(false);
  };

  const C = 2 * Math.PI * 34;
  return (
    <div className="page-inner">
      <h1 className="title">{t("writing.title")}</h1>
      <p className="subtitle">{t("writing.sub", { language: track.languageName, level })}</p>
      {!review ? (
        <div className="card vstack">
          {ready === false && <p className="notice" style={{ margin: 0 }}>{t("writing.needsAi")} {onSettings && <button type="button" className="btn link" onClick={onSettings}>{t("side.choose")}</button>}</p>}
          <div className="chips">
            {WRITING_TOPICS.map((k) => (
              <button key={k} type="button" className={`chip${topic === k ? " on" : ""}`} onClick={() => setTopic(k)}>{t(`writing.topic.${k}`)}</button>
            ))}
          </div>
          <textarea className="field-area jp" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("writing.placeholder", { language: track.languageName })} aria-label={t("writing.placeholder", { language: track.languageName })} />
          <div className="spread">
            <span className="note">{t("writing.count", { count: [...text.trim()].length })}</span>
            <span className="hstack">
              {offline && <button type="button" className="btn bordered lg" disabled={!text.trim()} title={t("writing.quickCheckSub")} onClick={() => setChecked(text)}><SpellCheck /> {t("writing.quickCheck")}</button>}
              <button type="button" className="btn prominent lg" disabled={busy || ready === false || [...text.trim()].length < 10} onClick={() => void submit()}><PenLine /> {busy ? t("writing.reviewing") : t("writing.review")}</button>
            </span>
          </div>
          {checked && <TextCheck text={checked} lang={track.language} level={level} onApply={(next) => { setText(next); setChecked(next); }} />}
          {error && <p className="note err">{error}</p>}
        </div>
      ) : (
        <>
          <div className="card hstack" style={{ gap: 20 }}>
            <svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label={`${review.score} / 100`}>
              <circle cx="42" cy="42" r="34" fill="none" stroke="var(--fill-2)" strokeWidth="9" />
              <circle cx="42" cy="42" r="34" fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(review.score / 100) * C} ${C}`} transform="rotate(-90 42 42)" />
              <text x="42" y="48" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--label)">{review.score}</text>
            </svg>
            <p className="selectable" style={{ flex: 1, margin: 0 }}>{review.summary}</p>
          </div>
          <h3 className="section">{t("writing.corrected")}</h3>
          <div className="passage"><Markup text={review.corrected} /></div>
          {review.errors.length > 0 && (
            <>
              <h3 className="section">{t("writing.mistakes", { count: review.errors.length })}</h3>
              <div className="group">
                {review.errors.map((e, i) => (
                  <div className="row selectable" key={i} style={{ alignItems: "flex-start" }}>
                    <span className="badge">{t(`writing.type.${e.type}`)}</span>
                    <div className="grow"><s className="jp">{e.original}</s> → <b className="jp"><Markup text={e.corrected} /></b><small>{e.note}</small></div>
                  </div>
                ))}
              </div>
            </>
          )}
          {review.better.length > 0 && (
            <>
              <h3 className="section">{t("writing.better")}</h3>
              <div className="group">{review.better.map((b, i) => <div className="row jp selectable" key={i}><Markup text={b} /></div>)}</div>
            </>
          )}
          <div className="hstack" style={{ marginTop: 16 }}>
            <button type="button" className="btn bordered" onClick={() => setReview(null)}><RotateCcw /> {t("writing.edit")}</button>
            <button type="button" className="btn prominent" onClick={() => { setReview(null); setText(""); }}>{t("writing.new")}</button>
          </div>
        </>
      )}
    </div>
  );
}
