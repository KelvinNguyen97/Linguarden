import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, CircleCheck, CircleDashed, CircleX, Clock, Headphones, Play, Trophy } from "lucide-react";
import type { ExamProfile, Stimulus } from "@linguarden/core";
import { Markup } from "../components/Markup";
import { QuestionView, Why } from "../components/QuestionView";
import { buildFromBank } from "../lib/quizBuilder";
import { layoutFor, miniLayout, scoreMock, suggestLevel, type MockLayout, type MockScore } from "../lib/mock";
import { levelLabel, readingSections, sectionOf, typeLabel, useTrack } from "../lib/track";
import { speak, stopSpeaking } from "../lib/speech";
import { store, type BankSet, type RunKind } from "../lib/store";
import { topUpBank } from "../lib/live";

export interface ExamItem {
  set: BankSet;
  q: number;
  section: string;
}
export interface ExamPart {
  label: string;
  minutes: number;
  items: ExamItem[];
}
export interface ExamAnswer extends ExamItem {
  choice: number | null;
  correct: boolean;
}

const flatten = (profile: ExamProfile, sets: BankSet[]): ExamItem[] => sets.flatMap((s) => s.questions.map((_, q) => ({ set: s, q, section: sectionOf(profile, s.type) })));

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  return `${m}:${String(sec % 60).padStart(2, "0")}`;
}

/** Listening in exam mode: played once, script hidden. */
function ExamListening({ item, chosen, onPick }: { item: ExamItem; chosen: number | null; onPick: (c: number) => void }) {
  const { t } = useTranslation();
  const { track } = useTrack();
  const d = item.set.stimulus as Extract<Stimulus, { kind: "dialogue" }>;
  const q = item.set.questions[item.q]!;
  const [played, setPlayed] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => stopSpeaking(), []);
  const play = async () => {
    setPlayed(true);
    setPlaying(true);
    const lines = [{ speaker: "N", text: d.situation }, { speaker: "N", text: d.question }, ...d.lines.map(([speaker, text]) => ({ speaker, text }))];
    if (d.spokenOptions) q.options.forEach((o, i) => lines.push({ speaker: "N", text: `${i + 1}、${o}` }));
    else lines.push({ speaker: "N", text: d.question });
    try { await speak(lines, { lang: track.language }); } catch { /* no speech engine */ }
    setPlaying(false);
  };
  return (
    <>
      <div className="stage glass">
        <Headphones size={28} color="var(--accent)" />
        <div className="vstack" style={{ alignItems: "center", gap: 6 }}>
          <div className={`wave${playing ? " on" : ""}`}>{Array.from({ length: 14 }, (_, k) => <i key={k} style={{ animationDelay: `${k * 0.07}s` }} />)}</div>
          <span className="note">{played ? t("exam.playedOnce") : t("exam.playOnce")}</span>
        </div>
        <button type="button" className="btn prominent" disabled={played} onClick={() => void play()}><Play /> {t("listening.play")}</button>
      </div>
      <div className={`options${d.spokenOptions ? "" : " single"}`} style={{ marginTop: 14 }}>
        {q.options.map((o, k) => (
          <button key={k} type="button" className={`opt${chosen === k ? " picked" : ""}`} onClick={() => onPick(k)}>
            <kbd>{k + 1}</kbd>{d.spokenOptions ? "" : <Markup text={o} />}
          </button>
        ))}
      </div>
    </>
  );
}

/** Runs timed parts without feedback; answers can be changed until the part ends. */
export function ExamRunner({ parts, notice, onFinish }: { parts: ExamPart[]; notice?: string; onFinish: (answers: ExamAnswer[]) => void }) {
  const { t } = useTranslation();
  const [p, setP] = useState(0);
  const [i, setI] = useState(0);
  const [choices, setChoices] = useState<Map<string, number>>(new Map());
  const [left, setLeft] = useState(parts[0]!.minutes * 60);
  const [confirming, setConfirming] = useState(false);
  const choicesRef = useRef(choices);
  choicesRef.current = choices;
  const part = parts[p]!;
  const item = part.items[i]!;
  const key = (it: ExamItem) => `${it.set.id}#${it.q}`;

  const finishAll = useCallback(() => {
    stopSpeaking();
    const all = parts.flatMap((pp) => pp.items).map((it) => {
      const c = choicesRef.current.get(key(it)) ?? null;
      return { ...it, choice: c, correct: c === it.set.questions[it.q]!.answer };
    });
    onFinish(all);
  }, [parts, onFinish]);

  const nextPart = useCallback(() => {
    stopSpeaking();
    if (p + 1 >= parts.length) return finishAll();
    setP(p + 1);
    setI(0);
    setConfirming(false);
    setLeft(parts[p + 1]!.minutes * 60);
  }, [p, parts, finishAll]);

  useEffect(() => {
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [p]);
  useEffect(() => {
    if (left <= 0) nextPart();
  }, [left, nextPart]);

  const pick = useCallback((c: number) => setChoices((m) => new Map(m).set(key(item), c)), [item]);
  const answered = part.items.filter((it) => choices.has(key(it))).length;
  const chosen = choices.get(key(item)) ?? null;
  const listening = item.section === "listening";

  const unanswered = part.items.length - answered;
  const finishClick = () => {
    if (unanswered > 0 && !confirming) return setConfirming(true);
    nextPart();
  };

  return (
    <div className="page-inner">
      {notice && i === 0 && <p className="notice">{notice}</p>}
      <div className="spread" style={{ marginBottom: 10 }}>
        <div className="q-head" style={{ margin: 0 }}>
          <span className="jp">{part.label}</span>·<span>{t("exam.partOf", { p: p + 1, n: parts.length })}</span>·<span>{t("quiz.progress", { i: i + 1, n: part.items.length })}</span>
        </div>
        <span className={`badge ${left < 60 ? "bad" : ""}`} style={{ fontSize: 13, padding: "4px 10px" }}><Clock size={12} /> {fmt(Math.max(0, left))}</span>
      </div>
      <div className="q-progress"><i style={{ width: `${(answered / part.items.length) * 100}%` }} /></div>
      {listening ? (
        <ExamListening key={key(item)} item={item} chosen={chosen} onPick={pick} />
      ) : (
        <QuestionView key={key(item)} set={item.set} qIndex={item.q} chosen={chosen} revealed={false} onPick={pick} />
      )}
      <div className="spread" style={{ marginTop: 18 }}>
        <div className="hstack">
          <button type="button" className="btn bordered" disabled={i === 0 || listening} onClick={() => setI(i - 1)}><ArrowLeft /> {t("exam.back")}</button>
          {i + 1 < part.items.length && <button type="button" className="btn prominent" onClick={() => { stopSpeaking(); setI(i + 1); }}>{t("quiz.next")} <ArrowRight /></button>}
        </div>
        <button type="button" className={`btn ${i + 1 >= part.items.length || confirming ? "prominent" : "bordered"}`} onClick={finishClick}>
          {confirming ? t("exam.confirmFinish") : p + 1 >= parts.length ? t("exam.finish") : t("exam.nextPart")} ({answered}/{part.items.length})
        </button>
      </div>
      {confirming && <p className="note" style={{ textAlign: "right" }}>{t("exam.unanswered", { count: unanswered })}</p>}
    </div>
  );
}

function Review({ answers }: { answers: ExamAnswer[] }) {
  const { t } = useTranslation();
  const { profile } = useTrack();
  return (
    <>
      <h3 className="section">{t("exam.reviewAnswers")}</h3>
      <div className="group">
        {answers.map((a, k) => {
          const q = a.set.questions[a.q]!;
          return (
            <details key={k} className="row" style={{ display: "block" }}>
              <summary className="hstack" style={{ cursor: "pointer", listStyle: "none" }}>
                {a.correct ? <CircleCheck size={16} color="var(--accent)" /> : a.choice === null ? <CircleDashed size={16} color="var(--label-3)" aria-label={t("exam.skipped")} /> : <CircleX size={16} color="var(--red)" />}
                <span className="jp" style={{ flex: 1 }}>{k + 1}. {typeLabel(profile, a.set.type)} · {q.blank != null ? <>{t("quiz.blankPrompt", { n: q.blank })} <span className="nblank">{q.blank}</span></> : <Markup text={q.prompt.slice(0, 60)} />}{a.choice === null && <span className="note"> · {t("exam.skipped")}</span>}</span>
              </summary>
              <Why q={q} chosen={a.choice} />
            </details>
          );
        })}
      </div>
    </>
  );
}

async function record(kind: RunKind, exam: string, level: string, all: ExamAnswer[]) {
  // skipped questions say nothing about the learner: keep them out of Progress and "questions answered"
  const answers = all.filter((a) => a.choice !== null);
  const runId = await store.startRun(kind, exam, level, answers.length);
  for (const a of answers) await store.saveAnswer(runId, { setUid: a.set.id, qIndex: a.q, choice: a.choice, correct: a.correct, ms: 0 });
  await store.finishRun(runId);
}

// ------------------------------------------------------------------ Mock exam

export function MockExam() {
  const { t } = useTranslation();
  const { track, profile, level, setLevel } = useTrack();
  const [size, setSize] = useState<"mini" | "full">("mini");
  const [phase, setPhase] = useState<"setup" | "run" | "done">("setup");
  const [parts, setParts] = useState<ExamPart[]>([]);
  const [answers, setAnswers] = useState<ExamAnswer[]>([]);
  const [score, setScore] = useState<MockScore | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");
  const [short, setShort] = useState<{ have: number; want: number } | null>(null);
  const base = useMemo(() => layoutFor(profile, level), [profile, level]);
  const layout: MockLayout = useMemo(() => (size === "mini" ? miniLayout(base) : base), [size, base]);

  const start = async () => {
    setNote("");
    setBusy(t("quiz.preparing"));
    const msgs: string[] = [];
    for (const part of layout.parts) {
      const top = await topUpBank({ track, level, sections: part.sections, want: part.questions, maxNew: 2, onProgress: setBusy });
      if (top.message) msgs.push(top.message);
    }
    const bank = await store.sets(track.exam, level);
    const seen = await store.answeredCounts();
    const used = new Set<string>();
    const built: ExamPart[] = layout.parts.map((part) => {
      const r = buildFromBank({ profile, level, bank: bank.filter((s) => !used.has(s.id)), seen, n: part.questions, sections: part.sections });
      r.sets.forEach((s) => used.add(s.id));
      return { label: part.label, minutes: part.minutes, items: flatten(profile, r.sets) };
    }).filter((p) => p.items.length > 0);
    setBusy(null);
    const have = built.reduce((n, p) => n + p.items.length, 0);
    const want = layout.parts.reduce((n, p) => n + p.questions, 0);
    if (!have) return setNote(msgs[0] ?? t("quiz.noQuestions"));
    setShort(have < want ? { have, want } : null);
    setNotice(have < want ? [t("exam.short", { have, want }), msgs[0] ?? ""].filter(Boolean).join(" ") : "");
    setParts(built);
    setPhase("run");
  };

  if (phase === "run") {
    return <ExamRunner parts={parts} notice={notice} onFinish={(a) => { setAnswers(a); setScore(scoreMock(layout, a)); setPhase("done"); void record("mock", track.exam, level, a); }} />;
  }
  if (phase === "done" && score) {
    return (
      <div className="page-inner">
        <div className="card hstack" style={{ gap: 20 }}>
          <Trophy size={44} color={score.passed === false ? "var(--orange)" : "var(--accent)"} />
          <div className="vstack" style={{ gap: 4, flex: 1 }}>
            <h1 className="title">{score.passed === null ? t("exam.scoreTitle") : score.passed ? t("exam.passLikely") : t("exam.notYet")}</h1>
            <p className="subtitle" style={{ margin: 0 }}>{score.passTotal === null ? t("exam.totalNoPass", { total: score.total, max: score.max, exam: profile.name, level: levelLabel(profile, level) }) : t("exam.total", { total: score.total, pass: score.passTotal, level })}</p>
          </div>
        </div>
        {short && <p className="notice">{t("exam.shortResult", short)}</p>}
        <h3 className="section">{t("exam.sections")}</h3>
        <div className="group">
          {score.groups.map((g) => (
            <div className="row" key={g.group.id}>
              <div className="grow jp" style={{ flex: "0 0 42%" }}>{g.group.label}<small>{t("exam.correctOf", { c: g.correct, n: g.answered })}</small></div>
              <div className="meter" style={{ flex: 1 }}><i style={{ width: `${(g.score / g.group.max) * 100}%`, background: score.passTotal === null || g.passed ? "var(--accent)" : "var(--red)" }} /></div>
              <b style={{ width: 70, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{g.score}/{g.group.max}</b>
            </div>
          ))}
        </div>
        <p className="note">{profile.id === "jlpt" ? t("exam.disclaimer") : profile.id === "toeic" ? t("exam.disclaimerToeic") : t("exam.disclaimerGeneric")}</p>
        <Review answers={answers} />
        <div className="hstack" style={{ marginTop: 16 }}><button type="button" className="btn prominent" onClick={() => setPhase("setup")}>{t("exam.again")}</button></div>
      </div>
    );
  }
  return (
    <div className="page-inner">
      <h1 className="title">{t("exam.title")}</h1>
      <p className="subtitle">{t("exam.sub", { exam: profile.name })}</p>
      <div className="card vstack">
        <div className="spread">
          <div className="segmented" aria-label={t("quiz.level")}>
            {profile.levels.map((l) => <button key={l} type="button" className={l === level ? "on" : ""} title={levelLabel(profile, l)} onClick={() => setLevel(l)}>{l}</button>)}
          </div>
          <div className="segmented">
            {(["mini", "full"] as const).map((s) => <button key={s} type="button" className={s === size ? "on" : ""} onClick={() => setSize(s)}>{t(`exam.${s}`)}</button>)}
          </div>
        </div>
        <div className="group">
          {layout.parts.map((p) => (
            <div className="row" key={p.id}>
              <span className="ico" style={{ background: p.sections.includes("listening") ? "var(--blue)" : "var(--accent)" }}>{p.sections.includes("listening") ? <Headphones /> : <Clock />}</span>
              <div className="grow jp">{p.label}<small>{t("exam.partInfo", { q: p.questions, m: p.minutes })}</small></div>
            </div>
          ))}
        </div>
        <p className="note">{t("exam.rules")}</p>
        <div className="hstack"><button type="button" className="btn prominent lg" disabled={!!busy} onClick={() => void start()}>{busy ?? <>{t("exam.start")} <ArrowRight /></>}</button></div>
        {note && <p className="note err">{note}</p>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Placement test

export function Placement({ done }: { done: () => void }) {
  const { t } = useTranslation();
  const { track, profile, setLevel: onLevel } = useTrack();
  const [parts, setParts] = useState<ExamPart[] | null>(null);
  const [result, setResult] = useState<{ level: string; acc: Record<string, { answered: number; correct: number }> } | null>(null);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");
  const levels = profile.levels.slice(0, 2);
  const PER_LEVEL = 6;

  const start = async () => {
    const items: ExamItem[] = [];
    const seen = await store.answeredCounts();
    for (const level of levels) {
      // least-seen questions come first, so known answers inflate the estimate as little as possible
      const r = buildFromBank({ profile, level, bank: await store.sets(track.exam, level), seen, n: PER_LEVEL, sections: readingSections(profile) });
      items.push(...flatten(profile, r.sets));
    }
    if (!items.length) return setNote(t("quiz.noQuestions"));
    const want = PER_LEVEL * levels.length;
    setNotice(items.length < want ? t("quiz.short", { have: items.length, want }) : "");
    setParts([{ label: t("placement.title"), minutes: 15, items }]);
  };

  if (result) {
    const judged = Object.values(result.acc).some((a) => a.answered >= 3);
    return (
      <div className="page-inner">
        <h1 className="title">{judged ? t("placement.result", { level: result.level }) : t("placement.noResult")}</h1>
        {!judged && <p className="subtitle">{t("placement.noResultSub", { level: levelLabel(profile, result.level) })}</p>}
        <div className="group">
          {Object.entries(result.acc).map(([l, a]) => (
            <div className="row" key={l}><div className="grow">{levelLabel(profile, l)}<small>{a.answered < 3 ? t("placement.tooFew") : ""}</small></div><b>{a.correct}/{a.answered}</b></div>
          ))}
        </div>
        <div className="hstack" style={{ marginTop: 16 }}>
          <button type="button" className="btn prominent" onClick={() => { onLevel(result.level); done(); }}>{judged ? t("placement.use", { level: result.level }) : t("placement.startAt", { level: result.level })}</button>
        </div>
      </div>
    );
  }
  if (parts) {
    return <ExamRunner parts={parts} notice={notice} onFinish={(answers) => {
      const acc: Record<string, { answered: number; correct: number }> = {};
      for (const l of levels) acc[l] = { answered: 0, correct: 0 };
      for (const a of answers) {
        if (a.choice === null) continue; // skipped questions say nothing about the level
        const x = (acc[a.set.level] ??= { answered: 0, correct: 0 });
        x.answered++;
        if (a.correct) x.correct++;
      }
      void record("placement", track.exam, "mixed", answers);
      setResult({ level: suggestLevel(acc, levels), acc });
    }} />;
  }
  return (
    <div className="page-inner">
      <h1 className="title">{t("placement.title")}</h1>
      <p className="subtitle">{t("placement.sub", { count: PER_LEVEL * levels.length, levels: levels.map((l) => levelLabel(profile, l)).join(" / ") })}</p>
      <div className="card vstack">
        <p className="note">{t("placement.how")}</p>
        <div className="hstack"><button type="button" className="btn prominent lg" onClick={() => void start()}>{t("placement.start")} <ArrowRight /></button></div>
        {note && <p className="note err">{note}</p>}
      </div>
    </div>
  );
}
