import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Question, QuestionSet } from "@linguarden/core";
import { Markup } from "./Markup";

export function Why({ q, chosen }: { q: Question; chosen: number | null }) {
  const { t } = useTranslation();
  return (
    <div className="explain selectable">
      <h4>{chosen === q.answer ? `✓ ${t("q.correct")}` : `✗ ${t("q.answerIs", { n: q.answer + 1 })}`}</h4>
      <ul className="why">
        {q.options.map((o, i) => (
          <li key={i}>
            <b className={i === q.answer ? "y" : "n"}>{i === q.answer ? "✓" : "✗"}</b>
            <span>
              <b className="jp">{i + 1}. <Markup text={o} /></b> · {q.explanations[i]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Options({ q, chosen, revealed, onPick, single }: { q: Question; chosen: number | null; revealed: boolean; onPick: (i: number) => void; single?: boolean }) {
  return (
    <div className={`options${single ? " single" : ""}`} role="radiogroup">
      {q.options.map((o, i) => {
        const cls = revealed ? (i === q.answer ? "right" : i === chosen ? "wrong" : "") : i === chosen ? "picked" : "";
        return (
          <button key={i} type="button" className={`opt ${cls}`} role="radio" aria-checked={i === chosen} disabled={revealed} onClick={() => onPick(i)}>
            <kbd>{i + 1}</kbd>
            <span><Markup text={o} /></span>
          </button>
        );
      })}
    </div>
  );
}

/** 文の組み立て: tap pieces into slots; the chosen answer is the piece in the ★ slot. */
function OrderQuestion({ q, revealed, onPick }: { q: Question; revealed: boolean; onPick: (i: number) => void }) {
  const [placed, setPlaced] = useState<number[]>([]);
  const star = q.starSlot ?? 2;
  useEffect(() => {
    setPlaced([]);
  }, [q]);
  const parts = q.prompt.split(/(＿＿|★)/).filter(Boolean);
  let slot = 0;
  const shown = revealed && q.correctOrder ? q.correctOrder : placed;
  // keys 1–4 place the numbered pieces, Backspace takes the last one back
  useEffect(() => {
    if (revealed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length && !placed.includes(n - 1)) {
        const next = [...placed, n - 1];
        setPlaced(next);
        if (next.length === q.options.length) onPick(next[star]!);
      } else if (e.key === "Backspace" && placed.length) setPlaced(placed.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [placed, revealed, q, star, onPick]);
  return (
    <>
      <div className="slots">
        {parts.map((p, i) => {
          if (p !== "＿＿" && p !== "★") return <span key={i}><Markup text={p} /></span>;
          const s = slot++;
          const opt = shown[s];
          return (
            <span key={i} className={`slot${s === star ? " star-slot" : ""}${opt !== undefined ? " filled" : ""}`}>
              {opt !== undefined ? <Markup text={q.options[opt]!} /> : ""}
            </span>
          );
        })}
      </div>
      {!revealed && (
        <div className="hstack">
          <div className="pieces">
            {q.options.map((o, i) => (
              <button key={i} type="button" className="piece" disabled={placed.includes(i)}
                onClick={() => {
                  const next = [...placed, i];
                  setPlaced(next);
                  if (next.length === q.options.length) onPick(next[star]!);
                }}>
                {i + 1}. <Markup text={o} />
              </button>
            ))}
          </div>
          {placed.length > 0 && <button type="button" className="btn bordered" onClick={() => setPlaced([])}>↺</button>}
        </div>
      )}
    </>
  );
}

/** Passage-blank questions (文章の文法, TOEIC Part 6): the prompt is the blank's number. */
function BlankPrompt({ n }: { n: number }) {
  const { t } = useTranslation();
  return <div className="prompt">{t("quiz.blankPrompt", { n })} <span className="nblank on">{n}</span></div>;
}

function Stimulus({ set, active }: { set: QuestionSet; active?: number }) {
  const s = set.stimulus;
  if (!s) return null;
  if (s.kind === "passage") return <div className="passage">{s.title && <b><Markup text={s.title} />{"\n"}</b>}<Markup text={s.text} active={active} /></div>;
  if (s.kind === "document") return <div className="doc"><h4><Markup text={s.title} /></h4><div><Markup text={s.text} active={active} /></div></div>;
  if (s.kind === "texts") return <div className="vstack">{s.texts.map((x, i) => <div key={i} className="passage"><b>{x.label}{"\n"}</b><Markup text={x.text} active={active} /></div>)}</div>;
  return null;
}

export interface QuestionViewProps {
  set: QuestionSet;
  qIndex: number;
  chosen: number | null;
  revealed: boolean;
  onPick: (choice: number) => void;
  /** Number keys pick options; turn off when several questions share a page. */
  keyboard?: boolean;
}

/** One question of a set, in the right layout for its type. Keys 1–4 pick an option. */
export function QuestionView({ set, qIndex, chosen, revealed, onPick, keyboard = true }: QuestionViewProps) {
  const q = set.questions[qIndex]!;
  const isOrder = set.type === "sentence_order";
  useEffect(() => {
    if (isOrder || !keyboard) return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (!revealed && n >= 1 && n <= q.options.length) onPick(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, revealed, onPick, isOrder, keyboard]);

  const longOptions = q.options.some((o) => o.length > 12);
  const body = (
    <>
      {q.blank == null ? <div className="prompt"><Markup text={q.prompt} /></div> : <BlankPrompt n={q.blank} />}
      {isOrder ? <OrderQuestion q={q} revealed={revealed} onPick={onPick} /> : <Options q={q} chosen={chosen} revealed={revealed} onPick={onPick} single={longOptions} />}
      {revealed && <Why q={q} chosen={chosen} />}
    </>
  );
  if (set.stimulus && set.stimulus.kind !== "dialogue") {
    return (
      <div className="split">
        <div className="sticky"><Stimulus set={set} active={q.blank ?? undefined} /></div>
        <div>{body}</div>
      </div>
    );
  }
  return body;
}
