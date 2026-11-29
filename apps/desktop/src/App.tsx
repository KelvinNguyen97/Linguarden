import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart3, ChevronDown, FileText, Headphones, Home as HomeIcon, Library as LibraryIcon, ListChecks, RefreshCcw, Settings as SettingsIcon } from "lucide-react";
import { Home } from "./screens/Home";
import { Quiz } from "./screens/Quiz";
import { Listening } from "./screens/Listening";
import { Review } from "./screens/Review";
import { Library } from "./screens/Library";
import { Settings } from "./screens/Settings";
import { Progress } from "./screens/Progress";
import { MockExam, Placement } from "./screens/Exam";
import { allowanceLeft, DAILY_ALLOWANCE, getAiSettings, usesAllowance, type AiSettings } from "./lib/ai";
import { builtinAiConfigured } from "./lib/builtinAi";
import { ensureSample } from "./lib/live";
import { loadAppearance } from "./lib/appearance";
import { stats, store } from "./lib/store";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"];

export type Screen = "home" | "review" | "quiz" | "drill" | "listening" | "mock" | "placement" | "progress" | "library" | "settings";

const NAV: { id: Screen; icon: typeof HomeIcon; group: "study" | "app" }[] = [
  { id: "home", icon: HomeIcon, group: "study" },
  { id: "review", icon: RefreshCcw, group: "study" },
  { id: "quiz", icon: ListChecks, group: "study" },
  { id: "listening", icon: Headphones, group: "study" },
  { id: "mock", icon: FileText, group: "study" },
  { id: "progress", icon: BarChart3, group: "study" },
  { id: "library", icon: LibraryIcon, group: "app" },
  { id: "settings", icon: SettingsIcon, group: "app" },
];

function Logo() {
  return (
    <svg width="22" height="22" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M13 24V12" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M13 14C13 8 8 5 3 6c0 6 4 9 10 8z" fill="var(--accent)" />
      <path d="M13 12c0-5 4-8 10-7 0 5-4 8-10 7z" fill="var(--accent)" opacity=".7" />
    </svg>
  );
}

export function App() {
  const { t } = useTranslation();
  const [screen, setScreen] = useState<Screen>("home");
  const [level, setLevel] = useState("N5");
  const [version, setVersion] = useState(0);
  const [due, setDue] = useState(0);
  const [ai, setAi] = useState<AiSettings | null>(null);
  const [left, setLeft] = useState(DAILY_ALLOWANCE);
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    void (async () => {
      await loadAppearance();
      await ensureSample();
      setLevel((await store.getSetting<string>("level")) ?? "N5");
    })();
  }, []);
  useEffect(() => {
    void (async () => {
      setDue((await stats()).dueReviews);
      setAi(await getAiSettings());
      setLeft(await allowanceLeft());
    })();
  }, [version, screen]);

  const changeLevel = (l: string) => {
    setLevel(l);
    void store.setSetting("level", l);
  };

  const navButton = (n: (typeof NAV)[number]) => (
    <button key={n.id} type="button" className={screen === n.id || (n.id === "quiz" && screen === "drill") ? "on" : ""} aria-current={screen === n.id ? "page" : undefined} onClick={() => setScreen(n.id)}>
      <n.icon />
      <span className="label-text">{t(`nav.${n.id}`)}</span>
      {n.id === "review" && due > 0 && <span className="count">{due}</span>}
    </button>
  );

  return (
    <div className="window">
      <aside className="sidebar glass">
        <div className="drag" style={{ position: "absolute", inset: "0 0 auto 0", height: 36 }} />
        <div className="brand"><Logo /><span>Linguarden</span></div>
        <button type="button" className="lang-pill" onClick={() => changeLevel(LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length]!)} title={t("nav.switchLevel")}>
          <span><span className="jp">日本語</span> <small>· JLPT {level}</small></span>
          <ChevronDown size={14} />
        </button>
        <nav className="nav" aria-label={t("nav.main")}>
          <div className="nav-label">{t("nav.study")}</div>
          {NAV.filter((n) => n.group === "study").map(navButton)}
          <div className="nav-label">{t("nav.app")}</div>
          {NAV.filter((n) => n.group === "app").map(navButton)}
        </nav>
        <div className="side-foot">
          {ai && usesAllowance(ai) && !builtinAiConfigured ? (
            <>
              <strong>{t("side.notSetUp")}</strong>
              <button type="button" className="btn bordered" style={{ height: 26, marginTop: 4 }} onClick={() => setScreen("settings")}>{t("side.choose")}</button>
            </>
          ) : ai && usesAllowance(ai) ? (
            <>
              <strong>{t("side.left", { left, total: DAILY_ALLOWANCE })}</strong>
              <div className="meter"><i style={{ width: `${(left / DAILY_ALLOWANCE) * 100}%` }} /></div>
              <div style={{ marginTop: 6 }}>{t("side.refresh")}</div>
            </>
          ) : (
            <>
              <strong>{ai ? t(`provider.${ai.provider}`) : "…"}</strong>
              {t("side.ownLimits")}
            </>
          )}
        </div>
      </aside>
      <section className="content">
        <div className="toolbar drag" />
        <div className="page" key={screen}>
          {screen === "home" && <Home go={setScreen} version={version} />}
          {screen === "review" && <Review onChange={bump} />}
          {screen === "quiz" && <Quiz level={level} onLevel={changeLevel} onPlacement={() => setScreen("placement")} />}
          {screen === "drill" && <Quiz level={level} onLevel={changeLevel} drill />}
          {screen === "mock" && <MockExam level={level} onLevel={changeLevel} />}
          {screen === "placement" && <Placement onLevel={changeLevel} done={() => setScreen("home")} />}
          {screen === "progress" && <Progress level={level} onDrill={() => setScreen("drill")} onPlacement={() => setScreen("placement")} />}
          {screen === "listening" && <Listening level={level} />}
          {screen === "library" && <Library onChange={bump} />}
          {screen === "settings" && <Settings onChange={bump} />}
        </div>
      </section>
    </div>
  );
}
