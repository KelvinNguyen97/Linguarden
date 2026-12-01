import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BookOpenText, Plus, RefreshCw } from "lucide-react";
import { GradedReading, checkReading, readingPrompt, runSkill } from "@linguarden/content";
import type { QuestionSet } from "@linguarden/core";
import { Markup } from "../components/Markup";
import { QuestionView } from "../components/QuestionView";
import { aiErrorMessage } from "../lib/live";
import { skillContext, withAi } from "../lib/skill";
import { store } from "../lib/store";
import { useTrack } from "../lib/track";
import { useAiReady } from "../lib/useAi";

const TOPICS = ["daily_life", "travel", "food", "work", "nature", "culture"] as const;

export function Reading({ onSettings }: { onSettings?: () => void }) {
  const { t } = useTranslation();
  const ready = useAiReady();
  const { track, level } = useTrack();
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [r, setR] = useState<GradedReading | null>(null);
  const [chosen, setChosen] = useState<(number | null)[]>([]);
  const [added, setAdded] = useState<Set<string>>(new Set());

  const generate = async () => {
    setBusy(true);
    setError("");
    try {
      const ctx = await skillContext(track, level);
      const known = (await store.allReviews()).map((x) => x.word);
      const out = await withAi((llm) => runSkill(llm, readingPrompt(ctx, { topic: t(`reading.topic.${topic}`), knownWords: known }), GradedReading, (x) => checkReading(x, track.language)));
      setR(out);
      setChosen(out.questions.map(() => null));
    } catch (e) {
      setError(aiErrorMessage(e));
    }
    setBusy(false);
  };

  const plant = async (w: { word: string; reading?: string; meaning: string }) => {
    if (await store.addReview(w.word, w.reading ?? null, r?.title ?? w.word, w.meaning)) setAdded((s) => new Set(s).add(w.word));
  };

  const asSet = (q: GradedReading["questions"][number]): QuestionSet => ({ exam: track.exam, level, type: "graded_reading", stimulus: null, questions: [q], itemRefs: [] });

  return (
    <div className="page-inner">
      <h1 className="title">{t("reading.title")}</h1>
      <p className="subtitle">{t("reading.sub", { language: track.languageName, level })}</p>
      {ready === false && <p className="notice">{t("reading.needsAi")} {onSettings && <button type="button" className="btn link" onClick={onSettings}>{t("side.choose")}</button>}</p>}
      <div className="card spread">
        <div className="chips">
          {TOPICS.map((k) => <button key={k} type="button" className={`chip${topic === k ? " on" : ""}`} onClick={() => setTopic(k)}>{t(`reading.topic.${k}`)}</button>)}
        </div>
        <button type="button" className="btn prominent" disabled={busy || ready === false} onClick={() => void generate()}>
          {r ? <RefreshCw /> : <BookOpenText />} {busy ? t("reading.writing") : r ? t("reading.another") : t("reading.generate")}
        </button>
      </div>
      {error && <p className="note err">{error}</p>}
      {r && (
        <>
          <h3 className="section">{r.title}</h3>
          <div className="passage"><Markup text={r.text} /></div>
          <h3 className="section">{t("reading.glossary")}</h3>
          <div className="chips">
            {r.glossary.map((w) => (
              <button key={w.word} type="button" className="chip" disabled={added.has(w.word)} onClick={() => void plant(w)} title={t("tutor.plant")}>
                <span className="jp">{w.word}</span>{w.reading && <small className="jp">{w.reading}</small>} <small>{w.meaning}</small> {added.has(w.word) ? "✓" : <Plus size={12} />}
              </button>
            ))}
          </div>
          <h3 className="section">{t("reading.questions")}</h3>
          <div className="vstack">
            {r.questions.map((q, i) => (
              <div className="card" key={i}>
                <QuestionView set={asSet(q)} qIndex={0} chosen={chosen[i] ?? null} revealed={chosen[i] !== null && chosen[i] !== undefined}
                  keyboard={false} onPick={(c) => setChosen((arr) => arr.map((x, j) => (j === i && x === null ? c : x)))} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
