import { Fragment, type ReactNode } from "react";
import { parseMarkup, type Segment } from "@linguarden/core";

function render(segs: Segment[], keyBase = "", active?: number): ReactNode[] {
  return segs.map((s, i) => {
    const key = `${keyBase}${i}`;
    switch (s.kind) {
      case "text":
        return <Fragment key={key}>{s.text}</Fragment>;
      case "ruby":
        return (
          <ruby key={key}>
            {s.base}
            <rt>{s.reading}</rt>
          </ruby>
        );
      case "underline":
        return <span key={key} className="ul">{render(s.children, `${key}-`, active)}</span>;
      case "blank":
        return <span key={key} className="blank" aria-label="blank">&nbsp;</span>;
      case "numbered-blank":
        return <span key={key} className={`nblank${s.n === active ? " on" : ""}`}>{s.n}</span>;
      case "star":
        return <span key={key} className="star">★</span>;
    }
  });
}

/** Renders question markup: furigana, underlines, blanks and ★. `active` highlights one numbered blank. */
export function Markup({ text, active }: { text: string; active?: number }) {
  return <>{render(parseMarkup(text), "", active)}</>;
}
