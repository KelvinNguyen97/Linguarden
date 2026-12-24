import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BookA, Check, Plus, RotateCcw, Volume2, X } from "lucide-react";
import { charCards, hasDict, lookup, onDictChange, type CharCard, type Hit } from "../lib/dict";
import { displayNote, isHan } from "../lib/lookup";
import { isMobile } from "../lib/platform";
import { speak, speechAvailable } from "../lib/speech";
import { store } from "../lib/store";

/** Senses and readings of the entries found for a word. */
export function EntryList({ hits, lang, context, onOpenWord, compact }: { hits: Hit[]; lang: string; context?: string; onOpenWord?: (w: string) => void; compact?: boolean }) {
  const { t } = useTranslation();
  const [added, setAdded] = useState<Record<number, "added" | "had">>({});
  const add = async (h: Hit) => {
    const gloss = h.entry.senses.slice(0, 2).map((s) => s.gloss.join("; ")).join(" / ");
    const ok = await store.addReview(h.entry.head, h.entry.reading, context ?? h.matched, gloss);
    setAdded((a) => ({ ...a, [h.entry.id]: ok ? "added" : "had" }));
  };
  return (
    <div className="entries">
      {hits.map((h) => {
        const senses = compact ? h.entry.senses.slice(0, 4) : h.entry.senses;
        return (
          <article className="entry" key={h.entry.id}>
            <header className="entry-head">
              <span className="entry-word jp" lang={lang}>{h.entry.head}</span>
              {h.entry.reading && <span className="entry-reading jp" lang={lang}>{h.entry.reading}</span>}
              {h.entry.rank === 1 && <span className="badge ok">{t("dict.common")}</span>}
              {h.reasons.length > 0 && <span className="badge">{h.reasons.join(" · ")}</span>}
              <span className="entry-tools">
                {speechAvailable(lang) && (
                  <button type="button" className="btn icon" title={t("dict.listen")} aria-label={t("dict.listen")} onClick={() => void speak([{ speaker: "A", text: h.entry.reading && lang === "ja" ? h.entry.reading : h.entry.head }], { lang }).catch(() => undefined)}>
                    <Volume2 />
                  </button>
                )}
                <button type="button" className="btn icon" disabled={!!added[h.entry.id]} title={t("dict.addReview")} aria-label={t("dict.addReview")} onClick={() => void add(h)}>
                  {added[h.entry.id] ? <Check /> : <Plus />}
                </button>
              </span>
            </header>
            {added[h.entry.id] && <div className="note">{t(added[h.entry.id] === "added" ? "dict.added" : "dict.had")}</div>}
            <ol className="senses">
              {senses.map((s, i) => {
                const note = displayNote(s.note);
                return (
                  <li key={i}>
                    {s.pos.length > 0 && <span className="pos">{s.pos.join(", ")}</span>} {s.gloss.join("; ")}
                    {s.formOf && onOpenWord && (
                      <> <button type="button" className="btn link" onClick={() => onOpenWord(s.formOf!)}>→ {s.formOf}</button></>
                    )}
                    {note && <div className="note sense-note">{note}</div>}
                  </li>
                );
              })}
            </ol>
            {compact && h.entry.senses.length > senses.length && <div className="note">{t("dict.moreSenses", { count: h.entry.senses.length - senses.length })}</div>}
          </article>
        );
      })}
    </div>
  );
}

/** Animated stroke order: strokes draw one after another. */
export function Strokes({ data, size = 132 }: { data: NonNullable<CharCard["strokes"]>; size?: number }) {
  const { t } = useTranslation();
  const [run, setRun] = useState(0);
  const big = data.box.endsWith("1024");
  // about 6 s for the whole character at most
  const per = Math.min(0.55, 6 / Math.max(1, data.paths.length));
  return (
    <div className="strokes">
      <svg key={run} viewBox={data.box} width={size} height={size} role="img" aria-label={t("dict.strokeOrder")}>
        <g transform={data.transform}>
          {data.paths.map((d, i) =>
            big ? (
              // Make Me a Hanzi strokes are filled outlines: fade them in
              <path key={i} d={d} className="stroke-fill" style={{ animationDelay: `${i * per}s`, ["--d" as string]: `${per * 0.9}s` }} />
            ) : (
              <path key={i} d={d} pathLength={1} className="stroke-line" style={{ animationDelay: `${i * per}s`, ["--d" as string]: `${per * 0.9}s` }} />
            ),
          )}
        </g>
      </svg>
      <button type="button" className="btn icon" title={t("dict.replay")} aria-label={t("dict.replay")} onClick={() => setRun((r) => r + 1)}>
        <RotateCcw />
      </button>
    </div>
  );
}

/** Make Me a Hanzi decompositions use ideographic description characters (⿱…) and ？ for unknown parts. */
const parts = (ids: string) => [...ids.replace(/[\u2ff0-\u2fff？]/g, "")].join(" ");

const READING_LABEL: Record<string, string> = { on: "On", kun: "Kun", nanori: "Names", pinyin: "Pinyin" };

export function CharPanel({ card, lang }: { card: CharCard; lang: string }) {
  const { t } = useTranslation();
  const i = card.info;
  return (
    <div className="char-card">
      {card.strokes ? <Strokes data={card.strokes} /> : <div className="char-big jp" lang={lang}>{card.c}</div>}
      <div className="char-info">
        <div className="hstack">
          <span className="char-mid jp" lang={lang}>{card.c}</span>
          {i?.meanings.length ? <strong>{i.meanings.slice(0, 5).join(", ")}</strong> : null}
        </div>
        {i &&
          Object.entries(i.readings)
            .filter(([, v]) => v.length)
            .map(([k, v]) => (
              <div key={k} className="char-row">
                <span className="note">{READING_LABEL[k] ?? k}</span> <span className="jp" lang={lang}>{v.join("、 ")}</span>
              </div>
            ))}
        <div className="chips">
          {i?.strokes && <span className="badge">{t("dict.strokes", { count: i.strokes })}</span>}
          {i?.jlpt && <span className="badge ok">N{i.jlpt}</span>}
          {i?.grade && <span className="badge">{i.grade <= 6 ? t("dict.grade", { grade: i.grade }) : t("dict.secondary")}</span>}
          {i?.radical && <span className="badge">{t("dict.radical")} {i.radical}</span>}
          {i?.parts && parts(i.parts) && <span className="badge">{t("dict.parts")} {parts(i.parts)}</span>}
          {card.strokes && !i?.strokes && <span className="badge">{t("dict.strokes", { count: card.strokes.paths.length })}</span>}
        </div>
        {i?.hint && <div className="note">{i.hint}</div>}
      </div>
    </div>
  );
}

export function CharList({ text, lang }: { text: string; lang: string }) {
  const [cards, setCards] = useState<CharCard[]>([]);
  useEffect(() => {
    let live = true;
    void charCards(lang, [...text].filter(isHan)).then((c) => live && setCards(c));
    return () => {
      live = false;
    };
  }, [text, lang]);
  if (!cards.length) return null;
  return (
    <div className="vstack">
      {cards.map((c) => (
        <CharPanel key={c.c} card={c} lang={lang} />
      ))}
    </div>
  );
}

/** Text the user has selected inside the page (not in a text field). */
function pageSelection(): { text: string; rect: DOMRect; context: string } | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString().trim();
  if (!text || text.length > 80) return null;
  const node = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
  if (!node || node.closest("input, textarea, [contenteditable], .lookup-pop, .no-lookup")) return null;
  if (!node.closest(".page")) return null;
  const rect = sel.getRangeAt(0).getBoundingClientRect();
  const context = (node.closest("p, li, .prompt, .passage, .bubble, .explain, .stimulus, div")?.textContent ?? text).trim().slice(0, 160);
  return { text, rect, context };
}

/**
 * Select a word anywhere on a page to see what it means, from the offline dictionary of the
 * language being studied. Does nothing until that language's dictionary is downloaded.
 */
export function LookupPopup({ lang, onOpen }: { lang: string; onOpen: (word: string) => void }) {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  const [pop, setPop] = useState<{ text: string; rect: DOMRect; context: string; hits: Hit[] | null } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    const check = () => void hasDict(lang).then(setReady);
    check();
    return onDictChange(check);
  }, [lang]);

  useEffect(() => {
    if (!ready) return;
    let timer = 0;
    const onUp = (e: MouseEvent | KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest(".lookup-pop")) return;
      if (e instanceof MouseEvent && e.button !== 0) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const s = pageSelection();
        if (!s) return;
        setPop({ ...s, hits: null });
        void lookup(lang, s.text, 5).then((hits) => setPop((p) => (p && p.text === s.text ? { ...p, hits } : p)));
      }, 120);
    };
    const onDown = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest(".lookup-pop")) return;
      window.clearTimeout(timer);
      setPop(null);
      // Clicking a button or other unselectable area keeps the old selection, and mouseup would
      // then reopen the popup for it. Shift+click extends the selection, so leave that alone.
      if (e.button === 0 && !e.shiftKey) window.getSelection()?.removeAllRanges();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPop(null);
      else if (e.shiftKey) onUp(e);
    };
    // touch screens: a long press selects a word without any mouseup; wait until the selection settles
    let selTimer = 0;
    let shown = "";
    const onSelection = () => {
      window.clearTimeout(selTimer);
      selTimer = window.setTimeout(() => {
        const s = pageSelection();
        if (!s) {
          shown = "";
          return;
        }
        if (s.text === shown) return;
        shown = s.text;
        setPop({ ...s, hits: null });
        void lookup(lang, s.text, 5).then((hits) => setPop((p) => (p && p.text === s.text ? { ...p, hits } : p)));
      }, 450);
    };
    document.addEventListener("mouseup", onUp);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keyup", onKey);
    if (isMobile) document.addEventListener("selectionchange", onSelection);
    // phones resize the page when the keyboard opens, which shouldn't close the popup
    const close = () => setPop(null);
    if (!isMobile) window.addEventListener("resize", close);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(selTimer);
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keyup", onKey);
      document.removeEventListener("selectionchange", onSelection);
      window.removeEventListener("resize", close);
    };
  }, [ready, lang]);

  useLayoutEffect(() => {
    if (!pop || !ref.current) return setPos(null);
    const w = ref.current.offsetWidth;
    const h = ref.current.offsetHeight;
    const r = pop.rect;
    let top = r.bottom + 8;
    if (top + h > window.innerHeight - 8 && r.top - h - 8 > 8) top = r.top - h - 8;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    setPos({ left, top: Math.max(8, Math.min(top, window.innerHeight - h - 8)) });
  }, [pop]);

  if (!pop) return null;
  const word = pop.hits?.[0]?.entry.head ?? pop.text;
  const firstHan = pop.hits?.[0] ? [...pop.hits[0].matched].filter(isHan).join("") : "";
  return (
    <div ref={ref} className="lookup-pop glass selectable" role="dialog" aria-label={t("dict.lookup")} style={pos ? { left: pos.left, top: pos.top } : { visibility: "hidden", left: 0, top: 0 }}>
      <div className="spread lookup-bar">
        <span className="note">{t("dict.lookup")}</span>
        <span className="hstack" style={{ gap: 2 }}>
          <button type="button" className="btn icon" title={t("dict.openFull")} aria-label={t("dict.openFull")} onClick={() => { onOpen(word); setPop(null); }}>
            <BookA />
          </button>
          <button type="button" className="btn icon" title={t("dict.close")} aria-label={t("dict.close")} onClick={() => setPop(null)}>
            <X />
          </button>
        </span>
      </div>
      {pop.hits === null ? (
        <div className="note">…</div>
      ) : pop.hits.length === 0 ? (
        <div className="note">{t("dict.notFound", { word: pop.text })}</div>
      ) : (
        <>
          <EntryList hits={pop.hits.slice(0, 3)} lang={lang} context={pop.context} compact onOpenWord={(w) => { onOpen(w); setPop(null); }} />
          {firstHan && <div className="note">{t("dict.charsHint")}</div>}
        </>
      )}
    </div>
  );
}

