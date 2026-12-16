import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, CircleCheck, EyeOff, Headphones, Play, RotateCcw, Snail } from "lucide-react";
import type { Stimulus } from "@linguarden/core";
import { Markup } from "../components/Markup";
import { Why } from "../components/QuestionView";
import { buildFromBank } from "../lib/quizBuilder";
import { offlineFor, speak, speechAvailable, stopSpeaking, systemSpeech, voicesFor, type Line } from "../lib/speech";
import { useVoicesVersion, voicePackFor } from "../lib/voices";
import { store, type BankSet } from "../lib/store";
import { topUpBank } from "../lib/live";
import { listeningSections, typeLabel, useTrack } from "../lib/track";

/** Speaker label in the script: 男/女 for Japanese, M/F otherwise. */
export function speakerLabel(lang: string, who: string): string {
  if (lang === "ja") return who === "M" ? "男" : who === "F" ? "女" : who === "N" ? "—" : who;
  if (lang === "zh") return who === "M" ? "男" : who === "F" ? "女" : who === "N" ? "—" : who;
  if (lang === "ko") return who === "M" ? "남" : who === "F" ? "여" : who === "N" ? "—" : who;
  return who === "N" ? "—" : who;
}

type Dialogue = Extract<Stimulus, { kind: "dialogue" }>;

export function Listening({ onSettings }: { onSettings?: () => void }) {
  const { t } = useTranslation();
  const { track, profile, level } = useTrack();
  const SECTIONS = listeningSections(profile);
  const [sets, setSets] = useState<BankSet[] | null>(null);
  const [runId, setRunId] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [, setVoicesReady] = useState(0);
  useVoicesVersion();
  const offline = offlineFor(track.language);
  const canGetVoice = !offline && !!voicePackFor(track.language);
  useEffect(() => {
    // WebKit loads the voice list after first render
    if (!systemSpeech()) return;
    const onVoices = () => setVoicesReady((n) => n + 1);
    window.speechSynthesis.addEventListener("voiceschanged", onVoices);
    const id = setTimeout(onVoices, 600);
    return () => { window.speechSynthesis.removeEventListener("voiceschanged", onVoices); clearTimeout(id); };
  }, []);

  const start = async () => {
    setMessage("");
    setBusy(t("quiz.preparing"));
    const top = await topUpBank({ track, level, sections: SECTIONS, want: 5, maxNew: 2, onProgress: setBusy });
    const built = buildFromBank({ profile, level, bank: await store.sets(track.exam, level), seen: await store.answeredCounts(), n: 5, sections: SECTIONS });
    setBusy(null);
    if (!built.sets.length) return setMessage(top.message ?? t("quiz.noQuestions"));
    setNotice(built.questions < 5 ? [t("quiz.short", { have: built.questions, want: 5 }), top.message ?? ""].filter(Boolean).join(" ") : "");
    setRunId(await store.startRun("listening", track.exam, level, built.questions));
    setSets(built.sets);
  };

  if (sets) return <Session sets={sets} runId={runId} notice={notice} onDone={() => setSets(null)} />;
  return (
    <div className="page-inner">
      <h1 className="title">{t("listening.title")}</h1>
      <p className="subtitle">{t("listening.sub", { level, exam: profile.name })}</p>
      <div className="card vstack">
        <div className="group">
          <div className="row"><span className="ico" style={{ background: "var(--accent)" }}><Headphones /></span><div className="grow">{t("listening.how1")}<small>{t("listening.how1Sub")}</small></div></div>
          <div className="row"><span className="ico" style={{ background: "var(--orange)" }}><EyeOff /></span><div className="grow">{t("listening.how2")}<small>{t("listening.how2Sub")}</small></div></div>
        </div>
        {!speechAvailable(track.language) && <p className="note err">{t(canGetVoice ? "listening.noSpeechGetVoice" : "listening.noSpeech")} {canGetVoice && onSettings && <button type="button" className="btn link" onClick={onSettings}>{t("listening.getVoice")}</button>}</p>}
        {SECTIONS.length === 0 && <p className="note err">{t("listening.noSection")}</p>}
        {systemSpeech() && !offline && voicesFor(track.language).length === 0 && <p className="note">{t("listening.noVoice", { language: track.languageName })} {canGetVoice && onSettings && <button type="button" className="btn link" onClick={onSettings}>{t("listening.getVoice")}</button>}</p>}
        <div className="hstack">
          <button type="button" className="btn prominent lg" disabled={!!busy} onClick={() => void start()}>{busy ?? <>{t("listening.start")} <ArrowRight /></>}</button>
        </div>
        {message && <p className="note err">{message}</p>}
      </div>
    </div>
  );
}

function linesFor(d: Dialogue, options: string[]): Line[] {
  const lines: Line[] = [{ speaker: "N", text: d.situation }, { speaker: "N", text: d.question }];
  for (const [speaker, text] of d.lines) lines.push({ speaker, text });
  if (d.spokenOptions) options.forEach((o, i) => lines.push({ speaker: "N", text: `${i + 1}、${o}` }));
  else lines.push({ speaker: "N", text: d.question });
  return lines;
}

function Session({ sets, runId, notice, onDone }: { sets: BankSet[]; runId: number; notice: string; onDone: () => void }) {
  const { t } = useTranslation();
  const { track, profile } = useTrack();
  const who = (s: string | undefined) => (s ? speakerLabel(track.language, s) : "…");
  const flat = useMemo(() => sets.flatMap((s) => s.questions.map((_, q) => ({ set: s, q }))), [sets]);
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [plays, setPlays] = useState(0);
  const [talking, setTalking] = useState<string | null>(null);
  const [results, setResults] = useState<{ set: BankSet; q: number; choice: number; correct: boolean }[]>([]);
  const [done, setDone] = useState(false);
  const cur = flat[i]!;
  const d = cur.set.stimulus as Dialogue;
  const q = cur.set.questions[cur.q]!;
  const speakers = [...new Set(d.lines.map((l) => l[0]))];

  useEffect(() => () => stopSpeaking(), []);

  const play = useCallback(async (rate = 1) => {
    const lines = linesFor(d, q.options);
    setPlays((p) => p + 1);
    try {
      await speak(lines, { rate, lang: track.language, onLine: (k) => setTalking(lines[k]!.speaker) });
    } catch {
      /* no speech engine: the note on the start screen explains */
    }
    setTalking(null);
  }, [d, q]);

  const pick = (c: number) => {
    if (chosen !== null) return;
    stopSpeaking();
    setTalking(null);
    setChosen(c);
    setResults((r) => [...r, { set: cur.set, q: cur.q, choice: c, correct: c === q.answer }]);
    void store.saveAnswer(runId, { setUid: cur.set.id, qIndex: cur.q, choice: c, correct: c === q.answer, ms: 0 });
  };
  const next = useCallback(() => {
    if (i + 1 >= flat.length) {
      void store.finishRun(runId);
      setDone(true);
      return;
    }
    setI(i + 1);
    setChosen(null);
    setPlays(0);
  }, [i, flat.length, runId]);

  // same keys as Quiz: 1–4 to answer, Return to continue (not while a button such as 0.8× has focus)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (chosen === null && n >= 1 && n <= q.options.length) { e.preventDefault(); pick(n - 1); }
      else if (chosen !== null && e.key === "Enter") { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); next(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (done) {
    const right = results.filter((r) => r.correct).length;
    const pct = results.length ? right / results.length : 0;
    const C = 2 * Math.PI * 50;
    return (
      <div className="page-inner">
        <div className="card hstack" style={{ gap: 24 }}>
          <svg className="score-ring" viewBox="0 0 120 120" role="img" aria-label={`${right} / ${results.length}`}>
            <circle cx="60" cy="60" r="50" fill="none" stroke="var(--fill-2)" strokeWidth="12" />
            <circle cx="60" cy="60" r="50" fill="none" stroke="var(--accent)" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${pct * C} ${C}`} transform="rotate(-90 60 60)" />
            <text x="60" y="68" textAnchor="middle" fontSize="26" fontWeight="700" fill="var(--label)">{right}/{results.length}</text>
          </svg>
          <div className="vstack" style={{ flex: 1, gap: 8 }}>
            <h1 className="title">{t("listening.done", { right, n: results.length })}</h1>
            <div className="hstack"><button type="button" className="btn prominent" onClick={onDone}><RotateCcw /> {t("listening.again")}</button></div>
          </div>
        </div>
        <h3 className="section">{t("results.questions")}</h3>
        <div className="group results">
          <table>
            <thead><tr><th>#</th><th>{t("results.type")}</th><th>{t("results.question")}</th><th>{t("results.yours")}</th></tr></thead>
            <tbody>
              {results.map((r, k) => {
                const qq = r.set.questions[r.q]!;
                const dd = r.set.stimulus as Dialogue;
                return (
                  <tr key={k}>
                    <td>{k + 1}</td>
                    <td className="jp" style={{ whiteSpace: "nowrap" }}>{typeLabel(profile, r.set.type)}</td>
                    <td className="jp"><Markup text={dd.question || qq.prompt} /></td>
                    <td className="jp">{r.correct ? <CircleCheck size={15} color="var(--accent)" /> : "✗"} <Markup text={qq.options[r.choice]!} />{!r.correct && <span className="note"> → <Markup text={qq.options[qq.answer]!} /></span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const label = typeLabel(profile, cur.set.type);
  return (
    <div className="page-inner">
      {notice && i === 0 && <p className="notice">{notice}</p>}
      <div className="q-head"><span>{t("quiz.progress", { i: i + 1, n: flat.length })}</span>·<span className="jp">{label}</span>{cur.set.source === "sample" && <span className="badge">{t("quiz.sample")}</span>}</div>
      <div className="q-progress"><i style={{ width: `${((i + (chosen !== null ? 1 : 0)) / flat.length) * 100}%` }} /></div>
      <div className="stage glass">
        <div className="avatar" aria-hidden>{who(speakers[0])}</div>
        <div className="vstack" style={{ alignItems: "center", gap: 6 }}>
          <div className={`wave${talking ? " on" : ""}`}>{Array.from({ length: 14 }, (_, k) => <i key={k} style={{ animationDelay: `${k * 0.07}s` }} />)}</div>
          <span className="note">{t("listening.played", { count: plays })}</span>
        </div>
        {speakers.length > 1 ? <div className="avatar" aria-hidden>{who(speakers[1])}</div> : <div className="avatar ghost" aria-hidden />}
      </div>
      <div className="hstack" style={{ margin: "14px 0" }}>
        <button type="button" className="btn prominent" onClick={() => void play()}><Play /> {plays ? t("listening.replay") : t("listening.play")}</button>
        <button type="button" className="btn bordered" onClick={() => void play(0.8)}><Snail /> 0.8×</button>
        {chosen === null && <span className="note"><EyeOff size={13} /> {t("listening.hidden")}</span>}
      </div>
      <div className={`options${d.spokenOptions ? "" : " single"}`}>
        {q.options.map((o, k) => {
          const cls = chosen === null ? "" : k === q.answer ? "right" : k === chosen ? "wrong" : "";
          return (
            <button key={k} type="button" className={`opt ${cls}`} disabled={chosen !== null} onClick={() => pick(k)}>
              <kbd>{k + 1}</kbd>{d.spokenOptions && chosen === null ? "" : <Markup text={o} />}
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <>
          <div className="explain script selectable">
            <h4>{t("listening.script")}</h4>
            {d.lines.map(([sp, text], k) => <p key={k}><span>{who(sp)}</span><span><Markup text={text} /></span></p>)}
          </div>
          <Why q={q} chosen={chosen} />
          <div className="hstack" style={{ marginTop: 18 }}><button type="button" className="btn prominent lg" onClick={next}>{i + 1 >= flat.length ? t("quiz.finish") : t("quiz.next")} <ArrowRight /></button></div>
        </>
      )}
    </div>
  );
}
