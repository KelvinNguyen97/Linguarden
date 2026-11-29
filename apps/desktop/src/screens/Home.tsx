import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Flame, Headphones, Leaf, ListChecks, Target } from "lucide-react";
import { stats, type Stats } from "../lib/store";
import type { Screen } from "../App";

type Stage = keyof Stats["stages"];
const STAGES: Stage[] = ["bloom", "leaf", "sprout", "seed"];

/** The garden: one plant per word in reviews, drawn by memory stage. */
function Garden({ s }: { s: Stats }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const plants = STAGES.flatMap((st) => Array.from({ length: Math.min(s.stages[st], 120) }, () => st));
  const cols = Math.max(1, Math.min(plants.length, Math.floor((w - 40) / 26)));
  const rows = Math.max(1, Math.ceil(plants.length / cols));
  const H = 40 + rows * 46;
  const plant = (st: Stage, x: number, y: number, k: number) => {
    const h = st === "seed" ? 0 : st === "sprout" ? 14 : st === "leaf" ? 26 : 34;
    if (st === "seed") return <g key={k}><path d={`M${x - 8} ${y}q8 -9 16 0z`} fill="var(--soil)" opacity=".55" /><ellipse cx={x} cy={y - 5} rx="3.2" ry="2.2" fill="var(--soil)" /></g>;
    return (
      <g key={k}>
        <path d={`M${x} ${y}V${y - h}`} stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
        <path d={`M${x} ${y - h * 0.55}c-7 -3 -10 -9 -9 -12c5 0 9 5 9 12z`} fill="var(--accent)" />
        {st !== "sprout" && <path d={`M${x} ${y - h * 0.75}c7 -3 10 -9 9 -12c-5 0 -9 5 -9 12z`} fill="var(--accent)" opacity=".85" />}
        {st === "bloom" && <><circle cx={x} cy={y - h} r="6" fill="#ff6b8b" /><circle cx={x} cy={y - h} r="2.4" fill="#ffd60a" /></>}
      </g>
    );
  };
  return (
    <div ref={box} className="garden-box" style={{ height: H }}>
      <svg width="100%" height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label="garden">
        {Array.from({ length: rows }, (_, r) => {
          const y = 40 + ((H - 50) * (r + 1)) / rows;
          const bw = Math.min(w - 28, cols * 26 + 36);
          return <rect key={`b${r}`} x={(w - bw) / 2} y={y - 3} width={bw} height="7" rx="3.5" fill="var(--soil)" opacity={0.35 + r * 0.1} />;
        })}
        {plants.map((st, i) => {
          const r = Math.floor(i / cols), c = i % cols;
          const x = cols * 26 < w - 40 ? w / 2 + (c - (cols - 1) / 2) * 26 : 20 + ((w - 40) * (c + 0.5)) / cols;
          return plant(st, x, 40 + ((H - 50) * (r + 1)) / rows - 2, i);
        })}
      </svg>
    </div>
  );
}

export function Home({ go, version }: { go: (s: Screen) => void; version: number }) {
  const { t } = useTranslation();
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => {
    void stats().then(setS);
  }, [version]);
  if (!s) return null;
  const total = Object.values(s.stages).reduce((a, b) => a + b, 0);
  const hour = new Date().getHours();
  return (
    <div className="page-inner">
      <h1 className="title">{t(hour < 12 ? "home.morning" : hour < 18 ? "home.afternoon" : "home.evening")}</h1>
      <p className="subtitle">{s.dueReviews ? t("home.due", { count: s.dueReviews }) : t("home.noDue")}</p>
      <div className="card vstack">
        {total ? <Garden s={s} /> : <div className="empty"><Leaf /><p>{t("home.emptyGarden")}</p></div>}
        <div className="spread">
          <div className="hstack note">
            {STAGES.map((st) => <span key={st}><b style={{ color: "var(--label)" }}>{s.stages[st]}</b> {t(`home.${st}`)}</span>)}
          </div>
          {s.dueReviews > 0 && <button type="button" className="btn prominent" onClick={() => go("review")}>{t("home.startReview")} <ArrowRight /></button>}
        </div>
      </div>
      <div className="stats" style={{ marginTop: 14 }}>
        <div className="card stat"><Flame size={18} color="var(--orange)" /><b>{s.streakDays}</b><span>{t("home.streak")}</span></div>
        <div className="card stat"><Target size={18} color="var(--accent)" /><b>{s.accuracy === null ? "—" : `${Math.round(s.accuracy * 100)}%`}</b><span>{t("home.accuracy")}</span></div>
        <div className="card stat"><ListChecks size={18} color="var(--blue)" /><b>{s.questionsAnswered}</b><span>{t("home.answered")}</span></div>
      </div>
      <h3 className="section">{t("home.practice")}</h3>
      <div className="group">
        <button type="button" className="row clickable" style={{ width: "100%", border: 0, background: "none", textAlign: "left" }} onClick={() => go("quiz")}>
          <span className="ico" style={{ background: "var(--accent)" }}><ListChecks /></span><div className="grow">{t("home.quiz")}<small>{t("home.quizSub")}</small></div><ArrowRight size={16} color="var(--label-3)" />
        </button>
        <button type="button" className="row clickable" style={{ width: "100%", border: 0, background: "none", textAlign: "left" }} onClick={() => go("listening")}>
          <span className="ico" style={{ background: "var(--blue)" }}><Headphones /></span><div className="grow">{t("home.listening")}<small>{t("home.listeningSub")}</small></div><ArrowRight size={16} color="var(--label-3)" />
        </button>
      </div>
    </div>
  );
}
