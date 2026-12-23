import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart3, BookA, BookOpenText, Check, CircleAlert, ChevronDown, Menu as MenuIcon, MessagesSquare, Mic, PenLine, FileText, Headphones, Home as HomeIcon, Library as LibraryIcon, ListChecks, RefreshCcw, Settings as SettingsIcon } from "lucide-react";
import { Home } from "./screens/Home";
import { Quiz } from "./screens/Quiz";
import { Listening } from "./screens/Listening";
import { Review } from "./screens/Review";
import { Library } from "./screens/Library";
import { Settings } from "./screens/Settings";
import { Progress } from "./screens/Progress";
import { MockExam, Placement } from "./screens/Exam";
import { Tutor } from "./screens/Tutor";
import { Writing } from "./screens/Writing";
import { Reading } from "./screens/Reading";
import { Speaking } from "./screens/Speaking";
import { Dictionary } from "./screens/Dictionary";
import { LookupPopup } from "./components/Dict";
import { aiReady, allowanceLeft, autoPickProvider, DAILY_ALLOWANCE, getAiSettings, usesAllowance, type AiSettings } from "./lib/ai";
import { ensureSample } from "./lib/live";
import { loadAppearance } from "./lib/appearance";
import { setPreferSystemVoices } from "./lib/speech";
import { loadVoices } from "./lib/voices";
import { trackFor, tracks } from "@linguarden/exams";
import { levelLabel, TrackContext, type TrackState } from "./lib/track";
import { dailyUpdateCheck, openDownload, type UpdateInfo } from "./lib/update";
import { stats, store } from "./lib/store";
import { isMobile } from "./lib/platform";

export type Screen = "home" | "review" | "quiz" | "drill" | "listening" | "mock" | "placement" | "progress" | "tutor" | "writing" | "reading" | "speaking" | "dictionary" | "library" | "settings";

const NAV: { id: Screen; icon: typeof HomeIcon; group: "study" | "practice" | "app" }[] = [
  { id: "home", icon: HomeIcon, group: "study" },
  { id: "review", icon: RefreshCcw, group: "study" },
  { id: "quiz", icon: ListChecks, group: "study" },
  { id: "listening", icon: Headphones, group: "study" },
  { id: "mock", icon: FileText, group: "study" },
  { id: "progress", icon: BarChart3, group: "study" },
  { id: "tutor", icon: MessagesSquare, group: "practice" },
  { id: "speaking", icon: Mic, group: "practice" },
  { id: "writing", icon: PenLine, group: "practice" },
  { id: "reading", icon: BookOpenText, group: "practice" },
  { id: "dictionary", icon: BookA, group: "practice" },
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
  const [dictWord, setDictWord] = useState<string | undefined>();
  const [exam, setExam] = useState("jlpt");
  const [level, setLevelState] = useState("N5");
  const [menu, setMenu] = useState(false);
  /** Phones: the sidebar slides in over the page. */
  const [drawer, setDrawer] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const track = trackFor(exam);
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [version, setVersion] = useState(0);
  const [due, setDue] = useState(0);
  const [ai, setAi] = useState<AiSettings | null>(null);
  const [left, setLeft] = useState(DAILY_ALLOWANCE);
  const bump = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    void (async () => {
      await loadAppearance();
      setPreferSystemVoices((await store.getSetting<boolean>("preferSystemVoices")) ?? false);
      void loadVoices();
      await ensureSample();
      const savedExam = (await store.getSetting<string>("track")) ?? "jlpt";
      setExam(savedExam);
      if (!isMobile) void dailyUpdateCheck().then(setUpdate); // phones update from the app store
      void autoPickProvider().then((p) => { if (p) bump(); }).catch(() => {});
      setLevelState((await store.getSetting<string>(`level:${savedExam}`)) ?? (await store.getSetting<string>("level")) ?? trackFor(savedExam).profile.levels[0]!);
    })();
  }, [bump]);
  useEffect(() => {
    void (async () => {
      setDue((await stats()).dueReviews);
      setAi(await getAiSettings());
      setLeft(await allowanceLeft());
    })();
  }, [version, screen]);

  useEffect(() => {
    document.documentElement.dataset.lang = track.language;
  }, [track]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("mousedown", close); window.removeEventListener("keydown", esc); };
  }, [menu]);
  useEffect(() => {
    if (!drawer) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [drawer]);
  const go = useCallback((s: Screen) => { setScreen(s); setDrawer(false); }, []);

  const ctx: TrackState = useMemo(() => ({
    track,
    level,
    setLevel: (l: string) => {
      setLevelState(l);
      void store.setSetting(`level:${track.exam}`, l);
    },
    setTrack: (e: string) => {
      const next = trackFor(e);
      setExam(next.exam);
      void store.setSetting("track", next.exam);
      void store.getSetting<string>(`level:${next.exam}`).then((l) => setLevelState(l ?? next.profile.levels[0]!));
    },
  }), [track, level]);

  const navButton = (n: (typeof NAV)[number]) => (
    <button key={n.id} type="button" className={screen === n.id || (n.id === "quiz" && screen === "drill") ? "on" : ""} aria-current={screen === n.id ? "page" : undefined} aria-label={n.id === "review" && due > 0 ? `${t(`nav.${n.id}`)} (${due})` : t(`nav.${n.id}`)} title={t(`nav.${n.id}`)} onClick={() => go(n.id)}>
      <n.icon />
      <span className="label-text">{t(`nav.${n.id}`)}</span>
      {n.id === "review" && due > 0 && <span className="count">{due}</span>}
    </button>
  );

  return (
    <TrackContext.Provider value={ctx}>
    <div className="window">
      <header className="mobile-bar glass">
        <button type="button" className="btn icon" aria-label={t("nav.menu")} aria-expanded={drawer} onClick={() => setDrawer(true)}><MenuIcon /></button>
        <span className="mobile-title">{t(`nav.${screen}`)}</span>
        <button type="button" className="lang-pill mobile-pill" onClick={() => setDrawer(true)} aria-label={`${track.nativeName} · ${levelLabel(track.profile, level)}`}>
          <b>{track.language.toUpperCase()}</b> {level}{due > 0 && <span className="count">{due}</span>}
        </button>
      </header>
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} aria-hidden="true" />}
      <aside className={`sidebar glass${drawer ? " open" : ""}`} aria-label={t("nav.main")}>
        <div className="drag side-drag" data-tauri-drag-region />
        <div className="brand"><Logo /><span>Linguarden</span></div>
        <div ref={menuRef} style={{ position: "relative" }}>
          <button type="button" className="lang-pill" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} title={t("nav.switchLanguage")}>
            <span className="pill-full"><span className="jp">{track.nativeName}</span> <small>· {levelLabel(track.profile, level)}</small></span>
            <span className="pill-short" aria-label={`${track.nativeName} · ${levelLabel(track.profile, level)}`}><b>{track.language.toUpperCase()}</b>{level}</span>
            <ChevronDown size={14} />
          </button>
          {menu && (
            <div className="menu glass" role="menu">
              <div className="menu-label">{t("nav.language")}</div>
              {tracks.map((tr) => (
                <button key={tr.exam} type="button" role="menuitemradio" aria-checked={tr.exam === exam} onClick={() => { ctx.setTrack(tr.exam); setMenu(false); }}>
                  <span className="jp">{tr.nativeName}</span>
                  <small>{tr.profile.name}</small>
                  {tr.exam === exam && <Check size={14} />}
                </button>
              ))}
              <div className="menu-label">{t("nav.level")}</div>
              <div className="menu-levels">
                {track.profile.levels.map((l) => (
                  <button key={l} type="button" className={l === level ? "on" : ""} title={levelLabel(track.profile, l)} onClick={() => ctx.setLevel(l)}>{l.replace(/^(HSK|TOPIK)/, "")}</button>
                ))}
              </div>
            </div>
          )}
        </div>
        <nav className="nav" aria-label={t("nav.main")}>
          <div className="nav-label">{t("nav.study")}</div>
          {NAV.filter((n) => n.group === "study").map(navButton)}
          <div className="nav-label">{t("nav.practice")}</div>
          {NAV.filter((n) => n.group === "practice").map(navButton)}
          <div className="nav-label">{t("nav.app")}</div>
          {NAV.filter((n) => n.group === "app").map(navButton)}
        </nav>
        {ai && !aiReady(ai) && (
          <button type="button" className="side-alert" title={t("side.notSetUp")} aria-label={`${t("side.notSetUp")}. ${t("side.choose")}`} onClick={() => go("settings")}><CircleAlert /></button>
        )}
        <div className="side-foot">
          {ai && !aiReady(ai) ? (
            <>
              <strong>{t("side.notSetUp")}</strong>
              <button type="button" className="btn bordered" style={{ height: 26, marginTop: 4 }} onClick={() => go("settings")}>{t("side.choose")}</button>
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
        <div className="toolbar drag" data-tauri-drag-region>
          {update && (
            <div className="update-pill glass" role="status">
              <span>{t("update.available", { version: update.latest })}</span>
              <button type="button" className="btn prominent" style={{ height: 26 }} onClick={() => void openDownload(update.url)}>{t("update.download")}</button>
              <button type="button" className="btn" style={{ height: 26 }} onClick={() => { void store.setSetting("dismissedUpdate", update.latest); setUpdate(null); }}>{t("update.later")}</button>
            </div>
          )}
        </div>
        <div className="page" key={screen}>
          {screen === "home" && <Home go={setScreen} version={version} />}
          {screen === "review" && <Review onChange={bump} />}
          {screen === "quiz" && <Quiz key={exam} onPlacement={() => setScreen("placement")} />}
          {screen === "drill" && <Quiz key={exam} drill />}
          {screen === "mock" && <MockExam key={exam} />}
          {screen === "placement" && <Placement key={exam} done={() => setScreen("home")} />}
          {screen === "progress" && <Progress onDrill={() => setScreen("drill")} onPlacement={() => setScreen("placement")} />}
          {screen === "listening" && <Listening key={exam} onSettings={() => setScreen("settings")} />}
          {screen === "tutor" && <Tutor key={exam} onSettings={() => setScreen("settings")} />}
          {screen === "speaking" && <Speaking key={exam} onSettings={() => setScreen("settings")} />}
          {screen === "writing" && <Writing key={exam} onSettings={() => setScreen("settings")} />}
          {screen === "reading" && <Reading key={exam} onSettings={() => setScreen("settings")} />}
          {screen === "dictionary" && <Dictionary key={exam} initial={dictWord} onSettings={() => setScreen("settings")} />}
          {screen === "library" && <Library onChange={bump} />}
          {screen === "settings" && <Settings onChange={bump} />}
        </div>
      </section>
      <LookupPopup lang={track.language} onOpen={(w) => { setDictWord(w); setScreen("dictionary"); }} />
    </div>
    </TrackContext.Provider>
  );
}
