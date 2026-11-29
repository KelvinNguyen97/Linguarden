import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart3, Crosshair, Headphones, ListChecks } from "lucide-react";
import { store, type RunSummary, type TypeStat } from "../lib/store";
import { levelLabel, typeLabel, useTrack } from "../lib/track";

export function Progress({ onDrill, onPlacement }: { onDrill: () => void; onPlacement: () => void }) {
  const { t } = useTranslation();
  const { track, profile, level } = useTrack();
  const [stats, setStats] = useState<TypeStat[]>([]);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  useEffect(() => {
    void (async () => {
      setStats((await store.typeStats()).filter((s) => s.level === level && profile.types.some((x) => x.id === s.type)));
      setRuns(await store.recentRuns(12));
    })();
  }, [level, profile]);

  const sections = profile.sections.map((sec) => ({
    sec,
    types: profile.types.filter((ty) => ty.section === sec.id && level in ty.levels).map((ty) => ({ ty, s: stats.find((x) => x.type === ty.id) })),
  }));
  const tried = stats.filter((s) => s.answered >= 2);
  const weakest = tried.filter((s) => s.correct / s.answered < 0.8).sort((a, b) => a.correct / a.answered - b.correct / b.answered).slice(0, 3);
  const label = (id: string) => typeLabel(profile, id);

  return (
    <div className="page-inner">
      <h1 className="title">{t("progress.title")}</h1>
      <p className="subtitle">{t("progress.sub", { level: levelLabel(profile, level), exam: profile.name, language: track.languageName })}</p>
      <div className="card spread">
        <div className="vstack" style={{ gap: 4 }}>
          <b>{t("progress.weakest")}</b>
          <span className="note jp">{weakest.length ? weakest.map((w) => `${label(w.type)} ${Math.round((w.correct / w.answered) * 100)}%`).join(" · ") : tried.length ? t("progress.noWeak") : t("progress.needMore")}</span>
        </div>
        <div className="hstack">
          <button type="button" className="btn bordered" onClick={onPlacement}>{t("progress.levelTest")}</button>
          <button type="button" className="btn prominent" onClick={onDrill}><Crosshair /> {t("progress.drill")}</button>
        </div>
      </div>
      {sections.map(({ sec, types }) => (
        <div key={sec.id}>
          <h3 className="section jp">{sec.label}</h3>
          <div className="group">
            {types.map(({ ty, s }) => {
              const pct = s && s.answered ? s.correct / s.answered : null;
              return (
                <div className="row" key={ty.id}>
                  <div className="grow jp" style={{ flex: "0 0 38%" }}>{ty.label}<small>{s ? t("progress.answered", { count: s.answered }) : t("progress.notYet")}</small></div>
                  <div className="meter" style={{ flex: 1 }}>
                    <i style={{ width: `${(pct ?? 0) * 100}%`, background: pct === null ? "transparent" : pct < 0.5 ? "var(--red)" : pct < 0.8 ? "var(--orange)" : "var(--accent)" }} />
                  </div>
                  <span style={{ width: 44, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{pct === null ? "—" : `${Math.round(pct * 100)}%`}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <h3 className="section">{t("progress.recent")}</h3>
      <div className="group">
        {runs.length === 0 && <div className="row note">{t("progress.noRuns")}</div>}
        {runs.map((r) => (
          <div className="row" key={r.id}>
            <span className="ico" style={{ background: r.kind === "listening" ? "var(--blue)" : r.kind === "quiz" ? "var(--accent)" : "var(--purple)" }}>
              {r.kind === "listening" ? <Headphones /> : r.kind === "quiz" ? <ListChecks /> : <BarChart3 />}
            </span>
            <div className="grow">{t(`progress.kind.${r.kind}`)} · {r.level}<small>{new Date(r.startedAt).toLocaleString()}</small></div>
            <b style={{ fontVariantNumeric: "tabular-nums" }}>{r.correct}/{r.n}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
