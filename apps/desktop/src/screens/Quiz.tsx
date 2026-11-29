import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { assembleQuiz } from "@linguarden/core";
import { jlpt } from "@linguarden/exams";

export function QuizPlan() {
  const { t } = useTranslation();
  const [level, setLevel] = useState("N5");
  const [round, setRound] = useState(0);
  const slots = useMemo(() => assembleQuiz(jlpt, { level }), [level, round]);
  const label = (id: string) => jlpt.types.find((x) => x.id === id)?.label ?? id;
  const section = (id: string) => jlpt.sections.find((s) => s.id === id)?.label ?? id;
  let q = 0;

  return (
    <section>
      <div className="hero">
        <div>
          <h2>{t("quiz.title")}</h2>
          <p className="sub">{t("quiz.sub", { n: 10, level })}</p>
        </div>
        <div className="row">
          <label className="inline">
            {t("quiz.level")}
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              {jlpt.levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <button className="btn" type="button" onClick={() => setRound((r) => r + 1)}>
            {t("quiz.shuffle")}
          </button>
        </div>
      </div>
      <ol className="plan">
        {slots.map((s, i) => {
          const from = q + 1;
          q += s.size;
          return (
            <li key={i}>
              <span className="num">{s.size > 1 ? `${from}–${q}` : from}</span>
              <span className="jp">{section(s.section)}</span>
              <b className="jp">{label(s.typeId)}</b>
              <span className="muted">{t("quiz.questions", { count: s.size })}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
