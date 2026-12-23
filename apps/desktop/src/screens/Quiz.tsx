import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, CircleCheck, Leaf, ListChecks, RotateCcw, Sparkles } from "lucide-react";
import { QuestionView } from "../components/QuestionView";
import { Markup } from "../components/Markup";
import { buildFromBank, weakBoost } from "../lib/quizBuilder";
import { store, type BankSet } from "../lib/store";
import { topUpBank, type TopUp } from "../lib/live";
import { levelLabel, readingSections, sectionLabel, sectionOf, typeLabel, useTrack } from "../lib/track";

type Phase = { kind: "setup" } | { kind: "preparing"; note: string } | { kind: "run"; sets: BankSet[]; runId: number; notice: string; resume?: Saved } | { kind: "done"; sets: BankSet[]; answers: Answer[] };
interface Answer { setUid: string; q: number; choice: number | null; correct: boolean }
/** A quiz in progress, kept so it can be resumed after leaving the screen or the app. */
interface Saved { exam: string; level: string; drill: boolean; setIds: string[]; n: number; runId: number; i: number; answers: Answer[] }
const SAVED = "quizInProgress";

export function Quiz({ drill = false, onPlacement }: { drill?: boolean; onPlacement?: () => void }) {
  const { t } = useTranslation();
  const { track, profile, level, setLevel } = useTrack();
  const READING_SECTIONS = useMemo(() => readingSections(profile), [profile]);
  const [phase, setPhase] = useState<Phase>({ kind: "setup" });
  const [bankSize, setBankSize] = useState(0);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);
  useEffect(() => {
    void store.getSetting<Saved | null>(SAVED).then((s) => setSaved(s && s.exam === track.exam && s.level === level && s.drill === drill ? s : null));
  }, [track, level, drill, phase.kind]);

  const resume = async (s: Saved) => {
    const byId = new Map((await store.sets(s.exam, s.level)).map((x) => [x.id, x]));
    const sets = s.setIds.map((id) => byId.get(id));
    if (sets.some((x) => !x)) {
      await store.setSetting(SAVED, null);
      setSaved(null);
      return;
    }
    setPhase({ kind: "run", sets: sets as BankSet[], runId: s.runId, notice: "", resume: s });
  };

  useEffect(() => {
    void store.sets(track.exam, level).then((b) => setBankSize(b.filter((s) => READING_SECTIONS.includes(sectionOf(profile, s.type))).length));
  }, [track, profile, level, phase.kind, READING_SECTIONS]);

  const start = useCallback(async () => {
    setMessage("");
    setPhase({ kind: "preparing", note: t("quiz.preparing") });
    const top: TopUp = await topUpBank({ track, level, sections: READING_SECTIONS, onProgress: (note) => setPhase({ kind: "preparing", note }) });
    const bank = await store.sets(track.exam, level);
    const boost = drill ? weakBoost((await store.typeStats()).filter((x) => x.level === level)) : undefined;
    const built = buildFromBank({ profile, level, bank, seen: await store.answeredCounts(), n: 10, sections: READING_SECTIONS, boost });
    if (!built.sets.length) {
      setPhase({ kind: "setup" });
      setMessage(top.message ?? t("quiz.noQuestions"));
      return;
    }
    const notice = built.questions < 10 ? [t("quiz.short", { have: built.questions, want: 10 }), top.message ?? ""].filter(Boolean).join(" ") : "";
    const runId = await store.startRun(drill ? "drill" : "quiz", track.exam, level, built.questions);
    await store.setSetting(SAVED, { exam: track.exam, level, drill, setIds: built.sets.map((s) => s.id), n: built.questions, runId, i: 0, answers: [] } satisfies Saved);
    setPhase({ kind: "run", sets: built.sets, runId, notice });
  }, [track, profile, level, t, drill, READING_SECTIONS]);

  if (phase.kind === "setup" || phase.kind === "preparing") {
    return (
      <div className="page-inner">
        <h1 className="title">{drill ? t("drill.title") : t("quiz.title")}</h1>
        <p className="subtitle">{drill ? t("drill.sub") : t("quiz.sub", { exam: profile.name })}</p>
        <div className="card vstack">
          <div className="spread">
            <div className="segmented" role="tablist" aria-label={t("quiz.level")}>
              {profile.levels.map((l) => (
                <button key={l} type="button" className={l === level ? "on" : ""} title={levelLabel(profile, l)} onClick={() => setLevel(l)}>{l}</button>
              ))}
            </div>
            <span className="note">{t("quiz.bank", { count: bankSize })}</span>
          </div>
          <div className="group">
            <div className="row"><span className="ico" style={{ background: "var(--accent)" }}><ListChecks /></span><div className="grow">{t("quiz.ruleTypes", { exam: profile.name })}<small className="jp">{profile.types.filter((x) => READING_SECTIONS.includes(x.section) && level in x.levels).map((x) => x.label).join(" · ")}</small></div></div>
            <div className="row"><span className="ico" style={{ background: "var(--blue)" }}><Sparkles /></span><div className="grow">{t("quiz.ruleWhy")}<small>{t("quiz.ruleWhySub")}</small></div></div>
          </div>
          <div className="hstack">
            <button type="button" className="btn prominent lg" onClick={() => void start()} disabled={phase.kind === "preparing"}>
              {phase.kind === "preparing" ? phase.note : <>{t("quiz.start")} <ArrowRight /></>}
            </button>
            {saved && phase.kind === "setup" && (
              <button type="button" className="btn bordered lg" onClick={() => void resume(saved)}>
                <RotateCcw /> {t("quiz.resume", { i: saved.i + 1, n: saved.n })}
              </button>
            )}
          </div>
          {message && <p className="note err">{message}</p>}
          {onPlacement && !drill && <button type="button" className="btn" style={{ alignSelf: "flex-start", color: "var(--accent)", padding: 0, maxWidth: "100%", whiteSpace: "normal", height: "auto", textAlign: "left" }} onClick={onPlacement}>{t("quiz.placementLink")}</button>}
        </div>
      </div>
    );
  }
  if (phase.kind === "run") return <Session sets={phase.sets} runId={phase.runId} notice={phase.notice} resume={phase.resume} onDone={(answers) => setPhase(answers.length ? { kind: "done", sets: phase.sets, answers } : { kind: "setup" })} />;
  return <Results sets={phase.sets} answers={phase.answers} level={level} onAgain={() => setPhase({ kind: "setup" })} />;
}

function Session({ sets, runId, notice, resume, onDone }: { sets: BankSet[]; runId: number; notice: string; resume?: Saved; onDone: (a: Answer[]) => void }) {
  const { t } = useTranslation();
  const flat = useMemo(() => sets.flatMap((s) => s.questions.map((_, q) => ({ set: s, q }))), [sets]);
  const [i, setI] = useState(resume?.i ?? 0);
  const [chosen, setChosen] = useState<number | null>(resume?.answers[resume.i]?.choice ?? null);
  const [answers, setAnswers] = useState<Answer[]>(resume?.answers ?? []);
  // keep the saved copy in step so the quiz can be resumed later
  useEffect(() => {
    void store.getSetting<Saved | null>(SAVED).then((s) => { if (s && s.runId === runId) void store.setSetting(SAVED, { ...s, i, answers }); });
  }, [i, answers, runId]);
  const finish = useCallback((a: Answer[]) => {
    void store.finishRun(runId);
    void store.setSetting(SAVED, null);
    onDone(a);
  }, [runId, onDone]);
  const [shownAt, setShownAt] = useState(() => Date.now());
  const cur = flat[i]!;
  const revealed = chosen !== null;

  const pick = useCallback((c: number) => {
    if (chosen !== null) return;
    setChosen(c);
    const correct = c === cur.set.questions[cur.q]!.answer;
    setAnswers((a) => [...a, { setUid: cur.set.id, q: cur.q, choice: c, correct }]);
    void store.saveAnswer(runId, { setUid: cur.set.id, qIndex: cur.q, choice: c, correct, ms: Date.now() - shownAt });
  }, [chosen, cur, runId, shownAt]);

  const next = useCallback(() => {
    if (i + 1 >= flat.length) {
      finish(answers);
    } else {
      setI(i + 1);
      setChosen(null);
      setShownAt(Date.now());
    }
  }, [i, flat.length, finish, answers]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Enter" && revealed) next(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, next]);

  const { profile } = useTrack();
  const section = { label: sectionLabel(profile, sectionOf(profile, cur.set.type)) };
  return (
    <div className="page-inner">
      {notice && i === 0 && <p className="notice">{notice}</p>}
      <div className="q-head">
        <span>{t("quiz.progress", { i: i + 1, n: flat.length })}</span>·<span className="jp">{section.label} · {typeLabel(profile, cur.set.type)}</span>
        {cur.set.source === "live" && <span className="badge live">{t("quiz.live")}</span>}
        {cur.set.source === "sample" && <span className="badge">{t("quiz.sample")}</span>}
        <button type="button" className="btn" style={{ marginLeft: "auto", height: 24, fontSize: 12 }} onClick={() => finish(answers)}>{t("quiz.end")}</button>
      </div>
      <div className="q-progress"><i style={{ width: `${((i + (revealed ? 1 : 0)) / flat.length) * 100}%` }} /></div>
      <QuestionView set={cur.set} qIndex={cur.q} chosen={chosen} revealed={revealed} onPick={pick} />
      {revealed && (
        <div className="hstack" style={{ marginTop: 18 }}>
          <button type="button" className="btn prominent lg" onClick={next}>{i + 1 >= flat.length ? t("quiz.finish") : t("quiz.next")} <ArrowRight /></button>
          <span className="note">{t("quiz.enter")}</span>
        </div>
      )}
    </div>
  );
}

/** 文の組み立て: the sentence with every slot filled in the correct order. */
function orderedSentence(prompt: string, options: string[], order: number[]): string {
  let k = 0;
  return prompt.replace(/＿＿|★/g, () => options[order[k++]!] ?? "");
}

function Results({ sets, answers, level, onAgain }: { sets: BankSet[]; answers: Answer[]; level: string; onAgain: () => void }) {
  const { t } = useTranslation();
  const { profile } = useTrack();
  const label = (id: string) => typeLabel(profile, id);
  const [added, setAdded] = useState<number | null>(null);
  const right = answers.filter((a) => a.correct).length;
  const pct = answers.length ? right / answers.length : 0;
  const C = 2 * Math.PI * 50;
  const missed = answers.filter((a) => !a.correct);

  const addMissed = async () => {
    let n = 0;
    for (const a of missed) {
      const set = sets.find((s) => s.id === a.setUid)!;
      const q = set.questions[a.q]!;
      const word = q.dictionaryForm?.word ?? set.itemRefs[0] ?? q.options[q.answer]!;
      if (await store.addReview(word, q.dictionaryForm?.reading ?? null, q.prompt, q.explanations[q.answer]!)) n++;
    }
    setAdded(n);
  };

  return (
    <div className="page-inner">
      <div className="card hstack" style={{ gap: 24 }}>
        <svg className="score-ring" viewBox="0 0 120 120" role="img" aria-label={`${right} / ${answers.length}`}>
          <circle cx="60" cy="60" r="50" fill="none" stroke="var(--fill-2)" strokeWidth="12" />
          <circle cx="60" cy="60" r="50" fill="none" stroke="var(--accent)" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${pct * C} ${C}`} transform="rotate(-90 60 60)" />
          <text x="60" y="68" textAnchor="middle" fontSize="26" fontWeight="700" fill="var(--label)">{right}/{answers.length}</text>
        </svg>
        <div className="vstack" style={{ flex: 1, gap: 8 }}>
          <h1 className="title">{pct >= 0.8 ? t("results.great") : pct >= 0.5 ? t("results.good") : t("results.keep")}</h1>
          <p className="subtitle" style={{ margin: 0 }}>{t("results.sub", { level, exam: profile.name })}</p>
          <div className="hstack">
            {missed.length > 0 && (
              <button type="button" className="btn bordered" onClick={() => void addMissed()} disabled={added !== null}>
                <Leaf /> {added === null ? t("results.addMissed", { count: missed.length }) : t("results.added", { count: added }) + (added < missed.length ? ` ${t("results.alreadyThere", { count: missed.length - added })}` : "")}
              </button>
            )}
            <button type="button" className="btn prominent" onClick={onAgain}><RotateCcw /> {t("results.again")}</button>
          </div>
        </div>
      </div>
      <h3 className="section">{t("results.questions")}</h3>
      <div className="group results">
        <table>
          <thead><tr><th>#</th><th>{t("results.type")}</th><th>{t("results.question")}</th><th>{t("results.yours")}</th></tr></thead>
          <tbody>
            {answers.map((a, i) => {
              const set = sets.find((s) => s.id === a.setUid)!;
              const q = set.questions[a.q]!;
              return (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td className="jp" style={{ whiteSpace: "nowrap" }}>{label(set.type)}</td>
                  <td className="jp">{q.blank != null ? <>{t("quiz.blankPrompt")} <span className="nblank">{q.blank}</span></> : <Markup text={q.correctOrder ? orderedSentence(q.prompt, q.options, q.correctOrder) : q.prompt} />}</td>
                  <td className="jp">{a.correct ? <CircleCheck size={15} color="var(--accent)" /> : "✗"} <Markup text={a.choice !== null ? q.options[a.choice]! : "—"} />{!a.correct && <span className="note"> → <Markup text={q.options[q.answer]!} /></span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
