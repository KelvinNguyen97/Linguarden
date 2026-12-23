import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { invoke } from "@tauri-apps/api/core";
import { Bot, Check, Cloud, Cpu, Download, KeyRound, Laptop, Network, RefreshCw, Sparkles, Terminal, Upload } from "lucide-react";
import { activeLlm, aiReady, allowanceLeft, DAILY_ALLOWANCE, DEFAULT_AI, DEFAULT_OPENROUTER_MODEL, getAiSettings, providerAvailable, setAiSettings, type AiSettings, type ProviderKind } from "../lib/ai";
import { builtinAiConfigured } from "../lib/builtinAi";
import { cloudModels, type CloudModels } from "../lib/cloudAi";
import { aiErrorMessage } from "../lib/live";
import { detectProviders, type ProviderDetection } from "../lib/native";
import { inTauri, isMobile } from "../lib/platform";
import { store } from "../lib/store";
import { loadAppearance, saveAppearance, type Appearance } from "../lib/appearance";
import { checkForUpdate, openDownload, type UpdateInfo } from "../lib/update";
import { DictSettings } from "./Dictionary";
import { VoiceSettings } from "../components/VoiceSettings";
import { AsrSettings } from "../components/AsrSettings";

const PROVIDERS: { kind: ProviderKind; icon: typeof Bot; color: string }[] = [
  { kind: "builtin", icon: Sparkles, color: "var(--accent)" },
  { kind: "cloud", icon: Cloud, color: "var(--accent)" },
  { kind: "codex", icon: Terminal, color: "#10a37f" },
  { kind: "claude", icon: Bot, color: "#d97757" },
  { kind: "ollama", icon: Cpu, color: "#555" },
  { kind: "lmstudio", icon: Laptop, color: "#6e56cf" },
  { kind: "gemini_key", icon: KeyRound, color: "var(--blue)" },
  { kind: "openrouter_key", icon: Network, color: "#6467f2" },
];

const INSTALL: Partial<Record<ProviderKind, string>> = {
  codex: "npm install -g @openai/codex",
  claude: "curl -fsSL https://claude.ai/install.sh | bash",
};
const LANGS = ["English", "Tiếng Việt", "Español", "Français", "Deutsch", "Português", "中文", "한국어", "Bahasa Indonesia"];

type Status = { label: string; tone: "ok" | "bad" | "" };

export function Settings({ onChange }: { onChange: () => void }) {
  const { t } = useTranslation();
  const [det, setDet] = useState<ProviderDetection | null>(null);
  const [ai, setAi] = useState<AiSettings | null>(null);
  const firstKind: ProviderKind = providerAvailable(DEFAULT_AI.provider) ? DEFAULT_AI.provider : isMobile ? "openrouter_key" : "codex";
  const [sel, setSel] = useState<ProviderKind>(firstKind);
  const [draft, setDraft] = useState<AiSettings>({ provider: firstKind });
  const [test, setTest] = useState<string>("");
  const [left, setLeft] = useState(DAILY_ALLOWANCE);
  const [lang, setLang] = useState("English");
  const [dataNote, setDataNote] = useState("");
  const [appearance, setAppearance] = useState<Appearance>("system");
  const [upd, setUpd] = useState<UpdateInfo | "checking" | "error" | null>(null);
  const [cloud, setCloud] = useState<CloudModels | "loading" | "error" | null>(null);

  const load = useCallback(async () => {
    setDet(await detectProviders());
    const s = await getAiSettings();
    setAi(s);
    if (aiReady(s)) setSel(s.provider);
    setLeft(await allowanceLeft());
    setLang((await store.getSetting<string>("explanationLanguage")) ?? "English");
    setAppearance(await loadAppearance());
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    setDraft(ai?.provider === sel ? ai : { provider: sel });
    setTest("");
  }, [sel, ai]);
  useEffect(() => {
    if (sel !== "cloud" || cloud) return;
    setCloud("loading");
    cloudModels().then(setCloud, () => setCloud("error"));
  }, [sel, cloud]);

  const status = (k: ProviderKind): Status => {
    if (k === "builtin" || k === "cloud") return providerAvailable(k) ? { label: t("settings.ready"), tone: "ok" } : { label: t("settings.notInBuild"), tone: "" };
    if (k === "gemini_key") return ai?.geminiKey ? { label: t("settings.keySaved"), tone: "ok" } : { label: t("settings.notSet"), tone: "" };
    if (k === "openrouter_key") return ai?.openrouterKey ? { label: t("settings.keySaved"), tone: "ok" } : { label: t("settings.notSet"), tone: "" };
    if (!det) return { label: "…", tone: "" };
    if (k === "codex" || k === "claude") {
      const c = det[k];
      if (!c.installed) return { label: t("settings.notInstalled"), tone: "bad" };
      return c.signedIn === false ? { label: t("settings.signedOut"), tone: "bad" } : { label: c.signedIn ? t("settings.signedIn") : t("settings.installed"), tone: "ok" };
    }
    const l = det[k];
    return l.running ? { label: t("settings.models", { count: l.models.length }), tone: "ok" } : { label: t("settings.notRunning"), tone: "" };
  };

  const runTest = async () => {
    setTest(t("settings.testing"));
    const before = ai;
    await setAiSettings(draft);
    try {
      const llm = await activeLlm();
      const start = performance.now();
      const reply = await llm.complete({ system: "Reply with JSON only.", prompt: 'Return {"ok": true, "word": "<one Japanese word for hello>"}', json: true });
      setTest(`✓ ${t("settings.connected", { ms: Math.round(performance.now() - start) })} ${reply.slice(0, 60)}`);
    } catch (e) {
      setTest(`✗ ${aiErrorMessage(e)}${e instanceof Error && e.message ? ` (${e.message.slice(0, 300)})` : ""}`);
    } finally {
      if (before) await setAiSettings(before);
    }
  };
  const use = async () => {
    await setAiSettings(draft);
    setAi(draft);
    onChange();
  };

  const localModels = sel === "ollama" || sel === "lmstudio" ? (det?.[sel].models ?? []) : [];
  const st = status(sel);

  const exportData = async () => {
    const json = JSON.stringify(await store.exportAll(), null, 1);
    const name = `linguarden-backup-${new Date().toISOString().slice(0, 10)}.json`;
    if (inTauri) setDataNote(t("settings.savedTo", { path: await invoke<string>("save_to_downloads", { name, contents: json }) }));
    else setDataNote(t("settings.desktopOnly"));
  };
  const importData = async (file: File) => {
    try {
      await store.importAll(JSON.parse(await file.text()));
      setDataNote(t("settings.restored"));
      onChange();
    } catch (e) {
      setDataNote(String(e instanceof Error ? e.message : e));
    }
  };

  return (
    <div className="page-inner">
      <h1 className="title">{t("settings.title")}</h1>
      <p className="subtitle">{t("settings.sub")}</p>

      <div className="spread" style={{ margin: "8px 4px" }}>
        <h3 className="section" style={{ margin: 0 }}>{t("settings.aiProvider")}</h3>
        {!isMobile && <button type="button" className="btn bordered" onClick={() => void load()}><RefreshCw /> {t("settings.recheck")}</button>}
      </div>
      <div className="group">
        {PROVIDERS.filter((p) => providerAvailable(p.kind)).map(({ kind, icon: Icon, color }) => {
          const s = status(kind);
          const inUse = !!ai && ai.provider === kind && aiReady(ai);
          return (
            <button key={kind} type="button" className="row clickable" aria-pressed={sel === kind}
              style={{ width: "100%", border: 0, background: sel === kind ? "var(--fill)" : "none", textAlign: "left" }} onClick={() => setSel(kind)}>
              <span className="ico" style={{ background: color }}><Icon /></span>
              <div className="grow">{t(`provider.${kind}`)}<small>{t(`provider.${kind}Sub`)}</small></div>
              {inUse ? <span className="badge ok"><Check size={11} /> {t("settings.inUse")}</span> : <span className={`badge ${s.tone}`}>{s.label}</span>}
            </button>
          );
        })}
      </div>

      <div className="card vstack" style={{ marginTop: 12 }}>
        <div className="spread"><b>{t(`provider.${sel}`)}</b><span className={`badge ${st.tone}`}>{st.label}</span></div>
        {sel === "builtin" && <p className="note">{builtinAiConfigured ? t("settings.builtinInfo", { left, total: DAILY_ALLOWANCE }) : t("settings.builtinMissing")}</p>}
        {sel === "cloud" && (
          <>
            <p className="note">{t("settings.cloudInfo", { left, total: DAILY_ALLOWANCE })}</p>
            {cloud === "loading" && <p className="note">{t("settings.modelsLoading")}</p>}
            {cloud === "error" && <p className="note err">{t("settings.modelsError")} <button type="button" className="btn link" onClick={() => setCloud(null)}>{t("settings.recheck")}</button></p>}
            {cloud && typeof cloud === "object" && cloud.models.length > 1 && (
              <label className="hstack">{t("settings.model")}
                <select className="pop" style={{ flex: 1 }} value={draft.model ?? ""} onChange={(e) => setDraft({ provider: "cloud", ...(e.target.value ? { model: e.target.value } : {}) })}>
                  <option value="">{t("settings.defaultModel", { model: cloud.defaultModel })}</option>
                  {cloud.models.filter((m) => m !== cloud.defaultModel).map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
            )}
          </>
        )}
        {(sel === "codex" || sel === "claude") && det && !det[sel].installed && (
          <div className="vstack" style={{ gap: 6 }}>
            <span className="note">{t("settings.installHint")}</span>
            <code className="selectable" style={{ background: "var(--fill)", padding: "8px 10px", borderRadius: 8 }}>{INSTALL[sel]}</code>
          </div>
        )}
        {(sel === "codex" || sel === "claude") && <p className="note">{t("settings.cliInfo")}</p>}
        {(sel === "ollama" || sel === "lmstudio") && (
          localModels.length ? (
            <label className="hstack">{t("settings.model")}
              <select className="pop" value={draft.model ?? ""} onChange={(e) => setDraft({ ...draft, model: e.target.value })}>
                <option value="" disabled>{t("settings.chooseModel")}</option>
                {localModels.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
          ) : <p className="note">{t(sel === "ollama" ? "settings.ollamaHint" : "settings.lmstudioHint")}</p>
        )}
        {sel === "openrouter_key" && (
          <>
            <label className="hstack">{t("settings.key")}
              <input className="field" type="password" style={{ flex: 1 }} value={draft.openrouterKey ?? ""} placeholder="sk-or-…" onChange={(e) => setDraft({ ...draft, openrouterKey: e.target.value.trim() })} />
            </label>
            <label className="hstack">{t("settings.model")}
              <input className="field" style={{ flex: 1 }} value={draft.model ?? ""} placeholder={DEFAULT_OPENROUTER_MODEL} autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={(e) => setDraft({ ...draft, model: e.target.value.trim() || undefined })} />
            </label>
            <p className="note">{t("settings.openrouterModelHint")}</p>
          </>
        )}
        {sel === "gemini_key" && (
          <label className="hstack">{t("settings.key")}
            <input className="field" type="password" style={{ flex: 1 }} value={draft.geminiKey ?? ""} placeholder="AIza…" onChange={(e) => setDraft({ ...draft, geminiKey: e.target.value.trim() })} />
          </label>
        )}
        <div className="hstack">
          <button type="button" className="btn bordered" onClick={() => void runTest()}>{t("settings.test")}</button>
          <button type="button" className="btn prominent" disabled={!aiReady(draft) || (ai?.provider === sel && JSON.stringify(ai) === JSON.stringify(draft))} onClick={() => void use()}>{t("settings.use")}</button>
          {test && <span className="note selectable">{test}</span>}
        </div>
      </div>

      <h3 className="section">{t("settings.appearance")}</h3>
      <div className="group">
        <div className="row">
          <div className="grow">{t("settings.theme")}<small>{t("settings.themeSub")}</small></div>
          <div className="segmented" role="radiogroup" aria-label={t("settings.theme")}>
            {(["system", "light", "dark"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={appearance === m} className={appearance === m ? "on" : ""}
                onClick={() => { setAppearance(m); void saveAppearance(m); }}>{t(`settings.${m}`)}</button>
            ))}
          </div>
        </div>
      </div>

      <h3 className="section">{t("settings.learning")}</h3>
      <div className="group">
        <div className="row">
          <div className="grow">{t("settings.explanations")}<small>{t("settings.explanationsSub")}</small></div>
          <select className="pop" value={lang} onChange={(e) => { setLang(e.target.value); void store.setSetting("explanationLanguage", e.target.value); }}>
            {LANGS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
      </div>

      <VoiceSettings />
      <AsrSettings />
      <DictSettings />
      <h3 className="section">{t("settings.data")}</h3>
      <div className="group">
        <div className="row">
          <div className="grow">{t("settings.backup")}<small>{t("settings.backupSub")}</small></div>
          <button type="button" className="btn bordered" onClick={() => void exportData()}><Download /> {t("settings.export")}</button>
          <label className="btn bordered" style={{ cursor: "pointer" }}><Upload /> {t("settings.import")}
            <input type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importData(f); }} />
          </label>
        </div>
      </div>
      {dataNote && <p className="note selectable">{dataNote}</p>}

      {/* phones get updates from the app store */}
      {!isMobile && (
        <>
          <h3 className="section">{t("update.about")}</h3>
          <div className="group">
            <div className="row">
              <div className="grow">Linguarden<small>{upd && typeof upd === "object" ? t("update.version", { version: upd.current }) : t("update.versionUnknown")}</small></div>
              {upd && typeof upd === "object" && upd.newer && <button type="button" className="btn prominent" onClick={() => void openDownload(upd.url)}>{t("update.download")} {upd.latest}</button>}
              <button type="button" className="btn bordered" disabled={!inTauri || upd === "checking"} onClick={() => { setUpd("checking"); checkForUpdate().then((u) => setUpd(u), () => setUpd("error")); }}>{t("update.check")}</button>
            </div>
          </div>
          {upd === "error" && <p className="note err">{t("update.error")}</p>}
          {upd && typeof upd === "object" && !upd.newer && <p className="note">{t("update.upToDate")}</p>}
        </>
      )}
    </div>
  );
}
