import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BookOpen, CloudDownload, Package, RefreshCw } from "lucide-react";
import { installedPacks, installPack, listRemotePacks, type InstalledPack, type RemotePack } from "../lib/packs";
import { inTauri } from "../lib/platform";
import { store } from "../lib/store";
import { ensureSample } from "../lib/live";
import { levelLabel, useTrack } from "../lib/track";

export function Library({ onChange }: { onChange: () => void }) {
  const { t } = useTranslation();
  const { track, profile } = useTrack();
  const [counts, setCounts] = useState<Record<string, { sample: number; pack: number; live: number }>>({});
  const [installed, setInstalled] = useState<InstalledPack[]>([]);
  const [remote, setRemote] = useState<RemotePack[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const refresh = async () => {
    await ensureSample();
    const c: typeof counts = {};
    for (const level of profile.levels) {
      const sets = await store.sets(track.exam, level);
      c[level] = { sample: sets.filter((s) => s.source === "sample").length, pack: sets.filter((s) => s.source === "pack").length, live: sets.filter((s) => s.source === "live").length };
    }
    setCounts(c);
    setInstalled(await installedPacks());
  };
  useEffect(() => {
    void refresh();
  }, [track]);

  const check = async () => {
    setError("");
    setBusy("check");
    try {
      setRemote(await listRemotePacks());
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
    setBusy(null);
  };
  const install = async (p: RemotePack) => {
    setBusy(p.tag);
    setError("");
    try {
      await installPack(p);
      await refresh();
      onChange();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
    setBusy(null);
  };

  return (
    <div className="page-inner">
      <h1 className="title">{t("library.title")}</h1>
      <p className="subtitle">{t("library.sub", { language: track.languageName, exam: profile.name })}</p>
      <h3 className="section">{t("library.bank")}</h3>
      <div className="group">
        {profile.levels.map((level) => {
          const c = counts[level];
          return (
            <div className="row" key={level}>
              <span className="ico" style={{ background: "var(--accent)" }}><BookOpen /></span>
              <div className="grow">{levelLabel(profile, level)}<small>{c ? t("library.counts", c) : "…"}</small></div>
            </div>
          );
        })}
      </div>
      <h3 className="section">{t("library.installed")}</h3>
      <div className="group">
        {installed.length === 0 && <div className="row note">{t("library.noneInstalled")}</div>}
        {installed.map((p) => (
          <div className="row" key={p.tag}>
            <span className="ico" style={{ background: "var(--blue)" }}><Package /></span>
            <div className="grow">{p.tag.replace(/^content-/, "").toUpperCase()}<small>{t("library.sets", { count: p.sets })}</small></div>
          </div>
        ))}
      </div>
      <div className="spread" style={{ margin: "24px 4px 8px" }}>
        <h3 className="section" style={{ margin: 0 }}>{t("library.available")}</h3>
        <button type="button" className="btn bordered" disabled={!!busy || !inTauri} onClick={() => void check()}><RefreshCw /> {t("library.check")}</button>
      </div>
      <div className="group">
        {!inTauri && <div className="row note">{t("library.desktopOnly")}</div>}
        {inTauri && remote === null && <div className="row note">{t("library.pressCheck")}</div>}
        {remote?.length === 0 && <div className="row note">{t("library.noneYet")}</div>}
        {remote?.filter((p) => p.exam === track.exam).map((p) => {
          const have = installed.some((i) => i.tag === p.tag);
          return (
            <div className="row" key={p.tag}>
              <span className="ico" style={{ background: "var(--orange)" }}><CloudDownload /></span>
              <div className="grow">{p.name}<small>{new Date(p.publishedAt).toLocaleDateString()}</small></div>
              <button type="button" className="btn bordered" disabled={have || !!busy} onClick={() => void install(p)}>{have ? t("library.installedBadge") : busy === p.tag ? t("library.installing") : t("library.install")}</button>
            </div>
          );
        })}
      </div>
      {error && <p className="note err">{error}</p>}
    </div>
  );
}
