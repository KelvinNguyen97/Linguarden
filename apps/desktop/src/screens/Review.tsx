import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Leaf, PartyPopper, Sparkles } from "lucide-react";
import { MemoryAid, memoryAidPrompt, runSkill } from "@linguarden/content";
import { aiErrorMessage } from "../lib/live";
import { skillContext, withAi } from "../lib/skill";
import { useTrack } from "../lib/track";
import { createScheduler, formatInterval, type ReviewGrade } from "@linguarden/core";
import { Markup } from "../components/Markup";
import { store, type ReviewCard } from "../lib/store";

const GRADES: ReviewGrade[] = ["again", "hard", "good", "easy"];

export function Review({ onChange }: { onChange: () => void }) {
  const { t } = useTranslation();
  const scheduler = useMemo(() => createScheduler(), []);
  const [queue, setQueue] = useState<ReviewCard[] | null>(null);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const { track, level } = useTrack();
  const [aid, setAid] = useState<MemoryAid | string | null>(null);
  const [aidBusy, setAidBusy] = useState(false);

  useEffect(() => {
    void store.dueReviews(new Date()).then(setQueue);
  }, []);

  const card = queue?.[0];
  const preview = card ? scheduler.preview(card.card) : null;

  const grade = async (g: ReviewGrade) => {
    if (!card) return;
    const next = scheduler.review(card.card, g);
    await store.saveReview(card.id, next, g);
    setDone((d) => d + 1);
    setShown(false);
    setAid(null);
    setQueue((q) => {
      const rest = q!.slice(1);
      return g === "again" ? [...rest, { ...card, card: next }] : rest;
    });
    onChange();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!card) return;
      if (!shown && (e.key === " " || e.key === "Enter")) setShown(true);
      else if (shown && ["1", "2", "3", "4"].includes(e.key)) void grade(GRADES[Number(e.key) - 1]!);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (queue === null) return null;
  if (!card) {
    return (
      <div className="page-inner">
        <h1 className="title">{t("review.title")}</h1>
        <div className="card empty">
          {done ? <PartyPopper /> : <Leaf />}
          <p>{done ? t("review.allDone", { count: done }) : t("review.none")}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="page-inner">
      <h1 className="title">{t("review.title")}</h1>
      <p className="subtitle">{t("review.left", { count: queue.length })}</p>
      <div className="card flash">
        <div className="word">{card.word}</div>
        {shown ? (
          <div className="vstack selectable" style={{ marginTop: 12 }}>
            {card.reading && <div className="jp" style={{ fontSize: 22, color: "var(--accent)" }}>{card.reading}</div>}
            <div className="jp" style={{ fontSize: 17 }}><Markup text={card.context} /></div>
            <div className="note">{card.note}</div>
            {aid === null && (
              <button type="button" className="btn bordered" style={{ alignSelf: "center" }} disabled={aidBusy} onClick={async () => {
                setAidBusy(true);
                const key = `aid:${track.language}:${card.word}`;
                const cached = await store.getSetting<MemoryAid>(key);
                if (cached) setAid(cached);
                else {
                  try {
                    const ctx = await skillContext(track, level);
                    const out = await withAi((llm) => runSkill(llm, memoryAidPrompt(ctx, { word: card.word, reading: card.reading, context: card.context }), MemoryAid));
                    await store.setSetting(key, out);
                    setAid(out);
                  } catch (e) {
                    setAid(aiErrorMessage(e));
                  }
                }
                setAidBusy(false);
              }}><Sparkles /> {aidBusy ? "…" : t("review.memoryAid")}</button>
            )}
            {typeof aid === "string" && <p className="note err">{aid}</p>}
            {aid && typeof aid === "object" && (
              <div className="explain" style={{ textAlign: "left" }}>
                <b><Markup text={aid.mnemonic} /></b>
                <ul className="why" style={{ marginTop: 8 }}>{aid.examples.map((x, i) => <li key={i}><span>•</span><span><span className="jp"><Markup text={x.sentence} /></span><br /><span className="note">{x.translation}</span></span></li>)}</ul>
              </div>
            )}
          </div>
        ) : (
          <button type="button" className="btn bordered lg" style={{ marginTop: 18 }} onClick={() => setShown(true)}>{t("review.show")}</button>
        )}
      </div>
      {shown && preview && (
        <div className="grades">
          {GRADES.map((g, i) => (
            <button key={g} type="button" onClick={() => void grade(g)}>
              <b>{t(`review.${g}`)}</b>
              <span>{i + 1} · {formatInterval(new Date(), preview[g])}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
