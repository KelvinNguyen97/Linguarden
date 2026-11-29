import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { builtinAiConfigured, testBuiltinAi, type SpikeResult } from "../lib/builtinAi";
import { detectProviders, inTauri, type CliStatus, type LocalServerStatus, type ProviderDetection } from "../lib/native";

type Tone = "ok" | "no" | "neutral";

function Row({ name, sub, status, tone, detail }: { name: string; sub: string; status: string; tone: Tone; detail?: string }) {
  return (
    <div className="pcard">
      <div>
        <b>{name}</b>
        <small>{sub}</small>
        {detail && <small className="detail">{detail}</small>}
      </div>
      <span className={`st ${tone}`}>{status}</span>
    </div>
  );
}

export function Settings() {
  const { t } = useTranslation();
  const [data, setData] = useState<ProviderDetection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [spike, setSpike] = useState<SpikeResult | "running" | null>(null);

  const check = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setData(await detectProviders());
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const cli = (s: CliStatus): [string, Tone] =>
    !s.installed
      ? [t("settings.status.notInstalled"), "no"]
      : s.signedIn === true
        ? [t("settings.status.signedIn"), "ok"]
        : s.signedIn === false
          ? [t("settings.status.signedOut"), "no"]
          : [t("settings.status.installed"), "ok"];
  const local = (s: LocalServerStatus): [string, Tone] =>
    s.running ? [t("settings.status.models", { count: s.models.length }), "ok"] : [t("settings.status.notRunning"), "neutral"];

  return (
    <section>
      <div className="hero">
        <div>
          <h2>{t("settings.title")}</h2>
          <p className="sub">{t("settings.sub")}</p>
        </div>
        <button className="btn ghost" type="button" onClick={() => void check()} disabled={busy}>
          ↻ {t("settings.recheck")}
        </button>
      </div>
      {!inTauri && <p className="note">{t("settings.preview")}</p>}
      {busy && <p className="note">{t("settings.checking")}</p>}
      {error && <p className="note err">{error}</p>}
      <div className="plist">
        <Row name={t("settings.builtin")} sub={t("settings.builtinSub")} status={t("settings.status.ready")} tone="ok" />
        {data && (
          <>
            <Row name={t("settings.codex")} sub={t("settings.codexSub")} status={cli(data.codex)[0]} tone={cli(data.codex)[1]}
              detail={data.codex.version ? t("settings.version", { v: data.codex.version }) : undefined} />
            <Row name={t("settings.claude")} sub={t("settings.claudeSub")} status={cli(data.claude)[0]} tone={cli(data.claude)[1]}
              detail={data.claude.version ? t("settings.version", { v: data.claude.version }) : undefined} />
            <Row name={t("settings.ollama")} sub={t("settings.localSub")} status={local(data.ollama)[0]} tone={local(data.ollama)[1]}
              detail={data.ollama.models.join(", ") || data.ollama.address} />
            <Row name={t("settings.lmstudio")} sub={t("settings.localSub")} status={local(data.lmstudio)[0]} tone={local(data.lmstudio)[1]}
              detail={data.lmstudio.models.join(", ") || data.lmstudio.address} />
          </>
        )}
      </div>
      {builtinAiConfigured && (
        <div className="row spike">
          <button className="btn ghost" type="button" disabled={spike === "running"}
            onClick={async () => { setSpike("running"); setSpike(await testBuiltinAi()); }}>
            {t("settings.testBuiltin")}
          </button>
          {spike && spike !== "running" && (
            <span className={spike.ok ? "ok-text" : "note err"}>
              {spike.ok ? `✓ ${spike.ms} ms · ${spike.text ?? ""}` : `✗ ${spike.error ?? ""}`}
            </span>
          )}
        </div>
      )}
      <p className="note">{t("settings.note")}</p>
    </section>
  );
}
