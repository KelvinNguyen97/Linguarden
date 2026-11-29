import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Settings } from "./screens/Settings";
import { QuizPlan } from "./screens/Quiz";

const NAV = ["garden", "review", "quiz", "listening", "progress", "build", "settings"] as const;
type Screen = (typeof NAV)[number];

function Garden() {
  const { t } = useTranslation();
  return (
    <section>
      <h2>{t("garden.title")}</h2>
      <p className="sub">{t("garden.empty")}</p>
      <div className="legend">
        {(["seed", "sprout", "leaf", "bloom"] as const).map((s) => (
          <div key={s}>
            <b>0</b>
            {t(`garden.stages.${s}`)}
          </div>
        ))}
      </div>
    </section>
  );
}

export function App() {
  const { t } = useTranslation();
  const [screen, setScreen] = useState<Screen>("quiz");

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
            <path d="M13 24V12" stroke="var(--leaf)" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M13 14C13 8 8 5 3 6c0 6 4 9 10 8z" fill="var(--leaf)" />
            <path d="M13 12c0-5 4-8 10-7 0 5-4 8-10 7z" fill="var(--leaf2)" />
          </svg>
          Linguarden
        </div>
        <nav className="nav">
          {NAV.map((k) => (
            <button key={k} type="button" className={k === screen ? "on" : ""} onClick={() => setScreen(k)}>
              {t(`nav.${k}`)}
            </button>
          ))}
        </nav>
      </aside>
      <main>
        {screen === "garden" && <Garden />}
        {screen === "quiz" && <QuizPlan />}
        {screen === "settings" && <Settings />}
        {!["garden", "quiz", "settings"].includes(screen) && (
          <section>
            <h2>{t(`nav.${screen}`)}</h2>
            <p className="sub">{t("placeholder")}</p>
          </section>
        )}
      </main>
    </div>
  );
}
