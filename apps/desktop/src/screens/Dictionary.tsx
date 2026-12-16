import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CloudDownload, Search, SpellCheck, Trash2 } from "lucide-react";
import { analyze, dictMeta, dictVersions, grammarAvailable, grammarCheck, hasDict, installDict, lookup, onDictChange, remoteDicts, removeDict, type DictPack, type GrammarIssue, type Hit, type Token } from "../lib/dict";
import { isHan } from "../lib/lookup";
import { inTauri } from "../lib/platform";
import { useTrack } from "../lib/track";
import { CharList, EntryList } from "../components/Dict";
import { tracks } from "@linguarden/exams";

const mb = (n: number) => `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`;

/** Download / update / remove the pack for one language. */
export function DictPackRow({ lang, languageName, packs, onDone }: { lang: string; languageName: string; packs: DictPack[] | null; onDone?: () => void }) {
  const { t } = useTranslation();
  const [installed, setInstalled] = useState(false);
  const [version, setVersion] = useState<string | undefined>();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const pack = packs?.find((p) => p.lang === lang);
  useEffect(() => {
    const load = () => {
      void hasDict(lang).then(setInstalled);
      void dictVersions().then((v) => setVersion(v[lang]));
    };
    load();
    return onDictChange(load);
  }, [lang]);
  const install = async () => {
    if (!pack) return;
    setError("");
    setProgress(0);
    try {
      await installDict(pack, setProgress);
      onDone?.();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
    setProgress(null);
  };
  const update = pack && installed && version && version !== pack.version;
  return (
    <div className="row" style={{ flexWrap: "wrap" }}>
      <span className="ico" style={{ background: "var(--accent)" }}><SpellCheck /></span>
      <div className="grow">
        {languageName}
        <small>
          {installed ? (update ? t("dict.updateAvailable", { version: pack.version }) : t("dict.installed")) : pack ? t("dict.packInfo", { size: mb(pack.gzSize), count: pack.entries.toLocaleString() }) : packs ? t("dict.noPack") : "…"}
        </small>
        {progress !== null && <div className="meter" style={{ marginTop: 6 }}><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>}
        {error && <small className="err">{error}</small>}
      </div>
      {pack && (!installed || update) && (
        <button type="button" className="btn bordered" disabled={progress !== null || !inTauri} onClick={() => void install()}>
          <CloudDownload /> {progress !== null ? `${Math.round(progress * 100)}%` : update ? t("dict.update") : t("dict.download")}
        </button>
      )}
      {installed && progress === null && (
        <button type="button" className="btn icon" title={t("dict.remove")} aria-label={t("dict.remove")} onClick={() => void removeDict(lang)}>
          <Trash2 />
        </button>
      )}
    </div>
  );
}

/** Words of a text with their meanings; unknown words and English grammar problems marked. */
export function TextCheck({ text, lang, level, onApply }: { text: string; lang: string; level: string; onApply?: (next: string) => void }) {
  const { t } = useTranslation();
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [issues, setIssues] = useState<GrammarIssue[]>([]);
  const [pick, setPick] = useState<{ token?: Token; issue?: GrammarIssue } | null>(null);
  useEffect(() => {
    let live = true;
    setTokens(null);
    setPick(null);
    void (async () => {
      const [tk, gi] = await Promise.all([analyze(lang, text), grammarAvailable(lang) ? grammarCheck(text) : Promise.resolve([])]);
      if (live) {
        setTokens(tk);
        setIssues(gi);
      }
    })();
    return () => {
      live = false;
    };
  }, [text, lang]);

  // Japanese: kanji above the learner's level
  const levelNum = /^N(\d)$/.exec(level)?.[1];
  const [above, setAbove] = useState<{ c: string; jlpt: number | null }[]>([]);
  useEffect(() => {
    if (lang !== "ja" || !levelNum) return setAbove([]);
    let live = true;
    void import("../lib/dict").then(({ charCards }) =>
      charCards("ja", [...text].filter(isHan)).then((cards) => {
        if (!live) return;
        const lv = Number(levelNum);
        setAbove(cards.filter((c) => !c.info?.jlpt || c.info.jlpt < lv).map((c) => ({ c: c.c, jlpt: c.info?.jlpt ?? null })));
      }),
    );
    return () => {
      live = false;
    };
  }, [text, lang, levelNum]);

  if (!tokens) return <p className="note">{t("dict.checking")}</p>;
  const unknown = tokens.filter((k) => k.kind === "unknown");
  const issueAt = (start: number, end: number) => issues.find((i) => i.start < end && i.end > start);
  // render: grammar issues take over the span they cover
  const parts: { key: string; text: string; token?: Token; issue?: GrammarIssue }[] = [];
  let at = 0;
  for (const tk of tokens) {
    const end = tk.start + tk.text.length;
    if (tk.start < at) continue;
    const iss = issueAt(tk.start, end);
    if (iss && iss.start >= at) {
      if (iss.start > tk.start) parts.push({ key: `p${tk.start}`, text: text.slice(tk.start, iss.start) });
      parts.push({ key: `i${iss.start}`, text: text.slice(iss.start, iss.end), issue: iss });
      at = iss.end;
      if (end > iss.end) parts.push({ key: `r${iss.end}`, text: text.slice(iss.end, end), token: tk });
      at = Math.max(at, end);
      continue;
    }
    parts.push({ key: `t${tk.start}`, text: tk.text, token: tk });
    at = end;
  }
  const apply = (iss: GrammarIssue, s: string) => onApply?.(text.slice(0, iss.start) + s + text.slice(iss.end));

  return (
    <div className="vstack">
      <div className="hstack">
        {grammarAvailable(lang) && <span className={`badge ${issues.length ? "bad" : "ok"}`}>{t("dict.issues", { count: issues.length })}</span>}
        <span className={`badge ${unknown.length ? "bad" : "ok"}`}>{t("dict.unknownWords", { count: unknown.length })}</span>
        {lang === "ja" && levelNum && <span className={`badge ${above.length ? "live" : "ok"}`}>{t("dict.kanjiAbove", { count: above.length, level })}</span>}
      </div>
      <div className="passage checked" lang={lang}>
        {parts.map((p) =>
          p.issue ? (
            <button key={p.key} type="button" className={`tok issue${pick?.issue === p.issue ? " on" : ""}`} title={p.issue.message} onClick={() => setPick({ issue: p.issue })}>{p.text}</button>
          ) : p.token && p.token.kind !== "other" ? (
            <button key={p.key} type="button" className={`tok ${p.token.kind}${pick?.token === p.token ? " on" : ""}`} title={p.token.hit?.entry.senses[0]?.gloss[0] ?? t("dict.notInDict")} onClick={() => setPick({ token: p.token })}>{p.text}</button>
          ) : (
            <span key={p.key}>{p.text}</span>
          ),
        )}
      </div>
      <p className="note">{t("dict.checkLegend")}</p>
      {pick?.issue && (
        <div className="card vstack">
          <strong>{pick.issue.message}</strong>
          <span className="note">{pick.issue.kind}</span>
          {pick.issue.suggestions.length > 0 && onApply && (
            <div className="chips">
              {pick.issue.suggestions.map((s, i) => (
                <button key={i} type="button" className="chip" onClick={() => apply(pick.issue!, s)}>{s === "" ? t("dict.removeIt") : s}</button>
              ))}
            </div>
          )}
        </div>
      )}
      {pick?.token && (
        <div className="card">
          {pick.token.hit ? <EntryList hits={[pick.token.hit]} lang={lang} context={text.slice(0, 160)} /> : <p className="note" style={{ margin: 0 }}>{t("dict.notFoundSpelling", { word: pick.token.text })}</p>}
        </div>
      )}
      {above.length > 0 && (
        <div className="chips">
          {above.map((a) => (
            <span key={a.c} className="chip"><span className="jp">{a.c}</span> <small>{a.jlpt ? `N${a.jlpt}` : t("dict.beyondJlpt")}</small></span>
          ))}
        </div>
      )}
    </div>
  );
}

export function Dictionary({ initial, onSettings }: { initial?: string; onSettings?: () => void }) {
  const { t } = useTranslation();
  const { track, level } = useTrack();
  const lang = track.language;
  const [tab, setTab] = useState<"lookup" | "check">("lookup");
  const [q, setQ] = useState(initial ?? "");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [ready, setReady] = useState<boolean | null>(null);
  const [packs, setPacks] = useState<DictPack[] | null>(null);
  const [packError, setPackError] = useState("");
  const [credit, setCredit] = useState("");
  const [draft, setDraft] = useState("");
  const [checked, setChecked] = useState<string | null>(null);

  useEffect(() => setQ(initial ?? ""), [initial]);
  useEffect(() => {
    const load = () =>
      void hasDict(lang).then((r) => {
        setReady(r);
        if (r) void dictMeta(lang).then((m) => setCredit(m.attribution ?? ""));
      });
    load();
    return onDictChange(load);
  }, [lang]);
  useEffect(() => {
    if (ready === false && packs === null)
      remoteDicts()
        .then(setPacks)
        .catch((e) => {
          setPacks([]);
          setPackError(String(e instanceof Error ? e.message : e));
        });
  }, [ready, packs]);
  useEffect(() => {
    if (!ready || !q.trim()) return setHits(null);
    let live = true;
    const h = window.setTimeout(() => void lookup(lang, q, 12).then((r) => live && setHits(r)), 120);
    return () => {
      live = false;
      window.clearTimeout(h);
    };
  }, [q, lang, ready]);

  const chars = useMemo(() => [...(hits?.[0]?.matched ?? q)].filter(isHan).join(""), [hits, q]);

  return (
    <div className="page-inner">
      <h1 className="title">{t("dict.title")}</h1>
      <p className="subtitle">{t("dict.sub", { language: track.languageName })}</p>
      {ready === false ? (
        <div className="vstack">
          <div className="card vstack">
            <p style={{ margin: 0 }}>{t("dict.getIntro", { language: track.languageName })}</p>
            <div className="group">
              <DictPackRow lang={lang} languageName={track.languageName} packs={packs} />
            </div>
            {!inTauri && <p className="note" style={{ margin: 0 }}>{t("dict.desktopOnly")}</p>}
            {packError && <p className="note err" style={{ margin: 0 }}>{packError}</p>}
            {packs?.find((p) => p.lang === lang) && <p className="note" style={{ margin: 0 }}>{packs.find((p) => p.lang === lang)!.attribution}</p>}
          </div>
          {onSettings && <p className="note">{t("dict.allInSettings")} <button type="button" className="btn link" onClick={onSettings}>{t("nav.settings")}</button></p>}
        </div>
      ) : ready ? (
        <div className="vstack">
          <div className="segmented" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "lookup"} className={tab === "lookup" ? "on" : ""} onClick={() => setTab("lookup")}>{t("dict.tabLookup")}</button>
            <button type="button" role="tab" aria-selected={tab === "check"} className={tab === "check" ? "on" : ""} onClick={() => setTab("check")}>{t("dict.tabCheck")}</button>
          </div>
          {tab === "lookup" ? (
            <>
              <label className="search glass">
                <Search />
                <input className="jp" lang={lang} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("dict.searchPlaceholder", { language: track.languageName })} aria-label={t("dict.searchPlaceholder", { language: track.languageName })} />
              </label>
              {!q.trim() && <p className="note">{t("dict.tip")}</p>}
              <div className={chars ? "split" : undefined}>
                <div>{hits && (hits.length ? <EntryList hits={hits} lang={lang} onOpenWord={setQ} /> : <p className="note">{t("dict.notFound", { word: q })}</p>)}</div>
                {chars && <CharList text={chars} lang={lang} />}
              </div>
            </>
          ) : (
            <div className="vstack">
              <textarea className="field-area jp" lang={lang} rows={6} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t("dict.checkPlaceholder", { language: track.languageName })} aria-label={t("dict.checkPlaceholder", { language: track.languageName })} />
              <div className="spread">
                <span className="note">{grammarAvailable(lang) ? t("dict.checkWhatEn") : t("dict.checkWhat")}</span>
                <button type="button" className="btn prominent" disabled={!draft.trim()} onClick={() => setChecked(draft)}><SpellCheck /> {t("dict.check")}</button>
              </div>
              {checked && <TextCheck text={checked} lang={lang} level={level} onApply={(next) => { setDraft(next); setChecked(next); }} />}
            </div>
          )}
          {credit && <p className="note credit">{credit}</p>}
        </div>
      ) : null}
    </div>
  );
}

/** Settings section: dictionaries for every language the app teaches. */
export function DictSettings() {
  const { t } = useTranslation();
  const { track } = useTrack();
  const [packs, setPacks] = useState<DictPack[] | null>(null);
  const [error, setError] = useState("");
  const [all, setAll] = useState(false);
  useEffect(() => {
    remoteDicts()
      .then(setPacks)
      .catch((e) => {
        setPacks([]);
        setError(String(e instanceof Error ? e.message : e));
      });
  }, []);
  const langs = useMemo(() => {
    const seen = new Map<string, string>();
    for (const tr of tracks) if (!seen.has(tr.language)) seen.set(tr.language, tr.languageName);
    return [...seen].sort(([a], [b]) => (a === track.language ? -1 : b === track.language ? 1 : 0));
  }, [track.language]);
  return (
    <>
      <h3 className="section">{t("dict.settingsTitle")}</h3>
      <div className="group">
        {(all ? langs : langs.slice(0, 1)).map(([lang, name]) => (
          <DictPackRow key={lang} lang={lang} languageName={name} packs={packs} />
        ))}
        {!all && (
          <div className="row">
            <button type="button" className="btn link" onClick={() => setAll(true)}>{t("dict.otherLanguages")}</button>
          </div>
        )}
      </div>
      <p className="note">{error || t("dict.settingsNote")}</p>
    </>
  );
}
